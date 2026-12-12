"use client";

import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import {
  Package,
  AlertTriangle,
  TrendingDown,
  TrendingUp,
  Search,
  RefreshCcw,
  Activity,
  Box,
  History,
  Barcode as BarcodeIcon,
  Copy,
  Check,
  Building2,
  CheckCircle2,
  Eye,
  Calendar,
  X,
  PieChart,
  ArrowUpDown,
  Clock,
  Sparkles,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { getLowStockThreshold } from "@/lib/stock-threshold";
import { ResourceManagementLayout } from "@/components/general/resource-management-layout";
import { PageHeader } from "@/components/general/page-header";
import { ItemThumbnail } from "@/components/common/ItemThumbnail";
import { getBranchIdClient, setBranchIdClient } from "@/lib/branch-cookie";
import { format as formatDate } from "@/lib/date-utils";
import { usePermission } from "@/hooks/use-permission";
import ProductStockDetailSheet from "./ProductStockDetailSheet";

const BarcodeCopyButton = React.memo(({ barcode }) => {
  const [copied, setCopied] = useState(false);
  if (!barcode) {
    return <span className="text-muted-foreground/40 text-xs italic">—</span>;
  }

  const handleCopy = (e) => {
    e.stopPropagation();
    if (copied) return;
    try {
      navigator.clipboard.writeText(barcode);
    } catch {}
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className={cn(
        "group relative h-6 px-2 rounded-md text-xs inline-flex items-center gap-1.5 font-mono font-medium border select-none transition-all duration-200 will-change-transform active:scale-95 cursor-pointer",
        copied
          ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 ring-1 ring-emerald-500/30"
          : "text-emerald-700 dark:text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/20 border-emerald-500/20"
      )}
      title={copied ? "Copied!" : "Click to copy barcode"}
    >
      <BarcodeIcon className="h-3 w-3 shrink-0 opacity-70 group-hover:opacity-100" />
      <span>{barcode}</span>
      <div className="relative size-3 shrink-0">
        <Copy
          className={cn(
            "absolute inset-0 size-3 transition-all duration-200 ease-out will-change-transform",
            copied
              ? "opacity-0 scale-50 rotate-12"
              : "opacity-60 scale-100 rotate-0 group-hover:opacity-100"
          )}
        />
        <Check
          className={cn(
            "absolute inset-0 size-3 stroke-[2.5] text-emerald-600 dark:text-emerald-400 transition-all duration-200 ease-out will-change-transform",
            copied
              ? "opacity-100 scale-100 rotate-0"
              : "opacity-0 scale-50 -rotate-12"
          )}
        />
      </div>
      <span
        className={cn(
          "overflow-hidden text-[10px] font-bold text-emerald-700 dark:text-emerald-400 whitespace-nowrap transition-all duration-200 ease-out",
          copied ? "max-w-[48px] opacity-100 ml-0.5" : "max-w-0 opacity-0"
        )}
      >
        Copied
      </span>
    </button>
  );
});

BarcodeCopyButton.displayName = "BarcodeCopyButton";

const stockSearchText = (item) => [
  item.product?.name,
  item.product?.sku,
  item.product?.code,
  item.product?.barcode,
  item.variant?.name,
  item.variant?.sku,
  item.variant?.code,
  item.variant?.barcode,
].filter(Boolean).join(" ").toLowerCase();

export default function InventoryInsightsDashboard() {
  const { data: session, status } = useSession();
  const { formatCurrency, inventory } = useAppSettings();
  const { canViewCost } = usePermission();
  const hasCostPermission = canViewCost();
  const globalThreshold = inventory?.default_low_stock_threshold;
  const searchParams = useSearchParams();

  // Data States
  const [loading, setLoading] = useState(true);
  const [stockItems, setStockItems] = useState([]);
  const [expiringItems, setExpiringItems] = useState([]);
  const [branches, setBranches] = useState([]);
  const [summaryStats, setSummaryStats] = useState({
    totalItems: 0,
    lowStock: 0,
    outOfStock: 0,
    expiringSoon: 0,
    totalQty: 0,
  });

  // Filters & Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [refreshKey, setRefreshKey] = useState(0);
  const [filterStatus, setFilterStatus] = useState("all"); // 'all', 'healthy', 'low', 'out'
  const [searchQuery, setSearchQuery] = useState(searchParams.get("q") || "");
  const ownSearchUrl = useRef(null);

  const [selectedBranch, setSelectedBranch] = useState(() => {
    if (typeof window !== "undefined") {
      try {
        return getBranchIdClient() || "all";
      } catch {
        return "all";
      }
    }
    return "all";
  });

  // Expiration watchlist states
  const [expirySearchQuery, setExpirySearchQuery] = useState(searchParams.get("expiry_q") || "");
  const [debouncedExpirySearch, setDebouncedExpirySearch] = useState(searchParams.get("expiry_q") || "");
  const [expireFilterStatus, setExpireFilterStatus] = useState("all");

  // Detail Sheet state
  const [selectedItem, setSelectedItem] = useState(null);

  // Sync URL search params
  useEffect(() => {
    if (ownSearchUrl.current === searchParams.toString()) {
      ownSearchUrl.current = null;
      return;
    }
    ownSearchUrl.current = null;
    const q = searchParams.get("q") || "";
    setSearchQuery((previous) => previous === q ? previous : q);
    const expiry_q = searchParams.get("expiry_q") || "";
    setExpirySearchQuery((previous) => previous === expiry_q ? previous : expiry_q);
    setDebouncedExpirySearch((previous) => previous === expiry_q ? previous : expiry_q);
  }, [searchParams]);

  // Debounce search input & sync URL
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedExpirySearch(expirySearchQuery);

      const currentParams = new URLSearchParams(window.location.search);
      const currentQ = currentParams.get("q") || "";
      const currentExpiryQ = currentParams.get("expiry_q") || "";

      if (searchQuery !== currentQ || expirySearchQuery !== currentExpiryQ) {
        const params = currentParams;
        if (searchQuery) {
          params.set("q", searchQuery);
        } else {
          params.delete("q");
        }

        if (expirySearchQuery) {
          params.set("expiry_q", expirySearchQuery);
        } else {
          params.delete("expiry_q");
        }
        ownSearchUrl.current = params.toString();
        window.history.replaceState(
          null,
          "",
          `${window.location.pathname}?${params.toString()}${window.location.hash}`
        );
      }
    }, 100);
    return () => clearTimeout(timer);
  }, [searchQuery, expirySearchQuery]);

  // Fetch branches
  const fetchBranches = useCallback(async () => {
    if (!session?.accessToken) return;
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/branches`, {
        headers: { Authorization: `Bearer ${session.accessToken}` },
      });
      const data = await res.json();
      if (data.status === "success") {
        setBranches(data.data.data || []);
      }
    } catch (error) {
      console.error("Error fetching branches:", error);
    }
  }, [session?.accessToken]);

  // Load the complete stock catalog once; search, status and pagination are local.
  const fetchData = useCallback(
    async (signal) => {
      if (!session?.accessToken) return;
      setLoading(true);
      try {
        const dashboardUrl = new URL(
          `${process.env.NEXT_PUBLIC_API_BASE_URL}/reports/stocks/summary`
        );
        dashboardUrl.searchParams.set("size", "10000");
        if (refreshKey) dashboardUrl.searchParams.set("_ts", String(refreshKey));
        if (selectedBranch && selectedBranch !== "all") {
          dashboardUrl.searchParams.set("branch_id", selectedBranch);
        }

        const expiringUrl = new URL(
          `${process.env.NEXT_PUBLIC_API_BASE_URL}/reports/stocks/expiring`
        );
        if (selectedBranch && selectedBranch !== "all") {
          expiringUrl.searchParams.append("branch_id", selectedBranch);
        }

        const headers = { Authorization: `Bearer ${session.accessToken}` };
        const request = { headers, signal, cache: "no-store" };
        const loadStocks = async () => {
          const items = [];
          let page = 1;
          let stats;
          let pages;
          do {
            dashboardUrl.searchParams.set("page", String(page));
            const response = await fetch(dashboardUrl.toString(), request);
            if (!response.ok) throw new Error("Failed to load stock catalog");
            const result = await response.json();
            if (result.status !== "success") throw new Error(result.message || "Failed to load stock catalog");
            items.push(...(result.data.data || []));
            stats = result.data.pagination?.stats;
            pages = result.data.pagination?.pages || 1;
            page++;
          } while (page <= pages);
          return { items, stats };
        };

        const [stockResult, expiringRes] = await Promise.all([
          loadStocks(),
          fetch(expiringUrl.toString(), request),
        ]);
        if (!expiringRes.ok) throw new Error("Failed to load expiration watchlist");
        const expiringData = await expiringRes.json();
        if (signal?.aborted) return;
        setStockItems(stockResult.items);
        if (stockResult.stats) {
          setSummaryStats((prev) => ({ ...prev, ...stockResult.stats }));
        }

        if (expiringData.status === "success") {
          const list = expiringData.data || [];
          setExpiringItems(list);
          setSummaryStats((prev) => ({
            ...prev,
            expiringSoon: list.filter((i) => i.expiration_status !== "normal").length,
          }));
        }
      } catch (error) {
        if (signal?.aborted) return;
        console.error("Error fetching inventory data:", error);
        toast.error("Failed to load inventory insights");
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [session?.accessToken, selectedBranch, refreshKey]
  );

  useEffect(() => {
    if (status === "authenticated") {
      fetchBranches();
    }
  }, [status, fetchBranches]);

  useEffect(() => {
    if (status === "authenticated") {
      const controller = new AbortController();
      fetchData(controller.signal);
      return () => controller.abort();
    }
  }, [fetchData, status]);

  const handleBranchChange = (branchId) => {
    setSelectedBranch(branchId);
    setBranchIdClient(String(branchId));
    setCurrentPage(1);
  };

  const handleSearchChange = useCallback((val) => {
    setSearchQuery(val);
    setCurrentPage(1);
  }, []);

  const getStatusInfo = useCallback((qty, threshold) => {
    if (qty <= 0) {
      return {
        label: "Out of Stock",
        color: "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20",
        dot: "bg-red-500",
        text: "text-red-600 dark:text-red-400",
      };
    }
    const stockThreshold = getLowStockThreshold(threshold, globalThreshold);
    if (qty <= stockThreshold) {
      return {
        label: "Low Stock",
        color: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20",
        dot: "bg-amber-500",
        text: "text-amber-600 dark:text-amber-400",
      };
    }
    return {
      label: "Healthy",
      color: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
      dot: "bg-emerald-500",
      text: "text-emerald-600 dark:text-emerald-400",
    };
  }, [globalThreshold]);

  const filteredStockItems = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return stockItems.filter((item) => {
      if (query && !stockSearchText(item).includes(query)) return false;
      const qty = Number(item.quantity || 0);
      const threshold = getLowStockThreshold(item.variant?.low_stock_threshold, globalThreshold);
      if (filterStatus === "out") return qty <= 0;
      if (filterStatus === "low") return qty > 0 && qty <= threshold;
      if (filterStatus === "healthy") return qty > threshold;
      return true;
    });
  }, [stockItems, searchQuery, filterStatus, globalThreshold]);
  const totalPages = Math.max(1, Math.ceil(filteredStockItems.length / pageSize));
  const visibleStockItems = useMemo(
    () => filteredStockItems.slice((currentPage - 1) * pageSize, currentPage * pageSize),
    [filteredStockItems, currentPage, pageSize]
  );

  // Derived KPI values
  const healthyCount = Math.max(
    0,
    summaryStats.totalItems - summaryStats.lowStock - summaryStats.outOfStock
  );
  const healthPercent =
    summaryStats.totalItems > 0
      ? Math.round((healthyCount / summaryStats.totalItems) * 100)
      : 100;

  // Filter Presets for ResourceManagementLayout
  const filterPresets = useMemo(
    () => [
      {
        id: "all",
        label: "All Items",
        count: summaryStats.totalItems,
        icon: <Package className="h-3.5 w-3.5" />,
      },
      {
        id: "healthy",
        label: "Healthy Stock",
        count: healthyCount,
        icon: <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />,
      },
      {
        id: "low",
        label: "Low Stock",
        count: summaryStats.lowStock,
        icon: <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />,
      },
      {
        id: "out",
        label: "Out of Stock",
        count: summaryStats.outOfStock,
        icon: <TrendingDown className="h-3.5 w-3.5 text-red-500" />,
      },
    ],
    [summaryStats, healthyCount]
  );

  // TanStack Table Columns
  const columns = useMemo(
    () => [
      {
        accessorKey: "details",
        accessorFn: stockSearchText,
        // The complete catalog is filtered before pagination, not just the visible page.
        filterFn: () => true,
        header: ({ column }) => (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
            className="h-8 -ml-3 px-3 font-semibold text-xs text-muted-foreground hover:text-foreground gap-1.5"
          >
            Product & Identifiers
            <ArrowUpDown className="h-3 w-3" />
          </Button>
        ),
        sortingFn: (rowA, rowB) => {
          const itemA = rowA.original;
          const itemB = rowB.original;
          const isVarA = itemA.variant?.name && itemA.variant?.name !== "Default";
          const isVarB = itemB.variant?.name && itemB.variant?.name !== "Default";
          const nameA = isVarA ? itemA.variant.name : itemA.product?.name || "";
          const nameB = isVarB ? itemB.variant.name : itemB.product?.name || "";
          return nameA.localeCompare(nameB);
        },
        cell: ({ row }) => {
          const item = row.original;
          const isVariantProduct =
            item.variant?.name && item.variant?.name !== "Default";
          const mainName = isVariantProduct
            ? item.variant.name
            : item.product?.name || "Product";
          const subName = isVariantProduct
            ? item.product?.name
            : item.variant?.name || "Standard";

          return (
            <div className="flex items-center gap-3 py-1">
              <ItemThumbnail
                image={item.variant?.image || item.product?.image}
                name={mainName}
                className="h-10 w-10 rounded-lg shrink-0 border border-border/70"
                iconClassName="h-5 w-5 text-muted-foreground/40"
              />
              <div className="min-w-0 max-w-[280px] sm:max-w-[360px]">
                <h4
                  className="font-semibold text-xs text-foreground truncate leading-snug"
                  title={mainName}
                >
                  {mainName}
                </h4>
                {isVariantProduct && (
                  <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                    {subName}
                  </p>
                )}
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: "sku",
        header: ({ column }) => (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
            className="h-8 -ml-3 px-3 font-semibold text-xs text-muted-foreground hover:text-foreground gap-1.5"
          >
            SKU
            <ArrowUpDown className="h-3 w-3" />
          </Button>
        ),
        sortingFn: (rowA, rowB) => {
          const skuA =
            rowA.original.variant?.sku ||
            rowA.original.product?.code ||
            rowA.original.product?.sku ||
            "";
          const skuB =
            rowB.original.variant?.sku ||
            rowB.original.product?.code ||
            rowB.original.product?.sku ||
            "";
          return skuA.localeCompare(skuB);
        },
        cell: ({ row }) => {
          const sku =
            row.original.variant?.sku ||
            row.original.product?.code ||
            row.original.product?.sku;
          if (!sku) {
            return (
              <span className="text-muted-foreground/40 text-xs italic">—</span>
            );
          }
          return (
            <span className="text-xs font-mono font-medium text-foreground bg-muted/50 px-2 py-0.5 rounded border border-border/60">
              {sku}
            </span>
          );
        },
      },
      {
        accessorKey: "barcode",
        header: ({ column }) => (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
            className="h-8 -ml-3 px-3 font-semibold text-xs text-muted-foreground hover:text-foreground gap-1.5"
          >
            Barcode
            <ArrowUpDown className="h-3 w-3" />
          </Button>
        ),
        sortingFn: (rowA, rowB) => {
          const bA =
            rowA.original.variant?.barcode ||
            rowA.original.product?.barcode ||
            "";
          const bB =
            rowB.original.variant?.barcode ||
            rowB.original.product?.barcode ||
            "";
          return bA.localeCompare(bB);
        },
        cell: ({ row }) => {
          const barcode =
            row.original.variant?.barcode || row.original.product?.barcode;
          return <BarcodeCopyButton barcode={barcode} />;
        },
      },
      {
        accessorKey: "branch",
        header: "Branch",
        cell: ({ row }) => (
          <span className="text-xs font-medium text-muted-foreground inline-flex items-center gap-1.5">
            <Building2 className="h-3 w-3 text-muted-foreground/60" />
            {row.original.branch?.name || "All Branches"}
          </span>
        ),
      },
      {
        accessorKey: "category",
        header: "Category",
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground font-medium">
            {row.original.product?.main_category?.name || "—"}
          </span>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => {
          const item = row.original;
          const qty = parseFloat(item.quantity || 0);
          const status = getStatusInfo(qty, item.variant?.low_stock_threshold);

          return (
            <Badge
              variant="outline"
              className={cn(
                "px-2 py-0.5 text-[11px] font-medium border shadow-none w-fit",
                status.color
              )}
            >
              {status.label}
            </Badge>
          );
        },
      },
      ...(hasCostPermission
        ? [
            {
              accessorKey: "costPrice",
              header: ({ column }) => (
                <div className="text-right">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
                    className="h-8 px-2 font-semibold text-xs text-muted-foreground hover:text-foreground gap-1.5 ml-auto"
                  >
                    Cost Price
                    <ArrowUpDown className="h-3 w-3" />
                  </Button>
                </div>
              ),
              sortingFn: (rowA, rowB) => {
                const valA = parseFloat(rowA.original.variant?.cost_price || 0);
                const valB = parseFloat(rowB.original.variant?.cost_price || 0);
                return valA - valB;
              },
              cell: ({ row }) => (
                <div className="text-right text-xs font-medium text-muted-foreground tabular-nums">
                  {formatCurrency(row.original.variant?.cost_price || 0)}
                </div>
              ),
            },
          ]
        : []),
      {
        accessorKey: "sellingPrice",
        header: ({ column }) => (
          <div className="text-right">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
              className="h-8 px-2 font-semibold text-xs text-muted-foreground hover:text-foreground gap-1.5 ml-auto"
            >
              Selling Price
              <ArrowUpDown className="h-3 w-3" />
            </Button>
          </div>
        ),
        sortingFn: (rowA, rowB) => {
          const valA = parseFloat(rowA.original.variant?.price || 0);
          const valB = parseFloat(rowB.original.variant?.price || 0);
          return valA - valB;
        },
        cell: ({ row }) => (
          <div className="text-right text-xs font-semibold text-foreground tabular-nums">
            {formatCurrency(row.original.variant?.price || 0)}
          </div>
        ),
      },
      {
        accessorKey: "mrpPrice",
        header: () => <div className="text-right">MRP</div>,
        cell: ({ row }) => {
          const mrp = row.original.batches?.[0]?.mrp_price;
          return (
            <div className="text-right text-xs font-medium text-muted-foreground tabular-nums">
              {mrp ? formatCurrency(mrp) : "—"}
            </div>
          );
        },
      },
      {
        accessorKey: "totalBatches",
        header: () => <div className="text-center">Batches</div>,
        cell: ({ row }) => {
          const count =
            row.original.batches?.length || (row.original.batch_number ? 1 : 0);
          return (
            <div className="flex justify-center">
              <span
                className={cn(
                  "px-2 py-0.5 rounded-md text-[11px] font-semibold border tabular-nums",
                  count > 0
                    ? "bg-indigo-500/10 text-indigo-700 dark:text-indigo-400 border-indigo-500/20"
                    : "bg-muted/40 text-muted-foreground border-border/50"
                )}
              >
                {count}
              </span>
            </div>
          );
        },
      },
      {
        accessorKey: "onHand",
        header: ({ column }) => (
          <div className="text-right pr-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
              className="h-8 px-2 font-semibold text-xs text-muted-foreground hover:text-foreground gap-1.5 ml-auto"
            >
              On Hand
              <ArrowUpDown className="h-3 w-3" />
            </Button>
          </div>
        ),
        sortingFn: (rowA, rowB) => {
          const valA = parseFloat(rowA.original.quantity || 0);
          const valB = parseFloat(rowB.original.quantity || 0);
          return valA - valB;
        },
        cell: ({ row }) => {
          const item = row.original;
          const qty = parseFloat(item.quantity || 0);
          const status = getStatusInfo(qty, item.variant?.low_stock_threshold);

          return (
            <div className="text-right pr-2">
              <span className={cn("text-xs font-bold tabular-nums", status.text)}>
                {Number.isInteger(qty) ? qty : qty.toFixed(2)}
              </span>{" "}
              <span className="text-[10px] text-muted-foreground font-normal">
                {item.product?.unit?.short_name || "Units"}
              </span>
            </div>
          );
        },
      },
      {
        id: "actions",
        header: "",
        cell: ({ row }) => (
          <div className="flex justify-end pr-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={(e) => {
                e.stopPropagation();
                setSelectedItem(row.original);
              }}
              className="h-7 w-7 text-muted-foreground hover:text-foreground hover:bg-muted rounded-md"
              title="Inspect stock details"
            >
              <Eye className="h-3.5 w-3.5" />
            </Button>
          </div>
        ),
      },
    ],
    [formatCurrency, getStatusInfo, hasCostPermission]
  );

  // Top KPI Overview - Compact Shopify Polaris Style Strip
  const statCards = (
    <div className="bg-card border border-border/80 rounded-xl shadow-2xs overflow-hidden">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 divide-y sm:divide-y-0 divide-x-0 sm:divide-x divide-border/60">
        {/* Total Products */}
        <button
          type="button"
          onClick={() => {
            setFilterStatus("all");
            setCurrentPage(1);
          }}
          className={cn(
            "p-3 sm:px-4 sm:py-2.5 text-left transition-colors flex flex-col justify-between group cursor-pointer relative",
            filterStatus === "all" ? "bg-muted/40" : "hover:bg-muted/20"
          )}
        >
          {filterStatus === "all" && (
            <div className="absolute top-0 left-0 right-0 h-0.5 bg-emerald-500" />
          )}
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-medium text-muted-foreground truncate">
              Total Products
            </span>
            <Package className="h-3.5 w-3.5 text-muted-foreground/60 shrink-0" />
          </div>
          <div className="flex items-baseline gap-1.5 mt-1">
            <span className="text-lg font-bold tracking-tight tabular-nums text-foreground">
              {summaryStats.totalItems.toLocaleString()}
            </span>
            <span className="text-[10px] text-muted-foreground">variants</span>
          </div>
        </button>

        {/* Out of Stock */}
        <button
          type="button"
          onClick={() => {
            setFilterStatus("out");
            setCurrentPage(1);
          }}
          className={cn(
            "p-3 sm:px-4 sm:py-2.5 text-left transition-colors flex flex-col justify-between group cursor-pointer relative",
            filterStatus === "out" ? "bg-red-500/10" : "hover:bg-red-500/5",
            summaryStats.outOfStock > 0 && "bg-red-500/[0.03]"
          )}
        >
          {filterStatus === "out" && (
            <div className="absolute top-0 left-0 right-0 h-0.5 bg-red-500" />
          )}
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-medium text-muted-foreground truncate flex items-center gap-1.5">
              <span className="size-1.5 rounded-full bg-red-500 shrink-0" />
              Out of Stock
            </span>
            <TrendingDown className="h-3.5 w-3.5 text-red-500/70 shrink-0" />
          </div>
          <div className="flex items-baseline gap-1.5 mt-1">
            <span
              className={cn(
                "text-lg font-bold tracking-tight tabular-nums",
                summaryStats.outOfStock > 0
                  ? "text-red-600 dark:text-red-400"
                  : "text-foreground"
              )}
            >
              {summaryStats.outOfStock.toLocaleString()}
            </span>
            <span className="text-[10px] text-muted-foreground">critical</span>
          </div>
        </button>

        {/* Low Stock */}
        <button
          type="button"
          onClick={() => {
            setFilterStatus("low");
            setCurrentPage(1);
          }}
          className={cn(
            "p-3 sm:px-4 sm:py-2.5 text-left transition-colors flex flex-col justify-between group cursor-pointer relative",
            filterStatus === "low" ? "bg-amber-500/10" : "hover:bg-amber-500/5",
            summaryStats.lowStock > 0 && "bg-amber-500/[0.03]"
          )}
        >
          {filterStatus === "low" && (
            <div className="absolute top-0 left-0 right-0 h-0.5 bg-amber-500" />
          )}
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-medium text-muted-foreground truncate flex items-center gap-1.5">
              <span className="size-1.5 rounded-full bg-amber-500 shrink-0" />
              Low Stock
            </span>
            <AlertTriangle className="h-3.5 w-3.5 text-amber-500/70 shrink-0" />
          </div>
          <div className="flex items-baseline gap-1.5 mt-1">
            <span
              className={cn(
                "text-lg font-bold tracking-tight tabular-nums",
                summaryStats.lowStock > 0
                  ? "text-amber-600 dark:text-amber-400"
                  : "text-foreground"
              )}
            >
              {summaryStats.lowStock.toLocaleString()}
            </span>
            <span className="text-[10px] text-muted-foreground">to reorder</span>
          </div>
        </button>

        {/* Expiring Soon */}
        <button
          type="button"
          onClick={() => {
            const el = document.getElementById("expiration-watchlist");
            if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
          }}
          className={cn(
            "p-3 sm:px-4 sm:py-2.5 text-left transition-colors flex flex-col justify-between group cursor-pointer relative",
            summaryStats.expiringSoon > 0
              ? "bg-orange-500/[0.03] hover:bg-orange-500/5"
              : "hover:bg-muted/20"
          )}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-medium text-muted-foreground truncate flex items-center gap-1.5">
              {summaryStats.expiringSoon > 0 && (
                <span className="size-1.5 rounded-full bg-orange-500 shrink-0" />
              )}
              Expiring Soon
            </span>
            <History className="h-3.5 w-3.5 text-orange-500/70 shrink-0" />
          </div>
          <div className="flex items-baseline gap-1.5 mt-1">
            <span
              className={cn(
                "text-lg font-bold tracking-tight tabular-nums",
                summaryStats.expiringSoon > 0
                  ? "text-orange-600 dark:text-orange-400"
                  : "text-foreground"
              )}
            >
              {summaryStats.expiringSoon.toLocaleString()}
            </span>
            <span className="text-[10px] text-muted-foreground">batches</span>
          </div>
        </button>

        {/* Total On-Hand */}
        <div className="p-3 sm:px-4 sm:py-2.5 flex flex-col justify-between bg-card">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-medium text-muted-foreground truncate">
              Total On-Hand
            </span>
            <Box className="h-3.5 w-3.5 text-emerald-600/70 dark:text-emerald-400/70 shrink-0" />
          </div>
          <div className="flex items-baseline gap-1.5 mt-1">
            <span className="text-lg font-bold tracking-tight tabular-nums text-foreground">
              {Number(summaryStats.totalQty || 0).toLocaleString(undefined, {
                maximumFractionDigits: 0,
              })}
            </span>
            <span className="text-[10px] text-muted-foreground">units</span>
          </div>
        </div>

        {/* Stock Health */}
        <div className="p-3 sm:px-4 sm:py-2.5 flex flex-col justify-between bg-card">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-medium text-muted-foreground truncate">
              Stock Health
            </span>
            <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
              {healthyCount} healthy
            </span>
          </div>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <span className="text-lg font-bold tracking-tight tabular-nums text-foreground">
              {healthPercent}%
            </span>
            <div className="w-14 sm:w-16 bg-muted rounded-full h-1.5 overflow-hidden shrink-0">
              <div
                className="bg-emerald-500 h-full rounded-full transition-all duration-500"
                style={{ width: `${healthPercent}%` }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <ResourceManagementLayout
        data={visibleStockItems}
        columns={columns}
        isLoading={loading}
        keepLayoutOnLoading
        headerTitle={
          <PageHeader
            title="Stock Reports & Inventory Insights"
            icon={PieChart}
            iconColor="text-emerald-600 dark:text-emerald-400"
            iconBg="bg-emerald-500/10 dark:bg-emerald-500/20 border-emerald-500/20"
          />
        }
        statCardsComponent={statCards}
        searchPlaceholder="Search products by name, SKU, or barcode..."
        searchColumn="details"
        searchValue={searchQuery}
        onSearchChange={handleSearchChange}
        filterPresets={filterPresets}
        activePresetId={filterStatus}
        onSelectPreset={(id) => {
          setFilterStatus(id);
          setCurrentPage(1);
        }}
        initialColumnVisibility={{
          branch: false,
          category: false,
          mrpPrice: false,
          costPrice: false,
        }}
        storageKey="inventory-insights-columns-v3"
        extraActions={
          <div className="flex items-center gap-2">
            {/* Branch Selector */}
            <Select value={selectedBranch} onValueChange={handleBranchChange}>
              <SelectTrigger className="w-[150px] sm:w-[170px] h-8 bg-card border-border rounded-lg text-xs font-medium shadow-none">
                <Building2 className="h-3.5 w-3.5 text-muted-foreground mr-1.5 shrink-0" />
                <SelectValue placeholder="All Branches" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all" className="text-xs">
                  All Branches
                </SelectItem>
                {branches.map((b) => (
                  <SelectItem key={b.id} value={String(b.id)} className="text-xs">
                    {b.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Jump to Expiration Watchlist */}
            {summaryStats.expiringSoon > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  const el = document.getElementById("expiration-watchlist");
                  if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
                }}
                className="h-8 gap-1.5 text-xs font-medium border-orange-500/30 text-orange-600 dark:text-orange-400 bg-orange-500/5 hover:bg-orange-500/10 shadow-none"
              >
                <History className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Expiring</span>
                <Badge
                  variant="secondary"
                  className="px-1.5 py-0 text-[10px] bg-orange-500/20 text-orange-700 dark:text-orange-300 font-bold"
                >
                  {summaryStats.expiringSoon}
                </Badge>
              </Button>
            )}

            {/* Sync button */}
            <Button
              variant="outline"
              size="sm"
              onClick={() => setRefreshKey((key) => key + 1)}
              disabled={loading}
              className="h-8 gap-1.5 text-xs font-medium border-border bg-card shadow-none hover:bg-muted"
            >
              <RefreshCcw
                className={cn("h-3.5 w-3.5 text-muted-foreground", loading && "animate-spin")}
              />
              <span className="hidden sm:inline">Sync</span>
            </Button>
          </div>
        }
        pageCount={totalPages}
        totalRows={filteredStockItems.length}
        paginationState={{
          pageIndex: currentPage - 1,
          pageSize,
        }}
        onPaginationChange={(updater) => {
          if (typeof updater === "function") {
            const newState = updater({
              pageIndex: currentPage - 1,
              pageSize,
            });
            setCurrentPage(newState.pageSize !== pageSize ? 1 : newState.pageIndex + 1);
            setPageSize(newState.pageSize);
          } else if (updater) {
            setCurrentPage(updater.pageSize !== pageSize ? 1 : updater.pageIndex + 1);
            setPageSize(updater.pageSize);
          }
        }}
        onRowClick={(item) => setSelectedItem(item)}
        rowClassName="cursor-pointer hover:bg-muted/40 transition-colors"
      >
        {/* Expiration Surveillance Watchlist */}
        <Card
          id="expiration-watchlist"
          className="border border-border/70 shadow-xs bg-card overflow-hidden mt-6 scroll-mt-24"
        >
          <CardHeader className="border-b border-border/60 py-3.5 px-4 sm:px-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <CardTitle className="text-sm font-semibold tracking-tight text-foreground flex items-center gap-2">
                  <History className="h-4 w-4 text-orange-500" />
                  Batch Expiration Surveillance
                </CardTitle>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Batches approaching or past their expiry threshold
                </p>
              </div>

              {/* Expiry Search */}
              <div className="relative flex items-center w-full sm:w-64">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
                <Input
                  placeholder="Search batch or product..."
                  className="h-8 pl-8 pr-7 text-xs bg-background border-border shadow-none focus-visible:ring-1 focus-visible:ring-emerald-500"
                  value={expirySearchQuery}
                  onChange={(e) => setExpirySearchQuery(e.target.value)}
                />
                {expirySearchQuery && (
                  <button
                    type="button"
                    onClick={() => setExpirySearchQuery("")}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>

            {/* Filter Pills for Expiry Items */}
            <div className="flex items-center gap-1.5 overflow-x-auto pt-3 border-t border-border/40 mt-3 no-scrollbar">
              {(() => {
                const expiredCount = expiringItems.filter(
                  (i) => i.expiration_status === "expired"
                ).length;
                const expiringSoonCount = expiringItems.filter(
                  (i) =>
                    i.expiration_status === "critical" ||
                    i.expiration_status === "warning"
                ).length;
                const outCount = expiringItems.filter(
                  (i) => parseFloat(i.quantity) <= 0
                ).length;

                const pills = [
                  { id: "all", label: "All Batches", count: expiringItems.length },
                  { id: "expired", label: "Expired", count: expiredCount, alert: expiredCount > 0 },
                  { id: "expiring", label: "Expiring Soon", count: expiringSoonCount, alert: expiringSoonCount > 0 },
                  { id: "out", label: "Depleted", count: outCount },
                ];

                return pills.map((p) => {
                  const isActive = expireFilterStatus === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setExpireFilterStatus(p.id)}
                      className={cn(
                        "flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors shrink-0 cursor-pointer",
                        isActive
                          ? "bg-muted text-foreground border border-border font-semibold shadow-2xs"
                          : "text-muted-foreground hover:text-foreground hover:bg-muted/50 border border-transparent"
                      )}
                    >
                      {p.label}
                      <span
                        className={cn(
                          "px-1.5 py-0.2 rounded-full text-[10px] font-semibold tabular-nums",
                          isActive
                            ? "bg-foreground/10 text-foreground"
                            : "bg-muted/80 text-muted-foreground",
                          p.alert && !isActive && "text-orange-600 dark:text-orange-400"
                        )}
                      >
                        {p.count}
                      </span>
                    </button>
                  );
                });
              })()}
            </div>
          </CardHeader>

          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-muted/30">
                  <TableRow className="border-border/60 hover:bg-transparent">
                    <TableHead className="text-xs font-semibold text-muted-foreground py-2.5 pl-4 sm:pl-6">
                      Product & Batch
                    </TableHead>
                    <TableHead className="text-xs font-semibold text-muted-foreground">
                      Expiry Date
                    </TableHead>
                    <TableHead className="text-center text-xs font-semibold text-muted-foreground">
                      Status
                    </TableHead>
                    <TableHead className="text-right text-xs font-semibold text-muted-foreground pr-4 sm:pr-6">
                      Remaining Qty
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(() => {
                    let filtered = expiringItems.filter((item) => {
                      const qty = parseFloat(item.quantity || 0);
                      if (expireFilterStatus === "expired") {
                        return item.expiration_status === "expired";
                      }
                      if (expireFilterStatus === "expiring") {
                        return (
                          item.expiration_status === "critical" ||
                          item.expiration_status === "warning"
                        );
                      }
                      if (expireFilterStatus === "out") {
                        return qty <= 0;
                      }
                      return true;
                    });

                    if (debouncedExpirySearch) {
                      const q = debouncedExpirySearch.toLowerCase();
                      filtered = filtered.filter((i) => {
                        const batchNum = i.batch_number?.toLowerCase() || "";
                        const pName = i.product?.name?.toLowerCase() || "";
                        const vName = i.variant?.name?.toLowerCase() || "";
                        const sku =
                          i.variant?.sku?.toLowerCase() ||
                          i.product?.code?.toLowerCase() ||
                          "";
                        const barcode =
                          i.variant?.barcode?.toLowerCase() ||
                          i.product?.barcode?.toLowerCase() ||
                          "";
                        return (
                          batchNum.includes(q) ||
                          pName.includes(q) ||
                          vName.includes(q) ||
                          sku.includes(q) ||
                          barcode.includes(q)
                        );
                      });
                    }

                    if (filtered.length === 0) {
                      return (
                        <TableRow>
                          <TableCell
                            colSpan={4}
                            className="h-28 text-center text-xs text-muted-foreground italic"
                          >
                            No expiring batches match your criteria. Inventory is safe.
                          </TableCell>
                        </TableRow>
                      );
                    }

                    return filtered.map((item) => {
                      const isVar =
                        item.variant?.name && item.variant?.name !== "Default";
                      const mainTitle = isVar
                        ? item.variant.name
                        : item.product?.name || "Product";
                      const subTitle = isVar
                        ? item.product?.name
                        : item.variant?.name || "Standard";

                      const getExpiryBadge = (expStatus) => {
                        switch (expStatus) {
                          case "expired":
                            return {
                              label: "Expired",
                              color: "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20",
                            };
                          case "critical":
                            return {
                              label: "Critical",
                              color: "bg-orange-500/10 text-orange-600 dark:text-orange-400 border-orange-500/20",
                            };
                          case "warning":
                            return {
                              label: "Warning",
                              color: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20",
                            };
                          default:
                            return {
                              label: "Normal",
                              color: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
                            };
                        }
                      };

                      const expBadge = getExpiryBadge(item.expiration_status);
                      const rawQty = parseFloat(item.quantity || 0);

                      return (
                        <TableRow
                          key={item.id}
                          onClick={() => setSelectedItem(item)}
                          className="hover:bg-muted/40 transition-colors border-border/60 cursor-pointer"
                        >
                          <TableCell className="pl-4 sm:pl-6 py-2.5">
                            <div className="flex items-center gap-3">
                              <ItemThumbnail
                                image={item.variant?.image || item.product?.image}
                                name={mainTitle}
                                className="h-9 w-9 rounded-lg shrink-0 border border-border/70"
                                iconClassName="h-4 w-4 text-muted-foreground/40"
                              />
                              <div className="min-w-0">
                                <h4 className="font-semibold text-xs text-foreground truncate leading-tight">
                                  {mainTitle}
                                </h4>
                                <div className="flex items-center gap-2 mt-0.5">
                                  <span className="text-[11px] font-mono text-muted-foreground font-medium">
                                    Batch: {item.batch_number || "B-Standard"}
                                  </span>
                                  {item.branch?.name && (
                                    <span className="text-[10px] text-muted-foreground/70">
                                      • {item.branch.name}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </TableCell>

                          <TableCell className="text-xs font-medium text-foreground">
                            {item.expiry_date ? (
                              <div className="flex items-center gap-1.5">
                                <Calendar className="h-3 w-3 text-muted-foreground" />
                                {formatDate(item.expiry_date, "MMM dd, yyyy")}
                              </div>
                            ) : (
                              <span className="text-muted-foreground/60 italic">
                                No Expiry
                              </span>
                            )}
                          </TableCell>

                          <TableCell className="text-center">
                            <Badge
                              variant="outline"
                              className={cn(
                                "px-2 py-0.5 text-[10px] font-semibold border shadow-none",
                                expBadge.color
                              )}
                            >
                              {expBadge.label}
                            </Badge>
                          </TableCell>

                          <TableCell className="text-right pr-4 sm:pr-6">
                            <span
                              className={cn(
                                "text-xs font-semibold tabular-nums",
                                rawQty <= 0
                                  ? "text-muted-foreground line-through"
                                  : "text-foreground"
                              )}
                            >
                              {Number.isInteger(rawQty)
                                ? rawQty
                                : rawQty.toFixed(2)}{" "}
                              <span className="text-[10px] text-muted-foreground font-normal">
                                {item.product?.unit?.short_name || "Units"}
                              </span>
                            </span>
                          </TableCell>
                        </TableRow>
                      );
                    });
                  })()}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </ResourceManagementLayout>

      {/* Product Stock Detail Sheet */}
      <ProductStockDetailSheet
        isOpen={Boolean(selectedItem)}
        onClose={() => setSelectedItem(null)}
        selectedItem={selectedItem}
        formatCurrency={formatCurrency}
      />
    </>
  );
}
