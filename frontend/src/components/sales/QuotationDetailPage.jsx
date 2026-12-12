"use client";

import React, { useCallback, useEffect, useState, useRef } from "react";
import { useRouter, useParams } from "next/navigation";
import { format } from "date-fns";
import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Eye,
  FileText,
  Printer,
  Trash2,
  Calendar,
  User,
  CreditCard,
  Building2,
  AlertTriangle,
  ChevronRight,
  MapPin,
  RefreshCw,
  Clock,
  Phone,
  Mail,
  Receipt,
  Package,
  Layers,
  Sparkles,
  ExternalLink,
  ShieldCheck,
  Send,
  FileCheck
} from "lucide-react";
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useCurrency } from "@/hooks/useCurrency";
import { openAuthenticatedPdf } from "@/lib/openAuthenticatedPdf";

export default function QuotationDetailPage({ id }) {
  const router = useRouter();
  const params = useParams();
  const targetId = id || params?.id;
  const { data: session, status } = useSession();
  const token = session?.accessToken || session?.user?.token;
  const { formatCurrency } = useCurrency();

  const [quotation, setQuotation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [activeTab, setActiveTab] = useState("lines");

  const printRef = useRef(null);
  const handlePrint = () =>
    openAuthenticatedPdf({
      url: `${process.env.NEXT_PUBLIC_API_BASE_URL}/sales/quotation/${quotation.id}/pdf`,
      token,
      filename: `Quotation-${quotation.invoice_number}.pdf`,
    });

  const fetchQuotation = useCallback(async () => {
    if (status === "loading") return;
    if (!token || !targetId) {
      if (status === "unauthenticated") {
        setLoading(false);
      }
      return;
    }

    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/sales/${targetId}`,
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Failed to load quotation");
      setQuotation(json.data);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [token, targetId, status]);

  useEffect(() => {
    fetchQuotation();
  }, [fetchQuotation]);

  const isExpired = Boolean(
    quotation?.due_date &&
      quotation?.status !== "cancelled" &&
      !quotation?.converted_sales_order_id &&
      new Date(quotation.due_date) < new Date(new Date().setHours(0, 0, 0, 0))
  );

  const state =
    quotation?.status === "cancelled"
      ? "cancelled"
      : quotation?.converted_sales_order_id
      ? "converted"
      : isExpired
      ? "expired"
      : "open";

  const [confirmOrderOpen, setConfirmOrderOpen] = useState(false);
  const [directInvoiceOpen, setDirectInvoiceOpen] = useState(false);
  const [cancelOfferOpen, setCancelOfferOpen] = useState(false);

  const executeConvertToSalesOrder = async () => {
    if (!quotation) return;
    setConfirmOrderOpen(false);
    setBusy(true);
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/sales-orders/convert-quotation/${quotation.id}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
          }
        }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Failed to convert to Sales Order");

      toast.success(
        `Quotation confirmed! Sales Order ${json.data?.order_number || ""} generated.`
      );
      router.push("/sales/orders");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const executeConvertToInvoice = async () => {
    if (!quotation) return;
    setDirectInvoiceOpen(false);
    setBusy(true);
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/sales/${quotation.id}/convert`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` }
        }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Conversion failed");
      toast.success(`Invoice ${json.data?.invoice_number || ""} created`);
      fetchQuotation();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const executeDeleteQuotation = async () => {
    if (!quotation) return;
    setCancelOfferOpen(false);
    setBusy(true);
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/sales/${quotation.id}`,
        {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` }
        }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Delete failed");
      toast.success("Quotation cancelled");
      router.push("/sales/quotations");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-muted-foreground space-y-3">
        <RefreshCw className="w-7 h-7 animate-spin text-primary" />
        <p className="text-xs font-medium">Loading commercial document...</p>
      </div>
    );
  }

  if (!quotation) {
    return (
      <div className="p-8 text-center space-y-4">
        <p className="text-muted-foreground text-sm">Quotation not found.</p>
        <Button onClick={() => router.push("/sales/quotations")} variant="outline" size="sm">
          Return to Quotations
        </Button>
      </div>
    );
  }

  const displayDocNo = quotation.invoice_number?.startsWith("INV-")
    ? quotation.invoice_number.replace(/^INV-/, "QT-")
    : quotation.invoice_number;

  const totalLines = (quotation.items || []).length;
  const totalQty = (quotation.items || []).reduce((sum, item) => sum + Number(item.quantity || 0), 0);

  return (
    <div className="w-full min-w-0 space-y-4 p-2 sm:p-4 md:p-6 bg-background font-sans overflow-x-hidden">
      {/* =========================================================================
          SHOPIFY / SAAS COMPACT ACTION HEADER WITH ODOO/SAP PIPELINE BREADCRUMB
          Fully responsive: Stacks seamlessly on mobile, flexes on desktop
          ========================================================================= */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-card border border-border/70 rounded-xl p-3 sm:px-4 sm:py-3 shadow-xs">
        {/* Left: Document Identifier & Tags */}
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <FileText className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <h1 className="text-base sm:text-lg font-bold tracking-tight text-foreground truncate">
                {displayDocNo}
              </h1>
              {state === "open" && (
                <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Open Offer
                </span>
              )}
              {state === "converted" && (
                <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 shrink-0">
                  <CheckCircle2 className="w-3 h-3" />
                  Converted to SO
                </span>
              )}
              {state === "expired" && (
                <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 shrink-0">
                  <AlertTriangle className="w-3 h-3" />
                  Expired
                </span>
              )}
              {state === "cancelled" && (
                <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 shrink-0">
                  Cancelled
                </span>
              )}
            </div>
            <p className="text-[11px] sm:text-xs text-muted-foreground mt-0.5 truncate">
              Issued {quotation.sale_date ? format(new Date(quotation.sale_date), "MMM dd, yyyy") : "Today"} · {quotation.branch?.name || "Main Warehouse"}
            </p>
          </div>
        </div>

        {/* Right: SAP/Odoo Chevron Stage Pipeline + Compact Action Group */}
        <div className="flex flex-wrap items-center justify-between lg:justify-end gap-2 w-full lg:w-auto pt-2 lg:pt-0 border-t lg:border-t-0 border-border/60">
          {/* SAP / Odoo Chevron Pipeline */}
          <div className="flex items-center border border-border/80 rounded-lg overflow-hidden bg-muted/30 text-[10px] sm:text-[11px] font-medium shrink-0">
            <div className={`px-2.5 sm:px-3 py-1 flex items-center gap-1 ${state === "open" ? "bg-primary text-primary-foreground font-semibold shadow-xs" : "text-muted-foreground"}`}>
              <span>Quotation</span>
            </div>
            <div className="w-[1px] h-4 bg-border/80" />
            <div className={`px-2.5 sm:px-3 py-1 flex items-center gap-1 ${state === "converted" ? "bg-blue-600 text-white font-semibold" : "text-muted-foreground/60"}`}>
              <ChevronRight className="w-3 h-3 -ml-0.5 text-muted-foreground/40" />
              <span>Sales Order</span>
            </div>
            <div className="w-[1px] h-4 bg-border/80" />
            <div className={`px-2.5 sm:px-3 py-1 flex items-center gap-1 ${quotation.status === "completed" ? "bg-emerald-600 text-white font-semibold" : "text-muted-foreground/60"}`}>
              <ChevronRight className="w-3 h-3 -ml-0.5 text-muted-foreground/40" />
              <span>Invoiced</span>
            </div>
          </div>

          {/* Action Buttons (Shopify Style) */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {state === "open" && (
              <>
                <Button
                  onClick={() => setConfirmOrderOpen(true)}
                  disabled={busy}
                  size="sm"
                  className="h-8 px-2.5 sm:px-3 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 shadow-xs"
                >
                  {busy ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <ClipboardList className="w-3.5 h-3.5" />}
                  <span>Confirm Order</span>
                </Button>
                <Button
                  onClick={() => setDirectInvoiceOpen(true)}
                  disabled={busy}
                  variant="outline"
                  size="sm"
                  className="h-8 px-2.5 sm:px-3 text-xs font-medium border-border/80 gap-1.5 text-foreground hover:bg-muted"
                >
                  <ArrowRight className="w-3.5 h-3.5 text-muted-foreground" />
                  <span className="hidden sm:inline">Direct</span> Invoice
                </Button>
              </>
            )}

            <Button
              variant="outline"
              size="sm"
              onClick={handlePrint}
              className="h-8 px-2.5 sm:px-3 text-xs font-medium border-border/80 gap-1.5 text-foreground hover:bg-muted"
            >
              <Printer className="w-3.5 h-3.5 text-muted-foreground" />
              <span>Print / Download PDF</span>
            </Button>

            {state === "open" && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setCancelOfferOpen(true)}
                disabled={busy}
                className="h-8 px-2 text-xs text-rose-600 hover:bg-rose-500/10 gap-1"
                title="Cancel Offer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* =========================================================================
          SHOPIFY 2-COLUMN RESPONSIVE LAYOUT
          Desktop: 8-cols main + 4-cols sidebar
          Tablet/Mobile: Stacks to 1 column cleanly
          ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* =====================================================================
            MAIN SECTION (8 of 12 cols on desktop)
            ===================================================================== */}
        <div className="lg:col-span-8 space-y-4 min-w-0">
          {/* Main Card: Line Items (Shopify Style) */}
          <div className="bg-card border border-border/70 rounded-xl shadow-xs overflow-hidden">
            <div className="px-3 sm:px-5 py-3 border-b border-border/70 flex flex-wrap items-center justify-between gap-2 bg-muted/20">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-xs tracking-tight text-foreground">
                  Order Items
                </span>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-muted text-muted-foreground">
                  {totalLines} {totalLines === 1 ? "line" : "lines"} · {totalQty} units
                </span>
              </div>
              <span className="text-[11px] text-muted-foreground tabular-nums">
                Currency: LKR (Rs.)
              </span>
            </div>

            {/* Line Items Table with smooth horizontal scroll for small devices */}
            <div className="overflow-x-auto thin-scrollbar">
              <table className="w-full text-xs min-w-[560px]">
                <thead className="bg-muted/30 text-muted-foreground text-[10px] uppercase font-semibold border-b border-border/60">
                  <tr>
                    <th className="py-2.5 px-3 sm:px-4 text-center w-10">#</th>
                    <th className="py-2.5 px-3 sm:px-4 text-left">Item Details</th>
                    <th className="py-2.5 px-2 text-center w-14">Qty</th>
                    <th className="py-2.5 px-3 text-right">Price</th>
                    <th className="py-2.5 px-2 text-right">Disc.</th>
                    <th className="py-2.5 px-2 text-right">Tax</th>
                    <th className="py-2.5 px-3 sm:px-4 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {(quotation.items || []).map((item, index) => (
                    <tr key={item.id || index} className="hover:bg-muted/15 transition-colors">
                      <td className="py-3 px-3 sm:px-4 text-center text-muted-foreground/70 tabular-nums text-[11px]">
                        {index + 1}
                      </td>
                      <td className="py-3 px-3 sm:px-4">
                        <div className="font-semibold text-foreground text-xs">
                          {item.product?.name || "Standard Product"}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-[10px] text-muted-foreground mt-0.5">
                          {item.product?.sku && (
                            <span className="bg-muted/50 px-1.5 py-0.5 rounded">
                              SKU: {item.product.sku}
                            </span>
                          )}
                          {item.variant?.variant_name && (
                            <span>Variant: {item.variant.variant_name}</span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-2 text-center font-semibold text-foreground">
                        {Number(item.quantity)}
                      </td>
                      <td className="py-3 px-3 text-right text-muted-foreground tabular-nums">
                        {formatCurrency(Number(item.unit_price || 0))}
                      </td>
                      <td className="py-3 px-2 text-right text-muted-foreground tabular-nums text-[11px]">
                        {Number(item.discount_amount || 0) > 0
                          ? `-${formatCurrency(Number(item.discount_amount))}`
                          : "-"}
                      </td>
                      <td className="py-3 px-2 text-right text-muted-foreground tabular-nums text-[11px]">
                        {Number(item.tax_amount || 0) > 0
                          ? formatCurrency(Number(item.tax_amount))
                          : "0%"}
                      </td>
                      <td className="py-3 px-3 sm:px-4 text-right font-bold text-foreground tabular-nums">
                        {formatCurrency(Number(item.total_amount || 0))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Financial Summary Breakdown */}
            <div className="border-t border-border/70 p-3 sm:p-4 bg-muted/10 flex flex-col sm:flex-row justify-between items-start gap-4">
              <div className="text-xs text-muted-foreground space-y-1 w-full sm:max-w-xs">
                <div className="flex items-center gap-1.5 text-foreground font-medium text-xs">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Price Protection & Validity</span>
                </div>
                <p className="text-[11px] leading-relaxed">
                  Rates valid until{" "}
                  <strong className="text-foreground">
                    {quotation.due_date ? format(new Date(quotation.due_date), "MMM dd, yyyy") : "30 days from offer"}
                  </strong>
                  . Stock reserved upon conversion to Sales Order.
                </p>
              </div>

              <div className="w-full sm:w-72 space-y-2 text-xs">
                <div className="flex justify-between text-muted-foreground">
                  <span>Subtotal (Untaxed):</span>
                  <span className="text-foreground tabular-nums">
                    {formatCurrency(Number(quotation.total_amount || 0))}
                  </span>
                </div>
                {Number(quotation.discount_amount || 0) > 0 && (
                  <div className="flex justify-between text-rose-500">
                    <span>Discount:</span>
                    <span className="tabular-nums">
                      -{formatCurrency(Number(quotation.discount_amount || 0))}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-muted-foreground">
                  <span>Tax Total:</span>
                  <span className="text-foreground tabular-nums">
                    {formatCurrency(Number(quotation.tax_amount || 0))}
                  </span>
                </div>
                <div className="flex justify-between border-t border-border/80 pt-2 font-bold text-sm text-foreground">
                  <span>Grand Total:</span>
                  <span className="text-primary text-base font-extrabold tabular-nums">
                    {formatCurrency(Number(quotation.payable_amount || 0))}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Secondary Card: SAP / Odoo Terms & Logistics Tabs */}
          <div className="bg-card border border-border/70 rounded-xl shadow-xs overflow-hidden">
            <div className="flex items-center border-b border-border/70 px-3 sm:px-4 overflow-x-auto thin-scrollbar">
              <button
                onClick={() => setActiveTab("lines")}
                className={`px-3 sm:px-4 py-2.5 text-xs font-semibold border-b-2 whitespace-nowrap transition-colors ${
                  activeTab === "lines"
                    ? "border-primary text-primary"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                Commercial Terms
              </button>
              <button
                onClick={() => setActiveTab("logistics")}
                className={`px-3 sm:px-4 py-2.5 text-xs font-semibold border-b-2 whitespace-nowrap transition-colors ${
                  activeTab === "logistics"
                    ? "border-primary text-primary"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                Logistics & Delivery
              </button>
              <button
                onClick={() => setActiveTab("audit")}
                className={`px-3 sm:px-4 py-2.5 text-xs font-semibold border-b-2 whitespace-nowrap transition-colors ${
                  activeTab === "audit"
                    ? "border-primary text-primary"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                Audit Trail
              </button>
            </div>

            <div className="p-3 sm:p-4 text-xs">
              {activeTab === "lines" && (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                    <div className="p-3 rounded-lg bg-muted/20 border border-border/60 space-y-1">
                      <span className="text-[10px] uppercase font-bold text-muted-foreground">
                        Payment & Invoicing Terms
                      </span>
                      <p className="font-semibold text-foreground">
                        {quotation.payment_terms || "Due on receipt"}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        Invoices generated from this offer inherit these commercial conditions.
                      </p>
                    </div>
                    <div className="p-3 rounded-lg bg-muted/20 border border-border/60 space-y-1">
                      <span className="text-[10px] uppercase font-bold text-muted-foreground">
                        Validity Window
                      </span>
                      <p className="font-semibold text-foreground">
                        {quotation.due_date ? format(new Date(quotation.due_date), "dd MMMM yyyy") : "30 Calendar Days"}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        Standard B2B terms apply subject to inventory availability.
                      </p>
                    </div>
                  </div>
                  {quotation.notes && (
                    <div className="pt-2">
                      <span className="text-[10px] uppercase font-bold text-muted-foreground">
                        Special Notes & Instructions
                      </span>
                      <p className="text-muted-foreground mt-1 whitespace-pre-wrap leading-relaxed">
                        {quotation.notes}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {activeTab === "logistics" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                  <div className="space-y-1 p-3 rounded-lg bg-muted/20 border border-border/60">
                    <strong className="text-foreground text-xs flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-primary" /> Billing Address
                    </strong>
                    <p className="text-muted-foreground text-[11px] mt-1 break-words">
                      {quotation.customer?.address || "Registered customer billing address"}
                    </p>
                  </div>
                  <div className="space-y-1 p-3 rounded-lg bg-muted/20 border border-border/60">
                    <strong className="text-foreground text-xs flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-emerald-600" /> Shipping Destination
                    </strong>
                    <p className="text-muted-foreground text-[11px] mt-1 break-words">
                      {quotation.customer?.address || "To be confirmed upon Delivery Note creation"}
                    </p>
                  </div>
                </div>
              )}

              {activeTab === "audit" && (
                <div className="space-y-2 text-[11px] text-muted-foreground">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                    <span>Created by: <strong>{quotation.cashier?.name || "System User"}</strong> on {quotation.createdAt ? format(new Date(quotation.createdAt), "MMM dd, yyyy HH:mm") : "-"}</span>
                  </div>
                  {quotation.converted_sales_order?.order_number && (
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-blue-500 shrink-0" />
                      <span>Promoted to Sales Order: <strong>{quotation.converted_sales_order.order_number}</strong></span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* =====================================================================
            SIDEBAR SECTION (4 of 12 cols on desktop)
            ===================================================================== */}
        <div className="lg:col-span-4 space-y-4 min-w-0">
          {/* Card 1: Customer Profile (Shopify Style) */}
          <div className="bg-card border border-border/70 rounded-xl p-3.5 sm:p-4 shadow-xs space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-border/70">
              <span className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-primary" /> Customer
              </span>
              {quotation.customer?.id && (
                <a
                  href={`/customers?id=${quotation.customer.id}`}
                  className="text-[11px] text-primary hover:underline flex items-center gap-0.5"
                >
                  View <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>

            <div className="space-y-1.5 text-xs">
              <p className="font-bold text-foreground text-sm truncate">
                {quotation.customer?.name || "Walk-in Customer"}
              </p>
              {quotation.customer?.company_name && (
                <p className="text-muted-foreground font-medium text-xs truncate">
                  {quotation.customer.company_name}
                </p>
              )}
              {quotation.customer?.email && (
                <p className="text-muted-foreground flex items-center gap-1.5 text-[11px] break-all">
                  <Mail className="w-3 h-3 text-muted-foreground/70 shrink-0" />
                  <span>{quotation.customer.email}</span>
                </p>
              )}
              {quotation.customer?.phone && (
                <p className="text-muted-foreground flex items-center gap-1.5 text-[11px]">
                  <Phone className="w-3 h-3 text-muted-foreground/70 shrink-0" />
                  <span>{quotation.customer.phone}</span>
                </p>
              )}
              {quotation.customer?.address && (
                <p className="text-muted-foreground flex items-start gap-1.5 text-[11px] pt-1">
                  <MapPin className="w-3 h-3 text-muted-foreground/70 shrink-0 mt-0.5" />
                  <span className="break-words">{quotation.customer.address}</span>
                </p>
              )}
            </div>
          </div>

          {/* Card 2: Sales Unit & Fulfillment Location */}
          <div className="bg-card border border-border/70 rounded-xl p-3.5 sm:p-4 shadow-xs space-y-3">
            <div className="pb-2 border-b border-border/70">
              <span className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-primary" /> Sales Unit & Branch
              </span>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between items-center gap-2">
                <span className="text-muted-foreground shrink-0">Fulfillment Branch:</span>
                <strong className="text-foreground text-right truncate">{quotation.branch?.name || "Main Branch"}</strong>
              </div>
              <div className="flex justify-between items-center gap-2">
                <span className="text-muted-foreground shrink-0">Sales Specialist:</span>
                <strong className="text-foreground text-right truncate">
                  {quotation.cashier?.name || (quotation.sellers && quotation.sellers[0]?.name) || "Sales Rep"}
                </strong>
              </div>
              <div className="flex justify-between items-center gap-2">
                <span className="text-muted-foreground shrink-0">Payment Terms:</span>
                <span className="font-medium text-foreground text-right truncate">{quotation.payment_terms || "Due on receipt"}</span>
              </div>
            </div>
          </div>

          {/* Card 3: Enterprise O2C Document Reference */}
          {quotation.converted_sales_order?.order_number && (
            <div className="bg-blue-500/10 border border-blue-500/30 rounded-xl p-3.5 sm:p-4 text-xs space-y-2">
              <span className="text-[10px] uppercase font-bold text-blue-600 dark:text-blue-400 flex items-center gap-1">
                <ClipboardList className="w-3.5 h-3.5" /> Order-to-Cash Pipeline
              </span>
              <p className="text-foreground">
                This quotation was promoted to Sales Order{" "}
                <strong className="text-blue-600 dark:text-blue-400">
                  {quotation.converted_sales_order.order_number}
                </strong>
                .
              </p>
              <Button
                size="sm"
                variant="outline"
                onClick={() => router.push("/sales/orders")}
                className="w-full h-7 text-xs border-blue-500/40 text-blue-600 dark:text-blue-400 hover:bg-blue-500/10"
              >
                Open Sales Orders
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* =========================================================================
          HIDDEN PRINTABLE A4 TEMPLATE FOR PDF EXPORT
          ========================================================================= */}
      <div className="hidden">
        <div ref={printRef} className="p-8 text-black bg-white space-y-6">
          <div className="flex justify-between border-b pb-4">
            <div>
              <h1 className="text-2xl font-bold">SALES QUOTATION</h1>
              <p className="text-sm text-gray-500">{displayDocNo}</p>
            </div>
            <div className="text-right text-xs">
              <p>Date: {quotation.sale_date ? format(new Date(quotation.sale_date), "dd MMM yyyy") : "-"}</p>
              <p>Valid Until: {quotation.due_date ? format(new Date(quotation.due_date), "dd MMM yyyy") : "30 Days"}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 text-xs">
            <div>
              <strong>Quotation For:</strong>
              <p className="font-semibold">{quotation.customer?.name || "Customer"}</p>
              {quotation.customer?.company_name && <p>{quotation.customer.company_name}</p>}
              {quotation.customer?.phone && <p>{quotation.customer.phone}</p>}
            </div>
            <div className="text-right">
              <strong>Issued By:</strong>
              <p>{quotation.branch?.name || "Main Branch"}</p>
              <p>Rep: {quotation.cashier?.name || "Sales Team"}</p>
            </div>
          </div>

          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b bg-gray-50">
                <th className="py-2 text-left">#</th>
                <th className="py-2 text-left">Product / Description</th>
                <th className="py-2 text-center">Qty</th>
                <th className="py-2 text-right">Unit Price</th>
                <th className="py-2 text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {(quotation.items || []).map((it, idx) => (
                <tr key={idx} className="border-b">
                  <td className="py-2">{idx + 1}</td>
                  <td className="py-2 font-medium">{it.product?.name || "Item"}</td>
                  <td className="py-2 text-center">{Number(it.quantity)}</td>
                  <td className="py-2 text-right">{formatCurrency(Number(it.unit_price || 0))}</td>
                  <td className="py-2 text-right font-bold">{formatCurrency(Number(it.total_amount || 0))}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="flex justify-end text-xs">
            <div className="w-64 space-y-1">
              <div className="flex justify-between">
                <span>Subtotal:</span>
                <span>{formatCurrency(Number(quotation.total_amount || 0))}</span>
              </div>
              <div className="flex justify-between font-bold border-t pt-1">
                <span>Total:</span>
                <span>{formatCurrency(Number(quotation.payable_amount || 0))}</span>
              </div>
            </div>
          </div>

          <div className="pt-8 text-xs border-t text-gray-500">
            <p>Thank you for your business!</p>
          </div>
        </div>
      </div>

      {/* Confirmation Modal: Convert to Sales Order */}
      <AlertDialog open={confirmOrderOpen} onOpenChange={setConfirmOrderOpen}>
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader>
            <div className="flex items-center gap-2 text-emerald-600">
              <ClipboardList className="w-5 h-5" />
              <AlertDialogTitle className="text-base font-bold">Confirm & Create Sales Order?</AlertDialogTitle>
            </div>
            <AlertDialogDescription className="text-xs space-y-2 text-muted-foreground pt-1">
              <p>
                You are about to promote quotation <strong>{displayDocNo}</strong> to a confirmed Sales Order for <strong>{quotation.customer?.name || "Walk-in Customer"}</strong>.
              </p>
              <div className="p-2.5 rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20 text-[11px] leading-relaxed">
                <strong>Total Amount: {formatCurrency(Number(quotation.payable_amount || 0))}</strong>
                <br />
                This locks commercial pricing, initiates warehouse reservation, and transitions the document into the delivery pipeline.
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel className="h-8 text-xs">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={executeConvertToSalesOrder}
              className="h-8 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
            >
              Confirm & Generate Order
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Confirmation Modal: Direct Invoice */}
      <AlertDialog open={directInvoiceOpen} onOpenChange={setDirectInvoiceOpen}>
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader>
            <div className="flex items-center gap-2 text-primary">
              <FileText className="w-5 h-5" />
              <AlertDialogTitle className="text-base font-bold">Create Direct Sales Invoice?</AlertDialogTitle>
            </div>
            <AlertDialogDescription className="text-xs space-y-2 text-muted-foreground pt-1">
              <p>
                Convert quotation <strong>{displayDocNo}</strong> directly into a final sales invoice without an intermediate sales order.
              </p>
              <div className="p-2.5 rounded-lg bg-primary/10 text-primary border border-primary/20 text-[11px] leading-relaxed">
                <strong>Payable: {formatCurrency(Number(quotation.payable_amount || 0))}</strong>
                <br />
                This will immediately recognize revenue and post accounts receivable.
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel className="h-8 text-xs">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={executeConvertToInvoice}
              className="h-8 text-xs bg-primary text-primary-foreground font-semibold"
            >
              Generate Invoice
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Confirmation Modal: Cancel Offer */}
      <AlertDialog open={cancelOfferOpen} onOpenChange={setCancelOfferOpen}>
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader>
            <div className="flex items-center gap-2 text-rose-600">
              <AlertTriangle className="w-5 h-5" />
              <AlertDialogTitle className="text-base font-bold">Cancel Commercial Quotation?</AlertDialogTitle>
            </div>
            <AlertDialogDescription className="text-xs text-muted-foreground pt-1">
              Are you sure you want to cancel quotation <strong>{displayDocNo}</strong>? This offer will be marked as cancelled and cannot be converted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel className="h-8 text-xs">Back</AlertDialogCancel>
            <AlertDialogAction
              onClick={executeDeleteQuotation}
              className="h-8 text-xs bg-rose-600 hover:bg-rose-700 text-white font-semibold"
            >
              Yes, Cancel Offer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
