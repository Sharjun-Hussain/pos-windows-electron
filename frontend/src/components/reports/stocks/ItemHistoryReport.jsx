"use client";
import { PageHeader } from '@/components/general/page-header';

import {
  endOfMonth,
  endOfYear,
  startOfMonth,
  startOfYear,
  subDays,
  subMonths,
  subYears,
} from "date-fns";
import {
  ArrowDown,
  ArrowUp,
  CalendarDays,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Columns3,
  History,
  Info,
  LayoutGrid,
  Package,
  Printer,
  Search,
  Settings2,
  Wrench,
  X,
  RefreshCw,
} from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useReactToPrint } from "react-to-print";
import { toast } from "sonner";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { DataActions } from "@/components/general/DataActions";
import StockTransferDetails from "@/components/inventory/StockTransferDetails";
import { ItemHistoryPrintTemplate } from "@/components/Template/stocks/ItemHistoryPrintTemplate";
import { ItemHistoryReportPrintTemplate } from "@/components/Template/stocks/ItemHistoryReportPrintTemplate";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { format } from "@/lib/date-utils";
import { exportToCSV, exportToExcel } from "@/lib/exportUtils";
import { cn } from "@/lib/utils";

const DATE_PRESETS = [
  { label: "Today", getValue: () => ({ from: new Date(), to: new Date() }) },
  {
    label: "Yesterday",
    getValue: () => ({
      from: subDays(new Date(), 1),
      to: subDays(new Date(), 1),
    }),
  },
  {
    label: "Last 7 Days",
    getValue: () => ({ from: subDays(new Date(), 7), to: new Date() }),
  },
  {
    label: "Last 30 Days",
    getValue: () => ({ from: subDays(new Date(), 30), to: new Date() }),
  },
  {
    label: "This Month",
    getValue: () => ({
      from: startOfMonth(new Date()),
      to: endOfMonth(new Date()),
    }),
  },
  {
    label: "Last Month",
    getValue: () => ({
      from: startOfMonth(subMonths(new Date(), 1)),
      to: endOfMonth(subMonths(new Date(), 1)),
    }),
  },
  {
    label: "This Year",
    getValue: () => ({ from: startOfYear(new Date()), to: new Date() }),
  },
  {
    label: "Last Year",
    getValue: () => ({
      from: startOfYear(subYears(new Date(), 1)),
      to: endOfYear(subYears(new Date(), 1)),
    }),
  },
];

const TYPE_META = {
  opening: {
    label: "Opening Stock",
    color:
      "bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300 border-sky-200 dark:border-sky-500/30",
  },
  grn: {
    label: "GRN Received",
    color:
      "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30",
  },
  adjustment: {
    label: "Manual Adjustment",
    color:
      "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300 border-amber-200 dark:border-amber-500/30",
  },
  sale: {
    label: "Sale",
    color:
      "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300 border-rose-200 dark:border-rose-500/30",
  },
  wastage: {
    label: "Wastage",
    color:
      "bg-orange-100 text-orange-700 dark:bg-orange-500/15 dark:text-orange-300 border-orange-200 dark:border-orange-500/30",
  },
  transfer: {
    label: "Stock Transfer",
    color:
      "bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300 border-violet-200 dark:border-violet-500/30",
  },
  sale_return: {
    label: "Sale Return",
    color:
      "bg-teal-100 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300 border-teal-200 dark:border-teal-500/30",
  },
  purchase_return: {
    label: "Purchase Return",
    color:
      "bg-pink-100 text-pink-700 dark:bg-pink-500/15 dark:text-pink-300 border-pink-200 dark:border-pink-500/30",
  },
};

const fmtNum = (n) => {
  if (n === null || n === undefined || Number.isNaN(n)) return "0";
  return Number(n.toFixed(2)).toLocaleString();
};

// Shared per-period movement lines (positive qty only), used by both the
// hover tooltips and the click breakdown popover.
const movementLines = (bucket) => {
  if (!bucket) return [];
  return [
    { label: "Opening", qty: bucket.in.opening, dir: "in" },
    { label: "GRN Received", qty: bucket.in.grn, dir: "in" },
    { label: "Manual Adj In", qty: bucket.in.adjustment, dir: "in" },
    { label: "Transfer In", qty: bucket.in.transfer, dir: "in" },
    { label: "Sale Return", qty: bucket.in.sale_return, dir: "in" },
    { label: "Sale", qty: bucket.out.sale, dir: "out" },
    { label: "Manual Adj Out", qty: bucket.out.adjustment, dir: "out" },
    { label: "Transfer Out", qty: bucket.out.transfer, dir: "out" },
    { label: "Wastage", qty: bucket.out.wastage, dir: "out" },
    { label: "Purchase Return", qty: bucket.out.purchase_return, dir: "out" },
  ].filter((l) => l.qty > 0);
};

const totalInLines = (item) => {
  const t = item.totals || {};
  return [
    { label: "Opening Stock", qty: t.opening_in || 0 },
    { label: "GRN Received", qty: t.grn_in || 0 },
    { label: "Manual Adjustments In", qty: t.adjustment_in || 0 },
    { label: "Transfers In", qty: t.transfer_in || 0 },
    { label: "Sale Returns", qty: t.sale_return_in || 0 },
  ].filter((l) => l.qty > 0);
};

const totalOutLines = (item) => {
  const t = item.totals || {};
  return [
    { label: "Sales", qty: t.sale_out || 0 },
    { label: "Manual Adjustments Out", qty: t.adjustment_out || 0 },
    { label: "Transfers Out", qty: t.transfer_out || 0 },
    { label: "Wastage", qty: t.wastage_out || 0 },
    { label: "Purchase Returns", qty: t.purchase_return_out || 0 },
  ].filter((l) => l.qty > 0);
};

// Hover tooltip content block: title + per-source quantity lines + optional footer.
function TipBody({
  title,
  subtitle,
  lines,
  unit,
  total,
  totalLabel,
  emptyText = "No movement of this kind recorded.",
}) {
  return (
    <div className="space-y-1">
      <div className="text-[11px] font-bold text-foreground">{title}</div>
      {subtitle && (
        <div className="text-[10px] text-muted-foreground -mt-0.5">
          {subtitle}
        </div>
      )}
      {lines.length > 0 ? (
        lines.map((l) => (
          <div
            key={l.label}
            className="flex items-center justify-between gap-4 text-[11px]"
          >
            <span className="text-muted-foreground">{l.label}</span>
            <span
              className={cn(
                "font-bold font-mono",
                l.dir === "out" || l.negative
                  ? "text-rose-600 dark:text-rose-400"
                  : "text-emerald-600 dark:text-emerald-400",
              )}
            >
              {l.dir === "out" || l.negative ? "−" : "+"}
              {fmtNum(l.qty)}{" "}
              <span className="font-sans font-normal opacity-70">{unit}</span>
            </span>
          </div>
        ))
      ) : emptyText ? (
        <div className="text-[11px] text-muted-foreground">{emptyText}</div>
      ) : null}
      {total !== undefined && (
        <div className="pt-1 mt-1 border-t border-border flex items-center justify-between text-[11px] font-bold">
          <span className="text-muted-foreground">{totalLabel}</span>
          <span className="font-mono">
            {fmtNum(total)}{" "}
            <span className="font-sans font-normal">{unit}</span>
          </span>
        </div>
      )}
    </div>
  );
}

