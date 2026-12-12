"use client";

import { useMemo, useState, useEffect, useCallback } from "react";
import { format } from "date-fns";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  FileText,
  Plus,
  RefreshCw,
  Eye,
  CheckCircle2,
  AlertTriangle,
  ClipboardList,
  Calendar,
  Building,
  User,
  Trash2,
  Receipt,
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
import { usePermission } from "@/hooks/use-permission";
import { MODULES } from "@/lib/permissions";

const isExpired = (quotation) => {
  if (
    quotation?.due_date &&
    quotation?.status !== "cancelled" &&
    !quotation?.converted_sales_order_id
  ) {
    return new Date(quotation.due_date) < new Date(new Date().setHours(0, 0, 0, 0));
  }
  return false;
};

const stateOf = (quotation) => {
  if (quotation?.status === "cancelled") return "cancelled";
  if (quotation?.converted_sales_order_id) return "converted";
  if (isExpired(quotation)) return "expired";
  return "open";
};

const StateBadge = ({ quotation }) => {
  const state = stateOf(quotation);

  if (state === "converted") {
    return (
      <Badge className="bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20 text-[11px] font-medium">
        <CheckCircle2 className="w-3 h-3 mr-1" /> Converted to SO
      </Badge>
    );
  }
  if (state === "cancelled") {
    return (
      <Badge className="bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20 text-[11px] font-medium">
        Cancelled
      </Badge>
    );
  }
  if (state === "expired") {
    return (
      <Badge className="bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20 text-[11px] font-medium">
        <AlertTriangle className="w-3 h-3 mr-1" /> Expired
      </Badge>
    );
  }
  return (
    <Badge
      variant="outline"
      className="border-emerald-500/30 text-emerald-600 dark:text-emerald-400 bg-emerald-500/5 text-[11px] font-medium"
    >
      Active / Open
    </Badge>
  );
};

