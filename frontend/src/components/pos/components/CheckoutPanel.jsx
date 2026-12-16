"use client";

import clsx from "clsx";
import {
  BarChart3,
  ChevronDown,
  Eye,
  FileText,
  Gift,
  History,
  List,
  Package,
  Search,
  ShoppingCart,
} from "lucide-react";
import { useRouter } from "next/navigation";
import {
  forwardRef,
  memo,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useBeep } from "@/hooks/use-beep";
import { useTranslation } from "@/hooks/useTranslation";
import { calculatePromotions } from "@/lib/promotions/engine";
import { EmployeeSelector } from "../employee-selector";

// ─── Static constants (outside component = zero allocation cost per render) ──
export const PAYMENT_METHODS_MAP = [
  { id: "cash", label: "Cash" },
  { id: "card", label: "Card Terminal" },
  { id: "online", label: "Online Transfer" },
  { id: "web", label: "Web Order" },
  { id: "qr", label: "QR Payment" },
  { id: "wallet", label: "Digital Wallet" },
  { id: "cheque", label: "Cheque Basis" },
  // KoKo buy-now-pay-later plus any other manual tender the shop accepts.
  { id: "koko", label: "KoKo / Other" },
  // Redeeming a previously issued exchange slip — settles part of the bill
  // against the value the shop already owes back in goods.
  { id: "exchange_slip", label: "Exchange Slip" },
];

const UTILITY_ACTIONS_CONFIG = [
  { label: "Hold Sale", key: "holdSale", icon: "History" },
  { label: "Hold List", key: "holdList", icon: "List" },
  { label: "Sale List", key: "saleList", icon: "FileText" },
  { label: "Check Stock", key: "checkStock", icon: "Search" },
  { label: "Reports", key: "reports", icon: "BarChart3" },
  { label: "Purchase", key: "purchase", icon: "ShoppingCart" },
  { label: "Inventory", key: "inventory", icon: "Package" },
];

