"use client";

import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { useSession } from "next-auth/react";
import { useReactToPrint } from "react-to-print";
import { format } from "@/lib/date-utils";
import { subDays, startOfMonth, endOfMonth, startOfYear, endOfYear, startOfDay, endOfDay } from "date-fns";
import { toast } from "sonner";
import {
  ShoppingBag,
  Hash,
  User,
  RefreshCw,
  Eye,
  DollarSign,
  FileText,
  Truck,
  Package,
  Calendar as CalendarIcon,
  Printer,
  Copy,
  Check,
  X,
} from "lucide-react";

import { useAppSettings } from "@/app/hooks/useAppSettings";
import { ResourceManagementLayout } from "@/components/general/resource-management-layout";
import { PageHeader } from "@/components/general/page-header";
import { PurchaseOrderTemplate } from "@/components/Template/PurchaseOrderTemplate";
import { AutoFitText } from "@/components/ui/auto-fit-text";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

// ── Status Badge Formatter ──────────────────────────────────────────────────
const getStatusBadge = (status) => {
  const statusMap = {
    received: {
      label: "Received",
      className: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
    },
    partially_received: {
      label: "Partially Received",
      className: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20",
    },
    ordered: {
      label: "Ordered",
      className: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20",
    },
    pending: {
      label: "Pending",
      className: "bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/20",
    },
    cancelled: {
      label: "Cancelled",
      className: "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20",
    },
  };
  const s = statusMap[status?.toLowerCase()] || {
    label: status || "Unknown",
    className: "bg-muted text-muted-foreground border-border",
  };
  return (
    <Badge variant="outline" className={cn("px-2 py-0.5 rounded font-semibold text-[11px]", s.className)}>
      {s.label}
    </Badge>
  );
};

