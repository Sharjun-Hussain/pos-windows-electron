"use client";
import { PageHeader } from '@/components/general/page-header';

import { useAppSettings } from "@/app/hooks/useAppSettings";
import { useState, useRef, useEffect, useMemo, useCallback } from "react";
import { useReactToPrint } from "react-to-print";
import { subDays, startOfMonth, subMonths, endOfMonth, startOfYear, subYears, endOfYear } from "date-fns";
import { format } from "@/lib/date-utils";
import {
  RefreshCw,
  Filter,
  Calendar as CalendarIcon,
  Package,
  CalendarDays,
  Settings2,
  TrendingUp,
  LayoutGrid,
  Search,
  Columns3,
  ArrowLeftRight,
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
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { DataActions } from "@/components/general/DataActions";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

import { useRouter, useSearchParams } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { toast } from "sonner";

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

export default function MovementMatrixReport() {
  const { data: session } = useSession();
  const { formatCurrency } = useAppSettings();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [isSetupComplete, setIsSetupComplete] = useState(searchParams.get("view") === "generated");

  // default date range to last 6 months or URL params
  const [date, setDate] = useState({
    from: searchParams.get("from") ? new Date(searchParams.get("from")) : startOfMonth(subMonths(new Date(), 5)),
    to: searchParams.get("to") ? new Date(searchParams.get("to")) : new Date(),
  });
  
  const [filters, setFilters] = useState({
    product_id: searchParams.get("product_id") || "all",
    brand_id: searchParams.get("brand_id") || "all",
    category_id: searchParams.get("category_id") || "all",
    period_type: searchParams.get("period_type") || "monthly",
  });

  const handleGenerate = () => {
    const params = new URLSearchParams();
    params.set("view", "generated");
    if (date?.from) params.set("from", date.from.toISOString());
    if (date?.to) params.set("to", date.to.toISOString());
    params.set("product_id", filters.product_id);
    params.set("brand_id", filters.brand_id);
    params.set("category_id", filters.category_id);
    params.set("period_type", filters.period_type);
    
    router.push(`?${params.toString()}`);
    setIsSetupComplete(true);
  };

  const handleReconfigure = () => {
    router.push('?');
    setIsSetupComplete(false);
  };

  const [data, setData] = useState([]);
  const [periods, setPeriods] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");

  const filteredData = useMemo(() => {
    if (!searchTerm) return data;
    const lower = searchTerm.toLowerCase();
    return data.filter(item => 
      (item.name?.toLowerCase().includes(lower)) || 
      (item.code?.toLowerCase().includes(lower)) || 
      (item.barcode?.toLowerCase().includes(lower)) ||
      (item.brand?.name?.toLowerCase().includes(lower)) ||
      (item.main_category?.name?.toLowerCase().includes(lower))
    );
  }, [data, searchTerm]);

  // Metadata
  const [products, setProducts] = useState([]);
  const [brands, setBrands] = useState([]);
  const [categories, setCategories] = useState([]);

  const [visibleCols, setVisibleCols] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('MatrixReportVisibleCols');
        if (saved) return JSON.parse(saved);
      } catch (e) {}
    }
    return {
      category: false,
      sub_category: false,
      brand: true,
      barcode: true
    };
  });

  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('MatrixReportVisibleCols', JSON.stringify(visibleCols));
    }
  }, [visibleCols]);

  const fetchMetadata = useCallback(async () => {
    if (!session?.accessToken) return;
    try {
      const [prodRes, brandRes, catRes] = await Promise.all([
        fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/products?size=100`, {
          headers: { Authorization: `Bearer ${session.accessToken}` }
        }),
        fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/brands`, {
          headers: { Authorization: `Bearer ${session.accessToken}` }
        }),
        fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/main-categories`, {
          headers: { Authorization: `Bearer ${session.accessToken}` }
        })
      ]);

      const prodData = await prodRes.json();
      const brandData = await brandRes.json();
      const catData = await catRes.json();

      if (prodData.status === 'success') setProducts(Array.isArray(prodData.data?.data) ? prodData.data.data : (prodData.data?.products || []));
      if (brandData.status === 'success') setBrands(Array.isArray(brandData.data?.data) ? brandData.data.data : (brandData.data || []));
      if (catData.status === 'success') setCategories(Array.isArray(catData.data?.data) ? catData.data.data : (catData.data || []));
    } catch (err) {
      console.error("Failed to fetch metadata", err);
    }
  }, [session?.accessToken]);

  const fetchData = useCallback(async () => {
    if (!session?.accessToken) return;
    setIsLoading(true);
    try {
      const queryParams = new URLSearchParams({
        start_date: date?.from ? format(date.from, 'yyyy-MM-dd') : '',
        end_date: date?.to ? format(date.to, 'yyyy-MM-dd') : '',
        product_id: filters.product_id,
        brand_id: filters.brand_id,
        main_category_id: filters.category_id,
        period_type: filters.period_type,
      });

      const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/reports/advanced/velocity?${queryParams}`, {
        headers: { Authorization: `Bearer ${session.accessToken}` }
      });
      const result = await res.json();

      if (res.status === 401) {
        signOut({ callbackUrl: "/login" });
        return;
      }

      if (result.status === 'success') {
        setData(result.data?.data || []);
        setPeriods(result.data?.periods || []);
      } else {
        toast.error(result.message || "Failed to fetch matrix data");
      }
    } catch (error) {
      console.error("Error fetching matrix report:", error);
      toast.error("Failed to load report");
    } finally {
      setIsLoading(false);
    }
  }, [session?.accessToken, date, filters]);

  useEffect(() => {
    fetchMetadata();
  }, [fetchMetadata]);

  useEffect(() => {
    if (isSetupComplete) {
      fetchData();
    }
  }, [isSetupComplete, fetchData]);

  const exportData = useMemo(() => {
    return filteredData.map(item => {
      const row = {
        "Item Code": item.code,
        "Barcode": item.barcode || "-",
        "Item Name": item.name,
        "Category": item.main_category?.name || "-",
        "Sub Category": item.sub_category?.name || "-",
        "Brand": item.brand?.name || "-",
      };
      
      periods.forEach(p => {
        row[p] = item.history[p] ? `${item.history[p]} ${item.unit?.short_name || ''}`.trim() : 0;
      });

      row["Total Movement"] = `${item.total_qty} ${item.unit?.short_name || ''}`.trim();
      row["Current Stock"] = `${item.current_stock ?? 0} ${item.unit?.short_name || ''}`.trim();
      return row;
    });
  }, [filteredData, periods]);

  const printRef = useRef();
  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: "Stock_Velocity_Matrix",
  });

  return (
    <div className="min-h-screen bg-background p-4 md:p-6 font-sans">
      <div className="flex flex-col gap-6 max-w-[1500px] mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <PageHeader title="Movement Velocity Matrix" icon={ArrowLeftRight} />

          <div className="flex items-center gap-2">
            {isSetupComplete && (
              <Button variant="outline" size="sm" className="h-9 border-dashed border-emerald-500/50 text-emerald-600 bg-emerald-50/50 hover:bg-emerald-100 mr-2 gap-2" onClick={handleReconfigure}>
                <Settings2 className="w-4 h-4" /> Reconfigure
              </Button>
            )}
            <DataActions 
              data={exportData} 
              fileName="Velocity_Matrix_Report"
              onPrint={handlePrint}
              showPrint={true}
            />
            <Button 
              variant="outline" 
              size="icon" 
              className="border-border hover:border-emerald-200 hover:bg-emerald-50 h-9 w-9 rounded-lg" 
              onClick={fetchData} 
              disabled={isLoading || !isSetupComplete}
            >
              <RefreshCw className={cn("h-4 w-4", isLoading && "animate-spin")} />
            </Button>
          </div>
        </div>

        {/* Main Table Card Wrap */}
        <Card className="border border-border shadow-sm rounded-lg overflow-hidden flex flex-col bg-card">
          {/* Setup Wizard / Filters */}
          <div className={cn("p-4 transition-all duration-300", !isSetupComplete ? "p-8 bg-card" : "bg-muted/10 border-b border-border")}>
            
            {!isSetupComplete && (
              <div className="mb-8 text-center max-w-2xl mx-auto">
                <div className="inline-flex p-3 rounded-2xl bg-emerald-100 dark:bg-emerald-500/20 mb-4">
                   <LayoutGrid className="w-8 h-8 text-emerald-600" />
                </div>
                <h2 className="text-2xl font-bold text-foreground mb-2">Build Your Matrix</h2>
                <p className="text-sm text-muted-foreground">Select a time scale (Daily/Monthly) and filter constraints to generate a dynamic column grid mapping outbound movement.</p>
              </div>
            )}

            {isSetupComplete ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="secondary" className="px-3 py-1.5 text-xs font-medium bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300">
                    <CalendarDays className="w-3.5 h-3.5 mr-1.5" />
                    {date?.from ? (date.to ? `${format(date.from, "LLL dd, yyyy")} - ${format(date.to, "LLL dd, yyyy")}` : format(date.from, "LLL dd, yyyy")) : "All Time"}
                  </Badge>
                  <Badge variant="outline" className="px-3 py-1.5 text-xs font-medium border-border capitalize">
                    {filters.period_type} Columns
                  </Badge>
                </div>
                
                <div className="flex items-center gap-3 w-full sm:w-auto">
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

                  <div className="relative w-full sm:w-64">
                    <Search className="absolute left-2.5 top-[9px] h-4 w-4 text-muted-foreground" />
                    <Input 
                      placeholder="Search items, brand..." 
                      className="pl-9 h-9 border-border bg-background"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                    />
                  </div>
                  <div className="text-sm font-medium text-muted-foreground whitespace-nowrap hidden md:block">
                    {filteredData.length} active products
                  </div>
                </div>
              </div>
            ) : (
              <div className="max-w-4xl mx-auto space-y-8">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  
                  {/* Period Aggregation */}
                  <div className="space-y-4 md:col-span-2">
                    <Label className="text-sm font-medium text-foreground">Column Grouping (Time Scale)</Label>
                    <RadioGroup 
                      value={filters.period_type} 
                      onValueChange={(val) => setFilters(f => ({ ...f, period_type: val }))} 
                      className="flex flex-col sm:flex-row gap-3"
                    >
                      <div onClick={() => setFilters(f => ({ ...f, period_type: 'monthly' }))} className="flex items-center space-x-3 bg-card p-3.5 rounded-xl border border-border hover:border-emerald-500/30 hover:bg-emerald-50/10 cursor-pointer flex-1 transition-all shadow-sm">
                        <RadioGroupItem value="monthly" id="scale-monthly" />
                        <Label htmlFor="scale-monthly" className="text-sm font-normal cursor-pointer w-full whitespace-nowrap">Monthly (YYYY-MM)</Label>
                      </div>
                      <div onClick={() => setFilters(f => ({ ...f, period_type: 'weekly' }))} className="flex items-center space-x-3 bg-card p-3.5 rounded-xl border border-border hover:border-emerald-500/30 hover:bg-emerald-50/10 cursor-pointer flex-1 transition-all shadow-sm">
                        <RadioGroupItem value="weekly" id="scale-weekly" />
                        <Label htmlFor="scale-weekly" className="text-sm font-normal cursor-pointer w-full whitespace-nowrap">Weekly (YYYY-WW)</Label>
                      </div>
                      <div onClick={() => setFilters(f => ({ ...f, period_type: 'daily' }))} className="flex items-center space-x-3 bg-card p-3.5 rounded-xl border border-border hover:border-emerald-500/30 hover:bg-emerald-50/10 cursor-pointer flex-1 transition-all shadow-sm">
                        <RadioGroupItem value="daily" id="scale-daily" />
                        <Label htmlFor="scale-daily" className="text-sm font-normal cursor-pointer w-full whitespace-nowrap">Daily (YYYY-MM-DD)</Label>
                      </div>
                    </RadioGroup>
                  </div>

                  {/* Date Range */}
                  <div className="space-y-2">
                    <Label className="text-sm font-medium text-foreground">Target Date Range</Label>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button variant="outline" className="w-full justify-start text-left h-11 border-border text-sm font-medium hover:bg-emerald-50">
                          <CalendarIcon className="mr-2 h-4 w-4 text-emerald-500" />
                          {date?.from ? (date.to ? <>{format(date.from, "LLL dd, yyyy")} - {format(date.to, "LLL dd, yyyy")}</> : format(date.from, "LLL dd, yyyy")) : <span>Select range</span>}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0 border-border flex" align="start">
                        <div className="flex flex-col border-r border-border p-3 gap-1 min-w-[140px] bg-muted/10">
                          {DATE_PRESETS.map((preset) => (
                            <Button key={preset.label} variant="ghost" size="sm" className="justify-start font-medium text-sm text-foreground/80 hover:text-emerald-600 hover:bg-emerald-50" onClick={() => setDate(preset.getValue())}>
                              {preset.label}
                            </Button>
                          ))}
                        </div>
                        <Calendar mode="range" selected={date} onSelect={setDate} numberOfMonths={2} />
                      </PopoverContent>
                    </Popover>
                  </div>

                  {/* Product */}
                  <div className="space-y-2">
                    <Label className="text-sm font-medium text-foreground">Product Filter</Label>
                    <Select value={filters.product_id} onValueChange={(val) => setFilters(f => ({ ...f, product_id: val }))}>
                      <SelectTrigger className="h-11 border-border">
                        <SelectValue placeholder="All Products" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Products</SelectItem>
                        {Array.isArray(products) && products.map(p => (
                          <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Category */}
                  <div className="space-y-2">
                    <Label className="text-sm font-medium text-foreground">Category Filter</Label>
                    <Select value={filters.category_id} onValueChange={(val) => setFilters(f => ({ ...f, category_id: val }))}>
                      <SelectTrigger className="h-11 border-border">
                        <SelectValue placeholder="All Categories" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Categories</SelectItem>
                        {Array.isArray(categories) && categories.map(c => (
                          <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Brand */}
                  <div className="space-y-2">
                    <Label className="text-sm font-medium text-foreground">Brand Filter</Label>
                    <Select value={filters.brand_id} onValueChange={(val) => setFilters(f => ({ ...f, brand_id: val }))}>
                      <SelectTrigger className="h-11 border-border">
                        <SelectValue placeholder="All Brands" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Brands</SelectItem>
                        {Array.isArray(brands) && brands.map(b => (
                          <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="flex justify-end pt-6 border-t border-border">
                  <Button 
                    className="w-full sm:w-auto min-w-[200px] h-12 bg-emerald-600 hover:bg-emerald-700 text-white font-medium shadow-sm transition-transform active:scale-95" 
                    onClick={handleGenerate}
                  >
                    <LayoutGrid className="w-4 h-4 mr-2" />
                    Generate Matrix Map
                  </Button>
                </div>
              </div>
            )}
          </div>

          {/* Table Area */}
          {isSetupComplete && (
            <div className="overflow-auto relative min-h-[400px] data-table-scrollbar" ref={printRef}>
              <Table wrapperClassName="overflow-visible">
                <TableHeader className="bg-muted/50 sticky top-0 z-10 backdrop-blur-md border-b border-border shadow-sm">
                  <TableRow className="border-border hover:bg-transparent">
                    <TableHead className="text-[12px] font-bold text-muted-foreground uppercase py-4 pl-6 min-w-[200px]">Product Info</TableHead>
                    {visibleCols.barcode && <TableHead className="text-[12px] font-bold text-muted-foreground uppercase py-4">Identifiers</TableHead>}
                    {visibleCols.brand && <TableHead className="text-[12px] font-bold text-muted-foreground uppercase py-4">Brand</TableHead>}
                    {visibleCols.category && <TableHead className="text-[12px] font-bold text-muted-foreground uppercase py-4">Category</TableHead>}
                    {visibleCols.sub_category && <TableHead className="text-[12px] font-bold text-muted-foreground uppercase py-4">Sub Category</TableHead>}
                    
                    {periods.map(period => (
                      <TableHead key={period} className="text-[12px] font-bold text-muted-foreground uppercase py-4 text-center min-w-[100px] whitespace-nowrap bg-emerald-50/30 dark:bg-emerald-900/10 border-l border-border/50">
                        {period}
                      </TableHead>
                    ))}
                    <TableHead className="text-[12px] font-bold text-emerald-700 dark:text-emerald-400 uppercase py-4 text-center border-l bg-emerald-100/50 dark:bg-emerald-900/30">Total Moved</TableHead>
                    <TableHead className="text-[12px] font-bold text-blue-700 dark:text-blue-400 uppercase py-4 text-center border-l bg-blue-50 dark:bg-blue-900/20 pr-6">Current Stock</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isLoading ? (
                    Array.from({ length: 8 }).map((_, i) => (
                      <TableRow key={i} className="border-border animate-pulse">
                        <TableCell className="pl-6"><Skeleton className="h-4 w-40" /></TableCell>
                        {visibleCols.barcode && <TableCell><Skeleton className="h-4 w-20" /></TableCell>}
                        {visibleCols.brand && <TableCell><Skeleton className="h-4 w-20" /></TableCell>}
                        {visibleCols.category && <TableCell><Skeleton className="h-4 w-20" /></TableCell>}
                        {visibleCols.sub_category && <TableCell><Skeleton className="h-4 w-20" /></TableCell>}
                        {periods.map(p => <TableCell key={p} className="border-l border-border/50"><Skeleton className="h-4 w-12 mx-auto" /></TableCell>)}
                        <TableCell className="border-l border-border/50"><Skeleton className="h-4 w-12 mx-auto" /></TableCell>
                         <TableCell className="border-l border-border/50"><Skeleton className="h-4 w-12 mx-auto" /></TableCell>
                      </TableRow>
                    ))
                  ) : filteredData.length > 0 ? (
                    filteredData.map((item) => (
                      <TableRow key={item.id} className="border-border hover:bg-muted/30 transition-colors group">
                        <TableCell className="pl-6 py-4">
                          <div className="text-[13px] font-bold text-foreground group-hover:text-emerald-600 transition-colors">{item.name}</div>
                          {item.code && !visibleCols.barcode && <div className="text-[11px] text-muted-foreground font-medium mt-0.5">{item.code}</div>}
                        </TableCell>
                        
                        {visibleCols.barcode && (
                          <TableCell className="py-4">
                            <div className="text-[12px] font-medium text-foreground">{item.code || '-'}</div>
                            <div className="text-[11px] text-muted-foreground mt-0.5">{item.barcode || '-'}</div>
                          </TableCell>
                        )}
                        {visibleCols.brand && <TableCell className="py-4 text-[12px] text-slate-600">{item.brand?.name || '-'}</TableCell>}
                        {visibleCols.category && <TableCell className="py-4 text-[12px] text-slate-600">{item.main_category?.name || '-'}</TableCell>}
                        {visibleCols.sub_category && <TableCell className="py-4 text-[12px] text-slate-600">{item.sub_category?.name || '-'}</TableCell>}

                        {periods.map(period => (
                          <TableCell key={period} className="text-center font-medium font-mono text-[13px] text-foreground border-l border-border/50">
                            {item.history[period] ? (
                              <span className="text-foreground">
                                {item.history[period]} <span className="text-[10px] text-muted-foreground ml-0.5 font-sans">{item.unit?.short_name || ''}</span>
                              </span>
                            ) : (
                              <span className="text-muted-foreground/30">-</span>
                            )}
                          </TableCell>
                        ))}
                        
                        <TableCell className="text-center font-bold font-mono text-[14px] text-emerald-700 dark:text-emerald-400 border-l bg-emerald-50/20 dark:bg-emerald-900/10">
                          {item.total_qty} <span className="text-[11px] opacity-70 ml-0.5 font-sans">{item.unit?.short_name || ''}</span>
                        </TableCell>

                        <TableCell className="text-center font-bold font-mono text-[14px] text-blue-700 dark:text-blue-400 border-l bg-blue-50/20 dark:bg-blue-900/10 pr-6">
                          {item.current_stock ?? 0} <span className="text-[11px] opacity-70 ml-0.5 font-sans">{item.unit?.short_name || ''}</span>
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={periods.length + 4} className="h-64 text-center">
                        <div className="flex flex-col items-center justify-center opacity-50">
                          <TrendingUp className="size-12 mb-2 text-muted-foreground" />
                          <p className="text-sm font-semibold">No stock movement recorded for the selected scale and period</p>
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
