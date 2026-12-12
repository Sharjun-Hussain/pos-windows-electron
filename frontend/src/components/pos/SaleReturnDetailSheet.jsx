"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { format } from "@/lib/date-utils";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Calendar,
  User,
  Hash,
  CreditCard,
  X,
  RotateCcw,
  Copy,
  Barcode,
  Package,
  Phone,
  Mail,
  Receipt,
  FileText,
  DollarSign,
  Check,
  ExternalLink,
  Building2,
  Printer,
  Repeat,
  Ticket,
} from "lucide-react";
import { cn, getImageUrl } from "@/lib/utils";
import { ItemThumbnail } from "@/components/common/ItemThumbnail";
import { useTranslation } from "@/hooks/useTranslation";
import { useAppSettings } from "@/app/hooks/useAppSettings";

/**
 * Shopify Polaris Return Status Pill
 */
const ShopifyReturnStatusBadge = ({ status }) => {
  const s = String(status || "completed").toLowerCase();
  let bg = "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/80";
  let dot = "bg-emerald-500";
  let label = "Completed";

  if (s.includes("pend")) {
    bg = "bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800/80";
    dot = "bg-amber-500";
    label = "Pending";
  } else if (s.includes("cancel") || s.includes("reject")) {
    bg = "bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-800/80";
    dot = "bg-rose-500";
    label = "Cancelled";
  } else if (s.includes("approved")) {
    bg = "bg-sky-50 dark:bg-sky-950/60 text-sky-800 dark:text-sky-300 border-sky-200 dark:border-sky-800/80";
    dot = "bg-sky-500";
    label = "Approved";
  }

  return (
    <span className={cn("inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border shadow-2xs capitalize", bg)}>
      {label}
    </span>
  );
};

