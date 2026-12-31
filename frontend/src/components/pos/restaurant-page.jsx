"use client";
import { pageTitle } from "@/config/brand";
import { ArrowLeft, Maximize, Minimize, Trash2, Moon, Sun, Calculator as CalculatorIcon, ZoomIn, ZoomOut, Clock, ChevronRight, ChevronLeft, UtensilsCrossed, Search, ChefHat, CreditCard, Utensils, ShoppingBag, Bike, Armchair, User } from "lucide-react";

import { useState, useEffect, useRef, useCallback, useTransition } from "react";
import { toast } from "sonner";
import { useRouter, useSearchParams } from "next/navigation";
import { useTheme } from "next-themes";
import { useSession } from "next-auth/react";
import { useReactToPrint } from "react-to-print";
import { useSettings } from "@/app/hooks/swr/useSettings";
import { useSettingsStore } from "@/store/useSettingsStore";
import { useDebounce } from "@/hooks/useDebounce";
import { useBeep } from "@/hooks/use-beep";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { useHardware } from "./hooks/useHardware";
import { useTranslation } from "@/hooks/useTranslation";
import { useShift } from "@/app/hooks/swr/useShift";

import { usePosData } from "./hooks/usePosData";
import { usePosCart } from "./hooks/usePosCart";
import { usePosActions } from "./hooks/usePosActions";
import {
  HoldListDialog, SaleListDialog, StockCheckDialog, OutOfStockWarningDialog,
  ReturnDialogWrapper, SaleDetailWrapper, VariantSelectorDialog, PaymentDialog
} from "./components/PosDialogs";
import { ReceiptTemplate } from "./ReceiptTemplate";
import { CustomerReceiptTemplate, KitchenSlipTemplate } from "./RestaurantReceiptTemplate";
import { ModifierSelectorDialog } from "./components/ModifierSelectorDialog";
import { InvoiceA4Template } from "./InvoiceA4Template";
import { ShiftManagerDialog } from "./components/ShiftManagerDialog";
import BatchSelectorDialog from "./components/BatchSelectorDialog";
import Calculator from "./components/Calculator";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { format } from "@/lib/date-utils";
import { TableSelectionDialog } from "./components/TableSelectionDialog";
import { UtilitySidebar } from "./components/UtilitySidebar";
import { AnimatedCounter } from "@/components/ui/animated-counter";
import { customModule } from "@/lib/moduleOverrides";

