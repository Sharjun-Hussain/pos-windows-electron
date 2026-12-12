"use client";
import { PageHeader } from '@/components/general/page-header';

import { useAppSettings } from "@/app/hooks/useAppSettings";
import { useState, useRef, useEffect, useMemo, useCallback } from "react";
import { useReactToPrint } from "react-to-print";
import { startOfMonth, subMonths, endOfMonth, subDays, startOfYear, subYears, endOfYear } from "date-fns";
import { format } from "@/lib/date-utils";
import {
  RefreshCw,
  Calendar as CalendarIcon,
  Settings2,
  TrendingUp,
  BarChart4,
  Columns3,
  ArrowUpRight,
  ArrowDownRight,
  Minus,
  Search
} from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Card } from "@/components/ui/card";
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
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { DataActions } from "@/components/general/DataActions";
import { useRouter, useSearchParams } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { toast } from "sonner";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

const DATE_PRESETS = [
  { label: "Today", getValue: () => ({ from: new Date(), to: new Date() }) },
  { label: "Yesterday", getValue: () => ({ from: subDays(new Date(), 1), to: subDays(new Date(), 1) }) },
  { label: "Last 7 Days", getValue: () => ({ from: subDays(new Date(), 7), to: new Date() }) },
  { label: "Last 30 Days", getValue: () => ({ from: subDays(new Date(), 30), to: new Date() }) },
  { label: "This Month", getValue: () => ({ from: startOfMonth(new Date()), to: endOfMonth(new Date()) }) },
  { label: "Last Month", getValue: () => ({ from: startOfMonth(subMonths(new Date(), 1)), to: endOfMonth(subMonths(new Date(), 1)) }) },
  { label: "This Year", getValue: () => ({ from: startOfYear(new Date()), to: new Date() }) },
  { label: "Last Year", getValue: () => ({ from: startOfYear(subYears(new Date(), 1)), to: endOfYear(subYears(new Date(), 1)) }) },
];

