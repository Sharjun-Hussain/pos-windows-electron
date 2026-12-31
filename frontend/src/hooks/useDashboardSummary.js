"use client";

import { useOfflineDashboard } from "@/hooks/useOfflineDashboard";

// Local YYYY-MM-DD so the backend treats it as local midnight. toISOString()
// would shift to UTC (e.g. UTC+5:30 → previous day 18:30) and include sales
// from yesterday evening.
export function localToday() {
  const d = new Date();
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}

/** Today's KPI payload. Every widget shares one SWR request through its key. */
export function useDashboardSummary({ initialData, initialScope } = {}) {
  return useOfflineDashboard({
    report: "summary",
    period: localToday(),
    initialData,
    initialScope,
  });
}