export default function QuotationsList() {
  const router = useRouter();
  const { data: session } = useSession();
  const token = session?.accessToken || session?.user?.token;
  const { formatCurrency } = useCurrency();
  const { canCreate } = usePermission();

  const [quotations, setQuotations] = useState([]);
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
  const [busyId, setBusyId] = useState(null);
  const [confirmDialog, setConfirmDialog] = useState({
    open: false,
    title: "",
    description: "",
    onConfirm: null,
  });

  const fetchQuotations = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const params = new URLSearchParams({
        source: "quotation",
        page: String(pagination.page),
        size: String(pagination.limit),
      });

      if (activeFilters.status && activeFilters.status !== "all") {
        params.set("status", activeFilters.status);
      }
      if (search.trim()) {
        params.set("search", search.trim());
      }

      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/sales?${params.toString()}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Failed to fetch quotations");

      const payload = json.data || {};
      const rows = Array.isArray(payload.data)
        ? payload.data
        : Array.isArray(payload)
        ? payload
        : [];
      setQuotations(rows);

      const pag = payload.pagination || json.pagination;
      if (pag) {
        setPagination((prev) => ({
          ...prev,
          total: pag.total ?? rows.length,
          pages: pag.pages ?? Math.max(1, Math.ceil((pag.total || rows.length) / prev.limit)),
        }));
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [token, pagination.page, pagination.limit, activeFilters.status, search]);

  useEffect(() => {
    fetchQuotations();
  }, [fetchQuotations]);

  const handleConvertToSO = (quotation) => {
    setConfirmDialog({
      open: true,
      title: "Convert to Sales Order",
      description: `Are you sure you want to convert quotation ${quotation.invoice_number} into a Sales Order? This transitions this offer into a formal fulfillment order.`,
      onConfirm: async () => {
        setBusyId(quotation.id);
        try {
          const res = await fetch(
            `${process.env.NEXT_PUBLIC_API_BASE_URL}/sales-orders/convert-quotation/${quotation.id}`,
            {
              method: "POST",
              headers: { Authorization: `Bearer ${token}` },
            }
          );
          const json = await res.json();
          if (!res.ok) throw new Error(json.message || "Conversion failed");
          toast.success(`Sales Order ${json.data?.order_number || ""} created successfully`);
          fetchQuotations();
        } catch (err) {
          toast.error(err.message);
        } finally {
          setBusyId(null);
        }
      },
    });
  };

  const handleConvertToInvoice = (quotation) => {
    setConfirmDialog({
      open: true,
      title: "Direct Invoice Billing",
      description: `Bill quotation ${quotation.invoice_number} directly as a finalized sales invoice? This skips order fulfillment.`,
      onConfirm: async () => {
        setBusyId(quotation.id);
        try {
          const res = await fetch(
            `${process.env.NEXT_PUBLIC_API_BASE_URL}/sales/${quotation.id}/convert`,
            {
              method: "POST",
              headers: { Authorization: `Bearer ${token}` },
            }
          );
          const json = await res.json();
          if (!res.ok) throw new Error(json.message || "Direct invoicing failed");
          toast.success(`Invoice ${json.data?.invoice_number || ""} created successfully`);
          fetchQuotations();
        } catch (err) {
          toast.error(err.message);
        } finally {
          setBusyId(null);
        }
      },
    });
  };

  const filterDefinitions = useMemo(
    () => [
      {
        key: "status",
        label: "Lifecycle Status",
        type: "select",
        options: [
          { value: "all", label: "All Statuses" },
          { value: "draft", label: "Open / Draft" },
          { value: "completed", label: "Converted / Invoiced" },
          { value: "cancelled", label: "Cancelled" },
        ],
      },
    ],
    []
  );

  const filterPresets = useMemo(
    () => [
      { id: "all", label: "All Quotations" },
      { id: "open", label: "Open Offers", filters: { status: "draft" } },
      { id: "converted", label: "Completed / Billed", filters: { status: "completed" } },
      { id: "cancelled", label: "Cancelled", filters: { status: "cancelled" } },
    ],
    []
  );

  const columns = useMemo(
    () => [
      {
        accessorKey: "invoice_number",
        size: 260,
        header: "Quotation #",
        cell: ({ row }) => {
          const q = row.original;
          const displayDocNo = q.invoice_number?.startsWith("INV-")
            ? q.invoice_number.replace(/^INV-/, "QT-")
            : q.invoice_number;

          const copyDocNo = (e) => {
            e.stopPropagation();
            navigator.clipboard.writeText(displayDocNo);
            toast.success(`Quotation # ${displayDocNo} copied`);
          };

          return (
            <div className="flex w-full min-w-0 items-center gap-2.5 py-0.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-blue-500/10 text-blue-600 dark:text-blue-400">
                <FileText className="h-4 w-4" />
              </div>

              <div className="flex min-w-0 flex-col">
                <button
                  type="button"
                  onClick={() => router.push(`/sales/quotations/${q.id}`)}
                  className="block max-w-full cursor-pointer truncate text-left text-[13px] font-semibold text-foreground transition-colors hover:text-emerald-600 dark:hover:text-emerald-400"
                  title={displayDocNo}
                >
                  {displayDocNo}
                </button>

                <div className="mt-0.5 flex min-w-0 items-center gap-1.5 text-[11px] text-muted-foreground">
                  <button
                    type="button"
                    onClick={copyDocNo}
                    className="inline-flex min-w-0 cursor-pointer items-center gap-1 truncate transition-colors hover:text-foreground"
                    title="Copy Quotation #"
                  >
                    <span>Copy</span>
                  </button>
                  {q.reference && (
                    <>
                      <span className="text-border">·</span>
                      <span className="truncate">{q.reference}</span>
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
          const q = row.original;
          return (
            <div>
              <div className="font-medium text-foreground">
                {q.customer?.name || "Walk-in Customer"}
              </div>
              {q.customer?.company_name ? (
                <div className="text-[10px] text-muted-foreground">
                  {q.customer.company_name}
                </div>
              ) : q.customer?.phone ? (
                <div className="text-[10px] text-muted-foreground">
                  {q.customer.phone}
                </div>
              ) : null}
            </div>
          );
        },
      },
      {
        accessorKey: "sale_date",
        header: "Quotation Date",
        cell: ({ row }) => {
          const date = row.original.sale_date;
          return (
            <div className="text-muted-foreground text-xs">
              {date ? format(new Date(date), "dd MMM yyyy") : "—"}
            </div>
          );
        },
      },
      {
        accessorKey: "due_date",
        header: "Valid Until",
        cell: ({ row }) => {
          const q = row.original;
          const expired = isExpired(q);
          return (
            <div className="text-xs">
              {q.due_date ? (
                <span
                  className={
                    expired
                      ? "text-amber-600 dark:text-amber-400 font-semibold"
                      : "text-muted-foreground"
                  }
                >
                  {format(new Date(q.due_date), "dd MMM yyyy")}
                </span>
              ) : (
                <span className="text-muted-foreground/60">30 Days</span>
              )}
            </div>
          );
        },
      },
      {
        id: "salesperson",
        header: "Sales Rep",
        cell: ({ row }) => {
          const q = row.original;
          const rep =
            q.cashier?.name ||
            (q.sellers && q.sellers[0]?.name) ||
            "Sales Team";
          return (
            <div className="text-muted-foreground text-xs flex items-center gap-1">
              <User className="w-3 h-3 text-muted-foreground/60" />
              <span>{rep}</span>
            </div>
          );
        },
      },
      {
        id: "status",
        header: "Status",
        cell: ({ row }) => <StateBadge quotation={row.original} />,
      },
      {
        accessorKey: "payable_amount",
        header: () => <div className="text-right">Total Amount</div>,
        cell: ({ row }) => {
          const q = row.original;
          return (
            <div className="text-right font-semibold text-foreground text-xs">
              {formatCurrency(Number(q.payable_amount || q.total_amount || 0))}
            </div>
          );
        },
      },
      {
        id: "actions",
        header: () => <div className="text-right">Actions</div>,
        cell: ({ row }) => {
          const q = row.original;
          const state = stateOf(q);
          const isBusy = busyId === q.id;

          return (
            <div
              className="flex items-center justify-end gap-1.5"
              onClick={(e) => e.stopPropagation()}
            >
              <Button
                size="sm"
                variant="ghost"
                className="h-7 w-7 p-0 hover:bg-muted text-muted-foreground hover:text-foreground"
                title="View Quotation"
                onClick={() => router.push(`/sales/quotations/${q.id}`)}
              >
                <Eye className="w-3.5 h-3.5" />
              </Button>

              {state === "open" && (
                <>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleConvertToSO(q)}
                    disabled={isBusy}
                    className="h-7 text-[11px] font-medium border-emerald-500/30 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10 gap-1 px-2"
                    title="Confirm offer as Sales Order"
                  >
                    {isBusy ? (
                      <RefreshCw className="w-3 h-3 animate-spin" />
                    ) : (
                      <ClipboardList className="w-3 h-3" />
                    )}
                    <span>To Order</span>
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handleConvertToInvoice(q)}
                    disabled={isBusy}
                    className="h-7 text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-500/10 gap-1 px-2"
                    title="Direct Invoice"
                  >
                    <Receipt className="w-3 h-3" />
                    <span className="hidden xl:inline">Invoice</span>
                  </Button>
                </>
              )}
            </div>
          );
        },
      },
    ],
    [busyId, formatCurrency, router]
  );

  return (
    <>
      <ResourceManagementLayout
        data={quotations}
        columns={columns}
        isLoading={loading}
        storageKey="quotations_table"
        headerTitle={
          <PageHeader
            title="Sales Quotations"
            icon={FileText}
            iconBg="bg-blue-500/10 dark:bg-blue-500/20 border-blue-500/20"
            iconColor="text-blue-600 dark:text-blue-400"
          />
        }
        searchPlaceholder="Search quotation #, customer, phone..."
        searchColumn="invoice_number"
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
        onRowClick={(row) => router.push(`/sales/quotations/${row.id}`)}
        extraActions={
          <>
            <Button
              onClick={fetchQuotations}
              variant="outline"
              size="sm"
              className="h-8 gap-1.5 text-xs font-medium border-border/70"
              title="Refresh Quotations"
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
                <span>New Quotation</span>
              </Button>
            )}
          </>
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
