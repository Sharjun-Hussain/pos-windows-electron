"use client";

import { PageHeader } from "@/components/general/page-header";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { useState, useRef, useEffect, useMemo, useCallback } from "react";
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
  RefreshCw,
  Search,
  Calendar as CalendarIcon,
  Layers,
  TrendingUp,
  Box,
  Building2,
  Barcode,
  Truck,
  DollarSign,
  PieChart,
  Percent,
  SlidersHorizontal,
  ChevronDown,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Check,
  X,
  Store,
  Tag,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Card, CardContent } from "@/components/ui/card";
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
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { DataActions } from "@/components/general/DataActions";
import { BatchWiseSalesAuditTemplate } from "@/components/Template/sales/BatchWiseSalesAuditTemplate";

import { useSession } from "next-auth/react";
import { toast } from "sonner";

const DATE_PRESETS = [
  { label: "Today", getValue: () => ({ from: new Date(), to: new Date() }) },
  {
    label: "Yesterday",
    getValue: () => ({ from: subDays(new Date(), 1), to: subDays(new Date(), 1) }),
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
    getValue: () => ({ from: startOfMonth(new Date()), to: endOfMonth(new Date()) }),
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
];

const DEFAULT_COLUMNS = {
  invoice: true,
  product: true,
  category: true,
  batch: true,
  cost: true,
  sale: true,
  qty: true,
  profit: true,
  margin: true,
};

export default function BatchWiseSalesReport() {
  const { data: session } = useSession();
  const { formatCurrency } = useAppSettings();

  const [date, setDate] = useState({
    from: subDays(new Date(), 7),
    to: new Date(),
  });

  const [filters, setFilters] = useState({
    branch_id: "all",
    supplier_id: "all",
    category_id: "all",
  });

  const [visibleColumns, setVisibleColumns] = useState(DEFAULT_COLUMNS);
  const [data, setData] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  // Sort State
  const [sortField, setSortField] = useState("date");
  const [sortDirection, setSortDirection] = useState("desc");

  // Metadata
  const [branches, setBranches] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [categories, setCategories] = useState([]);

  const fetchMetadata = useCallback(async () => {
    if (!session?.accessToken) return;
    try {
      const [brRes, sRes, catRes] = await Promise.all([
        fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/branches/active/list`, {
          headers: { Authorization: `Bearer ${session.accessToken}` },
        }),
        fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/suppliers`, {
          headers: { Authorization: `Bearer ${session.accessToken}` },
        }),
        fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/main-categories`, {
          headers: { Authorization: `Bearer ${session.accessToken}` },
        }),
      ]);

      const [br, s, cat] = await Promise.all([
        brRes.json(),
        sRes.json(),
        catRes.json(),
      ]);

      if (br.status === "success") setBranches(br.data || []);
      if (s.status === "success")
        setSuppliers(
          Array.isArray(s.data?.data) ? s.data.data : s.data || []
        );
      if (cat.status === "success")
        setCategories(
          Array.isArray(cat.data?.data) ? cat.data.data : cat.data || []
        );
    } catch (err) {
      console.error("Failed to fetch metadata", err);
    }
  }, [session?.accessToken]);

  const fetchData = useCallback(async () => {
    if (!session?.accessToken) return;
    setIsLoading(true);
    setHasSearched(true);
    try {
      const queryParams = new URLSearchParams({
        start_date: date?.from ? format(date.from, "yyyy-MM-dd") : "",
        end_date: date?.to ? format(date.to, "yyyy-MM-dd") : "",
        branch_id: filters.branch_id,
        supplier_id: filters.supplier_id,
        category_id: filters.category_id,
      });

      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/reports/advanced/batch-sales?${queryParams}`,
        {
          headers: { Authorization: `Bearer ${session.accessToken}` },
        }
      );
      const result = await res.json();

      if (result.status === "success") {
        setData(result.data || []);
      } else {
        toast.error(result.message || "Failed to fetch audit data");
      }
    } catch (error) {
      console.error("Error fetching report:", error);
      toast.error("Failed to load audit report");
    } finally {
      setIsLoading(false);
    }
  }, [session?.accessToken, date, filters]);

  useEffect(() => {
    fetchMetadata();
  }, [fetchMetadata]);

  // Initial auto-fetch
  useEffect(() => {
    if (session?.accessToken) {
      fetchData();
    }
  }, [session?.accessToken, fetchData]);

  const handleSort = (field) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDirection("asc");
    }
  };

  const filteredAndSortedItems = useMemo(() => {
    let result = data.filter((item) => {
      const q = searchQuery.toLowerCase();
      return (
        item.product?.toLowerCase().includes(q) ||
        item.invoice?.toLowerCase().includes(q) ||
        item.batch?.toLowerCase().includes(q) ||
        item.category?.toLowerCase().includes(q) ||
        item.supplier?.toLowerCase().includes(q)
      );
    });

    result.sort((a, b) => {
      let aVal = a[sortField];
      let bVal = b[sortField];

      if (sortField === "date") {
        aVal = new Date(a.date).getTime();
        bVal = new Date(b.date).getTime();
      } else if (
        ["total_sale", "total_cost", "profit", "quantity"].includes(sortField)
      ) {
        aVal = parseFloat(aVal || 0);
        bVal = parseFloat(bVal || 0);
      } else if (sortField === "margin") {
        aVal = a.total_sale > 0 ? (a.profit / a.total_sale) * 100 : 0;
        bVal = b.total_sale > 0 ? (b.profit / b.total_sale) * 100 : 0;
      } else {
        aVal = (aVal || "").toString().toLowerCase();
        bVal = (bVal || "").toString().toLowerCase();
      }

      if (aVal < bVal) return sortDirection === "asc" ? -1 : 1;
      if (aVal > bVal) return sortDirection === "asc" ? 1 : -1;
      return 0;
    });

    return result;
  }, [data, searchQuery, sortField, sortDirection]);

  const stats = useMemo(() => {
    return filteredAndSortedItems.reduce(
      (acc, curr) => {
        const sales = parseFloat(curr.total_sale || 0);
        const cost = parseFloat(curr.total_cost || 0);
        const profit = parseFloat(curr.profit || 0);
        const qty = parseFloat(curr.quantity || 0);

        return {
          totalSales: acc.totalSales + sales,
          totalCost: acc.totalCost + cost,
          totalProfit: acc.totalProfit + profit,
          itemCount: acc.itemCount + qty,
        };
      },
      { totalSales: 0, totalCost: 0, totalProfit: 0, itemCount: 0 }
    );
  }, [filteredAndSortedItems]);

  const overallMargin = useMemo(() => {
    if (!stats.totalSales || stats.totalSales === 0) return 0;
    return ((stats.totalProfit / stats.totalSales) * 100).toFixed(1);
  }, [stats]);

  const exportData = useMemo(() => {
    return filteredAndSortedItems.map((item) => {
      const marginPct =
        item.total_sale > 0
          ? ((item.profit / item.total_sale) * 100).toFixed(1) + "%"
          : "0.0%";
      return {
        "Invoice": item.invoice,
        "Date": format(new Date(item.date), "yyyy-MM-dd HH:mm"),
        "Branch": item.branch || "-",
        "Product": item.product,
        "Category": item.category || "-",
        "Batch": item.batch,
        "Supplier": item.supplier || "-",
        "Cost Price": item.unit_cost,
        "Selling Price": item.unit_price,
        "Total Cost": item.total_cost,
        "Total Revenue": item.total_sale,
        "Quantity": item.quantity,
        "Profit": item.profit,
        "Margin": marginPct,
      };
    });
  }, [filteredAndSortedItems]);

  const printRef = useRef();
  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: "BatchWise_Sales_Audit",
  });

  const toggleColumn = (key) => {
    setVisibleColumns((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const isFiltered =
    filters.branch_id !== "all" ||
    filters.supplier_id !== "all" ||
    filters.category_id !== "all";

  const handleResetFilters = () => {
    setFilters({ branch_id: "all", supplier_id: "all", category_id: "all" });
    setSearchQuery("");
  };

  return (
    <div className="flex flex-col w-full min-h-screen bg-background">
      {/* Hidden Print Template */}
      <div style={{ display: "none" }}>
        <BatchWiseSalesAuditTemplate
          ref={printRef}
          data={filteredAndSortedItems}
          dateRange={date}
          stats={stats}
          formatCurrency={formatCurrency}
        />
      </div>

      <div className="flex flex-col gap-5 p-4 md:p-6 max-w-[1600px] w-full mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <PageHeader
            title="Batch-wise Sales Audit"
            description="Deep batch-level sales tracking, margin attribution, and supplier inventory performance."
            icon={Layers}
          />

          <div className="flex items-center gap-2">
            <DataActions
              data={exportData}
              fileName={`Batch_Sales_Audit_${format(new Date(), "yyyyMMdd")}`}
              onPrint={handlePrint}
              showPrint={true}
            />

            {/* Column Visibility Customizer */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-9 gap-1.5 border-border/80 text-xs font-medium cursor-pointer"
                >
                  <SlidersHorizontal className="size-3.5 text-muted-foreground" />
                  <span>Columns</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48 text-xs">
                <DropdownMenuCheckboxItem
                  checked={visibleColumns.invoice}
                  onCheckedChange={() => toggleColumn("invoice")}
                >
                  Invoice & Date
                </DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem
                  checked={visibleColumns.product}
                  onCheckedChange={() => toggleColumn("product")}
                >
                  Product Details
                </DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem
                  checked={visibleColumns.category}
                  onCheckedChange={() => toggleColumn("category")}
                >
                  Category
                </DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem
                  checked={visibleColumns.batch}
                  onCheckedChange={() => toggleColumn("batch")}
                >
                  Batch & Supplier
                </DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem
                  checked={visibleColumns.cost}
                  onCheckedChange={() => toggleColumn("cost")}
                >
                  Cost
                </DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem
                  checked={visibleColumns.sale}
                  onCheckedChange={() => toggleColumn("sale")}
                >
                  Revenue
                </DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem
                  checked={visibleColumns.qty}
                  onCheckedChange={() => toggleColumn("qty")}
                >
                  Quantity
                </DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem
                  checked={visibleColumns.profit}
                  onCheckedChange={() => toggleColumn("profit")}
                >
                  Gross Profit
                </DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem
                  checked={visibleColumns.margin}
                  onCheckedChange={() => toggleColumn("margin")}
                >
                  Profit Margin
                </DropdownMenuCheckboxItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {/* Unified Filter Workstation Bar */}
        <Card className="border border-border/80 bg-card shadow-2xs rounded-xl overflow-hidden py-0 gap-0">
          <CardContent className="p-3.5">
            <div className="flex flex-wrap items-center gap-2.5">
              {/* Date Presets Popover */}
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className="h-9 px-3 text-xs font-normal border-border/80 rounded-lg justify-start min-w-[210px] bg-background hover:bg-muted/50 cursor-pointer"
                  >
                    <CalendarIcon className="mr-2 size-3.5 text-muted-foreground" />
                    {date?.from ? (
                      date.to ? (
                        <>
                          {format(date.from, "MMM dd, yyyy")} –{" "}
                          {format(date.to, "MMM dd, yyyy")}
                        </>
                      ) : (
                        format(date.from, "MMM dd, yyyy")
                      )
                    ) : (
                      <span>Select period</span>
                    )}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0 rounded-xl border border-border shadow-2xl" align="start">
                  <div className="flex flex-col sm:flex-row">
                    <div className="p-2 border-b sm:border-b-0 sm:border-r border-border/70 flex flex-col gap-1 w-36">
                      <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Presets
                      </p>
                      {DATE_PRESETS.map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => setDate(preset.getValue())}
                          className="px-2 py-1.5 text-xs text-left rounded-md text-foreground hover:bg-muted font-normal cursor-pointer transition-colors"
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                    <Calendar
                      mode="range"
                      selected={date}
                      onSelect={setDate}
                      numberOfMonths={2}
                      className="p-2"
                    />
                  </div>
                </PopoverContent>
              </Popover>

              {/* Branch Selector */}
              <Select
                value={filters.branch_id}
                onValueChange={(v) => setFilters((f) => ({ ...f, branch_id: v }))}
              >
                <SelectTrigger className="h-9 min-w-[140px] max-w-[170px] border-border/80 rounded-lg text-xs bg-background">
                  <Store className="size-3.5 mr-1.5 text-muted-foreground shrink-0" />
                  <SelectValue placeholder="All Branches" />
                </SelectTrigger>
                <SelectContent className="text-xs">
                  <SelectItem value="all">All Branches</SelectItem>
                  {branches.map((b) => (
                    <SelectItem key={b.id} value={b.id}>
                      {b.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {/* Supplier Selector */}
              <Select
                value={filters.supplier_id}
                onValueChange={(v) => setFilters((f) => ({ ...f, supplier_id: v }))}
              >
                <SelectTrigger className="h-9 min-w-[150px] max-w-[190px] border-border/80 rounded-lg text-xs bg-background">
                  <Truck className="size-3.5 mr-1.5 text-muted-foreground shrink-0" />
                  <SelectValue placeholder="All Suppliers" />
                </SelectTrigger>
                <SelectContent className="text-xs">
                  <SelectItem value="all">All Suppliers</SelectItem>
                  {suppliers.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {/* Category Selector */}
              <Select
                value={filters.category_id}
                onValueChange={(v) => setFilters((f) => ({ ...f, category_id: v }))}
              >
                <SelectTrigger className="h-9 min-w-[140px] max-w-[170px] border-border/80 rounded-lg text-xs bg-background">
                  <Tag className="size-3.5 mr-1.5 text-muted-foreground shrink-0" />
                  <SelectValue placeholder="All Categories" />
                </SelectTrigger>
                <SelectContent className="text-xs">
                  <SelectItem value="all">All Categories</SelectItem>
                  {categories.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {/* Apply / Refresh Button */}
              <Button
                size="sm"
                className="h-9 px-3.5 bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-medium rounded-lg cursor-pointer transition-colors shadow-2xs gap-1.5"
                onClick={fetchData}
                disabled={isLoading}
              >
                {isLoading ? (
                  <RefreshCw className="size-3.5 animate-spin" />
                ) : (
                  <Search className="size-3.5" />
                )}
                <span>Generate Audit</span>
              </Button>

              {/* Reset Filters */}
              {isFiltered && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground cursor-pointer px-2 py-1 rounded transition-colors"
                >
                  <X className="size-3.5" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </CardContent>
        </Card>

        {/* 4 Professional Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {/* Total Revenue */}
          <div className="p-4 rounded-xl bg-card border border-border/80 shadow-2xs flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
                Total Revenue
              </span>
              <div className="text-xl font-semibold text-foreground tabular-nums">
                {formatCurrency(stats.totalSales)}
              </div>
              <p className="text-[11px] text-muted-foreground">
                From {filteredAndSortedItems.length} transactions
              </p>
            </div>
            <div className="size-9 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <DollarSign className="size-4.5" />
            </div>
          </div>

          {/* Batch Cost */}
          <div className="p-4 rounded-xl bg-card border border-border/80 shadow-2xs flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
                Total Batch Cost
              </span>
              <div className="text-xl font-semibold text-foreground tabular-nums">
                {formatCurrency(stats.totalCost)}
              </div>
              <p className="text-[11px] text-muted-foreground">
                Acquisition COGS basis
              </p>
            </div>
            <div className="size-9 rounded-lg bg-muted text-muted-foreground flex items-center justify-center shrink-0">
              <Box className="size-4.5" />
            </div>
          </div>

          {/* Gross Profit */}
          <div className="p-4 rounded-xl bg-card border border-border/80 shadow-2xs flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
                Gross Profit
              </span>
              <div className="text-xl font-semibold text-foreground/90 tabular-nums">
                {formatCurrency(stats.totalProfit)}
              </div>
              <p className="text-[11px] text-muted-foreground">
                Overall Margin: <strong className="font-semibold text-emerald-600 dark:text-emerald-400">{overallMargin}%</strong>
              </p>
            </div>
            <div className="size-9 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <TrendingUp className="size-4.5" />
            </div>
          </div>

          {/* Units Sold */}
          <div className="p-4 rounded-xl bg-card border border-border/80 shadow-2xs flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
                Units Dispatched
              </span>
              <div className="text-xl font-semibold text-foreground tabular-nums">
                {stats.itemCount.toLocaleString(undefined, { maximumFractionDigits: 0 })}
              </div>
              <p className="text-[11px] text-muted-foreground">
                Across all selected batches
              </p>
            </div>
            <div className="size-9 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Percent className="size-4.5" />
            </div>
          </div>
        </div>

        {/* Table Container Card */}
        <Card className="border border-border/80 shadow-2xs rounded-xl overflow-hidden bg-card py-0 gap-0">
          {/* Quick Search & Count Bar */}
          <div className="p-3 border-b border-border/70 flex flex-col sm:flex-row items-center justify-between gap-3 bg-muted/20">
            <div className="relative group w-full max-w-sm">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground/70" />
              <Input
                placeholder="Search invoice, product, batch #, supplier..."
                className="pl-8 h-8 rounded-md text-xs border-border/70 bg-background"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span>
                Showing{" "}
                <strong className="font-semibold text-foreground/90 tabular-nums">
                  {filteredAndSortedItems.length}
                </strong>{" "}
                records
              </span>
            </div>
          </div>

          {/* Responsive Table */}
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-muted/40 border-b border-border/70">
                <TableRow className="border-none hover:bg-transparent">
                  {visibleColumns.invoice && (
                    <TableHead
                      className="h-8 py-1.5 px-4 text-[11px] font-semibold text-muted-foreground cursor-pointer select-none"
                      onClick={() => handleSort("invoice")}
                    >
                      <div className="flex items-center gap-1">
                        <span>Invoice & Date</span>
                        {sortField === "invoice" ? (
                          sortDirection === "asc" ? (
                            <ArrowUp className="size-3" />
                          ) : (
                            <ArrowDown className="size-3" />
                          )
                        ) : (
                          <ArrowUpDown className="size-3 opacity-30" />
                        )}
                      </div>
                    </TableHead>
                  )}

                  {visibleColumns.product && (
                    <TableHead
                      className="h-8 py-1.5 px-3 text-[11px] font-semibold text-muted-foreground cursor-pointer select-none min-w-[200px]"
                      onClick={() => handleSort("product")}
                    >
                      <div className="flex items-center gap-1">
                        <span>Product & Variant</span>
                        {sortField === "product" ? (
                          sortDirection === "asc" ? (
                            <ArrowUp className="size-3" />
                          ) : (
                            <ArrowDown className="size-3" />
                          )
                        ) : (
                          <ArrowUpDown className="size-3 opacity-30" />
                        )}
                      </div>
                    </TableHead>
                  )}

                  {visibleColumns.category && (
                    <TableHead
                      className="h-8 py-1.5 px-3 text-[11px] font-semibold text-muted-foreground cursor-pointer select-none"
                      onClick={() => handleSort("category")}
                    >
                      <div className="flex items-center gap-1">
                        <span>Category</span>
                        {sortField === "category" ? (
                          sortDirection === "asc" ? (
                            <ArrowUp className="size-3" />
                          ) : (
                            <ArrowDown className="size-3" />
                          )
                        ) : (
                          <ArrowUpDown className="size-3 opacity-30" />
                        )}
                      </div>
                    </TableHead>
                  )}

                  {visibleColumns.batch && (
                    <TableHead
                      className="h-8 py-1.5 px-3 text-[11px] font-semibold text-muted-foreground cursor-pointer select-none"
                      onClick={() => handleSort("batch")}
                    >
                      <div className="flex items-center gap-1">
                        <span>Batch / Supplier</span>
                        {sortField === "batch" ? (
                          sortDirection === "asc" ? (
                            <ArrowUp className="size-3" />
                          ) : (
                            <ArrowDown className="size-3" />
                          )
                        ) : (
                          <ArrowUpDown className="size-3 opacity-30" />
                        )}
                      </div>
                    </TableHead>
                  )}

                  {visibleColumns.cost && (
                    <TableHead
                      className="h-8 py-1.5 px-3 text-[11px] font-semibold text-muted-foreground text-right cursor-pointer select-none"
                      onClick={() => handleSort("total_cost")}
                    >
                      <div className="flex items-center justify-end gap-1">
                        <span>Total Cost</span>
                        {sortField === "total_cost" ? (
                          sortDirection === "asc" ? (
                            <ArrowUp className="size-3" />
                          ) : (
                            <ArrowDown className="size-3" />
                          )
                        ) : (
                          <ArrowUpDown className="size-3 opacity-30" />
                        )}
                      </div>
                    </TableHead>
                  )}

                  {visibleColumns.sale && (
                    <TableHead
                      className="h-8 py-1.5 px-3 text-[11px] font-semibold text-muted-foreground text-right cursor-pointer select-none"
                      onClick={() => handleSort("total_sale")}
                    >
                      <div className="flex items-center justify-end gap-1">
                        <span>Revenue</span>
                        {sortField === "total_sale" ? (
                          sortDirection === "asc" ? (
                            <ArrowUp className="size-3" />
                          ) : (
                            <ArrowDown className="size-3" />
                          )
                        ) : (
                          <ArrowUpDown className="size-3 opacity-30" />
                        )}
                      </div>
                    </TableHead>
                  )}

                  {visibleColumns.qty && (
                    <TableHead
                      className="h-8 py-1.5 px-3 text-[11px] font-semibold text-muted-foreground text-right cursor-pointer select-none"
                      onClick={() => handleSort("quantity")}
                    >
                      <div className="flex items-center justify-end gap-1">
                        <span>Qty</span>
                        {sortField === "quantity" ? (
                          sortDirection === "asc" ? (
                            <ArrowUp className="size-3" />
                          ) : (
                            <ArrowDown className="size-3" />
                          )
                        ) : (
                          <ArrowUpDown className="size-3 opacity-30" />
                        )}
                      </div>
                    </TableHead>
                  )}

                  {visibleColumns.profit && (
                    <TableHead
                      className="h-8 py-1.5 px-4 text-[11px] font-semibold text-muted-foreground text-right cursor-pointer select-none"
                      onClick={() => handleSort("profit")}
                    >
                      <div className="flex items-center justify-end gap-1">
                        <span>Gross Profit</span>
                        {sortField === "profit" ? (
                          sortDirection === "asc" ? (
                            <ArrowUp className="size-3" />
                          ) : (
                            <ArrowDown className="size-3" />
                          )
                        ) : (
                          <ArrowUpDown className="size-3 opacity-30" />
                        )}
                      </div>
                    </TableHead>
                  )}

                  {visibleColumns.margin && (
                    <TableHead
                      className="h-8 py-1.5 px-4 text-[11px] font-semibold text-muted-foreground text-right cursor-pointer select-none"
                      onClick={() => handleSort("margin")}
                    >
                      <div className="flex items-center justify-end gap-1">
                        <span>Margin %</span>
                        {sortField === "margin" ? (
                          sortDirection === "asc" ? (
                            <ArrowUp className="size-3" />
                          ) : (
                            <ArrowDown className="size-3" />
                          )
                        ) : (
                          <ArrowUpDown className="size-3 opacity-30" />
                        )}
                      </div>
                    </TableHead>
                  )}
                </TableRow>
              </TableHeader>

              <TableBody className="divide-y divide-border/40">
                {isLoading ? (
                  Array.from({ length: 6 }).map((_, i) => (
                    <TableRow key={i} className="animate-pulse">
                      <TableCell colSpan={9} className="py-3 px-4">
                        <Skeleton className="h-5 w-full rounded" />
                      </TableCell>
                    </TableRow>
                  ))
                ) : filteredAndSortedItems.length > 0 ? (
                  filteredAndSortedItems.map((item) => {
                    const margin =
                      item.total_sale > 0
                        ? ((item.profit / item.total_sale) * 100).toFixed(1)
                        : "0.0";
                    const isPositive = item.profit >= 0;

                    return (
                      <TableRow
                        key={item.id}
                        className="hover:bg-muted/20 transition-colors border-border/40"
                      >
                        {/* Invoice & Date */}
                        {visibleColumns.invoice && (
                          <TableCell className="py-2.5 px-4 align-middle">
                            <div className="flex flex-col">
                              <span className="font-mono text-xs font-semibold text-foreground/90">
                                #{item.invoice}
                              </span>
                              <span className="text-[11px] text-muted-foreground tabular-nums">
                                {format(new Date(item.date), "dd MMM yyyy, HH:mm")}
                              </span>
                              {item.branch && (
                                <span className="text-[10px] text-muted-foreground/80 mt-0.5">
                                  {item.branch}
                                </span>
                              )}
                            </div>
                          </TableCell>
                        )}

                        {/* Product & Variant */}
                        {visibleColumns.product && (
                          <TableCell className="py-2.5 px-3 align-middle">
                            <div className="flex flex-col min-w-0">
                              <span className="text-xs font-medium text-foreground truncate">
                                {item.product}
                              </span>
                              <span className="text-[11px] text-muted-foreground truncate">
                                {item.variant}
                                {item.sku && item.sku !== "N/A" ? ` • ${item.sku}` : ""}
                              </span>
                            </div>
                          </TableCell>
                        )}

                        {/* Category */}
                        {visibleColumns.category && (
                          <TableCell className="py-2.5 px-3 align-middle">
                            <span className="text-xs text-muted-foreground font-normal">
                              {item.category || "General"}
                            </span>
                          </TableCell>
                        )}

                        {/* Batch / Supplier */}
                        {visibleColumns.batch && (
                          <TableCell className="py-2.5 px-3 align-middle">
                            <div className="flex flex-col gap-0.5">
                              <span className="font-mono text-xs font-medium text-foreground/90">
                                #{item.batch || "DEF-BATCH"}
                              </span>
                              <span className="text-[10px] text-muted-foreground truncate">
                                {item.supplier || "Direct"}
                              </span>
                            </div>
                          </TableCell>
                        )}

                        {/* Cost */}
                        {visibleColumns.cost && (
                          <TableCell className="py-2.5 px-3 text-right align-middle">
                            <div className="flex flex-col items-end">
                              <span className="text-xs font-normal text-muted-foreground tabular-nums">
                                {formatCurrency(item.total_cost)}
                              </span>
                              <span className="text-[10px] text-muted-foreground/60 tabular-nums">
                                @{formatCurrency(item.unit_cost)}
                              </span>
                            </div>
                          </TableCell>
                        )}

                        {/* Sale */}
                        {visibleColumns.sale && (
                          <TableCell className="py-2.5 px-3 text-right align-middle">
                            <div className="flex flex-col items-end">
                              <span className="text-xs font-medium text-foreground/90 tabular-nums">
                                {formatCurrency(item.total_sale)}
                              </span>
                              <span className="text-[10px] text-muted-foreground/60 tabular-nums">
                                @{formatCurrency(item.unit_price)}
                              </span>
                            </div>
                          </TableCell>
                        )}

                        {/* Qty */}
                        {visibleColumns.qty && (
                          <TableCell className="py-2.5 px-3 text-right align-middle">
                            <span className="text-xs font-medium text-foreground tabular-nums">
                              {parseFloat(item.quantity).toFixed(0)}
                            </span>
                          </TableCell>
                        )}

                        {/* Gross Profit */}
                        {visibleColumns.profit && (
                          <TableCell className="py-2.5 px-4 text-right align-middle">
                            <span
                              className={cn(
                                "text-xs font-semibold tabular-nums",
                                isPositive
                                  ? "text-emerald-600 dark:text-emerald-400"
                                  : "text-rose-600 dark:text-rose-400"
                              )}
                            >
                              {formatCurrency(item.profit)}
                            </span>
                          </TableCell>
                        )}

                        {/* Margin % */}
                        {visibleColumns.margin && (
                          <TableCell className="py-2.5 px-4 text-right align-middle">
                            <span
                              className={cn(
                                "inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-medium tabular-nums border",
                                isPositive
                                  ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
                                  : "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20"
                              )}
                            >
                              {margin}%
                            </span>
                          </TableCell>
                        )}
                      </TableRow>
                    );
                  })
                ) : (
                  <TableRow>
                    <TableCell colSpan={9} className="py-16 text-center">
                      <div className="flex flex-col items-center justify-center text-muted-foreground gap-2">
                        <Box className="size-10 stroke-[1.25] text-muted-foreground/40" />
                        <p className="text-sm font-semibold text-foreground">
                          No audit records found
                        </p>
                        <p className="text-xs text-muted-foreground max-w-sm">
                          Try adjusting your date range or clearing category and supplier filters.
                        </p>
                      </div>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </Card>
      </div>
    </div>
  );
}
