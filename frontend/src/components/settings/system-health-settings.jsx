"use client";

import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Cpu,
  Database,
  HardDrive,
  Info,
  Layers,
  MemoryStick,
  RefreshCw,
  Search,
  Server,
  ShieldCheck,
  Trash2,
  Wifi,
  X,
  XCircle,
  Zap,
} from "lucide-react";
import { useMemo, useState } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import { useSettings } from "@/app/hooks/swr/useSettings";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { format } from "@/lib/date-utils";
import { cn } from "@/lib/utils";
import {
  FeatureLockedCard,
  SettingsCard,
} from "./settings-primitives";

const TONE_CLS = {
  emerald:
    "border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  blue: "border-blue-500/20 bg-blue-500/10 text-blue-700 dark:text-blue-400",
  cyan: "border-cyan-500/20 bg-cyan-500/10 text-cyan-700 dark:text-cyan-400",
  violet:
    "border-violet-500/20 bg-violet-500/10 text-violet-700 dark:text-violet-400",
  amber:
    "border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-400",
  rose: "border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-400",
  slate: "border-border bg-muted text-muted-foreground",
};

const BAR_CLS = {
  emerald: "bg-emerald-500",
  blue: "bg-blue-500",
  cyan: "bg-cyan-500",
  violet: "bg-violet-500",
  amber: "bg-amber-500",
  rose: "bg-rose-500",
  slate: "bg-slate-400 dark:bg-slate-500",
};

