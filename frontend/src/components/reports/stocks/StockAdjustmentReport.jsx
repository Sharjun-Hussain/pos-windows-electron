"use client";

import React, { useState, useRef, useEffect, useMemo, useCallback } from "react";
import { useSession, signOut } from "next-auth/react";
import { useReactToPrint } from "react-to-print";
import {
  subDays,
  startOfMonth,
  subMonths,
  endOfMonth,
  startOfYear,
  subYears,
  endOfYear,
} from "date-fns";
import { format } from "@/lib/date-utils";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Building2,
  Calendar as CalendarIcon,
  Check,
  DollarSign,
  Filter,
  Layers,
  MinusSquare,
  Package,
  PlusSquare,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Tag,
  Truck,
  User as UserIcon,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { useAppSettings } from "@/app/hooks/useAppSettings";
import { ResourceManagementLayout } from "@/components/general/resource-management-layout";
import { PageHeader } from "@/components/general/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { StockAdjustmentsPrintTemplate } from "@/components/Template/stocks/StockAdjustmentsPrintTemplate";
import { cn } from "@/lib/utils";

// ── Standard ERP Column Header with Sort Controls ───────────────────────────
const DataTableColumnHeader = ({
  column,
  title,
  align = "left",
  className,
}) => {
  const isRight = align === "right";
  const isCenter = align === "center";
  const sorted = column.getIsSorted();

  if (!column.getCanSort()) {
    return (
      <div
        className={cn(
          "w-full text-[11px] font-medium uppercase tracking-wide text-muted-foreground",
          isRight ? "text-right" : isCenter ? "text-center" : "text-left",
          className
        )}
      >
        {title}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex w-full items-center",
        isRight ? "justify-end" : isCenter ? "justify-center" : "justify-start"
      )}
    >
      <button
        type="button"
        onClick={() => column.toggleSorting(sorted === "asc")}
        className={cn(
          "group/hdr -mx-1 inline-flex cursor-pointer items-center gap-1 rounded-md px-1 py-0.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground transition-colors hover:text-foreground",
          isRight && "flex-row-reverse",
          sorted && "text-foreground font-semibold",
          className
        )}
      >
        <span className="truncate">{title}</span>
        {sorted === "asc" ? (
          <ArrowUp className="h-3 w-3 shrink-0 text-emerald-600 dark:text-emerald-400" />
        ) : sorted === "desc" ? (
          <ArrowDown className="h-3 w-3 shrink-0 text-emerald-600 dark:text-emerald-400" />
        ) : (
          <ArrowUpDown className="h-3 w-3 shrink-0 opacity-40 transition-opacity group-hover/hdr:opacity-100" />
        )}
      </button>
    </div>
  );
};

// Date Presets for quick filtering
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
  { label: "All Time", getValue: () => ({ from: null, to: null }) },
];

