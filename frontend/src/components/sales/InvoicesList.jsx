"use client";

import React, { useMemo, useState, useEffect, useCallback } from "react";
import { format } from "date-fns";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  Receipt,
  Plus,
  RefreshCw,
  Eye,
  CheckCircle2,
  Printer,
  Wallet,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  DollarSign,
  TrendingUp,
  CreditCard,
  Copy,
} from "lucide-react";
import { toast } from "sonner";

import { ResourceManagementLayout } from "@/components/general/resource-management-layout";
import { PageHeader } from "@/components/general/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AutoFitText } from "@/components/ui/auto-fit-text";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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

const outstandingOf = (invoice) =>
  Math.max(
    0,
    Number(invoice?.payable_amount || 0) - Number(invoice?.paid_amount || 0)
  );

const isOverdue = (invoice) =>
  invoice?.payment_status !== "paid" &&
  invoice?.status !== "cancelled" &&
  invoice?.due_date &&
  new Date(`${invoice.due_date}T23:59:59`) < new Date();

const sourceOf = (invoice) => {
  if (invoice.delivery_note?.delivery_number) {
    const num = invoice.delivery_note.delivery_number;
    return num.startsWith("DN") ? num : `DN ${num}`;
  }
  if (invoice.sales_order?.order_number) {
    const num = invoice.sales_order.order_number;
    return num.startsWith("SO") ? num : `SO ${num}`;
  }
  return "Direct Invoice";
};