function MetricCard({
  icon: Icon,
  tone = "slate",
  label,
  value,
  sub,
  badge,
  progress,
}) {
  const pct =
    typeof progress === "number"
      ? Math.max(0, Math.min(100, Math.round(progress)))
      : null;

  return (
    <div
      className={cn(
        "flex flex-col justify-between gap-2 rounded-xl border border-border/80 bg-card p-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] dark:shadow-none",
      )}
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">
              {label}
            </span>
            {badge}
          </div>
          <p className="mt-1 truncate text-[19px] font-bold leading-tight tracking-tight text-foreground capitalize tabular-nums">
            {value ?? "—"}
          </p>
        </div>
        <span
          className={cn(
            "flex size-8 shrink-0 items-center justify-center rounded-lg border",
            TONE_CLS[tone] || TONE_CLS.slate,
          )}
        >
          <Icon className="size-4" aria-hidden="true" />
        </span>
      </div>
      {(pct !== null || sub) && (
        <div className="space-y-1">
          {pct !== null && (
            <div className="h-1 w-full overflow-hidden rounded-full bg-muted">
              <div
                className={cn(
                  "h-full rounded-full transition-all duration-500",
                  BAR_CLS[tone] || BAR_CLS.slate,
                )}
                style={{ width: `${pct}%` }}
              />
            </div>
          )}
          {sub && (
            <p className="truncate text-[11px] font-medium text-muted-foreground tabular-nums">
              {sub}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function TelemetryTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  let formattedTime = label;
  try {
    formattedTime = format(new Date(label), "PPpp");
  } catch {
    // keep raw label
  }
  return (
    <div className="rounded-lg border border-border bg-popover px-3 py-2 text-[11.5px] text-popover-foreground shadow-md">
      <p className="mb-1 font-medium text-muted-foreground">{formattedTime}</p>
      <div className="space-y-0.5">
        {payload.map((entry) => (
          <div
            key={entry.dataKey}
            className="flex items-center justify-between gap-4"
          >
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <span
                className="size-2 rounded-full"
                style={{ backgroundColor: entry.color }}
              />
              {entry.name}
            </span>
            <span className="font-semibold text-foreground tabular-nums">
              {typeof entry.value === "number"
                ? entry.value.toLocaleString(undefined, {
                    maximumFractionDigits: 2,
                  })
                : entry.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function ChartTile({ title, note, children }) {
  return (
    <div className="rounded-xl border border-border/70 bg-background/60 p-3.5 dark:bg-muted/20">
      <div className="mb-2.5 flex items-baseline justify-between gap-2">
        <p className="text-[12.5px] font-semibold text-foreground">{title}</p>
        {note && (
          <span className="text-[10.5px] font-medium text-muted-foreground">
            {note}
          </span>
        )}
      </div>
      <div className="h-[190px] w-full">{children}</div>
    </div>
  );
}

const CHART_GROUPS = [
  { id: "all", label: "All" },
  { id: "infra", label: "Infrastructure" },
  { id: "app", label: "Node & DB" },
  { id: "traffic", label: "Traffic" },
];

export function SystemHealthSettings({ platform = false }) {
  const [telemetryRange, setTelemetryRange] = useState(60); // 60 (1h), 720 (12h), 1440 (24h)
  const [chartGroup, setChartGroup] = useState("all");

  const { business, isLoading: isSettingsLoading } = useAppSettings();
  const isEssential = !platform && business?.subscription_tier === "Essential";

  const {
    useMaintenanceStats,
    optimizeDatabase,
    purgeCache,
    useTelemetryHistory,
  } = useSettings();
  const {
    data: response,
    isLoading,
    error,
    mutate,
    isValidating,
  } = useMaintenanceStats();
  const { data: telemetryResponse } = useTelemetryHistory(telemetryRange);

  const [isOptimizing, setIsOptimizing] = useState(false);
  const [isPurging, setIsPurging] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [optimizeLog, setOptimizeLog] = useState(null);

  const stats = response?.data || null;
  const telemetry = telemetryResponse?.data || [];
  // MySQL `Slow_queries` is a lifetime counter; derive per-sample growth.
  const telemetryChart = useMemo(
    () =>
      telemetry.map((point, index) => {
        const prev = index > 0 ? telemetry[index - 1] : null;
        const prevSlow = Number(prev?.slowQueries);
        const currentSlow = Number(point.slowQueries);
        const slowQueriesDelta =
          prev && Number.isFinite(prevSlow) && Number.isFinite(currentSlow)
            ? Math.max(0, currentSlow - prevSlow)
            : 0;
        return { ...point, slowQueriesDelta };
      }),
    [telemetry],
  );
  const showDots = telemetry.length <= 120;
  const system = stats?.system || {};
  const db = system?.db || {};
  const cache = system?.cache || {};
  const dbData = stats?.database || {};

  const ramUsed = system?.system?.ram?.used || 0;
  const ramTotal = system?.system?.ram?.total || 0;
  const ramPct = ramTotal > 0 ? Math.round((ramUsed / ramTotal) * 100) : null;
  const swapUsed = system?.system?.swap?.used || 0;
  const swapTotal = system?.system?.swap?.total || 0;
  const swapPct =
    swapTotal > 0 ? Math.round((swapUsed / swapTotal) * 100) : null;

  const handleOptimize = async () => {
    setIsOptimizing(true);
    setOptimizeLog(null);
    const res = await optimizeDatabase();
    if (res.success) {
      setOptimizeLog(res.data?.log || []);
      toast.success(
        `Optimized ${res.data?.optimizedCount} tables successfully!`,
      );
      mutate?.();
    } else {
      toast.error(res.error || "Database optimization failed");
      setOptimizeLog([{ table: "System", status: "failed", note: res.error }]);
    }
    setIsOptimizing(false);
  };

  const handlePurgeCache = async () => {
    setIsPurging(true);
    const res = await purgeCache();
    if (res.success) {
      toast.success(
        `Cache flushed — freed ${res.data?.before?.memoryUsed || "unknown"}`,
      );
      mutate?.();
    } else {
      toast.error(res.error || "Cache purge failed");
    }
    setIsPurging(false);
  };

  const formatSize = (bytes) => {
    if (!bytes) return "0 B";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / k ** i).toFixed(2))} ${sizes[i]}`;
  };

  const filteredTables = useMemo(
    () =>
      (dbData?.tables || []).filter((t) =>
        t.name?.toLowerCase().includes(searchTerm.toLowerCase()),
      ),
    [dbData?.tables, searchTerm],
  );

  // --- Error State ---
  if (error)
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-border bg-card p-10 text-center">
        <span className="mb-3 flex size-10 items-center justify-center rounded-xl border border-rose-500/25 bg-rose-500/10 text-rose-600 dark:text-rose-400">
          <AlertCircle className="size-5" />
        </span>
        <p className="text-[14px] font-semibold text-foreground">
          Failed to load health data
        </p>
        <p className="mt-1 max-w-sm text-[12px] text-muted-foreground">
          {error.message ||
            "Could not connect to the maintenance API. Check that the backend is running and you have permission."}
        </p>
        <Button
          variant="outline"
          size="sm"
          className="mt-4 h-8 gap-1.5"
          onClick={() => mutate?.()}
        >
          <RefreshCw className="size-3.5" /> Retry
        </Button>
      </div>
    );

  // --- Loading State ---
  if (isLoading || isSettingsLoading)
    return (
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          {["a", "b", "c", "d", "e", "f"].map((k) => (
            <div
              key={k}
              className="h-[92px] animate-skeleton-shimmer rounded-xl border border-border/50 bg-muted/60"
            />
          ))}
        </div>
        <div className="h-[260px] animate-skeleton-shimmer rounded-xl border border-border/50 bg-muted/60" />
      </div>
    );

  if (isEssential) {
    return (
      <div className="py-6 sm:py-10 animate-in fade-in slide-in-from-bottom-2 duration-500">
        <FeatureLockedCard
          title="Monitor system health & telemetry"
          description="Unlock deep database diagnostics, real-time infrastructure metrics, query analysis, and Redis cache management."
          currentPlan="Essential Plan"
          requiredPlan="Professional & Enterprise"
          highlights={[
            "CPU, memory & disk metrics",
            "Database table diagnostics",
            "Real-time traffic charts",
            "One-click cache purging",
          ]}
          tiers={[
            {
              name: "Professional",
              description:
                "Database table analysis and basic performance metrics enabled.",
            },
            {
              name: "Enterprise",
              badge: "Full suite",
              description:
                "Full telemetry dashboard, real-time query analysis, and cache purging.",
            },
          ]}
        />
      </div>
    );
  }

  const healthy = system.status === "healthy";
  const redisOnline = cache.status === "online";
  const showInfra = chartGroup === "all" || chartGroup === "infra";
  const showApp = chartGroup === "all" || chartGroup === "app";
  const showTraffic = chartGroup === "all" || chartGroup === "traffic";

  return (
    <div className="space-y-3.5 animate-in fade-in duration-300">
      {/* === Quick Ops Bar === */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-border/80 bg-card px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-2 text-[12px]">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-semibold",
              healthy
                ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                : "border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-400",
            )}
          >
            <span
              className={cn(
                "size-1.5 rounded-full",
                healthy ? "bg-emerald-500" : "bg-rose-500",
              )}
            />
            {healthy ? "All systems operational" : "System degraded"}
          </span>
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-medium",
              redisOnline
                ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                : "border-border bg-muted text-muted-foreground",
            )}
          >
            Redis: {redisOnline ? "Online" : "Offline"}
          </span>
          {db.version && (
            <span className="hidden rounded-md bg-muted px-2 py-0.5 font-mono text-[11px] font-medium text-muted-foreground sm:inline">
              {db.version}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => mutate?.()}
            disabled={isValidating}
            className="h-8 gap-1.5 rounded-lg border-border bg-background text-[12px]"
          >
            <RefreshCw
              className={cn("size-3.5", isValidating && "animate-spin")}
            />
            Refresh
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleOptimize}
            disabled={isOptimizing}
            className="h-8 gap-1.5 rounded-lg border-emerald-500/30 bg-emerald-500/10 text-[12px] font-semibold text-emerald-700 hover:bg-emerald-500/15 dark:text-emerald-400"
          >
            {isOptimizing ? (
              <RefreshCw className="size-3.5 animate-spin" />
            ) : (
              <Database className="size-3.5" />
            )}
            Optimize DB
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handlePurgeCache}
            disabled={isPurging || !redisOnline}
            className="h-8 gap-1.5 rounded-lg border-amber-500/30 bg-amber-500/10 text-[12px] font-semibold text-amber-700 hover:bg-amber-500/15 disabled:opacity-50 dark:text-amber-400"
          >
            {isPurging ? (
              <RefreshCw className="size-3.5 animate-spin" />
            ) : (
              <Trash2 className="size-3.5" />
            )}
            Purge Cache
          </Button>
        </div>
      </div>

      {/* === Maintenance Activity Log (if run) === */}
      {optimizeLog && (
        <SettingsCard
          title="Database Optimization Log"
          description={`${optimizeLog.filter((r) => r.status === "success").length} succeeded · ${optimizeLog.filter((r) => r.status === "failed").length} failed`}
          icon={Database}
          action={
            <button
              type="button"
              onClick={() => setOptimizeLog(null)}
              aria-label="Dismiss log"
              className="flex size-7 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="size-3.5" />
            </button>
          }
          bodyClassName="max-h-48 overflow-y-auto p-0 scrollbar-thin"
        >
          {optimizeLog.map((entry, i) => (
            <div
              key={`${entry.table}-${i}`}
              className="flex items-center gap-3 border-b border-border/50 px-4 py-2 text-[12px] last:border-0"
            >
              {entry.status === "success" ? (
                <CheckCircle2 className="size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <XCircle className="size-3.5 shrink-0 text-rose-600 dark:text-rose-400" />
              )}
              <span className="flex-1 truncate font-mono text-[11.5px] font-medium text-foreground">
                {entry.table}
              </span>
              <span
                className={cn(
                  "text-[11px]",
                  entry.status === "failed"
                    ? "text-rose-600 dark:text-rose-400"
                    : "text-muted-foreground",
                )}
              >
                {entry.note || entry.status}
              </span>
            </div>
          ))}
        </SettingsCard>
      )}

      {/* === Primary Core Metrics (6 compact tiles) === */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <MetricCard
          icon={ShieldCheck}
          tone={healthy ? "emerald" : "rose"}
          label="DB Status"
          value={healthy ? "Healthy" : "Unstable"}
          sub={`Uptime ${Math.floor((db.dbUptime || 0) / 3600)}h`}
        />
        <MetricCard
          icon={Activity}
          tone="blue"
          label="App Uptime"
          value={system.uptime}
          sub="Node.js process runtime"
        />
        <MetricCard
          icon={Wifi}
          tone="cyan"
          label="DB Connections"
          value={`${db.threadsConnected ?? "—"} active`}
          sub="Current open threads"
        />
        <MetricCard
          icon={Zap}
          tone={Number(db.slowQueries) > 0 ? "rose" : "emerald"}
          label="Slow Queries"
          value={db.slowQueries ?? "—"}
          sub={`${db.totalQueries?.toLocaleString() ?? "—"} total queries`}
        />
        <MetricCard
          icon={HardDrive}
          tone="violet"
          label="Database Size"
          value={formatSize(
            (dbData?.summary?.totalData || 0) +
              (dbData?.summary?.totalIndex || 0),
          )}
          sub={`Data ${formatSize(dbData?.summary?.totalData || 0)} · Index ${formatSize(dbData?.summary?.totalIndex || 0)}`}
        />
        <MetricCard
          icon={MemoryStick}
          tone="amber"
          label="App Memory"
          value={system.memory?.heapUsed}
          sub={`RSS ${system.memory?.rss || "—"}`}
        />
      </div>

      {/* === Host & Cache Strip (5 compact tiles) === */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <MetricCard
          icon={Server}
          tone={redisOnline ? "emerald" : "slate"}
          label="Redis Cache"
          value={cache.status || "offline"}
          sub={
            redisOnline
              ? `${cache.memoryUsed || "0 B"} · ${cache.keyCount ?? 0} keys`
              : "Start Redis for caching"
          }
        />
        <MetricCard
          icon={Cpu}
          tone="rose"
          label="CPU Load"
          value={
            system?.system?.load ? system.system.load[0].toFixed(2) : "N/A"
          }
          sub={system?.system?.load ? "1-minute load avg" : "OS unavailable"}
        />
        <MetricCard
          icon={MemoryStick}
          tone="blue"
          label="System RAM"
          value={ramTotal ? formatSize(ramUsed) : "N/A"}
          sub={
            ramPct !== null
              ? `${ramPct}% of ${formatSize(ramTotal)}`
              : "OS unavailable"
          }
          progress={ramPct}
        />
        <MetricCard
          icon={Layers}
          tone="amber"
          label="Swap Memory"
          value={system?.system?.swap ? formatSize(swapUsed) : "N/A"}
          sub={
            system?.system?.swap
              ? `${formatSize(swapTotal)} total`
              : "OS unavailable"
          }
          progress={swapPct}
        />
        <MetricCard
          icon={Activity}
          tone="cyan"
          label="Disk I/O Wait"
          value={
            system?.system?.io == null
              ? "N/A"
              : `${system.system.io.toFixed(1)}%`
          }
          sub={
            system?.system?.io == null ? "OS unavailable" : "Disk utilization"
          }
          progress={
            system?.system?.io == null ? undefined : Number(system.system.io)
          }
        />
      </div>

      {/* === Real-Time Telemetry Charts === */}
      <SettingsCard
        title="Real-Time Performance Telemetry"
        description="Historical CPU, memory, database saturation, and request throughput"
        icon={Activity}
        className="rounded-xl border-border/80"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-border/70 bg-muted/50 p-0.5 text-[11px] font-semibold">
              {CHART_GROUPS.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setChartGroup(g.id)}
                  className={cn(
                    "cursor-pointer rounded-md px-2 py-1 transition-colors",
                    chartGroup === g.id
                      ? "bg-background text-emerald-700 shadow-xs dark:text-emerald-400"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {g.label}
                </button>
              ))}
            </div>
            <div className="inline-flex rounded-lg border border-border/70 bg-muted/50 p-0.5 text-[11px] font-semibold">
              {[
                [60, "1h"],
                [720, "12h"],
                [1440, "24h"],
              ].map(([mins, label]) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => setTelemetryRange(mins)}
                  className={cn(
                    "cursor-pointer rounded-md px-2.5 py-1 transition-colors",
                    telemetryRange === mins
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        }
        bodyClassName="p-3.5"
      >
        {telemetry.length === 0 ? (
          <div className="flex h-44 flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-border px-6 text-center">
            {redisOnline ? (
              <p className="text-[12.5px] text-muted-foreground">
                Collecting telemetry — charts appear after the first 30s sample…
              </p>
            ) : (
              <>
                <p className="text-[13px] font-semibold text-foreground">
                  Telemetry unavailable — Redis is offline
                </p>
                <p className="text-[12px] text-muted-foreground">
                  Start Redis to enable historical performance charts and cache
                  purging.
                </p>
              </>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {showInfra && (
              <>
                <ChartTile title="CPU & I/O Utilization" note="1m load / IO %">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={telemetry}
                      margin={{ top: 4, right: 6, left: -22, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke="var(--border)"
                      />
                      <XAxis
                        dataKey="timestamp"
                        tickFormatter={(v) => format(new Date(v), "HH:mm")}
                        tick={{
                          fontSize: 10.5,
                          fill: "var(--muted-foreground)",
                        }}
                        axisLine={false}
                        tickLine={false}
                        minTickGap={30}
                      />
                      <YAxis
                        tick={{
                          fontSize: 10.5,
                          fill: "var(--muted-foreground)",
                        }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <RechartsTooltip content={<TelemetryTooltip />} />
                      <Legend wrapperStyle={{ fontSize: "11px" }} />
                      <Line
                        type="monotone"
                        dataKey="cpuLoad"
                        name="CPU Load (1m)"
                        stroke="#8b5cf6"
                        strokeWidth={2}
                        dot={showDots ? { r: 2 } : false}
                        activeDot={{ r: 4 }}
                      />
                      <Line
                        type="monotone"
                        dataKey="ioUtil"
                        name="IO Util %"
                        stroke="#06b6d4"
                        strokeWidth={2}
                        dot={showDots ? { r: 2 } : false}
                        activeDot={{ r: 4 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </ChartTile>

                <ChartTile title="System Memory" note="MB">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={telemetry}
                      margin={{ top: 4, right: 6, left: -22, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke="var(--border)"
                      />
                      <XAxis
                        dataKey="timestamp"
                        tickFormatter={(v) => format(new Date(v), "HH:mm")}
                        tick={{
                          fontSize: 10.5,
                          fill: "var(--muted-foreground)",
                        }}
                        axisLine={false}
                        tickLine={false}
                        minTickGap={30}
                      />
                      <YAxis
                        tick={{
                          fontSize: 10.5,
                          fill: "var(--muted-foreground)",
                        }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <RechartsTooltip content={<TelemetryTooltip />} />
                      <Legend wrapperStyle={{ fontSize: "11px" }} />
                      <Line
                        type="monotone"
                        dataKey="sysRam"
                        name="System RAM"
                        stroke="#ec4899"
                        strokeWidth={2}
                        dot={showDots ? { r: 2 } : false}
                        activeDot={{ r: 4 }}
                      />
                      <Line
                        type="monotone"
                        dataKey="sysSwap"
                        name="System Swap"
                        stroke="#f59e0b"
                        strokeWidth={2}
                        dot={showDots ? { r: 2 } : false}
                        activeDot={{ r: 4 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </ChartTile>
              </>
            )}

            {showApp && (
              <>
                <ChartTile title="Node.js App Memory" note="MB">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={telemetry}
                      margin={{ top: 4, right: 6, left: -22, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke="var(--border)"
                      />
                      <XAxis
                        dataKey="timestamp"
                        tickFormatter={(v) => format(new Date(v), "HH:mm")}
                        tick={{
                          fontSize: 10.5,
                          fill: "var(--muted-foreground)",
                        }}
                        axisLine={false}
                        tickLine={false}
                        minTickGap={30}
                      />
                      <YAxis
                        tick={{
                          fontSize: 10.5,
                          fill: "var(--muted-foreground)",
                        }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <RechartsTooltip content={<TelemetryTooltip />} />
                      <Legend wrapperStyle={{ fontSize: "11px" }} />
                      <Line
                        type="monotone"
                        dataKey="rss"
                        name="Process RSS"
                        stroke="#f59e0b"
                        strokeWidth={2}
                        dot={showDots ? { r: 2 } : false}
                        activeDot={{ r: 4 }}
                      />
                      <Line
                        type="monotone"
                        dataKey="heapUsed"
                        name="Process Heap"
                        stroke="#10b981"
                        strokeWidth={2}
                        dot={showDots ? { r: 2 } : false}
                        activeDot={{ r: 4 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </ChartTile>

                <ChartTile title="DB Connections & Slow Queries" note="per 30s">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={telemetryChart}
                      margin={{ top: 4, right: 6, left: -22, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke="var(--border)"
                      />
                      <XAxis
                        dataKey="timestamp"
                        tickFormatter={(v) => format(new Date(v), "HH:mm")}
                        tick={{
                          fontSize: 10.5,
                          fill: "var(--muted-foreground)",
                        }}
                        axisLine={false}
                        tickLine={false}
                        minTickGap={30}
                      />
                      <YAxis
                        tick={{
                          fontSize: 10.5,
                          fill: "var(--muted-foreground)",
                        }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <RechartsTooltip content={<TelemetryTooltip />} />
                      <Legend wrapperStyle={{ fontSize: "11px" }} />
                      <Line
                        type="stepAfter"
                        dataKey="threads"
                        name="Active Conn"
                        stroke="#3b82f6"
                        strokeWidth={2}
                        dot={showDots ? { r: 2 } : false}
                        activeDot={{ r: 4 }}
                      />
                      <Line
                        type="monotone"
                        dataKey="slowQueriesDelta"
                        name="Slow Queries / 30s"
                        stroke="#f43f5e"
                        strokeWidth={2}
                        dot={showDots ? { r: 2 } : false}
                        activeDot={{ r: 4 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </ChartTile>
              </>
            )}

            {showTraffic && (
              <>
                <ChartTile title="API Request Volume" note="Hits / 30s">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={telemetry}
                      margin={{ top: 4, right: 6, left: -22, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke="var(--border)"
                      />
                      <XAxis
                        dataKey="timestamp"
                        tickFormatter={(v) => format(new Date(v), "HH:mm")}
                        tick={{
                          fontSize: 10.5,
                          fill: "var(--muted-foreground)",
                        }}
                        axisLine={false}
                        tickLine={false}
                        minTickGap={30}
                      />
                      <YAxis
                        tick={{
                          fontSize: 10.5,
                          fill: "var(--muted-foreground)",
                        }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <RechartsTooltip content={<TelemetryTooltip />} />
                      <Legend wrapperStyle={{ fontSize: "11px" }} />
                      <Line
                        type="monotone"
                        dataKey="httpReqRate"
                        name="Req Rate"
                        stroke="#10b981"
                        strokeWidth={2}
                        dot={showDots ? { r: 2 } : false}
                        activeDot={{ r: 4 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </ChartTile>

                <ChartTile title="Network Throughput" note="KB / 30s">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={telemetry}
                      margin={{ top: 4, right: 6, left: -22, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke="var(--border)"
                      />
                      <XAxis
                        dataKey="timestamp"
                        tickFormatter={(v) => format(new Date(v), "HH:mm")}
                        tick={{
                          fontSize: 10.5,
                          fill: "var(--muted-foreground)",
                        }}
                        axisLine={false}
                        tickLine={false}
                        minTickGap={30}
                      />
                      <YAxis
                        tick={{
                          fontSize: 10.5,
                          fill: "var(--muted-foreground)",
                        }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <RechartsTooltip content={<TelemetryTooltip />} />
                      <Legend wrapperStyle={{ fontSize: "11px" }} />
                      <Line
                        type="monotone"
                        dataKey="dbInRate"
                        name="DB Ingress"
                        stroke="#3b82f6"
                        strokeWidth={2}
                        dot={showDots ? { r: 2 } : false}
                        activeDot={{ r: 4 }}
                      />
                      <Line
                        type="monotone"
                        dataKey="dbOutRate"
                        name="DB Egress"
                        stroke="#6366f1"
                        strokeWidth={2}
                        dot={showDots ? { r: 2 } : false}
                        activeDot={{ r: 4 }}
                      />
                      <Line
                        type="monotone"
                        dataKey="httpInRate"
                        name="HTTP In"
                        stroke="#ec4899"
                        strokeWidth={1.5}
                        strokeDasharray="5 5"
                        dot={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </ChartTile>
              </>
            )}
          </div>
        )}
      </SettingsCard>

      {/* === Table Analysis === */}
      <SettingsCard
        title="Table Analysis"
        description={`${filteredTables.length} of ${dbData?.tables?.length || 0} tables · ${dbData?.summary?.totalRows?.toLocaleString() || 0} total rows`}
        icon={Database}
        className="rounded-xl border-border/80"
        action={
          <div className="relative w-48 sm:w-60">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search tables…"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="h-8 rounded-lg border-border bg-background pl-8 pr-7 text-[12.5px]"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm("")}
                aria-label="Clear table search"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="size-3" />
              </button>
            )}
          </div>
        }
        bodyClassName="p-0"
      >
        <div className="max-h-[440px] overflow-auto scrollbar-thin">
          <table className="w-full min-w-[620px] text-left text-[12.5px]">
            <thead className="sticky top-0 z-10 border-b border-border/70 bg-muted/60 text-[10.5px] font-bold uppercase tracking-wider text-muted-foreground backdrop-blur-sm">
              <tr>
                <th className="px-4 py-2.5">Table Name</th>
                <th className="px-3 py-2.5 text-right">Rows</th>
                <th className="px-3 py-2.5 text-right">Data Size</th>
                <th className="px-3 py-2.5">Index Ratio</th>
                <th className="px-3 py-2.5">Engine</th>
                <th className="px-4 py-2.5 text-right">Last Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {filteredTables.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-10 text-center text-[12.5px] text-muted-foreground"
                  >
                    No tables match your search.
                  </td>
                </tr>
              ) : (
                filteredTables.map((table) => (
                  <tr
                    key={table.name}
                    className="transition-colors hover:bg-muted/35"
                  >
                    <td className="px-4 py-2 font-mono text-[12px] font-medium text-foreground">
                      {table.name}
                    </td>
                    <td className="px-3 py-2 text-right font-medium text-muted-foreground tabular-nums">
                      {Number(table.rows || 0).toLocaleString()}
                    </td>
                    <td className="px-3 py-2 text-right font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
                      {formatSize(table.dataSize)}
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-16 overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full bg-blue-500"
                            style={{
                              width: `${Math.min(100, (Number(table.indexSize) / (Number(table.dataSize) || 1)) * 100)}%`,
                            }}
                          />
                        </div>
                        <span className="text-[11px] text-muted-foreground tabular-nums">
                          {formatSize(table.indexSize)}
                        </span>
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      <Badge
                        variant="outline"
                        className="h-4.5 rounded border-border bg-muted/40 px-1.5 py-0 font-mono text-[10px] font-medium text-muted-foreground"
                      >
                        {table.engine}
                      </Badge>
                    </td>
                    <td className="px-4 py-2 text-right text-[11.5px] text-muted-foreground tabular-nums">
                      {table.lastUpdated
                        ? new Date(table.lastUpdated).toLocaleDateString()
                        : "—"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </SettingsCard>

      {/* === Footer Note === */}
      <div className="flex items-start gap-2 rounded-xl border border-blue-500/20 bg-blue-500/5 px-3.5 py-2.5 text-[11.5px] text-blue-700 dark:text-blue-400">
        <Info className="mt-0.5 size-3.5 shrink-0" />
        <p>
          Stats refresh every 30 seconds from the database engine. High-churn
          tables like <strong>audit_logs</strong> and <strong>sales</strong>{" "}
          benefit from periodic optimization. Redis must be online for telemetry
          charts and cache flushing.
        </p>
      </div>
    </div>
  );
}