// ── Memoized Stats Section ──────────────────────────────────────────────────
const PurchaseStatsSection = React.memo(({ stats, isLoading, formatCurrency }) => {
  const cards = [
    {
      label: "Cumulative Procurement",
      value: formatCurrency(stats.totalPurchases || 0),
      icon: DollarSign,
      gradient: "from-emerald-500 to-teal-500",
    },
    {
      label: "Total Orders Filed",
      value: (stats.totalOrdersCount || 0).toLocaleString(),
      icon: FileText,
      gradient: "from-blue-500 to-indigo-500",
    },
    {
      label: "Outstanding Shipments",
      value: ((stats.statusBreakdown?.ordered || 0) + (stats.statusBreakdown?.pending || 0)).toLocaleString(),
      icon: Truck,
      gradient: "from-amber-500 to-orange-500",
    },
    {
      label: "Fulfilled Deliveries",
      value: ((stats.statusBreakdown?.received || 0) + (stats.statusBreakdown?.partially_received || 0)).toLocaleString(),
      icon: ShoppingBag,
      gradient: "from-teal-500 to-emerald-600",
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      {cards.map((card, idx) => (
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
              <Skeleton className="mt-1 h-6 sm:h-7 w-24" aria-label={`Loading ${card.label}`} />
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
PurchaseStatsSection.displayName = "PurchaseStatsSection";

// ── PO Itemized Details Sheet (Slide-over Drawer) ───────────────────────────
const PurchaseOrderDetailSheet = ({ po, open, onOpenChange, formatCurrency, onPrint }) => {
  const [copied, setCopied] = useState(false);
  if (!po) return null;

  const handleCopy = () => {
    navigator.clipboard?.writeText(po.po_number);
    setCopied(true);
    toast.success("PO Number copied to clipboard");
    setTimeout(() => setCopied(false), 2000);
  };

  const totalQtyOrdered = po.items?.reduce((sum, item) => sum + Number(item.quantity || 0), 0) || 0;
  const totalQtyReceived = po.items?.reduce((sum, item) => sum + Number(item.quantity_received || 0), 0) || 0;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="w-full! sm:max-w-xl! md:max-w-2xl! lg:max-w-4xl! flex flex-col h-full p-0 overflow-hidden border-l border-border bg-background shadow-2xl [&>button]:hidden"
      >
        {/* Header */}
        <SheetHeader className="px-6 py-4 border-b border-border bg-card shrink-0">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center justify-center shrink-0">
                <ShoppingBag className="size-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <SheetTitle className="text-base sm:text-lg font-bold text-foreground tracking-tight truncate">
                    {po.po_number}
                  </SheetTitle>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="h-6 px-1.5 rounded-md text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer border border-border hover:bg-muted text-muted-foreground transition-colors"
                    title="Copy PO Number"
                  >
                    {copied ? <Check className="size-3 text-emerald-600" /> : <Copy className="size-3" />}
                    <span>{copied ? "Copied" : "Copy"}</span>
                  </button>
                  {getStatusBadge(po.status)}
                </div>
                <SheetDescription className="text-xs text-muted-foreground mt-0.5 flex items-center gap-2">
                  <span>Ordered on {format(new Date(po.order_date || po.created_at), "dd MMM yyyy, hh:mm a")}</span>
                  {po.expected_delivery_date && (
                    <>
                      <span>•</span>
                      <span>Expected: {format(new Date(po.expected_delivery_date), "dd MMM yyyy")}</span>
                    </>
                  )}
                </SheetDescription>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => onPrint ? onPrint(po) : window.print()}
                className="gap-1.5 text-xs h-9 px-3"
              >
                <Printer className="size-3.5" />
                <span className="hidden sm:inline">Print PO</span>
              </Button>
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                className="h-9 w-9 rounded-lg border border-border bg-muted/40 hover:bg-muted text-muted-foreground hover:text-foreground flex items-center justify-center transition-colors cursor-pointer"
                title="Close (Esc)"
              >
                <X className="size-4" />
              </button>
            </div>
          </div>
        </SheetHeader>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Top 3 Info Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {/* Supplier Partner */}
            <div className="p-4 rounded-xl bg-card border border-border flex flex-col justify-between">
              <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1.5">
                Supplier Partner
              </span>
              <div>
                <p className="font-bold text-sm text-foreground">{po.supplier?.name || "Independent Supplier"}</p>
                {po.supplier?.code && (
                  <p className="text-xs text-muted-foreground mt-0.5">Code: {po.supplier.code}</p>
                )}
                {po.supplier?.phone && (
                  <p className="text-xs text-muted-foreground mt-0.5">Tel: {po.supplier.phone}</p>
                )}
                {po.supplier?.email && (
                  <p className="text-xs text-muted-foreground truncate mt-0.5">{po.supplier.email}</p>
                )}
              </div>
            </div>

            {/* Fulfillment Branch */}
            <div className="p-4 rounded-xl bg-card border border-border flex flex-col justify-between">
              <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1.5">
                Fulfillment Branch
              </span>
              <div>
                <p className="font-bold text-sm text-foreground">{po.branch?.name || "Main Warehouse"}</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Created by: <span className="font-medium text-foreground">{po.created_by_user?.name || "System Agent"}</span>
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Items Count: <span className="font-medium text-foreground">{po.items?.length || 0} SKUs</span>
                </p>
              </div>
            </div>

            {/* Procurement Value */}
            <div className="p-4 rounded-xl bg-card border border-border flex flex-col justify-between">
              <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1.5">
                Procurement Value
              </span>
              <div>
                <p className="font-bold text-xl text-emerald-600 dark:text-emerald-400 tabular-nums tracking-tight whitespace-nowrap">
                  {formatCurrency(po.total_amount || 0)}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  Delivery: <span className="font-medium text-foreground">{po.expected_delivery_date ? format(new Date(po.expected_delivery_date), "dd MMM yyyy") : "Immediate"}</span>
                </p>
              </div>
            </div>
          </div>

          {/* Itemized Table Card */}
          <div className="rounded-xl border border-border bg-card overflow-hidden">
            <div className="px-5 py-3.5 border-b border-border bg-muted/30 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Package className="size-4 text-emerald-600" />
                <h4 className="text-xs font-bold uppercase tracking-wider text-foreground">
                  Order Line Items ({po.items?.length || 0})
                </h4>
              </div>
              <span className="text-xs font-medium text-muted-foreground">
                Total Ordered: <strong className="text-foreground">{totalQtyOrdered.toFixed(2)}</strong> units
              </span>
            </div>

            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-muted/40">
                  <TableRow className="border-border hover:bg-transparent">
                    <TableHead className="py-3 px-4 text-xs font-bold text-muted-foreground min-w-[220px]">
                      Product Details
                    </TableHead>
                    <TableHead className="py-3 px-4 text-xs font-bold text-muted-foreground min-w-[120px]">
                      Code / SKU
                    </TableHead>
                    <TableHead className="py-3 px-4 text-xs font-bold text-muted-foreground text-center min-w-[100px]">
                      Qty Ordered
                    </TableHead>
                    <TableHead className="py-3 px-4 text-xs font-bold text-muted-foreground text-center min-w-[100px]">
                      Qty Received
                    </TableHead>
                    <TableHead className="py-3 px-4 text-xs font-bold text-muted-foreground text-right min-w-[120px]">
                      Unit Cost
                    </TableHead>
                    <TableHead className="py-3 px-5 text-xs font-bold text-muted-foreground text-right min-w-[130px]">
                      Subtotal
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="divide-y divide-border">
                  {po.items && po.items.length > 0 ? (
                    po.items.map((item, idx) => (
                      <TableRow key={item.id || idx} className="border-border hover:bg-muted/15">
                        <TableCell className="py-3 px-4">
                          <div className="flex flex-col">
                            <span className="text-xs font-semibold text-foreground">
                              {item.product?.name || "Unknown Product"}
                            </span>
                            {item.variant?.name && (
                              <span className="text-[11px] text-muted-foreground mt-0.5">
                                Variant: {item.variant.name}
                              </span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="py-3 px-4 text-xs font-mono text-muted-foreground">
                          {item.variant?.sku || item.product?.code || "-"}
                        </TableCell>
                        <TableCell className="py-3 px-4 text-center text-xs font-semibold tabular-nums text-foreground">
                          {Number(item.quantity).toFixed(2)}
                        </TableCell>
                        <TableCell className="py-3 px-4 text-center text-xs font-semibold tabular-nums">
                          <span className={cn(
                            Number(item.quantity_received) >= Number(item.quantity)
                              ? "text-emerald-600 dark:text-emerald-400"
                              : Number(item.quantity_received) > 0
                              ? "text-amber-600 dark:text-amber-400"
                              : "text-muted-foreground"
                          )}>
                            {Number(item.quantity_received || 0).toFixed(2)}
                          </span>
                        </TableCell>
                        <TableCell className="py-3 px-4 text-right text-xs font-semibold tabular-nums text-foreground">
                          {formatCurrency(item.unit_cost || 0)}
                        </TableCell>
                        <TableCell className="py-3 px-5 text-right text-xs font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                          {formatCurrency(item.total_amount || (Number(item.quantity) * Number(item.unit_cost)) || 0)}
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-8 text-xs text-muted-foreground italic">
                        No product line items found for this purchase order.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>

            {/* Table Footer Totals */}
            <div className="px-5 py-3 border-t border-border bg-muted/20 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-4 text-muted-foreground">
                <span>Total Items: <strong className="text-foreground">{po.items?.length || 0}</strong></span>
                <span>•</span>
                <span>Total Ordered: <strong className="text-foreground">{totalQtyOrdered.toFixed(2)}</strong></span>
                <span>•</span>
                <span>Total Received: <strong className="text-foreground">{totalQtyReceived.toFixed(2)}</strong></span>
              </div>
              <div className="flex items-center gap-2 text-sm font-bold">
                <span className="text-muted-foreground">Grand Total:</span>
                <span className="text-emerald-600 dark:text-emerald-400 tabular-nums text-base">
                  {formatCurrency(po.total_amount || 0)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
};

// ── Main Page Component ─────────────────────────────────────────────────────
export default function PurchaseHistoryReportPage() {
  const { data: session } = useSession();
  const { formatCurrency } = useAppSettings();

  // Data & loading states
  const [data, setData] = useState([]);
  const [stats, setStats] = useState({
    totalPurchases: 0,
    totalOrdersCount: 0,
    statusBreakdown: {},
  });
  const [isLoading, setIsLoading] = useState(true);

  // Aux state for filters
  const [suppliers, setSuppliers] = useState([]);
  const [branches, setBranches] = useState([]);

  // Selected PO for detail view
  const [selectedPO, setSelectedPO] = useState(null);
  const [printingPO, setPrintingPO] = useState(null);
  const printRef = useRef(null);

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: `Purchase_Order_${printingPO?.po_number || selectedPO?.po_number || "Document"}`,
  });

  const handlePrintPO = useCallback((po) => {
    setPrintingPO(po);
    setTimeout(() => {
      handlePrint();
    }, 150);
  }, [handlePrint]);

  // Search & Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [activePreset, setActivePreset] = useState("all");
  const [dateRange, setDateRange] = useState({ from: undefined, to: undefined });
  const [internalDate, setInternalDate] = useState({ from: undefined, to: undefined });
  const [customFilters, setCustomFilters] = useState({});
  const [addedFilters, setAddedFilters] = useState({});

  // Pagination (0-indexed for DataTable compatibility)
  const [pagination, setPagination] = useState({
    pageIndex: 0,
    pageSize: 15,
  });
  const [totalRecords, setTotalRecords] = useState(0);

  // Load auxiliary lists (suppliers & branches)
  const loadAuxiliaryData = useCallback(async () => {
    if (!session?.accessToken) return;
    try {
      const [suppliersRes, branchesRes] = await Promise.all([
        fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/suppliers/active/list`, {
          headers: { Authorization: `Bearer ${session.accessToken}` },
        }),
        fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/branches/active/list`, {
          headers: { Authorization: `Bearer ${session.accessToken}` },
        }),
      ]);

      if (suppliersRes.ok) {
        const res = await suppliersRes.json();
        if (res.status === "success") setSuppliers(res.data || []);
      }
      if (branchesRes.ok) {
        const res = await branchesRes.json();
        if (res.status === "success") setBranches(res.data || []);
      }
    } catch (err) {
      console.error("Failed to load auxiliary filter options:", err);
    }
  }, [session?.accessToken]);

  // Main fetch function
  const fetchReport = useCallback(async () => {
    if (!session?.accessToken) return;
    setIsLoading(true);
    try {
      const statusFilter = activePreset !== "all" ? activePreset : (customFilters.status || "all");

      const params = new URLSearchParams({
        page: String(pagination.pageIndex + 1),
        limit: String(pagination.pageSize),
        supplier_id: customFilters.supplier_id || "all",
        branch_id: customFilters.branch_id || "all",
        status: statusFilter,
        product_search: customFilters.product_search || "",
        start_date: dateRange.from ? format(dateRange.from, "yyyy-MM-dd") : "",
        end_date: dateRange.to ? format(dateRange.to, "yyyy-MM-dd") : "",
        search: searchQuery.trim(),
      });

      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/reports/purchase/history?${params.toString()}`,
        {
          headers: { Authorization: `Bearer ${session.accessToken}` },
        }
      );

      if (!response.ok) throw new Error("Failed to fetch purchase history report");

      const result = await response.json();
      if (result.status === "success") {
        setData(result.data.data || []);
        setStats(
          result.data.stats || {
            totalPurchases: 0,
            totalOrdersCount: 0,
            statusBreakdown: {},
          }
        );
        setTotalRecords(result.data.pagination?.total || 0);
      }
    } catch (err) {
      console.error(err);
      toast.error("Failed to load purchase history report");
    } finally {
      setIsLoading(false);
    }
  }, [
    session?.accessToken,
    pagination.pageIndex,
    pagination.pageSize,
    customFilters,
    activePreset,
    dateRange,
    searchQuery,
  ]);

  useEffect(() => {
    loadAuxiliaryData();
  }, [loadAuxiliaryData]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  // Date shortcut helper
  const setDateShortcut = useCallback((preset) => {
    const today = new Date();
    let range = { from: today, to: today };
    switch (preset) {
      case "today":
        range = { from: startOfDay(today), to: endOfDay(today) };
        break;
      case "yesterday":
        const yesterday = subDays(today, 1);
        range = { from: startOfDay(yesterday), to: endOfDay(yesterday) };
        break;
      case "last7":
        range = { from: startOfDay(subDays(today, 7)), to: endOfDay(today) };
        break;
      case "last30":
        range = { from: startOfDay(subDays(today, 30)), to: endOfDay(today) };
        break;
      case "thisMonth":
        range = { from: startOfMonth(today), to: endOfMonth(today) };
        break;
      case "thisYear":
        range = { from: startOfYear(today), to: endOfYear(today) };
        break;
      case "allTime":
        range = { from: undefined, to: undefined };
        break;
      default:
        break;
    }
    setInternalDate(range);
    setDateRange(range);
    setPagination((p) => ({ ...p, pageIndex: 0 }));
  }, []);

  // Filter Presets (Tabs)
  const filterPresets = useMemo(() => [
    { id: "all", label: "All Orders" },
    { id: "received", label: "Received", filters: { status: "received" } },
    { id: "partially_received", label: "Partially Received", filters: { status: "partially_received" } },
    { id: "ordered", label: "Ordered", filters: { status: "ordered" } },
    { id: "pending", label: "Pending", filters: { status: "pending" } },
    { id: "cancelled", label: "Cancelled", filters: { status: "cancelled" } },
  ], []);

  // Filter Definitions (Faceted Dropdowns)
  const filterDefinitions = useMemo(() => [
    {
      key: "date_range",
      label: "Time Period",
      type: "custom",
      contentClassName: "w-auto max-w-[calc(100vw-2rem)]",
      getSummary: (range) =>
        range?.from && range?.to
          ? `${format(range.from, "MMM dd, yyyy")} – ${format(range.to, "MMM dd, yyyy")}`
          : "All Time",
      renderContent: ({ onChange }) => (
        <div className="flex flex-col sm:flex-row">
          <div className="flex flex-row sm:flex-col gap-1 border-b sm:border-b-0 sm:border-r border-border p-2 overflow-x-auto">
            {[
              ["today", "Today"],
              ["yesterday", "Yesterday"],
              ["last7", "Last 7 Days"],
              ["last30", "Last 30 Days"],
              ["thisMonth", "This Month"],
              ["thisYear", "This Year"],
              ["allTime", "All Time"],
            ].map(([preset, label]) => (
              <Button
                key={preset}
                variant="ghost"
                size="sm"
                className="justify-start text-xs h-8 shrink-0"
                onClick={() => {
                  setDateShortcut(preset);
                  setAddedFilters((prev) => ({ ...prev, date_range: "" }));
                }}
              >
                {label}
              </Button>
            ))}
          </div>
          <Calendar
            mode="range"
            captionLayout="dropdown-buttons"
            fromYear={2015}
            toYear={new Date().getFullYear() + 10}
            selected={internalDate}
            onSelect={(range) => {
              setInternalDate(range);
              if (range?.from && range?.to) {
                onChange(range);
                setDateRange(range);
              } else if (!range) {
                onChange({ from: undefined, to: undefined });
                setDateRange({ from: undefined, to: undefined });
              }
              setPagination((p) => ({ ...p, pageIndex: 0 }));
            }}
            numberOfMonths={2}
            className="p-3"
          />
        </div>
      ),
    },
    {
      key: "supplier_id",
      label: "Supplier",
      type: "select",
      options: [
        { value: "all", label: "All Suppliers" },
        ...suppliers.map((s) => ({
          value: s.id,
          label: `${s.name}${s.code ? ` (${s.code})` : ""}`,
        })),
      ],
    },
    {
      key: "branch_id",
      label: "Branch",
      type: "select",
      options: [
        { value: "all", label: "All Branches" },
        ...branches.map((b) => ({
          value: b.id,
          label: b.name,
        })),
      ],
    },
    {
      key: "product_search",
      label: "Product (Name / SKU)",
      type: "text",
      placeholder: "Search product name, code or SKU...",
    },
  ], [suppliers, branches, internalDate, setDateShortcut]);

  // Combined Active Filters
  const activeFilters = useMemo(() => ({
    ...addedFilters,
    ...(dateRange?.from && dateRange?.to ? { date_range: dateRange } : {}),
    ...(customFilters.supplier_id && customFilters.supplier_id !== "all" ? { supplier_id: customFilters.supplier_id } : {}),
    ...(customFilters.branch_id && customFilters.branch_id !== "all" ? { branch_id: customFilters.branch_id } : {}),
    ...(customFilters.product_search ? { product_search: customFilters.product_search } : {}),
  }), [addedFilters, dateRange, customFilters]);

  const handleFilterChange = useCallback((key, value) => {
    if (key === "date_range") {
      setDateRange(value || { from: undefined, to: undefined });
    } else {
      setCustomFilters((prev) => ({ ...prev, [key]: value }));
    }
    setAddedFilters((prev) => ({ ...prev, [key]: value }));
    setPagination((p) => ({ ...p, pageIndex: 0 }));
  }, []);

  const handleRemoveFilter = useCallback((key) => {
    if (key === "date_range") {
      setDateRange({ from: undefined, to: undefined });
      setInternalDate({ from: undefined, to: undefined });
    } else {
      setCustomFilters((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
    setAddedFilters((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
    setPagination((p) => ({ ...p, pageIndex: 0 }));
  }, []);

  const handleClearAllFilters = useCallback(() => {
    setSearchQuery("");
    setActivePreset("all");
    setDateRange({ from: undefined, to: undefined });
    setInternalDate({ from: undefined, to: undefined });
    setCustomFilters({});
    setAddedFilters({});
    setPagination((p) => ({ ...p, pageIndex: 0 }));
  }, []);

  const handleSelectPreset = useCallback((presetId) => {
    setActivePreset(presetId);
    setPagination((p) => ({ ...p, pageIndex: 0 }));
  }, []);

  const handleSearchChange = useCallback((val) => {
    setSearchQuery(val);
    setPagination((p) => ({ ...p, pageIndex: 0 }));
  }, []);

  const isFiltered = Boolean(
    searchQuery.trim() !== "" ||
    activePreset !== "all" ||
    (dateRange?.from && dateRange?.to) ||
    (customFilters.supplier_id && customFilters.supplier_id !== "all") ||
    (customFilters.branch_id && customFilters.branch_id !== "all") ||
    customFilters.product_search
  );

  // Export dataset
  const exportData = useMemo(() => {
    return data.map((item) => ({
      "PO Number": item.po_number,
      "Order Date": item.order_date ? format(new Date(item.order_date), "yyyy-MM-dd") : "-",
      "Expected Delivery": item.expected_delivery_date ? format(new Date(item.expected_delivery_date), "yyyy-MM-dd") : "-",
      Supplier: item.supplier?.name || "Independent",
      "Supplier Code": item.supplier?.code || "-",
      Branch: item.branch?.name || "-",
      "Total Amount": item.total_amount || 0,
      Status: item.status?.toUpperCase() || "PENDING",
      "Items Count": item.items?.length || 0,
      "Created By": item.created_by_user?.name || "System Agent",
    }));
  }, [data]);

  // Columns definition
  const columns = useMemo(() => [
    {
      accessorKey: "po_number",
      header: "PO Number / Agent",
      size: 200,
      cell: ({ row }) => {
        const po = row.original;
        return (
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-muted text-muted-foreground border border-border/60 shrink-0">
              <Hash className="size-4" />
            </div>
            <div className="min-w-0 flex-1">
              <button
                type="button"
                onClick={() => setSelectedPO(po)}
                className="font-semibold text-xs text-foreground hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors truncate block text-left cursor-pointer"
                title={po.po_number}
              >
                {po.po_number}
              </button>
              <p className="text-[10px] text-muted-foreground flex items-center gap-1 truncate mt-0.5">
                <User className="size-2.5 shrink-0" />
                {po.created_by_user?.name || "System Agent"}
              </p>
            </div>
          </div>
        );
      },
    },
    {
      accessorKey: "order_date",
      header: "Order Date",
      size: 150,
      cell: ({ row }) => {
        const dateVal = row.original.order_date || row.original.created_at;
        if (!dateVal) return <span className="text-muted-foreground text-xs">-</span>;
        return (
          <div className="flex flex-col">
            <span className="text-xs font-medium text-foreground">
              {format(new Date(dateVal), "dd MMM yyyy")}
            </span>
            <span className="text-[10px] text-muted-foreground">
              {format(new Date(dateVal), "hh:mm a")}
            </span>
          </div>
        );
      },
    },
    {
      accessorKey: "supplier",
      header: "Supplier Partner",
      size: 210,
      cell: ({ row }) => {
        const s = row.original.supplier;
        return (
          <div className="flex flex-col min-w-0">
            <span className="text-xs font-semibold text-foreground truncate" title={s?.name || "Independent"}>
              {s?.name || "Independent Supplier"}
            </span>
            <span className="text-[10px] text-muted-foreground truncate mt-0.5">
              {s?.phone ? `Tel: ${s.phone}` : s?.code ? `Code: ${s.code}` : "No phone registered"}
            </span>
          </div>
        );
      },
    },
    {
      accessorKey: "branch",
      header: "Fulfillment Branch",
      size: 170,
      cell: ({ row }) => {
        const b = row.original.branch;
        return (
          <span className="text-xs font-medium text-foreground truncate block" title={b?.name || "Main Warehouse"}>
            {b?.name || "Main Warehouse"}
          </span>
        );
      },
    },
    {
      accessorKey: "items_count",
      header: "Items Order Count",
      size: 130,
      cell: ({ row }) => {
        const count = row.original.items?.length || 0;
        return (
          <Badge variant="outline" className="text-[11px] font-semibold bg-muted/40 border-border">
            {count} <span className="ml-1 text-[10px] text-muted-foreground uppercase">SKUs</span>
          </Badge>
        );
      },
    },
    {
      accessorKey: "status",
      header: "Fulfillment Status",
      size: 150,
      cell: ({ row }) => getStatusBadge(row.original.status),
    },
    {
      accessorKey: "total_amount",
      header: "Grand Total",
      size: 160,
      cell: ({ row }) => (
        <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
          {formatCurrency(row.original.total_amount || 0)}
        </span>
      ),
    },
    {
      id: "actions",
      header: "",
      size: 110,
      cell: ({ row }) => (
        <div className="flex items-center justify-end gap-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              handlePrintPO(row.original);
            }}
            className="h-8 px-2 text-xs gap-1 hover:text-emerald-600 transition-colors"
            title="Print Purchase Order"
          >
            <Printer className="size-3.5" />
            <span className="hidden sm:inline">Print</span>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              setSelectedPO(row.original);
            }}
            className="h-8 px-2 text-xs gap-1 hover:text-emerald-600 transition-colors"
          >
            <Eye className="size-3.5" />
            <span>View</span>
          </Button>
        </div>
      ),
    },
  ], [formatCurrency, handlePrintPO]);

  const statCards = useMemo(() => (
    <PurchaseStatsSection stats={stats} isLoading={isLoading} formatCurrency={formatCurrency} />
  ), [stats, isLoading, formatCurrency]);

  const totalPages = Math.ceil(totalRecords / pagination.pageSize) || 1;

  return (
    <>
      <ResourceManagementLayout
        data={data}
        columns={columns}
        isLoading={isLoading}
        keepLayoutOnLoading
        headerTitle={
          <PageHeader
            title="Purchase History Report"
            icon={ShoppingBag}
          />
        }
        statCardsComponent={statCards}
        searchPlaceholder="Filter by PO number..."
        searchColumn="po_number"
        searchValue={searchQuery}
        onSearchChange={handleSearchChange}
        filterPresets={filterPresets}
        activePresetId={activePreset}
        onSelectPreset={handleSelectPreset}
        filterDefinitions={filterDefinitions}
        activeFilters={activeFilters}
        onFilterChange={handleFilterChange}
        onRemoveFilter={handleRemoveFilter}
        onClearAllFilters={handleClearAllFilters}
        isFiltered={isFiltered}
        storageKey="purchase-history-report-columns-v2"
        pageCount={totalPages}
        totalRows={totalRecords}
        paginationState={pagination}
        onPaginationChange={setPagination}
        exportData={exportData}
        exportFileName={`Purchase_History_Report_${format(new Date(), "yyyyMMdd")}`}
        onRowClick={(po) => setSelectedPO(po)}
        showPrint={true}
        onPrint={() => window.print()}
        extraActions={
          <Button
            variant="outline"
            size="icon"
            onClick={fetchReport}
            className="h-9 w-9 p-0 border-border hover:border-emerald-200 hover:bg-emerald-50 text-emerald-600 bg-transparent rounded-lg"
            disabled={isLoading}
            title="Refresh Report"
          >
            <RefreshCw className={cn("size-3.5", isLoading && "animate-spin")} />
          </Button>
        }
      />

      {/* Itemized Purchase Order Detail Sheet (Slide-over Drawer) */}
      <PurchaseOrderDetailSheet
        po={selectedPO}
        open={Boolean(selectedPO)}
        onOpenChange={(open) => !open && setSelectedPO(null)}
        formatCurrency={formatCurrency}
        onPrint={handlePrintPO}
      />

      {/* Offscreen Professional A4 Print Template for PO */}
      <div style={{ display: "none" }}>
        <PurchaseOrderTemplate ref={printRef} data={printingPO || selectedPO} />
      </div>
    </>
  );
}
