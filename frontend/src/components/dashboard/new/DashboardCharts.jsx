"use client";

import { Check, ChevronDown } from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { useCurrency } from "@/hooks/useCurrency";
import { useTranslation } from "@/hooks/useTranslation";
import DashboardCard from "./DashboardCard";

const PERIODS = [
  { days: 7, key: "last_7_days", label: "Last 7 Days" },
  { days: 14, key: "last_14_days", label: "Last 14 Days" },
  { days: 30, key: "last_30_days", label: "Last 30 Days" },
  { days: 60, key: "last_60_days", label: "Last 60 Days" },
  { days: 90, key: "last_90_days", label: "Last 90 Days" },
  { days: 180, key: "last_6_months", label: "Last 6 Months" },
  { days: 365, key: "last_1_year", label: "Last 1 Year" },
];

const usePeriodLabel = (days) => {
  const { t } = useTranslation();
  const period = PERIODS.find((p) => p.days === days) || PERIODS[0];
  return t(`dashboard_charts.${period.key}`, period.label);
};

function RevenueTooltip({ active, payload, label, name, formatCurrency }) {
  if (!active || !payload?.length) return null;
  const fullDate = payload[0].payload?.fullDate;
  return (
    <div className="rounded-lg border border-border bg-popover px-3 py-2 text-sm text-popover-foreground shadow-md">
      <p className="text-muted-foreground">
        {fullDate ? `${label}, ${fullDate}` : label}
      </p>
      <p className="font-semibold tabular-nums">
        {name}: {formatCurrency(payload[0].value)}
      </p>
    </div>
  );
}

function Empty({ children }) {
  return (
    <div className="flex flex-1 items-center justify-center py-10 text-sm text-muted-foreground">
      {children}
    </div>
  );
}

export function RevenueTrend({
  data,
  isLoading,
  days,
  onDaysChange,
  className,
}) {
  const { t } = useTranslation();
  const { formatCurrency, formatNumber } = useCurrency();
  const periodLabel = usePeriodLabel(days);
  const history = data?.revenueHistory || [];
  const hasSales = history.some((day) => Number(day.revenue) > 0);

  return (
    <DashboardCard
      title={t("dashboard_charts.revenue_trend")}
      className={className}
      action={
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-2 rounded-lg border border-border px-3 text-sm font-medium text-foreground outline-none hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-emerald-500"
            >
              {periodLabel}
              <ChevronDown className="size-4 text-muted-foreground" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            {PERIODS.map((period) => (
              <DropdownMenuItem
                key={period.days}
                onClick={() => onDaysChange(period.days)}
                className="cursor-pointer justify-between"
              >
                {t(`dashboard_charts.${period.key}`, period.label)}
                {period.days === days && (
                  <Check className="size-4 text-emerald-600 dark:text-emerald-400" />
                )}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      }
    >
      <div className="flex h-56 w-full">
        {!data && isLoading ? (
          <Skeleton className="size-full" />
        ) : !hasSales ? (
          <Empty>{t("dashboard.no_sales_period")}</Empty>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={history}
              margin={{ top: 8, right: 12, bottom: 0, left: 0 }}
            >
              <defs>
                <linearGradient
                  id="dashboard-revenue"
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop offset="0%" stopColor="#10b981" stopOpacity={0.18} />
                  <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis
                dataKey="date"
                axisLine={false}
                tickLine={false}
                minTickGap={24}
                tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
                dy={8}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                width={48}
                tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
                tickFormatter={(value) =>
                  formatNumber(value, { compact: true })
                }
              />
              <Tooltip
                cursor={{
                  stroke: "var(--muted-foreground)",
                  strokeDasharray: "4 4",
                }}
                content={
                  <RevenueTooltip
                    name={t("dashboard_charts.revenue")}
                    formatCurrency={formatCurrency}
                  />
                }
              />
              <Area
                type="monotone"
                dataKey="revenue"
                stroke="#10b981"
                strokeWidth={2}
                fill="url(#dashboard-revenue)"
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </DashboardCard>
  );
}

/** Ranked bars: amounts are readable at a glance, which a donut can't offer. */
export function CategoryMix({ data, isLoading, days, className }) {
  const { t } = useTranslation();
  const { formatCurrency } = useCurrency();
  const periodLabel = usePeriodLabel(days);
  const categories = data?.categoryMix || [];
  const largest = Math.max(...categories.map((c) => Number(c.value) || 0), 0);

  return (
    <DashboardCard
      title={t("dashboard_charts.top_5_revenue")}
      description={periodLabel}
      className={className}
    >
      {!data && isLoading ? (
        <Skeleton className="h-40 w-full" />
      ) : largest <= 0 ? (
        <Empty>{t("dashboard.no_sales_period")}</Empty>
      ) : (
        <ul className="space-y-2">
          {categories.map((category) => (
            <li key={category.name}>
              <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
                <span className="truncate text-foreground">
                  {category.name}
                </span>
                <span className="shrink-0 font-medium text-foreground tabular-nums">
                  {formatCurrency(category.value)}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-emerald-500"
                  style={{
                    width: `${Math.max(0, (Number(category.value) / largest) * 100)}%`,
                  }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </DashboardCard>
  );
}
