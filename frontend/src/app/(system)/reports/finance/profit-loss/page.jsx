"use client";

import { PageHeader } from "@/components/general/page-header";
import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useSession } from "next-auth/react";
import {
  Calendar as CalendarIcon,
  RefreshCw,
  Check,
  ChevronsUpDown,
  Store,
  Scale,
  TrendingUp,
  TrendingDown,
  ChevronRight,
  DollarSign,
  ArrowUpRight,
  ArrowDownRight,
  Percent,
  Receipt,
  Building2,
  FileSpreadsheet,
  PieChart,
} from "lucide-react";
import { AutoFitText } from "@/components/ui/auto-fit-text";
import { toast } from "sonner";
import {
  startOfMonth,
  endOfMonth,
  startOfDay,
  endOfDay,
  subDays,
  startOfWeek,
  endOfWeek,
  startOfYear,
  endOfYear,
  subYears,
} from "date-fns";
import { format } from "@/lib/date-utils";
import { useReactToPrint } from "react-to-print";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { DataActions } from "@/components/general/DataActions";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { buildStatementRows, formatPercent } from "@/lib/profitLossStatement";
import { ProfitLossStatement } from "@/components/Template/accounting/ProfitLossStatement";

const asNumber = (value) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};

const Money = ({ value, className }) => {
  const { formatCurrency } = useAppSettings();
  const amount = asNumber(value);
  return (
    <span
      className={cn(
        "tabular-nums whitespace-nowrap",
        amount < 0 && "text-rose-600",
        className
      )}
    >
      {amount < 0
        ? `(${formatCurrency(Math.abs(amount))})`
        : formatCurrency(amount)}
    </span>
  );
};

const Delta = ({ change, positiveIsGood = true }) => {
  if (change === null || change === undefined) {
    return <span className="text-[11px] text-muted-foreground">—</span>;
  }

  if (asNumber(change) === 0) {
    return <span className="text-[11px] text-muted-foreground">0.0%</span>;
  }

  const isUp = asNumber(change) > 0;
  const isGood = positiveIsGood ? isUp : !isUp;
  const Icon = isUp ? TrendingUp : TrendingDown;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium",
        isGood
          ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
          : "bg-rose-500/10 text-rose-700 dark:text-rose-400"
      )}
    >
      <Icon className="h-3 w-3" />
      {formatPercent(change)}
    </span>
  );
};