// Wraps any element so hovering it shows a descriptive tooltip.
function HoverTip({ children, tip, side = "top" }) {
  if (!tip) return children;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent
        side={side}
        className="max-w-[280px] border-border shadow-xl"
      >
        {tip}
      </TooltipContent>
    </Tooltip>
  );
}

// Builds flat CSV/Excel rows for a list of history items (shared by
// page export and full export).
function buildExportRows(items, periods) {
  return (items || []).map((item) => {
    const row = {
      "Item Code": item.code,
      Barcode: item.barcode || "-",
      "Item Name": item.name,
      Brand: item.brand?.name || "-",
      Category: item.main_category?.name || "-",
      "Sub Category": item.sub_category?.name || "-",
      "Opening Qty": item.opening ? fmtNum(item.opening.quantity) : "",
      "Opening Date": item.opening
        ? format(new Date(item.opening.date), "yyyy-MM-dd")
        : "",
    };

    periods.forEach((p) => {
      const bucket = item.history[p];
      const unit = item.unit?.short_name || "";
      const inQty = bucket
        ? fmtNum(
            bucket.in.opening +
              bucket.in.grn +
              bucket.in.adjustment +
              bucket.in.transfer +
              bucket.in.sale_return,
          )
        : 0;
      const outQty = bucket
        ? fmtNum(
            bucket.out.sale +
              bucket.out.adjustment +
              bucket.out.transfer +
              bucket.out.wastage +
              bucket.out.purchase_return,
          )
        : 0;
      row[`${p} In`] = `${inQty} ${unit}`.trim();
      row[`${p} Out`] = `${outQty} ${unit}`.trim();
      if (bucket?.has_adjustment) row[`${p} Manual Adj`] = "Yes";
    });

    row["Total In"] = fmtNum(item.totals?.total_in);
    row["Total Out"] = fmtNum(item.totals?.total_out);
    row["Manual Adjustments"] = fmtNum(
      (item.totals?.adjustment_in || 0) + (item.totals?.adjustment_out || 0),
    );
    row["Current Stock"] = fmtNum(item.current_stock ?? 0);
    return row;
  });
}

