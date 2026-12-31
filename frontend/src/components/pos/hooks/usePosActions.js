"use client";

import { useCallback, useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import { useBeep } from "@/hooks/use-beep";
import {
  db,
  queueSale,
  getActiveQueueCount,
  getOrCreateTerminalId,
  buildOfflineInvoiceNo,
  generateClientSaleId,
} from "@/lib/indexedDB/db";
import { syncPendingSalesQueue, subscribeSyncState } from "@/lib/offlineSyncService";
import { useSettingsStore } from "@/store/useSettingsStore";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { getBranchIdClient } from "@/lib/branch-cookie";
import { normalizeModifiers, getModifiersTotal } from "./usePosCart";

// All handlers accept checkout values as arguments so they never need
// checkout state in their closure — no stale refs, no extra re-renders.
export function usePosActions({
  state,
  dispatch,
  selectedBranch,
  setPrintableSale,
  setKitchenOnlySale,   // ← NEW: triggers ONLY the kitchen slip (used by Send to Kitchen)
  flattenedVariants,
  customers,
  setIsHoldListOpen,
}) {
  const { data: nextAuthSession } = useSession();
  const { session: localSession, receipt: receiptSettings } = useSettingsStore();
  const session = nextAuthSession || localSession;
  const { playBeep } = useBeep();
  const { finance: financeSettings, loyalty: loyaltyConfig, business } = useAppSettings();
  const loyaltyEnabled = business?.loyalty_enabled;

  const [salesData, setSalesData] = useState([]);
  const [isLoadingSales, setIsLoadingSales] = useState(false);
  const [stockData, setStockData] = useState([]);
  const [isLoadingStock, setIsLoadingStock] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    return subscribeSyncState(({ isSyncing: syncing }) => {
      setIsSyncing(Boolean(syncing));
    });
  }, []);

  const syncPendingSales = useCallback(async () => {
    if (!session?.accessToken) return;
    await syncPendingSalesQueue({ accessToken: session.accessToken });
  }, [session?.accessToken]);

  // Note: periodic & online auto-sync is also driven globally by OfflineSyncProvider.
  // Keep this trigger so mounting POS triggers an immediate check when online.
  useEffect(() => {
    if (typeof window !== "undefined" && navigator.onLine && session?.accessToken) {
      syncPendingSales();
    }
  }, [syncPendingSales, session?.accessToken]);

  // ── Helpers — compute totals from cart + discount args (no stale state) ──
  const computeTotals = (cart, { generalDiscount = 0, generalDiscountAmt = 0, wholesaleDiscount = 0, isWholesale = false, adjustment = 0, taxConfig = {}, loyaltyConfig = {}, redeemedPoints = 0, promotionDiscount = 0 }) => {
    // Always coerce to numbers to prevent string concatenation bugs
    const adj = parseFloat(adjustment) || 0;
    const genDisc = parseFloat(generalDiscount) || 0;
    const genDiscAmt = parseFloat(generalDiscountAmt) || 0;
    const whlDisc = parseFloat(wholesaleDiscount) || 0;
    const subtotal = cart.reduce((a, i) => a + i.price * i.quantity, 0);
    const itemDiscounts = cart.reduce((a, i) => a + (i.price * i.quantity * (i.discount / 100)) + ((parseFloat(i.discount_amt) || 0) * i.quantity), 0);
    const wholesaleDiscAmt = isWholesale ? subtotal * (whlDisc / 100) : 0;
    
    // Support both percentage and absolute discount
    const generalDiscAmtFinal = genDiscAmt > 0 ? genDiscAmt : (subtotal * (genDisc / 100));

    // Loyalty Redemption Value
    const redemptionRate = parseFloat(loyaltyConfig?.redemption_rate) || 0;
    const redemptionValue = (parseFloat(redeemedPoints) || 0) * redemptionRate;

    const totalDiscount = itemDiscounts + wholesaleDiscAmt + generalDiscAmtFinal + redemptionValue + (parseFloat(promotionDiscount) || 0);
    const grandTotal = Math.max(0, subtotal - totalDiscount);

    // Tax Calculation
    const enableTax = taxConfig.enableTax !== false && taxConfig.enableTax !== 'false';
    const taxRate = (enableTax && taxConfig.taxRate) ? parseFloat(taxConfig.taxRate) / 100 : 0;
    const taxAmount = grandTotal * taxRate;

    const netTotal = Math.round((grandTotal + adj + taxAmount) * 100) / 100;
    return { subtotal, itemDiscounts, totalDiscount, grandTotal, netTotal, taxAmount, redemptionValue };
  };

  const decrementLocalStock = async (cart) => {
    try {
      await db.transaction('rw', db.variants, async () => {
        for (const item of cart) {
          if (item.variantId) {
            const variant = await db.variants.get(item.variantId);
            if (variant) {
              await db.variants.update(item.variantId, {
                stock: Math.max(0, (variant.stock || 0) - item.quantity)
              });
            }
          }
        }
      });
    } catch (err) {
      console.error("Failed to update local stock during offline sale:", err);
    }
  };

  // ── Fetch Sales ───────────────────────────────────────────────────────────
  const fetchSales = useCallback(async (status) => {
    if (!session?.accessToken || !navigator.onLine) return;
    setIsLoadingSales(true);
    try {
      const branchId = selectedBranch?.id || getBranchIdClient();
      let url = `${process.env.NEXT_PUBLIC_API_BASE_URL}/sales?status=${status}&size=150`;
      if (branchId) url += `&branch_id=${encodeURIComponent(branchId)}`;

      const res = await fetch(url, { headers: { Authorization: `Bearer ${session.accessToken}` } });
      const result = await res.json();
      if (result.status === "success") setSalesData(result.data.data || []);
    } catch { toast.error("Failed to fetch sales"); }
    finally { setIsLoadingSales(false); }
  }, [session?.accessToken, selectedBranch?.id]);

  const handlePayNow = useCallback(async ({
    payments, adjustment, chequeDetails,
    selectedEmployeeIds, generalDiscount, generalDiscountAmt, wholesaleDiscount, activeShiftId,
    redeemedPoints,
    promotionDiscount = 0,
    couponCode = null,
    onSuccess,
    dining_type,
    dining_table_id,
    waiter_id,
    sale_id,
    sendToKitchen = true,
    shouldPrint = true
  }) => {
    if (isProcessing) return;
    setIsProcessing(true);

    let saleData = null;
    // Declared outside `try`: the offline fallback in `catch` needs it too.
    const isRestaurant = business?.business_type?.toLowerCase().includes('restaurant');

    try {
      const isWalkIn = !state.customer && !state.distributor;
      const isManufacturing = business?.business_type === 'manufacturing';

      if (isManufacturing && isWalkIn) {
        toast.error("Manufacturing organizations require a selected partner (Distributor/Customer) to complete transactions.");
        return;
      }

      const taxConfig = financeSettings || {};

      const { netTotal, subtotal, totalDiscount, taxAmount, redemptionValue } = computeTotals(state.cart, {
        generalDiscount, generalDiscountAmt, wholesaleDiscount, isWholesale: state.isWholesale, adjustment, taxConfig,
        loyaltyConfig, redeemedPoints: loyaltyEnabled ? redeemedPoints : 0,
        promotionDiscount
      });

      const totalPaid = payments.reduce((sum, p) => sum + (parseFloat(p.amount) || 0), 0);

      // Allow up to 1-cent rounding tolerance to avoid floating-point false positives
      // between the dialog's displayed total and the independently-recomputed netTotal.
      if (isWalkIn && totalPaid < netTotal - 0.01) {
        toast.error("Walk-in (Guest) customers must pay in full.");
        return;
      }
      if (state.cart.length === 0) {
        toast.error("Cart is empty");
        return;
      }

      // Serial/IMEI-tracked lines must carry their unit identifiers before pay.
      // (Backend enforces this too — this is the friendly client-side check.)
      const missingSerialItem = state.cart.find(
        (it) => it.trackSerial && (!Array.isArray(it.serials) || it.serials.length === 0),
      );
      if (missingSerialItem) {
        toast.error(`Scan or enter the IMEI/serial for "${missingSerialItem.name}" before paying.`);
        return;
      }

      const terminalName = getOrCreateTerminalId();
      const clientSaleId = generateClientSaleId();
      const offlineCreatedAt = new Date();
      const offlineInvoiceNo = buildOfflineInvoiceNo(terminalName);

      const totalGeneralDiscountNum = parseFloat(generalDiscountAmt) > 0 
        ? parseFloat(generalDiscountAmt) 
        : subtotal * (parseFloat(generalDiscount) / 100);
      let distributedGeneralDiscount = 0;

      saleData = {
        client_sale_id: clientSaleId,
        sale_date: offlineCreatedAt.toISOString(),
        branch_id: selectedBranch?.id || getBranchIdClient(),
        customer_id: state.customer?.id,
        distributor_id: state.distributor?.id,
        items: state.cart.map((item, idx) => {
          if (!item.productId || !item.variantId) {
            console.error("Invalid item in cart:", item);
            throw new Error(`Item "${item.name}" has missing ID data. Please remove and re-add it.`);
          }
          const itemSubtotal = item.price * item.quantity;
          let itemLineDiscount;
          let wholesaleDiscAmt;

          if (isRestaurant) {
            const safeDiscountPct = parseFloat(item.discount) || 0;
            const safeDiscountAmt = parseFloat(item.discount_amt) || 0;
            itemLineDiscount = (itemSubtotal * (safeDiscountPct / 100)) + (safeDiscountAmt * item.quantity);
            const safeWholesaleDiscount = parseFloat(wholesaleDiscount) || 0;
            wholesaleDiscAmt = state.isWholesale ? itemSubtotal * (safeWholesaleDiscount / 100) : 0;
          } else {
            // Original code for retail/other POS types
            itemLineDiscount = (itemSubtotal * (item.discount / 100)) + ((parseFloat(item.discount_amt) || 0) * item.quantity);
            wholesaleDiscAmt = state.isWholesale ? itemSubtotal * (wholesaleDiscount / 100) : 0;
          }
          
          const itemProportion = subtotal > 0 ? (itemSubtotal / subtotal) : 0;
          let allocatedGeneralDiscount = 0;
          
          if (totalGeneralDiscountNum > 0) {
            if (idx === state.cart.length - 1) {
              // Last item gets the remainder to avoid 0.01 fractional drops
              allocatedGeneralDiscount = totalGeneralDiscountNum - distributedGeneralDiscount;
            } else {
              allocatedGeneralDiscount = Number((totalGeneralDiscountNum * itemProportion).toFixed(2));
              distributedGeneralDiscount += allocatedGeneralDiscount;
            }
          }

          const finalDiscountAmount = Number((itemLineDiscount + wholesaleDiscAmt + allocatedGeneralDiscount).toFixed(2));

          return {
            product_id: item.productId,
            product_variant_id: item.variantId,
            product_batch_id: item.batchId,
            quantity: item.quantity,
            unit_price: Number(parseFloat(item.price).toFixed(2)),
            discount_amount: finalDiscountAmount,
            manual_discount: Number(itemLineDiscount.toFixed(2)),
            cooking_notes: item.cooking_notes || null,
            modifiers: normalizeModifiers(item.modifiers).map((m) => ({ id: m.id })),
            serials: Array.isArray(item.serials) && item.serials.length > 0 ? item.serials : undefined
          };
        }),
        total_amount: Number(subtotal.toFixed(2)),
        discount_amount: Number(totalDiscount.toFixed(2)),
        payable_amount: Number(netTotal.toFixed(2)),
        net_total: Number(netTotal.toFixed(2)),
        tax_amount: 0,
        paid_amount: Number(totalPaid.toFixed(2)),
        payments: payments,
        cheque_details: payments.some(p => p.payment_method === 'cheque') ? chequeDetails : null,
        notes: `[Terminal: ${terminalName}]`,
        adjustment: Number((parseFloat(adjustment) || 0).toFixed(2)),
        seller_ids: selectedEmployeeIds,
        is_wholesale: state.isWholesale ? 1 : 0,
        shift_id: activeShiftId || null,
        redeemed_points: loyaltyEnabled ? (parseInt(redeemedPoints) || 0) : 0,
        coupon_code: couponCode || null,
        dining_type: dining_type || 'takeaway',
        dining_table_id: dining_table_id || null,
        waiter_id: waiter_id || null,
        send_to_kitchen: true  // Always notify API; sendToKitchen only controls print
      };

      const buildOfflineReceiptSale = () => ({
        ...saleData,
        id: `offline-${clientSaleId}`,
        invoice_number: offlineInvoiceNo,
        created_at: offlineCreatedAt.toISOString(),
        isOffline: true,
        customer: state.customer || null,
        distributor: state.distributor || null,
        sellers: session?.user ? [{ id: session.user.id, name: session.user.name }] : [],
        items: saleData.items.map((item, idx) => {
          const cartItem = state.cart[idx];
          return {
            ...item,
            product_name: cartItem?.name || "Item",
            variant_name: cartItem?.size && cartItem.size !== "Default" ? cartItem.size : "",
            unit: cartItem?.unit || "pc",
            mrp_price: cartItem?.mrp || item.unit_price,
            modifiers: normalizeModifiers(cartItem?.modifiers),
          };
        }),
      });

      const finalizeOfflineSuccess = async (toastFn, message) => {
        if (receiptSettings.autoPrint !== false && (!sale_id || isRestaurant) && shouldPrint) {
          setPrintableSale?.(buildOfflineReceiptSale());
        }

        if (typeof window !== "undefined" && !sale_id) {
          const channel = new BroadcastChannel("pos_customer_display");
          channel.postMessage({
            type: "checkout_success",
            payload: { sale: buildOfflineReceiptSale() },
          });
          channel.close();
        }

        toastFn(message);
        playBeep("success");
        dispatch({ type: "CLEAR_CART" });
        onSuccess?.();
      };

      // --- OFFLINE-FIRST & FIFO LOGIC ---
      // Count only 'pending' / 'syncing' rows so a single permanently errored row
      // never blocks normal online checkout.
      const activeQueueCount = await getActiveQueueCount();
      const shouldQueue = !navigator.onLine || activeQueueCount > 0;
      // Existing tab/hold orders must be queued AS SETTLEMENTS: syncing them via
      // POST /sales would create a brand-new sale instead of closing the open tab.
      const targetSaleId = sale_id || state.activeTabId;
      const settleData = targetSaleId
        ? {
            payments,
            payment_method: saleData.payment_method,
            paid_amount: saleData.paid_amount,
            status: "completed",
            shift_id: saleData.shift_id,
          }
        : null;

      if (shouldQueue) {
        try {
          await queueSale({
            saleData,
            settleData,
            settle_sale_id: targetSaleId || null,
            client_sale_id: clientSaleId,
            terminal_id: terminalName,
            type: targetSaleId ? 'settle' : 'sale',
            invoice_no: offlineInvoiceNo,
            createdAt: offlineCreatedAt,
          });

          await decrementLocalStock(state.cart);

          await finalizeOfflineSuccess(
            !navigator.onLine ? toast.success : toast.info,
            !navigator.onLine
              ? `Offline: Sale ${offlineInvoiceNo} saved & queued`
              : "Sync in progress: Sale queued in order"
          );

          if (navigator.onLine) syncPendingSales();
          return;
        } catch (err) {
          console.error("Failed to queue sale:", err);
          toast.error("Failed to save sale locally");
          return;
        }
      }

      if (!session?.accessToken) {
        toast.error("Please log in to complete the sale");
        return;
      }

      console.log("[Debug] Submitting Sale Payload:", JSON.stringify(saleData, null, 2));

      let res, result;

      if (targetSaleId) {
        // We are checking out an ACTIVE TAB
        // Only enforce the "send to kitchen first" rule when sendToKitchen is not explicitly disabled.
        // If the user unchecked "send to kitchen", they intentionally want to skip kitchen dispatch.
        const hasUnsavedItems = state.cart.some(item => !item.isSaved);
        if (hasUnsavedItems && sendToKitchen !== false) {
          toast.error("You have unsaved items. Please click 'Send to Kitchen' first to append them to the tab before checking out.");
          setIsProcessing(false);
          return;
        }

        res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/sales/${targetSaleId}/settle`, {
          method: "PUT",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.accessToken}` },
          body: JSON.stringify(settleData),
        });
      } else {
        // Normal POST for a brand new sale
        res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/sales`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.accessToken}` },
          body: JSON.stringify(saleData),
        });
      }
      result = await res.json();

      if (result.status === "success") {
        if (receiptSettings.autoPrint !== false && (!sale_id || isRestaurant) && shouldPrint) {
          // Merge cart names into result.data to guarantee receipt has names
          const itemsWithNames = result.data.items?.map(dbItem => {
            const cartItem = state.cart.find(c => 
               c.productId === dbItem.product_id && 
               (c.variantId === dbItem.product_variant_id || (!c.variantId && !dbItem.product_variant_id))
            );
            if (cartItem) {
              return { ...dbItem, product_name: cartItem.name, variant_name: cartItem.size, unit: cartItem.unit };
            }
            return dbItem;
          }) || result.data.items || [];
          
          setPrintableSale?.({ ...result.data, items: itemsWithNames, sendToKitchen });
        }
        toast.success(sale_id ? "KOT orders sent to kitchen successfully!" : "Sale completed successfully");
        playBeep("success");

        // Broadcast checkout success to the secondary customer display
        if (typeof window !== "undefined" && !sale_id) {
          const channel = new BroadcastChannel("pos_customer_display");
          channel.postMessage({
            type: "checkout_success",
            payload: {
              sale: result.data
            }
          });
          channel.close();
        }

        dispatch({ type: "CLEAR_CART" });
        onSuccess?.();
        fetchSales("draft"); // Refresh the Hold Sales list so the settled order is removed
        if (sale_id) {
          window.location.hash = "#/dining";
        }
      } else {
        toast.error(result.message || "Failed to complete sale");
        playBeep("error");
      }
    } catch (error) {
      console.error("Sale request failed, queuing locally:", error);
      if (!saleData) {
        // Nothing valid was constructed — never queue an empty payload that
        // would later sync as a garbage sale.
        toast.error("Sale could not be prepared locally. Please fix the cart and try again.");
        playBeep("error");
        return;
      }
      const fallbackTerminal = getOrCreateTerminalId();
      const fallbackClientId = saleData.client_sale_id || generateClientSaleId();
      const fallbackInvoiceNo = buildOfflineInvoiceNo(fallbackTerminal);
      const failedTargetSaleId = sale_id || state.activeTabId;
      const fallbackSettleData = failedTargetSaleId
        ? {
            payments,
            payment_method: saleData.payment_method,
            paid_amount: saleData.paid_amount,
            status: "completed",
            shift_id: saleData.shift_id,
          }
        : null;
      await queueSale({
        saleData: { ...saleData, client_sale_id: fallbackClientId, is_offline_sync: true },
        settleData: fallbackSettleData,
        settle_sale_id: failedTargetSaleId || null,
        client_sale_id: fallbackClientId,
        terminal_id: fallbackTerminal,
        type: failedTargetSaleId ? 'settle' : 'sale',
        invoice_no: fallbackInvoiceNo,
        createdAt: new Date()
      });
      await decrementLocalStock(state.cart);
      if (receiptSettings.autoPrint !== false && (!sale_id || isRestaurant) && shouldPrint) {
        setPrintableSale?.({
          ...saleData,
          id: `offline-${fallbackClientId}`,
          invoice_number: fallbackInvoiceNo,
          created_at: saleData.sale_date || new Date().toISOString(),
          isOffline: true,
          customer: state.customer || null,
          distributor: state.distributor || null,
          sellers: session?.user ? [{ id: session.user.id, name: session.user.name }] : [],
          items: saleData.items.map((item, idx) => {
            const cartItem = state.cart[idx];
            return {
              ...item,
              product_name: cartItem?.name || "Item",
              variant_name: cartItem?.size && cartItem.size !== "Default" ? cartItem.size : "",
              unit: cartItem?.unit || "pc",
              mrp_price: cartItem?.mrp || item.unit_price,
              modifiers: normalizeModifiers(cartItem?.modifiers),
            };
          }),
        });
      }

      // Mirror the offline-success path: wake the customer-facing display too.
      if (typeof window !== "undefined" && !sale_id) {
        const channel = new BroadcastChannel("pos_customer_display");
        channel.postMessage({
          type: "checkout_success",
          payload: {
            sale: {
              ...saleData,
              id: `offline-${fallbackClientId}`,
              invoice_number: fallbackInvoiceNo,
              created_at: saleData.sale_date || new Date().toISOString(),
              isOffline: true,
            },
          },
        });
        channel.close();
      }

      toast.warning(`Network issue: Sale ${fallbackInvoiceNo} queued locally`);
      playBeep("success");
      dispatch({ type: "CLEAR_CART" });
      onSuccess?.();
    } finally {
      setIsProcessing(false);
    }
  }, [state.cart, state.customer, state.isWholesale, state.distributor, session, selectedBranch, receiptSettings, dispatch, setPrintableSale, playBeep, syncPendingSales, isProcessing, business?.business_type, financeSettings, loyaltyConfig, loyaltyEnabled, decrementLocalStock, fetchSales]);


  // ── Delete Sale ───────────────────────────────────────────────────────────
  const deleteSale = useCallback(async (id) => {
    if (!session?.accessToken || !navigator.onLine) return false;
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/sales/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${session.accessToken}` },
      });
      const result = await res.json();
      if (result.status === "success") { toast.success("Sale deleted"); return true; }
    } catch { toast.error("Failed to delete sale"); }
    return false;
  }, [session?.accessToken]);

  const handleHoldSale = useCallback(async ({
    adjustment, selectedEmployeeIds, generalDiscount, generalDiscountAmt, wholesaleDiscount, activeShiftId, onSuccess,
    dining_type, dining_table_id, waiter_id
  }) => {
    if (isProcessing) return;
    if (state.cart.length === 0) return toast.error("Cart is empty");
    setIsProcessing(true);

    const terminalName = localStorage.getItem("pos_terminal_id") || "Main Terminal";
    const { subtotal, totalDiscount, netTotal } = computeTotals(state.cart, {
      generalDiscount, generalDiscountAmt, wholesaleDiscount, isWholesale: state.isWholesale, adjustment,
    });

    const isRestaurant = business?.business_type?.toLowerCase().includes('restaurant');

    const totalGeneralDiscountNum = parseFloat(generalDiscountAmt) > 0 
      ? parseFloat(generalDiscountAmt) 
      : subtotal * (parseFloat(generalDiscount) / 100);
    let distributedGeneralDiscount = 0;

    const saleData = {
      status: "draft",
      branch_id: selectedBranch?.id,
      customer_id: state.customer?.id,
      distributor_id: state.distributor?.id,
      seller_ids: selectedEmployeeIds,
      items: state.cart.map((item, idx) => {
        const itemSubtotal = item.price * item.quantity;
        let itemLineDiscount;
        let wholesaleDiscAmt;

        if (isRestaurant) {
          const safeDiscountPct = parseFloat(item.discount) || 0;
          const safeDiscountAmt = parseFloat(item.discount_amt) || 0;
          itemLineDiscount = (itemSubtotal * (safeDiscountPct / 100)) + (safeDiscountAmt * item.quantity);
          const safeWholesaleDiscount = parseFloat(wholesaleDiscount) || 0;
          wholesaleDiscAmt = state.isWholesale ? itemSubtotal * (safeWholesaleDiscount / 100) : 0;
        } else {
          // Original code for retail/other POS types
          itemLineDiscount = (itemSubtotal * (item.discount / 100)) + ((parseFloat(item.discount_amt) || 0) * item.quantity);
          wholesaleDiscAmt = state.isWholesale ? itemSubtotal * (wholesaleDiscount / 100) : 0;
        }
        
        const itemProportion = subtotal > 0 ? (itemSubtotal / subtotal) : 0;
        let allocatedGeneralDiscount = 0;
        
        if (totalGeneralDiscountNum > 0) {
          if (idx === state.cart.length - 1) {
            // Last item gets the remainder to avoid 0.01 fractional drops
            allocatedGeneralDiscount = totalGeneralDiscountNum - distributedGeneralDiscount;
          } else {
            allocatedGeneralDiscount = Number((totalGeneralDiscountNum * itemProportion).toFixed(2));
            distributedGeneralDiscount += allocatedGeneralDiscount;
          }
        }

        return {
          product_id: item.productId,
          product_variant_id: item.variantId,
          product_batch_id: item.batchId,
          quantity: item.quantity,
          unit_price: Number(parseFloat(item.price).toFixed(2)),
          discount_amount: Number((itemLineDiscount + wholesaleDiscAmt + allocatedGeneralDiscount).toFixed(2)),
          manual_discount: Number(itemLineDiscount.toFixed(2)),
          cooking_notes: item.cooking_notes || null,
          modifiers: normalizeModifiers(item.modifiers).map((m) => ({ id: m.id }))
        };
      }),
      total_amount: Number(subtotal.toFixed(2)),
      discount_amount: Number(totalDiscount.toFixed(2)),
      payable_amount: Number(netTotal.toFixed(2)),
      net_total: Number(netTotal.toFixed(2)),
      tax_amount: 0,
      paid_amount: 0,
      payment_method: "Other",
      notes: `[Held Sale] [Terminal: ${terminalName}]`,
      adjustment: Number((parseFloat(adjustment) || 0).toFixed(2)),
      is_wholesale: state.isWholesale ? 1 : 0,
      shift_id: activeShiftId || null,
      dining_type: dining_type || 'takeaway',
      dining_table_id: dining_table_id || null,
      waiter_id: waiter_id || null
    };

    if (!navigator.onLine) {
      toast.error("Offline: Holding sales is not supported in offline mode.");
      return;
    }

    if (!session?.accessToken) return toast.error("Please log in to hold the sale");

    try {
      let res;
      if (state.activeTabId) {
        // We are updating an existing tab/KOT ticket
        const newItems = saleData.items.filter((_, idx) => !state.cart[idx].isSaved);
        
        if (newItems.length === 0) {
          toast.success("No new items to send to kitchen.");
          dispatch({ type: "CLEAR_CART" });
          if (onSuccess) onSuccess();
          else await fetchSales("draft");
          return;
        }
        
        res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/sales/${state.activeTabId}/append`, {
          method: "PUT",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.accessToken}` },
          body: JSON.stringify({ items: newItems }),
        });
      } else {
        // Creating a new draft/KOT ticket
        res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/sales`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.accessToken}` },
          body: JSON.stringify(saleData),
        });
      }
      
      const result = await res.json();

      if (result.status === "success") {
        toast.success("Sale held successfully");
        playBeep("success");
        
        // ── Kitchen-only print: Send to Kitchen NEVER prints a customer receipt ──
        // Use setKitchenOnlySale so only the kitchen slip fires, not the full receipt.
        if (isRestaurant && result.data) {
          // Merge cart names into result.data to guarantee KOT has names
          const itemsWithNames = result.data.items?.map(dbItem => {
            const cartItem = state.cart.find(c =>
               c.productId === dbItem.product_id &&
               (c.variantId === dbItem.product_variant_id || (!c.variantId && !dbItem.product_variant_id))
            );
            if (cartItem) {
              return { ...dbItem, product_name: cartItem.name, variant_name: cartItem.size };
            }
            return dbItem;
          }) || result.data.items || [];

          // setKitchenOnlySale fires kitchen slip only; setPrintableSale would fire customer receipt too.
          setKitchenOnlySale?.({ ...result.data, items: itemsWithNames, isKOT: true });
        }

        dispatch({ type: "CLEAR_CART" });
        
        if (onSuccess) {
          onSuccess();
        } else if (isRestaurant) {
          // Fallback if onSuccess is not provided
          await fetchSales("draft"); 
        } else {
          await fetchSales("draft");
        }
      } else {
        toast.error(result.message || "Failed to hold sale");
        playBeep("error");
      }
    } catch {
      toast.error("An error occurred while holding sale");
      playBeep("error");
    } finally {
      setIsProcessing(false);
    }
  }, [state.cart, state.customer, state.isWholesale, isProcessing, session, selectedBranch, dispatch, playBeep, fetchSales]);

  // ── Resume Sale ───────────────────────────────────────────────────────────
  const resumeSale = useCallback((sale) => {
    if (!sale.items?.length) return toast.error("This sale has no items");

    const isRestaurant = business?.business_type?.toLowerCase().includes('restaurant');

    const restoredCart = sale.items.map((item) => {
      // 1. Try matching by ID first (Standard)
      let v = flattenedVariants.find(
        (p) => (item.product_variant_id && p.id === item.product_variant_id) ||
          (!item.product_variant_id && p.productId === item.product_id)
      );

      // 2. SMART REPAIR: If ID matching fails, try matching by Barcode (Crucial for DB resets)
      if (!v && item.variant?.barcode) {
        console.warn(`Smart Match: Attempting repair for ${item.product?.name} via barcode ${item.variant.barcode}`);
        v = flattenedVariants.find(p => p.barcode === item.variant.barcode);
      }

      // 3. LAST RESORT: Try matching by Name
      if (!v && item.product?.name) {
        console.warn(`Smart Match: Attempting repair for ${item.product?.name} via name`);
        v = flattenedVariants.find(p => p.fullName?.toLowerCase() === item.product.name.toLowerCase());
      }

      if (v) {
        const restoredModifiers = normalizeModifiers(item.modifiers);
        const restoredPrice = parseFloat(item.unit_price) || v.retailPrice;
        return {
          id: `${v.id}_${Date.now()}_${Math.random()}`, // Unique cart item ID
          productId: v.productId, variantId: v.id,
          barcode: v.barcode, name: v.name, size: v.variantName,
          quantity: parseFloat(item.quantity) || 1,
          price: restoredPrice,
          basePrice: parseFloat((restoredPrice - getModifiersTotal(restoredModifiers)).toFixed(2)),
          modifiers: restoredModifiers,
          mrp: v.mrpPrice || v.retailPrice,
          costPrice: v.costPrice || 0,
          // Scope keys for category / sub-category / brand offers.
          categoryId: v.categoryId || null,
          subCategoryId: v.subCategoryId || null,
          brandId: v.brandId || null,
          // FIX: manual_discount is the TOTAL line discount.
          // The POS cart expects discount_amt to be the PER-UNIT discount.
          // Dividing by quantity prevents double-multiplying the discount.
          discount: 0, // We convert all past percentage discounts into flat amounts upon resume
          discount_amt: (parseFloat(item.manual_discount || item.discount_amount) || 0) / (parseFloat(item.quantity) || 1),
          unit: v.unit || 'pc',
          isSaved: isRestaurant, // Mark as saved so we don't re-send it to kitchen
          cooking_status: item.cooking_status || 'pending'
        };
      }
      return null;
    }).filter(Boolean);

    if (restoredCart.length < sale.items.length) {
      toast.warning(`${sale.items.length - restoredCart.length} items from this draft could not be matched and were removed.`);
    }

    if (!restoredCart.length) return toast.error("Could not match any products from this sale");

    const restoredCustomer = customers.find((c) => c.id === sale.customer_id) || null;
    
    // For restaurants, keep the tab alive in DB. For retail, pull it out (delete it).
    dispatch({ 
      type: "RESUME_SALE", 
      payload: { 
        cart: restoredCart, 
        customer: restoredCustomer, 
        isWholesale: false, 
        activeTabId: isRestaurant ? sale.id : null 
      } 
    });

    if (!isRestaurant) {
      deleteSale(sale.id);
    }
    
    setIsHoldListOpen(false);
    toast.success(isRestaurant ? `Opened Tab ${sale.invoice_number}` : `Resumed sale ${sale.invoice_number}`);
  }, [flattenedVariants, customers, dispatch, deleteSale, setIsHoldListOpen, business]);

  // ── Check Stock ───────────────────────────────────────────────────────────
  const fetchStock = useCallback(async (query) => {
    if (!query || query.length < 2 || !session?.accessToken) return;
    setIsLoadingStock(true);

    if (!navigator.onLine) {
      try {
        // Local search in IndexedDB when offline
        const matches = await db.variants
          .filter(v =>
            v.fullName.toLowerCase().includes(query.toLowerCase()) ||
            v.barcode?.includes(query)
          )
          .toArray();
        setStockData(matches.map(m => ({
          id: m.id,
          name: m.fullName,
          barcode: m.barcode,
          stock: m.stock,
          retail_price: m.retailPrice
        })));
      } catch (err) {
        console.error("Offline stock lookup failed:", err);
      } finally {
        setIsLoadingStock(false);
      }
      return;
    }

    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/products/stock/check?search=${encodeURIComponent(query)}`,
        { headers: { Authorization: `Bearer ${session.accessToken}` } }
      );
      const result = await res.json();
      if (result.status === "success") setStockData(result.data || []);
    } catch { toast.error("Failed to fetch stock info"); }
    finally { setIsLoadingStock(false); }
  }, [session]);

  const clearStockData = useCallback(() => setStockData([]), []);


  return {
    handlePayNow, handleHoldSale,
    fetchSales, deleteSale, resumeSale,
    fetchStock, clearStockData, syncPendingSales,
    salesData, isLoadingSales,
    stockData, isLoadingStock,
    isSyncing,
  };
}