export default function ProfitLossReportPage() {
  const { data: session } = useSession();
  const { business, formatCurrency } = useAppSettings();

  const [date, setDate] = useState({
    from: startOfMonth(new Date()),
    to: endOfMonth(new Date()),
  });
  const [dateOpen, setDateOpen] = useState(false);
  const [activePreset, setActivePreset] = useState("month");
  const [data, setData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [branchId, setBranchId] = useState("all");
  const [branches, setBranches] = useState([]);
  const [isBranchOpen, setIsBranchOpen] = useState(false);
  const [drilldown, setDrilldown] = useState(null);

  const printRef = useRef(null);

  const handlePresetClick = (preset) => {
    let from, to;
    const now = new Date();

    switch (preset) {
      case "today":
        from = startOfDay(now);
        to = endOfDay(now);
        break;
      case "yesterday":
        from = startOfDay(subDays(now, 1));
        to = endOfDay(subDays(now, 1));
        break;
      case "week":
        from = startOfWeek(now, { weekStartsOn: 1 });
        to = endOfWeek(now, { weekStartsOn: 1 });
        break;
      case "month":
        from = startOfMonth(now);
        to = endOfMonth(now);
        break;
      case "last30Days":
        from = startOfDay(subDays(now, 29));
        to = endOfDay(now);
        break;
      case "year":
        from = startOfYear(now);
        to = endOfYear(now);
        break;
      case "lastYear":
        from = startOfYear(subYears(now, 1));
        to = endOfYear(subYears(now, 1));
        break;
      case "all":
        from = null;
        to = null;
        break;
      default:
        return;
    }

    setDate({ from, to });
    setActivePreset(preset);
    setDateOpen(false);
  };

  const fetchBranches = useCallback(async () => {
    if (!session?.accessToken) return;
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/branches/active/list`,
        { headers: { Authorization: `Bearer ${session.accessToken}` } }
      );
      const result = await response.json();
      if (result.status === "success") setBranches(result.data);
    } catch (err) {
      console.error("Failed to fetch branches", err);
    }
  }, [session?.accessToken]);

  useEffect(() => {
    fetchBranches();
  }, [fetchBranches]);

  const fetchData = useCallback(async () => {
    if (!session?.accessToken) return;

    setIsLoading(true);
    try {
      const queryParams = new URLSearchParams({
        start_date: date?.from ? format(date.from, "yyyy-MM-dd") : "",
        end_date: date?.to ? format(date.to, "yyyy-MM-dd") : "",
        branch_id: branchId,
      });

      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/reports/finance/profit-loss?${queryParams}`,
        { headers: { Authorization: `Bearer ${session.accessToken}` } }
      );

      if (!response.ok) throw new Error("Failed to fetch profit loss data");

      const result = await response.json();
      if (result.status === "success") setData(result.data);
    } catch (err) {
      console.error(err);
      toast.error("Failed to load profit and loss data");
    } finally {
      setIsLoading(false);
    }
  }, [session?.accessToken, date, branchId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: `Profit_And_Loss_${format(new Date(), "yyyyMMdd")}`,
  });

  const openDrilldown = useCallback(
    async (row) => {
      if (!row?.drilldown || !session?.accessToken) return;

      setDrilldown({
        open: true,
        line: row.drilldown.line,
        label: row.label,
        isLoading: true,
        rows: [],
        total: 0,
        totalLabel: "Total",
      });

      try {
        const params = new URLSearchParams({
          line: row.drilldown.line,
          start_date: date?.from ? format(date.from, "yyyy-MM-dd") : "",
          end_date: date?.to ? format(date.to, "yyyy-MM-dd") : "",
          branch_id: branchId,
        });
        if (row.drilldown.source) params.set("source", row.drilldown.source);
        if (row.drilldown.category_id) {
          params.set("category_id", row.drilldown.category_id);
        }

        const response = await fetch(
          `${process.env.NEXT_PUBLIC_API_BASE_URL}/reports/finance/profit-loss/drilldown?${params}`,
          { headers: { Authorization: `Bearer ${session.accessToken}` } }
        );

        if (!response.ok) throw new Error("Failed to fetch drill-down");

        const result = await response.json();
        if (result.status === "success") {
          setDrilldown((current) =>
            current
              ? {
                  ...current,
                  ...result.data,
                  // Keep the clicked line's own label (e.g. the expense
                  // category) instead of the generic server label.
                  label: current.label || result.data.label,
                  open: true,
                  isLoading: false,
                }
              : current
          );
        }
      } catch (err) {
        console.error(err);
        toast.error("Failed to load the transactions behind this line");
        setDrilldown((current) =>
          current ? { ...current, isLoading: false } : current
        );
      }
    },
    [session?.accessToken, date, branchId]
  );

  const previous = data?.comparison?.previous || null;
  const rows = useMemo(() => buildStatementRows(data), [data]);

  const periodLabel = date?.from
    ? date.to
      ? `${format(date.from, "dd MMM yyyy")} – ${format(date.to, "dd MMM yyyy")}`
      : format(date.from, "dd MMM yyyy")
    : "All time";

  const previousLabel =
    previous?.start_date && previous?.end_date
      ? `${format(new Date(previous.start_date + "T00:00:00"), "dd MMM yyyy")} – ${format(
          new Date(previous.end_date + "T00:00:00"),
          "dd MMM yyyy"
        )}`
      : "Previous period";

  const branchName =
    branchId === "all"
      ? "All branches"
      : branches.find((b) => String(b.id) === String(branchId))?.name ||
        "All branches";

  const kpis = [
    {
      key: "revenue",
      label: "Net revenue",
      value: data?.revenue,
      change: data?.comparison?.change?.revenue,
      positiveIsGood: true,
      hint: "After tax & sales returns",
      icon: DollarSign,
      iconColor: "text-blue-500",
      iconBg: "bg-blue-500/10 dark:bg-blue-500/20",
    },
    {
      key: "grossProfit",
      label: "Gross profit",
      value: data?.grossProfit,
      change: data?.comparison?.change?.grossProfit,
      positiveIsGood: true,
      hint: `Gross margin ${asNumber(data?.grossMargin).toFixed(1)}%`,
      icon: Percent,
      iconColor: "text-emerald-500",
      iconBg: "bg-emerald-500/10 dark:bg-emerald-500/20",
    },
    {
      key: "expenses",
      label: "Operating expenses",
      value: data?.expenses,
      change: data?.comparison?.change?.expenses,
      positiveIsGood: false,
      hint: "All expense categories",
      icon: Receipt,
      iconColor: "text-amber-500",
      iconBg: "bg-amber-500/10 dark:bg-amber-500/20",
    },
    {
      key: "netProfit",
      label: "Net profit",
      value: data?.netProfit,
      change: data?.comparison?.change?.netProfit,
      positiveIsGood: true,
      hint: `Net margin ${asNumber(data?.margin).toFixed(1)}%`,
      icon: TrendingUp,
      iconColor: "text-indigo-500",
      iconBg: "bg-indigo-500/10 dark:bg-indigo-500/20",
    },
  ];

  const exportRows = useMemo(
    () =>
      rows.map((row) => ({
        Account: row.type === "line" ? `  ${row.label}` : row.label,
        [periodLabel]: row.type === "section" ? "" : asNumber(row.current),
        [previousLabel]:
          row.type === "section" || row.previous === null
            ? ""
            : asNumber(row.previous),
        "Change %":
          row.change === null || row.change === undefined
            ? ""
            : `${row.change.toFixed(1)}%`,
        "% of revenue":
          row.share === null || row.share === undefined
            ? ""
            : `${row.share.toFixed(1)}%`,
      })),
    [rows, periodLabel, previousLabel]
  );

  const totalExpense = asNumber(data?.expenses);

  const drilldownColumns = useMemo(() => {
    switch (drilldown?.line) {
      case "cogs":
        return [
          { key: "date", label: "Date", type: "date" },
          { key: "reference", label: "Invoice" },
          { key: "party", label: "Product" },
          { key: "detail", label: "SKU" },
          { key: "quantity", label: "Qty", type: "number", align: "right" },
          { key: "unit_cost", label: "Unit cost", type: "money", align: "right" },
          { key: "amount", label: "Cost", type: "money", align: "right" },
        ];
      case "expenses":
        return [
          { key: "date", label: "Date", type: "date" },
          { key: "reference", label: "Reference" },
          { key: "party", label: "Category" },
          { key: "detail", label: "Notes" },
          { key: "amount", label: "Amount", type: "money", align: "right" },
        ];
      case "returns":
        return [
          { key: "date", label: "Date", type: "date" },
          { key: "reference", label: "Return #" },
          { key: "party", label: "Customer" },
          { key: "detail", label: "Invoice" },
          { key: "status", label: "Refund method" },
          { key: "amount", label: "Returned value", type: "money", align: "right" },
          { key: "refund", label: "Refunded", type: "money", align: "right" },
        ];
      default:
        return [
          { key: "date", label: "Date", type: "date" },
          { key: "reference", label: "Invoice" },
          { key: "party", label: "Customer" },
          { key: "detail", label: "Source" },
          { key: "status", label: "Status", type: "status" },
          { key: "amount", label: "Net revenue", type: "money", align: "right" },
          { key: "tax", label: "Tax", type: "money", align: "right" },
        ];
    }
  }, [drilldown?.line]);

  const renderDrilldownCell = (column, row) => {
    const value = row[column.key];

    if (column.type === "date") {
      return (
        <span className="text-[12px] font-medium text-foreground/90 whitespace-nowrap">
          {value ? format(new Date(value), "dd MMM yyyy") : "—"}
        </span>
      );
    }
    if (column.type === "money") {
      return (
        <Money
          value={value}
          className="text-[12px] font-semibold text-foreground tabular-nums"
        />
      );
    }
    if (column.type === "number") {
      return (
        <span className="text-[12px] font-medium text-foreground tabular-nums">
          {asNumber(value).toLocaleString()}
        </span>
      );
    }
    if (column.type === "status") {
      return (
        <Badge
          variant="outline"
          className="h-5 px-1.5 text-[10px] font-medium capitalize bg-muted/40 border-border/60"
        >
          {value || "—"}
        </Badge>
      );
    }
    if (column.key === "reference") {
      return (
        <span className="font-mono text-[12px] font-semibold text-foreground/90">
          {value || "—"}
        </span>
      );
    }
    if (column.key === "party") {
      return (
        <span className="text-[12px] font-medium text-foreground block truncate max-w-[240px]">
          {value || "—"}
        </span>
      );
    }
    if (column.key === "detail") {
      return (
        <span className="text-[12px] font-normal text-muted-foreground block truncate max-w-[200px]">
          {value || "—"}
        </span>
      );
    }
    return <span className="text-[12px] text-foreground">{value || "—"}</span>;
  };

  return (
    <div className="min-h-screen bg-background p-4 md:p-6">
      <div className="mx-auto flex max-w-[1500px] flex-col gap-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <PageHeader title="Profit & Loss" icon={Scale} />
          <DataActions
            data={exportRows}
            fileName="Profit_and_Loss"
            showPrint
            onPrint={handlePrint}
          />
        </div>

        {/* Filters */}
        <Card className="border border-border p-3 shadow-none">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <Popover open={dateOpen} onOpenChange={setDateOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className="h-9 w-full justify-start text-left text-sm font-normal sm:w-[290px]"
                  >
                    <CalendarIcon className="mr-2 h-4 w-4 text-emerald-600 dark:text-emerald-500" />
                    <span className="truncate">{periodLabel}</span>
                  </Button>
                </PopoverTrigger>
                <PopoverContent
                  className="w-auto p-0 flex flex-col md:flex-row rounded-md border border-border bg-card shadow-xl"
                  align="start"
                >
                  <div className="flex flex-col border-b md:border-b-0 md:border-r border-border p-3 space-y-1 shrink-0 w-full md:w-36 bg-muted/10">
                    <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider px-2 py-1">
                      Shortcuts
                    </p>
                    <Button
                      variant="ghost"
                      size="sm"
                      className={cn(
                        "justify-start text-xs font-semibold h-8 px-2 rounded-md w-full transition-colors",
                        activePreset === "today"
                          ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400 font-bold"
                          : "hover:bg-muted text-muted-foreground hover:text-foreground"
                      )}
                      onClick={() => handlePresetClick("today")}
                    >
                      Today
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className={cn(
                        "justify-start text-xs font-semibold h-8 px-2 rounded-md w-full transition-colors",
                        activePreset === "yesterday"
                          ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400 font-bold"
                          : "hover:bg-muted text-muted-foreground hover:text-foreground"
                      )}
                      onClick={() => handlePresetClick("yesterday")}
                    >
                      Yesterday
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className={cn(
                        "justify-start text-xs font-semibold h-8 px-2 rounded-md w-full transition-colors",
                        activePreset === "week"
                          ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400 font-bold"
                          : "hover:bg-muted text-muted-foreground hover:text-foreground"
                      )}
                      onClick={() => handlePresetClick("week")}
                    >
                      This Week
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className={cn(
                        "justify-start text-xs font-semibold h-8 px-2 rounded-md w-full transition-colors",
                        activePreset === "month"
                          ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400 font-bold"
                          : "hover:bg-muted text-muted-foreground hover:text-foreground"
                      )}
                      onClick={() => handlePresetClick("month")}
                    >
                      This Month
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className={cn(
                        "justify-start text-xs font-semibold h-8 px-2 rounded-md w-full transition-colors",
                        activePreset === "last30Days"
                          ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400 font-bold"
                          : "hover:bg-muted text-muted-foreground hover:text-foreground"
                      )}
                      onClick={() => handlePresetClick("last30Days")}
                    >
                      Last 30 Days
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className={cn(
                        "justify-start text-xs font-semibold h-8 px-2 rounded-md w-full transition-colors",
                        activePreset === "year"
                          ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400 font-bold"
                          : "hover:bg-muted text-muted-foreground hover:text-foreground"
                      )}
                      onClick={() => handlePresetClick("year")}
                    >
                      This Year
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className={cn(
                        "justify-start text-xs font-semibold h-8 px-2 rounded-md w-full transition-colors",
                        activePreset === "lastYear"
                          ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400 font-bold"
                          : "hover:bg-muted text-muted-foreground hover:text-foreground"
                      )}
                      onClick={() => handlePresetClick("lastYear")}
                    >
                      Last Year
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className={cn(
                        "justify-start text-xs font-semibold h-8 px-2 rounded-md w-full transition-colors",
                        activePreset === "all"
                          ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400 font-bold"
                          : "hover:bg-muted text-muted-foreground hover:text-foreground"
                      )}
                      onClick={() => handlePresetClick("all")}
                    >
                      All Time
                    </Button>
                  </div>
                  <div className="p-2">
                    <Calendar
                      mode="range"
                      selected={date}
                      onSelect={(newDate) => {
                        setDate(newDate);
                        setActivePreset("custom");
                      }}
                      numberOfMonths={2}
                    />
                  </div>
                </PopoverContent>
              </Popover>

              <Popover open={isBranchOpen} onOpenChange={setIsBranchOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className="h-9 w-full justify-between text-sm font-normal sm:w-[220px]"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <Store className="h-4 w-4 shrink-0 text-muted-foreground" />
                      <span className="truncate">{branchName}</span>
                    </span>
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-[280px] p-0" align="start">
                  <Command>
                    <CommandInput placeholder="Search branches..." className="h-9" />
                    <CommandList>
                      <CommandEmpty>No branch found.</CommandEmpty>
                      <CommandGroup>
                        <CommandItem
                          onSelect={() => {
                            setBranchId("all");
                            setIsBranchOpen(false);
                          }}
                          className="cursor-pointer"
                        >
                          <Check
                            className={cn(
                              "mr-2 h-4 w-4",
                              branchId === "all" ? "opacity-100" : "opacity-0"
                            )}
                          />
                          All branches
                        </CommandItem>
                        {branches.map((b) => (
                          <CommandItem
                            key={b.id}
                            onSelect={() => {
                              setBranchId(b.id);
                              setIsBranchOpen(false);
                            }}
                            className="cursor-pointer"
                          >
                            <Check
                              className={cn(
                                "mr-2 h-4 w-4",
                                String(branchId) === String(b.id)
                                  ? "opacity-100"
                                  : "opacity-0"
                              )}
                            />
                            {b.name}
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
            </div>

            <div className="flex items-center gap-2">
              <Badge variant="outline" className="h-7 font-normal">
                Accrual basis · Unaudited
              </Badge>
              <Button
                variant="outline"
                onClick={() => fetchData()}
                className="h-9 w-9 p-0"
                disabled={isLoading}
                aria-label="Refresh report"
              >
                <RefreshCw className={cn("h-4 w-4", isLoading && "animate-spin")} />
              </Button>
            </div>
          </div>
        </Card>

        {/* Key figures */}
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
          {kpis.map((kpi) => {
            const Icon = kpi.icon;
            return (
              <Card
                key={kpi.key}
                className="relative overflow-hidden border border-border/80 bg-card p-4 shadow-xs transition-all duration-200 hover:border-border hover:shadow-md"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {Icon && (
                      <div
                        className={cn(
                          "flex h-7 w-7 items-center justify-center rounded-lg shrink-0",
                          kpi.iconBg
                        )}
                      >
                        <Icon className={cn("h-4 w-4", kpi.iconColor)} />
                      </div>
                    )}
                    <p className="text-[12px] font-semibold tracking-wide uppercase text-muted-foreground">
                      {kpi.label}
                    </p>
                  </div>
                  {!isLoading && <Delta change={kpi.change} positiveIsGood={kpi.positiveIsGood} />}
                </div>

                {isLoading ? (
                  <Skeleton className="mt-2.5 h-7 w-32" />
                ) : (
                  <div className="mt-2 min-w-0">
                    <AutoFitText
                      maxFontSize={22}
                      minFontSize={14}
                      className={cn(
                        "font-bold tracking-tight",
                        asNumber(kpi.value) < 0 && "text-rose-600"
                      )}
                    >
                      <Money value={kpi.value} />
                    </AutoFitText>
                  </div>
                )}
                <p className="mt-1 text-[11px] text-muted-foreground/80 truncate">{kpi.hint}</p>
              </Card>
            );
          })}
        </div>

        <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
          {/* Statement */}
          <Card className="overflow-hidden border border-border shadow-none xl:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
              <div>
                <h2 className="text-sm font-semibold text-foreground">Income statement</h2>
                <p className="text-xs text-muted-foreground">
                  {periodLabel}
                  {previous ? ` · compared with ${previousLabel}` : ""}
                  {" · click a line to see its transactions"}
                </p>
              </div>
              <Badge variant="outline" className="font-normal">
                {branchName}
              </Badge>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                    <th className="px-4 py-2 text-left font-medium">Account</th>
                    <th className="px-4 py-2 text-right font-medium whitespace-nowrap">
                      {periodLabel}
                    </th>
                    <th className="px-4 py-2 text-right font-medium whitespace-nowrap">
                      {previousLabel}
                    </th>
                    <th className="px-4 py-2 text-right font-medium">Change</th>
                    <th className="px-4 py-2 text-right font-medium">% of revenue</th>
                  </tr>
                </thead>
                <tbody>
                  {isLoading ? (
                    Array.from({ length: 9 }).map((_, index) => (
                      <tr key={index} className="border-b border-border/60">
                        <td className="px-4 py-2.5" colSpan={5}>
                          <Skeleton className="h-4 w-full" />
                        </td>
                      </tr>
                    ))
                  ) : rows.length === 0 ? (
                    <tr>
                      <td
                        className="px-4 py-10 text-center text-sm text-muted-foreground"
                        colSpan={5}
                      >
                        No figures for this period.
                      </td>
                    </tr>
                  ) : (
                    rows.map((row) => {
                      if (row.type === "section") {
                        return (
                          <tr key={row.key} className="bg-muted/40">
                            <td
                              className="px-4 py-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"
                              colSpan={5}
                            >
                              {row.label}
                            </td>
                          </tr>
                        );
                      }

                      const isTotal = row.type === "total";
                      const isSubtotal = row.type === "subtotal";
                      const isClickable = Boolean(row.drilldown);

                      return (
                        <tr
                          key={row.key}
                          onClick={isClickable ? () => openDrilldown(row) : undefined}
                          onKeyDown={
                            isClickable
                              ? (event) => {
                                  if (event.key === "Enter" || event.key === " ") {
                                    event.preventDefault();
                                    openDrilldown(row);
                                  }
                                }
                              : undefined
                          }
                          tabIndex={isClickable ? 0 : undefined}
                          className={cn(
                            "border-b border-border/60",
                            isSubtotal && "bg-muted/20 font-semibold",
                            isTotal && "border-b-0 bg-foreground/[0.04] font-semibold",
                            isClickable &&
                              "cursor-pointer hover:bg-muted/50 focus:outline-none focus-visible:bg-muted/60"
                          )}
                        >
                          <td
                            className={cn(
                              "px-4 py-2",
                              row.type === "line" && "pl-8 text-muted-foreground",
                              (isSubtotal || isTotal) && "text-foreground"
                            )}
                          >
                            <span
                              className={cn(
                                isClickable && "inline-flex items-center gap-1"
                              )}
                            >
                              {row.label}
                              {isClickable && (
                                <ChevronRight className="h-3 w-3 opacity-60" />
                              )}
                            </span>
                          </td>
                          <td className="px-4 py-2 text-right">
                            <Money value={row.current} className={cn(isTotal && "font-semibold")} />
                          </td>
                          <td className="px-4 py-2 text-right text-muted-foreground">
                            {row.previous === null ? (
                              "—"
                            ) : (
                              <Money value={row.previous} />
                            )}
                          </td>
                          <td className="px-4 py-2 text-right tabular-nums text-muted-foreground">
                            {formatPercent(row.change)}
                          </td>
                          <td className="px-4 py-2 text-right tabular-nums text-muted-foreground">
                            {row.share === null || row.share === undefined
                              ? "—"
                              : `${row.share.toFixed(1)}%`}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Side panels */}
          <div className="flex flex-col gap-5">
            <Card className="border border-border p-4 shadow-none">
              <h2 className="text-sm font-semibold text-foreground">Profitability</h2>
              <p className="text-xs text-muted-foreground">
                Ratio to net revenue
              </p>

              <div className="mt-4 space-y-3">
                {[
                  {
                    label: "Gross margin",
                    value: data?.grossMargin,
                    previousValue: previous?.grossMargin,
                  },
                  {
                    label: "Operating expense ratio",
                    value: data?.expenseRatio,
                    previousValue:
                      previous && asNumber(previous.revenue) !== 0
                        ? (asNumber(previous.expenses) / asNumber(previous.revenue)) * 100
                        : null,
                  },
                  {
                    label: "Net margin",
                    value: data?.margin,
                    previousValue: previous?.margin,
                  },
                ].map((item) => (
                  <div key={item.label}>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">{item.label}</span>
                      {isLoading ? (
                        <Skeleton className="h-4 w-14" />
                      ) : (
                        <span className="font-medium tabular-nums">
                          {asNumber(item.value).toFixed(1)}%
                          {item.previousValue !== null &&
                            item.previousValue !== undefined && (
                              <span className="ml-2 text-xs font-normal text-muted-foreground">
                                prev {asNumber(item.previousValue).toFixed(1)}%
                              </span>
                            )}
                        </span>
                      )}
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className={cn(
                          "h-full rounded-full",
                          asNumber(item.value) < 0 ? "bg-rose-500" : "bg-emerald-500"
                        )}
                        style={{
                          width: `${Math.min(100, Math.max(0, Math.abs(asNumber(item.value))))}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="border border-border p-4 shadow-none">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-foreground">Expenses by category</h2>
                  <p className="text-xs text-muted-foreground">
                    Share of total operating expenses
                  </p>
                </div>
                <span className="text-sm font-semibold tabular-nums">
                  {isLoading ? <Skeleton className="h-4 w-20" /> : <Money value={totalExpense} />}
                </span>
              </div>

              <div className="mt-4 space-y-3">
                {isLoading ? (
                  Array.from({ length: 4 }).map((_, index) => (
                    <Skeleton key={index} className="h-8 w-full" />
                  ))
                ) : (data?.expenseBreakdown || []).length === 0 ? (
                  <p className="py-6 text-center text-xs text-muted-foreground">
                    No operating expenses recorded in this period.
                  </p>
                ) : (
                  data.expenseBreakdown.map((expense) => {
                    const shareOfExpenses =
                      totalExpense === 0
                        ? 0
                        : (asNumber(expense.amount) / totalExpense) * 100;

                    return (
                      <div key={expense.category}>
                        <div className="flex items-center justify-between gap-3 text-sm">
                          <span className="truncate text-muted-foreground">
                            {expense.category}
                          </span>
                          <span className="flex shrink-0 items-center gap-2">
                            <Money value={expense.amount} />
                            <span className="w-11 text-right text-xs tabular-nums text-muted-foreground">
                              {shareOfExpenses.toFixed(1)}%
                            </span>
                          </span>
                        </div>
                        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full bg-amber-500"
                            style={{ width: `${Math.min(100, Math.max(0, shareOfExpenses))}%` }}
                          />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </Card>
          </div>
        </div>

        {/* Report footer */}
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-lg border border-border bg-muted/30 px-4 py-3 text-xs text-muted-foreground">
          <span>
            <span className="font-medium text-foreground">{business?.name || "Organization"}</span>
            {" · "}
            {branchName}
          </span>
          <span>Period: {periodLabel}</span>
          <span>Basis: accrual · revenue net of sales tax</span>
          <span>Status: unaudited management accounts</span>
          {data?.meta?.generated_at && (
            <span>
              Generated:{" "}
              {format(new Date(data.meta.generated_at), "dd MMM yyyy, HH:mm")}
            </span>
          )}
        </div>
      </div>

      {/* Hidden print/PDF statement */}
      <div className="hidden">
        <ProfitLossStatement
          ref={printRef}
          data={data}
          periodLabel={periodLabel}
          previousLabel={previousLabel}
          branchName={branchName}
          userName={session?.user?.name}
        />
      </div>

      {/* Line drill-down */}
      <Dialog
        open={Boolean(drilldown?.open)}
        onOpenChange={(open) => {
          if (!open) setDrilldown(null);
        }}
      >
        <DialogContent className="w-[95vw] max-w-5xl sm:max-w-5xl max-h-[88vh] flex flex-col p-0 overflow-hidden border border-border shadow-2xl rounded-2xl bg-card">
          <div className="px-6 py-4 border-b border-border bg-muted/20 shrink-0">
            <div className="flex items-center justify-between">
              <div>
                <DialogTitle className="text-base font-semibold tracking-tight text-foreground flex items-center gap-2">
                  <span>{drilldown?.label || "Transactions"}</span>
                  <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20">
                    Drill-down
                  </span>
                </DialogTitle>
                <p className="mt-1 text-xs text-muted-foreground flex items-center gap-2">
                  <span>{periodLabel}</span>
                  <span>•</span>
                  <span className="text-foreground/90 font-medium">{branchName}</span>
                </p>
              </div>
            </div>
          </div>

          <div className="p-5 flex-1 min-h-0 flex flex-col overflow-hidden">
            <div className="flex-1 min-h-0 overflow-auto rounded-lg border border-border/80 shadow-xs">
              <table className="w-full min-w-[700px] border-collapse">
                <thead className="sticky top-0 z-10 bg-muted/95 backdrop-blur-md">
                  <tr className="border-b border-border/80 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {drilldownColumns.map((column) => (
                      <th
                        key={column.key}
                        className={cn(
                          "whitespace-nowrap px-4 py-3",
                          column.align === "right" ? "text-right" : "text-left"
                        )}
                      >
                        {column.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/50 bg-card">
                  {drilldown?.isLoading ? (
                    Array.from({ length: 6 }).map((_, index) => (
                      <tr key={index}>
                        <td className="px-4 py-3" colSpan={drilldownColumns.length}>
                          <Skeleton className="h-4 w-full" />
                        </td>
                      </tr>
                    ))
                  ) : (drilldown?.rows || []).length === 0 ? (
                    <tr>
                      <td
                        className="px-4 py-16 text-center text-xs text-muted-foreground"
                        colSpan={drilldownColumns.length}
                      >
                        No transactions found for this line in the selected period.
                      </td>
                    </tr>
                  ) : (
                    drilldown.rows.map((row, index) => (
                      <tr
                        key={`${row.reference || "row"}-${index}`}
                        className="transition-colors hover:bg-muted/40"
                      >
                        {drilldownColumns.map((column) => (
                          <td
                            key={column.key}
                            className={cn(
                              "px-4 py-2.5 align-middle",
                              column.align === "right" && "text-right",
                              column.key === "detail" && "max-w-[260px] truncate"
                            )}
                            title={
                              column.key === "detail" ? String(row[column.key] || "") : undefined
                            }
                          >
                            {renderDrilldownCell(column, row)}
                          </td>
                        ))}
                      </tr>
                    ))
                  )}
                </tbody>
                {!drilldown?.isLoading && (drilldown?.rows || []).length > 0 && (
                  <tfoot className="sticky bottom-0 z-10">
                    <tr className="border-t-2 border-border bg-muted/95 backdrop-blur-md text-xs font-semibold">
                      <td
                        className="px-4 py-3 text-foreground"
                        colSpan={Math.max(
                          0,
                          drilldownColumns.findIndex((column) => column.key === "amount")
                        )}
                      >
                        <span>{drilldown?.totalLabel || "Total"}</span>
                        <span className="ml-2 font-normal text-muted-foreground">
                          ({asNumber(drilldown?.count).toLocaleString()} items)
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-foreground">
                        <Money value={drilldown?.total} className="text-xs" />
                      </td>
                      <td
                        colSpan={Math.max(
                          0,
                          drilldownColumns.length -
                            drilldownColumns.findIndex((column) => column.key === "amount") -
                            1
                        )}
                      />
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>

            {drilldown?.truncated && (
              <p className="mt-2 text-xs font-medium text-amber-600 dark:text-amber-400 shrink-0">
                Showing the first {asNumber(drilldown?.limit).toLocaleString()} rows. Narrow the date range to see all records.
              </p>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