// ─── CheckoutPanel ─────────────────────────────────────────────────────────────
// Owns ALL checkout input state. Receives only cart data + action callbacks.
// Typing cashIn, adjustments, etc. NEVER re-renders CartPanel or ProductGrid.
export const CheckoutPanel = memo(
  forwardRef(
    (
      {
        // Cart data (for totals computation)
        cart,
        isWholesale,
        // Active promotions (offline cache from usePosData) + branch for scoping
        promotions = [],
        branchId = null,
        // Handlers from main-page
        handlePayNow,
        handleHoldSale,
        onHoldList,
        onSaleList,
        onCheckStock,
        // Employee data
        activeEmployees,
        defaultEmployeeIds,
        // Settings
        showReceiptPreview,
        onLivePreview,
        activePaymentMethods,
        customerId,
        selectedCustomer,
        distributorId,
        selectedDistributor,
        // Restaurant Floor Context
        queryDiningType,
        queryTableNum,
        querySaleId,
      },
      ref,
    ) => {
      const router = useRouter();
      const { playBeep } = useBeep();
      const { t } = useTranslation();

      // ── Refs for keyboard navigation ──────────────────────────────────────────
      const cashInRef = useRef(null);
      const adjustmentRef = useRef(null);
      const generalDiscountRef = useRef(null);
      const payNowRef = useRef(null);

      useImperativeHandle(ref, () => ({
        focusCashIn: () => {
          cashInRef.current?.focus();
          cashInRef.current?.select?.();
        },
        focusAdjustment: () => {
          adjustmentRef.current?.focus();
          adjustmentRef.current?.select?.();
        },
        focusDiscount: () => {
          generalDiscountRef.current?.focus();
          generalDiscountRef.current?.select?.();
        },
        clickPayNow: () => {
          if (payNowRef.current) {
            payNowRef.current.click();
            return true;
          }
          return false;
        },
      }));

      // ── All checkout inputs live HERE — typing never bubbles up ───────────────
      const activePMs = useMemo(
        () =>
          activePaymentMethods && activePaymentMethods.length > 0
            ? activePaymentMethods
            : ["cash", "card"],
        [activePaymentMethods],
      );

      const [payments, setPayments] = useState([
        { id: Date.now(), method: activePMs[0] || "cash", amount: 0 },
      ]);
      const [adjustment, setAdjustment] = useState(0);
      const [generalDiscount, setGeneralDiscount] = useState(0);
      const [wholesaleDiscount, setWholesaleDiscount] = useState(0);
      const [selectedEmployeeIds, setSelectedEmployeeIds] = useState(
        defaultEmployeeIds || [],
      );
      const [chequeDetails, setChequeDetails] = useState({
        bank_name: "",
        cheque_number: "",
        cheque_date: "",
        payee_payor_name: "",
      });
      const [redeemedPoints, setRedeemedPoints] = useState(0);
      const [couponCode, setCouponCode] = useState("");

      // Sync defaultEmployeeIds on first load (from session)
      useEffect(() => {
        if (defaultEmployeeIds?.length)
          setSelectedEmployeeIds(defaultEmployeeIds);
      }, [defaultEmployeeIds?.join(",")]); // only re-run if the IDs change

      const {
        finance,
        loyalty: loyaltyConfig,
        business,
        localization,
        formatCurrency,
      } = useAppSettings();
      const _currencies = [
        { code: "LKR", symbol: "Rs" },
        { code: "USD", symbol: "$" },
        { code: "EUR", symbol: "€" },
        { code: "GBP", symbol: "£" },
        { code: "INR", symbol: "₹" },
        { code: "QAR", symbol: "QR" },
        { code: "SAR", symbol: "SR" },
      ];
      const currencyLabel =
        _currencies.find((c) => c.code === (localization?.currency || "LKR"))
          ?.symbol ||
        localization?.currency ||
        "LKR";
      const loyaltyEnabled = business?.loyalty_enabled;
      const isManufacturing = business?.business_type === "manufacturing";

      // ── Totals — computed locally from cart prop ──────────────────────────────
      const totals = useMemo(
        () =>
          cart.reduce(
            (acc, item) => {
              const gross = item.price * item.quantity;
              acc.subtotal += gross;
              acc.totalItemDiscount +=
                gross * (item.discount / 100) +
                (parseFloat(item.discount_amt) || 0) * item.quantity;
              return acc;
            },
            { subtotal: 0, totalItemDiscount: 0 },
          ),
        [cart],
      );

      // ── Promotions / offers — same deterministic engine as the server ──────
      // The server evaluates offers on the amount still owed after manual,
      // wholesale and general discounts. Mirror that distribution here so the
      // preview matches the invoice exactly.
      const promotionCart = useMemo(() => {
        const safeWholesalePct = parseFloat(wholesaleDiscount) || 0;
        const safeGeneralPct = parseFloat(generalDiscount) || 0;

        return cart.map((item, index) => {
          const gross = item.price * item.quantity;
          const lineDiscount =
            gross * ((parseFloat(item.discount) || 0) / 100) +
            (parseFloat(item.discount_amt) || 0) * item.quantity;
          const wholesaleShare = isWholesale
            ? gross * (safeWholesalePct / 100)
            : 0;
          const generalShare = gross * (safeGeneralPct / 100);
          const netAmount = Math.max(
            0,
            gross - lineDiscount - wholesaleShare - generalShare,
          );

          return {
            lineId: item.id || `line-${index}`,
            productId: item.productId,
            variantId: item.variantId,
            categoryId: item.categoryId || null,
            subCategoryId: item.subCategoryId || null,
            brandId: item.brandId || null,
            quantity: item.quantity,
            unitPrice:
              item.quantity > 0 ? netAmount / item.quantity : item.price,
            amount: netAmount,
            costPrice: item.costPrice,
          };
        });
      }, [cart, isWholesale, wholesaleDiscount, generalDiscount]);

      const pricing = useMemo(
        () =>
          calculatePromotions(promotionCart, promotions, {
            channel: "pos",
            branchId: branchId || null,
            customerId: customerId || null,
            isWholesale: Boolean(isWholesale),
            paymentMethod: payments[0]?.method || null,
            couponCode: couponCode.trim()
              ? couponCode.trim().toUpperCase()
              : null,
          }),
        [
          promotionCart,
          promotions,
          branchId,
          customerId,
          isWholesale,
          payments,
          couponCode,
        ],
      );

      const promotionDiscount = pricing?.orderPromotionDiscount || 0;
      const appliedPromotions = pricing?.appliedPromotions || [];
      const nearMissOffer = useMemo(
        () =>
          (pricing?.rejected || []).find(
            (entry) =>
              entry.reasons?.includes("min_qty_not_met") &&
              Number(entry.details?.missing) > 0,
          ) || null,
        [pricing],
      );

      const wholesaleDiscountAmount = useMemo(
        () => (isWholesale ? totals.subtotal * (wholesaleDiscount / 100) : 0),
        [isWholesale, totals.subtotal, wholesaleDiscount],
      );
      const generalDiscountAmount = useMemo(
        () => totals.subtotal * (generalDiscount / 100),
        [totals.subtotal, generalDiscount],
      );

      const redemptionValue = useMemo(() => {
        if (!loyaltyEnabled) return 0;
        const rate = parseFloat(loyaltyConfig?.redemption_rate) || 0;
        return (parseFloat(redeemedPoints) || 0) * rate;
      }, [redeemedPoints, loyaltyConfig, loyaltyEnabled]);

      const totalDiscount = Math.min(
        totals.subtotal,
        totals.totalItemDiscount +
          wholesaleDiscountAmount +
          generalDiscountAmount +
          redemptionValue +
          promotionDiscount,
      );
      const grandTotal = Math.max(0, totals.subtotal - totalDiscount);

      // Tax Calculation
      const taxAmount = useMemo(() => {
        const enableTax =
          finance?.enableTax !== false && finance?.enableTax !== "false";
        const taxRate =
          enableTax && finance?.taxRate ? parseFloat(finance.taxRate) / 100 : 0;
        return grandTotal * taxRate;
      }, [grandTotal, finance]);

      const netTotal =
        Math.round(
          (grandTotal + (parseFloat(adjustment) || 0) + taxAmount) * 100,
        ) / 100;

      const totalPaid = useMemo(
        () => payments.reduce((sum, p) => sum + (parseFloat(p.amount) || 0), 0),
        [payments],
      );
      const balance = totalPaid > netTotal ? totalPaid - netTotal : 0;
      const remaining = netTotal > totalPaid ? netTotal - totalPaid : 0;

      // Auto-sync payment amount only for walk-in (no customer selected).
      // When a customer is selected, cashier controls the amount for credit/partial sales.
      useEffect(() => {
        const hasEntity = !!customerId || !!distributorId;
        if (
          !hasEntity &&
          payments.length === 1 &&
          (payments[0].amount === 0 || payments[0].amount < netTotal) &&
          netTotal > 0
        ) {
          setPayments((prev) => [{ ...prev[0], amount: netTotal }]);
        }
      }, [netTotal, customerId, distributorId]);

      // When a customer/distributor is selected, immediately reset paid amount to 0
      // (cashier will decide how much was paid — could be partial or full credit/due).
      const prevCustomerIdRef = useRef(customerId);
      const prevDistributorIdRef = useRef(distributorId);
      useEffect(() => {
        const wasWalkIn =
          !prevCustomerIdRef.current && !prevDistributorIdRef.current;
        const hasEntityNow = !!customerId || !!distributorId;
        if (wasWalkIn && hasEntityNow) {
          // Customer just selected — reset to 0 so cashier can enter partial/credit amount
          setPayments((prev) => [{ ...prev[0], amount: 0 }]);
        }
        // Also reset to netTotal if customer is cleared (back to walk-in)
        if (
          !hasEntityNow &&
          (prevCustomerIdRef.current || prevDistributorIdRef.current)
        ) {
          setPayments((prev) => [{ ...prev[0], amount: netTotal }]);
        }
        prevCustomerIdRef.current = customerId;
        prevDistributorIdRef.current = distributorId;
      }, [customerId, distributorId]);

      // Broadcast payment updates in real-time to the secondary customer display
      useEffect(() => {
        if (typeof window !== "undefined") {
          const channel = new BroadcastChannel("pos_customer_display");
          channel.postMessage({
            type: "payment_update",
            payload: {
              isOpen: true,
              totalAmount: netTotal,
              selectedMethod: payments[0]?.method || "cash",
              payments: payments.reduce((acc, p) => {
                acc[p.method] =
                  (acc[p.method] || 0) + (parseFloat(p.amount) || 0);
                return acc;
              }, {}),
              balance,
              totalPaid,
            },
          });
          return () => {
            channel.close();
          };
        }
      }, [netTotal, payments, balance, totalPaid]);

      const resetCheckout = useCallback(() => {
        const firstActive =
          PAYMENT_METHODS_MAP.find((pm) => activePMs.includes(pm.id))?.id ||
          "cash";
        setPayments([{ id: Date.now(), method: firstActive, amount: 0 }]);
        setAdjustment(0);
        setGeneralDiscount(0);
        setWholesaleDiscount(0);
        setRedeemedPoints(0);
        setCouponCode("");
        setChequeDetails({
          bank_name: "",
          cheque_number: "",
          cheque_date: "",
          payee_payor_name: "",
        });
      }, [activePMs]);

      // ── Stable toggle ─────────────────────────────────────────────────────────
      const toggleEmployee = useCallback((id) => {
        setSelectedEmployeeIds((prev) =>
          prev.includes(id) ? prev.filter((eid) => eid !== id) : [...prev, id],
        );
      }, []);

      const addPaymentLine = useCallback(() => {
        const firstActive = activePMs[0] || "cash";
        setPayments((prev) => [
          ...prev,
          {
            id: Date.now(),
            method: firstActive,
            amount: remaining > 0 ? remaining : 0,
          },
        ]);
        playBeep("subtle");
      }, [activePMs, remaining, playBeep]);

      const removePaymentLine = useCallback(
        (id) => {
          if (payments.length <= 1) return;
          setPayments((prev) => prev.filter((p) => p.id !== id));
        },
        [payments.length],
      );

      const updatePayment = useCallback((id, field, value) => {
        setPayments((prev) =>
          prev.map((p) => (p.id === id ? { ...p, [field]: value } : p)),
        );
      }, []);

      // Ensure selected methods are always valid
      useEffect(() => {
        setPayments((prev) =>
          prev.map((p) => {
            if (!activePMs.includes(p.method)) {
              const firstActive = activePMs[0] || "cash";
              return { ...p, method: firstActive };
            }
            return p;
          }),
        );
      }, [activePMs]);

      const utilityHandlers = {
        holdSale: () =>
          handleHoldSale({
            adjustment,
            selectedEmployeeIds,
            generalDiscount,
            wholesaleDiscount,
            onSuccess: resetCheckout,
          }),
        holdList: onHoldList,
        saleList: onSaleList,
        checkStock: onCheckStock,
        reports: () => router.push("/reports"),
        purchase: () => router.push("/purchase/suppliers"),
        inventory: () => router.push("/products"),
      };

      // ── Keyboard Navigation ───────────────────────────────────────────────────
      const handleInputKeyDown = useCallback((e, nextRef, prevRef) => {
        if (e.key === "Enter" || e.key === "ArrowDown") {
          if (nextRef) {
            e.preventDefault();
            nextRef.current?.focus();
            nextRef.current?.select?.();
          }
        } else if (e.key === "ArrowUp") {
          if (prevRef) {
            e.preventDefault();
            prevRef.current?.focus();
            prevRef.current?.select?.();
          }
        }
      }, []);

      return (
        <footer className="shrink-0 border-t border-border/50 bg-card/80 backdrop-blur-sm p-4">
          <div className="flex flex-col gap-6 w-full">
            {/* ── Top Actions Area (Hidden/Optional) ── */}
            <div className="hidden">{/* Legacy left column space */}</div>

            {/* ── Totals & Pay Now Area ── */}
            <div className="w-full flex flex-col gap-4">
              <div className="flex flex-col gap-2.5">
                {/* Restaurant Active Context Indicator */}
                {(queryDiningType || queryTableNum || querySaleId) && (
                  <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 p-3.5 rounded-xl mb-2 flex items-center justify-between text-xs font-bold uppercase tracking-wide">
                    <div className="flex flex-col gap-0.5">
                      <span className="text-[10px] text-emerald-600/70 font-black">
                        Dining Mode
                      </span>
                      <span className="text-sm font-black tracking-tight text-foreground">
                        {queryDiningType === "dine_in"
                          ? "Dine-In Serving"
                          : queryDiningType}
                      </span>
                    </div>
                    {queryTableNum && (
                      <div className="flex flex-col gap-0.5 items-end">
                        <span className="text-[10px] text-emerald-600/70 font-black">
                          Table Assigned
                        </span>
                        <span className="text-sm font-black tracking-tight text-foreground">
                          Table {queryTableNum}
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {/* Gross Total */}
                <div className="flex justify-between items-center text-base border-b border-border/60 pb-2 gap-4">
                  <span className="text-muted-foreground font-medium whitespace-nowrap">
                    {t("pos.subtotal")}
                  </span>
                  <span
                    className="font-bold text-foreground text-right truncate"
                    title={formatCurrency(totals.subtotal)}
                  >
                    {formatCurrency(totals.subtotal)}
                  </span>
                </div>

                {/* Total Quantity */}
                <div className="flex justify-between items-center text-base border-b border-border/60 pb-2 gap-4">
                  <span className="text-muted-foreground font-medium whitespace-nowrap">
                    {t("pos.total_items", "Total items")}
                  </span>
                  <span
                    className="font-bold text-foreground text-right truncate"
                    title={cart
                      .reduce(
                        (sum, item) => sum + (parseFloat(item.quantity) || 0),
                        0,
                      )
                      .toLocaleString()}
                  >
                    {cart
                      .reduce(
                        (sum, item) => sum + (parseFloat(item.quantity) || 0),
                        0,
                      )
                      .toLocaleString()}
                  </span>
                </div>

                {/* Total Savings */}
                <div className="flex justify-between items-center text-base border-b border-border/60 pb-2 gap-4">
                  <span className="text-muted-foreground font-medium whitespace-nowrap">
                    {t("pos.total_savings", "Total savings")}
                  </span>
                  <span
                    className="text-rose-600 font-bold text-right truncate"
                    title={formatCurrency(totalDiscount)}
                  >
                    {formatCurrency(totalDiscount)}
                  </span>
                </div>

                {/* Applied offers — engine output, mirrors the server invoice */}
                {promotionDiscount > 0 && (
                  <div className="flex flex-col gap-1 border-b border-border/60 pb-2">
                    <div className="flex justify-between items-center text-base gap-4">
                      <span className="text-emerald-600 dark:text-emerald-400 font-semibold whitespace-nowrap flex items-center gap-1.5">
                        <Gift className="h-4 w-4" />
                        {t("pos.offers", "Offers")}
                      </span>
                      <span className="text-emerald-600 font-bold text-right truncate">
                        -{formatCurrency(promotionDiscount)}
                      </span>
                    </div>
                    <div className="flex flex-col gap-0.5 pl-6">
                      {appliedPromotions.map((promo) => (
                        <div
                          key={promo.id}
                          className="flex justify-between text-xs text-muted-foreground gap-3"
                        >
                          <span className="truncate">{promo.name}</span>
                          <span className="whitespace-nowrap">
                            {formatCurrency(promo.discount_amount)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Near-miss: tell the cashier how close the cart is to an offer */}
                {promotionDiscount === 0 && nearMissOffer && (
                  <div className="text-[11px] text-amber-600 dark:text-amber-400">
                    {nearMissOffer.name}: add {nearMissOffer.details?.missing}{" "}
                    more item(s) to unlock.
                  </div>
                )}

                {/* Coupon entry — only when the catalogue contains coupon offers */}
                {promotions.some((promo) => promo.requires_coupon) && (
                  <div className="flex items-center gap-2">
                    <Input
                      value={couponCode}
                      onChange={(e) =>
                        setCouponCode(e.target.value.toUpperCase())
                      }
                      placeholder={t(
                        "pos.coupon_placeholder",
                        "Offer / coupon code",
                      )}
                      className="h-9 text-sm uppercase"
                      autoComplete="off"
                    />
                    {pricing?.coupon?.promotionId && (
                      <span className="text-xs text-emerald-600 font-semibold whitespace-nowrap">
                        {t("pos.applied", "Applied")}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Master Action Block */}
              <div className="space-y-4">
                <div className="flex justify-between items-end px-1 gap-2">
                  <span className="text-lg font-bold  uppercase tracking-tight mb-2">
                    {t("pos.net_payable", "Net payable")}
                  </span>
                  <div className="flex items-baseline gap-1.5 flex-wrap justify-end text-emerald-600 dark:text-emerald-400">
                    <span className="text-base font-black mb-0.5">
                      {currencyLabel}
                    </span>
                    <span
                      className={clsx(
                        "font-black  break-all",
                        netTotal.toString().length > 12
                          ? "text-2xl"
                          : netTotal.toString().length > 9
                            ? "text-3xl"
                            : "text-4xl",
                      )}
                      title={formatCurrency(netTotal)}
                    >
                      {netTotal.toLocaleString(undefined, {
                        minimumFractionDigits: parseInt(
                          finance?.precision || 2,
                        ),
                        maximumFractionDigits: parseInt(
                          finance?.precision || 2,
                        ),
                      })}
                    </span>
                  </div>
                </div>

                <div
                  className={clsx(
                    "relative group/pay",
                    cart.length === 0 && "cursor-not-allowed",
                  )}
                >
                  <Button
                    ref={payNowRef}
                    id="pos-pay-now-btn"
                    disabled={cart.length === 0}
                    className={clsx(
                      "h-14 w-full font-black text-xl rounded-2xl transition-all uppercase ",
                      cart.length === 0
                        ? "bg-emerald-600/50 text-white/70 shadow-none pointer-events-none"
                        : "bg-emerald-600 hover:bg-emerald-700 text-white active:scale-[0.98] shadow-xl shadow-emerald-500/10",
                    )}
                    onClick={(e) => {
                      if (cart.length === 0) {
                        e.preventDefault();
                        return;
                      }
                      handlePayNow({
                        netTotal,
                        adjustment,
                        generalDiscount,
                        wholesaleDiscount,
                        selectedEmployeeIds,
                        distributor_id: distributorId,
                        payments,
                        chequeDetails,
                        couponCode: couponCode.trim()
                          ? couponCode.trim().toUpperCase()
                          : null,
                        promotionDiscount,
                        onSuccess: resetCheckout,
                      });
                    }}
                  >
                    {t("pos.pay_now", "Pay Now")}
                  </Button>
                  <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none">
                    <kbd
                      className={clsx(
                        "h-7 min-w-8 px-2 flex items-center justify-center backdrop-blur-md rounded-lg border text-[10px] font-black shadow-sm uppercase tracking-tighter",
                        cart.length === 0
                          ? "bg-white/10 border-white/10 text-white/50"
                          : "bg-white/20 border-white/30 text-white",
                      )}
                    >
                      F12
                    </kbd>
                  </div>
                </div>
              </div>

              {/* Hidden logic helpers */}
              <div className="hidden">
                <Input
                  ref={generalDiscountRef}
                  value={generalDiscount}
                  onChange={(e) => setGeneralDiscount(e.target.value)}
                />
                <Input
                  ref={adjustmentRef}
                  value={adjustment}
                  onChange={(e) => setAdjustment(e.target.value)}
                />
              </div>
            </div>
          </div>
        </footer>
      );
    },
  ),
);

CheckoutPanel.displayName = "CheckoutPanel";
