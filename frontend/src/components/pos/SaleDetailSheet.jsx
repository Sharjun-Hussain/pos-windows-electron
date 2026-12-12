"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { format } from "@/lib/date-utils";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
} from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Printer,
  Calendar,
  User,
  Hash,
  CreditCard,
  X,
  RotateCcw,
  Receipt,
  ArrowRightLeft,
  Copy,
  Barcode,
  CheckCircle2,
  AlertCircle,
  Clock,
  Package,
  MapPin,
  Phone,
  Mail,
  FileText,
  ShoppingBag,
  DollarSign,
  Loader2,
  Check,
  ExternalLink,
  Gift,
  Tag,
} from "lucide-react";
import { toast } from "sonner";
import { cn, getImageUrl } from "@/lib/utils";
import { ItemThumbnail } from "@/components/common/ItemThumbnail";
import { useTranslation } from "@/hooks/useTranslation";
import { useAppSettings } from "@/app/hooks/useAppSettings";

/**
 * Shopify Polaris Order Status Pill
 */
const ShopifyStatusBadge = ({ status }) => {
  const s = String(status || "paid").toLowerCase();
  let bg =
    "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/80";
  let dot = "bg-emerald-500";
  let label = "Paid";

  if (s.includes("part") || s.includes("due")) {
    bg =
      "bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800/80";
    dot = "bg-amber-500";
    label = "Partially Paid";
  } else if (s.includes("return")) {
    bg =
      "bg-orange-50 dark:bg-orange-950/60 text-orange-800 dark:text-orange-300 border-orange-200 dark:border-orange-800/80";
    dot = "bg-orange-500";
    label = "Returned";
  } else if (s.includes("draft") || s.includes("hold")) {
    bg =
      "bg-sky-50 dark:bg-sky-950/60 text-sky-800 dark:text-sky-300 border-sky-200 dark:border-sky-800/80";
    dot = "bg-sky-500";
    label = "Held";
  } else if (s.includes("fail") || s.includes("unpaid")) {
    bg =
      "bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-800/80";
    dot = "bg-rose-500";
    label = "Unpaid";
  }

  return (
    <span
      className={cn(
        "inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border shadow-2xs capitalize",
        bg,
      )}
    >
      {label}
    </span>
  );
};