export default function RestaurantPosPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryDiningType = searchParams ? searchParams.get("dining_type") : null;
  const queryTableId = searchParams ? searchParams.get("dining_table_id") : null;
  const queryTableNum = searchParams ? searchParams.get("table_number") : null;
  const querySaleId = searchParams ? searchParams.get("sale_id") : null;
  const { theme, setTheme } = useTheme();
  const { data: nextAuthSession } = useSession();
  const { receipt: receiptSettings, setReceiptSettings, business: localBusiness, setBusinessSettings, setGeneralSettings, session: localSession } = useSettingsStore();
  const session = nextAuthSession || localSession;
  const { useBusinessSettings, useModularSettings, updateModularSettings } = useSettings();
  const { data: businessResponse } = useBusinessSettings();
  const { data: posResponse } = useModularSettings("pos");
  const { data: generalResponse } = useModularSettings("general");
  const { business, can, loyalty, general, refreshSettings, formatCurrency, localization, finance } = useAppSettings();
  const { t } = useTranslation();
  const { playBeep } = useBeep();

  const { useActiveShift, openShift, closeShift } = useShift();
  const { data: activeShiftRes, isLoading: isShiftLoading } = useActiveShift();
  const activeShift = activeShiftRes?.data || null;
  const [isShiftManagerOpen, setIsShiftManagerOpen] = useState(false);

  // Shift module entitlement — mirrors Settings > POS toggle gating.
  // Without the module, shifts stay off even if stored requireShift is true.
  const isShiftEnabled = can('shift_management',
    business?.plan?.features?.includes('shift_management') ||
    business?.plan?.features?.includes('all_features') ||
    customModule(business?.module_overrides, 'shift_management') ||
    business?.subscription_tier === 'Enterprise'
  );




  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);

  const handleThemeToggle = useCallback(async () => {
    const newTheme = theme === "dark" ? "light" : "dark";
    setTheme(newTheme);
    if (general) {
      await updateModularSettings('general', {
        ...general,
        interface: { ...(general.interface || {}), theme: newTheme }
      });
      if (refreshSettings) refreshSettings();
    }
  }, [theme, general, updateModularSettings, refreshSettings, setTheme]);

  useEffect(() => {
    if (businessResponse?.data) setBusinessSettings(businessResponse.data);
    if (posResponse?.data) setReceiptSettings(posResponse.data);
    if (generalResponse?.data) setGeneralSettings(generalResponse.data);
  }, [businessResponse, posResponse, generalResponse, setBusinessSettings, setReceiptSettings, setGeneralSettings]);

  // ── Core hooks ─────────────────────────────────────────────────────────────
  const {
    allProducts, flattenedVariants, customers, distributors,
    activeEmployees, branches, selectedBranch, setSelectedBranch,
    addCustomerToList, addDistributorToList, refreshData, forceReset, isLoading
  } = usePosData();

  const { state, dispatch, handleSelectCustomer, handleSelectDistributor } = usePosCart();

  const [isPending, startTransition] = useTransition();
  const [activeDialog, setActiveDialog] = useState(null);
  const [selectedProductForVariants, setSelectedProductForVariants] = useState(null);
  const [modifierPickerItem, setModifierPickerItem] = useState(null);
  const [selectedReturnSale, setSelectedReturnSale] = useState(null);
  const [selectedSaleDetail, setSelectedSaleDetail] = useState(null);
  const [printableSale, setPrintableSale] = useState(null);     // → customer receipt (then kitchen)
  const [kitchenOnlySale, setKitchenOnlySale] = useState(null); // → kitchen slip ONLY (Send to Kitchen)
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [stockSearch, setStockSearch] = useState("");
  const [terminalName, setTerminalName] = useState("");
  const [availableBatches, setAvailableBatches] = useState([]);
  const [itemPendingBatch, setItemPendingBatch] = useState(null);
  const [itemPendingOutStock, setItemPendingOutStock] = useState(null);
  const [pendingPaymentArgs, setPendingPaymentArgs] = useState(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [productSearch, setProductSearch] = useState("");
  const debouncedProductSearch = useDebounce(productSearch, 300);
  // Restaurant-specific state
  const [activeDiningType, setActiveDiningType] = useState(queryDiningType || "dine_in");
  const [manualTableId, setManualTableId] = useState(queryTableId || "");
  const [manualTableNum, setManualTableNum] = useState(queryTableNum || "");
  const [activeSalesTab, setActiveSalesTab] = useState("recent");
  const [activeOrderFilter, setActiveOrderFilter] = useState("all");
  const [menuSearch, setMenuSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("all");
  const [vegFilter, setVegFilter] = useState({ veg: false, nonVeg: false, egg: false });
  const debouncedStockSearch = useDebounce(stockSearch, 400);

  useEffect(() => {
    const saved = localStorage.getItem("pos_terminal_id");
    if (saved) setTerminalName(saved);

    // SEO & Branding
    document.title = pageTitle("Terminal Control Deck");
    let meta = document.querySelector('meta[name="description"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = "description";
      document.head.appendChild(meta);
    }
    meta.content = "High-velocity POS terminal with advanced inventory management and multi-branch synchronization.";
  }, []);

  const businessType = (session?.user?.organization?.business_type || "").toLowerCase();
  const isManufacturing = businessType === "manufacturing";
  const isRestaurant = businessType === "restaurant";

  useEffect(() => {
    if (isManufacturing && !state.isWholesale && flattenedVariants.length > 0) {
      dispatch({ type: "TOGGLE_WHOLESALE", payload: { isWholesale: true, flatVariants: flattenedVariants, isManufacturing } });
    }
  }, [isManufacturing, flattenedVariants, state.isWholesale, dispatch]);

  useEffect(() => {
    if (posResponse?.data?.showRecentOrders === false && activeSalesTab === "recent") {
      setActiveSalesTab("hold");
    }
  }, [posResponse?.data?.showRecentOrders, activeSalesTab]);

  useEffect(() => {
    if (posResponse?.data?.enableWholesale && flattenedVariants.length > 0 && !state.isWholesale && state.cart.length === 0 && !state.customer) {
      dispatch({ type: "TOGGLE_WHOLESALE", payload: { isWholesale: true, flatVariants: flattenedVariants, isManufacturing } });
    }
  }, [posResponse, flattenedVariants, dispatch, state.isWholesale, state.cart.length, state.customer, isManufacturing]);

  const editModeRef = useRef("search");
  const selectedIndexRef = useRef(0);
  const cartRef = useRef(state.cart);
  const cartItemRefs = useRef(new Map());
  const cartContainerRef = useRef(null);
  const cartEndRef = useRef(null);
  const printRef = useRef(null);
  const searchRef = useRef(null);
  const checkoutRef = useRef(null);
  const recentOrdersScrollRef = useRef(null);
  const barcodeBufferRef = useRef("");
  const lastKeyTimeRef = useRef(0);

  const [lastAddedItemId, setLastAddedItemId] = useState(null);
  const [highlightedCartItemId, setHighlightedCartItemId] = useState(null);
  const highlightTimeoutRef = useRef(null);

  const focusAndHighlightCartItem = useCallback((itemId) => {
    setLastAddedItemId(itemId);
    setHighlightedCartItemId(itemId);
    if (highlightTimeoutRef.current) clearTimeout(highlightTimeoutRef.current);
    highlightTimeoutRef.current = setTimeout(() => {
      setHighlightedCartItemId(null);
    }, 2000);
  }, []);

  useEffect(() => { cartRef.current = state.cart; }, [state.cart]);

  // Smoothly scroll to the newly added or updated cart item
  useEffect(() => {
    if (state.cart.length > 0) {
      const targetId = lastAddedItemId || state.cart[state.cart.length - 1]?.id;
      if (!targetId) return;

      const timer = setTimeout(() => {
        const el = cartItemRefs.current.get(targetId);
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "nearest" });
        } else if (cartEndRef.current) {
          cartEndRef.current.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
      }, 50);

      return () => clearTimeout(timer);
    }
  }, [state.cart, lastAddedItemId]);

  useEffect(() => {
    const handleBeforeUnload = (e) => { if (state.cart.length > 0) { e.preventDefault(); e.returnValue = ""; } };
    const handlePopState = (e) => {
      if (state.cart.length > 0) {
        if (!window.confirm("Active sale in progress. Are you sure you want to leave?")) window.history.pushState(null, "", window.location.href);
        else router.push("/");
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    window.history.pushState(null, "", window.location.href);
    window.addEventListener("popstate", handlePopState);
    return () => { window.removeEventListener("beforeunload", handleBeforeUnload); window.removeEventListener("popstate", handlePopState); };
  }, [state.cart.length, router]);

  const handleDashboardExit = useCallback(() => {
    if (state.cart.length > 0) {
      if (window.confirm("You have items in your cart. Are you sure you want to exit to the Dashboard?")) router.push("/");
    } else router.push("/");
  }, [state.cart.length, router]);

  const handleToggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().then(() => setIsFullscreen(true));
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen().then(() => setIsFullscreen(false));
      }
    }
  }, []);

  const {
    handlePayNow: rawHandlePayNow, handleHoldSale: rawHandleHoldSale, fetchSales, deleteSale, resumeSale,
    fetchStock, clearStockData, salesData, isLoadingSales, stockData, isLoadingStock, syncPendingSales, searchSales
  } = usePosActions({
    state, dispatch, selectedBranch, setPrintableSale,
    setKitchenOnlySale,   // ← Send to Kitchen uses this to print kitchen slip only
    flattenedVariants, customers, setIsHoldListOpen: (open) => setActiveDialog(open ? 'holdList' : null),
  });

  const {
    isReady: isHardwareReady, selectedScalePort, selectedDisplayPort, currentWeight,
    openDrawer, printReceipt, printRawReceipt, updateDisplay, startScaleListening, stopScaleListening
  } = useHardware();

  // Update Customer Display when cart changes
  useEffect(() => {
    if (isHardwareReady && selectedDisplayPort) {
      if (state.cart.length > 0) {
        const subtotal = state.cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);

        // Grab the last item in the cart array (most recently scanned)
        const lastItem = state.cart[state.cart.length - 1];

        // Line 1: Item Name (Truncated to exactly 20 chars to prevent overflow)
        const line1 = lastItem.name.substring(0, 20);

        // Line 2: Qty x Price on left, Total on right
        const priceStr = `${lastItem.quantity}x${lastItem.price.toFixed(2)}`;
        const totalStr = `T:${subtotal.toFixed(2)}`;
        const spaceCount = Math.max(1, 20 - priceStr.length - totalStr.length);
        const line2 = `${priceStr}${" ".repeat(spaceCount)}${totalStr}`;

        updateDisplay(line1, line2);
      } else {
        updateDisplay("WELCOME", "-- HAVE A NICE DAY AND THANK YOU --");
      }
    }
  }, [state.cart, isHardwareReady, selectedDisplayPort, updateDisplay]);

  const kitchenPrintRef = useRef(null);
  // Use a ref to always read the latest printableSale inside callbacks (avoids stale closure)
  const printableSaleRef = useRef(printableSale);
  useEffect(() => { printableSaleRef.current = printableSale; }, [printableSale]);

  const kitchenOnlySaleRef = useRef(kitchenOnlySale);
  useEffect(() => { kitchenOnlySaleRef.current = kitchenOnlySale; }, [kitchenOnlySale]);

  const handleKitchenPrint = useReactToPrint({
    contentRef: kitchenPrintRef,
    documentTitle: `KitchenSlip_${printableSale?.invoice_number || kitchenOnlySale?.invoice_number || "Draft"}`,
    onAfterPrint: () => {
      // Clear whichever state triggered this kitchen print
      if (kitchenOnlySaleRef.current) setKitchenOnlySale(null);
      else setPrintableSale(null);
    },
  });

  const handleKitchenPrintRef = useRef(handleKitchenPrint);
  useEffect(() => { handleKitchenPrintRef.current = handleKitchenPrint; });

  // needsKitchenPrint: print kitchen slip for any checkout where sendToKitchen isn't explicitly false
  const needsKitchenPrint = (sale) =>
    sale &&
    sale.sendToKitchen !== false;

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: `Receipt_${printableSale?.invoice_number || "Draft"}`,
    onAfterPrint: () => {
      // After the customer receipt is done, fire the kitchen slip if needed
      const sale = printableSaleRef.current;
      if (needsKitchenPrint(sale) && kitchenPrintRef.current) {
        setTimeout(() => handleKitchenPrintRef.current?.(), 300);
      } else {
        setPrintableSale(null);
      }
    },
  });

  const handlePrintRef = useRef(handlePrint);
  useEffect(() => { handlePrintRef.current = handlePrint; });

  const isPrintingRef = useRef(false);

  useEffect(() => {
    if (printableSale) {
      if (isPrintingRef.current) return;
      isPrintingRef.current = true;

      const needsKitchen = needsKitchenPrint(printableSale);

      // ── Hardware (silent) path ──────────────────────────────────────────
      if (isHardwareReady) {
        const printSilently = async () => {
          // 1. Print customer receipt silently
          const isRawEscPos = receiptSettings?.invoiceTemplate === 'raw_escpos_80' || receiptSettings?.invoiceTemplate === 'raw_escpos_58';
          let customerOk = false;
          
          if (isRawEscPos) {
              const { generateRawRestaurantReceiptBuffer, generateRawKitchenSlipBuffer } = await import('@/lib/raw-receipt-service');
              const buffer = await generateRawRestaurantReceiptBuffer(printableSale, receiptSettings, business, selectedBranch, terminalName);
              customerOk = await printRawReceipt(buffer);
              
              if (needsKitchen) {
                const kBuffer = await generateRawKitchenSlipBuffer(printableSale, receiptSettings);
                await printRawReceipt(kBuffer);
              }
          } else if (printRef.current) {
              const customerHtml = printRef.current.innerHTML;
              customerOk = await printReceipt(customerHtml);
              
              if (needsKitchen && kitchenPrintRef.current) {
                const kitchenHtml = kitchenPrintRef.current.innerHTML;
                await printReceipt(kitchenHtml);
              }
          }

          if (customerOk) {
            setPrintableSale(null);
          } else {
            // Fallback: browser print for customer receipt
            handlePrintRef.current();
            // Kitchen slip handled inside handlePrint.onAfterPrint
          }
        };
        printSilently();
        return;
      }

      // ── Browser print path ──────────────────────────────────────────────
      // Always print customer receipt first; kitchen slip fires in onAfterPrint
      const t = setTimeout(() => {
        if (printRef.current) {
          handlePrintRef.current();
        }
      }, 500);
      return () => clearTimeout(t);
    } else {
      isPrintingRef.current = false;
    }
  }, [printableSale, receiptSettings, business, isHardwareReady, printReceipt, printRawReceipt, selectedBranch, handlePrintRef]);

  // ── Kitchen-only print trigger (Send to Kitchen – no customer receipt) ────
  const isKitchenPrintingRef = useRef(false);
  useEffect(() => {
    if (!kitchenOnlySale) {
      isKitchenPrintingRef.current = false;
      return;
    }
    if (isKitchenPrintingRef.current) return;
    isKitchenPrintingRef.current = true;

    // Hardware (silent) path
    if (isHardwareReady) {
      (async () => {
        const isRawEscPos = receiptSettings?.invoiceTemplate === 'raw_escpos_80' || receiptSettings?.invoiceTemplate === 'raw_escpos_58';
        if (isRawEscPos) {
           const { generateRawKitchenSlipBuffer } = await import('@/lib/raw-receipt-service');
           const kBuffer = await generateRawKitchenSlipBuffer(kitchenOnlySale, receiptSettings);
           await printRawReceipt(kBuffer);
        } else if (kitchenPrintRef.current) {
           const kitchenHtml = kitchenPrintRef.current?.innerHTML;
           if (kitchenHtml) {
             await printReceipt(kitchenHtml);
           }
        }
        setKitchenOnlySale(null);
      })();
      return;
    }

    // Browser print path
    const t = setTimeout(() => {
      if (kitchenPrintRef.current) {
        handleKitchenPrintRef.current?.();
      }
    }, 400);
    return () => clearTimeout(t);
  }, [kitchenOnlySale, isHardwareReady, printReceipt]);

  const handlePayNow = useCallback((args) => {
    setPendingPaymentArgs(args);
    setActiveDialog('payment');
  }, []);

  const confirmFinalPayment = useCallback(async (paymentData) => {
    if (!pendingPaymentArgs) return;

    // Auto-open cash drawer if hardware is ready
    if (isHardwareReady) {
      openDrawer();
    }

    // Calculate the actual net total after applying the extra discount from the dialog
    const extraDiscountAmt = paymentData.generalDiscountAmt || 0;
    const extraDiscountPct = paymentData.generalDiscount || 0;
    const originalNetTotal = pendingPaymentArgs?.netTotal || 0;
    const discountDeduction = extraDiscountAmt > 0
      ? extraDiscountAmt
      : originalNetTotal * (extraDiscountPct / 100);
    const finalNetTotal = Math.max(0, originalNetTotal - discountDeduction);

    // Merge modal data with original checkout args
    // Convert payments from { method, received } → { payment_method, amount } for usePosActions
    const normalizedPayments = paymentData.payments
      ? paymentData.payments.map(p => ({ payment_method: p.method, amount: p.received, transaction_reference: p.slip_number || null }))
      : [{ payment_method: "cash", amount: paymentData.received || finalNetTotal }];

    const finalizedArgs = {
      ...pendingPaymentArgs,
      netTotal: finalNetTotal,
      payments: normalizedPayments,
      generalDiscountAmt: extraDiscountAmt,
      generalDiscount: extraDiscountPct,
      chequeDetails: paymentData.chequeDetails,
      activeShiftId: activeShift?.id,
      sendToKitchen: paymentData.sendToKitchen,
      shouldPrint: paymentData.shouldPrint ?? true,
    };

    console.log("[Debug] restaurant-page.jsx -> confirmFinalPayment");
    console.log("[Debug] 1. paymentData received from PaymentDialog:", paymentData);
    console.log("[Debug] 2. pendingPaymentArgs:", pendingPaymentArgs);
    console.log("[Debug] 3. finalizedArgs being sent to rawHandlePayNow:", finalizedArgs);

    if (querySaleId) {
      await deleteSale(querySaleId);
      delete finalizedArgs.sale_id; // Ensure we don't hit append
    }

    // Show change on customer display if applicable
    const totalReceived = normalizedPayments.reduce((s, p) => s + (parseFloat(p.amount) || 0), 0);
    const change = totalReceived - finalNetTotal;
    if (isHardwareReady && selectedDisplayPort && change > 0) {
      updateDisplay("CHANGE DUE:", formatCurrency(change));
      setTimeout(() => updateDisplay("WELCOME", "-- HAVE A NICE DAY AND THANK YOU --"), 5000);
    }

    rawHandlePayNow(finalizedArgs);
    setActiveDialog(null);
    setPendingPaymentArgs(null);
  }, [rawHandlePayNow, pendingPaymentArgs, activeShift, isHardwareReady, openDrawer, selectedDisplayPort, updateDisplay]);

  const handleHoldSale = useCallback((args) => rawHandleHoldSale({ ...args, activeShiftId: activeShift?.id }), [rawHandleHoldSale, activeShift]);



  useEffect(() => {
    const handleOnline = () => { setIsOnline(true); syncPendingSales(); };
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    if (navigator.onLine) syncPendingSales();
    return () => { window.removeEventListener('online', handleOnline); window.removeEventListener('offline', handleOffline); };
  }, [syncPendingSales]);

  useEffect(() => {
    fetchSales(activeSalesTab === "recent" ? "completed" : "draft");
  }, [fetchSales, activeSalesTab]);

  const handleAddToCart = useCallback((item, quantity = 1, skipBatchCheck = false, skipStockWarning = false) => {
    // Auto-scale detection for weighted items
    let finalQuantity = quantity;
    const unit = (item.unit || "").toLowerCase();
    const isWeighted = unit === "kg" || unit === "g" || unit === "gram" || unit === "kilogram";

    if (isWeighted && isHardwareReady && selectedScalePort) {
      if (currentWeight > 0) {
        finalQuantity = currentWeight;
        toast.success(`Weight captured: ${currentWeight.toFixed(3)} ${unit}`);
      } else {
        toast.info("Please place item on scale...");
        startScaleListening();
      }
    }

    if (item.variants) {
      if (item.variants.length === 1) {
        const v = item.variants[0];
        handleAddToCart({
          variantId: v.id, productId: v.productId, barcode: v.barcode,
          name: v.name, size: v.variantName, unit: v.unit,
          retailPrice: v.retailPrice, mrpPrice: v.mrpPrice, wholesalePrice: v.wholesalePrice,
          stock: v.stock,
          batches: v.batches,
          modifierGroups: item.modifierGroups || []
        }, finalQuantity);
      } else {
        startTransition(() => {
          setSelectedProductForVariants(item);
          setActiveDialog('variants');
        });
      }
      return;
    }

    // --- ADD-ONS: ask before the line is created ---
    // Products linked to modifier groups come back from
    // GET /products/active/list with modifierGroups[]. Once the cashier has
    // chosen, item.modifiers is set and this branch is skipped.
    const modifierGroups = (item.modifierGroups || []).filter(
      (group) => group?.is_active !== false && (group.modifiers || []).length > 0
    );
    if (modifierGroups.length > 0 && !item.modifiers) {
      setModifierPickerItem({ item, quantity: finalQuantity });
      setActiveDialog('modifiers');
      return;
    }

    // --- RESTAURANT POS: BYPASS OUT-OF-STOCK ALERT ---
    // In a restaurant environment, dishes (e.g., Fried Rice, Burgers) are prepared on demand
    // and naturally have 0 finished-goods inventory. Disabling the insufficient stock blocking dialog
    // so items can be added directly to the ticket without interruption.
    /*
    const isOutOfStock = (item.stock || 0) <= 0;
    if (isOutOfStock && !skipStockWarning && receiptSettings?.showInsufficientStockAlert !== false) {
      const positiveBatches = (item.batches || []).filter(b => parseFloat(b.quantity) > 0);
      startTransition(() => {
        setItemPendingOutStock({ item, quantity: finalQuantity });
        setAvailableBatches(positiveBatches);
        setActiveDialog('outOfStock');
      });
      return;
    }
    */

    if (!skipBatchCheck && item.variantId) {
      const batches = item.batches || [];
      if (batches.length > 1) {
        const pricingMode = receiptSettings?.posPricingMode || 'fifo';
        const forceOnConflict = receiptSettings?.enableBatchSelection === true;
        let shouldShowSelector = false;
        if (pricingMode === 'manual_batch') shouldShowSelector = true;
        else if (pricingMode === 'fifo' && forceOnConflict) {
          const prices = new Set(batches.map(b => parseFloat(b.selling_price).toFixed(2)));
          if (prices.size > 1) shouldShowSelector = true;
        }
        if (shouldShowSelector) {
          startTransition(() => {
            setAvailableBatches(batches);
            setItemPendingBatch({ item, quantity: finalQuantity });
            setActiveDialog('batch');
          });
          return;
        }
      }
    }

    const cart = cartRef.current;
    const existingIndex = cart.findIndex((ci) => ci.variantId === item.variantId && (!item.batchId || ci.batchId === item.batchId));
    const targetKey = existingIndex > -1 ? cart[existingIndex].id : `${item.variantId || item.productId || item.id}_${item.batchId || 'default'}`;
    focusAndHighlightCartItem(targetKey);

    dispatch({ type: "ADD_ITEM", payload: { product: item, quantity: finalQuantity, batchId: item.batchId, price: item.price } });
    playBeep("scan");
  }, [dispatch, playBeep, session, receiptSettings, isHardwareReady, selectedScalePort, currentWeight, startScaleListening, focusAndHighlightCartItem]);

  const handleBatchSelect = useCallback((batch) => {
    const { item, quantity } = itemPendingBatch;
    handleAddToCart({
      ...item, batchId: batch.id,
      price: state.isWholesale ? batch.wholesale_price : batch.selling_price
    }, quantity, true);
    setActiveDialog(null);
    setItemPendingBatch(null);
  }, [handleAddToCart, itemPendingBatch, state.isWholesale]);

  const handleModifierConfirm = useCallback((modifiers) => {
    if (!modifierPickerItem) return;
    const { item, quantity } = modifierPickerItem;
    // modifierGroups is cleared so handleAddToCart doesn't prompt again.
    handleAddToCart({ ...item, modifiers, modifierGroups: null }, quantity);
    setModifierPickerItem(null);
  }, [handleAddToCart, modifierPickerItem]);

  const handleBatchSelectOutStock = useCallback((batch) => {
    const { item, quantity } = itemPendingOutStock;
    handleAddToCart({
      ...item, batchId: batch.id,
      price: state.isWholesale ? batch.wholesale_price : batch.selling_price
    }, quantity, true, true);
    setActiveDialog(null);
    setItemPendingOutStock(null);
  }, [handleAddToCart, itemPendingOutStock, state.isWholesale]);

  const [wholesaleDiscount, setWholesaleDiscount] = useState(0);
  const handleWholesaleToggle = useCallback(() => {
    const next = !state.isWholesale;
    dispatch({ type: "TOGGLE_WHOLESALE", payload: { isWholesale: next, flatVariants: flattenedVariants, isManufacturing } });
    if (!next) setWholesaleDiscount(0);
  }, [state.isWholesale, flattenedVariants, dispatch, isManufacturing]);

  const resetSale = useCallback(() => {
    dispatch({ type: "CLEAR_CART" });
    setLastAddedItemId(null);
    setHighlightedCartItemId(null);
    editModeRef.current = "search";
    searchRef.current?.focus();
  }, [dispatch]);

  const handleUtilityAction = useCallback((actionKey) => {
    switch (actionKey) {
      case "hold":
        handleHoldSale({
          adjustment: 0,
          generalDiscount: 0,
          generalDiscountAmt: 0,
          wholesaleDiscount: 0,
          selectedEmployeeIds: [],
          onSuccess: resetSale,
          dining_type: activeDiningType,
          dining_table_id: manualTableId || queryTableId,
          waiter_id: null
        });
        break;
      case "holdList":
        if (fetchSales) fetchSales("draft");
        setActiveDialog('holdList');
        break;
      case "saleList":
        if (fetchSales) fetchSales("completed");
        setActiveDialog('saleList');
        break;
      case "checkStock":
        setActiveDialog('stock');
        break;
      case "openDrawer":
        if (openDrawer) {
          openDrawer();
        }
        break;
      case "reports":
        router.push("/reports");
        break;
      case "printZRead":
        if (activeShift) {
          window.open(`/reports/sales/product?shift_id=${activeShift.id}&view=generated&auto_print=true`, "_blank");
        } else {
          toast.error("You must have an active shift to print the Z-Read.");
        }
        break;
      case "inventory":
        router.push("/products");
        break;
    }
  }, [router, handleHoldSale, fetchSales, activeDiningType, manualTableId, queryTableId, resetSale, openDrawer]);

  const toggleFullScreen = useCallback(() => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen();
    else document.exitFullscreen?.();
  }, []);

  useEffect(() => {
    const h = () => setIsFullScreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", h);
    return () => document.removeEventListener("fullscreenchange", h);
  }, []);

  useEffect(() => {
    const cart = state.cart;
    if (cart.length > 0) {
      setTimeout(() => {
        searchRef.current?.focus();
        editModeRef.current = "search";
      }, 50);
    }
  }, [state.cart.length]);

  // ── Keyboard handler ────────────────────────────────────────────────────────
  useEffect(() => {
    const handler = (e) => {
      const now = Date.now();
      const diff = now - lastKeyTimeRef.current;
      lastKeyTimeRef.current = now;

      if (e.key === "Enter" && barcodeBufferRef.current.length >= 4) {
        const code = barcodeBufferRef.current;
        barcodeBufferRef.current = "";
        if (code.startsWith("20") && code.length === 13) {
          const productId = code.substring(2, 7);
          const weight = parseInt(code.substring(7, 12), 10) / 1000;
          const match = flattenedVariants.find(v => v.barcode === productId);
          if (match) {
            e.preventDefault();
            handleAddToCart({
              variantId: match.id, productId: match.productId, barcode: match.barcode,
              name: match.fullName, size: match.variantName, unit: match.unit,
              retailPrice: match.retailPrice, wholesalePrice: match.wholesalePrice,
              stock: match.stock, batches: match.batches, mrpPrice: match.mrpPrice
            }, weight);
            return;
          }
        }
        const match = flattenedVariants.find(v => v.barcode === code);
        if (match) {
          e.preventDefault();
          handleAddToCart({
            variantId: match.id, productId: match.productId, barcode: match.barcode,
            name: match.fullName, size: match.variantName, unit: match.unit,
            retailPrice: match.retailPrice, wholesalePrice: match.wholesalePrice,
            stock: match.stock, batches: match.batches, mrpPrice: match.mrpPrice
          });
          return;
        }
      }

      if (diff < 50 && e.key.length === 1) barcodeBufferRef.current += e.key;
      else barcodeBufferRef.current = e.key.length === 1 ? e.key : "";

      // ── Classic F-Key Shortcuts ───────────────────────────────────────────
      switch (e.key) {
        case "F1":
          e.preventDefault();
          const searchInput = document.getElementById("pos-global-search");
          if (searchInput) { searchInput.focus(); searchInput.select(); }
          break;
        case "F2":
          e.preventDefault();
          resetSale();
          break;
        case "F3":
          e.preventDefault();
          handleHoldSale({ onSuccess: resetSale });
          break;
        case "F4":
          e.preventDefault();
          setActiveDialog('holdList');
          fetchSales("draft");
          break;
        case "F7":
        case "F10":
          e.preventDefault();
          setActiveDialog('saleList');
          fetchSales("completed");
          break;
        case "F9":
          e.preventDefault();
          setActiveDialog('stock');
          clearStockData();
          setStockSearch("");
          break;
        case "F11":
          e.preventDefault();
          openDrawer();
          break;
        case "F12":
          e.preventDefault();
          if (cartRef.current.length > 0) {
            checkoutRef.current?.click?.();
          }
          break;
      }

      if (e.key === "Escape") {
        setActiveDialog(null);
        editModeRef.current = "search"; searchRef.current?.focus(); return;
      }

      const activeEl = document.activeElement;
      const activeTag = activeEl?.tagName?.toLowerCase();
      const isQtyInput = activeEl?.getAttribute("data-cart-qty") === "true";
      const isTypingInField = (activeTag === "input" || activeTag === "textarea" || activeTag === "select") && !isQtyInput;

      if (!isTypingInField && !e.ctrlKey && !e.altKey && !e.metaKey) { /* Single-key shortcuts if needed */ }

      const cart = cartRef.current;
      if (editModeRef.current === "cart" && cart.length > 0) {
        if (e.key === "ArrowDown") {
          const isAtBottom = selectedIndexRef.current === cart.length - 1;
          if (isAtBottom) { e.preventDefault(); checkoutRef.current?.focusCashIn(); return; }
          e.preventDefault();
          const next = Math.min(cart.length - 1, selectedIndexRef.current + 1);
          selectedIndexRef.current = next;
          cartItemRefs.current.get(cart[next].id)?.focusQty();
        }
        if (e.key === "ArrowUp") {
          e.preventDefault();
          const prev = Math.max(0, selectedIndexRef.current - 1);
          selectedIndexRef.current = prev;
          cartItemRefs.current.get(cart[prev].id)?.focusQty();
        }
        if (!isTypingInField && e.key === "Delete") {
          const target = cart[selectedIndexRef.current];
          if (target) {
            e.preventDefault(); dispatch({ type: "REMOVE_ITEM", payload: target.id });
            setTimeout(() => {
              const newCart = cartRef.current;
              if (newCart.length > 0) {
                const nextIdx = Math.min(selectedIndexRef.current, newCart.length - 1);
                selectedIndexRef.current = nextIdx;
                cartItemRefs.current.get(newCart[nextIdx].id)?.focusQty();
              } else { editModeRef.current = "search"; searchRef.current?.focus(); }
            }, 50);
          }
        }
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [
    flattenedVariants, handleAddToCart, dispatch, resetSale,
    handleHoldSale, handlePayNow, fetchSales, clearStockData,
    state.cart.length, checkoutRef, searchRef, setActiveDialog
  ]);

  useEffect(() => {
    if (debouncedStockSearch?.length >= 2) fetchStock(debouncedStockSearch);
    else if (!debouncedStockSearch) clearStockData();
  }, [debouncedStockSearch, fetchStock, clearStockData]);

  const handleLivePreview = useCallback(({ grandTotal, totalDiscount, subtotal }) => {
    setPrintableSale({
      invoice_number: "PREVIEW", created_at: new Date().toISOString(),
      customer_name: state.customer?.name || "Guest Customer",
      items: state.cart.map((item) => ({
        product_name: item.name, quantity: item.quantity, unit_price: item.price,
        total_amount: item.price * item.quantity,
        discount_amount: (item.price * item.quantity) * ((item.discount || 0) / 100),
        product: { name: item.name }, variant_name: item.size,
        modifiers: item.modifiers || []
      })),
      total_amount: subtotal, discount_amount: totalDiscount, payable_amount: grandTotal,
      paid_amount: 0, payment_method: "preview", adjustment: 0, status: "preview",
    });
    playBeep("scan");
  }, [state.customer, state.cart, playBeep]);

  return (
    <div className="flex h-screen w-full bg-[#f8f9fc] dark:bg-[#0f0f11] font-sans text-gray-900 dark:text-slate-100 overflow-hidden transition-colors pr-24">
      {/* LEFT SECTION */}
      <div className="flex-1 flex flex-col min-w-0 pr-4 pl-5 pt-3 pb-4 border-r border-gray-200 dark:border-[#2a2b2e]/50" style={{ zoom: zoomLevel }}>

        {/* TOP POS NAVBAR (Distinct Styled Banner - 100% Opacity) */}
        <div className="bg-white dark:bg-[#1a1b1e] rounded-2xl px-4 py-2.5 mb-3.5 border border-gray-300 dark:border-[#2e3035] shadow-sm flex items-center justify-between shrink-0 opacity-100 gap-3">
          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={() => window.location.href = '/'}
              className="h-8.5 w-8.5 flex items-center justify-center bg-gray-100 dark:bg-[#2e3035] border border-gray-300 dark:border-[#2e3035] rounded-xl hover:bg-indigo-50 dark:hover:bg-indigo-950 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer text-gray-900 dark:text-slate-100 opacity-100"
              title="Back to Dashboard"
            >
              <ArrowLeft className="w-4 h-4 text-gray-900 dark:text-slate-100 opacity-100" />
            </button>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold text-gray-900 dark:text-slate-100 tracking-tight opacity-100 whitespace-nowrap">
                {business?.name || localBusiness?.name || "Restaurant POS"}
              </h1>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 opacity-100 whitespace-nowrap">
                Live POS
              </span>
            </div>
          </div>

          {/* Menu Search Bar in Topbar */}
          <div className="relative flex-1 max-w-sm mx-2">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 dark:text-slate-400 size-3.5" />
            <input
              type="text"
              placeholder="Search menu..."
              value={menuSearch}
              onChange={e => setMenuSearch(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 h-8 rounded-xl border border-gray-200 dark:border-[#2e3035] bg-gray-50 dark:bg-[#202226] text-gray-900 dark:text-slate-100 text-xs focus:outline-none focus:border-indigo-500 focus:bg-white dark:focus:bg-[#1a1b1e] transition-colors"
            />
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {/* Zoom Controls Segment */}
            <div className="flex items-center bg-gray-100 dark:bg-[#2e3035] border border-gray-300 dark:border-[#2e3035] rounded-xl overflow-hidden h-8 opacity-100">
              <button
                onClick={() => setZoomLevel(z => Math.max(0.5, z - 0.1))}
                className="w-8 h-full flex items-center justify-center text-gray-800 dark:text-slate-200 hover:bg-white dark:hover:bg-[#2e3035] hover:text-gray-900 dark:hover:text-white transition-colors cursor-pointer opacity-100"
                title="Zoom Out"
              >
                <ZoomOut className="h-3.5 w-3.5 opacity-100" />
              </button>
              <div className="w-px h-4 bg-gray-300 dark:bg-[#2e3035]" />
              <span className="text-[11px] font-bold text-gray-900 dark:text-slate-100 w-11 text-center h-full flex items-center justify-center font-mono opacity-100">
                {Math.round(zoomLevel * 100)}%
              </span>
              <div className="w-px h-4 bg-gray-300 dark:bg-[#2e3035]" />
              <button
                onClick={() => setZoomLevel(z => Math.min(1.5, z + 0.1))}
                className="w-8 h-full flex items-center justify-center text-gray-800 dark:text-slate-200 hover:bg-white dark:hover:bg-[#2e3035] hover:text-gray-900 dark:hover:text-white transition-colors cursor-pointer opacity-100"
                title="Zoom In"
              >
                <ZoomIn className="h-3.5 w-3.5 opacity-100" />
              </button>
            </div>

            {/* Utilities Segment */}
            <div className="flex items-center bg-gray-100 dark:bg-[#2e3035] border border-gray-300 dark:border-[#2e3035] rounded-xl overflow-hidden h-8 opacity-100">
              <button
                onClick={() => setActiveDialog('shift')}
                className={`w-8 h-full flex items-center justify-center transition-colors cursor-pointer opacity-100 ${activeDialog === 'shift' ? "bg-emerald-200 dark:bg-emerald-900 text-emerald-950 dark:text-emerald-100" : "text-gray-800 dark:text-slate-200 hover:bg-white dark:hover:bg-[#2e3035] hover:text-emerald-600 dark:hover:text-emerald-400"
                  }`}
                title="Shift Management"
              >
                <Clock className="h-3.5 w-3.5 opacity-100" />
              </button>
              <div className="w-px h-4 bg-gray-300 dark:bg-[#2e3035]" />
              <button
                onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
                className="w-8 h-full flex items-center justify-center text-gray-800 dark:text-slate-200 hover:bg-white dark:hover:bg-[#2e3035] hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer opacity-100"
                title="Toggle Theme"
              >
                {theme === "dark" ? <Sun className="h-3.5 w-3.5 opacity-100" /> : <Moon className="h-3.5 w-3.5 opacity-100" />}
              </button>
              <div className="w-px h-4 bg-gray-300 dark:bg-[#2e3035]" />
              <button
                onClick={() => setActiveDialog(activeDialog === 'calculator' ? null : 'calculator')}
                className={`w-8 h-full flex items-center justify-center transition-colors cursor-pointer opacity-100 ${activeDialog === 'calculator' ? "bg-violet-200 dark:bg-violet-900 text-violet-950 dark:text-violet-100" : "text-gray-800 dark:text-slate-200 hover:bg-white dark:hover:bg-[#2e3035] hover:text-violet-600 dark:hover:text-violet-400"
                  }`}
                title="Calculator"
              >
                <CalculatorIcon className="h-3.5 w-3.5 opacity-100" />
              </button>
              <div className="w-px h-4 bg-gray-300 dark:bg-[#2e3035]" />
              <button
                onClick={handleToggleFullscreen}
                className={`w-8 h-full flex items-center justify-center transition-colors cursor-pointer opacity-100 ${isFullscreen ? "bg-rose-200 dark:bg-rose-900 text-rose-950 dark:text-rose-100" : "text-gray-800 dark:text-slate-200 hover:bg-white dark:hover:bg-[#2e3035] hover:text-rose-600 dark:hover:text-rose-400"
                  }`}
                title="Toggle Fullscreen"
              >
                {isFullscreen ? <Minimize className="h-3.5 w-3.5 opacity-100" /> : <Maximize className="h-3.5 w-3.5 opacity-100" />}
              </button>
            </div>

            {/* Clear Action Button with distinct colorful styling - 100% Opacity */}
            <button
              onClick={resetSale}
              className="px-3 h-8 flex items-center gap-1.5 rounded-xl transition-all bg-rose-100 dark:bg-rose-950 border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 hover:bg-rose-200 dark:hover:bg-rose-900 text-xs font-bold cursor-pointer active:scale-95 opacity-100"
              title="Clear Sale"
            >
              <Trash2 className="h-3.5 w-3.5 text-rose-700 dark:text-rose-300 opacity-100" />
              Clear
            </button>
          </div>
        </div>

        {/* ── MENU CATEGORIES (COMPACT POS BAR) ── */}
        <div className="mb-2 shrink-0 opacity-100">
          {/* Compact Category Pills */}
          {(() => {
            const cats = ["all", ...new Set((allProducts || []).map(p => p.category).filter(Boolean))];
            return (
              <div className="flex gap-1.5 overflow-x-auto pb-1" style={{ scrollbarWidth: "none" }}>
                {cats.map(cat => {
                  const count = cat === "all" ? (allProducts || []).length : (allProducts || []).filter(p => p.category === cat).length;
                  const isActive = activeCategory === cat;
                  return (
                    <button
                      key={cat}
                      onClick={() => setActiveCategory(cat)}
                      className={`shrink-0 h-8 px-3.5 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 border cursor-pointer select-none ${isActive
                        ? "bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white shadow-sm ring-1 ring-slate-900/10 dark:ring-white/20"
                        : "bg-white dark:bg-[#1a1b1e] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-[#2e3035] hover:border-slate-300 dark:hover:border-slate-700 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-[#222428]"
                        }`}
                    >
                      <span className="capitalize">{cat === "all" ? "All Items" : cat}</span>
                      <span className={`text-[10px] min-w-5 h-4.5 px-1.5 flex items-center justify-center rounded-md font-mono font-bold transition-colors ${isActive
                        ? "bg-white/20 dark:bg-slate-900/15 text-white dark:text-slate-900"
                        : "bg-slate-100 dark:bg-[#25272c] text-slate-500 dark:text-slate-400"
                        }`}>
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            );
          })()}
        </div>

        {/* PRODUCTS GRID */}
        <div className="flex-1 overflow-y-auto min-h-0 pr-1">
          {(() => {
            const anyVeg = vegFilter.veg || vegFilter.nonVeg || vegFilter.egg;
            const filtered = (allProducts || []).filter(p => {
              if (activeCategory !== "all" && p.category !== activeCategory) return false;
              if (menuSearch && !p.name?.toLowerCase().includes(menuSearch.toLowerCase())) return false;
              return true;
            });
            if (filtered.length === 0) return (
              <div className="flex flex-col items-center justify-center h-48 text-gray-400">
                <span className="text-4xl mb-2">🍽️</span>
                <p className="text-sm">No items found</p>
              </div>
            );
            return (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-2">
                {filtered.map((product, i) => {
                  const matchingLines = state.cart.filter(c => c.productId === product.id);
                  const cartItem = matchingLines[matchingLines.length - 1];
                  const qty = matchingLines.reduce((sum, c) => sum + (parseFloat(c.quantity) || 0), 0);
                  return (
                    <div
                      key={product.id || i}
                      className={`group relative rounded-2xl p-3 border transition-colors duration-150 cursor-pointer flex flex-col justify-between select-none bg-white dark:bg-[#1a1b1e] ${qty > 0
                        ? "border-emerald-500 shadow-sm"
                        : "border-slate-200/90 dark:border-[#27292e] hover:border-slate-300 dark:hover:border-slate-700 hover:shadow-xs"
                        }`}
                      onClick={() => handleAddToCart(product)}
                    >
                      <div>
                        {/* Image / Fallback Container */}
                        {(posResponse?.data?.showProductImage ?? true) && (
                          <div className="relative w-full aspect-[4/3] bg-slate-50 dark:bg-[#141518] rounded-xl mb-2.5 overflow-hidden flex items-center justify-center p-2 border border-slate-100 dark:border-[#25272c] transition-colors">
                            {product.image ? (
                              <img src={product.image} alt={product.name} className="w-full h-full object-contain" />
                            ) : (
                              <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-[#202226] border border-slate-200/60 dark:border-[#2e3035] flex items-center justify-center text-xl shadow-xs">
                                {["🍕", "🍗", "🥗", "🍜", "🌮", "🦞", "🥩", "🍱"][i % 8]}
                              </div>
                            )}

                            {/* Modifier Indicator if product has modifier groups */}
                            {product.modifierGroups?.length > 0 && (
                              <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-md text-[9px] font-bold bg-white/95 dark:bg-black/90 backdrop-blur-xs text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-[#383a40] shadow-2xs">
                                Customizable
                              </span>
                            )}
                          </div>
                        )}

                        {/* Category & Title */}
                        <div className="flex items-center justify-between gap-1 mb-0.5">
                          <span className="text-[10px] font-semibold tracking-wider uppercase text-slate-400 dark:text-slate-500 truncate">
                            {product.category || "Menu"}
                          </span>
                        </div>

                        <h3
                          title={product.name}
                          className="font-bold text-[13px] text-slate-800 dark:text-slate-100 leading-snug line-clamp-2 mb-2 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors"
                        >
                          {product.name}
                        </h3>
                      </div>

                      {/* Bottom Row: Price & Quantity Action */}
                      <div className="flex items-center justify-between gap-1.5 pt-1.5 mt-auto border-t border-slate-100 dark:border-[#25272c] min-w-0">
                        <span className="text-xs sm:text-[13px] font-bold text-slate-900 dark:text-white whitespace-nowrap shrink-0">
                          {product.minRetail ? formatCurrency(product.minRetail) : "-"}
                        </span>

                        {qty > 0 ? (
                          <div
                            className="flex items-center bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-lg p-0.5 shadow-xs shrink-0"
                            onClick={e => e.stopPropagation()}
                          >
                            <button
                              className="w-5 h-5 flex items-center justify-center text-xs font-bold rounded hover:bg-white/20 dark:hover:bg-slate-900/20 active:scale-95 transition-all cursor-pointer"
                              onClick={e => {
                                e.stopPropagation();
                                if (cartItem) {
                                  dispatch({
                                    type: "UPDATE_ITEM",
                                    payload: { id: cartItem.id, quantity: Math.max(0, cartItem.quantity - 1) }
                                  });
                                }
                              }}
                            >−</button>
                            <span className="text-xs font-bold px-1 min-w-[16px] text-center">{qty}</span>
                            <button
                              className="w-5 h-5 flex items-center justify-center text-xs font-bold rounded hover:bg-white/20 dark:hover:bg-slate-900/20 active:scale-95 transition-all cursor-pointer"
                              onClick={e => {
                                e.stopPropagation();
                                handleAddToCart(product);
                              }}
                            >+</button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            className="size-6 sm:size-7 rounded-lg bg-slate-900 hover:bg-emerald-600 dark:bg-slate-800 dark:hover:bg-emerald-600 text-white flex items-center justify-center text-xs sm:text-sm font-bold shadow-xs hover:shadow-sm active:scale-90 transition-all cursor-pointer shrink-0"
                            onClick={e => {
                              e.stopPropagation();
                              handleAddToCart(product);
                            }}
                          >
                            +
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })()}
        </div>

      </div>

      {/* RIGHT SECTION: CART */}
      <div className="w-[400px] shrink-0 bg-white dark:bg-[#1a1b1e] flex flex-col h-full border-l border-gray-200 dark:border-[#2a2b2e] shadow-xl z-10 transition-colors">

        {/* Order Header */}
        <div className="p-4 border-b border-gray-100 dark:border-[#2a2b2e]/60">
          <div className="flex justify-between items-center mb-3 gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="text-lg font-bold text-gray-900 dark:text-slate-100 truncate">
                {querySaleId ? `Order #${querySaleId}` : "New Order"}
              </h2>
              <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-[#25272c] text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-[#383a40] shrink-0">
                {state.cart.length}
              </span>
            </div>

            {/* Waiter / Server selector badge */}
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[#141518] border border-slate-200/80 dark:border-[#27292e] text-slate-700 dark:text-slate-300 shrink-0 hover:border-slate-300 dark:hover:border-[#383a40] transition-colors">
              <User className="size-3.5 text-slate-400 dark:text-slate-500 shrink-0" />
              <select className="bg-transparent text-xs font-medium text-slate-700 dark:text-slate-300 outline-none cursor-pointer max-w-[120px] truncate">
                <option value="" className="bg-white dark:bg-[#1a1b1e] text-slate-900 dark:text-slate-100">{session?.user?.name || "Waiter"}</option>
                {activeEmployees?.map(e => (
                  <option key={e.id} value={e.id} className="bg-white dark:bg-[#1a1b1e] text-slate-900 dark:text-slate-100">{e.name}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Dining Type & Table Selector Row with Increased Height */}
          {(() => {
            const diningOptions = [
              { id: "dine_in", icon: Utensils, label: "Dine In" },
              { id: "takeaway", icon: ShoppingBag, label: "Take Away" },
              { id: "delivery", icon: Bike, label: "Delivery" },
            ];
            const activeIndex = Math.max(0, diningOptions.findIndex((o) => o.id === activeDiningType));

            return (
              <div className="flex items-center gap-2">
                {/* Traversal Segmented Control with Increased Height */}
                <div className="relative flex-1 p-1 bg-slate-100 dark:bg-[#141518] rounded-xl border border-slate-200/70 dark:border-[#27292e] select-none h-11 flex items-center">
                  {/* Sliding indicator background pill */}
                  <div
                    className="absolute top-1 bottom-1 rounded-lg bg-slate-900 dark:bg-emerald-600 text-white shadow-sm transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] pointer-events-none"
                    style={{
                      width: `calc((100% - 8px) / 3)`,
                      transform: `translateX(calc(${activeIndex} * 100%))`,
                    }}
                  />

                  <div className="relative flex w-full h-full">
                    {diningOptions.map((opt) => {
                      const isActive = activeDiningType === opt.id;
                      const Icon = opt.icon;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setActiveDiningType(opt.id)}
                          className={`flex-1 h-full rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors duration-200 cursor-pointer z-10 ${
                            isActive
                              ? "text-white"
                              : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                          }`}
                        >
                          <Icon className={`size-4 transition-colors duration-200 ${isActive ? "text-white" : "text-slate-400 dark:text-slate-500"}`} />
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Table Selector Icon Button with Smooth Expand / Collapse Animation */}
                <div
                  className={`overflow-hidden transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] flex items-center ${
                    activeDiningType === 'dine_in'
                      ? "max-w-[120px] opacity-100 scale-100 pointer-events-auto"
                      : "max-w-0 opacity-0 scale-90 pointer-events-none"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setActiveDialog('tableSelect')}
                    tabIndex={activeDiningType === 'dine_in' ? 0 : -1}
                    className={`relative h-11 px-3 rounded-xl border flex items-center justify-center gap-1.5 transition-all cursor-pointer shrink-0 shadow-xs active:scale-95 ${
                      manualTableNum
                        ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-700 dark:text-emerald-400 font-bold"
                        : "bg-white dark:bg-[#1a1b1e] border-slate-200/90 dark:border-[#2e3035] text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600 hover:bg-slate-50 dark:hover:bg-[#202226]"
                    }`}
                    title={manualTableNum ? (manualTableNum.toLowerCase().startsWith('table') ? manualTableNum : `Table ${manualTableNum}`) : "Select Table"}
                  >
                    <Armchair className="size-4 shrink-0 text-current" />
                    {manualTableNum && (
                      <span className="text-xs font-mono font-bold leading-none whitespace-nowrap">
                        {manualTableNum.replace(/table\s*/i, "")}
                      </span>
                    )}
                  </button>
                </div>
              </div>
            );
          })()}
        </div>

        {/* Cart Items List */}
        <div ref={cartContainerRef} className="flex-1 overflow-y-auto p-3 bg-gray-50/50 dark:bg-[#0f0f11]/30 scroll-smooth">
          {state.cart.length === 0 ? (
            <div className="h-full flex items-center justify-center text-gray-400 dark:text-slate-500">Cart is empty</div>
          ) : (
            <div className="flex flex-col gap-3">
              {state.cart.map((item, idx) => {
                const isHighlighted = highlightedCartItemId === item.id;
                const isLastAdded = lastAddedItemId === item.id;

                return (
                  <div
                    key={item.id || idx}
                    ref={(el) => {
                      if (el) cartItemRefs.current.set(item.id, el);
                      else cartItemRefs.current.delete(item.id);
                    }}
                    className={`group relative p-3 rounded-2xl border transition-all duration-200 select-none ${
                      isHighlighted
                        ? 'bg-emerald-50/60 dark:bg-emerald-950/30 border-emerald-500 dark:border-emerald-500 shadow-sm ring-1 ring-emerald-500/20'
                        : isLastAdded
                          ? 'bg-white dark:bg-[#1a1b1e] border-slate-300 dark:border-slate-700 shadow-xs'
                          : 'bg-white dark:bg-[#1a1b1e] border-slate-200/80 dark:border-[#27292e] hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex gap-3 items-start">
                      {/* Image container: ONLY rendered if product has real image */}
                      {(posResponse?.data?.showProductImage ?? true) && item.image && (
                        <div className="w-12 h-12 rounded-xl bg-slate-50 dark:bg-[#141518] border border-slate-100 dark:border-[#25272c] overflow-hidden shrink-0 flex items-center justify-center p-1">
                          <img src={item.image} className="w-full h-full object-contain" alt={item.name} />
                        </div>
                      )}

                      <div className="flex-1 min-w-0 pr-6">
                        {/* Title & Total Line */}
                        <div className="flex justify-between items-start gap-2 mb-1">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <h4 className="font-bold text-[13px] text-slate-800 dark:text-slate-100 leading-snug truncate">
                                {item.name}
                              </h4>
                              {state.activeTabId && !item.isSaved && (
                                <span className="px-1.5 py-0.5 rounded text-[8px] font-bold bg-emerald-600 text-white uppercase tracking-wider leading-none">
                                  New
                                </span>
                              )}
                            </div>
                            {item.size && item.size !== "Default" && item.size !== item.name && (
                              <p className="text-[11px] text-slate-400 dark:text-slate-500 font-medium truncate mt-0.5">{item.size}</p>
                            )}
                            {item.modifiers?.length > 0 && (
                              <div className="flex flex-wrap gap-1 mt-1.5">
                                {item.modifiers.map((mod) => (
                                  <span
                                    key={mod.id || mod.name}
                                    className="text-[10px] font-medium text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/60 dark:border-emerald-800/40 rounded-md px-1.5 py-0.5 leading-none"
                                  >
                                    + {mod.name}
                                    {parseFloat(mod.price) > 0 ? ` · ${formatCurrency(parseFloat(mod.price))}` : ""}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>

                          <div className="text-right shrink-0">
                            <span className="font-bold text-[13px] text-slate-900 dark:text-white block">
                              {formatCurrency(item.price * item.quantity)}
                            </span>
                            <span className="text-[11px] text-slate-400 dark:text-slate-500 block">
                              {formatCurrency(item.price)}/ea
                            </span>
                          </div>
                        </div>

                        {/* Quantity Stepper */}
                        <div className="flex items-center gap-1.5 mt-2">
                          <div className="inline-flex items-center bg-slate-100 dark:bg-[#202226] border border-slate-200/80 dark:border-[#2e3035] rounded-lg p-0.5">
                            <button
                              className="size-5 rounded flex items-center justify-center text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-[#2a2d33] hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                              onClick={() => {
                                focusAndHighlightCartItem(item.id);
                                dispatch({ type: 'UPDATE_ITEM', payload: { id: item.id, quantity: Math.max(1, item.quantity - 1) } });
                              }}
                            >
                              −
                            </button>
                            <span className="text-xs font-bold w-6 text-center text-slate-800 dark:text-slate-200">
                              {item.quantity}
                            </span>
                            <button
                              className="size-5 rounded flex items-center justify-center text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-[#2a2d33] hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                              onClick={() => {
                                focusAndHighlightCartItem(item.id);
                                dispatch({ type: 'UPDATE_ITEM', payload: { id: item.id, quantity: item.quantity + 1 } });
                              }}
                            >
                              +
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Delete Button */}
                      <button
                        className="absolute top-2.5 right-2.5 size-6 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center justify-center transition-colors cursor-pointer"
                        title="Remove item"
                        onClick={() => dispatch({ type: 'REMOVE_ITEM', payload: item.id })}
                      >
                        <span className="text-xs font-bold">✕</span>
                      </button>
                    </div>
                  </div>
                );
              })}
              <div ref={cartEndRef} className="h-0.5" />
            </div>
          )}
        </div>

        {/* Payment Summary */}
        <div className="p-5 border-t border-gray-200 dark:border-[#2a2b2e] bg-white dark:bg-[#1a1b1e] transition-colors">
          <h3 className="font-bold text-gray-900 dark:text-slate-100 mb-3">Payment Summary</h3>
          <div className="flex justify-between text-sm text-gray-500 dark:text-slate-400 mb-2">
            <span>Sub Total</span>
            <span className="font-semibold text-gray-900 dark:text-slate-100">{formatCurrency(state.cart.reduce((s, i) => s + (i.price * i.quantity), 0))}</span>
          </div>
          {(() => {
            const taxConfig = general?.finance || {};
            const enableTax = taxConfig.enableTax !== false && taxConfig.enableTax !== 'false';
            const taxRate = (enableTax && taxConfig.taxRate) ? parseFloat(taxConfig.taxRate) / 100 : 0;
            const subTotal = state.cart.reduce((s, i) => s + (i.price * i.quantity), 0);
            
            // Replicate usePosActions logic
            const itemDiscounts = state.cart.reduce((a, i) => a + (i.price * i.quantity * (i.discount / 100)) + (parseFloat(i.discount_amt) || 0), 0);
            const grandTotal = subTotal - itemDiscounts;
            const taxAmount = grandTotal * taxRate;
            const netTotal = Math.round((grandTotal + taxAmount) * 100) / 100;

            return (
              <>
                {itemDiscounts > 0 && (
                  <div className="flex justify-between text-sm text-red-500 dark:text-red-400 mb-2">
                    <span>Discount</span>
                    <span className="font-semibold text-red-500">-{formatCurrency(itemDiscounts)}</span>
                  </div>
                )}
                {taxRate > 0 && (
                  <div className="flex justify-between text-sm text-gray-500 dark:text-slate-400 mb-4 pb-4 border-b border-gray-100 dark:border-[#2a2b2e]/60">
                    <span>Tax ({(taxRate * 100).toFixed(1)}%)</span>
                    <span className="font-semibold text-gray-900 dark:text-slate-100">{formatCurrency(taxAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between items-center mb-5 mt-2">
                  <span className="font-bold text-gray-900 dark:text-slate-100">Amount to be Paid</span>
                  {(() => {
                    const currencies = [
                      { code: "LKR", symbol: "Rs" },
                      { code: "USD", symbol: "$" },
                      { code: "EUR", symbol: "€" },
                      { code: "GBP", symbol: "£" },
                      { code: "INR", symbol: "₹" },
                      { code: "QAR", symbol: "QR" },
                      { code: "SAR", symbol: "SR" },
                    ];
                    const found = currencies.find(c => c.code === localization?.currency) || { symbol: "Rs" };
                    const precision = isNaN(parseInt(finance?.precision)) ? 2 : parseInt(finance?.precision);
                    const isBefore = (finance?.currencyPos || "before") === "before";

                    return (
                      <AnimatedCounter
                        value={netTotal || 0}
                        decimals={precision}
                        prefix={isBefore ? found.symbol : ""}
                        suffix={!isBefore ? found.symbol : ""}
                        className="font-bold text-xl text-gray-900 dark:text-white"
                      />
                    );
                  })()}
                </div>

                <div className="flex -mx-5 -mb-5 mt-4 border-t border-slate-200 dark:border-[#2a2b2e] overflow-hidden">
                  <button
                    type="button"
                    className="w-1/2 py-3.5 bg-amber-500 hover:bg-amber-600 active:bg-amber-700 text-white font-bold text-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer border-r border-amber-600/30"
                    disabled={state.cart.length === 0}
                    onClick={() => {
                      rawHandleHoldSale({
                        dining_type: activeDiningType,
                        dining_table_id: manualTableId || queryTableId,
                        waiter_id: null,
                      });
                    }}
                  >
                    <ChefHat className="size-4 shrink-0" />
                    <span>Send to Kitchen</span>
                  </button>

                  <button
                    ref={checkoutRef}
                    type="button"
                    className="w-1/2 py-3.5 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-bold text-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
                    disabled={state.cart.length === 0}
                    onClick={() => {
                      handlePayNow({
                        netTotal,
                        taxAmount,
                        itemDiscounts,
                        adjustment: 0,
                        generalDiscount: 0,
                        generalDiscountAmt: 0,
                        wholesaleDiscount: 0,
                        selectedEmployeeIds: [],
                        dining_type: activeDiningType,
                        dining_table_id: manualTableId || queryTableId,
                        waiter_id: null,
                      });
                    }}
                  >
                    <CreditCard className="size-4 shrink-0" />
                    <span>Pay / Checkout</span>
                  </button>
                </div>
              </>
            );
          })()}
        </div>

      </div>

      {/* ── Utility Sidebar ── */}
      <UtilitySidebar onAction={handleUtilityAction} cartEmpty={state.cart.length === 0} isRestaurant={true} />

      {/* ── All Dialogs ── */}
      <TableSelectionDialog
        isOpen={activeDialog === 'tableSelect'}
        onOpenChange={(open) => setActiveDialog(open ? 'tableSelect' : null)}
        onSelectTable={(table) => {
          setManualTableId(table.id);
          setManualTableNum(table.table_number.charAt(0).toUpperCase() + table.table_number.slice(1));
        }}
      />
      <HoldListDialog isOpen={activeDialog === 'holdList'} onOpenChange={(open) => setActiveDialog(open ? 'holdList' : null)}
        salesData={salesData} isLoadingSales={isLoadingSales} onResume={resumeSale}
        onDelete={(id) => deleteSale(id).then((ok) => ok && fetchSales("draft"))} />

      <BatchSelectorDialog isOpen={activeDialog === 'batch'} onOpenChange={(open) => setActiveDialog(open ? 'batch' : null)}
        batches={availableBatches} onSelect={handleBatchSelect} productName={itemPendingBatch?.item?.name} />

      <SaleListDialog isOpen={activeDialog === 'saleList'} onOpenChange={(open) => setActiveDialog(open ? 'saleList' : null)}
        salesData={salesData} isLoadingSales={isLoadingSales} setPrintableSale={setPrintableSale}
        setSelectedReturnSale={setSelectedReturnSale} setIsReturnDialogOpen={(open) => setActiveDialog(open ? 'return' : null)}
        onSelectSaleDetail={(sale) => { setSelectedSaleDetail(sale); setActiveDialog('detail'); }}
        searchSales={searchSales} />

      <StockCheckDialog isOpen={activeDialog === 'stock'} onOpenChange={(open) => setActiveDialog(open ? 'stock' : null)}
        stockData={stockData} isLoadingStock={isLoadingStock} stockSearch={stockSearch}
        setStockSearch={setStockSearch} selectedBranch={selectedBranch} onAddToCart={handleAddToCart} />

      <OutOfStockWarningDialog 
        isOpen={activeDialog === 'outOfStock'} 
        onOpenChange={(open) => setActiveDialog(open ? 'outOfStock' : null)} 
        product={itemPendingOutStock?.item} 
        availableBatches={availableBatches} 
        onConfirm={() => handleAddToCart(itemPendingOutStock?.item, itemPendingOutStock?.quantity, false, true)} 
        onBatchSelect={handleBatchSelectOutStock} 
      />

      {activeDialog === 'calculator' && <Calculator onClose={() => setActiveDialog(null)} />}

      <VariantSelectorDialog isOpen={activeDialog === 'variants'} onOpenChange={(open) => setActiveDialog(open ? 'variants' : null)}
        product={selectedProductForVariants}
        onSelect={(variant) => handleAddToCart({
          ...variant,
          modifierGroups: selectedProductForVariants?.modifierGroups || []
        })} />

      <ModifierSelectorDialog
        isOpen={activeDialog === 'modifiers'}
        onOpenChange={(open) => {
          setActiveDialog(open ? 'modifiers' : null);
          if (!open) setModifierPickerItem(null);
        }}
        product={modifierPickerItem?.item || null}
        quantity={modifierPickerItem?.quantity || 1}
        onConfirm={handleModifierConfirm}
      />

      <ReturnDialogWrapper isOpen={activeDialog === 'return'} onOpenChange={(open) => setActiveDialog(open ? 'return' : 'saleList')}
        sale={selectedReturnSale} onSuccess={() => fetchSales("completed")} />

      <SaleDetailWrapper isOpen={activeDialog === 'detail'} onOpenChange={(open) => setActiveDialog(open ? 'detail' : null)}
        sale={selectedSaleDetail} onReprint={setPrintableSale} />

      <PaymentDialog
        isOpen={activeDialog === 'payment'}
        onOpenChange={(open) => setActiveDialog(open ? 'payment' : null)}
        netTotal={pendingPaymentArgs?.netTotal || 0}
        onConfirm={confirmFinalPayment}
        paymentMethods={posResponse?.data?.activePaymentMethods || ["cash"]}
        allCustomers={customers}
        selectedCustomer={state.customer}
        onSelectCustomer={(c) => dispatch({ type: 'SET_CUSTOMER', payload: c })}
        enableMultiplePayments={posResponse?.data?.enableMultiplePayments}
        settings={posResponse?.data}
        isRestaurant={true}
      />

      <ShiftManagerDialog
        isOpen={isShiftManagerOpen || activeDialog === 'shift'}
        onClose={() => { setIsShiftManagerOpen(false); setActiveDialog(null); }}
        forceOpen={isShiftEnabled && posResponse?.data?.requireShift === true && !isShiftLoading && !activeShift}
        activeShift={activeShift} openShift={openShift} closeShift={closeShift} branchId={selectedBranch?.id}
      />

      {/* ══ CUSTOMER RECEIPT hidden container ══ */}
      <div style={{ display: "none" }}>
        {receiptSettings?.invoiceTemplate === 'a4_professional' ? (
          <InvoiceA4Template ref={printRef} sale={printableSale} settings={receiptSettings} business={localBusiness} branch={selectedBranch} terminalName={terminalName} />
        ) : (
          <CustomerReceiptTemplate ref={printRef} sale={printableSale} settings={receiptSettings} business={localBusiness} branch={selectedBranch} terminalName={terminalName} />
        )}
      </div>

      {/* ══ KITCHEN SLIP hidden container ══
           Two separate data sources feed the SAME kitchen template:
           • kitchenOnlySale → from "Send to Kitchen" (prints kitchen slip only)
           • printableSale   → from checkout (prints after customer receipt fires)
           Priority: kitchenOnlySale wins; falls back to printableSale if eligible. */}
      {/* Kitchen slip: rendered for kitchenOnlySale (Send to Kitchen) OR printableSale (Checkout) */}
      <div style={{ display: "none" }}>
        {(() => {
          const sale = kitchenOnlySale ||
            (printableSale && printableSale.sendToKitchen !== false
              ? printableSale
              : null);
          return sale ? (
            <KitchenSlipTemplate ref={kitchenPrintRef} sale={sale} settings={receiptSettings} business={localBusiness} />
          ) : null;
        })()}
      </div>

    </div>
  );
}
