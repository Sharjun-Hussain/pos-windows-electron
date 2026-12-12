"use client";

import {
  DollarSign,
  FileText,
  History,
  Package,
  TrendingUp,
  Users,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef } from "react";
import { useSettings } from "@/app/hooks/swr/useSettings";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { AnimatedCounter } from "@/components/ui/animated-counter";
import { useOfflineDashboard } from "@/hooks/useOfflineDashboard";
import { useTranslation } from "@/hooks/useTranslation";
import { cn } from "@/lib/utils";
import SnapshotNotice from "./SnapshotNotice";

export default function StatsGrid({ initialData, initialScope } = {}) {
  const { localization, finance } = useAppSettings();
  const { useModularSettings } = useSettings();
  const { t } = useTranslation();
  const { data: posSettings } = useModularSettings("pos");
  const settings = posSettings?.data || {};
  const router = useRouter();
  const containerRef = useRef(null);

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

  const today = new Date();
  // Send as plain YYYY-MM-DD so the backend treats it as local midnight.
  // toISOString() would shift to UTC (e.g. UTC+5:30 → previous day 18:30),
  // causing the query to include sales from yesterday evening.
  const startDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const { data, savedAt, isCached, isOnline } = useOfflineDashboard({
    report: "summary",
    period: startDate,
    initialData,
    initialScope,
  });

  if (isCached && !data) return <SnapshotNotice isOnline={isOnline} />;

  const todayObj = new Date();
  const todayStr = `${todayObj.getFullYear()}-${String(todayObj.getMonth() + 1).padStart(2, "0")}-${String(todayObj.getDate()).padStart(2, "0")}`;

  const stats = [
    {
      name: t("dashboard.today_revenue") || "Today Revenue",
      settingKey: "showWidgetRevenue",
      value: data?.todayRevenue?.value || 0,
      isCurrency: true,
      change: data?.todayRevenue?.change || "0%",
      trend: data?.todayRevenue?.trend || "up",
      icon: DollarSign,
      gradient: "from-emerald-500 to-teal-400",
      comparisonLabel: t("dashboard.vs_daily_avg") || "vs Daily Avg",
      url: `/sales?from=${todayStr}&to=${todayStr}`,
    },
    {
      name: t("dashboard.today_sales") || "Today Sales",
      settingKey: "showWidgetTodaySales",
      value: data?.todaySales?.value || 0,
      isCurrency: false,
      change: t("dashboard.transactions") || "Transactions",
      trend: "stable",
      icon: TrendingUp,
      gradient: "from-cyan-500 to-blue-400",
      comparisonLabel: t("dashboard.completed_today") || "Completed Today",
      url: `/sales?from=${todayStr}&to=${todayStr}`,
    },
    {
      name: t("dashboard.today_shifts") || "Today Shifts",
      settingKey: "showWidgetTodayShifts",
      value: data?.todayShifts?.value || 0,
      isCurrency: false,
      change: t("dashboard.shifts") || "Shifts",
      trend: "stable",
      icon: Users,
      gradient: "from-violet-500 to-purple-400",
      comparisonLabel: t("dashboard.opened_today") || "Opened Today",
      url: "/reports",
    },
    {
      name: t("dashboard.pending_invoices") || "Pending Invoices",
      settingKey: "showWidgetInvoices",
      value: data?.pendingInvoices?.value || 0,
      isCurrency: false,
      change: data?.pendingInvoices?.change || "0%",
      trend: data?.pendingInvoices?.trend || "stable",
      icon: FileText,
      gradient: "from-blue-500 to-indigo-400",
      comparisonLabel: t("dashboard.active_files") || "of Active Files",
      url: "/sales",
    },
    {
      name: t("dashboard.low_stock") || "Low Stock Items",
      settingKey: "showWidgetLowStock",
      value: data?.lowStockCount?.value || 0,
      isCurrency: false,
      change: data?.lowStockCount?.change || "0%",
      trend: data?.lowStockCount?.trend || "up",
      icon: Package,
      gradient: "from-amber-500 to-orange-400",
      comparisonLabel: t("dashboard.of_catalog") || "of Catalog",
      url: "/inventory-insights",
    },
    {
      name: t("dashboard.expiring_soon") || "Expiring Soon",
      settingKey: "showWidgetExpiring",
      value: data?.expiringCount?.value || 0,
      isCurrency: false,
      change: t("dashboard.alerts") || "Alerts",
      trend: "stable",
      icon: History,
      gradient: "from-rose-500 to-pink-400",
      comparisonLabel: t("dashboard.critical_batches") || "Critical Batches",
      url: "/inventory-insights#expiration-watchlist",
    },
    {
      name: t("dashboard.new_customers") || "New Customers",
      settingKey: "showWidgetNewCustomers",
      value: data?.newCustomers?.value || 0,
      isCurrency: false,
      change: data?.newCustomers?.change || "0%",
      trend: data?.newCustomers?.trend || "up",
      icon: Users,
      gradient: "from-violet-500 to-purple-400",
      comparisonLabel: t("dashboard.growth") || "Growth",
      url: "/customers",
    },
  ].filter((stat) => settings[stat.settingKey] ?? true);

  return (
    <>
      {isCached && <SnapshotNotice savedAt={savedAt} isOnline={isOnline} />}
      <div
        ref={containerRef}
        className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3.5 sm:gap-4"
      >
        {stats.map((stat, index) => (
          <div
            key={stat.name}
            id={
              stat.name === (t("dashboard.today_revenue") || "Today Revenue")
                ? "stats-revenue"
                : stat.name ===
                    (t("dashboard.pending_invoices") || "Pending Invoices")
                  ? "stats-invoices"
                  : stat.name ===
                      (t("dashboard.low_stock") || "Low Stock Items")
                    ? "stats-inventory"
                    : stat.name ===
                        (t("dashboard.expiring_soon") || "Expiring Soon")
                      ? "stats-expiring"
                      : stat.name ===
                          (t("dashboard.new_customers") || "New Customers")
                        ? "stats-customers"
                        : undefined
            }
            onClick={() => stat.url && router.push(stat.url)}
            className={cn(
              "bg-card text-card-foreground rounded-xl p-4 sm:p-5 border border-border shadow-xs flex items-center gap-3 sm:gap-4 transition-all duration-200 hover:shadow-md hover:border-emerald-500/40 group cursor-pointer min-w-0",
              stat.name === (t("dashboard.expiring_soon") || "Expiring Soon") &&
                stat.value > 0 &&
                "border-rose-500/40 bg-rose-500/5",
            )}
          >
            <div
              className={cn(
                "p-3 sm:p-3.5 rounded-xl bg-linear-to-br text-white shadow-sm shrink-0 transition-transform duration-200 group-hover:scale-105",
                stat.gradient,
              )}
            >
              <stat.icon className="w-5 h-5 sm:w-6 sm:h-6" strokeWidth={2.5} />
            </div>

            <div className="flex flex-col min-w-0 flex-1">
              <p className="text-[12px] sm:text-[13px] font-semibold text-muted-foreground mb-0.5 truncate">
                {stat.name}
              </p>
              <h3 className="text-lg sm:text-[20px] xl:text-[22px] font-bold text-foreground tabular-nums tracking-tight truncate">
                {stat.isCurrency ? (
                  <AnimatedCounter
                    value={stat.value}
                    decimals={2}
                    prefix={isCurrencyBefore ? currencySymbol : ""}
                    suffix={!isCurrencyBefore ? currencySymbol : ""}
                    className="font-bold text-lg sm:text-[20px] xl:text-[22px] text-foreground font-sans tracking-tight truncate"
                  />
                ) : (
                  <AnimatedCounter
                    value={stat.value}
                    decimals={0}
                    className="font-bold text-lg sm:text-[20px] xl:text-[22px] text-foreground font-sans tracking-tight truncate"
                  />
                )}
              </h3>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
