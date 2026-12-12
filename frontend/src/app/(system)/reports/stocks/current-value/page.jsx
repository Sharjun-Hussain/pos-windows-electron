"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useSession } from "next-auth/react";
import {
  TrendingUp,
  DollarSign,
  Package,
  Layers,
  RefreshCw,
  Building2,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Boxes,
  Coins,
} from "lucide-react";
import { toast } from "sonner";

import { useAppSettings } from "@/app/hooks/useAppSettings";
import { ResourceManagementLayout } from "@/components/general/resource-management-layout";
import { PageHeader } from "@/components/general/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

// ── Standard ERP Column Header with Sort Controls ───────────────────────────
const DataTableColumnHeader = ({
  column,
  title,
  align = "left",
  className,
}) => {
  const isRight = align === "right";
  const sorted = column.getIsSorted();

  if (!column.getCanSort()) {
    return (
      <div
        className={cn(
          "w-full text-[11px] font-medium uppercase tracking-wide text-muted-foreground",
          isRight ? "text-right" : "text-left",
          className,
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
        isRight ? "justify-end" : "justify-start",
      )}
    >
      <button
        type="button"
        onClick={() => column.toggleSorting(sorted === "asc")}
        className={cn(
          "group/hdr -mx-1 inline-flex cursor-pointer items-center gap-1 rounded-md px-1 py-0.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground transition-colors hover:text-foreground",
          isRight && "flex-row-reverse",
          sorted && "text-foreground font-semibold",
          className,
        )}
      >
        <span className="truncate">{title}</span>
        {sorted === "asc" ? (
          <ArrowUp className="h-3 w-3 shrink-0 text-emerald-600" />
        ) : sorted === "desc" ? (
          <ArrowDown className="h-3 w-3 shrink-0 text-emerald-600" />
        ) : (
          <ArrowUpDown className="h-3 w-3 shrink-0 opacity-40 transition-opacity group-hover/hdr:opacity-100" />
        )}
      </button>
    </div>
  );
};

// ── Margin Badge Color Helper ───────────────────────────────────────────────
const getMarginBadge = (margin) => {
  if (margin >= 30) {
    return {
      className:
        "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
      label: `+${margin.toFixed(1)}%`,
    };
  }
  if (margin > 0) {
    return {
      className:
        "bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/20",
      label: `+${margin.toFixed(1)}%`,
    };
  }
  if (margin === 0) {
    return {
      className: "bg-muted text-muted-foreground border-border",
      label: "0.0%",
    };
  }
  return {
    className:
      "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20",
    label: `${margin.toFixed(1)}%`,
  };
};

// ── Main Page Component ─────────────────────────────────────────────────────
export default function CurrentStockValuePage() {
  const { data: session } = useSession();
  const { formatCurrency } = useAppSettings();

  const [data, setData] = useState([]);
  const [branches, setBranches] = useState([]);
  const [selectedBranch, setSelectedBranch] = useState("all");
  const [activePreset, setActivePreset] = useState("all");
  const [isLoading, setIsLoading] = useState(true);

  // Fetch active branches
  const fetchBranches = useCallback(async () => {
    if (!session?.accessToken) return;
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/branches/active/list`,
        {
          headers: { Authorization: `Bearer ${session.accessToken}` },
        },
      );
      if (res.ok) {
        const result = await res.json();
        setBranches(result.data || []);
      }
    } catch (e) {
      console.error("Failed to load branches", e);
    }
  }, [session?.accessToken]);

  // Fetch Stock Value Data
  const fetchData = useCallback(async () => {
    if (!session?.accessToken) return;

    setIsLoading(true);
    try {
      const queryParam =
        selectedBranch && selectedBranch !== "all"
          ? `?branch_id=${selectedBranch}`
          : "";
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/reports/stocks/value${queryParam}`,
        {
          headers: {
            Authorization: `Bearer ${session.accessToken}`,
          },
        },
      );

      if (!response.ok) throw new Error("Failed to fetch stock value data");

      const result = await response.json();
      if (result.status === "success") {
        setData(result.data.details || []);
      }
    } catch (err) {
      console.error(err);
      toast.error("Failed to load inventory valuation");
    } finally {
      setIsLoading(false);
    }
  }, [session?.accessToken, selectedBranch]);

  useEffect(() => {
    fetchBranches();
  }, [fetchBranches]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Margin calculation helper
  const calculateMargin = useCallback((item) => {
    const cost = Number(item.unit_cost || 0);
    const price = Number(item.unit_price || 0);
    if (price <= 0) return 0;
    return ((price - cost) / price) * 100;
  }, []);

  // Filter presets (Tabs)
  const filterPresets = useMemo(
    () => [
      { id: "all", label: "All Items" },
      { id: "high_margin", label: "High Margin (≥30%)" },
      { id: "standard_margin", label: "Standard Margin (<30%)" },
      { id: "negative_margin", label: "Zero / At Loss (≤0%)" },
      { id: "low_stock", label: "Low Qty (≤10)" },
    ],
    [],
  );

  // Apply branch filter and preset filter
  const processedData = useMemo(() => {
    let result = data;

    // Filter by branch
    if (selectedBranch !== "all") {
      result = result.filter(
        (item) =>
          String(item.branch_id) === String(selectedBranch) ||
          branches
            .find((b) => String(b.id) === String(selectedBranch))
            ?.name?.toLowerCase() === item.branch?.toLowerCase(),
      );
    }

    // Filter by preset
    if (activePreset === "high_margin") {
      result = result.filter((item) => calculateMargin(item) >= 30);
    } else if (activePreset === "standard_margin") {
      result = result.filter((item) => {
        const m = calculateMargin(item);
        return m > 0 && m < 30;
      });
    } else if (activePreset === "negative_margin") {
      result = result.filter((item) => calculateMargin(item) <= 0);
    } else if (activePreset === "low_stock") {
      result = result.filter((item) => Number(item.quantity || 0) <= 10);
    }

    return result;
  }, [data, selectedBranch, branches, activePreset, calculateMargin]);

  // Dynamic KPI summary metrics based on processed data
  const summary = useMemo(() => {
    let totalItems = 0;
    let totalCostValue = 0;
    let totalRetailValue = 0;

    processedData.forEach((item) => {
      totalItems += Number(item.quantity || 0);
      totalCostValue += Number(item.total_cost || 0);
      totalRetailValue += Number(item.total_retail || 0);
    });

    const potentialProfit = totalRetailValue - totalCostValue;
    const marginPercentage =
      totalRetailValue > 0 ? (potentialProfit / totalRetailValue) * 100 : 0;

    return {
      totalItems,
      totalCostValue,
      totalRetailValue,
      potentialProfit,
      marginPercentage,
    };
  }, [processedData]);

  // Export Data structure
  const exportData = useMemo(() => {
    return processedData.map((item) => {
      const margin = calculateMargin(item);
      return {
        Product: item.product,
        Variant: item.variant,
        Branch: item.branch,
        Quantity: item.quantity,
        "Unit Cost": item.unit_cost,
        "Total Cost": item.total_cost,
        "Unit Price": item.unit_price,
        "Total Retail": item.total_retail,
        "Potential Profit":
          Number(item.total_retail || 0) - Number(item.total_cost || 0),
        "Margin %": `${margin.toFixed(1)}%`,
      };
    });
  }, [processedData, calculateMargin]);

  // KPI Stats Cards
  const stats = useMemo(
    () => [
      {
        label: "Stock Quantity",
        val: summary.totalItems.toLocaleString(),
        desc: "Physical units on hand",
        icon: Boxes,
        iconBg: "bg-blue-500/10",
        iconColor: "text-blue-600 dark:text-blue-400",
      },
      {
        label: "Total Capital Cost",
        val: formatCurrency(summary.totalCostValue),
        desc: "Inventory asset value at cost",
        icon: Coins,
        iconBg: "bg-rose-500/10",
        iconColor: "text-rose-600 dark:text-rose-400",
      },
      {
        label: "Total Retail Value",
        val: formatCurrency(summary.totalRetailValue),
        desc: "Gross potential market revenue",
        icon: TrendingUp,
        iconBg: "bg-sky-500/10",
        iconColor: "text-sky-600 dark:text-sky-400",
      },
      {
        label: "Estimated Profit & Margin",
        val: formatCurrency(summary.potentialProfit),
        badge: `${summary.marginPercentage.toFixed(1)}% Margin`,
        badgeClass:
          summary.marginPercentage >= 0
            ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
            : "bg-rose-500/15 text-rose-600 border border-rose-500/20",
        desc: "Net potential valuation margin",
        icon: DollarSign,
        iconBg: "bg-emerald-500/10",
        iconColor: "text-emerald-600 dark:text-emerald-400",
      },
    ],
    [summary, formatCurrency],
  );

  const statCardsComponent = useMemo(
    () => (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {stats.map((card, idx) => (
          <div
            key={idx}
            className="bg-card rounded-xl p-4 md:p-5 border border-border shadow-xs flex items-center justify-between"
          >
            <div className="flex flex-col min-w-0 pr-2">
              <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                {card.label}
              </p>
              {isLoading ? (
                <Skeleton className="h-7 w-28 mt-1.5" />
              ) : (
                <div className="flex flex-wrap items-baseline gap-2 mt-1">
                  <h3 className="text-xl font-bold text-foreground tracking-tight tabular-nums">
                    {card.val}
                  </h3>
                  {card.badge && (
                    <span
                      className={cn(
                        "text-[10px] font-bold px-1.5 py-0.5 rounded",
                        card.badgeClass,
                      )}
                    >
                      {card.badge}
                    </span>
                  )}
                </div>
              )}
              <p className="text-[11px] text-muted-foreground/80 mt-1 truncate">
                {card.desc}
              </p>
            </div>
            <div
              className={cn(
                "p-2.5 rounded-lg shrink-0",
                card.iconBg,
                card.iconColor,
              )}
            >
              <card.icon className="w-5 h-5" />
            </div>
          </div>
        ))}
      </div>
    ),
    [stats, isLoading],
  );

  // TanStack Table Column Definitions
  const columns = useMemo(
    () => [
      {
        accessorKey: "product",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Product Details" />
        ),
        size: 320,
        cell: ({ row }) => {
          const item = row.original;
          return (
            <div className="flex items-center gap-2.5 py-1">
              <div className="p-2 rounded-lg bg-muted/60 text-muted-foreground border border-border/50 shrink-0">
                <Package className="size-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p
                  className="font-semibold text-xs text-foreground truncate"
                  title={item.product}
                >
                  {item.product}
                </p>
                {item.variant &&
                  item.variant !== item.product &&
                  item.variant.toLowerCase() !== "general" && (
                    <p className="text-[11px] text-muted-foreground flex items-center gap-1.5 mt-0.5 truncate">
                      <Layers className="size-3 text-muted-foreground/70 shrink-0" />
                      {item.variant}
                    </p>
                  )}
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: "branch",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Branch" />
        ),
        size: 140,
        cell: ({ row }) => (
          <Badge
            variant="outline"
            className="text-[10px] font-medium px-2 py-0.5 rounded border-border/80 text-muted-foreground bg-muted/30"
          >
            {row.original.branch || "Default"}
          </Badge>
        ),
      },
      {
        accessorKey: "quantity",
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            title="On Hand Qty"
            align="right"
          />
        ),
        size: 130,
        cell: ({ row }) => (
          <div className="text-right">
            <span className="font-semibold text-xs tabular-nums text-foreground">
              {Number(row.original.quantity || 0).toLocaleString()}
            </span>
          </div>
        ),
      },
      {
        accessorKey: "total_cost",
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            title="Cost Valuation"
            align="right"
          />
        ),
        size: 160,
        cell: ({ row }) => {
          const item = row.original;
          return (
            <div className="text-right tabular-nums">
              <div className="font-semibold text-xs text-foreground">
                {formatCurrency(item.total_cost || 0)}
              </div>
              <div className="text-[10px] text-muted-foreground mt-0.5">
                {formatCurrency(item.unit_cost || 0)} /unit
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: "total_retail",
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            title="Retail Valuation"
            align="right"
          />
        ),
        size: 160,
        cell: ({ row }) => {
          const item = row.original;
          return (
            <div className="text-right tabular-nums">
              <div className="font-semibold text-xs text-foreground">
                {formatCurrency(item.total_retail || 0)}
              </div>
              <div className="text-[10px] text-muted-foreground mt-0.5">
                {formatCurrency(item.unit_price || 0)} /unit
              </div>
            </div>
          );
        },
      },
      {
        id: "margin",
        accessorFn: (row) => calculateMargin(row),
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            title="Gross Margin"
            align="right"
          />
        ),
        size: 130,
        cell: ({ row }) => {
          const margin = calculateMargin(row.original);
          const badgeInfo = getMarginBadge(margin);
          return (
            <div className="text-right">
              <Badge
                variant="outline"
                className={cn(
                  "text-[10px] font-bold px-1.5 py-0.5 tabular-nums border",
                  badgeInfo.className,
                )}
              >
                {badgeInfo.label}
              </Badge>
            </div>
          );
        },
      },
    ],
    [formatCurrency, calculateMargin],
  );

  // Extra Toolbar Actions: Branch Filter & Refresh Button
  const extraActions = useMemo(
    () => (
      <div className="flex items-center gap-2">
        <Select value={selectedBranch} onValueChange={setSelectedBranch}>
          <SelectTrigger className="h-8 w-[170px] sm:w-[200px] bg-card border-border shadow-xs text-xs font-medium">
            <Building2 className="h-3.5 w-3.5 mr-2 text-muted-foreground shrink-0" />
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

        <Button
          variant="outline"
          size="icon"
          className="border-border hover:bg-muted h-8 w-8 shadow-xs"
          onClick={fetchData}
          disabled={isLoading}
          title="Refresh Valuation Data"
        >
          <RefreshCw
            className={cn("h-3.5 w-3.5", isLoading && "animate-spin")}
          />
        </Button>
      </div>
    ),
    [selectedBranch, branches, fetchData, isLoading],
  );

  return (
    <ResourceManagementLayout
      data={processedData}
      columns={columns}
      isLoading={isLoading}
      keepLayoutOnLoading
      headerTitle={
        <PageHeader title="Stock Valuation" icon={TrendingUp} />
      }
      statCardsComponent={statCardsComponent}
      extraActions={extraActions}
      searchPlaceholder="Search product, variant, branch..."
      searchColumn="product"
      filterPresets={filterPresets}
      activePresetId={activePreset}
      onSelectPreset={setActivePreset}
      exportData={exportData}
      exportFileName="Stock_Valuation_Report"
      showExport={true}
      showPrint={true}
      enablePagination={true}
      defaultPageSize={10}
      storageKey="stock-valuation-columns"
    />
  );
}