export default function SalesComparisonReport() {
  const { data: session } = useSession();
  const { formatCurrency } = useAppSettings();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [isSetupComplete, setIsSetupComplete] = useState(searchParams.get("view") === "generated");

  const [dateA, setDateA] = useState({
    from: searchParams.get("start_a") ? new Date(searchParams.get("start_a")) : startOfMonth(subMonths(new Date(), 1)),
    to: searchParams.get("end_a") ? new Date(searchParams.get("end_a")) : endOfMonth(subMonths(new Date(), 1)),
  });

  const [dateB, setDateB] = useState({
    from: searchParams.get("start_b") ? new Date(searchParams.get("start_b")) : startOfMonth(new Date()),
    to: searchParams.get("end_b") ? new Date(searchParams.get("end_b")) : new Date(),
  });
  
  const [filters, setFilters] = useState({
    entity_type: searchParams.get("entity_type") || "product",
    metric: searchParams.get("metric") || "revenue",
  });

  const [visibleCols, setVisibleCols] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('SalesComparison_VisibleCols');
        if (saved) return JSON.parse(saved);
      } catch (e) {}
    }
    return {
      category: false,
      sub_category: false,
      brand: false,
      barcode: true
    };
  });

  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('SalesComparison_VisibleCols', JSON.stringify(visibleCols));
    }
  }, [visibleCols]);

  const handleGenerate = () => {
    if (!dateA?.from || !dateA?.to || !dateB?.from || !dateB?.to) {
      toast.error("Please select both complete date ranges to compare.");
      return;
    }
    const params = new URLSearchParams();
    params.set("view", "generated");
    params.set("start_a", dateA.from.toISOString());
    params.set("end_a", dateA.to.toISOString());
    params.set("start_b", dateB.from.toISOString());
    params.set("end_b", dateB.to.toISOString());
    params.set("entity_type", filters.entity_type);
    params.set("metric", filters.metric);
    
    router.push(`?${params.toString()}`);
    setIsSetupComplete(true);
  };

  const handleReconfigure = () => {
    router.push('?');
    setIsSetupComplete(false);
  };

  const [data, setData] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");

  const filteredData = useMemo(() => {
    if (!searchTerm) return data;
    const lower = searchTerm.toLowerCase();
    return data.filter(item => 
      (item.name?.toLowerCase().includes(lower)) || 
      (item.code?.toLowerCase().includes(lower))
    );
  }, [data, searchTerm]);

  const fetchData = useCallback(async () => {
    if (!session?.accessToken) return;
    setIsLoading(true);
    try {
      const queryParams = new URLSearchParams({
        start_date_a: dateA?.from ? format(dateA.from, 'yyyy-MM-dd') : '',
        end_date_a: dateA?.to ? format(dateA.to, 'yyyy-MM-dd') : '',
        start_date_b: dateB?.from ? format(dateB.from, 'yyyy-MM-dd') : '',
        end_date_b: dateB?.to ? format(dateB.to, 'yyyy-MM-dd') : '',
        entity_type: filters.entity_type,
      });

      const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/reports/advanced/comparison?${queryParams}`, {
        headers: { Authorization: `Bearer ${session.accessToken}` }
      });
      const result = await res.json();

      if (res.status === 401) { return signOut({ callbackUrl: "/login" }); }

      if (result.status === 'success') {
        setData(result.data || []);
      } else {
        toast.error(result.message || "Failed to fetch comparison data");
      }
    } catch (error) {
      toast.error("Failed to load compare report");
    } finally {
      setIsLoading(false);
    }
  }, [session?.accessToken, dateA, dateB, filters.entity_type]);

  useEffect(() => {
    if (isSetupComplete) fetchData();
  }, [isSetupComplete, fetchData]);

  const exportData = useMemo(() => {
    return filteredData.map(item => {
      const row = {
        "Tracking Name": item.name,
        "Code / ID": item.code || "-",
      };

      if (filters.entity_type === 'product') {
        row["Barcode"] = item.barcode || "-";
        row["Brand"] = item.brand_name || "-";
        row["Category"] = item.category_name || "-";
        row["Sub Category"] = item.sub_category_name || "-";
      }

      row["Base Period A"] = filters.metric === 'qty' ? `${item.qty_a} ${item.unit}` : item.rev_a;
      row["Target Period B"] = filters.metric === 'qty' ? `${item.qty_b} ${item.unit}` : item.rev_b;
      row["Variance"] = filters.metric === 'qty' ? item.qty_var : item.rev_var;
      row["Variance %"] = filters.metric === 'qty' ? `${item.qty_var_pct}%` : `${item.rev_var_pct}%`;

      return row;
    });
  }, [filteredData, filters.metric, filters.entity_type]);

  const printRef = useRef();
  const handlePrint = useReactToPrint({ contentRef: printRef, documentTitle: "Sales_Comparison_Report" });

  const chartData = useMemo(() => {
    return filteredData.slice(0, 10).map(item => ({
      name: item.name.length > 15 ? item.name.substring(0, 15) + '...' : item.name,
      'Period A': filters.metric === 'qty' ? item.qty_a : item.rev_a,
      'Period B': filters.metric === 'qty' ? item.qty_b : item.rev_b,
    }));
  }, [filteredData, filters.metric]);

  const renderVariance = (val, pct) => {
    const isPositive = val > 0;
    const isNeutral = val === 0;
    
    if (isNeutral) {
      return (
        <Badge variant="outline" className="bg-muted text-muted-foreground border-border whitespace-nowrap">
          <Minus className="w-3 h-3 mr-1" /> 0.00%
        </Badge>
      );
    }
    
    if (isPositive) {
      return (
        <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:border-emerald-800 dark:text-emerald-400 whitespace-nowrap">
          <ArrowUpRight className="w-3 h-3 mr-1" /> +{pct}%
        </Badge>
      );
    }

    return (
      <Badge variant="outline" className="bg-red-50 text-red-700 border-red-200 dark:bg-red-900/30 dark:border-red-800 dark:text-red-400 whitespace-nowrap">
        <ArrowDownRight className="w-3 h-3 mr-1" /> {pct}%
      </Badge>
    );
  };

  return (
    <div className="min-h-screen bg-background p-4 md:p-6 font-sans">
      <div className="flex flex-col gap-6 max-w-[1500px] mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <PageHeader title="Period-over-Period Comparison" icon={TrendingUp} />

          <div className="flex items-center gap-2">
            {isSetupComplete && (
              <Button variant="outline" size="sm" className="h-9 border-dashed border-emerald-500/50 text-emerald-600 bg-emerald-50/50 hover:bg-emerald-100 mr-2 gap-2" onClick={handleReconfigure}>
                <Settings2 className="w-4 h-4" /> Reconfigure
              </Button>
            )}
            <DataActions data={exportData} fileName="Sales_Comparison_Variance" onPrint={handlePrint} showPrint={true} />
            <Button variant="outline" size="icon" className="border-border hover:border-emerald-200 hover:bg-emerald-50 h-9 w-9 rounded-lg" onClick={fetchData} disabled={isLoading || !isSetupComplete}>
              <RefreshCw className={cn("h-4 w-4", isLoading && "animate-spin")} />
            </Button>
          </div>
        </div>

        <Card className="border border-border shadow-sm rounded-lg overflow-hidden flex flex-col bg-card">
          <div className={cn("p-4 transition-all duration-300", !isSetupComplete ? "p-8 bg-card" : "bg-muted/10 border-b border-border")}>
            
            {!isSetupComplete && (
              <div className="mb-8 text-center max-w-2xl mx-auto">
                <div className="inline-flex p-3 rounded-2xl bg-emerald-100 dark:bg-emerald-500/20 mb-4">
                   <TrendingUp className="w-8 h-8 text-emerald-600" />
                </div>
                <h2 className="text-2xl font-bold text-foreground mb-2">Compare Trajectories</h2>
                <p className="text-sm text-muted-foreground">Define two isolated timeframes to build a deep variance analysis across products, categories, or brands.</p>
              </div>
            )}

            {isSetupComplete ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="secondary" className="px-3 py-1.5 text-xs font-medium bg-slate-100 text-slate-700">
                    Target: {filters.entity_type.toUpperCase()}
                  </Badge>
                  <Badge variant="outline" className="px-3 py-1.5 text-xs font-medium border-border">
                    Period A: {dateA?.from ? format(dateA.from, "LLL dd, yyyy") : ""} - {dateA?.to ? format(dateA.to, "LLL dd, yyyy") : ""}
                  </Badge>
                  <Badge variant="outline" className="px-3 py-1.5 text-xs font-medium border-emerald-200 bg-emerald-50 text-emerald-700">
                    Period B: {dateB?.from ? format(dateB.from, "LLL dd, yyyy") : ""} - {dateB?.to ? format(dateB.to, "LLL dd, yyyy") : ""}
                  </Badge>
                </div>
                
                <div className="flex items-center gap-3 w-full sm:w-auto">
                  {filters.entity_type === 'product' && (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="outline" size="sm" className="h-9 gap-2">
                          <Columns3 className="w-4 h-4 text-muted-foreground" /> Columns
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-[180px]">
                        <DropdownMenuLabel>Toggle Columns</DropdownMenuLabel>
                        <DropdownMenuSeparator />
                        <DropdownMenuCheckboxItem checked={visibleCols.category} onCheckedChange={(v) => setVisibleCols(c => ({...c, category: v}))}>Category</DropdownMenuCheckboxItem>
                        <DropdownMenuCheckboxItem checked={visibleCols.sub_category} onCheckedChange={(v) => setVisibleCols(c => ({...c, sub_category: v}))}>Sub Category</DropdownMenuCheckboxItem>
                        <DropdownMenuCheckboxItem checked={visibleCols.brand} onCheckedChange={(v) => setVisibleCols(c => ({...c, brand: v}))}>Brand</DropdownMenuCheckboxItem>
                        <DropdownMenuCheckboxItem checked={visibleCols.barcode} onCheckedChange={(v) => setVisibleCols(c => ({...c, barcode: v}))}>Barcode / SKU</DropdownMenuCheckboxItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                  <div className="relative w-full sm:w-64">
                    <Search className="absolute left-2.5 top-[9px] h-4 w-4 text-muted-foreground" />
                    <Input 
                      placeholder="Search entity name, code..." 
                      className="pl-9 h-9 border-border bg-background"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                    />
                  </div>
                  <div className="text-sm font-medium text-muted-foreground whitespace-nowrap hidden md:block">
                    {filteredData.length} active entities
                  </div>
                </div>
              </div>
            ) : (
              <div className="max-w-4xl mx-auto space-y-8">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <Label className="text-sm font-medium text-foreground">Base Period A (<span className="text-slate-500">Benchmark</span>)</Label>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button variant="outline" className="w-full justify-start text-left h-11 border-border text-sm font-medium hover:bg-slate-50">
                          <CalendarIcon className="mr-2 h-4 w-4 text-slate-500" />
                          {dateA?.from ? (dateA.to ? <>{format(dateA.from, "LLL dd, yyyy")} - {format(dateA.to, "LLL dd, yyyy")}</> : format(dateA.from, "LLL dd, yyyy")) : <span>Select range</span>}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0 border-border flex" align="start">
                        <div className="flex flex-col border-r border-border p-3 gap-1 min-w-[140px] bg-muted/10">
                          {DATE_PRESETS.map((preset) => (
                            <Button key={preset.label} variant="ghost" size="sm" className="justify-start font-medium text-sm text-foreground/80" onClick={() => setDateA(preset.getValue())}>
                              {preset.label}
                            </Button>
                          ))}
                        </div>
                        <Calendar mode="range" selected={dateA} onSelect={setDateA} numberOfMonths={2} />
                      </PopoverContent>
                    </Popover>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-sm font-medium text-foreground">Target Period B (<span className="text-emerald-600">Current</span>)</Label>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button variant="outline" className="w-full justify-start text-left h-11 border-emerald-200 hover:border-emerald-300 text-sm font-medium hover:bg-emerald-50 bg-emerald-50/30">
                          <CalendarIcon className="mr-2 h-4 w-4 text-emerald-500" />
                          {dateB?.from ? (dateB.to ? <>{format(dateB.from, "LLL dd, yyyy")} - {format(dateB.to, "LLL dd, yyyy")}</> : format(dateB.from, "LLL dd, yyyy")) : <span>Select range</span>}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0 border-border flex" align="start">
                        <div className="flex flex-col border-r border-border p-3 gap-1 min-w-[140px] bg-muted/10">
                          {DATE_PRESETS.map((preset) => (
                            <Button key={preset.label} variant="ghost" size="sm" className="justify-start font-medium text-sm text-foreground/80 hover:text-emerald-600 hover:bg-emerald-50" onClick={() => setDateB(preset.getValue())}>
                              {preset.label}
                            </Button>
                          ))}
                        </div>
                        <Calendar mode="range" selected={dateB} onSelect={setDateB} numberOfMonths={2} />
                      </PopoverContent>
                    </Popover>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-sm font-medium text-foreground">Entity Target</Label>
                    <Select value={filters.entity_type} onValueChange={(val) => setFilters(f => ({ ...f, entity_type: val }))}>
                      <SelectTrigger className="h-11 border-border">
                        <SelectValue placeholder="Products" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="product">Products (Items)</SelectItem>
                        <SelectItem value="category">Categories</SelectItem>
                        <SelectItem value="brand">Brands</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-sm font-medium text-foreground">Comparison Metric</Label>
                    <Select value={filters.metric} onValueChange={(val) => setFilters(f => ({ ...f, metric: val }))}>
                      <SelectTrigger className="h-11 border-border">
                        <SelectValue placeholder="Revenue" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="revenue">Total Revenue (Amount)</SelectItem>
                        <SelectItem value="qty">Total Movement (Quantity)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="flex justify-end pt-6 border-t border-border">
                  <Button className="w-full sm:w-auto min-w-[200px] h-12 bg-emerald-600 hover:bg-emerald-700 text-white font-medium shadow-sm active:scale-95 transition-transform" onClick={handleGenerate}>
                    <TrendingUp className="w-4 h-4 mr-2" /> Execute Comparison
                  </Button>
                </div>
              </div>
            )}
          </div>

          {isSetupComplete && (
            <div className="flex flex-col" ref={printRef}>
              {/* Chart Space */}
              {!isLoading && data.length > 0 && (
                <div className="h-[350px] w-full pt-8 pb-6 px-10 border-b border-border bg-white dark:bg-card relative">
                  <h3 className="text-sm font-medium text-muted-foreground absolute top-4 left-6 z-10 flex items-center gap-2">
                    <BarChart4 className="w-4 h-4" /> Top 10 Growth Trajectory (by Target Period)
                  </h3>
                  <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                      <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#6b7280' }} dy={10} />
                      <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#6b7280' }} dx={-10} tickFormatter={(value) => {
                        if (filters.metric !== 'revenue') return value;
                        const symbol = formatCurrency(0).replace(/[0-9.,]/g, '').trim();
                        return `${symbol} ${value >= 1000 ? (value / 1000).toFixed(0) + 'k' : value}`;
                      }} />
                      <Tooltip 
                        cursor={{ fill: 'rgba(0,0,0,0.04)' }} 
                        contentStyle={{ borderRadius: '8px', border: '1px solid #e5e7eb', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)' }}
                        formatter={(val) => filters.metric === 'revenue' ? formatCurrency(val) : val}
                      />
                      <Legend wrapperStyle={{ paddingTop: '20px', fontSize: '12px' }} />
                      <Bar dataKey="Period A" fill="#94a3b8" radius={[4, 4, 0, 0]} maxBarSize={40} />
                      <Bar dataKey="Period B" fill="#10b981" radius={[4, 4, 0, 0]} maxBarSize={40} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}

              <div className="overflow-auto relative min-h-[300px] data-table-scrollbar">
                <Table wrapperClassName="overflow-visible">
                  <TableHeader className="bg-muted/50 sticky top-0 z-10 backdrop-blur-md border-b border-border shadow-sm">
                    <TableRow className="border-border hover:bg-transparent">
                      <TableHead className="text-[12px] font-bold text-muted-foreground uppercase py-4 pl-6 min-w-[200px]">Entity Target</TableHead>
                      {filters.entity_type === 'product' && visibleCols.barcode && <TableHead className="text-[12px] font-bold text-muted-foreground uppercase py-4">Identifiers</TableHead>}
                      {filters.entity_type === 'product' && visibleCols.brand && <TableHead className="text-[12px] font-bold text-muted-foreground uppercase py-4">Brand</TableHead>}
                      {filters.entity_type === 'product' && visibleCols.category && <TableHead className="text-[12px] font-bold text-muted-foreground uppercase py-4">Category</TableHead>}
                      {filters.entity_type === 'product' && visibleCols.sub_category && <TableHead className="text-[12px] font-bold text-muted-foreground uppercase py-4">Sub Category</TableHead>}
                      <TableHead className="text-[12px] font-bold text-slate-500 uppercase py-4 text-right">Period A Base</TableHead>
                      <TableHead className="text-[12px] font-bold text-emerald-700 dark:text-emerald-400 uppercase py-4 text-right bg-emerald-100/60 dark:bg-emerald-900/20">Period B Target</TableHead>
                      <TableHead className="text-[12px] font-bold text-foreground uppercase py-4 text-right">Delta ($ / Qty)</TableHead>
                      <TableHead className="text-[12px] font-bold text-foreground uppercase py-4 text-right pr-6">Variance %</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {isLoading ? (
                      Array.from({ length: 5 }).map((_, i) => (
                        <TableRow key={i} className="border-border animate-pulse">
                          <TableCell className="pl-6"><Skeleton className="h-4 w-40" /></TableCell>
                          <TableCell className="text-right"><Skeleton className="h-4 w-20 ml-auto" /></TableCell>
                          <TableCell className="text-right"><Skeleton className="h-4 w-20 ml-auto" /></TableCell>
                          <TableCell className="text-right"><Skeleton className="h-4 w-20 ml-auto" /></TableCell>
                          <TableCell className="pr-6 text-right"><Skeleton className="h-6 w-16 ml-auto rounded-full" /></TableCell>
                        </TableRow>
                      ))
                    ) : filteredData.length > 0 ? (
                      filteredData.map((item) => {
                        const valA = filters.metric === 'qty' ? item.qty_a : item.rev_a;
                        const valB = filters.metric === 'qty' ? item.qty_b : item.rev_b;
                        const varAmount = filters.metric === 'qty' ? item.qty_var : item.rev_var;
                        const varPct = filters.metric === 'qty' ? item.qty_var_pct : item.rev_var_pct;

                        return (
                          <TableRow key={item.id} className="border-border hover:bg-muted/30 transition-colors">
                            <TableCell className="pl-6 py-4">
                              <div className="text-[13px] font-bold text-foreground">{item.name}</div>
                              {item.code && !visibleCols.barcode && <div className="text-[11px] text-muted-foreground font-medium mt-0.5">{item.code}</div>}
                            </TableCell>
                            
                            {filters.entity_type === 'product' && visibleCols.barcode && (
                              <TableCell className="py-4">
                                <div className="text-[12px] font-medium text-foreground">{item.code || '-'}</div>
                                <div className="text-[11px] text-muted-foreground mt-0.5">{item.barcode || '-'}</div>
                              </TableCell>
                            )}
                            {filters.entity_type === 'product' && visibleCols.brand && <TableCell className="py-4 text-[12px] text-slate-600">{item.brand_name || '-'}</TableCell>}
                            {filters.entity_type === 'product' && visibleCols.category && <TableCell className="py-4 text-[12px] text-slate-600">{item.category_name || '-'}</TableCell>}
                            {filters.entity_type === 'product' && visibleCols.sub_category && <TableCell className="py-4 text-[12px] text-slate-600">{item.sub_category_name || '-'}</TableCell>}

                            <TableCell className="text-right font-medium text-slate-600">
                              {filters.metric === 'qty' ? `${valA} ${item.unit}` : formatCurrency(valA)}
                            </TableCell>
                            
                            <TableCell className="text-right font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/10">
                              {filters.metric === 'qty' ? `${valB} ${item.unit}` : formatCurrency(valB)}
                            </TableCell>

                            <TableCell className="text-right font-bold text-foreground">
                              {varAmount > 0 ? '+' : ''}{filters.metric === 'qty' ? varAmount : formatCurrency(varAmount)}
                            </TableCell>

                            <TableCell className="text-right pr-6">
                              <div className="flex justify-end">
                                {renderVariance(varAmount, varPct)}
                              </div>
                            </TableCell>
                          </TableRow>
                        );
                      })
                    ) : (
                      <TableRow>
                        <TableCell colSpan={5} className="h-64 text-center">
                           <div className="flex flex-col items-center opacity-50 justify-center">
                             <TrendingUp className="size-12 mb-2 text-muted-foreground" />
                             No comparative data discovered between these two constraints.
                           </div>
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
