"use client";

import { useMemo, useState, useEffect, useCallback } from "react";
import { format } from "date-fns";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  ClipboardList,
  Plus,
  RefreshCw,
  Eye,
  Truck,
  Receipt,
  Building,
  User,
  Clock,
  CheckCircle2,
  XCircle,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";

import { ResourceManagementLayout } from "@/components/general/resource-management-layout";
import { PageHeader } from "@/components/general/page-header";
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
import { usePermission } from "@/hooks/use-permission";
import { MODULES } from "@/lib/permissions";

export default function SalesOrdersList() {
  const router = useRouter();
  const { data: session } = useSession();
  const token = session?.accessToken || session?.user?.token;
  const { formatCurrency } = useCurrency();
  const { canCreate } = usePermission();

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [activeFilters, setActiveFilters] = useState({});
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 15,
    total: 0,
    pages: 1,
  });

  // Action states
  const [invoicingId, setInvoicingId] = useState(null);
  const [confirmDialog, setConfirmDialog] = useState({
    open: false,
    title: "",
    description: "",
    onConfirm: null,
  });

  // Create Delivery Note dialog
  const [createDNOpen, setCreateDNOpen] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [creatingDN, setCreatingDN] = useState(false);
  const [deliveryQuantities, setDeliveryQuantities] = useState({});
  const [dnForm, setDnForm] = useState({
    shipping_carrier: "",
    tracking_number: "",
    vehicle_number: "",
    driver_name: "",
    driver_phone: "",
    shipping_address: "",
    notes: "",
  });

  const fetchOrders = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(pagination.page),
        limit: String(pagination.limit),
      });

      if (activeFilters.status && activeFilters.status !== "all") {
        params.set("status", activeFilters.status);
      }
      if (activeFilters.delivery_status && activeFilters.delivery_status !== "all") {
        params.set("delivery_status", activeFilters.delivery_status);
      }
      if (activeFilters.billing_status && activeFilters.billing_status !== "all") {
        params.set("billing_status", activeFilters.billing_status);
      }
      if (search.trim()) {
        params.append("search", search.trim());
      }

      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/sales-orders?${params.toString()}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Failed to fetch sales orders");

      const payload = json.data || {};
      const rows = Array.isArray(payload.data)
        ? payload.data
        : Array.isArray(payload)
        ? payload
        : [];
      setOrders(rows);

      const pag = payload.pagination || json.pagination;
      if (pag) {
        setPagination((prev) => ({
          ...prev,
          total: pag.total ?? rows.length,
          pages: pag.pages || pag.totalPages || Math.max(1, Math.ceil((pag.total || rows.length) / prev.limit)),
        }));
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [
    token,
    pagination.page,
    pagination.limit,
    activeFilters.status,
    activeFilters.delivery_status,
    activeFilters.billing_status,
    search,
  ]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const handleCreateInvoice = (order) => {
    setConfirmDialog({
      open: true,
      title: "Create Sales Invoice",
      description: `Create a sales invoice for the remaining unbilled items on order ${order.order_number}? This records accounts receivable in the general ledger.`,
      onConfirm: async () => {
        setInvoicingId(order.id);
        try {
          const res = await fetch(
            `${process.env.NEXT_PUBLIC_API_BASE_URL}/sales-orders/${order.id}/invoice`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
              },
              body: JSON.stringify({}),
            }
          );
          const json = await res.json();
          if (!res.ok) throw new Error(json.message || "Failed to create invoice");
          toast.success(`Invoice ${json.data?.invoice_number || ""} created successfully`);
          fetchOrders();
        } catch (err) {
          toast.error(err.message);
        } finally {
          setInvoicingId(null);
        }
      },
    });
  };

  const handleOpenCreateDN = async (order) => {
    setSelectedOrder(order);
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/sales-orders/${order.id}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const json = await res.json();
      const detailed = res.ok && json.data ? json.data : order;
      setSelectedOrder(detailed);

      setDeliveryQuantities(
        Object.fromEntries(
          (detailed.items || []).map((item) => [
            item.id,
            Math.max(
              0,
              Number(item.quantity || 0) - Number(item.delivered_quantity || 0)
            ),
          ])
        )
      );
      setDnForm({
        shipping_carrier: "",
        tracking_number: "",
        vehicle_number: "",
        driver_name: "",
        driver_phone: "",
        shipping_address: detailed.shipping_address || "",
        notes: `Fulfillment for Sales Order ${detailed.order_number}`,
      });
      setCreateDNOpen(true);
    } catch {
      setCreateDNOpen(true);
    }
  };

  const handleSubmitDN = async (e) => {
    e.preventDefault();
    if (!selectedOrder || !token) return;
    setCreatingDN(true);
    try {
      const invalidLine = (selectedOrder.items || []).find((item) => {
        const remaining = Math.max(
          0,
          Number(item.quantity || 0) - Number(item.delivered_quantity || 0)
        );
        const requested = Number(deliveryQuantities[item.id] || 0);
        return requested < 0 || requested > remaining;
      });

      if (invalidLine) {
        throw new Error(
          `Delivery quantity for ${invalidLine.item_name} exceeds its remaining quantity.`
        );
      }

      const itemsPayload = (selectedOrder.items || [])
        .map((it) => ({
          sales_order_item_id: it.id,
          product_id: it.product_id,
          product_variant_id: it.product_variant_id || null,
          quantity: Number(deliveryQuantities[it.id] || 0),
          unit_price: Number(it.unit_price || 0),
        }))
        .filter((it) => it.quantity > 0);

      if (itemsPayload.length === 0) {
        throw new Error("Please specify at least one item quantity to deliver.");
      }

      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/delivery-notes`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            sales_order_id: selectedOrder.id,
            customer_id: selectedOrder.customer_id,
            branch_id: selectedOrder.branch_id,
            shipping_carrier: dnForm.shipping_carrier || null,
            tracking_number: dnForm.tracking_number || null,
            vehicle_number: dnForm.vehicle_number || null,
            driver_name: dnForm.driver_name || null,
            driver_phone: dnForm.driver_phone || null,
            shipping_address: dnForm.shipping_address || null,
            notes: dnForm.notes || null,
            items: itemsPayload,
          }),
        }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Failed to create delivery note");

      toast.success(
        `Delivery Note ${json.data?.delivery_number || ""} created successfully`
      );
      setCreateDNOpen(false);
      fetchOrders();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setCreatingDN(false);
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case "confirmed":
        return (
          <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 text-[11px] font-medium">
            <CheckCircle2 className="w-3 h-3 mr-1" /> Confirmed
          </Badge>
        );
      case "draft":
        return (
          <Badge className="bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20 text-[11px] font-medium">
            <Clock className="w-3 h-3 mr-1" /> Draft
          </Badge>
        );
      case "closed":
        return (
          <Badge className="bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20 text-[11px] font-medium">
            Closed
          </Badge>
        );
      case "cancelled":
        return (
          <Badge className="bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20 text-[11px] font-medium">
            <XCircle className="w-3 h-3 mr-1" /> Cancelled
          </Badge>
        );
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const getDeliveryBadge = (deliveryStatus) => {
    switch (deliveryStatus) {
      case "delivered":
        return (
          <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 text-[11px] font-medium">
            Fulfilled
          </Badge>
        );
      case "partially_billed":
        return (
          <Badge className="bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20 text-[11px] font-medium">
            Partially Fulfilled
          </Badge>
        );
      case "pending":
      default:
        return (
          <Badge variant="outline" className="text-muted-foreground text-[11px] font-medium">
            Unfulfilled
          </Badge>
        );
    }
  };

  const getBillingBadge = (billingStatus) => {
    switch (billingStatus) {
      case "billed":
        return (
          <Badge className="bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20 text-[11px] font-medium">
            Fully Invoiced
          </Badge>
        );
      case "partial":
        return (
          <Badge className="bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20 text-[11px] font-medium">
            Partially Invoiced
          </Badge>
        );
      case "unbilled":
      default:
        return (
          <Badge variant="outline" className="text-muted-foreground text-[11px] font-medium">
            Not Invoiced
          </Badge>
        );
    }
  };

  const filterDefinitions = useMemo(
    () => [
      {
        key: "status",
        label: "Order Status",
        type: "select",
        options: [
          { value: "all", label: "All Statuses" },
          { value: "confirmed", label: "Confirmed" },
          { value: "draft", label: "Draft" },
          { value: "closed", label: "Closed" },
          { value: "cancelled", label: "Cancelled" },
        ],
      },
      {
        key: "delivery_status",
        label: "Fulfillment",
        type: "select",
        options: [
          { value: "all", label: "All Fulfillment" },
          { value: "pending", label: "Unfulfilled" },
          { value: "partial", label: "Partially Fulfilled" },
          { value: "delivered", label: "Fully Fulfilled" },
        ],
      },
      {
        key: "billing_status",
        label: "Invoicing",
        type: "select",
        options: [
          { value: "all", label: "All Invoicing" },
          { value: "unbilled", label: "Unbilled" },
          { value: "partially_billed", label: "Partially Invoiced" },
          { value: "billed", label: "Fully Invoiced" },
        ],
      },
    ],
    []
  );

  const filterPresets = useMemo(
    () => [
      { id: "all", label: "All Orders" },
      { id: "to_deliver", label: "To Deliver", filters: { delivery_status: "pending", status: "confirmed" } },
      { id: "to_invoice", label: "To Invoice", filters: { billing_status: "unbilled", status: "confirmed" } },
      { id: "confirmed", label: "Confirmed Active", filters: { status: "confirmed" } },
      { id: "closed", label: "Closed / Completed", filters: { status: "closed" } },
    ],
    []
  );

  const columns = useMemo(
    () => [
      {
        accessorKey: "order_number",
        size: 260,
        header: "Order #",
        cell: ({ row }) => {
          const o = row.original;
          const copyOrderNumber = (e) => {
            e.stopPropagation();
            navigator.clipboard.writeText(o.order_number);
            toast.success(`Order # ${o.order_number} copied`);
          };

          return (
            <div className="flex w-full min-w-0 items-center gap-2.5 py-0.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-primary/10 text-primary">
                <ClipboardList className="h-4 w-4" />
              </div>

              <div className="flex min-w-0 flex-col">
                <button
                  type="button"
                  onClick={() => router.push(`/sales/orders/${o.id}`)}
                  className="block max-w-full cursor-pointer truncate text-left text-[13px] font-semibold text-foreground transition-colors hover:text-emerald-600 dark:hover:text-emerald-400"
                  title={o.order_number}
                >
                  {o.order_number}
                </button>

                <div className="mt-0.5 flex min-w-0 items-center gap-1.5 text-[11px] text-muted-foreground">
                  <button
                    type="button"
                    onClick={copyOrderNumber}
                    className="inline-flex min-w-0 cursor-pointer items-center gap-1 truncate transition-colors hover:text-foreground"
                    title="Copy Order #"
                  >
                    <span>Copy</span>
                  </button>

                  {o.quotation_reference && (
                    <>
                      <span className="text-border">·</span>
                      <span className="truncate">Ref: {o.quotation_reference}</span>
                    </>
                  )}
                </div>
              </div>
            </div>
          );
        },
      },
      {
        id: "customer_name",
        accessorKey: "customer.name",
        header: "Customer",
        cell: ({ row }) => {
          const o = row.original;
          return (
            <div>
              <div className="font-medium text-foreground">
                {o.customer?.name || "Walk-in Customer"}
              </div>
              {o.customer?.company_name ? (
                <div className="text-[10px] text-muted-foreground">
                  {o.customer.company_name}
                </div>
              ) : o.customer?.phone ? (
                <div className="text-[10px] text-muted-foreground">
                  {o.customer.phone}
                </div>
              ) : null}
            </div>
          );
        },
      },
      {
        accessorKey: "order_date",
        header: "Order Date",
        cell: ({ row }) => {
          const d = row.original.order_date;
          return (
            <div className="text-muted-foreground text-xs">
              {d ? format(new Date(d), "dd MMM yyyy") : "—"}
            </div>
          );
        },
      },
      {
        id: "status",
        header: "Order Status",
        cell: ({ row }) => getStatusBadge(row.original.status),
      },
      {
        id: "delivery_status",
        header: "Fulfillment",
        cell: ({ row }) => getDeliveryBadge(row.original.delivery_status),
      },
      {
        id: "billing_status",
        header: "Invoicing",
        cell: ({ row }) => getBillingBadge(row.original.billing_status),
      },
      {
        accessorKey: "grand_total",
        header: () => <div className="text-right">Grand Total</div>,
        cell: ({ row }) => (
          <div className="text-right font-semibold text-foreground text-xs">
            {formatCurrency(Number(row.original.grand_total || 0))}
          </div>
        ),
      },
      {
        id: "actions",
        header: () => <div className="text-right">Actions</div>,
        cell: ({ row }) => {
          const o = row.original;
          const isInvoicing = invoicingId === o.id;

          return (
            <div
              className="flex items-center justify-end gap-1.5"
              onClick={(e) => e.stopPropagation()}
            >
              <Button
                size="sm"
                variant="ghost"
                className="h-7 w-7 p-0 hover:bg-muted text-muted-foreground hover:text-foreground"
                title="View Order Details"
                onClick={() => router.push(`/sales/orders/${o.id}`)}
              >
                <Eye className="w-3.5 h-3.5" />
              </Button>

              {o.delivery_status !== "delivered" && o.status === "confirmed" && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleOpenCreateDN(o)}
                  className="h-7 text-[11px] font-medium border-emerald-500/30 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10 gap-1 px-2"
                  title="Generate Delivery Note"
                >
                  <Truck className="w-3 h-3" />
                  <span>Deliver</span>
                </Button>
              )}

              {o.billing_status !== "billed" && o.status !== "cancelled" && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => handleCreateInvoice(o)}
                  disabled={isInvoicing}
                  className="h-7 text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-500/10 gap-1 px-2"
                  title="Generate Sales Invoice"
                >
                  {isInvoicing ? (
                    <RefreshCw className="w-3 h-3 animate-spin" />
                  ) : (
                    <Receipt className="w-3 h-3" />
                  )}
                  <span>Invoice</span>
                </Button>
              )}
            </div>
          );
        },
      },
    ],
    [invoicingId, formatCurrency, router]
  );

  return (
    <>
      <ResourceManagementLayout
        data={orders}
        columns={columns}
        isLoading={loading}
        storageKey="sales_orders_table"
        headerTitle={
          <PageHeader
            title="Sales Orders & Fulfillment"
            icon={ClipboardList}
            iconBg="bg-primary/10 dark:bg-primary/20 border-primary/20"
            iconColor="text-primary"
          />
        }
        searchPlaceholder="Search order #, PO, quotation, customer..."
        searchColumn="order_number"
        searchValue={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPagination((prev) => ({ ...prev, page: 1 }));
        }}
        filterDefinitions={filterDefinitions}
        filterPresets={filterPresets}
        activeFilters={activeFilters}
        onFilterChange={(key, val) => {
          setActiveFilters((prev) => ({ ...prev, [key]: val }));
          setPagination((prev) => ({ ...prev, page: 1 }));
        }}
        onRemoveFilter={(key) => {
          setActiveFilters((prev) => {
            const next = { ...prev };
            delete next[key];
            return next;
          });
          setPagination((prev) => ({ ...prev, page: 1 }));
        }}
        onClearAllFilters={() => {
          setActiveFilters({});
          setSearch("");
          setPagination((prev) => ({ ...prev, page: 1 }));
        }}
        onSelectPreset={(preset) => {
          setActiveFilters(preset.filters || {});
          setPagination((prev) => ({ ...prev, page: 1 }));
        }}
        isFiltered={Object.keys(activeFilters).length > 0 || !!search}
        onClearFilters={() => {
          setActiveFilters({});
          setSearch("");
          setPagination((prev) => ({ ...prev, page: 1 }));
        }}
        pageCount={Math.max(1, pagination.pages)}
        totalRows={pagination.total}
        paginationState={{
          pageIndex: pagination.page - 1,
          pageSize: pagination.limit,
        }}
        onPaginationChange={(updater) => {
          if (typeof updater === "function") {
            const nextState = updater({
              pageIndex: pagination.page - 1,
              pageSize: pagination.limit,
            });
            setPagination((prev) => ({
              ...prev,
              page: nextState.pageIndex + 1,
              limit: nextState.pageSize,
            }));
          }
        }}
        onRowClick={(row) => router.push(`/sales/orders/${row.id}`)}
        extraActions={
          <>
            <Button
              onClick={fetchOrders}
              variant="outline"
              size="sm"
              className="h-8 gap-1.5 text-xs font-medium border-border/70"
              title="Refresh Orders"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              <span className="hidden sm:inline">Refresh</span>
            </Button>
            {canCreate(MODULES.SALE) && (
              <Button
                size="sm"
                className="h-8 gap-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs"
                onClick={() => router.push("/invoice-builder?type=quotation")}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Quotation / Order</span>
              </Button>
            )}
          </>
        }
      />

      {/* =========================================================================
          CREATE DELIVERY NOTE MODAL (SAP / ODOO LOGISTICS SPEC)
          ========================================================================= */}
      <Dialog open={createDNOpen} onOpenChange={setCreateDNOpen}>
        <DialogContent className="max-w-[94vw] w-[94vw] sm:max-w-none sm:w-[860px] max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex items-center justify-between pb-2 border-b border-border/70">
              <DialogTitle className="text-base font-bold flex items-center gap-2">
                <Truck className="w-5 h-5 text-emerald-600" />
                <span>Create Delivery Order: {selectedOrder?.order_number}</span>
              </DialogTitle>
              <Badge variant="outline" className="text-[11px] font-medium border-emerald-500/30 text-emerald-600">
                Logistics Dispatch
              </Badge>
            </div>
          </DialogHeader>

          <form onSubmit={handleSubmitDN} className="space-y-4 py-2 text-xs">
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
                <span className="font-semibold text-foreground text-xs">
                  Picking & Fulfillment Lines
                </span>
                <span className="text-[11px] text-muted-foreground">
                  Specify exact units leaving warehouse
                </span>
              </div>
              <div className="rounded-lg border border-border/70 overflow-hidden">
                <table className="w-full text-xs">
                  <thead className="bg-muted/40 font-medium text-xs text-muted-foreground border-b border-border/70">
                    <tr>
                      <th className="py-2.5 px-3 text-left">Item / SKU</th>
                      <th className="py-2.5 px-2 text-center w-20">Ordered</th>
                      <th className="py-2.5 px-2 text-center w-20 text-emerald-600">Delivered</th>
                      <th className="py-2.5 px-2 text-center w-20 text-amber-600">Remaining</th>
                      <th className="py-2.5 px-3 text-right w-28">Ship Qty</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {(selectedOrder?.items || []).map((it) => {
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
                          <td className="py-2.5 px-2 text-center font-semibold text-foreground tabular-nums">
                            {ordered}
                          </td>
                          <td className="py-2.5 px-2 text-center font-semibold text-emerald-600 tabular-nums">
                            {delivered}
                          </td>
                          <td className="py-2.5 px-2 text-center font-semibold text-amber-600 tabular-nums">
                            {remaining}
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <Input
                              type="number"
                              min="0"
                              max={remaining}
                              step="any"
                              value={deliveryQuantities[it.id] ?? remaining}
                              disabled={remaining <= 0}
                              onChange={(e) =>
                                setDeliveryQuantities((prev) => ({
                                  ...prev,
                                  [it.id]: e.target.value,
                                }))
                              }
                              className="h-8 w-24 text-xs text-right tabular-nums font-semibold ml-auto"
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
              <span className="font-semibold text-foreground text-xs block">
                Logistics & Carrier Details
              </span>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-medium text-muted-foreground block mb-1">
                    Shipping Carrier / Fleet
                  </label>
                  <Input
                    placeholder="e.g. In-house Logistics / Prompt X / DHL"
                    value={dnForm.shipping_carrier}
                    onChange={(e) =>
                      setDnForm({ ...dnForm, shipping_carrier: e.target.value })
                    }
                    className="h-8 text-xs"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-medium text-muted-foreground block mb-1">
                    Tracking / Consignment #
                  </label>
                  <Input
                    placeholder="e.g. TRK-8899201"
                    value={dnForm.tracking_number}
                    onChange={(e) =>
                      setDnForm({ ...dnForm, tracking_number: e.target.value })
                    }
                    className="h-8 text-xs"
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
                    value={dnForm.vehicle_number}
                    onChange={(e) =>
                      setDnForm({ ...dnForm, vehicle_number: e.target.value })
                    }
                    className="h-8 text-xs"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-medium text-muted-foreground block mb-1">
                    Driver / Dispatcher Name
                  </label>
                  <Input
                    placeholder="e.g. Kamal Perera"
                    value={dnForm.driver_name}
                    onChange={(e) =>
                      setDnForm({ ...dnForm, driver_name: e.target.value })
                    }
                    className="h-8 text-xs"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-medium text-muted-foreground block mb-1">
                    Driver Phone
                  </label>
                  <Input
                    placeholder="e.g. 0771234567"
                    value={dnForm.driver_phone}
                    onChange={(e) =>
                      setDnForm({ ...dnForm, driver_phone: e.target.value })
                    }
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
                  value={dnForm.shipping_address}
                  onChange={(e) =>
                    setDnForm({ ...dnForm, shipping_address: e.target.value })
                  }
                  className="h-8 text-xs"
                />
              </div>
            </div>

            <DialogFooter className="gap-2 pt-2 border-t border-border/70">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setCreateDNOpen(false)}
                className="h-8 text-xs"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={creatingDN}
                className="h-8 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 shadow-xs"
              >
                {creatingDN ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Truck className="w-3.5 h-3.5" />
                )}
                Generate Delivery Note
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={confirmDialog.open}
        onOpenChange={(open) => {
          if (!open) setConfirmDialog((p) => ({ ...p, open: false }));
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirmDialog.title}</AlertDialogTitle>
            <AlertDialogDescription>{confirmDialog.description}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
              onClick={() => {
                confirmDialog.onConfirm?.();
                setConfirmDialog((p) => ({ ...p, open: false }));
              }}
            >
              Proceed
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