export default function SaleReturnDetailSheet({ isOpen, onOpenChange, saleReturn, onReprint }) {
  const router = useRouter();
  const { t } = useTranslation();
  const { formatCurrency } = useAppSettings();
  const [isCopied, setIsCopied] = useState(false);
  const [isSlipCopied, setIsSlipCopied] = useState(false);

  if (!saleReturn) return null;

  const totalReturnValue = parseFloat(saleReturn.total_amount || 0);
  const totalRefundAmount = parseFloat(saleReturn.refund_amount || 0);
  const itemsCount = saleReturn.items?.length || 0;
  const slipNumber = saleReturn.exchange_slip?.slip_number || null;

  const handleCopyReturnNumber = () => {
    if (isCopied) return;
    try {
      navigator.clipboard.writeText(saleReturn.return_number);
    } catch {
      // fallback
    }
    setIsCopied(true);
    setTimeout(() => {
      setIsCopied(false);
    }, 1800);
  };

  const handleCopySlipNumber = () => {
    if (!slipNumber || isSlipCopied) return;
    try {
      navigator.clipboard.writeText(slipNumber);
    } catch {
      // fallback
    }
    setIsSlipCopied(true);
    setTimeout(() => {
      setIsSlipCopied(false);
    }, 1800);
  };

  return (
    <Sheet open={isOpen} onOpenChange={onOpenChange}>
      <SheetContent className="w-full! sm:max-w-xl! md:max-w-3xl! lg:max-w-4xl! flex flex-col h-full p-0 overflow-hidden border-l border-[#e1e3e5] dark:border-[#2a2b2e] bg-[#f1f2f4] dark:bg-[#0f0f11] shadow-2xl [&>button]:hidden">
        {/* ── SHOPIFY TOP HEADER ── */}
        <SheetHeader className="px-6 py-4 border-b border-[#e1e3e5] dark:border-[#2a2b2e] bg-white dark:bg-[#1a1b1e] shrink-0">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-orange-100 dark:bg-orange-950/70 text-orange-600 dark:text-orange-400 border border-orange-200 dark:border-orange-800/80 flex items-center justify-center shrink-0">
                <RotateCcw className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <SheetTitle className="text-base sm:text-lg font-bold text-gray-900 dark:text-[#f3f4f6] tracking-tight truncate">
                    {saleReturn.return_number}
                  </SheetTitle>
                  <button
                    type="button"
                    onClick={handleCopyReturnNumber}
                    className={cn(
                      "group relative h-7 px-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer border select-none transition-colors duration-200 will-change-transform active:scale-90",
                      isCopied
                        ? "bg-orange-500/10 text-orange-600 dark:text-orange-400 border-orange-500/30"
                        : "bg-transparent text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 border-transparent hover:border-gray-200 dark:hover:border-slate-700 hover:bg-gray-100 dark:hover:bg-slate-800"
                    )}
                    title={isCopied ? "Copied to clipboard!" : "Copy Return Number"}
                  >
                    <div className="relative size-3.5 shrink-0">
                      <Copy
                        className={cn(
                          "absolute inset-0 size-3.5 transition-all duration-200 ease-out will-change-transform",
                          isCopied
                            ? "opacity-0 scale-50 rotate-12"
                            : "opacity-100 scale-100 rotate-0"
                        )}
                      />
                      <Check
                        className={cn(
                          "absolute inset-0 size-3.5 stroke-[2.5] text-orange-600 dark:text-orange-400 transition-all duration-200 ease-out will-change-transform",
                          isCopied
                            ? "opacity-100 scale-100 rotate-0"
                            : "opacity-0 scale-50 -rotate-12"
                        )}
                      />
                    </div>
                    <span
                      className={cn(
                        "overflow-hidden text-[11px] font-bold text-orange-700 dark:text-orange-300 whitespace-nowrap transition-all duration-200 ease-out",
                        isCopied ? "max-w-[48px] opacity-100 ml-0.5" : "max-w-0 opacity-0"
                      )}
                    >
                      Copied
                    </span>
                  </button>
                  <ShopifyReturnStatusBadge status={saleReturn.status} />
                  {/* Plain refund vs. goods-in-against-slip: the counter must be
                      able to tell them apart at a glance. */}
                  {saleReturn.type === "exchange" && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border shadow-2xs bg-violet-50 dark:bg-violet-950/60 text-violet-800 dark:text-violet-300 border-violet-200 dark:border-violet-800/80">
                      <Repeat className="h-3 w-3" />
                      <span>EXCHANGE</span>
                      {slipNumber && (
                        <span className="font-mono text-[11px] pl-1 border-l border-violet-300 dark:border-violet-700">
                          {slipNumber}
                        </span>
                      )}
                    </span>
                  )}
                </div>
                <SheetDescription className="text-xs text-gray-500 dark:text-slate-400 mt-0.5 flex items-center gap-2">
                  <Calendar className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    {saleReturn.return_date ? format(new Date(saleReturn.return_date), 'MMMM dd, yyyy · hh:mm a') : "N/A"}
                  </span>
                  <span>•</span>
                  <span>Return Manifest</span>
                </SheetDescription>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {saleReturn.type === "exchange" && onReprint && (
                <button
                  type="button"
                  onClick={() => onReprint(saleReturn)}
                  className="h-10 px-3.5 rounded-xl bg-violet-50 dark:bg-violet-950/60 border border-violet-200 dark:border-violet-800/80 hover:bg-violet-100 dark:hover:bg-violet-900/60 text-violet-700 dark:text-violet-300 text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer shrink-0"
                  title="Print Exchange Slip"
                >
                  <Printer className="h-4 w-4 shrink-0" />
                  <span>Print Exchange Slip</span>
                </button>
              )}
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
          <div className="p-5 sm:p-6 space-y-4 max-w-5xl mx-auto pb-8">

            {/* Linked Invoice Banner */}
            {(saleReturn.sale || saleReturn.sale_id) && (
              <div
                onClick={() => {
                  const targetSaleId = saleReturn.sale?.id || saleReturn.sale_id;
                  if (targetSaleId) router.push(`/sales?saleId=${targetSaleId}`);
                }}
                className="bg-white dark:bg-[#1a1b1e] border border-[#e1e3e5] dark:border-[#2a2b2e] hover:border-blue-400 dark:hover:border-blue-600/80 p-4 rounded-2xl flex items-center justify-between gap-4 cursor-pointer transition-all shadow-xs group"
                title="View original invoice"
              >
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 bg-blue-50 dark:bg-blue-950/70 border border-blue-200 dark:border-blue-800/80 rounded-xl flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
                    <Receipt className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium text-gray-500 dark:text-slate-400">Original Sale Invoice:</span>
                      <strong className="text-xs font-bold text-blue-600 dark:text-blue-400 group-hover:underline underline-offset-2 font-mono">
                        {saleReturn.sale?.invoice_number || `Sale #${saleReturn.sale_id}`}
                      </strong>
                    </div>
                    <p className="text-xs text-gray-500 dark:text-slate-400 mt-0.5">
                      View items originally billed, sale status, and cashier details.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 group-hover:translate-x-0.5 transition-transform">
                  <span>View Sale</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </div>
              </div>
            )}

            {/* ── RETURNED LINE ITEMS TABLE ── */}
            <div className="bg-white dark:bg-[#1a1b1e] rounded-2xl border border-[#e1e3e5] dark:border-[#2a2b2e] shadow-xs overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#e1e3e5] dark:border-[#2a2b2e] bg-gradient-to-r from-slate-50/80 to-transparent dark:from-[#25272c]/40 dark:to-transparent flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-orange-50 dark:bg-orange-950/70 border border-orange-200 dark:border-orange-800 text-orange-600 dark:text-orange-400 flex items-center justify-center">
                    <Package className="h-4 w-4" />
                  </div>
                  <h3 className="text-sm font-semibold tracking-tight text-gray-900 dark:text-[#f3f4f6]">
                    Returned Products ({itemsCount})
                  </h3>
                </div>
                <span className="text-[11px] font-semibold text-orange-700 dark:text-orange-400 bg-orange-50 dark:bg-orange-950/50 border border-orange-200 dark:border-orange-800/80 px-2.5 py-0.5 rounded-full">
                  Restocked into Inventory
                </span>
              </div>

              <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="bg-gray-50/80 dark:bg-[#25272c]/80 border-b border-[#e1e3e5] dark:border-[#2a2b2e]">
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="py-2.5 px-5 text-xs font-bold text-gray-700 dark:text-slate-300">Product & Identifiers</TableHead>
                      <TableHead className="py-2.5 text-xs font-bold text-gray-700 dark:text-slate-300 text-center w-24">Return Qty</TableHead>
                      <TableHead className="py-2.5 text-xs font-bold text-gray-700 dark:text-slate-300 text-right w-32">Unit Price</TableHead>
                      <TableHead className="py-2.5 px-5 text-xs font-bold text-gray-700 dark:text-slate-300 text-right w-36">Total</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody className="divide-y divide-[#e1e3e5] dark:divide-[#2a2b2e]">
                    {saleReturn.items?.map((item, idx) => {
                      const itemSku = item.sku || item.variant?.sku || item.product?.sku || item.product?.code || null;
                      const itemBarcode = item.barcode || item.variant?.barcode || item.product?.barcode || null;
                      const qty = parseFloat(item.quantity || 0);
                      const unitPrice = parseFloat(item.unit_price || (item.total_amount ? item.total_amount / (qty || 1) : 0));
                      const totalAmount = parseFloat(item.total_amount || (unitPrice * qty));

                      return (
                        <TableRow key={idx} className="hover:bg-orange-50/20 dark:hover:bg-[#25272c]/50 transition-colors">
                          <TableCell className="py-3.5 px-5 align-top">
                            <div className="flex items-start gap-3">
                              {/* Thumbnail */}
                              <ItemThumbnail item={item} />
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="text-xs font-bold text-gray-900 dark:text-[#f3f4f6] leading-tight">
                                    {item.product?.name || item.product_name || "Item"}
                                  </span>
                                </div>

                                {/* Variants, SKU and Barcode Tags */}
                                <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                                  {item.variant?.name && item.variant.name.toLowerCase() !== 'default' && (
                                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/70 border border-indigo-200 dark:border-indigo-800/80">
                                      <span className="w-1.5 h-1.5 rounded-full bg-indigo-500"></span>
                                      {item.variant.name}
                                    </span>
                                  )}

                                  {itemSku ? (
                                    <span className="inline-flex items-center gap-1 text-[11px] font-mono font-medium text-sky-800 dark:text-sky-300 px-2 py-0.5 rounded-md bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800/80" title={`SKU: ${itemSku}`}>
                                      <Hash className="h-3 w-3 text-sky-500 shrink-0" />
                                      <span>SKU: {itemSku}</span>
                                    </span>
                                  ) : null}

                                  {itemBarcode ? (
                                    <span className="inline-flex items-center gap-1 text-[11px] font-mono font-medium text-purple-800 dark:text-purple-300 px-2 py-0.5 rounded-md bg-purple-50 dark:bg-purple-950/60 border border-purple-200 dark:border-purple-800/80" title={`Barcode: ${itemBarcode}`}>
                                      <Barcode className="h-3.5 w-3.5 text-purple-500 shrink-0" />
                                      <span>{itemBarcode}</span>
                                    </span>
                                  ) : null}
                                </div>
                              </div>
                            </div>
                          </TableCell>

                          <TableCell className="py-3.5 text-center align-top">
                            <span className="inline-flex items-center justify-center px-2.5 py-1 rounded-lg bg-orange-100 dark:bg-orange-950/60 text-orange-900 dark:text-orange-200 text-xs font-bold border border-orange-200 dark:border-orange-800/60">
                              {qty}
                            </span>
                          </TableCell>

                          <TableCell className="py-3.5 text-right align-top">
                            <span className="text-xs font-semibold text-gray-800 dark:text-slate-200 tabular-nums">
                              {formatCurrency(unitPrice)}
                            </span>
                          </TableCell>

                          <TableCell className="py-3.5 text-right px-5 align-top">
                            <span className="text-xs font-extrabold text-gray-900 dark:text-[#f3f4f6] tabular-nums">
                              {formatCurrency(totalAmount)}
                            </span>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </div>

            {/* ── TWO-COLUMN SUMMARY & INFO SECTION (MATCHING SALE DETAIL SHEET) ── */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

              {/* Left Column: Customer Profile & Return Routing Cards */}
              <div className="space-y-4">
                {/* Customer Profile Card */}
                <div className="bg-white dark:bg-[#1a1b1e] rounded-2xl p-5 border border-[#e1e3e5] dark:border-[#2a2b2e] shadow-xs space-y-4">
                  <div className="flex items-center justify-between pb-3.5 border-b border-[#e1e3e5] dark:border-[#2a2b2e]">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-950/70 border border-blue-200 dark:border-blue-800/80 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                        <User className="h-3.5 w-3.5" />
                      </div>
                      <h4 className="text-sm font-semibold tracking-tight text-gray-900 dark:text-[#f3f4f6]">Customer Profile</h4>
                    </div>
                    {saleReturn.customer?.id ? (
                      <button
                        type="button"
                        onClick={() => router.push(`/customers?customerId=${saleReturn.customer.id}`)}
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
                  {saleReturn.customer || saleReturn.distributor ? (
                    <div className="flex items-start gap-3.5">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 text-white font-bold text-sm flex items-center justify-center shrink-0 shadow-xs">
                        {(saleReturn.customer?.name || saleReturn.distributor?.name || "C").charAt(0).toUpperCase()}
                      </div>
                      <div className="space-y-1.5 flex-1 min-w-0">
                        <p className="text-sm font-extrabold text-gray-900 dark:text-[#f3f4f6] truncate leading-tight">
                          {saleReturn.customer?.name || saleReturn.distributor?.name}
                        </p>
                        <div className="space-y-1">
                          {saleReturn.customer?.phone || saleReturn.distributor?.phone ? (
                            <div className="flex items-center gap-2 text-xs text-gray-600 dark:text-slate-300">
                              <Phone className="h-3.5 w-3.5 text-blue-500 shrink-0" />
                              <span className="font-mono">{saleReturn.customer?.phone || saleReturn.distributor?.phone}</span>
                            </div>
                          ) : (
                            <p className="text-[11px] text-gray-400 dark:text-slate-500 italic">No phone registered</p>
                          )}
                          {(saleReturn.customer?.email || saleReturn.distributor?.email) && (
                            <div className="flex items-center gap-2 text-xs text-gray-600 dark:text-slate-300 truncate">
                              <Mail className="h-3.5 w-3.5 text-blue-500 shrink-0" />
                              <span className="truncate">{saleReturn.customer?.email || saleReturn.distributor?.email}</span>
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
                </div>

                {/* Refund Routing Card */}
                <div className="bg-white dark:bg-[#1a1b1e] rounded-2xl p-5 border border-[#e1e3e5] dark:border-[#2a2b2e] shadow-xs space-y-4">
                  <div className="flex items-center justify-between pb-3.5 border-b border-[#e1e3e5] dark:border-[#2a2b2e]">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-lg bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-200 dark:border-emerald-800/80 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                        <CreditCard className="h-3.5 w-3.5" />
                      </div>
                      <h4 className="text-sm font-semibold tracking-tight text-gray-900 dark:text-[#f3f4f6]">Refund Routing</h4>
                    </div>
                  </div>

                  <div className="space-y-2">
                    {saleReturn.type === "exchange" ? (
                      /* Exchange: no money went back — the slip IS the value. */
                      <div className="flex items-center justify-between gap-2 p-3 rounded-xl bg-violet-50/70 dark:bg-violet-950/30 border border-violet-200/80 dark:border-violet-900/60">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-lg bg-white dark:bg-[#1a1b1e] border border-violet-200 dark:border-violet-900/60 flex items-center justify-center shrink-0">
                            <Ticket className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-semibold text-violet-800 dark:text-violet-300 font-mono truncate">
                                {slipNumber || "Exchange Slip"}
                              </span>
                              {slipNumber && (
                                <button
                                  type="button"
                                  onClick={handleCopySlipNumber}
                                  className="p-1 rounded hover:bg-violet-100 dark:hover:bg-violet-900/50 text-violet-600 dark:text-violet-300 cursor-pointer"
                                  title={isSlipCopied ? "Copied!" : "Copy Slip Number"}
                                >
                                  {isSlipCopied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                                </button>
                              )}
                            </div>
                            <p className="text-[10px] text-violet-600 dark:text-violet-400/80 font-medium mt-0.5">
                              {saleReturn.exchange_slip?.status
                                ? `Status: ${String(saleReturn.exchange_slip.status).replace("_", " ").toUpperCase()}`
                                : "Issued to customer"}
                              {saleReturn.exchange_slip?.expiry_date
                                ? ` · Exp ${format(new Date(saleReturn.exchange_slip.expiry_date), "dd MMM yyyy")}`
                                : ""}
                            </p>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="text-sm font-bold text-violet-700 dark:text-violet-300 tabular-nums">
                            {formatCurrency(parseFloat(saleReturn.exchange_slip?.balance ?? totalReturnValue))}
                          </span>
                          <p className="text-[9px] uppercase font-bold text-violet-500 dark:text-violet-400/70 mt-0.5">
                            Slip Balance
                          </p>
                        </div>
                      </div>
                    ) : (
                    <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50/70 dark:bg-[#25272c]/40 border border-gray-200/80 dark:border-[#2a2b2e]">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-white dark:bg-[#1a1b1e] border border-gray-200 dark:border-[#2e3035] flex items-center justify-center text-gray-600 dark:text-slate-300">
                          <CreditCard className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                        </div>
                        <div>
                          <span className="text-xs font-semibold text-gray-900 dark:text-[#f3f4f6] capitalize">
                            {(saleReturn.refund_method || 'Cash').toLowerCase()} Refund
                          </span>
                          <p className="text-[10px] text-gray-400 dark:text-slate-400 font-mono mt-0.5">
                            Status: {saleReturn.status?.toUpperCase() || 'COMPLETED'}
                          </p>
                        </div>
                      </div>
                      <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                        {formatCurrency(totalRefundAmount)}
                      </span>
                    </div>
                    )}

                    <div className="flex items-center justify-between pt-2 text-xs text-gray-500 dark:text-slate-400">
                      <span>Processed By Staff:</span>
                      <span className="font-semibold text-gray-800 dark:text-slate-200">
                        {saleReturn.cashier?.name || 'Authorized Staff'}
                      </span>
                    </div>
                    {saleReturn.branch?.name && (
                      <div className="flex items-center justify-between text-xs text-gray-500 dark:text-slate-400">
                        <span>Branch Hub:</span>
                        <span className="font-semibold text-gray-800 dark:text-slate-200">{saleReturn.branch.name}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Right Column: Financial Summary Card */}
              <div className="bg-white dark:bg-[#1a1b1e] rounded-2xl p-5 border border-[#e1e3e5] dark:border-[#2a2b2e] shadow-xs flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between pb-3 border-b border-[#e1e3e5] dark:border-[#2a2b2e] mb-3">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-md bg-purple-100 dark:bg-purple-950/70 border border-purple-200 dark:border-purple-800/80 text-purple-600 dark:text-purple-400 flex items-center justify-center">
                        <DollarSign className="h-3.5 w-3.5" />
                      </div>
                      <h4 className="text-sm font-semibold tracking-tight text-gray-900 dark:text-[#f3f4f6]">Financial Summary</h4>
                    </div>
                    <ShopifyReturnStatusBadge status={saleReturn.status} />
                  </div>

                  <div className="space-y-2.5 text-xs">
                    <div className="flex justify-between items-center text-gray-600 dark:text-slate-400">
                      <span>Gross Return Value</span>
                      <span className="font-semibold text-gray-900 dark:text-slate-200 tabular-nums">{formatCurrency(totalReturnValue)}</span>
                    </div>

                    <div className="pt-3 border-t-2 border-[#e1e3e5] dark:border-[#2a2b2e] flex justify-between items-center">
                      <span className="text-sm font-extrabold text-gray-900 dark:text-[#f3f4f6]">
                        {saleReturn.type === "exchange" ? "Slip Issued" : "Total Refunded"}
                      </span>
                      <span className="text-xl font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
                        {formatCurrency(
                          saleReturn.type === "exchange"
                            ? parseFloat(saleReturn.total_amount || 0)
                            : totalRefundAmount
                        )}
                      </span>
                    </div>
                  </div>
                </div>

                {saleReturn.notes && (
                  <div className="mt-4 pt-3.5 border-t border-dashed border-[#e1e3e5] dark:border-[#2a2b2e] space-y-1.5 text-xs bg-slate-50/60 dark:bg-[#25272c]/40 p-3 rounded-xl">
                    <p className="font-bold text-gray-700 dark:text-slate-300 flex items-center gap-1.5">
                      <FileText className="h-3.5 w-3.5 text-orange-500" />
                      <span>Audit Notes:</span>
                    </p>
                    <p className="text-gray-600 dark:text-slate-400 italic pl-5 leading-relaxed">
                      "{saleReturn.notes}"
                    </p>
                  </div>
                )}
              </div>
            </div>

          </div>
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
}
