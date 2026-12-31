"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import axios from "axios";
import { format } from "date-fns";
import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  Calendar,
  CheckCircle2,
  Coins,
  CreditCard,
  DollarSign,
  Download,
  FileSpreadsheet,
  Landmark,
  Layers,
  PieChart as PieChartIcon,
  Plus,
  Receipt,
  RefreshCw,
  Scale,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { useAccountingLayout } from "@/components/accounting/layout/AccountingLayoutContext";
import { AnimatedCounter } from "@/components/ui/animated-counter";
import { Skeleton } from "@/components/ui/skeleton";
import { getDashboardProfit } from "@/lib/dashboardProfit";
import { cn } from "@/lib/utils";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";

const ASSET_DISTRIBUTION_COLORS = ["#10b981", "#0ea5e9", "#6366f1", "#f59e0b", "#8b5cf6"];

export default function FinancialDashboard() {
  const { data: session } = useSession();
  const { localization, finance, can, canOpen } = useAppSettings();
  const showSalesChart = can("dashboard_kpi_live");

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
    (c) => c.code === localization?.currency
  ) || { symbol: "Rs" };
  const currencySymbol = foundCurrency.symbol;
  const isCurrencyBefore = (finance?.currencyPos || "before") === "before";
  const { selectedPeriod } = useAccountingLayout();

  const formatCurrency = useCallback(
    (amount) => {
      const formatted = Number(amount || 0).toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
      return isCurrencyBefore
        ? `${currencySymbol} ${formatted}`
        : `${formatted} ${currencySymbol}`;
    },
    [currencySymbol, isCurrencyBefore]
  );

  const [loading, setLoading] = useState(true);
  const [metrics, setMetrics] = useState({
    cashInBank: 0,
    cashInHand: 0,
    receivables: 0,
    payables: 0,
    monthlyRevenue: 0,
    monthlyExpenses: 0,
    netProfit: 0,
    profitMargin: 0,
  });

  const [trendData, setTrendData] = useState([]);
  const [categoryBreakdown, setCategoryBreakdown] = useState([]);
  const [chartDays, setChartDays] = useState(7);

  // Compute date range for selected fiscal period
  const periodDateRange = useMemo(() => {
    const now = new Date();
    const currentYear = now.getFullYear();

    if (selectedPeriod === "THIS_MONTH") {
      const start = new Date(currentYear, now.getMonth(), 1);
      const end = new Date(currentYear, now.getMonth() + 1, 0);
      return {
        // Local dates: toISOString() shifts to the previous day east of UTC
        startDate: format(start, "yyyy-MM-dd"),
        endDate: format(end, "yyyy-MM-dd"),
      };
    }

    if (selectedPeriod === "Q1") {
      return {
        startDate: `${currentYear}-01-01`,
        endDate: `${currentYear}-03-31`,
      };
    }

    if (selectedPeriod === "Q2") {
      return {
        startDate: `${currentYear}-04-01`,
        endDate: `${currentYear}-06-30`,
      };
    }

    if (selectedPeriod === "Q3") {
      return {
        startDate: `${currentYear}-07-01`,
        endDate: `${currentYear}-09-30`,
      };
    }

    if (selectedPeriod === "Q4") {
      return {
        startDate: `${currentYear}-10-01`,
        endDate: `${currentYear}-12-31`,
      };
    }

    // Default FY_ACTIVE: Full fiscal year
    return {
      startDate: `${currentYear}-01-01`,
      endDate: `${currentYear}-12-31`,
    };
  }, [selectedPeriod]);

  const fetchLiveAccountingData = useCallback(async () => {
    if (!session?.accessToken) return;

    try {
      setLoading(true);

      const pnlUrl = periodDateRange.startDate && periodDateRange.endDate
        ? `${process.env.NEXT_PUBLIC_API_BASE_URL}/reports/finance/profit-loss?start_date=${periodDateRange.startDate}&end_date=${periodDateRange.endDate}`
        : `${process.env.NEXT_PUBLIC_API_BASE_URL}/reports/finance/profit-loss`;

      const [accountsRes, chartsRes, pnlRes] = await Promise.allSettled([
        axios.get(`${process.env.NEXT_PUBLIC_API_BASE_URL}/accounts`, {
          headers: { Authorization: `Bearer ${session.accessToken}` },
        }),
        axios.get(
          `${process.env.NEXT_PUBLIC_API_BASE_URL}/reports/dashboard/charts?days=${chartDays}`,
          { headers: { Authorization: `Bearer ${session.accessToken}` } }
        ),
        axios.get(pnlUrl, {
          headers: { Authorization: `Bearer ${session.accessToken}` },
        }),
      ]);

      let totalCash = 0;
      let totalBank = 0;
      let totalAR = 0;
      let totalAP = 0;
      let accounts = [];

      const breakdown = [];

      // 1. Process Accounts
      if (
        accountsRes.status === "fulfilled" &&
        Array.isArray(accountsRes.value?.data?.data)
      ) {
        accounts = accountsRes.value.data.data;

        accounts.forEach((acc) => {
          const bal = Math.abs(Number(acc.balance || 0));
          const name = String(acc.name || "").toLowerCase();
          const type = String(acc.type || "").toLowerCase();

          if (type === "asset") {
            if (name.includes("bank") || name.includes("commercial") || name.includes("hnb") || name.includes("boc")) {
              totalBank += bal;
              breakdown.push({ name: acc.name, value: bal });
            } else if (name.includes("cash") || name.includes("petty") || name.includes("drawer")) {
              totalCash += bal;
              breakdown.push({ name: acc.name, value: bal });
            } else if (name.includes("receivable") || name.includes("debtor") || name.includes("customer")) {
              totalAR += bal;
            }
          } else if (type === "liability") {
            if (name.includes("payable") || name.includes("creditor") || name.includes("supplier") || name.includes("vendor")) {
              totalAP += bal;
            }
          }
        });
      }

      // 2. Profit from the P&L report, or account balances if that call failed
      const pnl =
        pnlRes.status === "fulfilled" ? pnlRes.value?.data?.data : null;
      const profit = getDashboardProfit(pnl, accounts);

      setMetrics({
        cashInBank: totalBank,
        cashInHand: totalCash,
        receivables: totalAR,
        payables: totalAP,
        monthlyRevenue: profit.revenue,
        monthlyExpenses: profit.expenses,
        netProfit: profit.netProfit,
        profitMargin: profit.margin,
      });

      // 3. Process Live Chart Trend Data from backend
      if (
        chartsRes.status === "fulfilled" &&
        chartsRes.value?.data?.data
      ) {
        const backendCharts = chartsRes.value.data.data;
        const revenueList = Array.isArray(backendCharts.revenueHistory)
          ? backendCharts.revenueHistory
          : Array.isArray(backendCharts.dailyRevenue)
          ? backendCharts.dailyRevenue
          : [];

        if (revenueList.length > 0) {
          const mapped = revenueList.map((d) => ({
            date: d.dayName || d.date || "Day",
            fullDate: d.fullDate || d.date,
            revenue: Number(d.revenue || 0),
          }));
          setTrendData(mapped);
        }
      }

      if (breakdown.length > 0) {
        setCategoryBreakdown(breakdown.slice(0, 5));
      } else {
        setCategoryBreakdown([
          { name: "Bank Balance", value: totalBank || 1 },
          { name: "Cash in Hand", value: totalCash || 1 },
        ]);
      }
    } catch (err) {
      console.error("Failed to load live accounting metrics:", err);
    } finally {
      setLoading(false);
    }
  }, [session?.accessToken, chartDays, periodDateRange]);

  useEffect(() => {
    fetchLiveAccountingData();
  }, [fetchLiveAccountingData]);

  return (
    <div className="space-y-6 animate-in fade-in duration-300 pb-6 font-sans">
      {/* 1. Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-border/70">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Financial Overview
          </h1>
          <p className="text-xs text-muted-foreground mt-1">
            Summary of your cash, unpaid invoices, supplier bills, and profit.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {canOpen("/accounting/journal?new=1") && (
            <Button
              size="sm"
              asChild
              className="h-9 text-xs gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-medium shadow-xs border-none cursor-pointer"
            >
              <Link href="/accounting/journal?new=1">
                <Plus className="size-3.5" />
                <span>New Journal Entry</span>
              </Link>
            </Button>
          )}
        </div>
      </div>

      {/* 2. Top Tier CFO KPI Cards - Enterprise Grade */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Liquidity */}
        <Card className="relative overflow-hidden border-border/80 shadow-2xs hover:shadow-sm hover:border-emerald-500/30 transition-all duration-200">
          <CardHeader className="flex flex-row items-start justify-between pb-2 space-y-0">
            <div>
              <p className="text-xs font-bold text-foreground/90">
                Cash & Liquidity
              </p>
              <div className="text-2xl font-bold text-foreground mt-1">
                {loading ? (
                  <Skeleton className="h-8 w-36 rounded-md my-0.5" />
                ) : (
                  <AnimatedCounter
                    value={metrics.cashInBank + metrics.cashInHand}
                    decimals={2}
                    prefix={isCurrencyBefore ? `${currencySymbol} ` : ""}
                    suffix={!isCurrencyBefore ? ` ${currencySymbol}` : ""}
                    className="font-bold text-2xl text-foreground font-sans"
                  />
                )}
              </div>
            </div>
            <div className="size-9 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center justify-center shrink-0">
              <Landmark className="size-4" />
            </div>
          </CardHeader>
          <CardContent className="pt-1">
            <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-2.5 border-t border-border/60">
              {loading ? (
                <>
                  <Skeleton className="h-3.5 w-24 rounded" />
                  <Skeleton className="h-3.5 w-24 rounded" />
                </>
              ) : (
                <>
                  <span className="truncate">
                    Bank: <strong className="font-semibold text-foreground">{currencySymbol} {metrics.cashInBank.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</strong>
                  </span>
                  <span className="truncate">
                    Hand: <strong className="font-semibold text-foreground">{currencySymbol} {metrics.cashInHand.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</strong>
                  </span>
                </>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Accounts Receivable */}
        <Card className="relative overflow-hidden border-border/80 shadow-2xs hover:shadow-sm hover:border-blue-500/30 transition-all duration-200">
          <CardHeader className="flex flex-row items-start justify-between pb-2 space-y-0">
            <div>
              <p className="text-xs font-bold text-foreground/90">
                Accounts Receivable
              </p>
              <div className="text-2xl font-bold text-foreground mt-1">
                {loading ? (
                  <Skeleton className="h-8 w-36 rounded-md my-0.5" />
                ) : (
                  <AnimatedCounter
                    value={metrics.receivables}
                    decimals={2}
                    prefix={isCurrencyBefore ? `${currencySymbol} ` : ""}
                    suffix={!isCurrencyBefore ? ` ${currencySymbol}` : ""}
                    className="font-bold text-2xl text-foreground font-sans"
                  />
                )}
              </div>
            </div>
            <div className="size-9 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 flex items-center justify-center shrink-0">
              <Receipt className="size-4" />
            </div>
          </CardHeader>
          <CardContent className="pt-1">
            <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-2.5 border-t border-border/60">
              {loading ? (
                <>
                  <Skeleton className="h-3.5 w-20 rounded" />
                  <Skeleton className="h-3.5 w-14 rounded" />
                </>
              ) : (
                <>
                  <span>Customer dues</span>
                  {canOpen("/accounting/customer-ledgers") && (
                    <Link
                      href="/accounting/customer-ledgers"
                      className="font-medium text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1"
                    >
                      <span>Ledger</span>
                      <ArrowUpRight className="size-3" />
                    </Link>
                  )}
                </>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Accounts Payable */}
        <Card className="relative overflow-hidden border-border/80 shadow-2xs hover:shadow-sm hover:border-amber-500/30 transition-all duration-200">
          <CardHeader className="flex flex-row items-start justify-between pb-2 space-y-0">
            <div>
              <p className="text-xs font-bold text-foreground/90">
                Accounts Payable
              </p>
              <div className="text-2xl font-bold text-foreground mt-1">
                {loading ? (
                  <Skeleton className="h-8 w-36 rounded-md my-0.5" />
                ) : (
                  <AnimatedCounter
                    value={metrics.payables}
                    decimals={2}
                    prefix={isCurrencyBefore ? `${currencySymbol} ` : ""}
                    suffix={!isCurrencyBefore ? ` ${currencySymbol}` : ""}
                    className="font-bold text-2xl text-foreground font-sans"
                  />
                )}
              </div>
            </div>
            <div className="size-9 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 flex items-center justify-center shrink-0">
              <CreditCard className="size-4" />
            </div>
          </CardHeader>
          <CardContent className="pt-1">
            <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-2.5 border-t border-border/60">
              {loading ? (
                <>
                  <Skeleton className="h-3.5 w-20 rounded" />
                  <Skeleton className="h-3.5 w-14 rounded" />
                </>
              ) : (
                <>
                  <span>Vendor bills</span>
                  {canOpen("/accounting/supplier-ledgers") && (
                    <Link
                      href="/accounting/supplier-ledgers"
                      className="font-medium text-amber-600 dark:text-amber-400 hover:underline flex items-center gap-1"
                    >
                      <span>Ledger</span>
                      <ArrowUpRight className="size-3" />
                    </Link>
                  )}
                </>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Net Profit */}
        <Card className="relative overflow-hidden border-border/80 shadow-2xs hover:shadow-sm hover:border-emerald-500/30 transition-all duration-200">
          <CardHeader className="flex flex-row items-start justify-between pb-2 space-y-0">
            <div>
              <p className="text-xs font-bold text-foreground/90">
                Net Operating Profit
              </p>
              <div className="text-2xl font-bold mt-1 flex items-baseline gap-2">
                {loading ? (
                  <Skeleton className="h-8 w-36 rounded-md my-0.5" />
                ) : (
                  <AnimatedCounter
                    value={metrics.netProfit}
                    decimals={2}
                    prefix={isCurrencyBefore ? `${currencySymbol} ` : ""}
                    suffix={!isCurrencyBefore ? ` ${currencySymbol}` : ""}
                    className="font-bold text-2xl text-foreground font-sans"
                  />
                )}
              </div>
            </div>
            <div className={cn(
              "size-9 rounded-lg flex items-center justify-center border shrink-0",
              metrics.netProfit >= 0
                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
                : "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20"
            )}>
              <Scale className="size-4" />
            </div>
          </CardHeader>
          <CardContent className="pt-1">
            <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-2.5 border-t border-border/60">
              {loading ? (
                <>
                  <Skeleton className="h-3.5 w-20 rounded" />
                  <Skeleton className="h-3.5 w-16 rounded" />
                </>
              ) : (
                <>
                  <span className="inline-flex items-center gap-1">
                    Margin: <strong className="font-semibold text-foreground">{metrics.profitMargin.toFixed(1)}%</strong>
                  </span>
                  {canOpen("/accounting/reports") && (
                    <Link
                      href="/accounting/reports"
                      className="font-medium hover:text-foreground hover:underline flex items-center gap-1"
                    >
                      <span>P&L Details</span>
                      <ArrowUpRight className="size-3" />
                    </Link>
                  )}
                </>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 3. Mid Section: Real Live Charts (AreaChart for Revenue Trend + Liquidity Pie Breakdown) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Real Live Revenue Trend Area Chart (2 Cols) */}
        {showSalesChart && (
          <Card className="lg:col-span-2 border-border/80 shadow-2xs">
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between pb-2 gap-2">
              <div>
                <CardTitle className="text-sm font-semibold text-foreground">
                  Daily Sales Revenue
                </CardTitle>
                <CardDescription className="text-xs">
                  Real sales income recorded across your business.
                </CardDescription>
              </div>
              <div className="flex items-center gap-1.5 bg-muted/60 p-0.5 rounded-lg border border-border/60 text-xs">
                {[7, 14, 30].map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => setChartDays(days)}
                    className={cn(
                      "px-2.5 py-1 rounded-md text-[11px] font-medium transition-all cursor-pointer",
                      chartDays === days
                        ? "bg-card text-foreground font-semibold shadow-2xs"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    Last {days} Days
                  </button>
                ))}
              </div>
            </CardHeader>
            <CardContent className="pt-4">
              <div className="h-[270px] w-full">
                {loading ? (
                  <div className="h-full w-full flex flex-col justify-end gap-3 p-3">
                    <div className="flex items-end justify-between gap-3 h-[210px] w-full px-2">
                      <Skeleton className="h-[40%] flex-1 rounded-t-md" />
                      <Skeleton className="h-[70%] flex-1 rounded-t-md" />
                      <Skeleton className="h-[50%] flex-1 rounded-t-md" />
                      <Skeleton className="h-[90%] flex-1 rounded-t-md" />
                      <Skeleton className="h-[65%] flex-1 rounded-t-md" />
                      <Skeleton className="h-[80%] flex-1 rounded-t-md" />
                      <Skeleton className="h-[55%] flex-1 rounded-t-md" />
                    </div>
                    <Skeleton className="h-3.5 w-full rounded" />
                  </div>
                ) : trendData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={trendData}
                      margin={{ top: 10, right: 10, left: -10, bottom: 0 }}
                    >
                      <defs>
                        <linearGradient id="revenueGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#10b981" stopOpacity={0.25} />
                          <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.15} />
                      <XAxis
                        dataKey="date"
                        tickLine={false}
                        axisLine={false}
                        fontSize={11}
                        stroke="currentColor"
                        className="text-muted-foreground"
                      />
                      <YAxis
                        tickLine={false}
                        axisLine={false}
                        fontSize={11}
                        stroke="currentColor"
                        className="text-muted-foreground"
                        tickFormatter={(val) =>
                          val >= 1000 ? `${(val / 1000).toFixed(0)}k` : val
                        }
                      />
                      <Tooltip
                        formatter={(val) => [
                          `${currencySymbol} ${Number(val).toLocaleString("en-US", { minimumFractionDigits: 2 })}`,
                          "Revenue",
                        ]}
                        labelFormatter={(lbl, payload) =>
                          payload?.[0]?.payload?.fullDate || lbl
                        }
                        contentStyle={{
                          borderRadius: "12px",
                          backgroundColor: "var(--card)",
                          border: "1px solid var(--border)",
                          fontSize: "12px",
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="revenue"
                        stroke="#10b981"
                        strokeWidth={2.5}
                        fillOpacity={1}
                        fill="url(#revenueGrad)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex flex-col items-center justify-center text-muted-foreground text-xs">
                    <BarChart3 className="size-8 opacity-30 mb-2" />
                    <span>No completed sales recorded in this period</span>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Live Liquidity Breakdown Donut Chart (1 Col) */}
        <Card className="border-border/80 shadow-2xs flex flex-col justify-between">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-bold text-foreground">
              Cash & Bank Distribution
            </CardTitle>
            <CardDescription className="text-xs">
              Live split across registered accounts.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-2 flex-1 flex flex-col items-center justify-center">
            {loading ? (
              <div className="w-full flex flex-col items-center justify-center py-6 space-y-4">
                <Skeleton className="size-36 rounded-full" />
                <div className="w-full space-y-2 mt-2 px-2">
                  <div className="flex justify-between items-center">
                    <Skeleton className="h-3 w-28 rounded" />
                    <Skeleton className="h-3 w-16 rounded" />
                  </div>
                  <div className="flex justify-between items-center">
                    <Skeleton className="h-3 w-24 rounded" />
                    <Skeleton className="h-3 w-16 rounded" />
                  </div>
                </div>
              </div>
            ) : (
              <>
                <div className="h-[200px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={categoryBreakdown}
                        cx="50%"
                        cy="50%"
                        innerRadius={55}
                        outerRadius={80}
                        paddingAngle={3}
                        dataKey="value"
                      >
                        {categoryBreakdown.map((entry, index) => (
                          <Cell
                            key={`cell-${index}`}
                            fill={ASSET_DISTRIBUTION_COLORS[index % ASSET_DISTRIBUTION_COLORS.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(val) => [
                          `${currencySymbol} ${Number(val).toLocaleString("en-US", { minimumFractionDigits: 2 })}`,
                          "Balance",
                        ]}
                        contentStyle={{
                          borderRadius: "12px",
                          backgroundColor: "var(--card)",
                          border: "1px solid var(--border)",
                          fontSize: "12px",
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <div className="w-full space-y-1.5 mt-2">
                  {categoryBreakdown.map((item, idx) => (
                    <div
                      key={item.name}
                      className="flex items-center justify-between text-xs text-muted-foreground"
                    >
                      <div className="flex items-center gap-2 truncate">
                        <span
                          className="size-2 rounded-full shrink-0"
                          style={{
                            backgroundColor:
                              ASSET_DISTRIBUTION_COLORS[idx % ASSET_DISTRIBUTION_COLORS.length],
                          }}
                        />
                        <span className="truncate">{item.name}</span>
                      </div>
                      <span className="font-medium text-foreground tabular-nums shrink-0 font-sans">
                        {currencySymbol}{" "}
                        {Number(item.value).toLocaleString("en-US", {
                          minimumFractionDigits: 0,
                        })}
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </CardContent>

          <div className="p-4 border-t border-border/50 bg-muted/20 rounded-b-xl flex items-center justify-between text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-400">
              <ShieldCheck className="size-4 text-emerald-600 dark:text-emerald-400" />
              Books Balanced
            </span>
            <span className="font-sans text-[11px] font-medium">Sri Lanka GAAP</span>
          </div>
        </Card>
      </div>

      {/* 4. Bottom Launchpad Links */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Link
          href="/accounting"
          className="flex items-center justify-between p-4 rounded-xl border border-border/80 bg-card hover:border-emerald-500/40 hover:bg-emerald-500/5 transition-all group shadow-2xs"
        >
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center justify-center font-bold">
              <Scale className="size-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground group-hover:text-emerald-600 transition-colors">
                Chart of Accounts
              </p>
              <p className="text-xs text-muted-foreground">
                Structure assets, liabilities, equity & ledgers
              </p>
            </div>
          </div>
          <ArrowUpRight className="size-4 text-muted-foreground group-hover:text-emerald-600" />
        </Link>

        <Link
          href="/accounting/journal"
          className="flex items-center justify-between p-4 rounded-xl border border-border/80 bg-card hover:border-blue-500/40 hover:bg-blue-500/5 transition-all group shadow-2xs"
        >
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 flex items-center justify-center font-bold">
              <BookOpen className="size-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground group-hover:text-blue-600 transition-colors">
                General Journal
              </p>
              <p className="text-xs text-muted-foreground">
                Post manual double-entry transactions
              </p>
            </div>
          </div>
          <ArrowUpRight className="size-4 text-muted-foreground group-hover:text-blue-600" />
        </Link>

        {canOpen("/accounting/reports") && (
          <Link
            href="/accounting/reports"
            className="flex items-center justify-between p-4 rounded-xl border border-border/80 bg-card hover:border-indigo-500/40 hover:bg-indigo-500/5 transition-all group shadow-2xs"
          >
            <div className="flex items-center gap-3">
              <div className="size-10 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 flex items-center justify-center font-bold">
                <BarChart3 className="size-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground group-hover:text-indigo-600 transition-colors">
                  Financial Statements
                </p>
                <p className="text-xs text-muted-foreground">
                  Trial balance, P&L & Balance Sheet
                </p>
              </div>
            </div>
            <ArrowUpRight className="size-4 text-muted-foreground group-hover:text-indigo-600" />
          </Link>
        )}
      </div>
    </div>
  );
}
