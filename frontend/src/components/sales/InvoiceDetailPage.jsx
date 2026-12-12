"use client";

import React, { useCallback, useEffect, useState, useRef } from "react";
import { useRouter, useParams } from "next/navigation";
import { format } from "date-fns";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  Printer,
  Calendar,
  User,
  Building2,
  MapPin,
  RefreshCw,
  Phone,
  Mail,
  Truck,
  Receipt,
  XCircle,
  Wallet,
  DollarSign,
  AlertTriangle,
  ChevronRight,
  ClipboardList,
  ShieldCheck,
  CreditCard,
  Ban
} from "lucide-react";
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useCurrency } from "@/hooks/useCurrency";
import { openAuthenticatedPdf } from "@/lib/openAuthenticatedPdf";

export default function InvoiceDetailPage({ id }) {
  const router = useRouter();
  const params = useParams();
  const targetId = id || params?.id;
  const { data: session, status } = useSession();
  const token = session?.accessToken || session?.user?.token;
  const { formatCurrency } = useCurrency();

  const [invoice, setInvoice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [activeTab, setActiveTab] = useState("items"); // "items" | "payments" | "delivery" | "terms"

  // Payment recording modal
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [savingPayment, setSavingPayment] = useState(false);
  const [paymentForm, setPaymentForm] = useState({
    amount: "",
    payment_method: "cash",
    transaction_reference: "",
    notes: "",
  });

  // Cancel invoice modal
  const [cancelOpen, setCancelOpen] = useState(false);

  const fetchInvoice = useCallback(async () => {
    if (status === "loading") return;
    if (!token || !targetId) {
      if (status === "unauthenticated") setLoading(false);
      return;
    }

    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/sales/${targetId}`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Failed to load invoice");
      setInvoice(json.data);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [token, targetId, status]);

  useEffect(() => {
    fetchInvoice();
  }, [fetchInvoice]);

  const outstanding = Math.max(
    0,
    Number(invoice?.payable_amount || 0) - Number(invoice?.paid_amount || 0)
  );

  const isOverdue =
    invoice?.payment_status !== "paid" &&
    invoice?.status !== "cancelled" &&
    invoice?.due_date &&
    new Date(`${invoice.due_date}T23:59:59`) < new Date();

  const handlePrint = () => {
    if (!invoice) return;
    openAuthenticatedPdf({
      url: `${process.env.NEXT_PUBLIC_API_BASE_URL}/sales/invoice/${invoice.id}/pdf`,
      token,
      filename: `Invoice-${invoice.invoice_number}.pdf`,
    });
  };

  const openPaymentModal = () => {
    setPaymentForm({
      amount: outstanding.toFixed(2),
      payment_method: "cash",
      transaction_reference: "",
      notes: "",
    });
    setPaymentOpen(true);
  };

  const submitPayment = async (e) => {
    e.preventDefault();
    const amount = Number(paymentForm.amount);
    if (!amount || amount <= 0) {
      toast.error("Please enter a valid payment amount greater than zero");
      return;
    }

    setSavingPayment(true);
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/sales/${invoice.id}/payments`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            amount,
            payment_method: paymentForm.payment_method,
            transaction_reference: paymentForm.transaction_reference || undefined,
            notes: paymentForm.notes || undefined,
          }),
        }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Failed to record payment");

      toast.success(
        `Payment of ${formatCurrency(amount)} recorded successfully!`
      );
      setPaymentOpen(false);
      fetchInvoice();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingPayment(false);
    }
  };

  const executeCancelInvoice = async () => {
    setCancelOpen(false);
    setBusy(true);
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/sales/${invoice.id}/cancel`,
        {
          method: "PUT",
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Failed to cancel invoice");

      toast.success("Invoice cancelled. Revenue & receivables reversed.");
      fetchInvoice();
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
        <p className="text-xs font-medium">Loading invoice details...</p>
      </div>
    );
  }

  if (!invoice) {
    return (
      <div className="p-8 text-center space-y-4">
        <p className="text-muted-foreground text-sm">Invoice not found or deleted.</p>
        <Button onClick={() => router.push("/sales/invoices")} variant="outline" size="sm">
          Return to Invoices
        </Button>
      </div>
    );
  }

  const items = invoice.items || [];
  const payments = invoice.payments || [];
  const totalItemsCount = items.reduce((s, it) => s + Number(it.quantity || 0), 0);

  return (
    <div className="w-full min-w-0 space-y-4 p-2 sm:p-4 md:p-6 bg-background font-sans overflow-x-hidden">
      {/* =========================================================================
          TOP ACTION BAR & PIPELINE HEADER
          ========================================================================= */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-card border border-border/70 rounded-xl p-3 sm:px-4 sm:py-3 shadow-xs">
        {/* Left: Identifier & Document Badges */}
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <Receipt className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <h1 className="text-base sm:text-lg font-bold tracking-tight text-foreground truncate">
                {invoice.invoice_number || `INV-${invoice.id}`}
              </h1>

              {/* Status Badges */}
              {invoice.status === "cancelled" ? (
                <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
                  <XCircle className="w-3 h-3" /> Cancelled
                </span>
              ) : invoice.payment_status === "paid" ? (
                <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                  <CheckCircle2 className="w-3 h-3" /> Fully Paid
                </span>
              ) : invoice.payment_status === "partially_paid" ? (
                <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                  <Clock className="w-3 h-3" /> Partially Paid
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
                  Unpaid
                </span>
              )}

              {isOverdue && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded bg-rose-600 text-white">
                  Overdue
                </span>
              )}
            </div>

            <p className="text-[11px] sm:text-xs text-muted-foreground mt-0.5 truncate">
              Invoice Date: {invoice.sale_date ? format(new Date(invoice.sale_date), "MMM dd, yyyy") : "-"} · {invoice.branch?.name || "Main Branch"}
              {invoice.due_date && (
                <span className="ml-2 text-xs bg-muted/60 px-1.5 py-0.5 rounded text-muted-foreground">
                  Due: {format(new Date(invoice.due_date), "dd MMM yyyy")}
                </span>
              )}
            </p>
          </div>
        </div>

        {/* Right: SAP/Odoo Stage Pipeline + Action Buttons */}
        <div className="flex flex-wrap items-center justify-between lg:justify-end gap-2 w-full lg:w-auto pt-2 lg:pt-0 border-t lg:border-t-0 border-border/60">
          {/* Pipeline stages */}
          <div className="flex items-center border border-border/80 rounded-lg overflow-hidden bg-muted/30 text-[10px] sm:text-[11px] font-medium shrink-0">
            {invoice.sales_order?.id && (
              <>
                <button
                  type="button"
                  onClick={() => router.push(`/sales/orders/${invoice.sales_order.id}`)}
                  className="px-2.5 sm:px-3 py-1 flex items-center gap-1 text-muted-foreground hover:text-foreground transition-colors"
                >
                  <ClipboardList className="w-3 h-3 text-blue-500" />
                  <span>{invoice.sales_order.order_number}</span>
                </button>
                <div className="w-[1px] h-4 bg-border/80" />
              </>
            )}

            {invoice.delivery_note?.id && (
              <>
                <button
                  type="button"
                  onClick={() => router.push(`/sales/deliveries/${invoice.delivery_note.id}`)}
                  className="px-2.5 sm:px-3 py-1 flex items-center gap-1 text-muted-foreground hover:text-foreground transition-colors"
                >
                  <Truck className="w-3 h-3 text-emerald-500" />
                  <span>{invoice.delivery_note.delivery_number}</span>
                </button>
                <div className="w-[1px] h-4 bg-border/80" />
              </>
            )}

            <div className="px-2.5 sm:px-3 py-1 flex items-center gap-1 bg-emerald-600 text-white font-semibold shadow-xs">
              <Receipt className="w-3 h-3" />
              <span>Tax Invoice</span>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-1.5 shrink-0">
            <Button
              size="sm"
              variant="outline"
              onClick={handlePrint}
              className="h-8 text-xs font-medium border-border/70 hover:bg-muted/40 gap-1.5 shadow-2xs"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / PDF</span>
            </Button>

            {invoice.status !== "cancelled" && outstanding > 0 && (
              <Button
                size="sm"
                onClick={openPaymentModal}
                className="h-8 text-xs font-medium bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 shadow-xs"
              >
                <Wallet className="w-3.5 h-3.5" />
                <span>Record Payment</span>
              </Button>
            )}

            {invoice.status !== "cancelled" && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setCancelOpen(true)}
                disabled={busy}
                className="h-8 text-xs font-medium border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 gap-1.5"
              >
                <Ban className="w-3.5 h-3.5" />
                <span>Cancel</span>
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* =========================================================================
          SHOPIFY 2-COLUMN RESPONSIVE LAYOUT
          Desktop: 8-cols main workspace + 4-cols financial sidebar
          ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* =====================================================================
            LEFT COLUMN (8 of 12 cols): Invoice Lines & Multi-tab details
            ===================================================================== */}
        <div className="lg:col-span-8 space-y-4 min-w-0">
          {/* Main Card: Invoice Items Table */}
          <div className="bg-card border border-border/70 rounded-xl shadow-xs overflow-hidden">
            <div className="px-3 sm:px-5 py-3 border-b border-border/70 flex flex-wrap items-center justify-between gap-2 bg-muted/20">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-xs tracking-tight text-foreground">
                  Invoiced Line Items
                </span>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-muted text-muted-foreground">
                  {items.length} {items.length === 1 ? "line" : "lines"} · {totalItemsCount} units
                </span>
              </div>
              <span className="text-[11px] text-muted-foreground">
                Currency: LKR (Rs.)
              </span>
            </div>

            <div className="overflow-x-auto thin-scrollbar">
              <table className="w-full text-xs min-w-[600px]">
                <thead className="bg-muted/30 text-muted-foreground text-xs font-medium border-b border-border/60">
                  <tr>
                    <th className="py-2.5 px-3 sm:px-4 text-center w-10">#</th>
                    <th className="py-2.5 px-3 sm:px-4 text-left">Product / Service</th>
                    <th className="py-2.5 px-3 text-center w-16">Qty</th>
                    <th className="py-2.5 px-3 text-right">Unit Price</th>
                    <th className="py-2.5 px-3 text-right">Discount</th>
                    <th className="py-2.5 px-3 text-right">Tax (VAT)</th>
                    <th className="py-2.5 px-3 sm:px-4 text-right">Line Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {items.map((item, index) => (
                    <tr key={item.id || index} className="hover:bg-muted/15 transition-colors">
                      <td className="py-3 px-3 sm:px-4 text-center text-muted-foreground/70 text-xs">
                        {index + 1}
                      </td>
                      <td className="py-3 px-3 sm:px-4">
                        <div className="font-semibold text-foreground text-xs">
                          {item.product?.name || item.item_name || "Item"}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-[10px] text-muted-foreground mt-0.5">
                          {item.product?.code && (
                            <span className="bg-muted/50 px-1.5 py-0.5 rounded">
                              Code: {item.product.code}
                            </span>
                          )}
                          {item.variant?.name && (
                            <span>Variant: {item.variant.name}</span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-center font-semibold text-foreground tabular-nums">
                        {Number(item.quantity)}
                      </td>
                      <td className="py-3 px-3 text-right text-muted-foreground tabular-nums">
                        {formatCurrency(Number(item.unit_price || 0))}
                      </td>
                      <td className="py-3 px-3 text-right text-muted-foreground tabular-nums">
                        {Number(item.discount_amount || 0) > 0 ? (
                          <span className="text-rose-500">-{formatCurrency(Number(item.discount_amount))}</span>
                        ) : (
                          "-"
                        )}
                      </td>
                      <td className="py-3 px-3 text-right text-muted-foreground tabular-nums">
                        {Number(item.tax_amount || 0) > 0 ? (
                          <span>{formatCurrency(Number(item.tax_amount))}</span>
                        ) : (
                          "-"
                        )}
                      </td>
                      <td className="py-3 px-3 sm:px-4 text-right font-semibold text-foreground tabular-nums">
                        {formatCurrency(Number(item.total_amount || 0))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Financial Math Footnotes */}
            <div className="px-4 py-3 border-t border-border/60 bg-muted/10 flex justify-end">
              <div className="w-full sm:w-72 space-y-1.5 text-xs">
                <div className="flex justify-between text-muted-foreground">
                  <span>Gross Subtotal:</span>
                  <span className="text-foreground tabular-nums font-medium">{formatCurrency(Number(invoice.total_amount || 0))}</span>
                </div>
                {Number(invoice.discount_amount || 0) > 0 && (
                  <div className="flex justify-between text-rose-500">
                    <span>Discount:</span>
                    <span className="tabular-nums font-medium">-{formatCurrency(Number(invoice.discount_amount || 0))}</span>
                  </div>
                )}
                <div className="flex justify-between text-muted-foreground">
                  <span>VAT / Tax Total:</span>
                  <span className="text-foreground tabular-nums font-medium">{formatCurrency(Number(invoice.tax_amount || 0))}</span>
                </div>
                {Number(invoice.shipping_amount || 0) > 0 && (
                  <div className="flex justify-between text-muted-foreground">
                    <span>Shipping / Freight:</span>
                    <span className="text-foreground tabular-nums font-medium">
                      {formatCurrency(Number(invoice.shipping_amount))}
                    </span>
                  </div>
                )}
                {Number(invoice.adjustment || 0) !== 0 && (
                  <div className="flex justify-between text-muted-foreground">
                    <span>Round-Off / Adjustment:</span>
                    <span className="text-foreground tabular-nums font-medium">
                      {Number(invoice.adjustment) > 0 ? "+" : ""}{formatCurrency(Number(invoice.adjustment))}
                    </span>
                  </div>
                )}
                <div className="flex justify-between border-t border-border/80 pt-2 font-bold text-sm text-foreground">
                  <span>Net Payable:</span>
                  <span className="text-primary text-base font-extrabold tabular-nums">
                    {formatCurrency(Number(invoice.payable_amount || 0))}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Secondary Card: Associated Payments, Terms & Delivery Tabs */}
          <div className="bg-card border border-border/70 rounded-xl shadow-xs overflow-hidden">
            <div className="flex items-center border-b border-border/70 px-3 sm:px-4 overflow-x-auto thin-scrollbar">
              <button
                onClick={() => setActiveTab("items")}
                className={`px-3 sm:px-4 py-2.5 text-xs font-semibold border-b-2 whitespace-nowrap transition-colors ${
                  activeTab === "items"
                    ? "border-primary text-primary"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                Payment Ledger ({payments.length})
              </button>
              <button
                onClick={() => setActiveTab("delivery")}
                className={`px-3 sm:px-4 py-2.5 text-xs font-semibold border-b-2 whitespace-nowrap transition-colors ${
                  activeTab === "delivery"
                    ? "border-primary text-primary"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                Logistics & Delivery
              </button>
              <button
                onClick={() => setActiveTab("terms")}
                className={`px-3 sm:px-4 py-2.5 text-xs font-semibold border-b-2 whitespace-nowrap transition-colors ${
                  activeTab === "terms"
                    ? "border-primary text-primary"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                Terms & Public Notes
              </button>
            </div>

            <div className="p-3 sm:p-4 text-xs">
              {/* Tab 1: Payments */}
              {activeTab === "items" && (
                <div className="space-y-3">
                  {payments.length === 0 ? (
                    <div className="p-6 text-center text-muted-foreground border border-dashed border-border/70 rounded-xl">
                      <Wallet className="w-8 h-8 mx-auto mb-2 opacity-30" />
                      <p className="font-medium text-xs">No payment records logged yet</p>
                      <p className="text-[11px] text-muted-foreground/80 mt-0.5">
                        Click "Record Payment" to settle outstanding receivable.
                      </p>
                    </div>
                  ) : (
                    <div className="rounded-lg border border-border/70 overflow-hidden">
                      <table className="w-full text-xs">
                        <thead className="bg-muted/30 text-muted-foreground text-xs font-medium border-b border-border/60">
                          <tr>
                            <th className="py-2 px-3 text-left">Date</th>
                            <th className="py-2 px-3 text-left">Payment Method</th>
                            <th className="py-2 px-3 text-left">Reference / Notes</th>
                            <th className="py-2 px-3 text-right">Amount Received</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border/60">
                          {payments.map((p, idx) => (
                            <tr key={p.id || idx} className="hover:bg-muted/15 transition-colors">
                              <td className="py-2.5 px-3 text-muted-foreground">
                                {p.payment_date || p.createdAt
                                  ? format(new Date(p.payment_date || p.createdAt), "MMM dd, yyyy HH:mm")
                                  : "-"}
                              </td>
                              <td className="py-2.5 px-3 font-medium text-xs text-foreground capitalize">
                                {String(p.payment_method || "cash").replace("_", " ")}
                              </td>
                              <td className="py-2.5 px-3 text-muted-foreground">
                                {p.transaction_reference || p.notes || "Standard settlement"}
                              </td>
                              <td className="py-2.5 px-3 text-right font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                                {formatCurrency(Number(p.amount || 0))}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* Tab 2: Logistics & Delivery */}
              {activeTab === "delivery" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                  <div className="p-3 rounded-lg bg-muted/20 border border-border/60 space-y-1">
                    <span className="text-xs font-semibold text-muted-foreground flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-primary" /> Billing Address
                    </span>
                    <p className="font-semibold text-foreground mt-1">
                      {invoice.customer?.address || "Registered customer billing address"}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Contact: {invoice.customer?.phone || invoice.customer?.email || "Direct client"}
                    </p>
                  </div>

                  <div className="p-3 rounded-lg bg-muted/20 border border-border/60 space-y-1">
                    <span className="text-xs font-semibold text-muted-foreground flex items-center gap-1">
                      <Truck className="w-3.5 h-3.5 text-emerald-600" /> Origin Delivery Slip
                    </span>
                    {invoice.delivery_note ? (
                      <div>
                        <p className="font-semibold text-foreground mt-1">
                          {invoice.delivery_note.delivery_number}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          Carrier: {invoice.delivery_note.shipping_carrier || invoice.delivery_note.carrier || "Standard Dispatch"} · Track: {invoice.delivery_note.tracking_number || "N/A"}
                        </p>
                      </div>
                    ) : invoice.sales_order ? (
                      <div>
                        <p className="font-semibold text-foreground mt-1">
                          Direct from Order {invoice.sales_order.order_number}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          Delivery status: {invoice.sales_order.delivery_status || "Pending"}
                        </p>
                      </div>
                    ) : (
                      <p className="text-[11px] text-muted-foreground mt-1">
                        Direct POS counter sale / walk-in issuance.
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* Tab 3: Terms & Notes */}
              {activeTab === "terms" && (
                <div className="space-y-3">
                  <div className="p-3 rounded-lg bg-muted/20 border border-border/60 space-y-1">
                    <span className="text-xs font-semibold text-muted-foreground">
                      Credit Terms & Invoicing Conditions
                    </span>
                    <p className="font-semibold text-foreground">
                      {invoice.payment_terms || "Due on receipt"}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Maturity Due Date: {invoice.due_date ? format(new Date(invoice.due_date), "dd MMMM yyyy") : "Upon presentation"}
                    </p>
                  </div>

                  {invoice.notes && (
                    <div className="p-3 rounded-lg bg-muted/20 border border-border/60 space-y-1">
                      <span className="text-xs font-semibold text-muted-foreground">
                        Public Notes / Delivery Instructions
                      </span>
                      <p className="text-muted-foreground mt-1 whitespace-pre-wrap leading-relaxed">
                        {invoice.notes}
                      </p>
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
                <User className="w-3.5 h-3.5 text-primary" /> Customer Profile
              </span>
              {invoice.customer?.id && (
                <span className="text-[11px] text-muted-foreground">
                  ID: #{invoice.customer.id}
                </span>
              )}
            </div>

            <div>
              <h2 className="font-bold text-sm text-foreground">
                {invoice.customer?.name || "Walk-in Customer"}
              </h2>
              {invoice.customer?.company_name && (
                <p className="text-xs text-muted-foreground">{invoice.customer.company_name}</p>
              )}
            </div>

            <div className="space-y-2 text-xs pt-1 border-t border-border/60">
              {invoice.customer?.phone && (
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Phone className="w-3.5 h-3.5 text-primary shrink-0" />
                  <span>{invoice.customer.phone}</span>
                </div>
              )}
              {invoice.customer?.email && (
                <div className="flex items-center gap-2 text-muted-foreground truncate">
                  <Mail className="w-3.5 h-3.5 text-primary shrink-0" />
                  <span className="truncate">{invoice.customer.email}</span>
                </div>
              )}
              {invoice.customer?.address && (
                <div className="flex items-start gap-2 text-muted-foreground">
                  <MapPin className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" />
                  <span className="leading-tight">{invoice.customer.address}</span>
                </div>
              )}
              {invoice.customer?.tax_number && (
                <div className="flex items-center gap-2 text-muted-foreground">
                  <ShieldCheck className="w-3.5 h-3.5 text-primary shrink-0" />
                  <span>VAT/TIN: {invoice.customer.tax_number}</span>
                </div>
              )}
            </div>
          </div>

          {/* Card 2: Receivables & Payment Settlement Summary */}
          <div className="bg-card border border-border/70 rounded-xl p-3.5 sm:p-4 shadow-xs space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-border/70">
              <span className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                <DollarSign className="w-3.5 h-3.5 text-primary" /> Payment Position
              </span>
              <span className="text-xs text-muted-foreground capitalize">
                {invoice.payment_status?.replace("_", " ")}
              </span>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between items-center text-muted-foreground">
                <span>Invoiced Total:</span>
                <span className="font-semibold text-foreground tabular-nums">
                  {formatCurrency(Number(invoice.payable_amount || 0))}
                </span>
              </div>
              <div className="flex justify-between items-center text-emerald-600 dark:text-emerald-400">
                <span>Total Paid:</span>
                <span className="font-semibold tabular-nums">
                  {formatCurrency(Number(invoice.paid_amount || 0))}
                </span>
              </div>
              <div className="flex justify-between items-center border-t border-border/60 pt-2 text-foreground font-bold">
                <span>Balance Due:</span>
                <span className={`text-base tabular-nums ${outstanding > 0 ? "text-rose-600 dark:text-rose-400 font-extrabold" : "text-emerald-600"}`}>
                  {formatCurrency(outstanding)}
                </span>
              </div>
            </div>

            {outstanding > 0 && invoice.status !== "cancelled" && (
              <Button
                onClick={openPaymentModal}
                className="w-full text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 h-9 mt-2"
              >
                <Wallet className="w-4 h-4" />
                <span>Receive Payment</span>
              </Button>
            )}
          </div>

          {/* Card 3: Audit Trail & Cashier */}
          <div className="bg-card border border-border/70 rounded-xl p-3.5 sm:p-4 shadow-xs space-y-2.5 text-xs text-muted-foreground">
            <span className="text-xs font-semibold text-muted-foreground block pb-2 border-b border-border/70">
              Audit & Issuance
            </span>
            <div className="space-y-1.5">
              <p>Cashier / Agent: <strong className="text-foreground">{invoice.cashier?.name || "System POS"}</strong></p>
              <p>Branch: <strong className="text-foreground">{invoice.branch?.name || "Main Branch"}</strong></p>
              <p>Issued at: <strong className="text-foreground">{invoice.createdAt ? format(new Date(invoice.createdAt), "dd MMM yyyy HH:mm") : "-"}</strong></p>
              {invoice.source && (
                <p>Origin: <span className="bg-muted/60 px-1.5 py-0.5 rounded text-foreground capitalize">{invoice.source.replace("_", " ")}</span></p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* =========================================================================
          PAYMENT RECORDING MODAL DIALOG
          ========================================================================= */}
      <Dialog open={paymentOpen} onOpenChange={setPaymentOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold flex items-center gap-2">
              <Wallet className="w-5 h-5 text-emerald-600" />
              <span>Record Payment · {invoice.invoice_number}</span>
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={submitPayment} className="space-y-4 py-2 text-xs">
            <div className="p-3 rounded-lg bg-muted/20 border border-border/60 flex items-center justify-between">
              <span className="text-muted-foreground font-medium">Remaining Balance:</span>
              <span className="font-bold text-rose-600 dark:text-rose-400 text-sm tabular-nums">
                {formatCurrency(outstanding)}
              </span>
            </div>

            <div className="space-y-1.5">
              <label className="font-medium text-foreground">
                Payment Amount (LKR) *
              </label>
              <Input
                type="number"
                step="any"
                min="0.01"
                required
                value={paymentForm.amount}
                onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value })}
                className="h-9 text-sm font-semibold tabular-nums"
                placeholder="0.00"
              />
            </div>

            <div className="space-y-1.5">
              <label className="font-medium text-foreground">
                Payment Method *
              </label>
              <Select
                value={paymentForm.payment_method}
                onValueChange={(val) => setPaymentForm({ ...paymentForm, payment_method: val })}
              >
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="cash" className="text-xs">Cash</SelectItem>
                  <SelectItem value="bank_transfer" className="text-xs">Bank Transfer</SelectItem>
                  <SelectItem value="cheque" className="text-xs">Cheque</SelectItem>
                  <SelectItem value="card" className="text-xs">Credit / Debit Card</SelectItem>
                  <SelectItem value="online" className="text-xs">Online / Payment Gateway</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <label className="font-medium text-foreground">
                Reference / Cheque # / Slip ID
              </label>
              <Input
                type="text"
                value={paymentForm.transaction_reference}
                onChange={(e) => setPaymentForm({ ...paymentForm, transaction_reference: e.target.value })}
                className="h-9 text-xs"
                placeholder="e.g. TR-98234 or CHQ-00124"
              />
            </div>

            <div className="space-y-1.5">
              <label className="font-medium text-foreground">
                Notes
              </label>
              <Input
                type="text"
                value={paymentForm.notes}
                onChange={(e) => setPaymentForm({ ...paymentForm, notes: e.target.value })}
                className="h-9 text-xs"
                placeholder="Optional payment remarks"
              />
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setPaymentOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={savingPayment}
                className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5"
              >
                {savingPayment ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                <span>Confirm Payment</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* =========================================================================
          CANCEL INVOICE CONFIRMATION DIALOG
          ========================================================================= */}
      <AlertDialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base font-bold text-rose-600 flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-rose-600" />
              <span>Cancel Invoice {invoice.invoice_number}?</span>
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs leading-relaxed">
              Cancelling this invoice will reverse customer receivables and accounting revenue entries. Billed item quantities will be unlocked. This action is permanent and audited.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="text-xs">Keep Invoice</AlertDialogCancel>
            <AlertDialogAction
              onClick={executeCancelInvoice}
              className="bg-rose-600 hover:bg-rose-700 text-white text-xs"
            >
              Yes, Cancel Invoice
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
