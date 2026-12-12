// Server-side dashboard data preload. Imported only by server components.
// Returns a fresh copy of the summary + charts payloads so the client widgets
// can render instantly as SWR fallbackData; widgets still do their own
// client-side fetch on mount for ticks/accuracy.
const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || "";

// The preload is only a first-paint optimisation — the client widgets (StatsGrid,
// DashboardCharts) already SWR-fetch both payloads on mount. So a slow backend
// must never hold the route render hostage: cap it and let the client fill in.
const PRELOAD_TIMEOUT_MS = 1500;

async function getJson(url, headers) {
  const res = await fetch(url, {
    headers,
    cache: "no-store",
    signal: AbortSignal.timeout(PRELOAD_TIMEOUT_MS),
  });
  if (!res.ok) return null;
  const body = await res.json();
  return body?.status === "success" ? body.data : null;
}

export async function getDashboardData({ token, branchId }) {
  if (!token || !API_BASE) return null;
  const today = new Date();
  const startDate = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0"),
  ].join("-");

  const headers = {
    Authorization: `Bearer ${token}`,
    "x-branch-id": branchId || "",
  };

  try {
    // Settled individually: one slow/timeout endpoint must not discard the other.
    const [summary, charts] = await Promise.allSettled([
      getJson(`${API_BASE}/reports/dashboard/summary?start_date=${startDate}`, headers),
      getJson(`${API_BASE}/reports/dashboard/charts?days=7`, headers),
    ]);
    return {
      summary: summary.status === "fulfilled" ? summary.value : null,
      charts: charts.status === "fulfilled" ? charts.value : null,
    };
  } catch (err) {
    console.error("[dashboard-data] Preload failed (client widgets will fetch instead):", err);
    return null;
  }
}