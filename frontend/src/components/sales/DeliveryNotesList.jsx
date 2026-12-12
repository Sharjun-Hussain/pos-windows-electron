"use client";

import { useMemo, useState, useEffect, useCallback } from "react";
import { format } from "date-fns";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  PackageCheck,
  RefreshCw,
  Eye,
  CheckCircle2,
  Clock,
  XCircle,
  Receipt,
  Truck,
  Building,
} from "lucide-react";
import { toast } from "sonner";

import { ResourceManagementLayout } from "@/components/general/resource-management-layout";
import { PageHeader } from "@/components/general/page-header";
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

export default function DeliveryNotesList() {
  const router = useRouter();
  const { data: session } = useSession();
  const token = session?.accessToken || session?.user?.token;
  const { formatCurrency } = useCurrency();

  const [notes, setNotes] = useState([]);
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
  const [dispatchingId, setDispatchingId] = useState(null);
  const [invoicingId, setInvoicingId] = useState(null);
  const [confirmDialog, setConfirmDialog] = useState({
    open: false,
    title: "",
    description: "",
    onConfirm: null,
  });

  const fetchNotes = useCallback(async () => {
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
      if (search.trim()) {
        params.append("search", search.trim());
      }

      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/delivery-notes?${params.toString()}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Failed to fetch delivery notes");

      const payload = json.data || {};
      const rows = Array.isArray(payload.data)
        ? payload.data
        : Array.isArray(payload)
        ? payload
        : [];
      setNotes(rows);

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
  }, [token, pagination.page, pagination.limit, activeFilters.status, search]);

  useEffect(() => {
    fetchNotes();
  }, [fetchNotes]);

  const handleDispatch = (note) => {
    setConfirmDialog({
      open: true,
      title: "Confirm Physical Stock Dispatch",
      description: `Dispatch delivery note ${note.delivery_number}? This will permanently deduct warehouse physical quantities and record inventory relief in the general ledger.`,
      onConfirm: async () => {
        setDispatchingId(note.id);
        try {
          const res = await fetch(
            `${process.env.NEXT_PUBLIC_API_BASE_URL}/delivery-notes/${note.id}/dispatch`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
              },
            }
          );
          const json = await res.json();
          if (!res.ok) throw new Error(json.message || "Failed to dispatch delivery note");
          toast.success("Delivery note dispatched! Stock and accounting ledger updated.");
          fetchNotes();
        } catch (err) {
          toast.error(err.message);
        } finally {
          setDispatchingId(null);
        }
      },
    });
  };

  const handleCreateInvoice = (note) => {
    setConfirmDialog({
      open: true,
      title: "Create Sales Invoice",
      description: `Create a sales invoice for delivery note ${note.delivery_number}? This records revenue and accounts receivable.`,
      onConfirm: async () => {
        setInvoicingId(note.id);
        try {
          const res = await fetch(
            `${process.env.NEXT_PUBLIC_API_BASE_URL}/delivery-notes/${note.id}/invoice`,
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
          fetchNotes();
        } catch (err) {
          toast.error(err.message);
        } finally {
          setInvoicingId(null);
        }
      },
    });
  };

  const hasInvoice = (note) =>
    Array.isArray(note?.invoices) && note.invoices.length > 0;

  const getStatusBadge = (status, stockDeducted) => {
    if (status === "cancelled") {
      return (
        <Badge className="bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20 text-[11px] font-medium">
          <XCircle className="w-3 h-3 mr-1" /> Cancelled
        </Badge>
      );
    }
    if (status === "delivered" || stockDeducted) {
      return (
        <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 text-[11px] font-medium">
          <CheckCircle2 className="w-3 h-3 mr-1" /> Dispatched / Delivered
        </Badge>
      );
    }
    return (
      <Badge className="bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20 text-[11px] font-medium">
        <Clock className="w-3 h-3 mr-1" /> Draft (Pending Dispatch)
      </Badge>
    );
  };

  const filterDefinitions = useMemo(
    () => [
      {
        key: "status",
        label: "Delivery Status",
        type: "select",
        options: [
          { value: "all", label: "All Statuses" },
          { value: "draft", label: "Draft / Pending Dispatch" },
          { value: "delivered", label: "Dispatched / Delivered" },
          { value: "cancelled", label: "Cancelled" },
        ],
      },
    ],
    []
  );

  const filterPresets = useMemo(
    () => [
      { id: "all", label: "All Deliveries" },
      { id: "pending", label: "Pending Dispatch", filters: { status: "draft" } },
      { id: "delivered", label: "Dispatched & Deducted", filters: { status: "delivered" } },
      { id: "cancelled", label: "Cancelled", filters: { status: "cancelled" } },
    ],
    []
  );

  const columns = useMemo(
    () => [
      {
        accessorKey: "delivery_number",
        size: 260,
        header: "Delivery #",
        cell: ({ row }) => {
          const n = row.original;
          const copyDocNo = (e) => {
            e.stopPropagation();
            navigator.clipboard.writeText(n.delivery_number);
            toast.success(`Delivery # ${n.delivery_number} copied`);
          };

          return (
            <div className="flex w-full min-w-0 items-center gap-2.5 py-0.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <PackageCheck className="h-4 w-4" />
              </div>

              <div className="flex min-w-0 flex-col">
                <button
                  type="button"
                  onClick={() => router.push(`/sales/deliveries/${n.id}`)}
                  className="block max-w-full cursor-pointer truncate text-left text-[13px] font-semibold text-foreground transition-colors hover:text-emerald-600 dark:hover:text-emerald-400"
                  title={n.delivery_number}
                >
                  {n.delivery_number}
                </button>

                <div className="mt-0.5 flex min-w-0 items-center gap-1.5 text-[11px] text-muted-foreground">
                  <button
                    type="button"
                    onClick={copyDocNo}
                    className="inline-flex min-w-0 cursor-pointer items-center gap-1 truncate transition-colors hover:text-foreground"
                    title="Copy Delivery #"
                  >
                    <span>Copy</span>
                  </button>
                  {n.tracking_number && (
                    <>
                      <span className="text-border">·</span>
                      <span className="truncate">Trk: {n.tracking_number}</span>
                    </>
                  )}
                </div>
              </div>
            </div>
          );
        },
      },
      {
        id: "sales_order_ref",
        header: "Sales Order",
        cell: ({ row }) => {
          const so = row.original.sales_order;
          return so?.order_number ? (
            <span className="font-medium text-foreground text-xs">
              {so.order_number}
            </span>
          ) : (
            <span className="text-muted-foreground italic text-xs">Direct Delivery</span>
          );
        },
      },
      {
        id: "customer_name",
        accessorKey: "customer.name",
        header: "Customer",
        cell: ({ row }) => {
          const n = row.original;
          return (
            <div>
              <div className="font-medium text-foreground">
                {n.customer?.name || "Walk-in Customer"}
              </div>
              {n.customer?.company_name ? (
                <div className="text-[10px] text-muted-foreground">
                  {n.customer.company_name}
                </div>
              ) : n.customer?.phone ? (
                <div className="text-[10px] text-muted-foreground">
                  {n.customer.phone}
                </div>
              ) : null}
            </div>
          );
        },
      },
      {
        accessorKey: "delivery_date",
        header: "Delivery Date",
        cell: ({ row }) => {
          const d = row.original.delivery_date;
          return (
            <div className="text-muted-foreground text-xs">
              {d ? format(new Date(d), "dd MMM yyyy") : "—"}
            </div>
          );
        },
      },
      {
        id: "status",
        header: "Status",
        cell: ({ row }) => getStatusBadge(row.original.status, row.original.stock_deducted),
      },
      {
        id: "stock_state",
        header: "Warehouse Movement",
        cell: ({ row }) => {
          const n = row.original;
          return n.stock_deducted ? (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="w-3.5 h-3.5" /> Deducted
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-500">
              <Clock className="w-3.5 h-3.5" /> Pending Relief
            </span>
          );
        },
      },
      {
        id: "invoice_ref",
        header: "Billing State",
        cell: ({ row }) => {
          const n = row.original;
          if (hasInvoice(n)) {
            return (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary">
                <Receipt className="w-3.5 h-3.5" /> {n.invoices[0].invoice_number}
              </span>
            );
          }
          if (n.sales_order?.billing_status === "billed") {
            return (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="w-3.5 h-3.5" /> Billed on SO
              </span>
            );
          }
          return (
            <span className="text-[11px] text-muted-foreground">Not invoiced</span>
          );
        },
      },
      {
        id: "actions",
        header: () => <div className="text-right">Actions</div>,
        cell: ({ row }) => {
          const n = row.original;
          const isDispatching = dispatchingId === n.id;
          const isInvoicing = invoicingId === n.id;

          return (
            <div
              className="flex items-center justify-end gap-1.5"
              onClick={(e) => e.stopPropagation()}
            >
              <Button
                size="sm"
                variant="ghost"
                className="h-7 w-7 p-0 hover:bg-muted text-muted-foreground hover:text-foreground"
                title="View Delivery Details"
                onClick={() => router.push(`/sales/deliveries/${n.id}`)}
              >
                <Eye className="w-3.5 h-3.5" />
              </Button>

              {!n.stock_deducted && n.status !== "cancelled" && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleDispatch(n)}
                  disabled={isDispatching}
                  className="h-7 text-[11px] font-medium border-emerald-500/30 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10 gap-1 px-2"
                  title="Dispatch and deduct stock"
                >
                  {isDispatching ? (
                    <RefreshCw className="w-3 h-3 animate-spin" />
                  ) : (
                    <Truck className="w-3 h-3" />
                  )}
                  <span>Dispatch</span>
                </Button>
              )}

              {n.stock_deducted &&
                !hasInvoice(n) &&
                n.status !== "cancelled" &&
                n.sales_order?.billing_status !== "billed" && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handleCreateInvoice(n)}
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
    [dispatchingId, invoicingId, router]
  );

  return (
    <>
      <ResourceManagementLayout
        data={notes}
        columns={columns}
        isLoading={loading}
        storageKey="delivery_notes_table"
        headerTitle={
          <PageHeader
            title="Delivery Notes & Stock Dispatch"
            icon={PackageCheck}
            iconBg="bg-emerald-500/10 dark:bg-emerald-500/20 border-emerald-500/20"
            iconColor="text-emerald-600 dark:text-emerald-400"
          />
        }
        searchPlaceholder="Search delivery #, customer, order #..."
        searchColumn="delivery_number"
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
        onRowClick={(row) => router.push(`/sales/deliveries/${row.id}`)}
        extraActions={
          <Button
            onClick={fetchNotes}
            variant="outline"
            size="sm"
            className="h-8 gap-1.5 text-xs font-medium border-border/70"
            title="Refresh Deliveries"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span className="hidden sm:inline">Refresh</span>
          </Button>
        }
      />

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