export default function StockAdjustmentReport() {
  const { data: session } = useSession();
  const { formatCurrency } = useAppSettings();

  // Date range default: Last 30 Days
  const [date, setDate] = useState({
    from: subDays(new Date(), 30),
    to: new Date(),
  });

  const [activePreset, setActivePreset] = useState("all");
  const [selectedBranch, setSelectedBranch] = useState("all");

  const [secondaryFilters, setSecondaryFilters] = useState({
    product_id: "all",
    brand_id: "all",
    category_id: "all",
    supplier_id: "all",
    user_id: "all",
  });

  const [data, setData] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  // Metadata dropdowns
  const [products, setProducts] = useState([]);
  const [brands, setBrands] = useState([]);
  const [categories, setCategories] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [users, setUsers] = useState([]);
  const [branches, setBranches] = useState([]);

  // Fetch metadata filters in parallel
  const fetchMetadata = useCallback(async () => {
    if (!session?.accessToken) return;
    try {
      const [prodRes, brandRes, catRes, userRes, suppRes, branchRes] =
        await Promise.all([
          fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/products?size=100`, {
            headers: { Authorization: `Bearer ${session.accessToken}` },
          }),
          fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/brands`, {
            headers: { Authorization: `Bearer ${session.accessToken}` },
          }),
          fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/main-categories`, {
            headers: { Authorization: `Bearer ${session.accessToken}` },
          }),
          fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/users`, {
            headers: { Authorization: `Bearer ${session.accessToken}` },
          }),
          fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/suppliers`, {
            headers: { Authorization: `Bearer ${session.accessToken}` },
          }),
          fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/branches/active/list`, {
            headers: { Authorization: `Bearer ${session.accessToken}` },
          }),
        ]);

      const [prodData, brandData, catData, userData, suppData, branchData] =
        await Promise.all([
          prodRes.json(),
          brandRes.json(),
          catRes.json(),
          userRes.json(),
          suppRes.json(),
          branchRes.json(),
        ]);

      if (prodData.status === "success")
        setProducts(
          Array.isArray(prodData.data?.data)
            ? prodData.data.data
            : prodData.data?.products || []
        );
      if (brandData.status === "success")
        setBrands(
          Array.isArray(brandData.data?.data)
            ? brandData.data.data
            : brandData.data || []
        );
      if (catData.status === "success")
        setCategories(
          Array.isArray(catData.data?.data)
            ? catData.data.data
            : catData.data || []
        );
      if (userData.status === "success")
        setUsers(
          Array.isArray(userData.data?.data)
            ? userData.data.data
            : userData.data || []
        );
      if (suppData.status === "success")
        setSuppliers(
          Array.isArray(suppData.data?.data)
            ? suppData.data.data
            : suppData.data || []
        );
      if (branchData.status === "success")
        setBranches(Array.isArray(branchData.data) ? branchData.data : []);
    } catch (err) {
      console.error("Failed to fetch adjustment report metadata", err);
    }
  }, [session?.accessToken]);

  // Fetch adjustments data from API
  const fetchData = useCallback(async () => {
    if (!session?.accessToken) return;
    setIsLoading(true);
    try {
      const queryParams = new URLSearchParams({
        start_date: date?.from ? format(date.from, "yyyy-MM-dd") : "",
        end_date: date?.to ? format(date.to, "yyyy-MM-dd") : "",
        branch_id: selectedBranch,
        product_id: secondaryFilters.product_id,
        brand_id: secondaryFilters.brand_id,
        main_category_id: secondaryFilters.category_id,
        supplier_id: secondaryFilters.supplier_id,
        user_id: secondaryFilters.user_id,
        transaction_type: "all", // Filtered in-memory or globally
      });

      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/reports/advanced/transactions?${queryParams}`,
        {
          headers: { Authorization: `Bearer ${session.accessToken}` },
        }
      );
      const result = await res.json();

      if (res.status === 401) {
        signOut({ callbackUrl: "/login" });
        return;
      }

      if (result.status === "success") {
        setData(result.data || []);
      } else {
        toast.error(result.message || "Failed to fetch stock adjustments");
      }
    } catch (error) {
      console.error("Error fetching adjustments report:", error);
      toast.error("Failed to load stock adjustments");
    } finally {
      setIsLoading(false);
    }
  }, [session?.accessToken, date, selectedBranch, secondaryFilters]);

  useEffect(() => {
    fetchMetadata();
  }, [fetchMetadata]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Filter presets (Tabs)
  const filterPresets = useMemo(() => {
    const totalCount = data.length;
    const addCount = data.filter((d) => d.type === "addition").length;
    const subCount = data.filter((d) => d.type === "subtraction").length;
    const setCount = data.filter((d) => d.type === "set_to").length;

    return [
      { id: "all", label: "All Adjustments", count: totalCount },
      { id: "addition", label: "Additions", count: addCount },
      { id: "subtraction", label: "Subtractions", count: subCount },
      { id: "set_to", label: "Set To", count: setCount },
    ];
  }, [data]);

  // Filter data according to active tab preset and enrich with search text
  const processedData = useMemo(() => {
    let result = data;

    if (activePreset === "addition") {
      result = result.filter((item) => item.type === "addition");
    } else if (activePreset === "subtraction") {
      result = result.filter((item) => item.type === "subtraction");
    } else if (activePreset === "set_to") {
      result = result.filter((item) => item.type === "set_to");
    }

    return result.map((item) => ({
      ...item,
      searchText: `${item.item_name || ""} ${item.item_code || ""} ${item.barcode || ""} ${item.reason || ""} ${item.reason_category || ""} ${item.branch || ""} ${item.user || ""} ${item.supplier || ""}`.toLowerCase(),
    }));
  }, [data, activePreset]);

  // KPI summary metrics based on processed data
  const summary = useMemo(() => {
    let totalEvents = processedData.length;
    let additions = 0;
    let subtractions = 0;
    let setTos = 0;
    let netCostImpact = 0;
    let totalAdditionCost = 0;
    let totalSubtractionCost = 0;

    processedData.forEach((item) => {
      const qty = Number(item.quantity) || 0;
      const cost = Number(item.cost_price) || 0;
      if (item.type === "addition") {
        additions += qty;
        totalAdditionCost += qty * cost;
        netCostImpact += qty * cost;
      } else if (item.type === "subtraction") {
        subtractions += qty;
        totalSubtractionCost += qty * cost;
        netCostImpact -= qty * cost;
      } else if (item.type === "set_to") {
        setTos += 1;
      }
    });

    return {
      totalEvents,
      additions,
      subtractions,
      setTos,
      netCostImpact,
      totalAdditionCost,
      totalSubtractionCost,
    };
  }, [processedData]);

  // Industrial KPI Stat Cards Component
  const statCardsComponent = useMemo(
    () => (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 mb-2">
        {/* Total Adjustments */}
        <div className="bg-card rounded-xl p-4 border border-border shadow-xs flex items-center justify-between">
          <div className="flex flex-col min-w-0 pr-2">
            <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
              Total Adjustments
            </span>
            {isLoading ? (
              <Skeleton className="h-7 w-20 mt-1.5" />
            ) : (
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-xl font-bold text-foreground tabular-nums">
                  {summary.totalEvents.toLocaleString()}
                </span>
                <span className="text-xs text-muted-foreground">events</span>
              </div>
            )}
            <span className="text-[11px] text-muted-foreground/80 mt-1 truncate">
              Physical count updates & corrections
            </span>
          </div>
          <div className="p-2.5 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 shrink-0">
            <Layers className="w-5 h-5" />
          </div>
        </div>

        {/* Units Added (+) */}
        <div className="bg-card rounded-xl p-4 border border-border shadow-xs flex items-center justify-between">
          <div className="flex flex-col min-w-0 pr-2">
            <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
              Total Additions
            </span>
            {isLoading ? (
              <Skeleton className="h-7 w-24 mt-1.5" />
            ) : (
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                  +{summary.additions.toLocaleString()}
                </span>
                <span className="text-xs text-muted-foreground">units</span>
              </div>
            )}
            <span className="text-[11px] text-muted-foreground/80 mt-1 truncate">
              +{formatCurrency(summary.totalAdditionCost)} inventory value
            </span>
          </div>
          <div className="p-2.5 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 shrink-0">
            <PlusSquare className="w-5 h-5" />
          </div>
        </div>

        {/* Units Subtracted (-) */}
        <div className="bg-card rounded-xl p-4 border border-border shadow-xs flex items-center justify-between">
          <div className="flex flex-col min-w-0 pr-2">
            <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
              Total Deductions
            </span>
            {isLoading ? (
              <Skeleton className="h-7 w-24 mt-1.5" />
            ) : (
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-xl font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                  -{summary.subtractions.toLocaleString()}
                </span>
                <span className="text-xs text-muted-foreground">units</span>
              </div>
            )}
            <span className="text-[11px] text-muted-foreground/80 mt-1 truncate">
              -{formatCurrency(summary.totalSubtractionCost)} shrinkage / write-off
            </span>
          </div>
          <div className="p-2.5 rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 shrink-0">
            <MinusSquare className="w-5 h-5" />
          </div>
        </div>

        {/* Net Value Impact */}
        <div className="bg-card rounded-xl p-4 border border-border shadow-xs flex items-center justify-between">
          <div className="flex flex-col min-w-0 pr-2">
            <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
              Net Value Impact
            </span>
            {isLoading ? (
              <Skeleton className="h-7 w-28 mt-1.5" />
            ) : (
              <div className="flex items-baseline gap-1 mt-1">
                <span
                  className={cn(
                    "text-xl font-bold tabular-nums",
                    summary.netCostImpact > 0
                      ? "text-emerald-600 dark:text-emerald-400"
                      : summary.netCostImpact < 0
                        ? "text-rose-600 dark:text-rose-400"
                        : "text-foreground"
                  )}
                >
                  {summary.netCostImpact > 0
                    ? `+${formatCurrency(summary.netCostImpact)}`
                    : summary.netCostImpact < 0
                      ? `-${formatCurrency(Math.abs(summary.netCostImpact))}`
                      : formatCurrency(0)}
                </span>
              </div>
            )}
            <span className="text-[11px] text-muted-foreground/80 mt-1 truncate">
              Balance sheet financial change
            </span>
          </div>
          <div className="p-2.5 rounded-lg bg-primary/10 text-primary border border-primary/20 shrink-0">
            <DollarSign className="w-5 h-5" />
          </div>
        </div>
      </div>
    ),
    [summary, isLoading, formatCurrency]
  );

  // TanStack Table Columns matching Product Page Table Design
  const columns = useMemo(
    () => [
      // 1. PRODUCT DETAILS FIRST (Matching Product Page Table)
      {
        accessorKey: "item_name",
        id: "product",
        size: 270,
        minSize: 220,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Product Details" />
        ),
        cell: ({ row }) => {
          const item = row.original;
          const displaySku = item.item_code || null;
          return (
            <div className="flex w-full min-w-0 items-center gap-2.5 py-1">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-muted/40 text-muted-foreground">
                <Package className="h-4 w-4" />
              </div>
              <div className="flex min-w-0 flex-col">
                <span
                  className="block max-w-full truncate text-xs font-semibold text-foreground transition-colors hover:text-emerald-600 dark:hover:text-emerald-400 cursor-pointer"
                  title={item.item_name}
                >
                  {item.item_name || "Unnamed Product"}
                </span>
                <div className="mt-0.5 flex min-w-0 items-center gap-1.5 text-[11px] text-muted-foreground">
                  {displaySku ? (
                    <span className="font-mono">{displaySku}</span>
                  ) : (
                    <span className="italic opacity-60">No SKU</span>
                  )}
                  {item.barcode && item.barcode !== displaySku && (
                    <span className="font-mono text-[10px] text-muted-foreground/80">
                      ({item.barcode})
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        },
      },

      // 2. DATE & TIME (Fixed typography: Human-readable dd MMM yyyy + hh:mm a)
      {
        accessorKey: "date",
        id: "date",
        size: 135,
        minSize: 115,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Date & Time" />
        ),
        cell: ({ row }) => {
          const rawDate = row.original.date;
          if (!rawDate) return <span className="text-muted-foreground">—</span>;
          const dateObj = new Date(rawDate);
          return (
            <div className="flex flex-col text-xs leading-snug">
              <span className="font-medium text-foreground">
                {format(dateObj, "dd MMM yyyy")}
              </span>
              <span className="text-[11px] text-muted-foreground font-normal">
                {format(dateObj, "hh:mm a")}
              </span>
            </div>
          );
        },
      },

      // 3. BRANCH
      {
        accessorKey: "branch",
        id: "branch",
        size: 120,
        minSize: 100,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Branch" />
        ),
        cell: ({ row }) => (
          <Badge
            variant="outline"
            className="text-[10px] font-medium px-2 py-0.5 rounded border-border/80 text-muted-foreground bg-muted/30 whitespace-nowrap"
          >
            <Building2 className="w-2.5 h-2.5 mr-1 text-muted-foreground/70" />
            {row.original.branch || "Default"}
          </Badge>
        ),
      },

      // 4. TYPE
      {
        accessorKey: "type",
        id: "type",
        size: 110,
        minSize: 95,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Type" align="center" />
        ),
        cell: ({ row }) => {
          const type = row.original.type;
          return (
            <div className="flex justify-center">
              <Badge
                variant="outline"
                className={cn(
                  "text-[11px] font-medium px-2.5 py-0.5 rounded-md border shadow-none",
                  type === "addition"
                    ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
                    : type === "subtraction"
                      ? "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20"
                      : "bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/20"
                )}
              >
                {type === "addition"
                  ? "Addition"
                  : type === "subtraction"
                    ? "Subtraction"
                    : "Set To"}
              </Badge>
            </div>
          );
        },
      },

      // 5. REASON / NOTE
      {
        accessorKey: "reason",
        id: "reason",
        size: 150,
        minSize: 120,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Reason / Note" />
        ),
        cell: ({ row }) => {
          const reason = row.original.reason || row.original.reason_category;
          return (
            <span
              className="text-xs text-muted-foreground truncate block max-w-[170px]"
              title={reason || ""}
            >
              {reason || <span className="text-muted-foreground/40 italic">—</span>}
            </span>
          );
        },
      },

      // 6. PREVIOUS STOCK
      {
        accessorKey: "previous_stock",
        id: "previous_stock",
        size: 95,
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            title="Prev Stock"
            align="center"
          />
        ),
        cell: ({ row }) => (
          <div className="text-center text-xs font-medium text-muted-foreground tabular-nums">
            {row.original.previous_stock !== null
              ? Number(row.original.previous_stock).toLocaleString()
              : "—"}
          </div>
        ),
      },

      // 7. ADJUST QUANTITY
      {
        accessorKey: "quantity",
        id: "adjust_qty",
        size: 105,
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            title="Adjust Qty"
            align="center"
          />
        ),
        cell: ({ row }) => {
          const type = row.original.type;
          const qty = Number(row.original.quantity) || 0;
          return (
            <div className="flex justify-center">
              <span
                className={cn(
                  "font-bold text-xs px-2 py-0.5 rounded-md tabular-nums",
                  type === "addition"
                    ? "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10"
                    : type === "subtraction"
                      ? "text-rose-600 dark:text-rose-400 bg-rose-500/10"
                      : "text-blue-600 dark:text-blue-400 bg-blue-500/10"
                )}
              >
                {type === "addition" ? `+${qty}` : type === "subtraction" ? `-${qty}` : qty}
              </span>
            </div>
          );
        },
      },

      // 8. AFTER STOCK
      {
        accessorKey: "after_stock",
        id: "after_stock",
        size: 95,
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            title="After Stock"
            align="center"
          />
        ),
        cell: ({ row }) => (
          <div className="text-center text-xs font-semibold text-foreground tabular-nums">
            {row.original.after_stock !== null
              ? Number(row.original.after_stock).toLocaleString()
              : "—"}
          </div>
        ),
      },

      // 9. UNIT COST
      {
        accessorKey: "cost_price",
        id: "cost_price",
        size: 110,
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            title="Unit Cost"
            align="right"
          />
        ),
        cell: ({ row }) => (
          <div className="text-right text-xs font-medium text-muted-foreground tabular-nums">
            {formatCurrency(Number(row.original.cost_price || 0))}
          </div>
        ),
      },

      // 10. VALUE IMPACT
      {
        id: "line_impact",
        accessorFn: (row) => {
          const qty = Number(row.quantity) || 0;
          const cost = Number(row.cost_price) || 0;
          return row.type === "addition"
            ? qty * cost
            : row.type === "subtraction"
              ? -(qty * cost)
              : 0;
        },
        size: 125,
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            title="Value Impact"
            align="right"
          />
        ),
        cell: ({ row }) => {
          const qty = Number(row.original.quantity) || 0;
          const cost = Number(row.original.cost_price) || 0;
          const impact =
            row.original.type === "addition"
              ? qty * cost
              : row.original.type === "subtraction"
                ? -(qty * cost)
                : 0;

          return (
            <div className="text-right text-xs font-semibold tabular-nums">
              <span
                className={
                  impact > 0
                    ? "text-emerald-600 dark:text-emerald-400"
                    : impact < 0
                      ? "text-rose-600 dark:text-rose-400"
                      : "text-muted-foreground"
                }
              >
                {impact > 0
                  ? `+${formatCurrency(impact)}`
                  : impact < 0
                    ? `-${formatCurrency(Math.abs(impact))}`
                    : formatCurrency(0)}
              </span>
            </div>
          );
        },
      },

      // 11. SUPPLIER (Hidden by default or toggleable)
      {
        accessorKey: "supplier",
        id: "supplier",
        size: 130,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Supplier" />
        ),
        cell: ({ row }) => (
          <div className="flex flex-col text-xs">
            <span className="text-muted-foreground truncate">
              {row.original.supplier || "—"}
            </span>
            {row.original.grn_number && (
              <span className="text-[10px] text-muted-foreground/70">
                GRN: {row.original.grn_number}
              </span>
            )}
          </div>
        ),
      },

      // 12. ADJUSTED BY USER
      {
        accessorKey: "user",
        id: "user",
        size: 120,
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            title="Adjusted By"
            align="right"
          />
        ),
        cell: ({ row }) => (
          <div className="flex items-center justify-end gap-1.5 text-xs text-foreground pr-1">
            <span className="w-5 h-5 rounded-full bg-muted flex items-center justify-center text-[10px] font-bold text-muted-foreground uppercase shrink-0">
              {row.original.user ? row.original.user.charAt(0) : "U"}
            </span>
            <span className="truncate max-w-[90px]">{row.original.user || "—"}</span>
          </div>
        ),
      },

      // 13. HIDDEN SEARCH HELPER COLUMN
      {
        accessorKey: "searchText",
        id: "searchText",
        header: () => null,
        cell: () => null,
        enableSorting: false,
        enableHiding: false,
      },
    ],
    [formatCurrency]
  );

  // Export dataset for CSV / Excel
  const exportData = useMemo(() => {
    return processedData.map((item) => {
      const qty = Number(item.quantity) || 0;
      const cost = Number(item.cost_price) || 0;
      const impact =
        item.type === "addition"
          ? qty * cost
          : item.type === "subtraction"
            ? -(qty * cost)
            : 0;

      return {
        "Product Details": item.item_name || "-",
        SKU: item.item_code || "-",
        Barcode: item.barcode || "-",
        "Date & Time": item.date
          ? format(new Date(item.date), "yyyy-MM-dd HH:mm")
          : "-",
        Branch: item.branch || "Default",
        Type: item.type,
        Reason: item.reason || item.reason_category || "-",
        "Previous Stock":
          item.previous_stock !== null ? item.previous_stock : "-",
        "Adjust Qty": item.quantity,
        "After Stock": item.after_stock !== null ? item.after_stock : "-",
        "Unit Cost": item.cost_price,
        "Value Impact": impact,
        "Sale Price": item.sale_price,
        Supplier: item.supplier || "-",
        "GRN #": item.grn_number || "-",
        "Adjusted By": item.user || "-",
      };
    });
  }, [processedData]);

  const printRef = useRef();
  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: "Stock_Adjustments_Report",
  });

  const hasSecondaryFilters =
    secondaryFilters.product_id !== "all" ||
    secondaryFilters.brand_id !== "all" ||
    secondaryFilters.category_id !== "all" ||
    secondaryFilters.supplier_id !== "all" ||
    secondaryFilters.user_id !== "all";

  const resetSecondaryFilters = () => {
    setSecondaryFilters({
      product_id: "all",
      brand_id: "all",
      category_id: "all",
      supplier_id: "all",
      user_id: "all",
    });
  };

  // Extra Toolbar Controls (Date Range Popover, Branch Selector, More Filters Popover, Refresh)
  const extraActions = useMemo(
    () => (
      <div className="flex flex-wrap items-center gap-2">
        {/* Date Range Picker Popover */}
        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              className="h-8 border-border bg-card hover:bg-muted/60 text-xs font-medium text-foreground gap-2"
            >
              <CalendarIcon className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
              <span>
                {date?.from ? (
                  date.to ? (
                    <>
                      {format(date.from, "LLL dd, yyyy")} –{" "}
                      {format(date.to, "LLL dd, yyyy")}
                    </>
                  ) : (
                    format(date.from, "LLL dd, yyyy")
                  )
                ) : (
                  "All Time"
                )}
              </span>
            </Button>
          </PopoverTrigger>
          <PopoverContent
            className="w-auto p-0 border-border flex flex-col sm:flex-row shadow-xl bg-card"
            align="end"
          >
            <div className="flex flex-col border-b sm:border-b-0 sm:border-r border-border p-2 gap-1 min-w-[130px] bg-muted/20">
              <span className="text-[10px] font-bold text-muted-foreground px-2 py-1 uppercase tracking-wider">
                Presets
              </span>
              {DATE_PRESETS.map((preset) => (
                <Button
                  key={preset.label}
                  variant="ghost"
                  size="sm"
                  className="justify-start font-medium text-xs text-foreground/80 hover:text-emerald-500 hover:bg-emerald-500/10 h-7 px-2"
                  onClick={() => setDate(preset.getValue())}
                >
                  {preset.label}
                </Button>
              ))}
            </div>
            <Calendar
              mode="range"
              selected={date}
              onSelect={setDate}
              numberOfMonths={2}
            />
          </PopoverContent>
        </Popover>

        {/* Multi-Branch Filter */}
        <Select value={selectedBranch} onValueChange={setSelectedBranch}>
          <SelectTrigger className="h-8 w-[140px] sm:w-[160px] bg-card border-border shadow-xs text-xs font-medium">
            <Building2 className="h-3.5 w-3.5 mr-1.5 text-muted-foreground shrink-0" />
            <SelectValue placeholder="All Branches" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Branches</SelectItem>
            {branches.map((b) => (
              <SelectItem key={b.id} value={String(b.id)}>
                {b.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Secondary Filters Popover */}
        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              className={cn(
                "h-8 border-border bg-card hover:bg-muted/60 text-xs font-medium gap-1.5",
                hasSecondaryFilters &&
                  "border-emerald-500/50 text-emerald-600 dark:text-emerald-400 bg-emerald-500/10"
              )}
            >
              <Filter className="h-3.5 w-3.5" />
              <span>Filters</span>
              {hasSecondaryFilters && (
                <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                  (Active)
                </span>
              )}
            </Button>
          </PopoverTrigger>
          <PopoverContent
            className="w-72 p-3 rounded-xl border-border shadow-xl bg-card space-y-3"
            align="end"
          >
            <div className="flex items-center justify-between border-b border-border pb-2">
              <span className="text-xs font-semibold text-foreground">
                Secondary Filters
              </span>
              {hasSecondaryFilters && (
                <button
                  type="button"
                  onClick={resetSecondaryFilters}
                  className="text-[11px] font-medium text-rose-500 hover:text-rose-600 flex items-center gap-1"
                >
                  <X className="h-3 w-3" /> Reset
                </button>
              )}
            </div>

            {/* Product */}
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-muted-foreground uppercase">
                Product
              </label>
              <Select
                value={secondaryFilters.product_id}
                onValueChange={(val) =>
                  setSecondaryFilters((f) => ({ ...f, product_id: val }))
                }
              >
                <SelectTrigger className="h-7 w-full bg-card border-border text-xs">
                  <SelectValue placeholder="All Products" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Products</SelectItem>
                  {products.map((p) => (
                    <SelectItem key={p.id} value={String(p.id)}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Supplier */}
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-muted-foreground uppercase">
                Supplier
              </label>
              <Select
                value={secondaryFilters.supplier_id}
                onValueChange={(val) =>
                  setSecondaryFilters((f) => ({ ...f, supplier_id: val }))
                }
              >
                <SelectTrigger className="h-7 w-full bg-card border-border text-xs">
                  <SelectValue placeholder="All Suppliers" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Suppliers</SelectItem>
                  {suppliers.map((s) => (
                    <SelectItem key={s.id} value={String(s.id)}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Category */}
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-muted-foreground uppercase">
                Category
              </label>
              <Select
                value={secondaryFilters.category_id}
                onValueChange={(val) =>
                  setSecondaryFilters((f) => ({ ...f, category_id: val }))
                }
              >
                <SelectTrigger className="h-7 w-full bg-card border-border text-xs">
                  <SelectValue placeholder="All Categories" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Categories</SelectItem>
                  {categories.map((c) => (
                    <SelectItem key={c.id} value={String(c.id)}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Brand */}
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-muted-foreground uppercase">
                Brand
              </label>
              <Select
                value={secondaryFilters.brand_id}
                onValueChange={(val) =>
                  setSecondaryFilters((f) => ({ ...f, brand_id: val }))
                }
              >
                <SelectTrigger className="h-7 w-full bg-card border-border text-xs">
                  <SelectValue placeholder="All Brands" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Brands</SelectItem>
                  {brands.map((b) => (
                    <SelectItem key={b.id} value={String(b.id)}>
                      {b.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* User */}
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-muted-foreground uppercase">
                Adjusted By User
              </label>
              <Select
                value={secondaryFilters.user_id}
                onValueChange={(val) =>
                  setSecondaryFilters((f) => ({ ...f, user_id: val }))
                }
              >
                <SelectTrigger className="h-7 w-full bg-card border-border text-xs">
                  <SelectValue placeholder="All Users" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Users</SelectItem>
                  {users.map((u) => (
                    <SelectItem key={u.id} value={String(u.id)}>
                      {u.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </PopoverContent>
        </Popover>

        {/* Refresh Button */}
        <Button
          variant="outline"
          size="icon"
          className="h-8 w-8 border-border bg-card hover:bg-muted/60"
          onClick={fetchData}
          disabled={isLoading}
          title="Refresh adjustments"
        >
          <RefreshCw
            className={cn(
              "h-3.5 w-3.5 text-muted-foreground",
              isLoading && "animate-spin text-emerald-500"
            )}
          />
        </Button>
      </div>
    ),
    [
      date,
      selectedBranch,
      branches,
      hasSecondaryFilters,
      secondaryFilters,
      products,
      suppliers,
      categories,
      brands,
      users,
      isLoading,
      fetchData,
    ]
  );

  return (
    <>
      <ResourceManagementLayout
        data={processedData}
        columns={columns}
        isLoading={isLoading}
        keepLayoutOnLoading
        headerTitle={
          <PageHeader
            title="Stock Adjustments"
            description="Audit physical count reconciliations, shrinkage, wastage, and manual stock updates."
            icon={RotateCcw}
          />
        }
        statCardsComponent={statCardsComponent}
        extraActions={extraActions}
        searchPlaceholder="Search product, SKU, reason, branch, user..."
        searchColumn="searchText"
        filterPresets={filterPresets}
        activePresetId={activePreset}
        onSelectPreset={setActivePreset}
        exportData={exportData}
        exportFileName="Stock_Adjustments_Report"
        showExport={true}
        showPrint={true}
        onPrint={handlePrint}
        enablePagination={true}
        defaultPageSize={20}
        storageKey="stock-adjustments-table-v3"
      />

      {/* Hidden Print Template */}
      <div style={{ display: "none" }}>
        <StockAdjustmentsPrintTemplate
          ref={printRef}
          data={processedData}
          dateRange={date}
          stats={{
            totalTransactions: summary.totalEvents,
            additions: summary.additions,
            subtractions: summary.subtractions,
            netCostImpact: summary.netCostImpact,
          }}
          selectedColumns={{
            item_name: true,
            date: true,
            branch: true,
            type: true,
            reason: true,
            previous_stock: true,
            adjust_qty: true,
            after_stock: true,
            cost_price: true,
            line_impact: true,
            supplier: true,
            user: true,
          }}
        />
      </div>
    </>
  );
}