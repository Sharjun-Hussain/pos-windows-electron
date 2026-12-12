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

export default function DeliveryNoteDetailPage({ id }) {
  const router = useRouter();
  const params = useParams();
  const targetId = id || params?.id;
  const { data: session, status } = useSession();
  const token = session?.accessToken || session?.user?.token;
  const { formatCurrency } = useCurrency();

  const [delivery, setDelivery] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [activeTab, setActiveTab] = useState("items");
  const [dispatchConfirmOpen, setDispatchConfirmOpen] = useState(false);
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);

  const printRef = useRef(null);
  const handlePrint = () =>
    openAuthenticatedPdf({
      url: `${process.env.NEXT_PUBLIC_API_BASE_URL}/delivery-notes/${delivery.id}/pdf`,
      token,
      filename: `Delivery-Note-${delivery.delivery_number}.pdf`,
    });

  const fetchDelivery = useCallback(async () => {
    if (status === "loading") return;
    if (!token || !targetId) {
      if (status === "unauthenticated") {
        setLoading(false);
      }
      return;
    }

    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/delivery-notes/${targetId}`,
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Failed to load delivery note");
      setDelivery(json.data);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [token, targetId, status]);

  useEffect(() => {
    fetchDelivery();
  }, [fetchDelivery]);

  const executeDispatch = async () => {
    if (!delivery) return;
    setDispatchConfirmOpen(false);
    setBusy(true);
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/delivery-notes/${delivery.id}/dispatch`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` }
        }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Dispatch failed");
      toast.success("Delivery dispatched! Physical warehouse stock decremented and COGS posted.");
      fetchDelivery();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const executeCancelDelivery = async () => {
    if (!delivery) return;
    setCancelConfirmOpen(false);
    setBusy(true);
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/delivery-notes/${delivery.id}/cancel`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` }
        }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Cancel failed");
      toast.success("Delivery Note cancelled");
      fetchDelivery();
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
        <p className="text-xs font-medium">Loading delivery order...</p>
      </div>
    );
  }

  if (!delivery) {
    return (
      <div className="p-8 text-center space-y-4">
        <p className="text-muted-foreground text-sm">Delivery Note not found.</p>
        <Button onClick={() => router.push("/sales/deliveries")} variant="outline" size="sm">
          Return to Deliveries
        </Button>
      </div>
    );
  }

  const totalLines = (delivery.items || []).length;
  const totalShippedQty = (delivery.items || []).reduce((sum, item) => sum + Number(item.quantity || 0), 0);

  return (
    <div className="w-full min-w-0 space-y-4 p-2 sm:p-4 md:p-6 bg-background font-sans overflow-x-hidden">
      {/* =========================================================================
          SHOPIFY / SAAS COMPACT ACTION HEADER WITH ODOO/SAP PIPELINE BREADCRUMB
          ========================================================================= */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-card border border-border/70 rounded-xl p-3 sm:px-4 sm:py-3 shadow-xs">
        {/* Left: Document Identifier & Tags */}
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <Truck className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <h1 className="text-base sm:text-lg font-bold tracking-tight text-foreground truncate">
                {delivery.delivery_number}
              </h1>
              {delivery.status === "dispatched" || delivery.stock_deducted ? (
                <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 shrink-0">
                  <CheckCircle2 className="w-3 h-3" />
                  Dispatched (Stock Decremented)
                </span>
              ) : delivery.status === "cancelled" ? (
                <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 shrink-0">
                  Cancelled
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                  Draft (Pending Dispatch)
                </span>
              )}
            </div>
            <p className="text-[11px] sm:text-xs text-muted-foreground mt-0.5 truncate">
              Delivery Date: {delivery.delivery_date ? format(new Date(delivery.delivery_date), "MMM dd, yyyy") : "-"} · {delivery.branch?.name || "Main Warehouse"}
              {delivery.sales_order?.order_number && (
                <span className="ml-2 text-xs bg-muted/60 px-1.5 py-0.5 rounded">
                  Origin SO: {delivery.sales_order.order_number}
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
              <span>Sales Order</span>
            </div>
            <div className="w-[1px] h-4 bg-border/80" />
            <div className={`px-2.5 sm:px-3 py-1 flex items-center gap-1 ${!delivery.stock_deducted && delivery.status !== "cancelled" ? "bg-amber-600 text-white font-semibold shadow-xs" : "text-muted-foreground/60"}`}>
              <ChevronRight className="w-3 h-3 -ml-0.5 text-white/70" />
              <span>Picking / Draft</span>
            </div>
            <div className="w-[1px] h-4 bg-border/80" />
            <div className={`px-2.5 sm:px-3 py-1 flex items-center gap-1 ${delivery.stock_deducted || delivery.status === "dispatched" ? "bg-emerald-600 text-white font-semibold shadow-xs" : "text-muted-foreground/60"}`}>
              <ChevronRight className="w-3 h-3 -ml-0.5 text-white/70" />
              <span>Dispatched</span>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {!delivery.stock_deducted && delivery.status !== "cancelled" && (
              <Button
                onClick={() => setDispatchConfirmOpen(true)}
                disabled={busy}
                size="sm"
                className="h-8 px-2.5 sm:px-3 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 shadow-xs"
              >
                {busy ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Truck className="w-3.5 h-3.5" />}
                <span>Confirm Dispatch & Deduct Stock</span>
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

            {delivery.status !== "cancelled" && !delivery.invoices?.length && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setCancelConfirmOpen(true)}
                disabled={busy}
                className="h-8 px-2 text-xs text-rose-600 hover:bg-rose-500/10 gap-1"
                title="Cancel Delivery Note"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* =========================================================================
          SHOPIFY 2-COLUMN RESPONSIVE LAYOUT
          ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* =====================================================================
            LEFT COLUMN (8 of 12 cols): Delivered Items & Logistics Spec
            ===================================================================== */}
        <div className="lg:col-span-8 space-y-4 min-w-0">
          {/* Main Card: Delivered Goods Lines */}
          <div className="bg-card border border-border/70 rounded-xl shadow-xs overflow-hidden">
            <div className="px-3 sm:px-5 py-3 border-b border-border/70 flex flex-wrap items-center justify-between gap-2 bg-muted/20">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-xs tracking-tight text-foreground">
                  Fulfillment Goods Lines
                </span>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-muted text-muted-foreground">
                  {totalLines} {totalLines === 1 ? "line" : "lines"} · {totalShippedQty} units dispatched
                </span>
              </div>
              <span className="text-[11px] text-muted-foreground tabular-nums">
                Location: {delivery.branch?.name || "Main Warehouse"}
              </span>
            </div>

            {/* Line Items Table */}
            <div className="overflow-x-auto thin-scrollbar">
              <table className="w-full text-xs min-w-[560px]">
                <thead className="bg-muted/30 text-muted-foreground text-[10px] uppercase font-semibold border-b border-border/60">
                  <tr>
                    <th className="py-2.5 px-3 sm:px-4 text-center w-10">#</th>
                    <th className="py-2.5 px-3 sm:px-4 text-left">Product / Description</th>
                    <th className="py-2.5 px-3 text-center">Batch / Lot</th>
                    <th className="py-2.5 px-3 sm:px-4 text-right">Dispatched Qty</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {(delivery.items || []).map((item, index) => (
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
                      <td className="py-3 px-3 text-center text-muted-foreground tabular-nums text-[11px]">
                        {item.batch_number || "-"}
                      </td>
                      <td className="py-3 px-3 sm:px-4 text-right font-bold text-foreground tabular-nums">
                        {Number(item.quantity)} {item.unit || "units"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* General Ledger Physical Stock Guard */}
            <div className="border-t border-border/70 p-3 sm:p-4 bg-muted/10 flex items-start gap-3">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <div className="text-xs text-muted-foreground space-y-1">
                <span className="font-medium text-foreground">Double-Entry Stock Accounting</span>
                <p className="text-[11px] leading-relaxed">
                  Upon dispatch confirmation, physical stock balances are updated in real-time, and Cost of Goods Sold is posted:
                  <br />
                  <code className="text-foreground tabular-nums text-[10px] bg-muted/60 px-1.5 py-0.5 rounded">
                    Debit: Cost of Goods Sold (COGS) · Credit: Inventory Asset (Asset Account)
                  </code>
                </p>
              </div>
            </div>
          </div>

          {/* Secondary Card: Associated Orders & Invoices */}
          <div className="bg-card border border-border/70 rounded-xl shadow-xs overflow-hidden">
            <div className="flex items-center border-b border-border/70 px-3 sm:px-4">
              <button
                onClick={() => setActiveTab("items")}
                className={`px-3 sm:px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors ${
                  activeTab === "items"
                    ? "border-primary text-primary"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                Origin Sales Order
              </button>
              <button
                onClick={() => setActiveTab("invoices")}
                className={`px-3 sm:px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors ${
                  activeTab === "invoices"
                    ? "border-primary text-primary"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                Invoices ({(delivery.invoices || []).length})
              </button>
            </div>

            <div className="p-3 sm:p-4 text-xs">
              {activeTab === "items" && (
                <div className="space-y-2">
                  {delivery.sales_order ? (
                    <div className="flex items-center justify-between p-3 rounded-lg bg-muted/20 border border-border/60">
                      <div className="flex items-center gap-2.5">
                        <ClipboardList className="w-4 h-4 text-blue-600" />
                        <div>
                          <strong className="tabular-nums text-foreground">{delivery.sales_order.order_number}</strong>
                          <p className="text-[11px] text-muted-foreground">
                            Grand Total: {formatCurrency(delivery.sales_order.grand_total)} · Status: {delivery.sales_order.status}
                          </p>
                        </div>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => router.push(`/sales/orders/${delivery.sales_order.id}`)}
                        className="h-7 text-xs"
                      >
                        Open Sales Order
                      </Button>
                    </div>
                  ) : (
                    <p className="text-muted-foreground">Standalone direct delivery note.</p>
                  )}
                </div>
              )}

              {activeTab === "invoices" && (
                <div>
                  {(delivery.invoices || []).length === 0 ? (
                    <p className="text-muted-foreground">No invoices generated from this delivery note yet.</p>
                  ) : (
                    <div className="divide-y divide-border/60">
                      {delivery.invoices.map((inv) => (
                        <div key={inv.id} className="py-2 flex items-center justify-between">
                          <strong className="tabular-nums text-primary">{inv.invoice_number}</strong>
                          <span className="tabular-nums">{formatCurrency(inv.payable_amount || inv.total_amount)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* =====================================================================
            RIGHT SIDEBAR (4 of 12 cols): Waybill, Carrier, Fleet & Customer
            ===================================================================== */}
        <div className="lg:col-span-4 space-y-4 min-w-0">
          {/* Card 1: Logistics & Waybill Data (SAP Standard) */}
          <div className="bg-card border border-border/70 rounded-xl p-3.5 sm:p-4 shadow-xs space-y-3">
            <div className="pb-2 border-b border-border/70">
              <span className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5 text-primary" /> Waybill & Carrier
              </span>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between items-center gap-2">
                <span className="text-muted-foreground shrink-0">Carrier / Fleet:</span>
                <strong className="text-foreground text-right truncate">
                  {delivery.shipping_carrier || "In-house Fleet"}
                </strong>
              </div>
              <div className="flex justify-between items-center gap-2">
                <span className="text-muted-foreground shrink-0">Vehicle Number:</span>
                <strong className="text-foreground tabular-nums text-right truncate">
                  {delivery.vehicle_number || "N/A"}
                </strong>
              </div>
              <div className="flex justify-between items-center gap-2">
                <span className="text-muted-foreground shrink-0">Tracking / Consignment:</span>
                <strong className="text-foreground tabular-nums text-right truncate">
                  {delivery.tracking_number || "N/A"}
                </strong>
              </div>
              <div className="flex justify-between items-center gap-2">
                <span className="text-muted-foreground shrink-0">Driver Name:</span>
                <span className="font-medium text-foreground text-right truncate">
                  {delivery.driver_name || "N/A"}
                </span>
              </div>
              {delivery.driver_phone && (
                <div className="flex justify-between items-center gap-2">
                  <span className="text-muted-foreground shrink-0">Driver Phone:</span>
                  <span className="font-medium text-foreground text-right truncate">
                    {delivery.driver_phone}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Card 2: Ship To Destination */}
          <div className="bg-card border border-border/70 rounded-xl p-3.5 sm:p-4 shadow-xs space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-border/70">
              <span className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-emerald-600" /> Delivery Destination
              </span>
            </div>

            <div className="space-y-1.5 text-xs">
              <p className="font-bold text-foreground text-sm truncate">
                {delivery.customer?.name || "Customer"}
              </p>
              {delivery.customer?.company_name && (
                <p className="text-muted-foreground font-medium text-xs truncate">
                  {delivery.customer.company_name}
                </p>
              )}
              {delivery.customer?.phone && (
                <p className="text-muted-foreground flex items-center gap-1.5 text-[11px]">
                  <Phone className="w-3 h-3 text-muted-foreground/70 shrink-0" />
                  <span>{delivery.customer.phone}</span>
                </p>
              )}
              <div className="pt-1 text-[11px] text-muted-foreground leading-relaxed break-words">
                <strong>Delivery Address:</strong>
                <p className="mt-0.5 text-foreground">
                  {delivery.shipping_address || delivery.customer?.address || "Customer registered delivery address"}
                </p>
              </div>
            </div>
          </div>

          {/* Card 3: Dispatch Sign-Off */}
          <div className="bg-muted/20 border border-border/60 rounded-xl p-3.5 text-xs space-y-2">
            <span className="text-[10px] uppercase font-bold text-muted-foreground flex items-center gap-1">
              <FileCheck className="w-3.5 h-3.5 text-primary" /> Warehouse Dispatch Audit
            </span>
            <div className="space-y-1 text-[11px] text-muted-foreground">
              <p>Dispatched by: <strong className="text-foreground">{delivery.creator?.name || "Warehouse Supervisor"}</strong></p>
              {delivery.stock_deducted_at && (
                <p>Stock decremented: <strong className="text-foreground">{format(new Date(delivery.stock_deducted_at), "MMM dd, yyyy HH:mm")}</strong></p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* =========================================================================
          HIDDEN PRINTABLE A4 TEMPLATE FOR PDF EXPORT
          ========================================================================= */}
      <div className="hidden">
        <div ref={printRef} className="p-8 text-black bg-white space-y-6">
          <div className="flex justify-between border-b pb-4">
            <div>
              <h1 className="text-2xl font-bold">DELIVERY NOTE / PACKING SLIP</h1>
              <p className="text-sm text-gray-500">{delivery.delivery_number}</p>
            </div>
            <div className="text-right text-xs">
              <p>Delivery Date: {delivery.delivery_date ? format(new Date(delivery.delivery_date), "dd MMM yyyy") : "-"}</p>
              <p>Warehouse: {delivery.branch?.name || "Main Warehouse"}</p>
              {delivery.sales_order?.order_number && (
                <p>Order Ref: {delivery.sales_order.order_number}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 text-xs">
            <div>
              <strong>Ship To:</strong>
              <p className="font-semibold">{delivery.customer?.name || "Customer"}</p>
              <p>{delivery.shipping_address || delivery.customer?.address || "Address"}</p>
            </div>
            <div className="text-right">
              <strong>Carrier Details:</strong>
              <p>Carrier: {delivery.shipping_carrier || "In-house Fleet"}</p>
              <p>Vehicle: {delivery.vehicle_number || "N/A"}</p>
              <p>Driver: {delivery.driver_name || "N/A"}</p>
            </div>
          </div>

          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b bg-gray-50">
                <th className="py-2 text-left">#</th>
                <th className="py-2 text-left">Item Description</th>
                <th className="py-2 text-center">Batch</th>
                <th className="py-2 text-right">Quantity</th>
              </tr>
            </thead>
            <tbody>
              {(delivery.items || []).map((it, idx) => (
                <tr key={idx} className="border-b">
                  <td className="py-2">{idx + 1}</td>
                  <td className="py-2 font-medium">{it.product?.name || it.item_name}</td>
                  <td className="py-2 text-center">{it.batch_number || "-"}</td>
                  <td className="py-2 text-right font-bold">{Number(it.quantity)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="grid grid-cols-2 gap-8 pt-12 text-xs border-t">
            <div className="border-t border-dashed pt-2 text-center text-gray-600">
              Dispatched By (Warehouse Supervisor)
            </div>
            <div className="border-t border-dashed pt-2 text-center text-gray-600">
              Received By (Customer / Consignee Signature)
            </div>
          </div>
        </div>
      </div>

      {/* Confirmation Modal: Confirm Dispatch */}
      <AlertDialog open={dispatchConfirmOpen} onOpenChange={setDispatchConfirmOpen}>
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader>
            <div className="flex items-center gap-2 text-emerald-600">
              <Truck className="w-5 h-5" />
              <AlertDialogTitle className="text-base font-bold">Confirm Warehouse Dispatch?</AlertDialogTitle>
            </div>
            <AlertDialogDescription className="text-xs space-y-2 text-muted-foreground pt-1">
              <p>
                You are about to dispatch <strong>{delivery.delivery_number}</strong> with <strong>{totalShippedQty} units</strong> from <strong>{delivery.branch?.name || "Main Warehouse"}</strong>.
              </p>
              <p className="p-2.5 rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20 text-[11px] leading-relaxed">
                This will automatically deduct physical inventory from the warehouse and post Cost of Goods Sold (COGS) to the general ledger.
              </p>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel className="h-8 text-xs">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={executeDispatch}
              className="h-8 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
            >
              Confirm Dispatch & Deduct
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Confirmation Modal: Cancel Delivery Note */}
      <AlertDialog open={cancelConfirmOpen} onOpenChange={setCancelConfirmOpen}>
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader>
            <div className="flex items-center gap-2 text-rose-600">
              <AlertTriangle className="w-5 h-5" />
              <AlertDialogTitle className="text-base font-bold">Cancel Delivery Note?</AlertDialogTitle>
            </div>
            <AlertDialogDescription className="text-xs text-muted-foreground pt-1">
              Are you sure you want to cancel delivery note <strong>{delivery.delivery_number}</strong>? This action cannot be reversed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel className="h-8 text-xs">Back</AlertDialogCancel>
            <AlertDialogAction
              onClick={executeCancelDelivery}
              className="h-8 text-xs bg-rose-600 hover:bg-rose-700 text-white font-semibold"
            >
              Yes, Cancel Delivery Note
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
