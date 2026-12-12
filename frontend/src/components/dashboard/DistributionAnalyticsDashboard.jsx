"use client";

import {
  AlertTriangle,
  Banknote,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Compass,
  MapPin,
  PackageCheck,
  Receipt,
  RefreshCcw,
  Search,
  ShoppingBag,
  Store,
  TrendingUp,
  Truck,
  Users,
} from "lucide-react";
import { useSession } from "next-auth/react";
import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import useSWR from "swr";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { AnimatedCounter } from "@/components/ui/animated-counter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default function DistributionAnalyticsDashboard() {
  const { data: session } = useSession();
  const { formatCurrency, localization, finance } = useAppSettings();

  const currencies = [
    { code: "LKR", symbol: "Rs" },
    { code: "USD", symbol: "$" },
    { code: "EUR", symbol: "€" },
    { code: "GBP", symbol: "£" },
    { code: "INR", symbol: "₹" },
    { code: "QAR", symbol: "QR" },
    { code: "SAR", symbol: "SR" },
  ];
  const foundCurrency = currencies.find(
    (c) => c.code === localization?.currency,
  ) || { symbol: "Rs" };
  const currencySymbol = foundCurrency.symbol;
  const isCurrencyBefore = (finance?.currencyPos || "before") === "before";
  const currencyPrecision = Number.isNaN(
    Number.parseInt(finance?.precision, 10),
  )
    ? 2
    : Number.parseInt(finance.precision, 10);

  const [dateRange, setDateRange] = useState("all");
  const [selectedSeller, setSelectedSeller] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTableTab, setActiveTableTab] = useState("shops"); // "shops" | "sellers" | "districts" | "provinces"
  const [shopFilter, setShopFilter] = useState("all"); // "all" | "buying" | "idle"

  const token = session?.accessToken;

  // Build query parameters
  const queryParams = useMemo(() => {
    const params = new URLSearchParams();
    if (selectedSeller !== "all")
      params.append("distributor_id", selectedSeller);

    const now = new Date();
    if (dateRange === "today") {
      const todayStr = now.toISOString().split("T")[0];
      params.append("from_date", todayStr);
      params.append("to_date", todayStr);
    } else if (dateRange === "week") {
      const pastWeek = new Date();
      pastWeek.setDate(now.getDate() - 7);
      params.append("from_date", pastWeek.toISOString().split("T")[0]);
      params.append("to_date", now.toISOString().split("T")[0]);
    } else if (dateRange === "month") {
      const pastMonth = new Date();
      pastMonth.setDate(now.getDate() - 30);
      params.append("from_date", pastMonth.toISOString().split("T")[0]);
      params.append("to_date", now.toISOString().split("T")[0]);
    }
    return params.toString();
  }, [dateRange, selectedSeller]);

  const fetcher = async ([url, token]) => {
    const res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    });
    const result = await res.json();
    if (!res.ok)
      throw new Error(result?.message || "Failed to fetch analytics");
    return result.data;
  };

  const { data, error, isLoading, mutate } = useSWR(
    token
      ? [
          `${process.env.NEXT_PUBLIC_API_BASE_URL}/distributors/analytics/overview?${queryParams}`,
          token,
        ]
      : null,
    fetcher,
    { revalidateOnFocus: false, refreshInterval: 45000 },
  );

  const summary = data?.summary || {
    activeDistributors: 0,
    totalShops: 0,
    totalOrders: 0,
    totalRevenue: 0,
    deliveredOrders: 0,
    totalInvoices: 0,
    uniqueShopsReached: 0,
    statusFunnel: {
      collected: 0,
      processing: 0,
      loaded: 0,
      delivered: 0,
      cancelled: 0,
    },
    settlement: {
      totalCash: 0,
      totalBank: 0,
      totalCheque: 0,
      totalBalanceDue: 0,
    },
  };

  const settlement = summary.settlement || {
    totalCash: 0,
    totalBank: 0,
    totalCheque: 0,
    totalBalanceDue: 0,
  };

  const cheques = data?.cheques || [];
  const sellers = data?.sellers || [];
  const topProducts = data?.topProducts || [];
  const timeline = data?.timeline || [];
  const shops = data?.shops || [];
  const districts = data?.districts || [];
  const provinces = data?.provinces || [];

  const filteredSellers = useMemo(() => {
    if (!searchQuery.trim()) return sellers;
    const q = searchQuery.toLowerCase();
    return sellers.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        (s.territory && s.territory.toLowerCase().includes(q)) ||
        (s.phone && s.phone.includes(q)),
    );
  }, [sellers, searchQuery]);

  const filteredShops = useMemo(() => {
    let result = shops;
    if (shopFilter === "buying") {
      result = result.filter((s) => s.isBuying);
    } else if (shopFilter === "idle") {
      result = result.filter((s) => !s.isBuying);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.district.toLowerCase().includes(q) ||
          s.province.toLowerCase().includes(q) ||
          s.distributorName.toLowerCase().includes(q) ||
          (s.phone && s.phone.includes(q)),
      );
    }
    return result;
  }, [shops, searchQuery, shopFilter]);

  const filteredDistricts = useMemo(() => {
    if (!searchQuery.trim()) return districts;
    const q = searchQuery.toLowerCase();
    return districts.filter(
      (d) =>
        d.district.toLowerCase().includes(q) ||
        d.province.toLowerCase().includes(q),
    );
  }, [districts, searchQuery]);

  const filteredProvinces = useMemo(() => {
    if (!searchQuery.trim()) return provinces;
    const q = searchQuery.toLowerCase();
    return provinces.filter((p) => p.province.toLowerCase().includes(q));
  }, [provinces, searchQuery]);

  // Delivery Success Rate
  const deliveryRate =
    summary.totalOrders > 0
      ? Math.round((summary.deliveredOrders / summary.totalOrders) * 100)
      : 0;

  return (
    <div className="space-y-4 text-foreground">
      {/* Graceful error alert if fetch fails */}
      {error && (
        <div className="flex items-center justify-between p-3 rounded-lg border border-amber-500/30 bg-amber-50/50 dark:bg-amber-950/20 text-xs text-amber-800 dark:text-amber-300">
          <div className="flex items-center gap-2">
            <span>
              Unable to load live distribution metrics (
              {error.message || "Network error"}).
            </span>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => mutate()}
            className="h-7 text-xs border-amber-500/40"
          >
            Retry
          </Button>
        </div>
      )}

      {/* 1. Header Toolbar (Shopify Polaris style) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-1 border-b border-border/60">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-base font-semibold text-foreground tracking-tight">
              Distribution & Field Network
            </h1>
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-medium bg-muted text-muted-foreground border border-border/80">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Live
            </span>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            Secondary sales, field van deliveries, and retail shop coverage.
          </p>
        </div>

        {/* Filter controls */}
        <div className="flex items-center gap-2">
          {/* Date Filter */}
          <Select value={dateRange} onValueChange={setDateRange}>
            <SelectTrigger className="w-[125px] h-8 text-xs font-normal bg-background border-border/80">
              <Calendar className="w-3.5 h-3.5 mr-1.5 text-muted-foreground" />
              <SelectValue placeholder="Date Range" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all" className="text-xs">
                All Time
              </SelectItem>
              <SelectItem value="today" className="text-xs">
                Today
              </SelectItem>
              <SelectItem value="week" className="text-xs">
                Last 7 days
              </SelectItem>
              <SelectItem value="month" className="text-xs">
                Last 30 days
              </SelectItem>
            </SelectContent>
          </Select>

          {/* Seller Filter */}
          <Select value={selectedSeller} onValueChange={setSelectedSeller}>
            <SelectTrigger className="w-[155px] h-8 text-xs font-normal bg-background border-border/80">
              <Users className="w-3.5 h-3.5 mr-1.5 text-muted-foreground" />
              <SelectValue placeholder="All Sellers" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all" className="text-xs">
                All Field Sellers
              </SelectItem>
              {sellers.map((s) => (
                <SelectItem key={s.id} value={s.id} className="text-xs">
                  {s.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Refresh Button */}
          <Button
            variant="outline"
            size="icon"
            onClick={() => mutate()}
            className="h-8 w-8 text-muted-foreground hover:text-foreground border-border/80"
            title="Refresh analytics"
          >
            <RefreshCcw
              className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`}
            />
          </Button>
        </div>
      </div>

      {/* 2. Compact Shopify KPI Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Total Route Revenue */}
        <div className="p-3.5 rounded-lg border border-border/80 bg-card shadow-2xs">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Route revenue</span>
            <TrendingUp className="h-3.5 w-3.5 text-muted-foreground" />
          </div>
          <div className="text-xl font-semibold text-foreground tracking-tight mt-1.5 flex items-baseline">
            <AnimatedCounter
              value={summary.totalRevenue || 0}
              decimals={currencyPrecision}
              prefix={isCurrencyBefore ? currencySymbol : ""}
              suffix={!isCurrencyBefore ? currencySymbol : ""}
              className="text-xl font-semibold text-foreground tracking-tight"
            />
          </div>
          <div className="text-[11px] text-muted-foreground mt-1 flex items-center gap-1">
            <AnimatedCounter
              value={summary.totalInvoices || 0}
              decimals={0}
              className="font-medium text-foreground text-[11px]"
            />
            <span>invoices issued</span>
          </div>
        </div>

        {/* Active Sellers / Fleet */}
        <div className="p-3.5 rounded-lg border border-border/80 bg-card shadow-2xs">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Field sellers / Vans</span>
            <Truck className="h-3.5 w-3.5 text-muted-foreground" />
          </div>
          <div className="text-xl font-semibold text-foreground tracking-tight mt-1.5 flex items-baseline">
            <AnimatedCounter
              value={summary.activeDistributors || 0}
              decimals={0}
              suffix=" Active"
              className="text-xl font-semibold text-foreground tracking-tight"
            />
          </div>
          <div className="text-[11px] text-muted-foreground mt-1">
            Across regional routes
          </div>
        </div>

        {/* Deliveries Fulfilled */}
        <div className="p-3.5 rounded-lg border border-border/80 bg-card shadow-2xs">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Fulfilled orders</span>
            <PackageCheck className="h-3.5 w-3.5 text-muted-foreground" />
          </div>
          <div className="text-xl font-semibold text-foreground tracking-tight mt-1.5 flex items-center gap-1.5">
            <AnimatedCounter
              value={summary.deliveredOrders || 0}
              decimals={0}
              className="text-xl font-semibold text-foreground tracking-tight"
            />
            <span className="text-muted-foreground font-normal">/</span>
            <AnimatedCounter
              value={summary.totalOrders || 0}
              decimals={0}
              className="text-xl font-semibold text-foreground tracking-tight text-muted-foreground"
            />
          </div>
          <div className="text-[11px] text-muted-foreground mt-1 flex items-center gap-1">
            <AnimatedCounter
              value={deliveryRate || 0}
              decimals={0}
              suffix="%"
              className="font-medium text-emerald-600 dark:text-emerald-400 text-[11px]"
            />
            <span>completion rate</span>
          </div>
        </div>

        {/* Retail Outlets Reach */}
        <div className="p-3.5 rounded-lg border border-border/80 bg-card shadow-2xs">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Retail reach</span>
            <Store className="h-3.5 w-3.5 text-muted-foreground" />
          </div>
          <div className="text-xl font-semibold text-foreground tracking-tight mt-1.5 flex items-center gap-1.5">
            <AnimatedCounter
              value={summary.uniqueShopsReached || 0}
              decimals={0}
              className="text-xl font-semibold text-foreground tracking-tight"
            />
            <span className="text-muted-foreground font-normal">/</span>
            <AnimatedCounter
              value={summary.totalShops || 0}
              decimals={0}
              className="text-xl font-semibold text-foreground tracking-tight text-muted-foreground"
            />
          </div>
          <div className="text-[11px] text-muted-foreground mt-1">
            Active retail shops serviced
          </div>
        </div>
      </div>

      {/* 2.2 End-of-Day Route Settlement (Driver Cash-in Banner) */}
      <div className="p-4 rounded-lg border border-border/80 bg-gradient-to-r from-card to-muted/30 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 mb-3 border-b border-border/60">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <Banknote className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs font-semibold text-foreground">
                Route Settlement & Driver Cash-In
              </h3>
              <p className="text-[11px] text-muted-foreground">
                End-of-day money collected and handed in across all field
                routes.
              </p>
            </div>
          </div>
          <div className="text-right flex items-center gap-1 justify-end">
            <span className="text-[11px] text-muted-foreground">
              Total Handed In:{" "}
            </span>
            <AnimatedCounter
              value={
                settlement.totalCash +
                settlement.totalBank +
                settlement.totalCheque
              }
              decimals={currencyPrecision}
              prefix={isCurrencyBefore ? currencySymbol : ""}
              suffix={!isCurrencyBefore ? currencySymbol : ""}
              className="text-xs font-bold text-foreground"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {/* 1. Cash in Hand */}
          <div className="p-2.5 rounded-md border border-emerald-500/20 bg-emerald-50/40 dark:bg-emerald-950/20">
            <div className="flex items-center justify-between text-[11px] text-emerald-700 dark:text-emerald-400 mb-1">
              <span className="font-medium">Physical Cash</span>
              <Banknote className="w-3.5 h-3.5" />
            </div>
            <div className="text-base font-bold text-emerald-700 dark:text-emerald-300">
              <AnimatedCounter
                value={settlement.totalCash || 0}
                decimals={currencyPrecision}
                prefix={isCurrencyBefore ? currencySymbol : ""}
                suffix={!isCurrencyBefore ? currencySymbol : ""}
                className="text-base font-bold text-emerald-700 dark:text-emerald-300"
              />
            </div>
            <p className="text-[10px] text-emerald-600/80 dark:text-emerald-400/80 mt-0.5">
              Cashier counter collection
            </p>
          </div>

          {/* 2. Direct Bank Transfers */}
          <div className="p-2.5 rounded-md border border-sky-500/20 bg-sky-50/40 dark:bg-sky-950/20">
            <div className="flex items-center justify-between text-[11px] text-sky-700 dark:text-sky-400 mb-1">
              <span className="font-medium">Bank Transfers</span>
              <Building2 className="w-3.5 h-3.5" />
            </div>
            <div className="text-base font-bold text-sky-700 dark:text-sky-300">
              <AnimatedCounter
                value={settlement.totalBank || 0}
                decimals={currencyPrecision}
                prefix={isCurrencyBefore ? currencySymbol : ""}
                suffix={!isCurrencyBefore ? currencySymbol : ""}
                className="text-base font-bold text-sky-700 dark:text-sky-300"
              />
            </div>
            <p className="text-[10px] text-sky-600/80 dark:text-sky-400/80 mt-0.5">
              Direct bank deposit slips
            </p>
          </div>

          {/* 3. Cheques Received */}
          <div className="p-2.5 rounded-md border border-purple-500/20 bg-purple-50/40 dark:bg-purple-950/20">
            <div className="flex items-center justify-between text-[11px] text-purple-700 dark:text-purple-400 mb-1">
              <span className="font-medium">Cheques (PDC)</span>
              <Receipt className="w-3.5 h-3.5" />
            </div>
            <div className="text-base font-bold text-purple-700 dark:text-purple-300">
              <AnimatedCounter
                value={settlement.totalCheque || 0}
                decimals={currencyPrecision}
                prefix={isCurrencyBefore ? currencySymbol : ""}
                suffix={!isCurrencyBefore ? currencySymbol : ""}
                className="text-base font-bold text-purple-700 dark:text-purple-300"
              />
            </div>
            <p className="text-[10px] text-purple-600/80 dark:text-purple-400/80 mt-0.5">
              <span className="font-semibold">{cheques.length}</span> Cheque(s)
              received
            </p>
          </div>

          {/* 4. Customer Outstanding (Credit Due) */}
          <div className="p-2.5 rounded-md border border-amber-500/20 bg-amber-50/40 dark:bg-amber-950/20">
            <div className="flex items-center justify-between text-[11px] text-amber-700 dark:text-amber-400 mb-1">
              <span className="font-medium">Credit Left (Due)</span>
              <AlertTriangle className="w-3.5 h-3.5" />
            </div>
            <div className="text-base font-bold text-amber-700 dark:text-amber-300">
              <AnimatedCounter
                value={settlement.totalBalanceDue || 0}
                decimals={currencyPrecision}
                prefix={isCurrencyBefore ? currencySymbol : ""}
                suffix={!isCurrencyBefore ? currencySymbol : ""}
                className="text-base font-bold text-amber-700 dark:text-amber-300"
              />
            </div>
            <p className="text-[10px] text-amber-600/80 dark:text-amber-400/80 mt-0.5">
              Added to shop balances
            </p>
          </div>
        </div>
      </div>

      {/* 2.5 Shopify-Style Route Analytics Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        {/* Route Revenue Trend (Area Chart) */}
        <div className="lg:col-span-2 p-4 rounded-lg border border-border/80 bg-card shadow-2xs">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-xs font-semibold text-foreground">
                Route Invoiced Sales Trend
              </h2>
              <p className="text-[11px] text-muted-foreground">
                Daily order revenue across distributor routes.
              </p>
            </div>
            <AnimatedCounter
              value={summary.totalRevenue || 0}
              decimals={currencyPrecision}
              prefix={isCurrencyBefore ? currencySymbol : ""}
              suffix={!isCurrencyBefore ? currencySymbol : ""}
              className="text-xs font-medium text-emerald-600 dark:text-emerald-400"
            />
          </div>

          <div className="h-56 w-full">
            {timeline.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-muted-foreground">
                No route order activity recorded for selected period.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={timeline}
                  margin={{ top: 8, right: 12, left: -20, bottom: 0 }}
                >
                  <defs>
                    <linearGradient
                      id="routeRevenueGrad"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="5%"
                        stopColor="#10b981"
                        stopOpacity={0.25}
                      />
                      <stop
                        offset="95%"
                        stopColor="#10b981"
                        stopOpacity={0.0}
                      />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="currentColor"
                    className="opacity-10"
                  />
                  <XAxis
                    dataKey="date"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: "currentColor" }}
                    className="text-muted-foreground"
                    tickFormatter={(val) => {
                      if (!val) return "";
                      const parts = String(val).split("-");
                      return parts.length >= 3
                        ? `${parts[1]}/${parts[2]}`
                        : val;
                    }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: "currentColor" }}
                    className="text-muted-foreground"
                    tickFormatter={(v) =>
                      v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v
                    }
                  />
                  <Tooltip
                    content={({ active, payload, label }) => {
                      if (active && payload && payload.length) {
                        return (
                          <div className="p-2 rounded-md bg-background border border-border shadow-md text-xs">
                            <p className="text-[10px] text-muted-foreground font-medium mb-1">
                              {label}
                            </p>
                            <p className="font-semibold text-emerald-600 dark:text-emerald-400">
                              Revenue: {formatCurrency(payload[0].value)}
                            </p>
                            {payload[0].payload.orders !== undefined && (
                              <p className="text-[10px] text-muted-foreground">
                                {payload[0].payload.orders} orders closed
                              </p>
                            )}
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    stroke="#10b981"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#routeRevenueGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Seller Invoiced Comparison (Bar Chart) */}
        <div className="p-4 rounded-lg border border-border/80 bg-card shadow-2xs">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-xs font-semibold text-foreground">
                Top Field Sellers
              </h2>
              <p className="text-[11px] text-muted-foreground">
                Delivered revenue comparison.
              </p>
            </div>
            <Users className="w-3.5 h-3.5 text-muted-foreground" />
          </div>

          <div className="h-56 w-full">
            {sellers.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-muted-foreground">
                No active seller metrics recorded.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={sellers.slice(0, 5)}
                  layout="vertical"
                  margin={{ top: 0, right: 10, left: 0, bottom: 0 }}
                >
                  <XAxis type="number" hide />
                  <YAxis
                    dataKey="name"
                    type="category"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 10, fill: "currentColor" }}
                    className="text-muted-foreground"
                    width={75}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        const s = payload[0].payload;
                        return (
                          <div className="p-2 rounded-md bg-background border border-border shadow-md text-xs">
                            <p className="font-semibold text-foreground">
                              {s.name}
                            </p>
                            <p className="text-emerald-600 dark:text-emerald-400 font-medium">
                              Invoiced: {formatCurrency(s.totalRevenue)}
                            </p>
                            <p className="text-[10px] text-muted-foreground">
                              {s.deliveredCount} orders delivered
                            </p>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Bar
                    dataKey="totalRevenue"
                    fill="#6366f1"
                    radius={[0, 4, 4, 0]}
                    barSize={14}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* 3. Delivery Workflow Funnel & Fast-Moving Items */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        {/* Order Lifecycle Funnel */}
        <div className="lg:col-span-2 p-4 rounded-lg border border-border/80 bg-card shadow-2xs">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-xs font-semibold text-foreground">
                Delivery Pipeline
              </h2>
              <p className="text-[11px] text-muted-foreground">
                Status progression from shop collection to delivery.
              </p>
            </div>
            <span className="text-xs font-medium text-muted-foreground">
              {deliveryRate}% fulfilled
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-3">
            {/* 1. Collected */}
            <div className="p-2.5 rounded-md border border-border/70 bg-muted/30">
              <div className="flex items-center justify-between text-[11px] text-muted-foreground mb-1">
                <span>Collected</span>
                <Clock className="w-3 h-3" />
              </div>
              <div className="text-base font-semibold text-foreground">
                {summary.statusFunnel.collected}
              </div>
              <span className="text-[10px] text-muted-foreground">
                Awaiting loading
              </span>
            </div>

            {/* 2. Processing */}
            <div className="p-2.5 rounded-md border border-border/70 bg-muted/30">
              <div className="flex items-center justify-between text-[11px] text-muted-foreground mb-1">
                <span>Processing</span>
                <RefreshCcw className="w-3 h-3" />
              </div>
              <div className="text-base font-semibold text-foreground">
                {summary.statusFunnel.processing}
              </div>
              <span className="text-[10px] text-muted-foreground">Staging</span>
            </div>

            {/* 3. Loaded */}
            <div className="p-2.5 rounded-md border border-border/70 bg-muted/30">
              <div className="flex items-center justify-between text-[11px] text-muted-foreground mb-1">
                <span>In Van / Loaded</span>
                <Truck className="w-3 h-3" />
              </div>
              <div className="text-base font-semibold text-foreground">
                {summary.statusFunnel.loaded}
              </div>
              <span className="text-[10px] text-muted-foreground">
                On route
              </span>
            </div>

            {/* 4. Delivered */}
            <div className="p-2.5 rounded-md border border-emerald-500/30 bg-emerald-50/40 dark:bg-emerald-950/20">
              <div className="flex items-center justify-between text-[11px] text-emerald-700 dark:text-emerald-400 mb-1">
                <span>Delivered</span>
                <CheckCircle2 className="w-3 h-3" />
              </div>
              <div className="text-base font-semibold text-emerald-700 dark:text-emerald-400">
                {summary.statusFunnel.delivered}
              </div>
              <span className="text-[10px] text-emerald-600/80">Completed</span>
            </div>
          </div>

          {/* Progress bar */}
          <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden flex">
            <div
              className="bg-emerald-500 h-full transition-all duration-300"
              style={{ width: `${deliveryRate}%` }}
            />
            <div
              className="bg-amber-400 h-full transition-all duration-300"
              style={{
                width: `${
                  summary.totalOrders > 0
                    ? (
                        (summary.statusFunnel.loaded +
                          summary.statusFunnel.processing) /
                          summary.totalOrders
                      ) * 100
                    : 0
                }%`,
              }}
            />
          </div>
        </div>

        {/* Top Demanded Products in Retail Outlets */}
        <div className="p-4 rounded-lg border border-border/80 bg-card shadow-2xs">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-xs font-semibold text-foreground">
                Fast-Moving Items
              </h2>
              <p className="text-[11px] text-muted-foreground">
                Top items ordered on routes.
              </p>
            </div>
            <ShoppingBag className="w-3.5 h-3.5 text-muted-foreground" />
          </div>

          {topProducts.length === 0 ? (
            <div className="py-6 text-center text-xs text-muted-foreground">
              No product data recorded.
            </div>
          ) : (
            <div className="space-y-2">
              {topProducts.slice(0, 5).map((p, idx) => (
                <div
                  key={p.id || idx}
                  className="flex items-center justify-between py-1 border-b border-border/40 last:border-0"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-[11px] text-muted-foreground w-4">
                      {idx + 1}.
                    </span>
                    <span className="text-xs text-foreground truncate max-w-[140px]">
                      {p.name}
                    </span>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-medium text-foreground">
                      {formatCurrency(p.sales)}
                    </div>
                    <div className="text-[10px] text-muted-foreground">
                      {p.qty} units
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 4. Multi-Dimensional Distribution Analytics (Shops, Sellers, Districts, Provinces) */}
      <div className="rounded-lg border border-border/80 bg-card shadow-2xs overflow-hidden">
        {/* Navigation Tabs Header */}
        <div className="p-3 border-b border-border/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1">
            <button
              onClick={() => setActiveTableTab("shops")}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-all cursor-pointer ${
                activeTableTab === "shops"
                  ? "bg-foreground text-background shadow-2xs"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
              }`}
            >
              <Store className="w-3.5 h-3.5" />
              <span>Retail Shops</span>
              <span className="ml-1 text-[10px] opacity-80">
                ({shops.length})
              </span>
            </button>

            <button
              onClick={() => setActiveTableTab("sellers")}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-all cursor-pointer ${
                activeTableTab === "sellers"
                  ? "bg-foreground text-background shadow-2xs"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Field Sellers</span>
              <span className="ml-1 text-[10px] opacity-80">
                ({sellers.length})
              </span>
            </button>

            <button
              onClick={() => setActiveTableTab("districts")}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-all cursor-pointer ${
                activeTableTab === "districts"
                  ? "bg-foreground text-background shadow-2xs"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
              }`}
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>Districts Analytics</span>
              <span className="ml-1 text-[10px] opacity-80">
                ({districts.length})
              </span>
            </button>

            <button
              onClick={() => setActiveTableTab("provinces")}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-all cursor-pointer ${
                activeTableTab === "provinces"
                  ? "bg-foreground text-background shadow-2xs"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
              }`}
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Provincial Analytics</span>
              <span className="ml-1 text-[10px] opacity-80">
                ({provinces.length})
              </span>
            </button>

            <button
              onClick={() => setActiveTableTab("cheques")}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-all cursor-pointer ${
                activeTableTab === "cheques"
                  ? "bg-foreground text-background shadow-2xs"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
              }`}
            >
              <Receipt className="w-3.5 h-3.5" />
              <span>Cheques & PDC</span>
              <span className="ml-1 text-[10px] opacity-80">
                ({cheques.length})
              </span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            {activeTableTab === "shops" && (
              <Select value={shopFilter} onValueChange={setShopFilter}>
                <SelectTrigger className="w-[120px] h-7 text-xs font-normal bg-background border-border/80">
                  <SelectValue placeholder="All status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all" className="text-xs">
                    All Shops
                  </SelectItem>
                  <SelectItem value="buying" className="text-xs">
                    Active Buyers
                  </SelectItem>
                  <SelectItem value="idle" className="text-xs">
                    Zero Orders
                  </SelectItem>
                </SelectContent>
              </Select>
            )}

            <div className="relative w-full sm:w-56">
              <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                placeholder={`Search ${activeTableTab}...`}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8 h-7 text-xs rounded-md border-border/80"
              />
            </div>
          </div>
        </div>

        {/* TAB 1: RETAIL SHOPS WITH DISTRIBUTORS */}
        {activeTableTab === "shops" && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-border/70 bg-muted/20 text-muted-foreground font-normal">
                  <th className="py-2.5 px-3.5 font-medium">Shop Name</th>
                  <th className="py-2.5 px-3.5 font-medium">
                    District & Province
                  </th>
                  <th className="py-2.5 px-3.5 font-medium">
                    Assigned Distributor
                  </th>
                  <th className="py-2.5 px-3.5 text-center font-medium">
                    Buying Status
                  </th>
                  <th className="py-2.5 px-3.5 text-center font-medium">
                    Orders Count
                  </th>
                  <th className="py-2.5 px-3.5 text-right font-medium">
                    Total Purchased
                  </th>
                  <th className="py-2.5 px-3.5 text-right font-medium">
                    Shop Balance
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {filteredShops.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="py-8 text-center text-xs text-muted-foreground"
                    >
                      No retail shops match the selected criteria.
                    </td>
                  </tr>
                ) : (
                  filteredShops.map((shop) => (
                    <tr
                      key={shop.id}
                      className="hover:bg-muted/20 transition-colors"
                    >
                      <td className="py-2.5 px-3.5">
                        <div className="font-medium text-foreground">
                          {shop.name}
                        </div>
                        {shop.phone && (
                          <div className="text-[10px] text-muted-foreground">
                            {shop.phone}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3.5 text-muted-foreground">
                        <div className="font-medium text-foreground">
                          {shop.district}
                        </div>
                        <div className="text-[10px] text-muted-foreground">
                          {shop.province}
                        </div>
                      </td>
                      <td className="py-2.5 px-3.5">
                        <div className="font-medium text-foreground">
                          {shop.distributorName}
                        </div>
                        {shop.distributorPhone && (
                          <div className="text-[10px] text-muted-foreground">
                            {shop.distributorPhone}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3.5 text-center">
                        {shop.isBuying ? (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200/50">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                            Buying
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-muted text-muted-foreground">
                            Idle
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3.5 text-center font-medium text-foreground">
                        {shop.ordersCount}
                      </td>
                      <td className="py-2.5 px-3.5 text-right font-medium text-foreground">
                        {formatCurrency(shop.totalPurchased)}
                      </td>
                      <td className="py-2.5 px-3.5 text-right font-medium text-muted-foreground">
                        {formatCurrency(shop.balance)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* TAB 2: FIELD SELLERS */}
        {activeTableTab === "sellers" && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-border/70 bg-muted/20 text-muted-foreground font-normal">
                  <th className="py-2.5 px-3.5 font-medium">Seller</th>
                  <th className="py-2.5 px-3.5 font-medium">Territory</th>
                  <th className="py-2.5 px-3.5 text-center font-medium">
                    Retail Outlets
                  </th>
                  <th className="py-2.5 px-3.5 text-center font-medium">
                    Delivered
                  </th>
                  <th className="py-2.5 px-3.5 text-right font-medium">
                    Route Invoiced
                  </th>
                  <th className="py-2.5 px-3.5 text-right font-medium">
                    Receivables
                  </th>
                  <th className="py-2.5 px-3.5 text-center font-medium">
                    Coverage
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {filteredSellers.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="py-8 text-center text-xs text-muted-foreground"
                    >
                      No field sellers found.
                    </td>
                  </tr>
                ) : (
                  filteredSellers.map((seller) => {
                    const strikeRate =
                      seller.registeredShops > 0
                        ? Math.round(
                            (seller.shopsCovered / seller.registeredShops) *
                              100,
                          )
                        : 0;

                    return (
                      <tr
                        key={seller.id}
                        className="hover:bg-muted/20 transition-colors"
                      >
                        <td className="py-2.5 px-3.5">
                          <div className="font-medium text-foreground">
                            {seller.name}
                          </div>
                          {seller.phone && (
                            <div className="text-[10px] text-muted-foreground">
                              {seller.phone}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3.5 text-muted-foreground">
                          <div className="flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-muted-foreground/60" />
                            <span>{seller.territory || "—"}</span>
                          </div>
                        </td>
                        <td className="py-2.5 px-3.5 text-center">
                          <span className="font-medium text-foreground">
                            {seller.shopsCovered}
                          </span>
                          <span className="text-muted-foreground text-[11px]">
                            {" "}
                            / {seller.registeredShops}
                          </span>
                        </td>
                        <td className="py-2.5 px-3.5 text-center">
                          <span className="inline-block px-1.5 py-0.5 rounded text-[11px] font-medium bg-muted text-foreground">
                            {seller.deliveredCount}
                          </span>
                        </td>
                        <td className="py-2.5 px-3.5 text-right font-medium text-foreground">
                          {formatCurrency(seller.totalRevenue)}
                        </td>
                        <td className="py-2.5 px-3.5 text-right text-muted-foreground">
                          {formatCurrency(seller.outstandingReceivables)}
                        </td>
                        <td className="py-2.5 px-3.5 text-center">
                          <span
                            className={`text-xs font-medium ${
                              strikeRate >= 70
                                ? "text-emerald-600 dark:text-emerald-400"
                                : strikeRate >= 40
                                  ? "text-amber-600 dark:text-amber-400"
                                  : "text-muted-foreground"
                            }`}
                          >
                            {strikeRate}%
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* TAB 3: DISTRICTS ANALYTICS */}
        {activeTableTab === "districts" && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-border/70 bg-muted/20 text-muted-foreground font-normal">
                  <th className="py-2.5 px-3.5 font-medium">District Name</th>
                  <th className="py-2.5 px-3.5 font-medium">Province</th>
                  <th className="py-2.5 px-3.5 text-center font-medium">
                    Retail Shops Registered
                  </th>
                  <th className="py-2.5 px-3.5 text-center font-medium">
                    Orders Generated
                  </th>
                  <th className="py-2.5 px-3.5 text-right font-medium">
                    Total District Sales
                  </th>
                  <th className="py-2.5 px-3.5 text-right font-medium">
                    Market Share
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {filteredDistricts.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="py-8 text-center text-xs text-muted-foreground"
                    >
                      No district data available.
                    </td>
                  </tr>
                ) : (
                  filteredDistricts.map((d) => {
                    const share =
                      summary.totalRevenue > 0
                        ? Math.round(
                            (d.totalSales / summary.totalRevenue) * 100,
                          )
                        : 0;

                    return (
                      <tr
                        key={d.district}
                        className="hover:bg-muted/20 transition-colors"
                      >
                        <td className="py-2.5 px-3.5 font-medium text-foreground">
                          <div className="flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                            <span>{d.district}</span>
                          </div>
                        </td>
                        <td className="py-2.5 px-3.5 text-muted-foreground">
                          {d.province}
                        </td>
                        <td className="py-2.5 px-3.5 text-center font-medium text-foreground">
                          {d.shopsCount}
                        </td>
                        <td className="py-2.5 px-3.5 text-center font-medium text-foreground">
                          {d.ordersCount}
                        </td>
                        <td className="py-2.5 px-3.5 text-right font-medium text-foreground">
                          {formatCurrency(d.totalSales)}
                        </td>
                        <td className="py-2.5 px-3.5 text-right font-medium">
                          <span className="text-muted-foreground">
                            {share}%
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* TAB 4: PROVINCIAL ANALYTICS */}
        {activeTableTab === "provinces" && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-border/70 bg-muted/20 text-muted-foreground font-normal">
                  <th className="py-2.5 px-3.5 font-medium">Province</th>
                  <th className="py-2.5 px-3.5 text-center font-medium">
                    Total Retail Outlets
                  </th>
                  <th className="py-2.5 px-3.5 text-center font-medium">
                    Total Orders Fulfilled
                  </th>
                  <th className="py-2.5 px-3.5 text-right font-medium">
                    Provincial Sales Volume
                  </th>
                  <th className="py-2.5 px-3.5 text-right font-medium">
                    Contribution
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {filteredProvinces.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="py-8 text-center text-xs text-muted-foreground"
                    >
                      No provincial data available.
                    </td>
                  </tr>
                ) : (
                  filteredProvinces.map((p) => {
                    const share =
                      summary.totalRevenue > 0
                        ? Math.round(
                            (p.totalSales / summary.totalRevenue) * 100,
                          )
                        : 0;

                    return (
                      <tr
                        key={p.province}
                        className="hover:bg-muted/20 transition-colors"
                      >
                        <td className="py-2.5 px-3.5 font-medium text-foreground">
                          <div className="flex items-center gap-1.5">
                            <Compass className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                            <span>{p.province}</span>
                          </div>
                        </td>
                        <td className="py-2.5 px-3.5 text-center font-medium text-foreground">
                          {p.shopsCount}
                        </td>
                        <td className="py-2.5 px-3.5 text-center font-medium text-foreground">
                          {p.ordersCount}
                        </td>
                        <td className="py-2.5 px-3.5 text-right font-medium text-foreground">
                          {formatCurrency(p.totalSales)}
                        </td>
                        <td className="py-2.5 px-3.5 text-right font-medium">
                          <span className="text-muted-foreground">
                            {share}%
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Tab 5: Cheques & Post-Dated Cheques (PDC) Table */}
        {activeTableTab === "cheques" && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-muted-foreground border-collapse">
              <thead className="bg-muted/40 border-b border-border/70 text-[11px] uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="py-2.5 px-3.5 font-medium">
                    Cheque No & Shop
                  </th>
                  <th className="py-2.5 px-3.5 font-medium">Bank</th>
                  <th className="py-2.5 px-3.5 font-medium">PDC Due Date</th>
                  <th className="py-2.5 px-3.5 text-right font-medium">
                    Amount
                  </th>
                  <th className="py-2.5 px-3.5 text-center font-medium">
                    Status
                  </th>
                  <th className="py-2.5 px-3.5 text-right font-medium">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {cheques.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="py-8 text-center text-xs text-muted-foreground"
                    >
                      No cheques collected on routes yet.
                    </td>
                  </tr>
                ) : (
                  cheques.map((c) => {
                    const isCleared = c.chequeStatus === "cleared";
                    const isBounced = c.chequeStatus === "bounced";
                    const isDeposited = c.chequeStatus === "deposited";

                    const badgeCls = isCleared
                      ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
                      : isBounced
                        ? "bg-rose-500/10 text-rose-600 border-rose-500/20"
                        : isDeposited
                          ? "bg-sky-500/10 text-sky-600 border-sky-500/20"
                          : "bg-purple-500/10 text-purple-600 border-purple-500/20";

                    return (
                      <tr
                        key={c.id}
                        className="hover:bg-muted/20 transition-colors"
                      >
                        <td className="py-2.5 px-3.5 font-medium text-foreground">
                          <div className="flex flex-col">
                            <span className="font-semibold text-foreground">
                              {c.chequeNo || "Cheque"}
                            </span>
                            <span className="text-[11px] text-muted-foreground">
                              {c.shopName || c.shop_name} •{" "}
                              {c.orderNumber || c.order_number}{" "}
                              {c.receipt_number ? `(${c.receipt_number})` : ""}
                            </span>
                          </div>
                        </td>
                        <td className="py-2.5 px-3.5 text-foreground">
                          {c.chequeBank || c.cheque_bank || "—"}
                        </td>
                        <td className="py-2.5 px-3.5">
                          {c.chequeDate || c.cheque_date
                            ? new Date(
                                c.chequeDate || c.cheque_date,
                              ).toLocaleDateString()
                            : "Instant"}
                        </td>
                        <td className="py-2.5 px-3.5 text-right font-bold text-foreground">
                          {formatCurrency(c.amount || c.cheque_amount)}
                        </td>
                        <td className="py-2.5 px-3.5 text-center">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold border ${badgeCls}`}
                          >
                            {(
                              c.chequeStatus ||
                              c.cheque_status ||
                              "pending"
                            ).toUpperCase()}
                          </span>
                        </td>
                        <td className="py-2.5 px-3.5 text-right">
                          <div className="flex items-center justify-end gap-1">
                            {!isCleared && (
                              <button
                                onClick={async () => {
                                  try {
                                    await fetch(
                                      `${process.env.NEXT_PUBLIC_API_BASE_URL}/distributors/cheques/${c.id}/status`,
                                      {
                                        method: "PATCH",
                                        headers: {
                                          "Content-Type": "application/json",
                                          Authorization: `Bearer ${token}`,
                                        },
                                        body: JSON.stringify({
                                          status: "cleared",
                                        }),
                                      },
                                    );
                                    mutate();
                                  } catch (e) {
                                    console.error(e);
                                  }
                                }}
                                className="px-2 py-1 text-[10px] font-semibold rounded bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 border border-emerald-500/30 cursor-pointer"
                                title="Mark Cleared (Bank credit confirmed)"
                              >
                                Clear
                              </button>
                            )}
                            {!isBounced && !isCleared && (
                              <button
                                onClick={async () => {
                                  try {
                                    await fetch(
                                      `${process.env.NEXT_PUBLIC_API_BASE_URL}/distributors/cheques/${c.id}/status`,
                                      {
                                        method: "PATCH",
                                        headers: {
                                          "Content-Type": "application/json",
                                          Authorization: `Bearer ${token}`,
                                        },
                                        body: JSON.stringify({
                                          status: "bounced",
                                        }),
                                      },
                                    );
                                    mutate();
                                  } catch (e) {
                                    console.error(e);
                                  }
                                }}
                                className="px-2 py-1 text-[10px] font-semibold rounded bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 border border-rose-500/30 cursor-pointer"
                                title="Mark Bounced"
                              >
                                Bounce
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