// --- MEMOIZED STATS COMPONENT (Matches SalesHistory.jsx pattern) ---
const StatsSection = React.memo(({ stats, isLoading }) => {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      {stats.map((card, idx) => (
        <div
          key={idx}
          className="bg-card rounded-xl p-4 sm:p-5 border border-border shadow-xs flex items-center gap-3.5 sm:gap-4 transition-all hover:shadow-md min-w-0"
        >
          <div
            className={`p-2.5 sm:p-3 rounded-xl bg-linear-to-br ${card.gradient} text-white shrink-0 flex items-center justify-center`}
          >
            <card.icon className="w-4 h-4 sm:w-5 sm:h-5 shadow-sm" />
          </div>
          <div className="flex flex-col min-w-0 flex-1 justify-center">
            <p className="text-[12px] font-medium text-muted-foreground truncate" title={card.label}>
              {card.label}
            </p>
            {isLoading ? (
              <Skeleton
                className="mt-1 h-6 sm:h-7 w-24"
                aria-label={`Loading ${card.label}`}
              />
            ) : (
              <div className="mt-1 w-full min-w-0">
                <AutoFitText maxFontSize={24} minFontSize={12}>
                  {card.value}
                </AutoFitText>
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
});
StatsSection.displayName = "StatsSection";

// --- COLUMN HEADER COMPONENT (Matches SalesHistory.jsx pattern) ---
const InvoiceColumnHeader = ({ column, title, align = "left" }) => {
  const sorted = column.getIsSorted();
  return (
    <div
      className={`flex w-full items-center ${
        align === "right"
          ? "justify-end"
          : align === "center"
          ? "justify-center"
          : "justify-start"
      }`}
    >
      <button
        type="button"
        onClick={() => column.toggleSorting(sorted === "asc")}
        className={`group/hdr -mx-1 inline-flex cursor-pointer items-center gap-1 rounded-md px-1 py-0.5 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground ${
          align === "right" ? "flex-row-reverse" : ""
        }`}
      >
        <span className="truncate">{title}</span>
        {sorted === "asc" ? (
          <ArrowUp className="h-3 w-3 shrink-0" />
        ) : sorted === "desc" ? (
          <ArrowDown className="h-3 w-3 shrink-0" />
        ) : (
          <ArrowUpDown className="h-3 w-3 shrink-0 opacity-0 transition-opacity group-hover/hdr:opacity-60" />
        )}
      </button>
    </div>
  );
};

export default function InvoicesList() {
  const router = useRouter();
  const { data: session } = useSession();
  const token = session?.accessToken || session?.user?.token;
  const { formatCurrency } = useCurrency();

  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [activePreset, setActivePreset] = useState("all");
  const [activeFilters, setActiveFilters] = useState({});
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 15,
    total: 0,
    pages: 1,
  });

  // Payment Recording Modal
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [savingPayment, setSavingPayment] = useState(false);
  const [paymentForm, setPaymentForm] = useState({
    amount: "",
    payment_method: "cash",
    transaction_reference: "",
    notes: "",
  });

  const fetchInvoices = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const defaultSources = "sales_order,delivery_note,invoice";
      const params = new URLSearchParams({
        source:
          activeFilters.source && activeFilters.source !== "all"
            ? activeFilters.source
            : defaultSources,
        page: String(pagination.page),
        size: String(pagination.limit),
      });

      if (activeFilters.payment_status && activeFilters.payment_status !== "all") {
        params.set("payment_status", activeFilters.payment_status);
      }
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
      if (!res.ok) throw new Error(json.message || "Failed to fetch invoices");

      const payload = json.data || {};
      const rows = Array.isArray(payload.data)
        ? payload.data
        : Array.isArray(payload)
        ? payload
        : [];
      setInvoices(rows);

      const pag = payload.pagination || json.pagination;
      if (pag) {
        setPagination((prev) => ({
          ...prev,
          total: pag.total ?? rows.length,
          pages:
            pag.pages ??
            Math.max(1, Math.ceil((pag.total || rows.length) / prev.limit)),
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
    activeFilters.payment_status,
    activeFilters.source,
    activeFilters.status,
    search,
  ]);

  useEffect(() => {
    fetchInvoices();
  }, [fetchInvoices]);

  const handleSearchChange = useCallback((value) => {
    setSearch(value);
    setPagination((prev) => ({ ...prev, page: 1 }));
  }, []);

  const openPayment = (invoice) => {
    setSelectedInvoice(invoice);
    const remaining = outstandingOf(invoice);
    setPaymentForm({
      amount: remaining > 0 ? String(remaining) : "",
      payment_method: "cash",
      transaction_reference: "",
      notes: "",
    });
    setPaymentOpen(true);
  };

  const submitPayment = async (e) => {
    e.preventDefault();
    if (!selectedInvoice) return;
    const amount = Number(paymentForm.amount);
    if (!amount || amount <= 0) {
      toast.error("Enter a valid payment amount greater than zero");
      return;
    }

    setSavingPayment(true);
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/sales/${selectedInvoice.id}/payments`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            amount,
            payment_method: paymentForm.payment_method,
            transaction_reference:
              paymentForm.transaction_reference || undefined,
            notes: paymentForm.notes || undefined,
          }),
        }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Failed to record payment");

      toast.success(
        `Payment recorded. Invoice is now ${String(
          json.data?.payment_status || ""
        ).replace("_", " ")}.`
      );
      setPaymentOpen(false);
      fetchInvoices();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingPayment(false);
    }
  };

  const printInvoice = (invoice) =>
    openAuthenticatedPdf({
      url: `${process.env.NEXT_PUBLIC_API_BASE_URL}/sales/invoice/${invoice.id}/pdf`,
      token,
      filename: `Invoice-${invoice.invoice_number}.pdf`,
    });

  // --- STATS CALCULATION (Matches SalesHistory.jsx pattern) ---
  const stats = useMemo(() => {
    let totalBilled = 0;
    let totalCollected = 0;
    let totalOutstanding = 0;
    let paidCount = 0;

    invoices.forEach((inv) => {
      const payable = Number(inv.payable_amount || 0);
      const paid = Number(inv.paid_amount || 0);
      const bal = Math.max(0, payable - paid);
      totalBilled += payable;
      totalCollected += paid;
      totalOutstanding += bal;
      if (inv.payment_status === "paid") {
        paidCount += 1;
      }
    });

    return [
      {
        label: "Total Invoiced",
        value: formatCurrency(totalBilled),
        icon: TrendingUp,
        gradient: "from-blue-500 to-indigo-500",
      },
      {
        label: "Total Collected",
        value: formatCurrency(totalCollected),
        icon: DollarSign,
        gradient: "from-emerald-500 to-teal-500",
      },
      {
        label: "Outstanding Balance",
        value: formatCurrency(totalOutstanding),
        icon: CreditCard,
        gradient: "from-rose-500 to-pink-500",
      },
      {
        label: "Settled Invoices",
        value: `${paidCount} of ${invoices.length}`,
        icon: Receipt,
        gradient: "from-amber-500 to-orange-500",
      },
    ];
  }, [invoices, formatCurrency]);

  const statCards = useMemo(
    () => <StatsSection stats={stats} isLoading={loading} />,
    [stats, loading]
  );

  // --- PRESET TABS ---
  const filterPresets = useMemo(
    () => [
      { id: "all", label: "All Invoices" },
      { id: "unpaid", label: "Outstanding", filters: { payment_status: "unpaid", status: "completed" } },
      { id: "partial", label: "Partially Paid", filters: { payment_status: "partially_paid", status: "completed" } },
      { id: "paid", label: "Settled in Full", filters: { payment_status: "paid", status: "completed" } },
      { id: "cancelled", label: "Cancelled", filters: { status: "cancelled" } },
    ],
    []
  );

  const handleSelectPreset = (presetId) => {
    setActivePreset(presetId);
    const preset = filterPresets.find((p) => p.id === presetId);
    if (preset?.filters) {
      setActiveFilters(preset.filters);
    } else {
      setActiveFilters({});
    }
    setPagination((prev) => ({ ...prev, page: 1 }));
  };

  // --- FILTER DEFINITIONS (Enterprise Dropdowns) ---
  const filterDefinitions = useMemo(
    () => [
      {
        key: "payment_status",
        label: "Payment Status",
        type: "select",
        options: [
          { value: "all", label: "All Statuses" },
          { value: "unpaid", label: "Unpaid (Outstanding)" },
          { value: "partially_paid", label: "Partially Paid" },
          { value: "paid", label: "Settled in Full" },
        ],
      },
      {
        key: "source",
        label: "Origin Channel",
        type: "select",
        options: [
          { value: "all", label: "All Origins" },
          { value: "sales_order", label: "Sales Order" },
          { value: "delivery_note", label: "Delivery Note" },
          { value: "invoice", label: "Direct Invoice" },
        ],
      },
      {
        key: "status",
        label: "Document Status",
        type: "select",
        options: [
          { value: "all", label: "All Document Statuses" },
          { value: "completed", label: "Active Invoices" },
          { value: "cancelled", label: "Cancelled" },
        ],
      },
    ],
    []
  );

  const updateFilter = (key, value) => {
    setActiveFilters((prev) => {
      const next = { ...prev };
      if (value === "all" || value === "" || value === undefined || value === null) {
        delete next[key];
      } else {
        next[key] = value;
      }
      return next;
    });
    setPagination((prev) => ({ ...prev, page: 1 }));
  };

  const removeFilter = (key) => {
    setActiveFilters((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
    setPagination((prev) => ({ ...prev, page: 1 }));
  };

  const handleClearFilters = () => {
    setSearch("");
    setActivePreset("all");
    setActiveFilters({});
    setPagination((prev) => ({ ...prev, page: 1 }));
  };

  // --- TABLE COLUMNS (Standard Industrial Typography matching SalesHistory.jsx) ---
  const columns = useMemo(
    () => [
      {
        accessorKey: "invoice_number",
        header: ({ column }) => (
          <InvoiceColumnHeader column={column} title="Invoice #" />
        ),
        cell: ({ row }) => {
          const inv = row.original;
          const copyDocNo = (e) => {
            e.stopPropagation();
            navigator.clipboard.writeText(inv.invoice_number);
            toast.success(`Invoice # ${inv.invoice_number} copied`);
          };

          return (
            <div className="flex min-w-0 flex-col py-0.5">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => router.push(`/sales/invoices/${inv.id}`)}
                  title={inv.invoice_number}
                  className="block max-w-full truncate text-left text-[13px] font-medium text-foreground transition-colors hover:text-emerald-600 dark:hover:text-emerald-400 cursor-pointer"
                >
                  {inv.invoice_number}
                </button>
                <button
                  type="button"
                  onClick={copyDocNo}
                  title="Copy Invoice #"
                  className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-muted-foreground/50 transition-colors hover:bg-muted hover:text-foreground"
                >
                  <Copy className="h-3 w-3" />
                </button>
              </div>
              <div className="mt-0.5 flex min-w-0 items-center gap-1.5 text-[11px] text-muted-foreground">
                <span className="truncate">{sourceOf(inv)}</span>
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: "sale_date",
        header: ({ column }) => (
          <InvoiceColumnHeader column={column} title="Date" />
        ),
        cell: ({ row }) => {
          const inv = row.original;
          const overdue = isOverdue(inv);
          return (
            <div className="flex min-w-0 flex-col py-0.5">
              <span className="truncate text-[13px] font-medium text-foreground">
                {inv.sale_date
                  ? format(new Date(inv.sale_date), "MMM dd, yyyy")
                  : "—"}
              </span>
              <span
                className={`mt-0.5 text-[11px] ${
                  overdue
                    ? "font-medium text-rose-600 dark:text-rose-400"
                    : "text-muted-foreground"
                }`}
              >
                {inv.due_date
                  ? `Due: ${format(
                      new Date(`${inv.due_date}T00:00:00`),
                      "MMM dd, yyyy"
                    )}${overdue ? " (Overdue)" : ""}`
                  : "Immediate"}
              </span>
            </div>
          );
        },
      },
      {
        id: "customer",
        header: ({ column }) => (
          <InvoiceColumnHeader column={column} title="Customer" />
        ),
        cell: ({ row }) => {
          const inv = row.original;
          const customer = inv.customer;
          return (
            <div className="flex min-w-0 flex-col py-0.5">
              <span className="block truncate text-xs text-foreground font-medium">
                {customer?.id ? (
                  <a
                    href={`/customers?customerId=${customer.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="hover:text-emerald-600 hover:underline decoration-emerald-500 font-medium transition-colors"
                  >
                    {customer.name}
                  </a>
                ) : (
                  customer?.name || "Walk-in Customer"
                )}
              </span>
              {customer?.phone && (
                <span className="mt-0.5 text-[11px] text-muted-foreground">
                  {customer.phone}
                </span>
              )}
            </div>
          );
        },
      },
      {
        accessorKey: "payment_method",
        header: "Method",
        cell: ({ row }) => (
          <StatusBadge
            value={row.getValue("payment_method") || "cash"}
            className="font-medium"
          />
        ),
      },
      {
        accessorKey: "payable_amount",
        header: () => (
          <div className="w-full text-right text-[11px] font-medium text-muted-foreground">
            Total
          </div>
        ),
        cell: ({ row }) => (
          <div className="text-right text-[13px] font-medium tabular-nums text-foreground">
            {formatCurrency(Number(row.original.payable_amount || 0))}
          </div>
        ),
      },
      {
        accessorKey: "paid_amount",
        header: () => (
          <div className="w-full text-right text-[11px] font-medium text-muted-foreground">
            Paid
          </div>
        ),
        cell: ({ row }) => (
          <div className="text-right text-[13px] font-medium tabular-nums text-emerald-600 dark:text-emerald-400">
            {formatCurrency(Number(row.original.paid_amount || 0))}
          </div>
        ),
      },
      {
        accessorKey: "balance",
        header: () => (
          <div className="w-full text-right text-[11px] font-medium text-muted-foreground">
            Balance
          </div>
        ),
        cell: ({ row }) => {
          const balance = outstandingOf(row.original);
          return (
            <div
              className={`text-right text-[13px] font-medium tabular-nums ${
                balance > 0
                  ? "text-rose-600 dark:text-rose-400 font-semibold"
                  : "text-emerald-600 dark:text-emerald-400"
              }`}
            >
              {formatCurrency(balance)}
            </div>
          );
        },
      },
      {
        accessorKey: "payment_status",
        header: ({ column }) => (
          <InvoiceColumnHeader column={column} title="Status" align="center" />
        ),
        cell: ({ row }) => {
          const inv = row.original;
          if (inv.status === "cancelled") {
            return (
              <div className="flex justify-center">
                <StatusBadge value="cancelled" className="font-medium" />
              </div>
            );
          }
          return (
            <div className="flex justify-center">
              <StatusBadge
                value={inv.payment_status}
                className="font-medium"
              />
            </div>
          );
        },
      },
      {
        id: "actions",
        header: () => <div className="text-right">Actions</div>,
        cell: ({ row }) => {
          const inv = row.original;
          const balance = outstandingOf(inv);

          return (
            <div
              className="flex items-center justify-end gap-1.5"
              onClick={(e) => e.stopPropagation()}
            >
              <Button
                size="sm"
                variant="ghost"
                onClick={() => router.push(`/sales/invoices/${inv.id}`)}
                className="h-7 w-7 p-0 hover:bg-muted text-muted-foreground hover:text-foreground"
                title="View Invoice Details"
              >
                <Eye className="w-3.5 h-3.5" />
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => printInvoice(inv)}
                className="h-7 w-7 p-0 hover:bg-muted text-muted-foreground hover:text-foreground"
                title="Print PDF"
              >
                <Printer className="w-3.5 h-3.5" />
              </Button>
              {inv.status !== "cancelled" && balance > 0 && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => openPayment(inv)}
                  className="h-7 text-[11px] font-medium border-emerald-500/30 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10 gap-1 px-2"
                >
                  <Wallet className="w-3 h-3" />
                  <span>Receive</span>
                </Button>
              )}
            </div>
          );
        },
      },
    ],
    [formatCurrency, router]
  );

  return (
    <>
      <ResourceManagementLayout
        data={invoices}
        columns={columns}
        isLoading={loading}
        keepLayoutOnLoading
        headerTitle={
          <PageHeader
            title="Invoices & Receivables"
            icon={Receipt}
          />
        }
        addButtonLabel="Create Invoice"
        onAddClick={() => router.push("/invoice-builder")}
        statCardsComponent={statCards}
        searchPlaceholder="Filter by Invoice, Customer, or Reference..."
        searchValue={search}
        onSearchChange={handleSearchChange}
        storageKey="invoices-list-columns"
        filterPresets={filterPresets}
        activePresetId={activePreset}
        onSelectPreset={handleSelectPreset}
        filterDefinitions={filterDefinitions}
        activeFilters={activeFilters}
        onFilterChange={updateFilter}
        onRemoveFilter={removeFilter}
        onClearAllFilters={handleClearFilters}
        pageCount={Math.max(1, pagination.pages)}
        totalRows={pagination.total}
        paginationState={{
          pageIndex: pagination.page - 1,
          pageSize: pagination.limit,
        }}
        onPaginationChange={(updater) => {
          if (typeof updater === "function") {
            const newState = updater({
              pageIndex: pagination.page - 1,
              pageSize: pagination.limit,
            });
            setPagination((prev) => ({
              ...prev,
              page: newState.pageIndex + 1,
              limit: newState.pageSize,
            }));
          } else if (updater) {
            setPagination((prev) => ({
              ...prev,
              page: (updater.pageIndex ?? 0) + 1,
              limit: updater.pageSize ?? prev.limit,
            }));
          }
        }}
        emptyState={{
          icon: Receipt,
          title: "No invoices found",
          description: "No sales invoices match your current filter criteria.",
        }}
      />

      {/* Payment Recording Modal */}
      <Dialog open={paymentOpen} onOpenChange={setPaymentOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold flex items-center gap-2">
              <Wallet className="w-5 h-5 text-emerald-600" />
              <span>Record Payment · {selectedInvoice?.invoice_number}</span>
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={submitPayment} className="space-y-4 py-2 text-xs">
            <div className="p-3 rounded-lg bg-muted/20 border border-border/60 flex items-center justify-between">
              <span className="text-muted-foreground font-medium">Remaining Balance:</span>
              <span className="font-bold text-rose-600 dark:text-rose-400 text-sm tabular-nums">
                {selectedInvoice
                  ? formatCurrency(outstandingOf(selectedInvoice))
                  : "0.00"}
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
                onChange={(e) =>
                  setPaymentForm({ ...paymentForm, amount: e.target.value })
                }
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
                onValueChange={(val) =>
                  setPaymentForm({ ...paymentForm, payment_method: val })
                }
              >
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="cash" className="text-xs">
                    Cash
                  </SelectItem>
                  <SelectItem value="bank_transfer" className="text-xs">
                    Bank Transfer
                  </SelectItem>
                  <SelectItem value="cheque" className="text-xs">
                    Cheque
                  </SelectItem>
                  <SelectItem value="card" className="text-xs">
                    Credit / Debit Card
                  </SelectItem>
                  <SelectItem value="online" className="text-xs">
                    Online / Payment Gateway
                  </SelectItem>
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
                onChange={(e) =>
                  setPaymentForm({
                    ...paymentForm,
                    transaction_reference: e.target.value,
                  })
                }
                className="h-9 text-xs"
                placeholder="e.g. TR-98234 or CHQ-00124"
              />
            </div>

            <div className="space-y-1.5">
              <label className="font-medium text-foreground">Notes</label>
              <Input
                type="text"
                value={paymentForm.notes}
                onChange={(e) =>
                  setPaymentForm({ ...paymentForm, notes: e.target.value })
                }
                className="h-9 text-xs"
                placeholder="Optional remarks"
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
                {savingPayment ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                )}
                <span>Confirm Payment</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
