"use client";

import { useState } from "react";
import { useSettings } from "@/app/hooks/swr/useSettings";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { useDashboardSummary } from "@/hooks/useDashboardSummary";
import { useOfflineDashboard } from "@/hooks/useOfflineDashboard";
import { cn } from "@/lib/utils";
import SnapshotNotice from "../SnapshotNotice";
import AttentionList from "./AttentionList";
import { CategoryMix, RevenueTrend } from "./DashboardCharts";
import TodayCard from "./TodayCard";

const TODAY_WIDGETS = [
  "showWidgetRevenue",
  "showWidgetTodaySales",
  "showWidgetTodayShifts",
  "showWidgetNewCustomers",
];
const ATTENTION_WIDGETS = [
  "showWidgetExpiring",
  "showWidgetInvoices",
  "showWidgetLowStock",
];

/**
 * Retail overview: how today is going, then what needs action. Sections the
 * user switched off in Settings give their space to their neighbour.
 */
export default function StoreOverview({
  summaryData,
  chartsData,
  initialScope,
}) {
  const { pos } = useAppSettings();
  const { useModularSettings } = useSettings();
  const { data: posSettings } = useModularSettings("pos");
  const settings = posSettings?.data || {};
  const anyOn = (keys) => keys.some((key) => settings[key] ?? true);

  const [days, setDays] = useState(7);
  const preload = { initialData: summaryData, initialScope };
  const summary = useDashboardSummary(preload);
  const charts = useOfflineDashboard({
    report: "charts",
    period: days,
    initialData: days === 7 ? chartsData : undefined,
    initialScope,
  });

  const showToday = anyOn(TODAY_WIDGETS);
  const showAttention = anyOn(ATTENTION_WIDGETS);
  const showCharts = pos?.showCharts !== false;
  const stale = summary.isCached
    ? summary
    : showCharts && charts.isCached
      ? charts
      : null;

  return (
    <div>
      {stale && (
        <SnapshotNotice savedAt={stale.savedAt} isOnline={stale.isOnline} />
      )}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {showToday && (
          <TodayCard
            settings={settings}
            className={cn(!showCharts && !showAttention && "lg:col-span-3")}
            {...preload}
          />
        )}
        {showCharts && (
          <RevenueTrend
            data={charts.data}
            isLoading={charts.isLoading}
            days={days}
            onDaysChange={setDays}
            className={showToday ? "lg:col-span-2" : "lg:col-span-3"}
          />
        )}
        {showAttention && (
          <AttentionList
            settings={settings}
            className={cn(
              (showCharts || showToday) && "lg:col-span-2",
              !showCharts && !showToday && "lg:col-span-3",
            )}
            {...preload}
          />
        )}
        {showCharts && (
          <CategoryMix
            data={charts.data}
            isLoading={charts.isLoading}
            days={days}
            className={cn(!showAttention && "lg:col-span-3")}
          />
        )}
      </div>
    </div>
  );
}
