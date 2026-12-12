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
  Truck,
  Package,
  Layers,
  Sparkles,
  ExternalLink,
  ShieldCheck,
  Receipt,
  FileCheck,
  XCircle,
  Plus
} from "lucide-react";
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { useCurrency } from "@/hooks/useCurrency";
import { openAuthenticatedPdf } from "@/lib/openAuthenticatedPdf";

export default function SalesOrderDetailPage({ id }) {
  const router = useRouter();
  const params = useParams();
  const targetId = id || params?.id;
  const { data: session, status } = useSession();
  const token = session?.accessToken || session?.user?.token;
  const { formatCurrency } = useCurrency();

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [activeTab, setActiveTab] = useState("lines");

  // Create Delivery Note Modal State
  const [dnModalOpen, setDnModalOpen] = useState(false);
  const [dnQuantities, setDnQuantities] = useState({});
  const [dnCarrier, setDnCarrier] = useState("");
  const [dnVehicle, setDnVehicle] = useState("");
  const [dnTracking, setDnTracking] = useState("");
  const [dnDriver, setDnDriver] = useState("");
  const [dnDriverPhone, setDnDriverPhone] = useState("");
  const [dnAddress, setDnAddress] = useState("");
  const [dnSubmitting, setDnSubmitting] = useState(false);

  const printRef = useRef(null);
  const handlePrint = () =>
    openAuthenticatedPdf({
      url: `${process.env.NEXT_PUBLIC_API_BASE_URL}/sales-orders/${order.id}/pdf`,
      token,
      filename: `Sales-Order-${order.order_number}.pdf`,
    });

  const fetchOrder = useCallback(async () => {
    if (status === "loading") return;
    if (!token || !targetId) {
      if (status === "unauthenticated") {
        setLoading(false);
      }
      return;
    }

    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/sales-orders/${targetId}`,
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Failed to load sales order");
      setOrder(json.data);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [token, targetId, status]);

  useEffect(() => {
    fetchOrder();
  }, [fetchOrder]);

  const [invoiceConfirmOpen, setInvoiceConfirmOpen] = useState(false);
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);

  const executeCreateInvoice = async () => {
    if (!order) return;
    setInvoiceConfirmOpen(false);
    setBusy(true);
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/sales-orders/${order.id}/invoice`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
          }
        }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Invoicing failed");
      toast.success(`Sales Invoice ${json.data?.invoice_number || ""} created successfully`);
      fetchOrder();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const executeCancelOrder = async () => {
    if (!order) return;
    setCancelConfirmOpen(false);
    setBusy(true);
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/sales-orders/${order.id}/cancel`,
        {
          method: "PATCH",
          headers: { Authorization: `Bearer ${token}` }
        }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Cancellation failed");
      toast.success("Sales order cancelled");
      fetchOrder();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const openCreateDNModal = () => {
    if (!order) return;
    const initialQty = {};
    (order.items || []).forEach((it) => {
      const remaining = Math.max(0, Number(it.quantity) - Number(it.delivered_quantity || 0));
      initialQty[it.id] = remaining;
    });
    setDnQuantities(initialQty);
    setDnCarrier("");
    setDnVehicle("");
    setDnTracking("");
    setDnDriver("");
    setDnDriverPhone("");
    setDnAddress(order.customer?.address || "");
    setDnModalOpen(true);
  };

  const submitCreateDN = async () => {
    if (!order) return;
    const itemsToShip = Object.entries(dnQuantities)
      .map(([order_item_id, qty]) => ({
        sales_order_item_id: order_item_id,
        quantity: parseFloat(qty) || 0
      }))
      .filter((it) => it.quantity > 0);

    if (itemsToShip.length === 0) {
      toast.error("Please enter a valid shipping quantity greater than 0");
      return;
    }

    setDnSubmitting(true);
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/delivery-notes`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            sales_order_id: order.id,
            shipping_carrier: dnCarrier,
            vehicle_number: dnVehicle,
            tracking_number: dnTracking,
            driver_name: dnDriver,
            driver_phone: dnDriverPhone,
            shipping_address: dnAddress,
            items: itemsToShip
          })
        }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Failed to create Delivery Note");

      toast.success(`Delivery Note ${json.data?.delivery_number || ""} created`);
      setDnModalOpen(false);
      fetchOrder();
      router.push("/sales/deliveries");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDnSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-muted-foreground space-y-3">
        <RefreshCw className="w-7 h-7 animate-spin text-primary" />
        <p className="text-xs font-medium">Loading sales order...</p>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="p-8 text-center space-y-4">
        <p className="text-muted-foreground text-sm">Sales order not found.</p>
        <Button onClick={() => router.push("/sales/orders")} variant="outline" size="sm">
          Return to Sales Orders
        </Button>
      </div>
    );
  }

  const totalLines = (order.items || []).length;
  const totalOrdered = (order.items || []).reduce((sum, item) => sum + Number(item.quantity || 0), 0);
  const totalDelivered = (order.items || []).reduce((sum, item) => sum + Number(item.delivered_quantity || 0), 0);
  const totalInvoiced = (order.items || []).reduce((sum, item) => sum + Number(item.invoiced_quantity || 0), 0);

  return (
    <div className="w-full min-w-0 space-y-4 p-2 sm:p-4 md:p-6 bg-background font-sans overflow-x-hidden">
      {/* =========================================================================
          SHOPIFY / SAAS COMPACT ACTION HEADER WITH ODOO/SAP PIPELINE BREADCRUMB
          ========================================================================= */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-card border border-border/70 rounded-xl p-3 sm:px-4 sm:py-3 shadow-xs">
        {/* Left: Document Identifier & Tags */}
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-blue-500/10 border border-blue-500/20 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <ClipboardList className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <h1 className="text-base sm:text-lg font-bold tracking-tight text-foreground truncate">
                {order.order_number}
              </h1>
              {order.status === "confirmed" && (
                <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Confirmed Order
                </span>
              )}
              {order.status === "cancelled" && (
                <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 shrink-0">
                  Cancelled
                </span>
              )}
              {order.delivery_status === "delivered" ? (
                <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 shrink-0">
                  <Truck className="w-3 h-3" /> Fully Delivered
                </span>
              ) : order.delivery_status === "partial" ? (
                <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 shrink-0">
                  <Clock className="w-3 h-3" /> Partially Shipped
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-500/10 text-slate-600 dark:text-slate-400 border border-slate-500/20 shrink-0">
                  Pending Delivery
                </span>
              )}
              {order.billing_status === "billed" ? (
                <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 shrink-0">
                  <Receipt className="w-3 h-3" /> Billed
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-500/10 text-slate-600 dark:text-slate-400 border border-slate-500/20 shrink-0">
                  Unbilled
                </span>
              )}
            </div>
            <p className="text-[11px] sm:text-xs text-muted-foreground mt-0.5 truncate">
              Order Date: {order.order_date ? format(new Date(order.order_date), "MMM dd, yyyy") : "-"} · {order.branch?.name || "Main Warehouse"}
              {order.quotation_reference && (
                <span className="ml-2 text-xs bg-muted/60 px-1.5 py-0.5 rounded">
                  Quote Ref: {order.quotation_reference}
                </span>
              )}
            </p>
          </div>
        </div>

        {/* Right: SAP/Odoo Stage Pipeline + Compact Action Group */}
        <div className="flex flex-wrap items-center justify-between lg:justify-end gap-2 w-full lg:w-auto pt-2 lg:pt-0 border-t lg:border-t-0 border-border/60">
          {/* SAP / Odoo Chevron Pipeline */}
          <div className="flex items-center border border-border/80 rounded-lg overflow-hidden bg-muted/30 text-[10px] sm:text-[11px] font-medium shrink-0">
            <div className="px-2.5 sm:px-3 py-1 flex items-center gap-1 text-muted-foreground/60">
              <span>Quotation</span>
            </div>
            <div className="w-[1px] h-4 bg-border/80" />
            <div className="px-2.5 sm:px-3 py-1 flex items-center gap-1 bg-blue-600 text-white font-semibold shadow-xs">
              <ChevronRight className="w-3 h-3 -ml-0.5 text-white/70" />
              <span>Sales Order</span>
            </div>
            <div className="w-[1px] h-4 bg-border/80" />
            <div className={`px-2.5 sm:px-3 py-1 flex items-center gap-1 ${order.delivery_status === "delivered" ? "bg-emerald-600 text-white font-semibold" : "text-muted-foreground/60"}`}>
              <ChevronRight className="w-3 h-3 -ml-0.5 text-muted-foreground/40" />
              <span>Delivered</span>
            </div>
            <div className="w-[1px] h-4 bg-border/80" />
            <div className={`px-2.5 sm:px-3 py-1 flex items-center gap-1 ${order.billing_status === "billed" ? "bg-emerald-600 text-white font-semibold" : "text-muted-foreground/60"}`}>
              <ChevronRight className="w-3 h-3 -ml-0.5 text-muted-foreground/40" />
              <span>Invoiced</span>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {order.status === "confirmed" && order.delivery_status !== "delivered" && (
              <Button
                onClick={openCreateDNModal}
                size="sm"
                className="h-8 px-2.5 sm:px-3 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 shadow-xs"
              >
                <Truck className="w-3.5 h-3.5" />
                <span>Create Delivery</span>
              </Button>
            )}

            {order.status === "confirmed" && order.billing_status !== "billed" && (
              <Button
                onClick={() => setInvoiceConfirmOpen(true)}
                disabled={busy}
                size="sm"
                variant="outline"
                className="h-8 px-2.5 sm:px-3 text-xs font-medium border-primary/40 text-primary hover:bg-primary/10 gap-1.5"
              >
                {busy ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <FileText className="w-3.5 h-3.5" />}
                <span>Create Invoice</span>
              </Button>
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

            {order.status === "confirmed" && order.billing_status !== "billed" && order.delivery_status === "pending" && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setCancelConfirmOpen(true)}
                disabled={busy}
                className="h-8 px-2 text-xs text-rose-600 hover:bg-rose-500/10 gap-1"
                title="Cancel Order"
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
          ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* =====================================================================
            LEFT COLUMN (8 of 12 cols): Order Lines & Multi-tab details
            ===================================================================== */}
        <div className="lg:col-span-8 space-y-4 min-w-0">
          {/* Main Card: Order Lines with SAP 3-Way Matching Columns */}
          <div className="bg-card border border-border/70 rounded-xl shadow-xs overflow-hidden">
            <div className="px-3 sm:px-5 py-3 border-b border-border/70 flex flex-wrap items-center justify-between gap-2 bg-muted/20">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-xs tracking-tight text-foreground">
                  Order Lines & 3-Way Fulfillment
                </span>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-muted text-muted-foreground">
                  {totalLines} {totalLines === 1 ? "line" : "lines"} · {totalOrdered} ordered
                </span>
              </div>
              <span className="text-[11px] text-muted-foreground tabular-nums">
                Currency: LKR (Rs.)
              </span>
            </div>

            {/* Line Items Table with Ordered / Delivered / Invoiced tracking */}
            <div className="overflow-x-auto thin-scrollbar">
              <table className="w-full text-xs min-w-[620px]">
                <thead className="bg-muted/30 text-muted-foreground text-[10px] uppercase font-semibold border-b border-border/60">
                  <tr>
                    <th className="py-2.5 px-3 sm:px-4 text-center w-10">#</th>
                    <th className="py-2.5 px-3 sm:px-4 text-left">Product / Description</th>
                    <th className="py-2.5 px-2 text-center w-16">Ordered</th>
                    <th className="py-2.5 px-2 text-center w-16 text-emerald-600 dark:text-emerald-400">Delivered</th>
                    <th className="py-2.5 px-2 text-center w-16 text-blue-600 dark:text-blue-400">Invoiced</th>
                    <th className="py-2.5 px-3 text-right">Unit Price</th>
                    <th className="py-2.5 px-3 sm:px-4 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {(order.items || []).map((item, index) => {
                    const ordered = Number(item.quantity || 0);
                    const delivered = Number(item.delivered_quantity || 0);
                    const invoiced = Number(item.invoiced_quantity || 0);
                    const isFullyDelivered = delivered >= ordered;
                    const isFullyInvoiced = invoiced >= ordered;

                    return (
                      <tr key={item.id || index} className="hover:bg-muted/15 transition-colors">
                        <td className="py-3 px-3 sm:px-4 text-center text-muted-foreground/70 tabular-nums text-[11px]">
                          {index + 1}
                        </td>
                        <td className="py-3 px-3 sm:px-4">
                          <div className="font-semibold text-foreground text-xs">
                            {item.product?.name || item.item_name || "Standard Product"}
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-[10px] text-muted-foreground mt-0.5">
                            {(item.product?.sku || item.item_code) && (
                              <span className="bg-muted/50 px-1.5 py-0.5 rounded">
                                SKU: {item.product?.sku || item.item_code}
                              </span>
                            )}
                            {item.variant?.variant_name && (
                              <span>Variant: {item.variant.variant_name}</span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-2 text-center font-bold text-foreground">
                          {ordered}
                        </td>
                        <td className={`py-3 px-2 text-center font-bold ${isFullyDelivered ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"}`}>
                          {delivered}
                        </td>
                        <td className={`py-3 px-2 text-center font-bold ${isFullyInvoiced ? "text-blue-600 dark:text-blue-400" : "text-slate-500"}`}>
                          {invoiced}
                        </td>
                        <td className="py-3 px-3 text-right text-muted-foreground tabular-nums">
                          {formatCurrency(Number(item.unit_price || 0))}
                        </td>
                        <td className="py-3 px-3 sm:px-4 text-right font-bold text-foreground tabular-nums">
                          {formatCurrency(Number(item.total || 0))}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Financial Summary */}
            <div className="border-t border-border/70 p-3 sm:p-4 bg-muted/10 flex flex-col sm:flex-row justify-between items-start gap-4">
              <div className="text-xs text-muted-foreground space-y-1 w-full sm:max-w-xs">
                <div className="flex items-center gap-1.5 text-foreground font-medium text-xs">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Physical Stock & Invoicing Separation</span>
                </div>
                <p className="text-[11px] leading-relaxed">
                  In accordance with SAP/Odoo standards, creating Delivery Notes deducts warehouse inventory and posts COGS, while Invoicing recognizes revenue and Accounts Receivable.
                </p>
              </div>

              <div className="w-full sm:w-72 space-y-2 text-xs">
                <div className="flex justify-between text-muted-foreground">
                  <span>Subtotal:</span>
                  <span className="text-foreground tabular-nums">
                    {formatCurrency(Number(order.subtotal || 0))}
                  </span>
                </div>
                {Number(order.discount_total || 0) > 0 && (
                  <div className="flex justify-between text-rose-500">
                    <span>Discount Total:</span>
                    <span className="tabular-nums">
                      -{formatCurrency(Number(order.discount_total || 0))}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-muted-foreground">
                  <span>Tax Total:</span>
                  <span className="text-foreground tabular-nums">
                    {formatCurrency(Number(order.tax_total || 0))}
                  </span>
                </div>
                {Number(order.shipping_total || 0) > 0 && (
                  <div className="flex justify-between text-muted-foreground">
                    <span>Shipping:</span>
                    <span className="text-foreground tabular-nums">
                      {formatCurrency(Number(order.shipping_total || 0))}
                    </span>
                  </div>
                )}
                <div className="flex justify-between border-t border-border/80 pt-2 font-bold text-sm text-foreground">
                  <span>Grand Total:</span>
                  <span className="text-primary text-base font-extrabold tabular-nums">
                    {formatCurrency(Number(order.grand_total || 0))}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Secondary Card: Associated Deliveries & Invoices Tabs */}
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
                Delivery Slips ({(order.delivery_notes || []).length})
              </button>
              <button
                onClick={() => setActiveTab("invoices")}
                className={`px-3 sm:px-4 py-2.5 text-xs font-semibold border-b-2 whitespace-nowrap transition-colors ${
                  activeTab === "invoices"
                    ? "border-primary text-primary"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                Invoices ({(order.invoices || []).length})
              </button>
              <button
                onClick={() => setActiveTab("terms")}
                className={`px-3 sm:px-4 py-2.5 text-xs font-semibold border-b-2 whitespace-nowrap transition-colors ${
                  activeTab === "terms"
                    ? "border-primary text-primary"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                Terms & Notes
              </button>
            </div>

            <div className="p-3 sm:p-4 text-xs">
              {activeTab === "lines" && (
                <div>
                  {(order.delivery_notes || []).length === 0 ? (
                    <div className="py-6 text-center text-muted-foreground space-y-2">
                      <p>No delivery notes generated yet for this order.</p>
                      {order.status === "confirmed" && (
                        <Button
                          size="sm"
                          onClick={openCreateDNModal}
                          className="h-8 text-xs bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5"
                        >
                          <Truck className="w-3.5 h-3.5" /> Create First Delivery Note
                        </Button>
                      )}
                    </div>
                  ) : (
                    <div className="divide-y divide-border/60">
                      {order.delivery_notes.map((dn) => (
                        <div key={dn.id} className="py-2.5 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5">
                            <Truck className="w-4 h-4 text-emerald-600" />
                            <div>
                              <strong className="text-foreground tabular-nums">{dn.delivery_number}</strong>
                              <span className="text-[11px] text-muted-foreground ml-2">
                                {dn.delivery_date ? format(new Date(dn.delivery_date), "MMM dd, yyyy") : "-"}
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${dn.status === "dispatched" ? "bg-emerald-500/10 text-emerald-600" : "bg-slate-500/10 text-slate-600"}`}>
                              {dn.status}
                            </span>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => router.push("/sales/deliveries")}
                              className="h-7 text-xs"
                            >
                              View in Deliveries
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {activeTab === "invoices" && (
                <div>
                  {(order.invoices || []).length === 0 ? (
                    <div className="py-6 text-center text-muted-foreground space-y-2">
                      <p>No sales invoices generated yet for this order.</p>
                      {order.status === "confirmed" && (
                        <Button
                          size="sm"
                          onClick={() => setInvoiceConfirmOpen(true)}
                          className="h-8 text-xs bg-primary text-primary-foreground gap-1.5"
                        >
                          <FileText className="w-3.5 h-3.5" /> Generate Invoice
                        </Button>
                      )}
                    </div>
                  ) : (
                    <div className="divide-y divide-border/60">
                      {order.invoices.map((inv) => (
                        <div key={inv.id} className="py-2.5 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5">
                            <FileText className="w-4 h-4 text-primary" />
                            <div>
                              <strong className="text-foreground tabular-nums">{inv.invoice_number}</strong>
                              <span className="text-[11px] text-muted-foreground ml-2">
                                {inv.sale_date ? format(new Date(inv.sale_date), "MMM dd, yyyy") : "-"}
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="tabular-nums font-bold">{formatCurrency(inv.total_amount)}</span>
                            <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${inv.payment_status === "paid" ? "bg-emerald-500/10 text-emerald-600" : "bg-amber-500/10 text-amber-600"}`}>
                              {inv.payment_status || inv.status}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {activeTab === "terms" && (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-3 rounded-lg bg-muted/20 border border-border/60">
                      <span className="text-[10px] uppercase font-bold text-muted-foreground">Commercial Terms</span>
                      <p className="font-semibold text-foreground mt-1">{order.payment_terms || "Due on receipt"}</p>
                    </div>
                    <div className="p-3 rounded-lg bg-muted/20 border border-border/60">
                      <span className="text-[10px] uppercase font-bold text-muted-foreground">Customer PO #</span>
                      <p className="font-semibold text-foreground mt-1">{order.customer_po_number || "N/A"}</p>
                    </div>
                  </div>
                  {order.notes && (
                    <div className="pt-2">
                      <span className="text-[10px] uppercase font-bold text-muted-foreground">Order Notes</span>
                      <p className="text-muted-foreground mt-1 whitespace-pre-wrap">{order.notes}</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* =====================================================================
            RIGHT SIDEBAR (4 of 12 cols): Customer & Logistics
            ===================================================================== */}
        <div className="lg:col-span-4 space-y-4 min-w-0">
          {/* Customer Card */}
          <div className="bg-card border border-border/70 rounded-xl p-3.5 sm:p-4 shadow-xs space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-border/70">
              <span className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-primary" /> Customer
              </span>
              {order.customer?.id && (
                <a
                  href={`/customers?id=${order.customer.id}`}
                  className="text-[11px] text-primary hover:underline flex items-center gap-0.5"
                >
                  View <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>

            <div className="space-y-1.5 text-xs">
              <p className="font-bold text-foreground text-sm truncate">
                {order.customer?.name || "Walk-in Customer"}
              </p>
              {order.customer?.company_name && (
                <p className="text-muted-foreground font-medium text-xs truncate">
                  {order.customer.company_name}
                </p>
              )}
              {order.customer?.email && (
                <p className="text-muted-foreground flex items-center gap-1.5 text-[11px] break-all">
                  <Mail className="w-3 h-3 text-muted-foreground/70 shrink-0" />
                  <span>{order.customer.email}</span>
                </p>
              )}
              {order.customer?.phone && (
                <p className="text-muted-foreground flex items-center gap-1.5 text-[11px]">
                  <Phone className="w-3 h-3 text-muted-foreground/70 shrink-0" />
                  <span>{order.customer.phone}</span>
                </p>
              )}
            </div>
          </div>

          {/* Fulfillment Unit & Branch */}
          <div className="bg-card border border-border/70 rounded-xl p-3.5 sm:p-4 shadow-xs space-y-3">
            <div className="pb-2 border-b border-border/70">
              <span className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-primary" /> Fulfillment & Logistics
              </span>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between items-center gap-2">
                <span className="text-muted-foreground shrink-0">Operating Branch:</span>
                <strong className="text-foreground text-right truncate">{order.branch?.name || "Main Branch"}</strong>
              </div>
              <div className="flex justify-between items-center gap-2">
                <span className="text-muted-foreground shrink-0">Order Placed By:</span>
                <strong className="text-foreground text-right truncate">{order.creator?.name || "Admin"}</strong>
              </div>
              <div className="flex justify-between items-center gap-2">
                <span className="text-muted-foreground shrink-0">Expected Delivery:</span>
                <span className="font-medium text-foreground text-right truncate">
                  {order.expected_delivery_date ? format(new Date(order.expected_delivery_date), "MMM dd, yyyy") : "Not set"}
                </span>
              </div>
            </div>
          </div>

          {/* Quotation Heritage */}
          {order.quotation_reference && (
            <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-3.5 sm:p-4 text-xs space-y-2">
              <span className="text-[10px] uppercase font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                <FileCheck className="w-3.5 h-3.5" /> Converted From Quotation
              </span>
              <p className="text-foreground">
                Origin Quotation: <strong className="tabular-nums text-emerald-600 dark:text-emerald-400">{order.quotation_reference}</strong>
              </p>
              <Button
                size="sm"
                variant="outline"
                onClick={() => router.push("/sales/quotations")}
                className="w-full h-7 text-xs border-emerald-500/40 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10"
              >
                Open Quotations
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* =========================================================================
          CREATE DELIVERY NOTE MODAL (SAP / ODOO LOGISTICS SPEC)
          ========================================================================= */}
      <Dialog open={dnModalOpen} onOpenChange={setDnModalOpen}>
        <DialogContent className="max-w-[94vw] w-[94vw] sm:max-w-none sm:w-[920px] max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex items-center justify-between pb-2 border-b border-border/70">
              <DialogTitle className="text-base font-bold flex items-center gap-2">
                <Truck className="w-5 h-5 text-emerald-600" />
                <span>Create Delivery Order: {order.order_number}</span>
              </DialogTitle>
              <Badge variant="outline" className="text-[11px] tabular-nums border-emerald-500/30 text-emerald-600">
                Logistics Dispatch
              </Badge>
            </div>
          </DialogHeader>

          <div className="space-y-4 py-2 text-xs">
            {/* Industrial standard info banner */}
            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-400">
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="text-[11px] leading-relaxed">
                <strong>Warehouse Stock Separation:</strong> This delivery note generates a formal goods dispatch slip. Upon warehouse dispatch, physical inventory will automatically be decremented and COGS journal entries posted to the general ledger.
              </div>
            </div>

            {/* Step 1: Line Items with Ordered / Delivered / Ship Qty */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-foreground text-xs ">
                  Picking & Fulfillment Lines
                </span>
                <span className="text-[11px] text-muted-foreground">
                  Specify exact units leaving warehouse
                </span>
              </div>
              <div className="rounded-lg border border-border/70 overflow-hidden">
                <table className="w-full text-xs">
                  <thead className="bg-muted/40 font-semibold text-[10px] uppercase text-muted-foreground border-b border-border/70">
                    <tr>
                      <th className="py-2.5 px-3 text-left">Item / SKU</th>
                      <th className="py-2.5 px-2 text-center w-20">Ordered</th>
                      <th className="py-2.5 px-2 text-center w-20 text-emerald-600">Delivered</th>
                      <th className="py-2.5 px-2 text-center w-20 text-amber-600">Remaining</th>
                      <th className="py-2.5 px-3 text-right w-28">Ship Qty</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {(order.items || []).map((it) => {
                      const ordered = Number(it.quantity || 0);
                      const delivered = Number(it.delivered_quantity || 0);
                      const remaining = Math.max(0, ordered - delivered);
                      return (
                        <tr key={it.id} className="hover:bg-muted/15 transition-colors">
                          <td className="py-2.5 px-3">
                            <p className="font-medium text-foreground">
                              {it.product?.name || it.item_name}
                            </p>
                            <div className="flex items-center gap-2 text-[10px] text-muted-foreground mt-0.5">
                              {(it.product?.sku || it.item_code) && (
                                <span className="bg-muted/60 px-1.5 py-0.5 rounded">
                                  SKU: {it.product?.sku || it.item_code}
                                </span>
                              )}
                              {it.variant?.variant_name && <span>{it.variant.variant_name}</span>}
                            </div>
                          </td>
                          <td className="py-2.5 px-2 text-center font-semibold text-foreground">
                            {ordered}
                          </td>
                          <td className="py-2.5 px-2 text-center font-semibold text-emerald-600">
                            {delivered}
                          </td>
                          <td className="py-2.5 px-2 text-center font-semibold text-amber-600">
                            {remaining}
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <Input
                              type="number"
                              min="0"
                              max={remaining}
                              step="any"
                              value={dnQuantities[it.id] ?? 0}
                              disabled={remaining <= 0}
                              onChange={(e) =>
                                setDnQuantities((prev) => ({
                                  ...prev,
                                  [it.id]: parseFloat(e.target.value) || 0
                                }))
                              }
                              className="h-8 w-24 text-xs text-right tabular-nums ml-auto"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Step 2: Industrial Logistics & Waybill Details */}
            <div className="space-y-2 pt-1">
              <span className="font-semibold text-foreground text-xs  block">
                Logistics & Carrier Details
              </span>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-medium text-muted-foreground block mb-1">
                    Shipping Carrier / Fleet
                  </label>
                  <Input
                    placeholder="e.g. In-house Logistics / Prompt X / DHL"
                    value={dnCarrier}
                    onChange={(e) => setDnCarrier(e.target.value)}
                    className="h-8 text-xs"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-medium text-muted-foreground block mb-1">
                    Tracking / Consignment #
                  </label>
                  <Input
                    placeholder="e.g. TRK-8899201"
                    value={dnTracking}
                    onChange={(e) => setDnTracking(e.target.value)}
                    className="h-8 text-xs tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-[11px] font-medium text-muted-foreground block mb-1">
                    Vehicle Number
                  </label>
                  <Input
                    placeholder="e.g. WP-CAB-1234"
                    value={dnVehicle}
                    onChange={(e) => setDnVehicle(e.target.value)}
                    className="h-8 text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-medium text-muted-foreground block mb-1">
                    Driver / Dispatcher Name
                  </label>
                  <Input
                    placeholder="e.g. Kamal Perera"
                    value={dnDriver}
                    onChange={(e) => setDnDriver(e.target.value)}
                    className="h-8 text-xs"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-medium text-muted-foreground block mb-1">
                    Driver Phone
                  </label>
                  <Input
                    placeholder="e.g. 0771234567"
                    value={dnDriverPhone}
                    onChange={(e) => setDnDriverPhone(e.target.value)}
                    className="h-8 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-medium text-muted-foreground block mb-1">
                  Delivery Destination Address
                </label>
                <Input
                  placeholder="Recipient site / warehouse address"
                  value={dnAddress}
                  onChange={(e) => setDnAddress(e.target.value)}
                  className="h-8 text-xs"
                />
              </div>
            </div>
          </div>

          <DialogFooter className="gap-2 pt-2 border-t border-border/70">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setDnModalOpen(false)}
              className="h-8 text-xs"
            >
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={submitCreateDN}
              disabled={dnSubmitting}
              className="h-8 text-xs bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 shadow-xs"
            >
              {dnSubmitting ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Truck className="w-3.5 h-3.5" />}
              Generate Delivery Note
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* =========================================================================
          HIDDEN PRINTABLE A4 TEMPLATE FOR PDF EXPORT
          ========================================================================= */}
      <div className="hidden">
        <div ref={printRef} className="p-8 text-black bg-white space-y-6">
          <div className="flex justify-between border-b pb-4">
            <div>
              <h1 className="text-2xl font-bold">SALES ORDER CONFIRMATION</h1>
              <p className="text-sm text-gray-500">{order.order_number}</p>
            </div>
            <div className="text-right text-xs">
              <p>Order Date: {order.order_date ? format(new Date(order.order_date), "dd MMM yyyy") : "-"}</p>
              <p>Branch: {order.branch?.name || "Main Warehouse"}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 text-xs">
            <div>
              <strong>Sold To:</strong>
              <p className="font-semibold">{order.customer?.name || "Walk-in Customer"}</p>
              {order.customer?.company_name && <p>{order.customer.company_name}</p>}
              {order.customer?.phone && <p>{order.customer.phone}</p>}
            </div>
            <div className="text-right">
              <strong>Order Status:</strong>
              <p>Status: {order.status}</p>
              <p>Delivery: {order.delivery_status}</p>
              <p>Billing: {order.billing_status}</p>
            </div>
          </div>

          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b bg-gray-50">
                <th className="py-2 text-left">#</th>
                <th className="py-2 text-left">Product / Description</th>
                <th className="py-2 text-center">Ordered</th>
                <th className="py-2 text-right">Unit Price</th>
                <th className="py-2 text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {(order.items || []).map((it, idx) => (
                <tr key={idx} className="border-b">
                  <td className="py-2">{idx + 1}</td>
                  <td className="py-2 font-medium">{it.product?.name || it.item_name}</td>
                  <td className="py-2 text-center">{Number(it.quantity)}</td>
                  <td className="py-2 text-right">{formatCurrency(Number(it.unit_price || 0))}</td>
                  <td className="py-2 text-right font-bold">{formatCurrency(Number(it.total || 0))}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="flex justify-end text-xs">
            <div className="w-64 space-y-1">
              <div className="flex justify-between">
                <span>Subtotal:</span>
                <span>{formatCurrency(Number(order.subtotal || 0))}</span>
              </div>
              <div className="flex justify-between font-bold border-t pt-1">
                <span>Grand Total:</span>
                <span>{formatCurrency(Number(order.grand_total || 0))}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Confirmation Modal: Create Invoice */}
      <AlertDialog open={invoiceConfirmOpen} onOpenChange={setInvoiceConfirmOpen}>
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader>
            <div className="flex items-center gap-2 text-primary">
              <FileText className="w-5 h-5" />
              <AlertDialogTitle className="text-base font-bold">Generate Sales Invoice?</AlertDialogTitle>
            </div>
            <AlertDialogDescription className="text-xs space-y-2 text-muted-foreground pt-1">
              <p>
                You are about to generate an official commercial invoice for Sales Order <strong>{order.order_number}</strong>.
              </p>
              <div className="p-2.5 rounded-lg bg-primary/10 text-primary border border-primary/20 text-[11px] leading-relaxed">
                <strong>Total Payable: {formatCurrency(Number(order.grand_total || 0))}</strong>
                <br />
                This will transition the order billing status to <strong>Billed</strong> and record commercial revenue in Accounts Receivable.
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel className="h-8 text-xs">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={executeCreateInvoice}
              className="h-8 text-xs bg-primary text-primary-foreground font-semibold"
            >
              Generate Invoice
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Confirmation Modal: Cancel Sales Order */}
      <AlertDialog open={cancelConfirmOpen} onOpenChange={setCancelConfirmOpen}>
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader>
            <div className="flex items-center gap-2 text-rose-600">
              <AlertTriangle className="w-5 h-5" />
              <AlertDialogTitle className="text-base font-bold">Cancel Sales Order?</AlertDialogTitle>
            </div>
            <AlertDialogDescription className="text-xs text-muted-foreground pt-1">
              Are you sure you want to cancel order <strong>{order.order_number}</strong>? This will release reserved warehouse allocations and cancel outstanding fulfillments.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel className="h-8 text-xs">Back</AlertDialogCancel>
            <AlertDialogAction
              onClick={executeCancelOrder}
              className="h-8 text-xs bg-rose-600 hover:bg-rose-700 text-white font-semibold"
            >
              Yes, Cancel Order
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