const SaleDetailSheet = ({ isOpen, onOpenChange, sale, onReprint }) => {
  const router = useRouter();
  const { t } = useTranslation();
  const { formatCurrency } = useAppSettings();
  const [isCopied, setIsCopied] = useState(false);

  if (!sale) return null;

  const subtotal = parseFloat(sale.total_amount || 0);
  const tax = parseFloat(sale.tax_amount || 0);
  const discount = parseFloat(sale.discount_amount || 0);
  const adjustment = parseFloat(sale.adjustment || 0);
  const payable = parseFloat(sale.payable_amount || 0);
  const paid = parseFloat(sale.paid_amount || 0);
  const balance = paid > 0 ? paid - payable : 0;

  const deliveryFee = (() => {
    try {
      const n = sale.notes ? JSON.parse(sale.notes) : {};
      return parseFloat(n.delivery_fees || n.ecommerce_shipping_fee || 0) || 0;
    } catch (e) {
      return 0;
    }
  })();

  const appliedPromotionsData = (() => {
    if (!sale?.applied_promotions) return null;
    let data = sale.applied_promotions;
    if (typeof data === "string") {
      try {
        data = JSON.parse(data);
      } catch {
        return null;
      }
    }
    const list = Array.isArray(data?.promotions)
      ? data.promotions
      : Array.isArray(data)
        ? data
        : [];
    return {
      coupon_code: data?.coupon_code || null,
      promotions: list,
    };
  })();

  const promotionDiscountAmount = parseFloat(
    sale.promotion_discount_amount || 0,
  );

  const shippingAddress = (() => {
    try {
      const n = sale.notes ? JSON.parse(sale.notes) : {};
      return n.shipping_address || null;
    } catch (e) {
      return null;
    }
  })();

  const formatQuantity = (qty, unit) => {
    const numQty = parseFloat(qty) || 0;
    if (!unit) return numQty;
    const lowerWrap = unit.toLowerCase();
    if (lowerWrap === "kg") {
      if (numQty > 0 && numQty < 1) return `${(numQty * 1000).toFixed(0)} g`;
      return `${numQty.toFixed(3)} kg`;
    }
    if (lowerWrap === "l") {
      if (numQty > 0 && numQty < 1) return `${(numQty * 1000).toFixed(0)} ml`;
      return `${numQty.toFixed(3)} l`;
    }
    if (lowerWrap === "g" || lowerWrap === "m" || lowerWrap === "ml")
      return `${numQty.toFixed(0)} ${unit}`;
    return `${numQty} ${unit}`;
  };

  const hasReturns =
    sale.returns?.length > 0 ||
    sale.sale_returns?.length > 0 ||
    (sale.return_status && sale.return_status !== "none");
  const totalReturnRefund = hasReturns
    ? (sale.returns || sale.sale_returns || []).reduce(
        (sum, r) => sum + parseFloat(r.refund_amount || 0),
        0,
      )
    : 0;

  const handleCopyInvoice = () => {
    if (isCopied) return;
    try {
      navigator.clipboard.writeText(sale.invoice_number);
    } catch {
      // fallback
    }
    setIsCopied(true);
    setTimeout(() => {
      setIsCopied(false);
    }, 1800);
  };

  return (
    <Sheet open={isOpen} onOpenChange={onOpenChange}>
      <SheetContent className="w-full! sm:max-w-xl! md:max-w-3xl! lg:max-w-4xl! flex flex-col h-full p-0 overflow-hidden border-l border-[#e1e3e5] dark:border-[#2a2b2e] bg-[#f1f2f4] dark:bg-[#0f0f11] shadow-2xl [&>button]:hidden">
        {/* ── SHOPIFY TOP HEADER ── */}
        <SheetHeader className="px-6 py-4 border-b border-[#e1e3e5] dark:border-[#2a2b2e] bg-white dark:bg-[#1a1b1e] shrink-0">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950/70 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/80 flex items-center justify-center shrink-0">
                <ShoppingBag className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <SheetTitle className="text-base sm:text-lg font-bold text-gray-900 dark:text-[#f3f4f6] tracking-tight truncate">
                    {sale.invoice_number}
                  </SheetTitle>
                  <button
                    type="button"
                    onClick={handleCopyInvoice}
                    className={cn(
                      "group relative h-7 px-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer border select-none transition-colors duration-200 will-change-transform active:scale-90",
                      isCopied
                        ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                        : "bg-transparent text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 border-transparent hover:border-gray-200 dark:hover:border-slate-700 hover:bg-gray-100 dark:hover:bg-slate-800",
                    )}
                    title={
                      isCopied ? "Copied to clipboard!" : "Copy Invoice Number"
                    }
                  >
                    {/* Icon container with instant, buttery GPU transform */}
                    <div className="relative size-3.5 shrink-0">
                      <Copy
                        className={cn(
                          "absolute inset-0 size-3.5 transition-all duration-200 ease-out will-change-transform",
                          isCopied
                            ? "opacity-0 scale-50 rotate-12"
                            : "opacity-100 scale-100 rotate-0",
                        )}
                      />
                      <Check
                        className={cn(
                          "absolute inset-0 size-3.5 stroke-[2.5] text-emerald-600 dark:text-emerald-400 transition-all duration-200 ease-out will-change-transform",
                          isCopied
                            ? "opacity-100 scale-100 rotate-0"
                            : "opacity-0 scale-50 -rotate-12",
                        )}
                      />
                    </div>

                    {/* Smooth zero-lag expand label */}
                    <span
                      className={cn(
                        "overflow-hidden text-[11px] font-bold text-emerald-700 dark:text-emerald-300 whitespace-nowrap transition-all duration-200 ease-out",
                        isCopied
                          ? "max-w-[48px] opacity-100 ml-0.5"
                          : "max-w-0 opacity-0",
                      )}
                    >
                      Copied
                    </span>
                  </button>
                  <ShopifyStatusBadge status={sale.payment_status} />
                </div>
                <SheetDescription className="text-xs text-gray-500 dark:text-slate-400 mt-0.5 flex items-center gap-2">
                  <Calendar className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    {format(
                      new Date(sale.created_at),
                      "MMMM dd, yyyy · hh:mm a",
                    )}
                  </span>
                  <span>•</span>
                  <span>POS Channel</span>
                </SheetDescription>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {onReprint && (
                <button
                  type="button"
                  onClick={() => onReprint(sale)}
                  className="h-10 w-10 rounded-xl bg-gray-100 dark:bg-[#2e3035] border border-gray-300 dark:border-[#2e3035] hover:bg-gray-200 dark:hover:bg-[#383a40] text-gray-700 dark:text-slate-200 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                  title={t("pos.reprint_receipt") || "Print Receipt"}
                >
                  <Printer className="h-4 w-4" />
                  <span className="sr-only">Print</span>
                </button>
              )}
              {/* Maximized Close Button without hover scale/rotate */}
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                className="h-10 w-10 rounded-xl bg-gray-100 dark:bg-[#2e3035] border border-gray-300 dark:border-[#2e3035] hover:bg-rose-100 dark:hover:bg-rose-950 hover:border-rose-300 dark:hover:border-rose-800 text-gray-700 dark:text-slate-200 hover:text-rose-600 dark:hover:text-rose-400 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                title="Close (Esc)"
              >
                <X className="h-5 w-5" />
                <span className="sr-only">Close</span>
              </button>
            </div>
          </div>
        </SheetHeader>

        {/* ── SCROLLABLE CONTENT CANVAS ── */}
        <ScrollArea className="flex-1 bg-[#f1f2f4] dark:bg-[#0f0f11] min-h-0">
          <div className="p-5 sm:p-6 space-y-4 max-w-5xl mx-auto">
            {/* Returns Banner if returned */}
            {hasReturns && (
              <div
                onClick={() => {
                  if (sale.returns?.length > 0)
                    router.push(
                      `/sales/returns?returnId=${sale.returns[0].id}`,
                    );
                  else if (sale.sale_returns?.length > 0)
                    router.push(
                      `/sales/returns?returnId=${sale.sale_returns[0].id}`,
                    );
                  else router.push(`/sales/returns`);
                }}
                className="bg-white dark:bg-[#1a1b1e] border border-orange-200/80 dark:border-orange-900/50 hover:border-orange-400 dark:hover:border-orange-600/80 p-4 rounded-2xl flex items-center justify-between gap-4 cursor-pointer transition-all shadow-xs group"
                title="View return audit and refunded items"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-orange-50 dark:bg-orange-950/70 border border-orange-200 dark:border-orange-800/80 text-orange-600 dark:text-orange-400 flex items-center justify-center shrink-0">
                    <RotateCcw className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-gray-900 dark:text-[#f3f4f6]">
                        Sales Return Processed
                      </span>
                      <span className="text-[10px] font-semibold text-orange-700 dark:text-orange-400 bg-orange-50 dark:bg-orange-950/60 border border-orange-200 dark:border-orange-800 px-2 py-0.5 rounded-full">
                        Active Return
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 dark:text-slate-400 truncate">
                      Items were returned on this transaction · Refunded:{" "}
                      <span className="font-semibold text-orange-600 dark:text-orange-400 tabular-nums">
                        {formatCurrency(totalReturnRefund)}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 text-xs font-semibold text-orange-600 dark:text-orange-400 group-hover:translate-x-0.5 transition-transform shrink-0">
                  <span>View Details</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </div>
              </div>
            )}

            {/* ── SHOPIFY LINE ITEMS CARD WITH VIBRANT PILLS & SKU/BARCODE ── */}
            <div className="bg-white dark:bg-[#1a1b1e] rounded-2xl border border-[#e1e3e5] dark:border-[#2a2b2e] shadow-xs overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#e1e3e5] dark:border-[#2a2b2e] bg-gradient-to-r from-slate-50/80 to-transparent dark:from-[#25272c]/40 dark:to-transparent flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-indigo-50 dark:bg-indigo-950/70 border border-indigo-200 dark:border-indigo-800 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                    <Package className="h-4 w-4" />
                  </div>
                  <h3 className="text-sm font-semibold tracking-tight text-gray-900 dark:text-[#f3f4f6]">
                    Order Items ({sale.items?.length || 0})
                  </h3>
                </div>
                <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/80 px-2 py-0.5 rounded-md">
                  ✓ Fulfilled at POS
                </span>
              </div>

              <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="bg-gray-50/80 dark:bg-[#25272c]/80 border-b border-[#e1e3e5] dark:border-[#2a2b2e]">
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="py-2.5 px-5 text-xs font-bold text-gray-700 dark:text-slate-300">
                        Product & Identifiers
                      </TableHead>
                      <TableHead className="py-2.5 text-xs font-bold text-gray-700 dark:text-slate-300 text-center w-24">
                        Qty
                      </TableHead>
                      <TableHead className="py-2.5 text-xs font-bold text-gray-700 dark:text-slate-300 text-right w-32">
                        Unit Price
                      </TableHead>
                      <TableHead className="py-2.5 px-5 text-xs font-bold text-gray-700 dark:text-slate-300 text-right w-36">
                        Total
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody className="divide-y divide-[#e1e3e5] dark:divide-[#2a2b2e]">
                    {sale.items?.map((item, idx) => {
                      const itemDiscount = parseFloat(
                        item.discount_amount ||
                          item.discount_amt ||
                          item.discount ||
                          0,
                      );
                      const isPercentage = item.discount_type === "percentage";
                      const finalDiscountAmount = isPercentage
                        ? parseFloat(item.unit_price) *
                          parseFloat(item.quantity) *
                          (itemDiscount / 100)
                        : itemDiscount;
                      const hasDiscount = finalDiscountAmount > 0;
                      const itemPromoDiscount = parseFloat(
                        item.promotion_discount || 0,
                      );
                      const itemFreeQty = parseFloat(item.free_qty || 0);

                      // Explicit separation between SKU and Barcode
                      const itemSku =
                        item.sku ||
                        item.variant?.sku ||
                        item.product?.sku ||
                        null;
                      const itemBarcode =
                        item.barcode ||
                        item.variant?.barcode ||
                        item.product?.barcode ||
                        null;

                      const grossAmount =
                        parseFloat(item.unit_price) * parseFloat(item.quantity);
                      const netAmount = grossAmount - finalDiscountAmount;

                      return (
                        <TableRow
                          key={idx}
                          className="hover:bg-indigo-50/30 dark:hover:bg-[#25272c]/50 transition-colors"
                        >
                          <TableCell className="py-3.5 px-5 align-top">
                            <div className="flex items-start gap-3">
                              {/* Thumbnail */}
                              <ItemThumbnail item={item} />
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="text-xs font-bold text-gray-900 dark:text-[#f3f4f6] leading-tight">
                                    {item.product?.name}
                                  </span>
                                  {(item.returned_quantity > 0 ||
                                    item.quantity_returned > 0 ||
                                    item.return_qty > 0) && (
                                    <span className="text-[10px] font-bold text-orange-800 dark:text-orange-200 bg-orange-100 dark:bg-orange-950 px-2 py-0.5 rounded-full border border-orange-300 dark:border-orange-800">
                                      Returned:{" "}
                                      {item.returned_quantity ||
                                        item.quantity_returned ||
                                        item.return_qty}
                                    </span>
                                  )}
                                </div>

                                {/* Variants, SKU and Barcode Tags */}
                                <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                                  {/* Variant Tag */}
                                  {item.variant?.name &&
                                    item.variant.name.toLowerCase() !==
                                      "default" && (
                                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/70 border border-indigo-200 dark:border-indigo-800/80">
                                        <span className="w-1.5 h-1.5 rounded-full bg-indigo-500"></span>
                                        {item.variant.name}
                                      </span>
                                    )}

                                  {/* SKU Tag */}
                                  {itemSku ? (
                                    <span
                                      className="inline-flex items-center gap-1 text-[11px] font-mono font-medium text-sky-800 dark:text-sky-300 px-2 py-0.5 rounded-md bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800/80"
                                      title={`SKU: ${itemSku}`}
                                    >
                                      <Hash className="h-3 w-3 text-sky-500 shrink-0" />
                                      <span>SKU: {itemSku}</span>
                                    </span>
                                  ) : null}

                                  {/* Barcode Tag */}
                                  {itemBarcode ? (
                                    <span
                                      className="inline-flex items-center gap-1 text-[11px] font-mono font-medium text-purple-800 dark:text-purple-300 px-2 py-0.5 rounded-md bg-purple-50 dark:bg-purple-950/60 border border-purple-200 dark:border-purple-800/80"
                                      title={`Barcode: ${itemBarcode}`}
                                    >
                                      <Barcode className="h-3.5 w-3.5 text-purple-500 shrink-0" />
                                      <span>{itemBarcode}</span>
                                    </span>
                                  ) : null}

                                  {/* Fallback if neither SKU nor Barcode exists */}
                                  {!itemSku && !itemBarcode && (
                                    <span className="text-[10px] text-gray-400 font-mono">
                                      No barcode/SKU
                                    </span>
                                  )}

                                  {/* Applied Offer Tag on Line Item */}
                                  {itemPromoDiscount > 0 && (
                                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-200 dark:border-emerald-800/80">
                                      <Gift className="h-3 w-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                      <span>
                                        Offer: -
                                        {formatCurrency(itemPromoDiscount)}
                                      </span>
                                    </span>
                                  )}

                                  {/* Free Item Tag for Buy X Get Y */}
                                  {itemFreeQty > 0 && (
                                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 dark:text-emerald-200 px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-900/80 border border-emerald-300 dark:border-emerald-700">
                                      <Tag className="h-3 w-3 text-emerald-700 dark:text-emerald-300 shrink-0" />
                                      <span>{itemFreeQty} Free</span>
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </TableCell>

                          <TableCell className="py-3.5 text-center align-top">
                            <span className="inline-flex items-center justify-center px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[#2e3035] text-gray-900 dark:text-slate-100 text-xs font-bold border border-slate-200 dark:border-[#2e3035]">
                              {formatQuantity(
                                item.quantity,
                                item.product?.unit?.short_name ||
                                  item.product?.unit?.name,
                              )}
                            </span>
                          </TableCell>

                          <TableCell className="py-3.5 text-right align-top">
                            <span className="text-xs font-semibold text-gray-800 dark:text-slate-200 tabular-nums">
                              {parseFloat(item.unit_price || 0).toLocaleString(
                                undefined,
                                { minimumFractionDigits: 2, maximumFractionDigits: 2 },
                              )}
                            </span>
                          </TableCell>

                          <TableCell className="py-3.5 text-right px-5 align-top">
                            <div className="flex flex-col items-end">
                              {hasDiscount && (
                                <span className="text-[10px] text-gray-400 line-through tabular-nums">
                                  {formatCurrency(grossAmount)}
                                </span>
                              )}
                              <span className="text-xs font-extrabold text-gray-900 dark:text-[#f3f4f6] tabular-nums">
                                {formatCurrency(netAmount)}
                              </span>
                              {hasDiscount && (
                                <span className="inline-flex items-center gap-0.5 text-[9px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950 px-1.5 py-0.2 rounded mt-0.5 border border-emerald-200 dark:border-emerald-800">
                                  Saved {formatCurrency(finalDiscountAmount)}
                                </span>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </div>

            {/* ── TWO-COLUMN SUMMARY & INFO SECTION ── */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Left Column: Customer & Payment Method Cards */}
              <div className="space-y-4">
                {/* Customer Profile Card */}
                <div className="bg-white dark:bg-[#1a1b1e] rounded-2xl p-5 border border-[#e1e3e5] dark:border-[#2a2b2e] shadow-xs space-y-4">
                  <div className="flex items-center justify-between pb-3.5 border-b border-[#e1e3e5] dark:border-[#2a2b2e]">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-950/70 border border-blue-200 dark:border-blue-800/80 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                        <User className="h-3.5 w-3.5" />
                      </div>
                      <h4 className="text-sm font-semibold tracking-tight text-gray-900 dark:text-[#f3f4f6]">
                        Customer Profile
                      </h4>
                    </div>
                    {sale.customer?.id ? (
                      <button
                        type="button"
                        onClick={() =>
                          router.push(
                            `/customers?customerId=${sale.customer.id}`,
                          )
                        }
                        className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 hover:underline flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <span>View Profile</span>
                        <ExternalLink className="h-3 w-3" />
                      </button>
                    ) : (
                      <span className="text-[10px] font-semibold text-gray-500 dark:text-slate-400 bg-gray-100 dark:bg-[#25272c] border border-gray-200 dark:border-[#2e3035] px-2 py-0.5 rounded-full">
                        Guest Checkout
                      </span>
                    )}
                  </div>

                  {/* Customer Information Block */}
                  {sale.customer || sale.distributor ? (
                    <div className="flex items-start gap-3.5">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 text-white font-bold text-sm flex items-center justify-center shrink-0 shadow-xs">
                        {(sale.customer?.name || sale.distributor?.name || "C")
                          .charAt(0)
                          .toUpperCase()}
                      </div>
                      <div className="space-y-1.5 flex-1 min-w-0">
                        <p className="text-sm font-extrabold text-gray-900 dark:text-[#f3f4f6] truncate leading-tight">
                          {sale.customer?.name || sale.distributor?.name}
                        </p>
                        <div className="space-y-1">
                          {sale.customer?.phone || sale.distributor?.phone ? (
                            <div className="flex items-center gap-2 text-xs text-gray-600 dark:text-slate-300">
                              <Phone className="h-3.5 w-3.5 text-blue-500 shrink-0" />
                              <span className="font-mono">
                                {sale.customer?.phone ||
                                  sale.distributor?.phone}
                              </span>
                            </div>
                          ) : (
                            <p className="text-[11px] text-gray-400 dark:text-slate-500 italic">
                              No phone registered
                            </p>
                          )}
                          {(sale.customer?.email ||
                            sale.distributor?.email) && (
                            <div className="flex items-center gap-2 text-xs text-gray-600 dark:text-slate-300 truncate">
                              <Mail className="h-3.5 w-3.5 text-blue-500 shrink-0" />
                              <span className="truncate">
                                {sale.customer?.email ||
                                  sale.distributor?.email}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ) : (
                    /* High-UX Empty State for Walk-in Customer */
                    <div className="flex items-center gap-3.5 p-3 rounded-xl bg-slate-50/70 dark:bg-[#25272c]/40 border border-dashed border-gray-200 dark:border-[#2e3035]">
                      <div className="w-9 h-9 rounded-full bg-gray-200/80 dark:bg-[#2e3035] text-gray-500 dark:text-slate-400 flex items-center justify-center shrink-0">
                        <User className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-gray-900 dark:text-slate-200">
                          Walk-in Customer
                        </p>
                        <p className="text-[11px] text-gray-500 dark:text-slate-400 mt-0.5">
                          Direct counter purchase · No personal profile attached
                        </p>
                      </div>
                    </div>
                  )}

                  {shippingAddress &&
                    (shippingAddress.address1 || shippingAddress.city) && (
                      <div className="pt-3 border-t border-gray-100 dark:border-[#2a2b2e] text-xs text-gray-600 dark:text-slate-300 space-y-1">
                        <p className="font-bold text-gray-900 dark:text-slate-200 flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 text-amber-500" />
                          <span>Delivery Destination:</span>
                        </p>
                        <p className="pl-5 text-gray-500 dark:text-slate-400">
                          {[
                            shippingAddress.address1,
                            shippingAddress.address2,
                            shippingAddress.city,
                          ]
                            .filter(Boolean)
                            .join(", ")}
                        </p>
                      </div>
                    )}
                </div>

                {/* Payment Transaction Details Card */}
                <div className="bg-white dark:bg-[#1a1b1e] rounded-2xl p-5 border border-[#e1e3e5] dark:border-[#2a2b2e] shadow-xs space-y-4">
                  <div className="flex items-center justify-between pb-3.5 border-b border-[#e1e3e5] dark:border-[#2a2b2e]">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-lg bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-200 dark:border-emerald-800/80 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                        <CreditCard className="h-3.5 w-3.5" />
                      </div>
                      <h4 className="text-sm font-semibold tracking-tight text-gray-900 dark:text-[#f3f4f6]">
                        Payment Breakdown
                      </h4>
                    </div>
                    {sale.payment_method === "split" && (
                      <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-2 py-0.5 rounded-full">
                        Split Tender
                      </span>
                    )}
                  </div>

                  <div className="space-y-2">
                    {sale.payments && sale.payments.length > 0 ? (
                      sale.payments.map((pmt, i) => (
                        <div
                          key={i}
                          className="flex items-center justify-between p-3 rounded-xl bg-slate-50/70 dark:bg-[#25272c]/40 border border-gray-200/80 dark:border-[#2a2b2e]"
                        >
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-lg bg-white dark:bg-[#1a1b1e] border border-gray-200 dark:border-[#2e3035] flex items-center justify-center text-gray-600 dark:text-slate-300">
                              <CreditCard className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                            </div>
                            <div>
                              <span className="text-xs font-semibold text-gray-900 dark:text-[#f3f4f6] capitalize">
                                {t(
                                  `pos.${pmt.payment_method?.toLowerCase()}`,
                                ) || pmt.payment_method}
                              </span>
                              {pmt.transaction_reference && (
                                <p className="text-[10px] text-gray-400 dark:text-slate-400 font-mono">
                                  Ref: {pmt.transaction_reference}
                                </p>
                              )}
                            </div>
                          </div>
                          <span className="text-sm font-bold text-gray-900 dark:text-[#f3f4f6] tabular-nums">
                            {formatCurrency(pmt.amount)}
                          </span>
                        </div>
                      ))
                    ) : (
                      <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50/70 dark:bg-[#25272c]/40 border border-gray-200/80 dark:border-[#2a2b2e]">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-white dark:bg-[#1a1b1e] border border-gray-200 dark:border-[#2e3035] flex items-center justify-center text-gray-600 dark:text-slate-300">
                            <CreditCard className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                          </div>
                          <span className="text-xs font-semibold text-gray-900 dark:text-[#f3f4f6] capitalize">
                            {t(
                              `pos.${(sale.payment_method || "CASH").toLowerCase()}`,
                            ) || sale.payment_method}
                          </span>
                        </div>
                        <span className="text-sm font-bold text-gray-900 dark:text-[#f3f4f6] tabular-nums">
                          {formatCurrency(payable)}
                        </span>
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-2 text-xs text-gray-500 dark:text-slate-400">
                      <span>Cashier / Staff:</span>
                      <span className="font-semibold text-gray-800 dark:text-slate-200">
                        {sale.cashier?.name || "Main POS"}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column: Authentic Shopify Financial Summary Card */}
              <div className="bg-white dark:bg-[#1a1b1e] rounded-2xl p-5 border border-[#e1e3e5] dark:border-[#2a2b2e] shadow-xs space-y-4">
                <div className="flex items-center justify-between pb-3.5 border-b border-[#e1e3e5] dark:border-[#2a2b2e]">
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-lg bg-purple-50 dark:bg-purple-950/70 border border-purple-200 dark:border-purple-800/80 text-purple-600 dark:text-purple-400 flex items-center justify-center">
                      <DollarSign className="h-3.5 w-3.5" />
                    </div>
                    <h4 className="text-sm font-semibold tracking-tight text-gray-900 dark:text-[#f3f4f6]">
                      Financial Summary
                    </h4>
                  </div>
                  <ShopifyStatusBadge status={sale.payment_status} />
                </div>

                <div className="space-y-2.5 text-xs">
                  <div className="flex justify-between items-center text-gray-600 dark:text-slate-400">
                    <span>Subtotal</span>
                    <span className="font-semibold text-gray-900 dark:text-slate-200 tabular-nums">
                      {formatCurrency(subtotal - deliveryFee)}
                    </span>
                  </div>

                  {deliveryFee > 0 && (
                    <div className="flex justify-between items-center text-gray-600 dark:text-slate-400">
                      <span>Shipping / Delivery</span>
                      <span className="font-semibold text-gray-900 dark:text-slate-200 tabular-nums">
                        {formatCurrency(deliveryFee)}
                      </span>
                    </div>
                  )}

                  {discount > 0 && (
                    <div className="space-y-1">
                      <div className="flex justify-between items-center text-emerald-600 dark:text-emerald-400">
                        <span className="flex items-center gap-1.5 font-medium">
                          <Tag className="h-3 w-3" />
                          <span>Total Discount</span>
                        </span>
                        <span className="font-bold tabular-nums">
                          - {formatCurrency(discount)}
                        </span>
                      </div>

                      {/* Promotion / Offers breakdown */}
                      {promotionDiscountAmount > 0 && (
                        <div className="pl-4 pr-1 py-1 rounded-md bg-emerald-500/5 dark:bg-emerald-500/10 border border-emerald-500/20 text-[11px] space-y-1">
                          <div className="flex justify-between items-center text-emerald-700 dark:text-emerald-300 font-semibold">
                            <span className="flex items-center gap-1">
                              <Gift className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                              <span>{t("pos.offers", "Offers & Deals")}</span>
                            </span>
                            <span className="tabular-nums font-bold">
                              -{formatCurrency(promotionDiscountAmount)}
                            </span>
                          </div>

                          {appliedPromotionsData?.coupon_code && (
                            <div className="flex justify-between items-center text-[10px] text-muted-foreground font-mono">
                              <span>
                                Coupon: {appliedPromotionsData.coupon_code}
                              </span>
                            </div>
                          )}

                          {appliedPromotionsData?.promotions?.length > 0 && (
                            <div className="space-y-0.5 pt-0.5 border-t border-emerald-500/15">
                              {appliedPromotionsData.promotions.map(
                                (promo, pIdx) => (
                                  <div
                                    key={promo.id || pIdx}
                                    className="flex justify-between items-center text-[10px] text-emerald-800 dark:text-emerald-200"
                                  >
                                    <span className="truncate max-w-[180px]">
                                      {promo.name}
                                    </span>
                                    <span className="tabular-nums font-semibold shrink-0">
                                      {promo.discount_amount > 0
                                        ? `-${formatCurrency(promo.discount_amount)}`
                                        : null}
                                      {promo.free_qty > 0
                                        ? ` (${promo.free_qty} free)`
                                        : null}
                                    </span>
                                  </div>
                                ),
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {tax > 0 && (
                    <div className="flex justify-between items-center text-gray-600 dark:text-slate-400">
                      <span>Taxes</span>
                      <span className="font-semibold text-gray-900 dark:text-slate-200 tabular-nums">
                        {formatCurrency(tax)}
                      </span>
                    </div>
                  )}

                  <div className="pt-3 border-t border-[#e1e3e5] dark:border-[#2a2b2e] flex justify-between items-baseline">
                    <div>
                      <span className="text-sm font-extrabold text-gray-900 dark:text-[#f3f4f6]">
                        Net Total
                      </span>
                      <p className="text-[10px] text-gray-400 dark:text-slate-500">
                        Includes all taxes and discounts
                      </p>
                    </div>
                    <span className="text-2xl font-black text-gray-900 dark:text-[#f3f4f6] tabular-nums tracking-tight">
                      {formatCurrency(payable)}
                    </span>
                  </div>
                </div>

                {/* Tender & Change Breakdown */}
                <div className="pt-3 border-t border-dashed border-[#e1e3e5] dark:border-[#2a2b2e] space-y-2 text-xs bg-slate-50/70 dark:bg-[#25272c]/40 p-3 rounded-xl border">
                  <div className="flex justify-between items-center text-gray-600 dark:text-slate-400">
                    <span>Total Tendered / Paid</span>
                    <span className="font-semibold text-gray-900 dark:text-slate-200 tabular-nums">
                      {formatCurrency(paid)}
                    </span>
                  </div>
                  {balance > 0 && (
                    <div className="flex justify-between items-center pt-1 border-t border-gray-200/60 dark:border-[#2e3035]">
                      <span className="font-bold text-emerald-700 dark:text-emerald-400">
                        Change Returned
                      </span>
                      <span className="font-black text-sm text-emerald-700 dark:text-emerald-400 tabular-nums">
                        {formatCurrency(balance)}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
};

export default SaleDetailSheet;
