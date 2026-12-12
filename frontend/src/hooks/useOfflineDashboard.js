"use client";

import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import useSWR from "swr";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { getBranchIdClient } from "@/lib/branch-cookie";
import { useSettingsStore } from "@/store/useSettingsStore";

// Keep financial snapshots separate by organization, user, branch and report period.
export function dashboardSnapshotKey(session, branchId, report, period) {
  const org = session?.user?.organization?.id || session?.user?.organization_id;
  const user = session?.user?.id;
  if (!org || !user) return null;
  return JSON.stringify([
    "dashboard-snapshot-v1",
    String(org),
    String(user),
    String(branchId || ""),
    report,
    String(period),
  ]);
}

export function useOfflineDashboard({
  report,
  period,
  initialData,
  initialScope,
}) {
  const { data: liveSession } = useSession();
  const localSession = useSettingsStore((s) => s.session);
  const isOnline = useOnlineStatus();
  const session = liveSession || (!isOnline ? localSession : null);
  const token = session?.user?.accessToken || session?.accessToken;
  const branchId = getBranchIdClient();
  const key = dashboardSnapshotKey(session, branchId, report, period);
  const [snapshot, setSnapshot] = useState(null);

  useEffect(() => {
    try {
      const saved = key && JSON.parse(localStorage.getItem(key) || "null");
      setSnapshot(saved?.data != null ? { ...saved, key } : null);
    } catch {
      setSnapshot(null);
    }
  }, [key]);

  const cached = snapshot?.key === key ? snapshot : null;
  const preloadKey =
    initialScope &&
    dashboardSnapshotKey(
      initialScope.session,
      initialScope.branchId,
      report,
      period,
    );
  const fallbackData =
    cached ||
    (isOnline && key && key === preloadKey && initialData != null
      ? { data: initialData, savedAt: initialScope.savedAt }
      : undefined);

  const result = useSWR(
    key && token ? key : null,
    async () => {
      // A reconnect revalidates this same key; offline mounts never issue a request.
      if (!navigator.onLine) return cached;
      const query = new URLSearchParams(
        report === "summary" ? { start_date: period } : { days: period },
      );
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/reports/dashboard/${report}?${query}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "x-branch-id": branchId,
          },
          cache: "no-store",
          signal: AbortSignal.timeout(10000),
        },
      );
      const body = await res.json();
      if (!res.ok || body.status !== "success")
        throw new Error(body.message || "Dashboard refresh failed");
      const fresh = { data: body.data, savedAt: new Date().toISOString() };
      try {
        localStorage.setItem(key, JSON.stringify(fresh));
      } catch {
        /* Storage may be full or disabled. */
      }
      setSnapshot({ ...fresh, key });
      return fresh;
    },
    {
      fallbackData,
      revalidateOnFocus: false,
      revalidateOnReconnect: true,
      isPaused: () => !isOnline,
      dedupingInterval: 5000,
      errorRetryCount: 2,
    },
  );

  return {
    data: result.data?.data,
    savedAt: result.data?.savedAt,
    isLoading: result.isLoading && isOnline,
    isCached: !isOnline || Boolean(result.error),
    isOnline,
  };
}
