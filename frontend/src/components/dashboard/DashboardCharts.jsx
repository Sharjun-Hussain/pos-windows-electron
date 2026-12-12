"use client";

import {
  Calendar,
  Check,
  ChevronDown,
  Loader2,
  PieChart as PieIcon,
  TrendingUp,
} from "lucide-react";
import React, { useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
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
import { useCurrency } from "@/hooks/useCurrency";
import { useOfflineDashboard } from "@/hooks/useOfflineDashboard";
import { useTranslation } from "@/hooks/useTranslation";
import { cn } from "@/lib/utils";
import SnapshotNotice from "./SnapshotNotice";

const COLORS = ["#10b981", "#3b82f6", "#f59e0b", "#ef4444", "#8b5cf6"];

const CustomAreaTooltip = ({ active, payload, label, formatCurrency }) => {
  if (active && payload && payload.length) {
    const fullDate = payload[0]?.payload?.fullDate;
    return (
      <div className="bg-card/90 backdrop-blur-md border border-border/80 rounded-xl p-3 shadow-lg outline-none">
        <p className="text-[11px] font-bold text-muted-foreground mb-1">
          {fullDate ? `${fullDate} (${label})` : label}
        </p>
        <p className="text-[13px] font-semibold text-emerald-600 dark:text-emerald-400">
          {window.t ? window.t("dashboard_charts.revenue") : "Revenue"} :{" "}
          {formatCurrency(payload[0].value)}
        </p>
      </div>
    );
  }
  return null;
};

const CustomPieTooltip = ({ active, payload, formatCurrency }) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-card/80 backdrop-blur-md border border-border/50 rounded-xl p-3 shadow-lg outline-none flex items-center gap-2">
        <div
          className="w-2.5 h-2.5 rounded-full"
          style={{ backgroundColor: payload[0].payload.fill }}
        />
        <p className="text-[12px] font-semibold text-foreground">
          {payload[0].name} :{" "}
          <span className="font-bold">{formatCurrency(payload[0].value)}</span>
        </p>
      </div>
    );
  }
  return null;
};

export default function DashboardCharts({ initialData, initialScope } = {}) {
  const { formatCurrency } = useCurrency();
  const { t } = useTranslation();

  if (typeof window !== "undefined") {
    window.t = t;
  }

  const [days, setDays] = useState(7);
  const { data, isLoading, savedAt, isCached, isOnline } = useOfflineDashboard({
    report: "charts",
    period: days,
    initialData: days === 7 ? initialData : undefined,
    initialScope,
  });

  if (isCached && !data) return <SnapshotNotice isOnline={isOnline} />;

  if (isLoading && !data) {
    return (
      <div className="flex items-center justify-center h-[400px] bg-card rounded-xl border border-border">
        <Loader2 className="w-8 h-8 animate-spin text-emerald-500" />
      </div>
    );
  }

  return (
    <>
      {isCached && <SnapshotNotice savedAt={savedAt} isOnline={isOnline} />}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Revenue Trend Area Chart */}
        <div className="lg:col-span-2 bg-card rounded-xl p-6 border border-border shadow-xs">
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-emerald-100 dark:bg-emerald-500/20 rounded-lg">
                <TrendingUp className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-foreground">
                  {t("dashboard_charts.revenue_trend") || "Revenue Trend"}
                </h3>
                <p className="text-[11px] text-muted-foreground font-medium">
                  {t("dashboard_charts.last_days_performance")?.replace(
                    "{days}",
                    days,
                  ) || `Last ${days} days performance`}
                </p>
              </div>
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-semibold rounded-lg bg-background hover:bg-muted/60 border border-border/80 shadow-xs text-foreground transition-all duration-200 outline-none focus:ring-2 focus:ring-emerald-500/20 active:scale-95 group cursor-pointer"
                >
                  <Calendar className="w-3.5 h-3.5 text-emerald-500" />
                  <span>
                    {days === 7 &&
                      (t("dashboard_charts.last_7_days") || "Last 7 Days")}
                    {days === 14 && "Last 14 Days"}
                    {days === 30 &&
                      (t("dashboard_charts.last_30_days") || "Last 30 Days")}
                    {days === 60 && "Last 60 Days"}
                    {days === 90 && "Last 90 Days"}
                    {days === 180 && "Last 6 Months"}
                    {days === 365 && "Last 1 Year"}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-muted-foreground transition-transform duration-200 group-data-[state=open]:rotate-180" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                sideOffset={6}
                className="w-44 p-1 rounded-xl bg-popover/95 backdrop-blur-md border border-border shadow-lg animate-in fade-in-0 zoom-in-95"
              >
                {[
                  {
                    value: 7,
                    label: t("dashboard_charts.last_7_days") || "Last 7 Days",
                  },
                  { value: 14, label: "Last 14 Days" },
                  {
                    value: 30,
                    label: t("dashboard_charts.last_30_days") || "Last 30 Days",
                  },
                  { value: 60, label: "Last 60 Days" },
                  { value: 90, label: "Last 90 Days" },
                  { value: 180, label: "Last 6 Months" },
                  { value: 365, label: "Last 1 Year" },
                ].map((opt) => {
                  const isSelected = days === opt.value;
                  return (
                    <DropdownMenuItem
                      key={opt.value}
                      onClick={() => setDays(opt.value)}
                      className={cn(
                        "flex items-center justify-between px-2.5 py-1.5 text-xs font-medium rounded-lg cursor-pointer transition-colors",
                        isSelected
                          ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-semibold"
                          : "hover:bg-muted/80 text-foreground",
                      )}
                    >
                      <span>{opt.label}</span>
                      {isSelected && (
                        <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                      )}
                    </DropdownMenuItem>
                  );
                })}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data?.revenueHistory || []}>
                <defs>
                  <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.1} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="rgba(0,0,0,0.05)"
                />
                <XAxis
                  dataKey="date"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 10, fontWeight: 600 }}
                  dy={10}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 10, fontWeight: 600 }}
                  tickFormatter={(val) =>
                    formatCurrency(val, { compact: true })
                  }
                />
                <Tooltip
                  cursor={{
                    stroke: "hsl(var(--muted-foreground))",
                    strokeWidth: 1,
                    strokeDasharray: "4 4",
                  }}
                  content={
                    <CustomAreaTooltip formatCurrency={formatCurrency} />
                  }
                />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="#10b981"
                  strokeWidth={3}
                  fillOpacity={1}
                  fill="url(#colorRevenue)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Category Mix Pie Chart */}
        <div className="bg-card rounded-xl p-6 border border-border shadow-xs">
          <div className="flex items-center gap-3 mb-8">
            <div className="p-2 bg-blue-100 dark:bg-blue-500/20 rounded-lg">
              <PieIcon className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-foreground">
                {t("dashboard_charts.category_mix") || "Category Mix"}
              </h3>
              <p className="text-[11px] text-muted-foreground font-medium">
                {t("dashboard_charts.top_5_revenue") || "Top 5 revenue drivers"}
              </p>
            </div>
          </div>

          <div className="h-[300px] w-full relative">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data?.categoryMix || []}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {(data?.categoryMix || []).map((entry, index) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={COLORS[index % COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip
                  cursor={{ fill: "transparent" }}
                  content={<CustomPieTooltip formatCurrency={formatCurrency} />}
                />
                <Legend
                  verticalAlign="bottom"
                  align="center"
                  iconType="circle"
                  wrapperStyle={{
                    fontSize: "10px",
                    fontWeight: "600",
                    paddingTop: "20px",
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </>
  );
}