// ── Pagination (same pattern as the other stock reports: 0-indexed pages,
// first/last jumps, sliding 5-number window, hidden on a single page) ──
function PaginationControls({
  currentPage,
  totalPages,
  onPageChange,
  pageSize,
  onPageSizeChange,
}) {
  // Same look as the other report pages, but always rendered — on a single
  // page the buttons simply sit disabled instead of the bar disappearing.
  const canPrev = currentPage > 0;
  const canNext = currentPage < totalPages - 1;

  return (
    <div className="flex items-center justify-between px-4 py-3 border-t border-border bg-muted/30">
      <div className="flex items-center gap-2">
        <p className="text-sm text-muted-foreground">
          Page {currentPage + 1} of {totalPages}
        </p>
        <Select
          value={String(pageSize)}
          onValueChange={(v) => onPageSizeChange(Number(v))}
        >
          <SelectTrigger className="h-8 w-[70px] text-xs border-border rounded-md">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {[10, 20, 30, 40, 50].map((s) => (
              <SelectItem key={s} value={String(s)}>
                {s}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-sm text-muted-foreground">per page</p>
      </div>
      <div className="flex items-center gap-1">
        <Button
          variant="outline"
          size="icon"
          className="h-8 w-8 border-border rounded-md"
          onClick={() => onPageChange(0)}
          disabled={!canPrev}
          aria-label="First page"
        >
          <ChevronsLeft className="h-4 w-4" />
        </Button>
        <Button
          variant="outline"
          size="icon"
          className="h-8 w-8 border-border rounded-md"
          onClick={() => onPageChange(currentPage - 1)}
          disabled={!canPrev}
          aria-label="Previous page"
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <div className="flex items-center gap-1 mx-1">
          {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
            const p =
              totalPages <= 5
                ? i
                : currentPage <= 2
                  ? i
                  : currentPage >= totalPages - 2
                    ? totalPages - 5 + i
                    : currentPage - 2 + i;
            if (p >= 0 && p < totalPages)
              return (
                <Button
                  key={p}
                  variant={currentPage === p ? "default" : "outline"}
                  size="icon"
                  className={cn(
                    "h-8 w-8 rounded-md",
                    currentPage === p
                      ? "bg-emerald-600 hover:bg-emerald-700"
                      : "border-border",
                  )}
                  onClick={() => onPageChange(p)}
                >
                  {p + 1}
                </Button>
              );
            return null;
          })}
        </div>
        <Button
          variant="outline"
          size="icon"
          className="h-8 w-8 border-border rounded-md"
          onClick={() => onPageChange(currentPage + 1)}
          disabled={!canNext}
          aria-label="Next page"
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
        <Button
          variant="outline"
          size="icon"
          className="h-8 w-8 border-border rounded-md"
          onClick={() => onPageChange(totalPages - 1)}
          disabled={!canNext}
          aria-label="Last page"
        >
          <ChevronsRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

export default function ItemHistoryReport() {
  const { data: session } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [date, setDate] = useState({
    from: searchParams.get("from")
      ? new Date(searchParams.get("from"))
      : startOfMonth(subMonths(new Date(), 5)),
    to: searchParams.get("to") ? new Date(searchParams.get("to")) : new Date(),
  });

  const [filters, setFilters] = useState({
    product_id: searchParams.get("product_id") || "all",
    brand_id: searchParams.get("brand_id") || "all",
    category_id: searchParams.get("category_id") || "all",
    period_type: searchParams.get("period_type") || "monthly",
  });

  const [data, setData] = useState([]);
  const [periods, setPeriods] = useState([]);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 20,
    totalPages: 0,
  });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [isLoading, setIsLoading] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedItem, setSelectedItem] = useState(null);
  const [showAll, setShowAll] = useState(
    searchParams.get("include_inactive") !== "0",
  );
  const { business } = useAppSettings();
  const orgName = business?.name || "";
  const searchChangedRef = useRef(false);

  const [products, setProducts] = useState([]);
  const [brands, setBrands] = useState([]);
  const [categories, setCategories] = useState([]);

  const [visibleCols, setVisibleCols] = useState(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem("ItemHistoryReportVisibleCols");
        if (saved) return JSON.parse(saved);
      } catch {}
    }
    return {
      category: false,
      sub_category: false,
      brand: true,
      barcode: true,
    };
  });

  useEffect(() => {
    if (typeof window !== "undefined") {
      localStorage.setItem(
        "ItemHistoryReportVisibleCols",
        JSON.stringify(visibleCols),
      );
    }
  }, [visibleCols]);

  const fetchMetadata = useCallback(async () => {
    if (!session?.accessToken) return;
    try {
      const [prodRes, brandRes, catRes] = await Promise.all([
        fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/products?size=100`, {
          headers: { Authorization: `Bearer ${session.accessToken}` },
        }),
        fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/brands`, {
          headers: { Authorization: `Bearer ${session.accessToken}` },
        }),
        fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/main-categories`, {
          headers: { Authorization: `Bearer ${session.accessToken}` },
        }),
      ]);

      const prodData = await prodRes.json();
      const brandData = await brandRes.json();
      const catData = await catRes.json();

      if (prodData.status === "success")
        setProducts(
          Array.isArray(prodData.data?.data)
            ? prodData.data.data
            : prodData.data?.products || [],
        );
      if (brandData.status === "success")
        setBrands(
          Array.isArray(brandData.data?.data)
            ? brandData.data.data
            : brandData.data || [],
        );
      if (catData.status === "success")
        setCategories(
          Array.isArray(catData.data?.data)
            ? catData.data.data
            : catData.data || [],
        );
    } catch (err) {
      console.error("Failed to fetch metadata", err);
    }
  }, [session?.accessToken]);

  const buildQuery = useCallback(
    (pageNum, size, term) =>
      new URLSearchParams({
        start_date: date?.from ? format(date.from, "yyyy-MM-dd") : "",
        end_date: date?.to ? format(date.to, "yyyy-MM-dd") : "",
        product_id: filters.product_id,
        brand_id: filters.brand_id,
        main_category_id: filters.category_id,
        period_type: filters.period_type,
        page: String(pageNum),
        limit: String(size),
        search: term || "",
        include_inactive: showAll ? "1" : "0",
      }),
    [date, filters, showAll],
  );

  const fetchData = useCallback(async () => {
    if (!session?.accessToken) return;
    setIsLoading(true);
    try {
      const queryParams = buildQuery(page, pageSize, searchTerm);

      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/reports/advanced/item-history?${queryParams}`,
        {
          headers: { Authorization: `Bearer ${session.accessToken}` },
        },
      );
      const result = await res.json();

      if (res.status === 401) {
        router.push("/login");
        return;
      }

      if (result.status === "success") {
        setData(result.data?.data || []);
        setPeriods(result.data?.periods || []);
        if (result.data?.pagination) {
          setPagination(result.data.pagination);
          // Server clamps out-of-range pages — follow it (converges in one hop)
          if (result.data.pagination.page !== page) {
            setPage(result.data.pagination.page);
          }
        }
      } else {
        toast.error(result.message || "Failed to fetch item history");
      }
    } catch (error) {
      console.error("Error fetching item history report:", error);
      toast.error("Failed to load report");
    } finally {
      setIsLoading(false);
    }
  }, [session?.accessToken, buildQuery, page, pageSize, searchTerm, router]);

  useEffect(() => {
    fetchMetadata();
  }, [fetchMetadata]);

  useEffect(() => {
    // Debounce only keystroke-driven searches; pager/filter changes fetch immediately
    const delay = searchChangedRef.current ? 500 : 0;
    searchChangedRef.current = false;
    const t = setTimeout(() => {
      fetchData();
    }, delay);
    return () => clearTimeout(t);
  }, [fetchData]);

  // Full-dataset export (all pages) — interactive grid stays paginated
  const handleExportAll = useCallback(
    async (kind) => {
      if (!session?.accessToken) return;
      setIsExporting(true);
      try {
        const queryParams = buildQuery(1, 5000, searchTerm);
        const res = await fetch(
          `${process.env.NEXT_PUBLIC_API_BASE_URL}/reports/advanced/item-history?${queryParams}`,
          {
            headers: { Authorization: `Bearer ${session.accessToken}` },
          },
        );
        const result = await res.json();
        if (result.status !== "success") {
          toast.error(result.message || "Export failed");
          return;
        }
        const rows = buildExportRows(
          result.data?.data || [],
          result.data?.periods || [],
        );
        if (kind === "excel") {
          exportToExcel(rows, "Item_History_Report_All", orgName);
        } else {
          exportToCSV(rows, "Item_History_Report_All", orgName);
        }
        toast.success(`Exported ${rows.length} items`);
      } catch (error) {
        console.error("Error exporting item history:", error);
        toast.error("Export failed");
      } finally {
        setIsExporting(false);
      }
    },
    [session?.accessToken, buildQuery, searchTerm, orgName],
  );

  const handlePageChange = (next) => {
    if (next < 1 || next > pagination.totalPages || next === page) return;
    setPage(next);
    tableScrollRef.current?.scrollTo({ top: 0 });
  };

  // Linked detail views from timeline references.
  // Invoices and GRNs open in a NEW browser tab (report stays open);
  // transfers open in the in-place dialog (no transfer page exists).
  const [transferDetailId, setTransferDetailId] = useState(null);
  const [transferDetailOpen, setTransferDetailOpen] = useState(false);

  const openSaleDetail = (saleId) => {
    if (!saleId) return;
    window.open(`/sales?saleId=${saleId}`, "_blank", "noopener,noreferrer");
  };

  const openGrnDetail = (grnId) => {
    if (!grnId) return;
    window.open(`/purchase/grn/view/${grnId}`, "_blank", "noopener,noreferrer");
  };

  const openTransferDetail = (transferId) => {
    if (!transferId) return;
    setTransferDetailId(transferId);
    setTransferDetailOpen(true);
  };

  const tableScrollRef = useRef();
  const printRef = useRef();
  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: "Item_History_Report",
  });

  // Single-item A4 statement print (professional layout).
  // Each selection creates a fresh ticket so re-printing the same item works.
  const [printTicket, setPrintTicket] = useState(null);
  const a4PrintRef = useRef();
  const handleA4Print = useReactToPrint({
    contentRef: a4PrintRef,
    documentTitle: printTicket?.item
      ? `Item_History_${printTicket.item.code || printTicket.item.id}`
      : "Item_History",
    onAfterPrint: () => setPrintTicket(null),
  });

  useEffect(() => {
    if (printTicket?.item) handleA4Print();
  }, [printTicket, handleA4Print]);

  // Human-readable filter labels for the branded print template.
  const printFilterLabels = {
    "Time Scale": filters.period_type
      ? filters.period_type.charAt(0).toUpperCase() + filters.period_type.slice(1)
      : "Monthly",
    Product:
      filters.product_id === "all"
        ? "All Products"
        : products.find((p) => String(p.id) === String(filters.product_id))
            ?.name || "Selected Product",
    Category:
      filters.category_id === "all"
        ? "All Categories"
        : categories.find((c) => String(c.id) === String(filters.category_id))
            ?.name || "Selected Category",
    Brand:
      filters.brand_id === "all"
        ? "All Brands"
        : brands.find((b) => String(b.id) === String(filters.brand_id))
            ?.name || "Selected Brand",
    Scope: showAll ? "All items (incl. zero movement)" : "Moved items only",
  };

  return (
    <div className="min-h-screen bg-background p-4 md:p-6 font-sans">
      <div className="flex flex-col gap-6 max-w-[1500px] mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <PageHeader title="Full Item History" icon={History} />

          <div className="flex items-center gap-2">
            <DataActions
              data={data}
              fileName="Item_History_Report"
              onPrint={handlePrint}
              showPrint={true}
              onExportCSV={() => handleExportAll("csv")}
              onExportExcel={() => handleExportAll("excel")}
              isExporting={isExporting}
            />
          </div>
        </div>

        {/* Main Table Card */}
        <Card className="overflow-hidden flex flex-col border border-border shadow-xs rounded-xl bg-card py-0 gap-0">
          {/* Top Industrial Control Toolbar */}
          <div className="p-3.5 sm:p-4 bg-muted/15 border-b border-border flex flex-col gap-3">
            {/* Row 1: Granularity tabs, Quick Date range, Search, Column Toggles & Refresh */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                {/* Granularity Switcher */}
                <div className="flex items-center border border-border rounded-lg p-0.5 bg-card shadow-xs shrink-0">
                  {[
                    { value: "monthly", label: "Monthly" },
                    { value: "weekly", label: "Weekly" },
                    { value: "daily", label: "Daily" },
                  ].map((scale) => (
                    <button
                      key={scale.value}
                      type="button"
                      onClick={() => {
                        setFilters((f) => ({ ...f, period_type: scale.value }));
                        setPage(1);
                      }}
                      className={cn(
                        "px-3 py-1 rounded-md text-xs font-semibold transition-all",
                        filters.period_type === scale.value
                          ? "bg-emerald-600 text-white shadow-xs font-bold"
                          : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {scale.label}
                    </button>
                  ))}
                </div>

                {/* Quick Date Range Picker */}
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 gap-2 border-border bg-card text-xs font-medium shadow-xs hover:border-emerald-500/50"
                    >
                      <CalendarIcon className="h-3.5 w-3.5 text-emerald-600" />
                      <span className="font-semibold text-foreground">
                        {date?.from
                          ? date.to
                            ? `${format(date.from, "MMM dd, yyyy")} – ${format(date.to, "MMM dd, yyyy")}`
                            : format(date.from, "MMM dd, yyyy")
                          : "Select Date Range"}
                      </span>
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent
                    className="w-auto p-0 border-border flex flex-col sm:flex-row shadow-xl"
                    align="start"
                  >
                    <div className="flex flex-col border-b sm:border-b-0 sm:border-r border-border p-2 gap-1 min-w-[130px] bg-muted/10">
                      {DATE_PRESETS.map((preset) => (
                        <Button
                          key={preset.label}
                          variant="ghost"
                          size="sm"
                          className="justify-start font-medium text-xs text-foreground/80 hover:text-emerald-600 hover:bg-emerald-500/10 h-7"
                          onClick={() => {
                            setDate(preset.getValue());
                            setPage(1);
                          }}
                        >
                          {preset.label}
                        </Button>
                      ))}
                    </div>
                    <Calendar
                      mode="range"
                      selected={date}
                      onSelect={(newDate) => {
                        setDate(newDate);
                        if (newDate?.from && newDate?.to) setPage(1);
                      }}
                      numberOfMonths={2}
                      className="p-3"
                    />
                  </PopoverContent>
                </Popover>
              </div>

              {/* Right: Search, Column Toggles, Refresh */}
              <div className="flex items-center gap-2 w-full lg:w-auto">
                <div className="relative flex-1 lg:w-64 group">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground group-focus-within:text-emerald-600 transition-colors pointer-events-none" />
                  <Input
                    placeholder="Search items, brand, barcode…"
                    className="pl-8 pr-7 h-8 border-border bg-card text-xs font-medium shadow-none focus-visible:ring-1 focus-visible:ring-emerald-500"
                    value={searchTerm}
                    onChange={(e) => {
                      setSearchTerm(e.target.value);
                      setPage(1);
                      searchChangedRef.current = true;
                    }}
                  />
                  {searchTerm && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchTerm("");
                        setPage(1);
                        searchChangedRef.current = true;
                      }}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 gap-1.5 text-xs border-border bg-card shadow-xs shrink-0"
                    >
                      <Columns3 className="w-3.5 h-3.5 text-muted-foreground" />
                      <span className="hidden sm:inline">Columns</span>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-[180px]">
                    <DropdownMenuLabel>Toggle Columns</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuCheckboxItem
                      checked={visibleCols.category}
                      onCheckedChange={(v) =>
                        setVisibleCols((c) => ({ ...c, category: v }))
                      }
                    >
                      Category
                    </DropdownMenuCheckboxItem>
                    <DropdownMenuCheckboxItem
                      checked={visibleCols.sub_category}
                      onCheckedChange={(v) =>
                        setVisibleCols((c) => ({ ...c, sub_category: v }))
                      }
                    >
                      Sub Category
                    </DropdownMenuCheckboxItem>
                    <DropdownMenuCheckboxItem
                      checked={visibleCols.brand}
                      onCheckedChange={(v) =>
                        setVisibleCols((c) => ({ ...c, brand: v }))
                      }
                    >
                      Brand
                    </DropdownMenuCheckboxItem>
                    <DropdownMenuCheckboxItem
                      checked={visibleCols.barcode}
                      onCheckedChange={(v) =>
                        setVisibleCols((c) => ({ ...c, barcode: v }))
                      }
                    >
                      Barcode / SKU
                    </DropdownMenuCheckboxItem>
                  </DropdownMenuContent>
                </DropdownMenu>

                <Button
                  variant="outline"
                  size="icon"
                  className="border-border hover:bg-muted h-8 w-8 shadow-xs shrink-0"
                  onClick={fetchData}
                  disabled={isLoading}
                  title="Refresh Data"
                >
                  <RefreshCw
                    className={cn("h-3.5 w-3.5", isLoading && "animate-spin")}
                  />
                </Button>
              </div>
            </div>

            {/* Row 2: Secondary Filters (Category, Brand, Product, Scope) */}
            <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-border/60">
              {/* Category Filter */}
              <Select
                value={filters.category_id}
                onValueChange={(val) => {
                  setFilters((f) => ({ ...f, category_id: val }));
                  setPage(1);
                }}
              >
                <SelectTrigger className="h-7 w-[140px] sm:w-[160px] bg-card border-border shadow-xs text-xs font-medium">
                  <SelectValue placeholder="All Categories" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Categories</SelectItem>
                  {Array.isArray(categories) &&
                    categories.map((c) => (
                      <SelectItem key={c.id} value={String(c.id)}>
                        {c.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>

              {/* Brand Filter */}
              <Select
                value={filters.brand_id}
                onValueChange={(val) => {
                  setFilters((f) => ({ ...f, brand_id: val }));
                  setPage(1);
                }}
              >
                <SelectTrigger className="h-7 w-[130px] sm:w-[150px] bg-card border-border shadow-xs text-xs font-medium">
                  <SelectValue placeholder="All Brands" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Brands</SelectItem>
                  {Array.isArray(brands) &&
                    brands.map((b) => (
                      <SelectItem key={b.id} value={String(b.id)}>
                        {b.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>

              {/* Product Filter */}
              <Select
                value={filters.product_id}
                onValueChange={(val) => {
                  setFilters((f) => ({ ...f, product_id: val }));
                  setPage(1);
                }}
              >
                <SelectTrigger className="h-7 w-[150px] sm:w-[180px] bg-card border-border shadow-xs text-xs font-medium">
                  <SelectValue placeholder="All Products" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Products</SelectItem>
                  {Array.isArray(products) &&
                    products.map((p) => (
                      <SelectItem key={p.id} value={String(p.id)}>
                        {p.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>

              {/* Scope Switch */}
              <div className="flex items-center gap-1.5 h-7 px-2 rounded-md border border-border bg-card shadow-xs">
                <Switch
                  id="ih-show-all"
                  checked={showAll}
                  onCheckedChange={(v) => {
                    setShowAll(v === true);
                    setPage(1);
                  }}
                  className="scale-[0.7]"
                />
                <Label
                  htmlFor="ih-show-all"
                  className="text-[11px] font-medium text-muted-foreground cursor-pointer whitespace-nowrap select-none"
                >
                  All items (incl. zero movement)
                </Label>
              </div>

              {/* Reset Filters button if any filter is set */}
              {(filters.category_id !== "all" ||
                filters.brand_id !== "all" ||
                filters.product_id !== "all" ||
                searchTerm) && (
                <button
                  type="button"
                  onClick={() => {
                    setFilters((f) => ({
                      ...f,
                      category_id: "all",
                      brand_id: "all",
                      product_id: "all",
                    }));
                    setSearchTerm("");
                    setPage(1);
                    searchChangedRef.current = true;
                  }}
                  className="text-[11px] font-medium text-rose-600 hover:text-rose-700 ml-1 flex items-center gap-1 transition-colors"
                >
                  <X className="h-3 w-3" />
                  <span>Reset filters</span>
                </button>
              )}
            </div>
          </div>

          {/* Table Area */}
          <div
            className="overflow-auto relative min-h-[400px] data-table-scrollbar"
            ref={tableScrollRef}
          >
              <Table wrapperClassName="overflow-visible">
                <TableHeader className="bg-muted/50 sticky top-0 z-10 backdrop-blur-md border-b border-border shadow-sm">
                  <TableRow className="border-border hover:bg-transparent">
                    <TableHead className="text-[12px] font-bold text-muted-foreground uppercase py-4 pl-6 min-w-[200px]">
                      Product Info
                    </TableHead>
                    {visibleCols.barcode && (
                      <TableHead className="text-[12px] font-bold text-muted-foreground uppercase py-4">
                        Identifiers
                      </TableHead>
                    )}
                    {visibleCols.brand && (
                      <TableHead className="text-[12px] font-bold text-muted-foreground uppercase py-4">
                        Brand
                      </TableHead>
                    )}
                    {visibleCols.category && (
                      <TableHead className="text-[12px] font-bold text-muted-foreground uppercase py-4">
                        Category
                      </TableHead>
                    )}
                    {visibleCols.sub_category && (
                      <TableHead className="text-[12px] font-bold text-muted-foreground uppercase py-4">
                        Sub Category
                      </TableHead>
                    )}

                    <TableHead className="text-[12px] font-bold text-sky-700 dark:text-sky-400 uppercase py-4 text-center min-w-[130px] border-l bg-sky-50/30 dark:bg-sky-900/10">
                      <HoverTip
                        tip={
                          <TipBody
                            title="Opening Stock"
                            subtitle="Earliest recorded opening quantity for each item, with its opening date."
                            lines={[]}
                            unit=""
                            emptyText={null}
                          />
                        }
                      >
                        <span className="cursor-help">Opening Stock</span>
                      </HoverTip>
                    </TableHead>

                    {periods.map((period) => (
                      <TableHead
                        key={period}
                        className="text-[12px] font-bold text-muted-foreground uppercase py-4 text-center min-w-[120px] whitespace-nowrap bg-muted/30 border-l border-border/50"
                      >
                        <HoverTip
                          tip={
                            <TipBody
                              title={`Period ${period}`}
                              subtitle="Hover any number for the source breakdown · click the cell for the full breakdown."
                              lines={[]}
                              unit=""
                              emptyText={null}
                            />
                          }
                        >
                          <div className="flex items-center justify-center gap-1.5 cursor-help">
                            <ArrowUp className="w-3 h-3 text-emerald-500" />
                            <ArrowDown className="w-3 h-3 text-rose-500" />
                            <span>{period}</span>
                          </div>
                        </HoverTip>
                      </TableHead>
                    ))}
                    <TableHead className="text-[12px] font-bold text-emerald-700 dark:text-emerald-400 uppercase py-4 text-center border-l bg-emerald-100/50 dark:bg-emerald-900/30">
                      <HoverTip
                        tip={
                          <TipBody
                            title="Total In"
                            subtitle="Sum of all receipts in the range: opening, GRN, manual adjustments, transfers and sale returns."
                            lines={[]}
                            unit=""
                            emptyText={null}
                          />
                        }
                      >
                        <span className="cursor-help">Total In</span>
                      </HoverTip>
                    </TableHead>
                    <TableHead className="text-[12px] font-bold text-rose-700 dark:text-rose-400 uppercase py-4 text-center border-l bg-rose-50 dark:bg-rose-900/20">
                      <HoverTip
                        tip={
                          <TipBody
                            title="Total Out"
                            subtitle="Sum of all issues in the range: sales, manual adjustments, transfers, wastage and purchase returns."
                            lines={[]}
                            unit=""
                            emptyText={null}
                          />
                        }
                      >
                        <span className="cursor-help">Total Out</span>
                      </HoverTip>
                    </TableHead>
                    <TableHead className="text-[12px] font-bold text-blue-700 dark:text-blue-400 uppercase py-4 text-center border-l bg-blue-50 dark:bg-blue-900/20 pr-6">
                      <HoverTip
                        tip={
                          <TipBody
                            title="Current Stock"
                            subtitle="Live on-hand quantity summed across all branches."
                            lines={[]}
                            unit=""
                            emptyText={null}
                          />
                        }
                      >
                        <span className="cursor-help">Current Stock</span>
                      </HoverTip>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isLoading ? (
                    Array.from({ length: 8 }).map((_, i) => (
                      <TableRow key={i} className="border-border animate-pulse">
                        <TableCell className="pl-6">
                          <Skeleton className="h-4 w-40" />
                        </TableCell>
                        {visibleCols.barcode && (
                          <TableCell>
                            <Skeleton className="h-4 w-20" />
                          </TableCell>
                        )}
                        {visibleCols.brand && (
                          <TableCell>
                            <Skeleton className="h-4 w-20" />
                          </TableCell>
                        )}
                        {visibleCols.category && (
                          <TableCell>
                            <Skeleton className="h-4 w-20" />
                          </TableCell>
                        )}
                        {visibleCols.sub_category && (
                          <TableCell>
                            <Skeleton className="h-4 w-20" />
                          </TableCell>
                        )}
                        <TableCell className="border-l border-border/50">
                          <Skeleton className="h-4 w-20 mx-auto" />
                        </TableCell>
                        {periods.map((p) => (
                          <TableCell
                            key={p}
                            className="border-l border-border/50"
                          >
                            <Skeleton className="h-6 w-14 mx-auto" />
                          </TableCell>
                        ))}
                        <TableCell className="border-l border-border/50">
                          <Skeleton className="h-4 w-12 mx-auto" />
                        </TableCell>
                        <TableCell className="border-l border-border/50">
                          <Skeleton className="h-4 w-12 mx-auto" />
                        </TableCell>
                        <TableCell className="border-l border-border/50">
                          <Skeleton className="h-4 w-12 mx-auto" />
                        </TableCell>
                      </TableRow>
                    ))
                  ) : data.length > 0 ? (
                    data.map((item) => (
                      <TableRow
                        key={item.id}
                        className="border-border hover:bg-muted/30 transition-colors group cursor-pointer"
                        onClick={() => setSelectedItem(item)}
                      >
                        <TableCell className="pl-6 py-4">
                          <HoverTip
                            tip={
                              <TipBody
                                title={item.name}
                                subtitle="Click this row to open the full movement timeline — opening stock, GRN receipts, manual adjustments and every event."
                                lines={[]}
                                unit={item.unit?.short_name || ""}
                                emptyText={null}
                              />
                            }
                          >
                            <div className="text-[13px] font-bold text-foreground group-hover:text-emerald-600 transition-colors cursor-pointer">
                              {item.name}
                            </div>
                          </HoverTip>
                          {item.code && !visibleCols.barcode && (
                            <div className="text-[11px] text-muted-foreground font-medium mt-0.5">
                              {item.code}
                            </div>
                          )}
                        </TableCell>

                        {visibleCols.barcode && (
                          <TableCell className="py-4">
                            <div className="text-[12px] font-medium text-foreground">
                              {item.code || "-"}
                            </div>
                            <div className="text-[11px] text-muted-foreground mt-0.5">
                              {item.barcode || "-"}
                            </div>
                          </TableCell>
                        )}
                        {visibleCols.brand && (
                          <TableCell className="py-4 text-[12px] text-slate-600">
                            {item.brand?.name || "-"}
                          </TableCell>
                        )}
                        {visibleCols.category && (
                          <TableCell className="py-4 text-[12px] text-slate-600">
                            {item.main_category?.name || "-"}
                          </TableCell>
                        )}
                        {visibleCols.sub_category && (
                          <TableCell className="py-4 text-[12px] text-slate-600">
                            {item.sub_category?.name || "-"}
                          </TableCell>
                        )}

                        {/* Opening Stock */}
                        <TableCell className="py-4 text-center border-l bg-sky-50/20 dark:bg-sky-900/10">
                          {item.opening ? (
                            <HoverTip
                              tip={
                                <TipBody
                                  title={`Opening Stock — ${item.name}`}
                                  subtitle={`First recorded opening${item.opening.reference ? ` · ${item.opening.reference}` : ""}`}
                                  lines={[
                                    {
                                      label: format(
                                        new Date(item.opening.date),
                                        "LLL dd, yyyy",
                                      ),
                                      qty: item.opening.quantity,
                                      dir: "in",
                                    },
                                  ]}
                                  unit={item.unit?.short_name || ""}
                                />
                              }
                            >
                              <div className="cursor-help">
                                <div className="font-bold font-mono text-[13px] text-sky-700 dark:text-sky-400">
                                  {fmtNum(item.opening.quantity)}{" "}
                                  <span className="text-[10px] opacity-70 font-sans">
                                    {item.unit?.short_name || ""}
                                  </span>
                                </div>
                                <div className="text-[10px] text-muted-foreground mt-0.5 font-medium">
                                  {format(
                                    new Date(item.opening.date),
                                    "LLL dd, yyyy",
                                  )}
                                </div>
                              </div>
                            </HoverTip>
                          ) : (
                            <span className="text-muted-foreground/30 text-sm">
                              -
                            </span>
                          )}
                        </TableCell>

                        {/* Period cells */}
                        {periods.map((period) => {
                          const bucket = item.history[period];
                          if (!bucket) {
                            return (
                              <TableCell
                                key={period}
                                className="text-center border-l border-border/50"
                              >
                                <span className="text-muted-foreground/30 text-sm">
                                  -
                                </span>
                              </TableCell>
                            );
                          }
                          const inQty =
                            bucket.in.opening +
                            bucket.in.grn +
                            bucket.in.adjustment +
                            bucket.in.transfer +
                            bucket.in.sale_return;
                          const outQty =
                            bucket.out.sale +
                            bucket.out.adjustment +
                            bucket.out.transfer +
                            bucket.out.wastage +
                            bucket.out.purchase_return;
                          const hasMovement = inQty > 0 || outQty > 0;
                          const unitShort = item.unit?.short_name || "";
                          const inLines = movementLines(bucket).filter(
                            (l) => l.dir === "in",
                          );
                          const outLines = movementLines(bucket).filter(
                            (l) => l.dir === "out",
                          );
                          return (
                            <TableCell
                              key={period}
                              className="py-2 text-center border-l border-border/50 align-middle"
                            >
                              <Popover>
                                <PopoverTrigger asChild>
                                  <div className="flex flex-col items-center justify-center min-h-[52px] gap-1 group/cell">
                                    {hasMovement ? (
                                      <>
                                        {inQty > 0 && (
                                          <HoverTip
                                            tip={
                                              <TipBody
                                                title={`Stock In — ${item.name}`}
                                                subtitle={`Received during ${period}`}
                                                lines={inLines}
                                                unit={unitShort}
                                                total={inQty}
                                                totalLabel="Total In"
                                              />
                                            }
                                          >
                                            <div className="inline-flex items-center gap-1 text-[12px] font-bold font-mono text-emerald-700 dark:text-emerald-400 cursor-help">
                                              <ArrowUp className="w-3 h-3" />
                                              {fmtNum(inQty)}
                                              <span className="text-[9px] text-muted-foreground font-sans">
                                                {item.unit?.short_name || ""}
                                              </span>
                                            </div>
                                          </HoverTip>
                                        )}
                                        {outQty > 0 && (
                                          <HoverTip
                                            tip={
                                              <TipBody
                                                title={`Stock Out — ${item.name}`}
                                                subtitle={`Issued during ${period}`}
                                                lines={outLines}
                                                unit={unitShort}
                                                total={outQty}
                                                totalLabel="Total Out"
                                              />
                                            }
                                          >
                                            <div className="inline-flex items-center gap-1 text-[12px] font-bold font-mono text-rose-700 dark:text-rose-400 cursor-help">
                                              <ArrowDown className="w-3 h-3" />
                                              {fmtNum(outQty)}
                                              <span className="text-[9px] text-muted-foreground font-sans">
                                                {item.unit?.short_name || ""}
                                              </span>
                                            </div>
                                          </HoverTip>
                                        )}
                                        <div className="flex items-center gap-1">
                                          {bucket.has_opening && (
                                            <HoverTip
                                              tip={
                                                <TipBody
                                                  title="Opening Stock"
                                                  subtitle={`${item.name} · ${period}`}
                                                  lines={[
                                                    {
                                                      label: "Opening Qty",
                                                      qty: bucket.in.opening,
                                                      dir: "in",
                                                    },
                                                  ]}
                                                  unit={unitShort}
                                                />
                                              }
                                            >
                                              <span className="text-[8px] font-bold px-1 py-px rounded bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300 leading-none cursor-help">
                                                OPEN
                                              </span>
                                            </HoverTip>
                                          )}
                                          {bucket.has_grn && (
                                            <HoverTip
                                              tip={
                                                <TipBody
                                                  title="GRN Received"
                                                  subtitle={`${item.name} · ${period} — goods received from suppliers`}
                                                  lines={[
                                                    {
                                                      label: "GRN Qty",
                                                      qty: bucket.in.grn,
                                                      dir: "in",
                                                    },
                                                  ]}
                                                  unit={unitShort}
                                                />
                                              }
                                            >
                                              <span className="text-[8px] font-bold px-1 py-px rounded bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300 leading-none cursor-help">
                                                GRN
                                              </span>
                                            </HoverTip>
                                          )}
                                          {bucket.has_adjustment && (
                                            <HoverTip
                                              tip={
                                                <TipBody
                                                  title="Manual Stock Adjustment"
                                                  subtitle={`${item.name} · ${period} — added or removed by a user`}
                                                  lines={[
                                                    {
                                                      label: "Adjusted In",
                                                      qty: bucket.in.adjustment,
                                                      dir: "in",
                                                    },
                                                    {
                                                      label: "Adjusted Out",
                                                      qty: bucket.out
                                                        .adjustment,
                                                      dir: "out",
                                                    },
                                                  ].filter((l) => l.qty > 0)}
                                                  unit={unitShort}
                                                />
                                              }
                                            >
                                              <span className="text-[8px] font-bold px-1 py-px rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 leading-none inline-flex items-center gap-0.5 cursor-help">
                                                <Wrench className="w-2 h-2" />
                                                ADJ
                                              </span>
                                            </HoverTip>
                                          )}
                                        </div>
                                      </>
                                    ) : (
                                      <span className="text-muted-foreground/30 text-sm">
                                        -
                                      </span>
                                    )}
                                  </div>
                                </PopoverTrigger>
                                <PopoverContent
                                  className="w-56 border-border shadow-xl"
                                  align="center"
                                >
                                  <div className="space-y-1.5">
                                    <div className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground mb-1">
                                      Breakdown · {period}
                                    </div>
                                    {movementLines(bucket).map((row) => (
                                      <div
                                        key={row.label}
                                        className="flex items-center justify-between text-[12px]"
                                      >
                                        <span className="text-muted-foreground">
                                          {row.label}
                                        </span>
                                        <span
                                          className={cn(
                                            "font-bold font-mono",
                                            row.dir === "in"
                                              ? "text-emerald-600 dark:text-emerald-400"
                                              : "text-rose-600 dark:text-rose-400",
                                          )}
                                        >
                                          {row.dir === "in" ? "+" : "−"}
                                          {fmtNum(row.qty)}
                                        </span>
                                      </div>
                                    ))}
                                    <div className="pt-1.5 mt-1.5 border-t border-border flex items-center justify-between text-[12px] font-bold">
                                      <span className="text-muted-foreground">
                                        Net Movement
                                      </span>
                                      <span
                                        className={cn(
                                          "font-mono",
                                          inQty - outQty >= 0
                                            ? "text-emerald-600 dark:text-emerald-400"
                                            : "text-rose-600 dark:text-rose-400",
                                        )}
                                      >
                                        {fmtNum(inQty - outQty)}
                                      </span>
                                    </div>
                                  </div>
                                </PopoverContent>
                              </Popover>
                            </TableCell>
                          );
                        })}

                        <TableCell className="text-center font-bold font-mono text-[14px] text-emerald-700 dark:text-emerald-400 border-l bg-emerald-50/20 dark:bg-emerald-900/10">
                          <HoverTip
                            tip={
                              <TipBody
                                title={`Total Stock In — ${item.name}`}
                                subtitle="All receipts in the selected period"
                                lines={totalInLines(item)}
                                unit={item.unit?.short_name || ""}
                                total={item.totals?.total_in}
                                totalLabel="Total In"
                              />
                            }
                          >
                            <span className="cursor-help">
                              {fmtNum(item.totals?.total_in)}{" "}
                              <span className="text-[11px] opacity-70 ml-0.5 font-sans">
                                {item.unit?.short_name || ""}
                              </span>
                            </span>
                          </HoverTip>
                        </TableCell>

                        <TableCell className="text-center font-bold font-mono text-[14px] text-rose-700 dark:text-rose-400 border-l bg-rose-50/20 dark:bg-rose-900/10">
                          <HoverTip
                            tip={
                              <TipBody
                                title={`Total Stock Out — ${item.name}`}
                                subtitle="All issues in the selected period"
                                lines={totalOutLines(item)}
                                unit={item.unit?.short_name || ""}
                                total={item.totals?.total_out}
                                totalLabel="Total Out"
                              />
                            }
                          >
                            <span className="cursor-help">
                              {fmtNum(item.totals?.total_out)}{" "}
                              <span className="text-[11px] opacity-70 ml-0.5 font-sans">
                                {item.unit?.short_name || ""}
                              </span>
                            </span>
                          </HoverTip>
                        </TableCell>

                        <TableCell className="text-center font-bold font-mono text-[14px] text-blue-700 dark:text-blue-400 border-l bg-blue-50/20 dark:bg-blue-900/10 pr-6">
                          <HoverTip
                            tip={
                              <TipBody
                                title={`Current Stock — ${item.name}`}
                                subtitle="Live on-hand quantity summed across all branches"
                                lines={[
                                  {
                                    label: "On Hand Now",
                                    qty: item.current_stock ?? 0,
                                    dir: "in",
                                  },
                                ]}
                                unit={item.unit?.short_name || ""}
                              />
                            }
                          >
                            <span className="cursor-help">
                              {fmtNum(item.current_stock ?? 0)}{" "}
                              <span className="text-[11px] opacity-70 ml-0.5 font-sans">
                                {item.unit?.short_name || ""}
                              </span>
                            </span>
                          </HoverTip>
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell
                        colSpan={
                          5 +
                          (visibleCols.barcode ? 1 : 0) +
                          (visibleCols.brand ? 1 : 0) +
                          (visibleCols.category ? 1 : 0) +
                          (visibleCols.sub_category ? 1 : 0) +
                          periods.length
                        }
                        className="h-64 text-center"
                      >
                        <div className="flex flex-col items-center justify-center opacity-50">
                          <History className="size-12 mb-2 text-muted-foreground" />
                          <p className="text-sm font-semibold">
                            No item history recorded for the selected scale and
                            period
                          </p>
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>

              {/* Legend */}
              <div className="px-6 py-4 border-t border-border flex flex-wrap items-center gap-x-5 gap-y-2 bg-card">
                <span className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                  Legend:
                </span>
                {[
                  { color: "bg-emerald-500", label: "Stock In" },
                  { color: "bg-rose-500", label: "Stock Out" },
                  { color: "bg-sky-500", label: "Opening Stock" },
                  { color: "bg-amber-500", label: "Manual Adjustment" },
                  { color: "bg-violet-500", label: "Transfer" },
                ].map((x) => (
                  <span
                    key={x.label}
                    className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground"
                  >
                    <span className={cn("w-2.5 h-2.5 rounded-full", x.color)} />{" "}
                    {x.label}
                  </span>
                ))}
                <span className="text-[11px] text-muted-foreground/70 italic ml-auto hidden sm:inline">
                  Click any item row to open the full event timeline.
                </span>
              </div>
            </div>

          {/* Pagination bar (outside the print area) */}
            <PaginationControls
              currentPage={page - 1}
              totalPages={Math.max(pagination.totalPages, 1)}
              onPageChange={(p) => handlePageChange(p + 1)}
              pageSize={pageSize}
              onPageSizeChange={(n) => {
                setPageSize(n);
                setPage(1);
              }}
            />
        </Card>
      </div>

      {/* Detail Sheet */}
      <Sheet
        open={!!selectedItem}
        onOpenChange={(open) => {
          if (!open) setSelectedItem(null);
        }}
      >
        <SheetContent className="w-full sm:max-w-2xl overflow-y-auto p-0">
          {selectedItem && (
            <ItemHistoryDrawer
              item={selectedItem}
              onPrintItem={(it) => {
                setSelectedItem(null);
                setPrintTicket({ item: it });
              }}
              onOpenSale={openSaleDetail}
              onOpenGrn={openGrnDetail}
              onOpenTransfer={openTransferDetail}
            />
          )}
        </SheetContent>
      </Sheet>

      {/* Linked transfer dialog opened from timeline references */}
      <StockTransferDetails
        open={transferDetailOpen}
        onOpenChange={setTransferDetailOpen}
        transferId={transferDetailId}
      />

      {/* Single-item A4 print template (hidden, professional layout) */}
      <div style={{ display: "none" }}>
          <ItemHistoryPrintTemplate
            ref={a4PrintRef}
            item={printTicket?.item || null}
            dateRange={date}
          />
        </div>

      {/* Full report print template (hidden, branded app layout) */}
      <div style={{ display: "none" }}>
          <ItemHistoryReportPrintTemplate
            ref={printRef}
            data={data}
            dateRange={date}
            filterLabels={printFilterLabels}
            visibleCols={visibleCols}
            periodType={filters.period_type}
          />
        </div>
    </div>
  );
}

// Timeline reference number — underlined link that opens the source document
// (invoice sheet / GRN page / transfer sheet) when a detail target exists.
function EventReference({ ev, onOpenSale, onOpenGrn, onOpenTransfer }) {
  const base =
    "font-mono text-[11px] font-medium truncate inline-flex items-center gap-1";
  const link =
    "underline decoration-dotted underline-offset-2 cursor-pointer text-muted-foreground";

  if (ev.type === "sale" && ev.sale_id) {
    return (
      <button
        type="button"
        title="View invoice (new tab)"
        onClick={() => onOpenSale?.(ev.sale_id)}
        className={cn(base, link, "hover:text-rose-500")}
      >
        {ev.reference}
      </button>
    );
  }
  if (ev.type === "grn" && ev.grn_id) {
    return (
      <button
        type="button"
        title="View GRN (new tab)"
        onClick={() => onOpenGrn?.(ev.grn_id)}
        className={cn(base, link, "hover:text-emerald-500")}
      >
        {ev.reference}
      </button>
    );
  }
  if (ev.type === "transfer" && ev.transfer_id) {
    return (
      <button
        type="button"
        title="View transfer"
        onClick={() => onOpenTransfer?.(ev.transfer_id)}
        className={cn(base, link, "hover:text-violet-500")}
      >
        {ev.reference}
      </button>
    );
  }
  return (
    <span className="font-mono text-[11px] text-muted-foreground font-medium truncate">
      {ev.reference}
    </span>
  );
}

function ItemHistoryDrawer({
  item,
  onPrintItem,
  onOpenSale,
  onOpenGrn,
  onOpenTransfer,
}) {
  const events = item.events || [];
  const openingEntries = item.opening_entries || [];
  const sortedEvents = [...events].sort(
    (a, b) => new Date(a.date) - new Date(b.date),
  );

  return (
    <>
      <SheetHeader className="px-6 pt-6 pb-4 border-b border-border bg-gradient-to-br from-emerald-50/60 to-transparent dark:from-emerald-500/10">
        <SheetTitle className="text-lg font-bold flex items-start gap-3">
          <div className="p-2 bg-emerald-500/10 rounded-md shrink-0">
            <Package className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="flex-1 min-w-0">
            {item.name}
            <SheetDescription className="text-xs mt-1 font-normal">
              {[item.code, item.barcode].filter(Boolean).join(" · ")}
              {item.brand?.name ? ` · ${item.brand.name}` : ""}
            </SheetDescription>
          </div>
          <Button
            size="sm"
            variant="outline"
            className="h-8 gap-1.5 text-xs font-bold shrink-0 border-emerald-500/40 text-emerald-700 hover:bg-emerald-500/10 dark:text-emerald-400"
            onClick={() => onPrintItem?.(item)}
            title="Print a professional A4 statement for this item"
          >
            <Printer className="w-3.5 h-3.5" />
            A4 Print
          </Button>
        </SheetTitle>
        <div className="grid grid-cols-3 gap-3 mt-4">
          <Stat
            label="Current Stock"
            value={`${fmtNum(item.current_stock ?? 0)} ${item.unit?.short_name || ""}`}
            className="text-blue-600 dark:text-blue-400"
          />
          <Stat
            label="Total In"
            value={`${fmtNum(item.totals?.total_in)} ${item.unit?.short_name || ""}`}
            className="text-emerald-600 dark:text-emerald-400"
          />
          <Stat
            label="Total Out"
            value={`${fmtNum(item.totals?.total_out)} ${item.unit?.short_name || ""}`}
            className="text-rose-600 dark:text-rose-400"
          />
        </div>
      </SheetHeader>

      <div className="p-6 space-y-6">
        {/* Opening stock block */}
        <section>
          <h3 className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground mb-2 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-sky-500 inline-block" />{" "}
            Opening Stock
          </h3>
          {openingEntries.length > 0 ? (
            <div className="space-y-2">
              {openingEntries.map((o, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between text-[13px] border border-sky-200 dark:border-sky-500/30 bg-sky-50/40 dark:bg-sky-500/5 rounded-lg px-3 py-2"
                >
                  <div>
                    <span className="font-bold text-sky-700 dark:text-sky-400">
                      {fmtNum(o.quantity)} {item.unit?.short_name || ""}
                    </span>
                    <span className="ml-2 text-muted-foreground text-[11px]">
                      {o.reference}
                      {o.batch ? ` · Batch ${o.batch}` : ""}
                      {o.branch ? ` · ${o.branch}` : ""}
                    </span>
                  </div>
                  <span className="text-[11px] text-muted-foreground font-medium">
                    {format(new Date(o.date), "LLL dd, yyyy")}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-[13px] text-muted-foreground/70">
              No opening stock recorded for this item.
            </p>
          )}
        </section>

        {/* Full timeline */}
        <section>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-amber-500 inline-block" />{" "}
              Full Movement Timeline
            </h3>
            <span className="text-[11px] text-muted-foreground/60 font-medium">
              {sortedEvents.length} events
            </span>
          </div>

          {sortedEvents.length > 0 ? (
            <div className="relative pl-4">
              <div className="absolute left-[5px] top-2 bottom-2 w-px bg-border" />
              <div className="space-y-4">
                {sortedEvents.map((ev, idx) => {
                  const meta = TYPE_META[ev.type] || TYPE_META.adjustment;
                  const isIn = ev.quantity >= 0;
                  return (
                    <div key={idx} className="relative pl-5">
                      <span
                        className={cn(
                          "absolute -left-4 top-1.5 w-[9px] h-[9px] rounded-full ring-4 ring-background",
                          isIn ? "bg-emerald-500" : "bg-rose-500",
                        )}
                      />
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <Badge
                              variant="outline"
                              className={cn(
                                "text-[10px] px-2 py-0.5 font-bold uppercase border",
                                meta.color,
                              )}
                            >
                              {meta.label}
                            </Badge>
                            {ev.reference && (
                              <EventReference
                                ev={ev}
                                onOpenSale={onOpenSale}
                                onOpenGrn={onOpenGrn}
                                onOpenTransfer={onOpenTransfer}
                              />
                            )}
                          </div>
                          <div className="text-[12px] text-muted-foreground mt-1 line-clamp-2">
                            {ev.notes || ""}
                            {ev.user ? (
                              <span className="ml-1.5">· by {ev.user}</span>
                            ) : (
                              ""
                            )}
                            {ev.branch ? (
                              <span className="ml-1.5">· {ev.branch}</span>
                            ) : (
                              ""
                            )}
                            {ev.supplier ? (
                              <span className="ml-1.5">· {ev.supplier}</span>
                            ) : (
                              ""
                            )}
                          </div>
                          <div className="text-[11px] text-muted-foreground/60 mt-0.5">
                            {format(new Date(ev.date), "LLL dd, yyyy h:mm a")}
                          </div>
                        </div>
                        <div
                          className={cn(
                            "shrink-0 font-bold font-mono text-[13px] px-2 py-1 rounded-md",
                            isIn
                              ? "text-emerald-700 bg-emerald-50 dark:text-emerald-400 dark:bg-emerald-500/10"
                              : "text-rose-700 bg-rose-50 dark:text-rose-400 dark:bg-rose-500/10",
                          )}
                        >
                          {ev.type === "transfer" ? "↔" : isIn ? "+" : ""}
                          {fmtNum(Math.abs(ev.quantity))}
                          <span className="text-[10px] font-sans opacity-70 ml-0.5">
                            {item.unit?.short_name || ""}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <p className="text-[13px] text-muted-foreground/70">
              No recorded movement for the selected period.
            </p>
          )}
        </section>
      </div>
    </>
  );
}

function Stat({ label, value, className }) {
  return (
    <div className="rounded-lg border border-border bg-card px-3 py-2.5">
      <div className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
        {label}
      </div>
      <div className={cn("text-[15px] font-bold font-mono mt-0.5", className)}>
        {value}
      </div>
    </div>
  );
}
