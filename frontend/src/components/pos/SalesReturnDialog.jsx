"use client";

import React, { useState, useEffect, useRef } from "react";
import { useReactToPrint } from "react-to-print";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { Loader2, RotateCcw, AlertTriangle, Repeat } from "lucide-react";
import { useSession } from "next-auth/react";
import { useTranslation } from "@/hooks/useTranslation";
import { useSettings } from "@/app/hooks/swr/useSettings";
import { safeMergeSettings } from "@/lib/settings-utils";
import { useSettingsStore } from "@/store/useSettingsStore";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { useHardware } from "./hooks/useHardware";
import { ExchangeSlipTemplate } from "./ExchangeSlipTemplate";
import { cn as cx } from "@/lib/utils";

export default function SalesReturnDialog({ open, onOpenChange, sale, onSuccess }) {
  const { data: session } = useSession();
  const [returnItems, setReturnItems] = useState([]);
  const [refundAmount, setRefundAmount] = useState(0);
  const [refundMethod, setRefundMethod] = useState("cash");
  const [notes, setNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isFetchingFresh, setIsFetchingFresh] = useState(false);

  // ── EXCHANGE ────────────────────────────────────────────────────────────────
  // "refund"  = money back (the original behaviour, unchanged).
  // "exchange"= goods come back against an Exchange Slip. The slip value is
  //             redeemed when the customer picks the replacement goods — either
  //             straight away or on a later visit.
  const [mode, setMode] = useState("refund");
  const [policy, setPolicy] = useState(null);
  const [printableSlipData, setPrintableSlipData] = useState(null);
  const slipPrintRef = useRef(null);
  const isPrintingSlipRef = useRef(false);
  const { t } = useTranslation();
  const { useModularSettings } = useSettings();
  const { data: posSettingsResponse } = useModularSettings("pos");
  const { business, pos: posAppSettings } = useAppSettings();
  const { general, business: storeBusiness, receipt: storeReceipt } = useSettingsStore();
  const { isReady: isHardwareReady, printReceipt, printRawReceipt } = useHardware();
  const currency = general?.localization?.currency || "LKR";
  const receiptSettings = safeMergeSettings(storeReceipt || {}, posSettingsResponse?.data || posAppSettings || {});
  const businessInfo = Object.keys(business || {}).length > 0 ? business : storeBusiness;

  const handleReactPrintSlip = useReactToPrint({
    contentRef: slipPrintRef,
    documentTitle: `ExchangeSlip_${printableSlipData?.exchange_slip?.slip_number || "Receipt"}`,
    onAfterPrint: () => setPrintableSlipData(null),
  });
  const handlePrintSlipRef = useRef(handleReactPrintSlip);
  useEffect(() => {
    handlePrintSlipRef.current = handleReactPrintSlip;
  });

  const populateItems = (saleData) => {
    if (!saleData?.items) return;
    setReturnItems(
      saleData.items.map((item) => {
        const alreadyReturned = parseFloat(item.returned_quantity || item.quantity_returned || 0);
        const maxAllowed = Math.max(0, parseFloat(item.quantity) - alreadyReturned);
        return {
          ...item,
          return_qty: 0,
          selected: false,
          reason: "",
          tags_intact: false,
          max_allowed: maxAllowed
        };
      })
    );
    setRefundAmount(0);
    setNotes("");
  };

  // 1. Instantly populate items using the passed-in sale data so dialog opens with ZERO lag
  useEffect(() => {
    if (open && sale) {
      populateItems(sale);
    } else if (!open) {
      setReturnItems([]);
      setRefundAmount(0);
      setNotes("");
      setMode("refund");
    }
  }, [open, sale?.id]);

  // Direct print exchange slip when issued (mirrors POS sale reprint flow)
  useEffect(() => {
    if (!printableSlipData) {
      isPrintingSlipRef.current = false;
      return;
    }
    if (isPrintingSlipRef.current) return;
    isPrintingSlipRef.current = true;

    if (isHardwareReady && receiptSettings?.invoiceTemplate !== "a4_professional") {
      const printSilently = async () => {
        const isRawEscPos =
          receiptSettings?.invoiceTemplate === "raw_escpos_80" ||
          receiptSettings?.invoiceTemplate === "raw_escpos_58";
        let success = false;
        try {
          if (isRawEscPos) {
            const { generateRawExchangeSlipBuffer } = await import("@/lib/raw-receipt-service");
            const buffer = await generateRawExchangeSlipBuffer(
              printableSlipData,
              receiptSettings,
              businessInfo,
              printableSlipData?.sale?.branch || sale?.branch || null
            );
            success = await printRawReceipt(buffer);
          } else if (slipPrintRef.current) {
            const html = slipPrintRef.current.innerHTML;
            success = await printReceipt(html);
          }
        } catch (err) {
          console.error("Failed to print exchange slip silently:", err);
        }

        if (success) {
          setPrintableSlipData(null);
        } else if (slipPrintRef.current) {
          handlePrintSlipRef.current();
        } else {
          setPrintableSlipData(null);
        }
      };
      printSilently();
      return;
    }

    const timer = setTimeout(() => {
      if (slipPrintRef.current) {
        handlePrintSlipRef.current();
      } else {
        setPrintableSlipData(null);
      }
    }, 150);
    return () => clearTimeout(timer);
  }, [printableSlipData, receiptSettings, isHardwareReady, printReceipt, printRawReceipt, businessInfo, sale?.branch]);

  // 1b. Exchange policy (window, tag rule, feature switch) — read live so the
  //     cashier sees the shop's real rules rather than a hardcoded number.
  useEffect(() => {
    if (!open) return;
    let isMounted = true;

    fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/sales/exchange-slips/policy`, {
      headers: { Authorization: `Bearer ${session?.user?.accessToken || session?.accessToken}` },
    })
      .then((r) => r.json())
      .then((result) => {
        if (isMounted && result.status === "success" && result.data) setPolicy(result.data);
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, [open, session]);

  // 2. Fetch fresh in the background to sync latest return status without blocking the UI
  useEffect(() => {
    if (!open || !sale?.id) return;
    let isMounted = true;

    fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/sales/${sale.id}`, {
      headers: {
        Authorization: `Bearer ${session?.user?.accessToken || session?.accessToken}`,
      },
    })
      .then((r) => r.json())
      .then((result) => {
        if (isMounted && result.status === "success" && result.data) {
          // Update max_allowed based on fresh database status without wiping user's current selections
          setReturnItems((prev) => {
            const freshItems = result.data.items || [];
            return prev.map((item) => {
              const fresh = freshItems.find((f) => f.id === item.id);
              if (!fresh) return item;
              const alreadyReturned = parseFloat(fresh.returned_quantity || fresh.quantity_returned || 0);
              const maxAllowed = Math.max(0, parseFloat(fresh.quantity) - alreadyReturned);
              return {
                ...item,
                max_allowed: maxAllowed,
                return_qty: Math.min(item.return_qty, maxAllowed),
              };
            });
          });
        }
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, [open, sale?.id, session]);

  const handleCheckboxChange = (id) => {
    setReturnItems((prev) =>
      prev.map((item) => {
        if (item.id === id) {
          const newSelected = !item.selected;
          const newQty = newSelected ? item.max_allowed : 0;
          return {
            ...item,
            selected: newSelected,
            return_qty: newQty,
          };
        }
        return item;
      })
    );
  };

  const handleQtyChange = (id, val) => {
    const qty = parseFloat(val) || 0;
    setReturnItems((prev) =>
      prev.map((item) => {
        if (item.id === id) {
          const maxAllowed = item.max_allowed;
          const finalQty = Math.max(0, Math.min(qty, maxAllowed));
          return { ...item, return_qty: finalQty, selected: finalQty > 0 };
        }
        return item;
      })
    );
  };

  // ── Exchange policy helpers ────────────────────────────────────────────────
  const isExchangeEnabled = policy?.enabled !== false;

  // Days elapsed since the bill, purely so the screen can warn early; the
  // server is still the authority and re-checks on submit.
  const billAgeDays = React.useMemo(() => {
    const saleDate = new Date(sale?.sale_date || sale?.created_at || Date.now());
    if (Number.isNaN(saleDate.getTime())) return 0;
    return Math.floor((Date.now() - saleDate.getTime()) / 86400000);
  }, [sale?.sale_date, sale?.created_at]);

  const outsideWindow =
    mode === "exchange" && policy?.windowDays > 0 && billAgeDays > policy.windowDays;

  const handleTagsChange = (id) => {
    setReturnItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, tags_intact: !item.tags_intact } : item))
    );
  };

  // Every selected line must be confirmed tag-intact before an exchange goes.
  const selectedForExchange = returnItems.filter((item) => item.selected && item.return_qty > 0);
  const tagsAllConfirmed = selectedForExchange.every((item) => item.tags_intact === true);

  // Calculate suggested refund (total of selected items) using useMemo for performance
  const totalReturnVal = React.useMemo(() => {
    return returnItems
      .filter((item) => item.selected)
      .reduce((sum, item) => sum + item.return_qty * (parseFloat(item.unit_price) || parseFloat(item.price) || 0), 0);
  }, [returnItems]);

  useEffect(() => {
    setRefundAmount(totalReturnVal);
  }, [totalReturnVal]);

  const handleSubmit = async () => {
    const itemsToReturn = returnItems.filter((item) => item.selected && item.return_qty > 0);
    if (itemsToReturn.length === 0) {
      toast.error(t("pos.select_item_error"));
      return;
    }

    // Hard stop on the counter rules — the server enforces them again, but the
    // cashier should never get a rejection after pressing confirm.
    if (mode === "exchange") {
      if (outsideWindow) {
        toast.error(
          t("pos.exchange_window_passed", "Exchange window has passed for this bill")
        );
        return;
      }
      if (policy?.requireTags !== false && !tagsAllConfirmed) {
        toast.error(
          t("pos.exchange_tags_required", 'Confirm "Tag / label intact" on every returned line')
        );
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/sales/returns`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session?.user?.accessToken || session?.accessToken}`,
        },
        body: JSON.stringify({
          sale_id: sale.id,
          type: mode === "exchange" ? "exchange" : "return",
          items: itemsToReturn.map((item) => ({
            product_id: item.product_id,
            product_variant_id: item.product_variant_id,
            quantity: item.return_qty,
            reason: item.reason,
            // NULL for plain refunds: the condition rule is an exchange policy.
            tags_intact:
              mode === "exchange" && item.tags_intact === true ? true : undefined,
          })),
          refund_amount: mode === "exchange" ? 0 : refundAmount,
          refund_method: mode === "exchange" ? null : refundMethod,
          notes,
        }),
      });

      const result = await response.json();
      if (result.status === "success") {
        if (mode === "exchange" && result.data?.exchange_slip) {
          const slipPayload = {
            sale_return: result.data,
            exchange_slip: result.data.exchange_slip,
            sale,
            items: itemsToReturn,
            cashierName: session?.user?.name || "",
          };
          setPrintableSlipData(slipPayload);
          toast.success(
            t("pos.exchange_slip_issued", "Exchange slip issued") +
              ` ${result.data.exchange_slip.slip_number}`
          );
          onSuccess?.();
          onOpenChange(false);
          return;
        }
        toast.success(t("pos.return_success_msg"));
        onSuccess?.();
        onOpenChange(false);
      } else {
        throw new Error(result.message || t("pos.return_failed_msg"));
      }
    } catch (error) {
      toast.error(error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!sale && !printableSlipData) return null;

  const showExchangeUI = mode === "exchange" && isExchangeEnabled;

  return (
    <>
      {printableSlipData && (
        <div style={{ position: "fixed", left: "-9999px", top: 0, width: "0", height: "0", overflow: "hidden" }}>
          <ExchangeSlipTemplate
            ref={slipPrintRef}
            exchangeData={printableSlipData}
            settings={receiptSettings}
            business={businessInfo}
            branch={printableSlipData?.sale?.branch || sale?.branch || null}
            currency={currency}
          />
        </div>
      )}
      {sale && (
      <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent showCloseButton={false} className="max-w-none! w-screen h-screen max-h-screen m-0 border-none rounded-none flex flex-col p-0 overflow-hidden shadow-none bg-[#f1f2f4] dark:bg-[#0f0f11] translate-y-[-50%]! translate-x-[-50%]!">
        <DialogHeader className="px-6 py-4 relative flex-row items-center justify-between border-b border-[#e1e3e5] dark:border-[#2a2b2e] bg-white dark:bg-[#1a1b1e]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-orange-100 dark:bg-orange-950/70 text-orange-600 dark:text-orange-400 border border-orange-200 dark:border-orange-800/80 flex items-center justify-center shrink-0">
              <RotateCcw className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="text-lg font-bold text-gray-900 dark:text-slate-100 leading-tight">
                {t("pos.process_sales_return")}
              </DialogTitle>
              <DialogDescription className="flex items-center gap-2 text-xs text-gray-500 dark:text-slate-400 mt-0.5">
                <span>
                  {t("pos.original_invoice")}: 
                  <span className="font-mono font-bold text-gray-900 dark:text-slate-100 ml-1">
                    {sale.invoice_number}
                  </span>
                </span>
                <span>•</span>
                <span>
                  {t("pos.customer")}: 
                  <span className="font-semibold text-orange-600 dark:text-orange-400 ml-1">
                    {sale.customer?.name || sale.distributor?.name || t("pos.walk_in")}
                  </span>
                </span>
              </DialogDescription>
            </div>
          </div>
          
          <button 
            type="button"
            onClick={() => onOpenChange(false)}
            className="h-10 w-10 rounded-xl bg-gray-100 dark:bg-[#2e3035] border border-gray-300 dark:border-[#2e3035] hover:bg-rose-100 dark:hover:bg-rose-950 hover:border-rose-300 dark:hover:border-rose-800 text-gray-700 dark:text-slate-200 hover:text-rose-600 dark:hover:text-rose-400 flex items-center justify-center transition-colors cursor-pointer"
            title="Close (Esc)"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
            <span className="sr-only">Close</span>
          </button>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-6 py-4 bg-[#f1f2f4] dark:bg-[#0f0f11]">
          {/* ── Refund / Exchange switch ─────────────────────────────────── */}
          {isExchangeEnabled && (
            <div className="mb-4 bg-white dark:bg-[#1a1b1e] rounded-xl border border-[#e1e3e5] dark:border-[#2a2b2e] p-3 flex flex-wrap items-center gap-4">
              <div className="inline-flex rounded-lg border border-[#e1e3e5] dark:border-[#2a2b2e] bg-gray-100 dark:bg-[#0f0f11] p-1">
                {[
                  { id: "refund", label: t("pos.mode_refund", "Refund"), icon: RotateCcw },
                  { id: "exchange", label: t("pos.mode_exchange", "Exchange"), icon: Repeat },
                ].map((opt) => {
                  const Icon = opt.icon;
                  const active = mode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setMode(opt.id)}
                      className={cx(
                        "h-8 px-4 rounded-md text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer",
                        active
                          ? "bg-white dark:bg-[#1a1b1e] text-gray-900 dark:text-slate-100 shadow-sm"
                          : "text-gray-500 dark:text-slate-400 hover:text-gray-700 dark:hover:text-slate-200"
                      )}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <p className="text-[11px] text-gray-500 dark:text-slate-400 flex-1 min-w-[220px]">
                {mode === "exchange"
                  ? policy?.windowDays > 0
                    ? t("pos.exchange_window_notice", "Exchanges allowed within {days} days of the bill date.")
                        .replace("{days}", policy.windowDays)
                    : t("pos.exchange_no_window", "Exchanges allowed at any time.")
                  : t("pos.refund_mode_hint", "Money returned to the customer.")}
              </p>

              {mode === "exchange" && policy?.requireTags !== false && (
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/80 px-2 py-1 rounded-md">
                  {t("pos.tags_required_badge", "Tag / label intact required")}
                </span>
              )}
            </div>
          )}

          {showExchangeUI && outsideWindow && (
            <div className="mb-4 flex items-start gap-2.5 text-xs font-semibold text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 rounded-xl p-3">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-px" />
              <span>
                {t("pos.exchange_window_passed", "Exchange window has passed for this bill")} —{" "}
                {t("pos.exchange_window_days", "{days} day window")
                  .replace("{days}", policy?.windowDays)}
                , {billAgeDays} {t("pos.days_elapsed", "day(s) elapsed")}.
              </span>
            </div>
          )}

          <Table className="bg-white dark:bg-[#1a1b1e] rounded-xl border border-[#e1e3e5] dark:border-[#2a2b2e] overflow-hidden">
            <TableHeader className="bg-gray-100/80 dark:bg-[#2e3035]/90 sticky top-0 z-10 border-b border-[#e1e3e5] dark:border-[#2a2b2e]">
              <TableRow>
                <TableHead className="w-12"></TableHead>
                <TableHead>{t("pos.product_col")}</TableHead>
                <TableHead className="text-center">{t("pos.purchased")}</TableHead>
                <TableHead className="text-center w-32">{t("pos.return_qty")}</TableHead>
                {showExchangeUI && policy?.requireTags !== false && (
                  <TableHead className="text-center">{t("pos.tags_intact_col", "Tag / Label")}</TableHead>
                )}
                <TableHead className="text-right">{t("pos.price_col")}</TableHead>
                <TableHead className="text-right">{t("pos.total_col")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {returnItems.map((item) => (
                  <TableRow key={item.id} className={item.selected ? "bg-orange-50/30" : item.max_allowed <= 0 ? "opacity-50 grayscale" : ""}>
                  <TableCell>
                    <Checkbox
                      checked={item.selected}
                      onCheckedChange={() => handleCheckboxChange(item.id)}
                      disabled={item.max_allowed <= 0}
                    />
                  </TableCell>
                  <TableCell>
                    <div className="font-medium">{item.product?.name}</div>
                    {item.variant?.name && <div className="text-xs text-muted-foreground">{item.variant.name}</div>}
                  </TableCell>
                  <TableCell className="text-center">
                    <div className="font-bold">{parseFloat(item.quantity).toFixed(0)}</div>
                    {(parseFloat(item.returned_quantity || item.quantity_returned || 0) > 0) && (
                      <div className="text-[10px] text-orange-600 font-bold bg-orange-50 rounded px-1 mt-1">
                        -{parseFloat(item.returned_quantity || item.quantity_returned || 0)}
                      </div>
                    )}
                  </TableCell>
                  <TableCell>
                    {item.max_allowed <= 0 ? (
                      <div className="text-[10px] font-bold text-muted-foreground bg-muted p-1 text-center rounded uppercase tracking-wider">
                        Fully Returned
                      </div>
                    ) : (
                      <Input
                        type="number"
                        size="sm"
                        className="h-8 text-center"
                        value={item.return_qty}
                        onChange={(e) => handleQtyChange(item.id, e.target.value)}
                        disabled={!item.selected}
                      />
                    )}
                  </TableCell>

                  {/* The condition rule the counter insists on — per line, so one
                      bad item never blocks a clean one. */}
                  {showExchangeUI && policy?.requireTags !== false && (
                    <TableCell className="text-center">
                      <label htmlFor={`tags-${item.id}`} className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                        <Checkbox
                          id={`tags-${item.id}`}
                          checked={item.tags_intact === true}
                          onCheckedChange={() => handleTagsChange(item.id)}
                          disabled={!item.selected || item.return_qty <= 0}
                        />
                        <span
                          className={cx(
                            "text-[10px] font-bold uppercase tracking-wider",
                            item.tags_intact
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-gray-400 dark:text-slate-500"
                          )}
                        >
                          {item.tags_intact
                            ? t("pos.tags_intact_yes", "Intact")
                            : t("pos.tags_intact_no", "Confirm")}
                        </span>
                      </label>
                    </TableCell>
                  )}

                  <TableCell className="text-right">
                    {(parseFloat(item.unit_price) || parseFloat(item.price)).toLocaleString()}
                  </TableCell>
                  <TableCell className="text-right font-bold">
                    {(item.return_qty * (parseFloat(item.unit_price) || parseFloat(item.price))).toLocaleString()}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-6 pb-6">
            <div className="space-y-4">
              <div className="space-y-2">
                <Label className="text-xs font-semibold text-gray-700 dark:text-slate-300">{t("pos.notes_reason")}</Label>
                <textarea
                  className="w-full min-h-[120px] p-3 rounded-xl border border-[#e1e3e5] dark:border-[#2a2b2e] bg-white dark:bg-[#1a1b1e] text-xs text-gray-900 dark:text-slate-100 placeholder:text-gray-400 focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                  placeholder={t("pos.notes_placeholder")}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-4 bg-white dark:bg-[#1a1b1e] p-5 rounded-xl border border-[#e1e3e5] dark:border-[#2a2b2e]">
              <div className="flex justify-between items-center pb-3 border-b border-gray-100 dark:border-[#2a2b2e]">
                <span className="text-xs font-semibold text-gray-500 dark:text-slate-400">{t("pos.total_return_value")}</span>
                <span className="text-base font-bold text-gray-900 dark:text-slate-100">{currency} {totalReturnVal.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
              </div>

              <div className="space-y-1.5">
                {showExchangeUI ? (
                  <>
                    <Label className="text-xs font-semibold text-gray-700 dark:text-slate-300">
                      {t("pos.slip_value_label", "Exchange Slip Value (issued to customer)")}
                    </Label>
                    <div className="h-10 px-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                        {t("pos.slip_no_cash", "No cash leaves the drawer")}
                      </span>
                      <span className="text-base font-black text-emerald-700 dark:text-emerald-300 tabular-nums">
                        {currency} {totalReturnVal.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                    <p className="text-[11px] text-gray-500 dark:text-slate-400">
                      {t(
                        "pos.slip_explain",
                        "The customer can swap immediately or bring the slip back within the validity period. Part-use is allowed."
                      )}
                    </p>
                  </>
                ) : (
                  <>
                    <Label className="text-xs font-semibold text-gray-700 dark:text-slate-300">{t("pos.refund_amount_label")}</Label>
                    <Input
                      type="number"
                      className="h-10 text-base font-bold bg-gray-50 dark:bg-[#0f0f11] border border-gray-200 dark:border-[#2a2b2e] rounded-xl"
                      value={refundAmount}
                      onChange={(e) => setRefundAmount(parseFloat(e.target.value) || 0)}
                    />
                    <p className="text-[11px] text-gray-500 dark:text-slate-400">
                      {refundAmount < totalReturnVal ? 
                        t("pos.partial_refund_notice") : 
                        t("pos.full_refund_notice")}
                    </p>
                  </>
                )}
              </div>

              {!showExchangeUI && (
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-gray-700 dark:text-slate-300">{t("pos.refund_method")}</Label>
                <Select value={refundMethod} onValueChange={setRefundMethod}>
                  <SelectTrigger className="h-10 w-full bg-gray-50 dark:bg-[#0f0f11] border border-gray-200 dark:border-[#2a2b2e] rounded-xl text-xs font-semibold text-gray-900 dark:text-slate-100">
                    <SelectValue placeholder={t("pos.select_method")} />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border border-gray-200 dark:border-[#2a2b2e] bg-white dark:bg-[#1a1b1e]">
                    {(safeMergeSettings({}, posSettingsResponse?.data)?.activePaymentMethods || ["cash"]).map((methodId) => {
                      const labels = {
                        cash: t("pos.cash") || "Cash",
                        card: "Card Terminal",
                        online: "Online Transfer",
                        qr: "QR Payment",
                        wallet: "Digital Wallet",
                        cheque: "Cheque Basis",
                        koko: "KoKo / Other"
                      };
                      return (
                        <SelectItem key={methodId} value={methodId} className="text-xs font-medium">
                          {labels[methodId] || methodId}
                        </SelectItem>
                      );
                    })}
                    <SelectItem value="store_credit" className="text-xs font-medium">{t("pos.store_credit") || "Store Credit"}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              )}
            </div>
          </div>
        </div>

        <DialogFooter className="px-6 py-4 bg-white dark:bg-[#1a1b1e] border-t border-[#e1e3e5] dark:border-[#2a2b2e] flex items-center justify-between">
           <div className="flex-1 text-xs text-gray-500 dark:text-slate-400 flex items-center gap-1.5">
             <AlertTriangle className="h-4 w-4 text-orange-500 shrink-0" />
             {showExchangeUI
               ? t("pos.exchange_footer_hint", "{count} item(s) will be issued against an exchange slip.")
                   .replace("{count}", returnItems.filter(i=>i.selected).length)
               : t("pos.restoring_items").replace("{count}", returnItems.filter(i=>i.selected).length)}
           </div>
          <Button variant="outline" className="h-10 px-4 rounded-xl text-xs font-semibold" onClick={() => onOpenChange(false)}>
            {t("pos.cancel")}
          </Button>
          <Button 
            className="h-10 px-6 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs"
            disabled={
              isSubmitting ||
              returnItems.filter((i) => i.selected && i.return_qty > 0).length === 0 ||
              // Every selected line must be confirmed tag-intact before the
              // counter will accept the goods.
              (showExchangeUI && policy?.requireTags !== false && !tagsAllConfirmed) ||
              (showExchangeUI && outsideWindow)
            }
            onClick={handleSubmit}
          >
            {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin mr-1.5" /> :
              showExchangeUI ? <Repeat className="h-4 w-4 mr-1.5" /> : <RotateCcw className="h-4 w-4 mr-1.5" />}
            {showExchangeUI
              ? t("pos.confirm_exchange", "Accept Exchange & Issue Slip")
              : t("pos.confirm_return")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
      )}
    </>
  );
}
