"use client";

import {
  Activity,
  AlertCircle,
  ArrowUpCircle,
  CheckCircle2,
  Cpu,
  Database,
  HardDrive,
  Info,
  Layers,
  Lock,
  MemoryStick,
  RefreshCw,
  Search,
  Server,
  ShieldCheck,
  Trash2,
  Wifi,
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
  fieldLabelCls,
  hintCls,
  inputCls,
  SectionHeading,
  SettingsCard,
  sectionHeadingCls,
  settingsCardCls,
} from "./settings-primitives";

function HudCard({ icon: Icon, color, label, value, sub, rightElement }) {
  const gradients = {
    emerald: "from-emerald-500 to-teal-400",
    blue: "from-blue-500 to-indigo-400",
    violet: "from-violet-500 to-purple-400",
    amber: "from-amber-500 to-orange-400",
    rose: "from-rose-500 to-pink-400",
    cyan: "from-cyan-500 to-sky-400",
    slate: "from-gray-500 to-gray-400",
  };
  return (
    <div
      className={cn(
        settingsCardCls,
        "p-4 sm:p-5 flex items-center justify-between gap-4",
      )}
    >
      <div className="flex items-center gap-4 min-w-0">
        <div
          className={`p-3 rounded-lg bg-linear-to-br ${gradients[color]} text-white shrink-0`}
        >
          <Icon className="w-5 h-5 shadow-sm" />
        </div>
        <div className="flex flex-col min-w-0">
          <p className={cn(sectionHeadingCls, "truncate")}>{label}</p>
          <h3 className="text-2xl font-semibold text-foreground capitalize truncate">
            {value ?? "—"}
          </h3>
          {sub && <p className={cn(hintCls, "mt-0.5 truncate")}>{sub}</p>}
        </div>
      </div>
      {rightElement && <div className="shrink-0">{rightElement}</div>}
    </div>
  );
}

export function SystemHealthSettings() {
  const [telemetryRange, setTelemetryRange] = useState(60); // minutes: 60 (1h), 720 (12h), 1440 (24h)

  const { business, isLoading: isSettingsLoading } = useAppSettings();
  const isEssential = business?.subscription_tier === "Essential";

  const {
    useMaintenanceStats,
    optimizeDatabase,
    purgeCache,
    useTelemetryHistory,
  } = useSettings();
  const { data: response, isLoading, error } = useMaintenanceStats();
  const { data: telemetryResponse } = useTelemetryHistory(telemetryRange);

  const [isOptimizing, setIsOptimizing] = useState(false);
  const [isPurging, setIsPurging] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [optimizeLog, setOptimizeLog] = useState(null);

  const stats = response?.data || null;
  const telemetry = telemetryResponse?.data || [];
  // MySQL `Slow_queries` is a lifetime counter, so plotting the raw value draws a
  // flat line that never comes down. Derive the per-sample growth so the chart
  // reflects current slow-query activity instead of the total since boot.
  const telemetryChart = useMemo(
    () =>
      telemetry.map((point, index) => {
        const prev = index > 0 ? telemetry[index - 1] : null;
        const prevSlow = Number(prev?.slowQueries);
        const currentSlow = Number(point.slowQueries);
        const slowQueriesDelta =
          prev && Number.isFinite(prevSlow) && Number.isFinite(currentSlow)
            ? Math.max(0, currentSlow - prevSlow) // clamp counter resets
            : 0;
        return { ...point, slowQueriesDelta };
      }),
    [telemetry],
  );
  // At 30s sampling a 24h range is ~2,880 points — dots become visual noise.
  const showDots = telemetry.length <= 120;
  const system = stats?.system || {};
  const db = system?.db || {};
  const cache = system?.cache || {};
  const dbData = stats?.database || {};

  const handleOptimize = async () => {
    setIsOptimizing(true);
    setOptimizeLog(null);
    const res = await optimizeDatabase();
    if (res.success) {
      setOptimizeLog(res.data?.log || []);
      toast.success(
        `Optimized ${res.data?.optimizedCount} tables successfully!`,
      );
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

  const filteredTables = (dbData?.tables || []).filter((t) =>
    t.name?.toLowerCase().includes(searchTerm.toLowerCase()),
  );

  // --- Error State ---
  if (error)
    return (
      <div className="flex flex-col items-center justify-center p-12 gap-3 text-center">
        <AlertCircle className="w-8 h-8 text-rose-500" />
        <p className="text-sm font-medium text-gray-900 dark:text-white">
          Failed to load health data
        </p>
        <p className={cn(hintCls, "max-w-sm")}>
          {error.message ||
            "Could not connect to the maintenance API. Check that the backend is running and you have permission."}
        </p>
      </div>
    );

  // --- Loading State ---
  if (isLoading || isSettingsLoading)
    return (
      <div className="flex flex-col items-center justify-center p-12 gap-3">
        <RefreshCw className="w-8 h-8 animate-spin text-emerald-500/50" />
        <p className="text-[13px] font-medium text-gray-500 dark:text-gray-400">
          Scanning system health...
        </p>
      </div>
    );

  if (isEssential) {
    return (
      <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-500">
        {/* Feature Status Banner */}
        <SettingsCard
          className="border-amber-200 bg-amber-50/20 mb-6"
          bodyClassName="p-0"
        >
          <div className="h-1 bg-amber-500 w-full" />
          <div className="p-8 flex flex-col items-center text-center space-y-4">
            <div className="p-3 bg-amber-100 rounded-full">
              <Lock className="w-6 h-6 text-amber-600" />
            </div>
            <div className="space-y-2">
              <h2 className="text-lg font-semibold text-gray-900 leading-tight">
                Maintenance Suite Restricted
              </h2>
              <p className={cn(hintCls, "max-w-sm mx-auto leading-relaxed")}>
                Your organization is on the{" "}
                <span className="font-semibold text-amber-700 underline decoration-amber-300">
                  Essential Plan
                </span>
                . Deep database optimization and real-time telemetry are
                available on higher-tier plans.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full max-w-xl pt-2">
              <div
                className={cn(
                  settingsCardCls,
                  "p-4 flex items-start gap-3 text-left",
                )}
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <div className="text-[12.5px] font-semibold text-gray-900 leading-none">
                    Professional
                  </div>
                  <p className={cn(hintCls, "mt-1.5 leading-tight")}>
                    Database table analysis and basic performance metrics
                    enabled.
                  </p>
                </div>
              </div>
              <div
                className={cn(
                  settingsCardCls,
                  "p-4 flex items-start gap-3 text-left",
                )}
              >
                <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                <div>
                  <div className="text-[12.5px] font-semibold text-gray-900 leading-none">
                    Enterprise
                  </div>
                  <p className={cn(hintCls, "mt-1.5 leading-tight")}>
                    Full telemetry dashboard, real-time query analysis, and
                    cache purging.
                  </p>
                </div>
              </div>
            </div>

            <div className="pt-4">
              <Button
                size="sm"
                className="h-10 px-6 rounded-md bg-amber-600 hover:bg-amber-700 text-white shadow-lg shadow-amber-600/20 text-[13px] font-semibold transition-all active:scale-95"
                onClick={() =>
                  (window.location.href = "/settings?tab=subscription")
                }
              >
                <ArrowUpCircle className="w-4 h-4 mr-2" /> Upgrade Plan
              </Button>
            </div>
          </div>
        </SettingsCard>

        {/* Blurred/Disabled Background Preview */}
        <div className="opacity-40 grayscale pointer-events-none select-none space-y-4 filter blur-[1px]">
          <div className="grid grid-cols-1 lg:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className={cn(settingsCardCls, "h-24")} />
            ))}
          </div>
          <div className={cn(settingsCardCls, "h-64")} />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* === ROW 0: Maintenance Config === */}

      {/* === ROW 1: System HUD === */}
      <div className="grid grid-cols-1 lg:grid-cols-2 lg:grid-cols-3 gap-4">
        <HudCard
          icon={ShieldCheck}
          color="emerald"
          label="DB Status"
          value={system.status === "healthy" ? "Healthy" : "Unstable"}
        />
        <HudCard
          icon={Activity}
          color="blue"
          label="Uptime"
          value={system.uptime}
        />
        <HudCard
          icon={Wifi}
          color="cyan"
          label="Connections"
          value={`${db.threadsConnected ?? "—"} active`}
        />
        <HudCard
          icon={Zap}
          color="rose"
          label="Slow Queries"
          value={db.slowQueries ?? "—"}
          sub={`${db.totalQueries?.toLocaleString() ?? "—"} total`}
        />
        <HudCard
          icon={HardDrive}
          color="violet"
          label="DB Size"
          value={formatSize(
            (dbData?.summary?.totalData || 0) +
              (dbData?.summary?.totalIndex || 0),
          )}
        />
        <HudCard
          icon={MemoryStick}
          color="amber"
          label="App Memory"
          value={system.memory?.heapUsed}
          sub={`RSS ${system.memory?.rss}`}
        />
      </div>

      {/* === ROW 2: Cache HUD === */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <HudCard
          icon={Server}
          color={cache.status === "online" ? "emerald" : "slate"}
          label="Redis Status"
          value={cache.status || "offline"}
          rightElement={
            <Badge
              variant="outline"
              className={`text-[10px] px-2 py-0.5 ${cache.status === "online" ? "border-emerald-200/60 text-emerald-700 bg-emerald-50 dark:border-emerald-500/30 dark:text-emerald-400 dark:bg-emerald-500/10" : "border-gray-200/80 text-gray-500 bg-gray-50 dark:border-white/[0.08] dark:bg-white/[0.03]"}`}
            >
              {cache.status === "online" ? "Connected" : "Offline"}
            </Badge>
          }
        />
        <HudCard
          icon={Database}
          color="cyan"
          label="Cache Memory"
          value={cache.memoryUsed || "—"}
          sub={`${cache.keyCount ?? 0} keys stored`}
        />
        <HudCard
          icon={Wifi}
          color="violet"
          label="DB Engine"
          value={db.version || "—"}
          sub={`Uptime ${Math.floor((db.dbUptime || 0) / 3600)}h`}
        />
      </div>

      {/* === ROW 2.1: System Detailed HUD === */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        <HudCard
          icon={Cpu}
          color="rose"
          label="System CPU"
          value={
            system?.system?.load ? `${system.system.load[0].toFixed(2)}` : "N/A"
          }
          sub={system?.system?.load ? "1m Load Avg" : "Unavailable on this OS"}
        />
        <HudCard
          icon={MemoryStick}
          color="blue"
          label="System RAM"
          value={formatSize(system?.system?.ram?.used || 0)}
          sub={`${Math.round(((system?.system?.ram?.used || 0) / (system?.system?.ram?.total || 1)) * 100)}% Used`}
        />
        <HudCard
          icon={Layers}
          color="amber"
          label="Swap Memory"
          value={
            system?.system?.swap
              ? formatSize(system.system.swap.used || 0)
              : "N/A"
          }
          sub={
            system?.system?.swap
              ? `${formatSize(system.system.swap.total || 0)} Total`
              : "Unavailable on this OS"
          }
        />
        <HudCard
          icon={Activity}
          color="cyan"
          label="I/O Wait"
          value={
            system?.system?.io == null
              ? "N/A"
              : `${system.system.io.toFixed(1)}%`
          }
          sub={
            system?.system?.io == null
              ? "Unavailable on this OS"
              : "Disk Utilization"
          }
        />
      </div>

      {/* === ROW 2.5: Telemetry Charts === */}
      <SettingsCard
        title="Real-Time Performance Telemetry"
        description="Historical load, connection traffic, and query saturation"
        action={
          <div className="flex bg-gray-100 dark:bg-white/[0.05] rounded-md p-1">
            <button
              onClick={() => setTelemetryRange(60)}
              className={`px-3 py-1 text-[11px] font-medium rounded-md transition-all ${telemetryRange === 60 ? "bg-white dark:bg-white/[0.07] shadow-sm text-gray-900 dark:text-gray-100" : "text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100"}`}
            >
              1h
            </button>
            <button
              onClick={() => setTelemetryRange(720)}
              className={`px-3 py-1 text-[11px] font-medium rounded-md transition-all ${telemetryRange === 720 ? "bg-white dark:bg-white/[0.07] shadow-sm text-gray-900 dark:text-gray-100" : "text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100"}`}
            >
              12h
            </button>
            <button
              onClick={() => setTelemetryRange(1440)}
              className={`px-3 py-1 text-[11px] font-medium rounded-md transition-all ${telemetryRange === 1440 ? "bg-white dark:bg-white/[0.07] shadow-sm text-gray-900 dark:text-gray-100" : "text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100"}`}
            >
              24h
            </button>
          </div>
        }
      >
        {telemetry.length === 0 ? (
          <div className="h-48 flex flex-col gap-1.5 items-center justify-center border border-dashed border-gray-200/80 dark:border-white/[0.08] rounded-md text-center px-6">
            {cache.status === "online" ? (
              <p className={hintCls}>
                Collecting telemetry — charts appear after the first 30s
                sample...
              </p>
            ) : (
              <>
                <p className={fieldLabelCls}>
                  Telemetry unavailable — Redis is offline
                </p>
                <p className={hintCls}>
                  Start Redis to enable performance charts and cache purge.
                </p>
              </>
            )}
          </div>
        ) : (
          <div className="space-y-12">
            {/* --- Group A: System Resources --- */}
            <div>
              <div className="flex items-center gap-2 mb-6">
                <Server className="w-4 h-4 text-gray-400 dark:text-gray-500" />
                <SectionHeading>System Infrastructure Metrics</SectionHeading>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="h-56">
                  <p className={cn(fieldLabelCls, "mb-4")}>
                    CPU & IO Utilization
                  </p>
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={telemetry}
                      margin={{ top: 0, right: 0, left: -20, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke="rgba(200,200,200,0.1)"
                      />
                      <XAxis
                        dataKey="timestamp"
                        tickFormatter={(v) => format(new Date(v), "HH:mm")}
                        tick={{ fontSize: 10 }}
                        axisLine={false}
                        tickLine={false}
                        minTickGap={30}
                      />
                      <YAxis
                        tick={{ fontSize: 10 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <RechartsTooltip
                        contentStyle={{
                          borderRadius: "8px",
                          border: "none",
                          boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)",
                        }}
                        labelFormatter={(v) => format(new Date(v), "PPpp")}
                      />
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
                </div>
                <div className="h-56">
                  <p className={cn(fieldLabelCls, "mb-4")}>
                    Total System Memory (MB)
                  </p>
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={telemetry}
                      margin={{ top: 0, right: 0, left: -20, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke="rgba(200,200,200,0.1)"
                      />
                      <XAxis
                        dataKey="timestamp"
                        tickFormatter={(v) => format(new Date(v), "HH:mm")}
                        tick={{ fontSize: 10 }}
                        axisLine={false}
                        tickLine={false}
                        minTickGap={30}
                      />
                      <YAxis
                        tick={{ fontSize: 10 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <RechartsTooltip
                        contentStyle={{
                          borderRadius: "8px",
                          border: "none",
                          boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)",
                        }}
                        labelFormatter={(v) => format(new Date(v), "PPpp")}
                      />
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
                </div>
              </div>
            </div>

            <hr className="border-gray-100 dark:border-white/[0.06]" />

            {/* --- Group B: Application Performance --- */}
            <div>
              <div className="flex items-center gap-2 mb-6">
                <Activity className="w-4 h-4 text-gray-400 dark:text-gray-500" />
                <SectionHeading>Node.js & Database Analytics</SectionHeading>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="h-56">
                  <p className={cn(fieldLabelCls, "mb-4")}>
                    App Memory Saturation (MB)
                  </p>
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={telemetry}
                      margin={{ top: 0, right: 0, left: -20, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke="rgba(200,200,200,0.1)"
                      />
                      <XAxis
                        dataKey="timestamp"
                        tickFormatter={(v) => format(new Date(v), "HH:mm")}
                        tick={{ fontSize: 10 }}
                        axisLine={false}
                        tickLine={false}
                        minTickGap={30}
                      />
                      <YAxis
                        tick={{ fontSize: 10 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <RechartsTooltip
                        contentStyle={{
                          borderRadius: "8px",
                          border: "none",
                          boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)",
                        }}
                        labelFormatter={(v) => format(new Date(v), "PPpp")}
                      />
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
                </div>
                <div className="h-56">
                  <p className={cn(fieldLabelCls, "mb-4")}>
                    DB Connections &amp; Slow Query Activity
                  </p>
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={telemetryChart}
                      margin={{ top: 0, right: 0, left: -20, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke="rgba(200,200,200,0.1)"
                      />
                      <XAxis
                        dataKey="timestamp"
                        tickFormatter={(v) => format(new Date(v), "HH:mm")}
                        tick={{ fontSize: 10 }}
                        axisLine={false}
                        tickLine={false}
                        minTickGap={30}
                      />
                      <YAxis
                        tick={{ fontSize: 10 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <RechartsTooltip
                        contentStyle={{
                          borderRadius: "8px",
                          border: "none",
                          boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)",
                        }}
                        labelFormatter={(v) => format(new Date(v), "PPpp")}
                      />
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
                </div>
              </div>
            </div>

            <hr className="border-gray-100 dark:border-white/[0.06]" />

            {/* --- Group C: Traffic & Throughput Analysis --- */}
            <div>
              <div className="flex items-center gap-2 mb-6">
                <Wifi className="w-4 h-4 text-gray-400 dark:text-gray-500" />
                <SectionHeading>Traffic & Throughput Analysis</SectionHeading>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="h-56">
                  <p className={cn(fieldLabelCls, "mb-4")}>
                    API Request Volume (Hits/30s)
                  </p>
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={telemetry}
                      margin={{ top: 0, right: 0, left: -20, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke="rgba(200,200,200,0.1)"
                      />
                      <XAxis
                        dataKey="timestamp"
                        tickFormatter={(v) => format(new Date(v), "HH:mm")}
                        tick={{ fontSize: 10 }}
                        axisLine={false}
                        tickLine={false}
                        minTickGap={30}
                      />
                      <YAxis
                        tick={{ fontSize: 10 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <RechartsTooltip
                        contentStyle={{
                          borderRadius: "8px",
                          border: "none",
                          boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)",
                        }}
                        labelFormatter={(v) => format(new Date(v), "PPpp")}
                      />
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
                </div>
                <div className="h-56">
                  <p className={cn(fieldLabelCls, "mb-4")}>
                    Network Throughput (KB/30s)
                  </p>
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={telemetry}
                      margin={{ top: 0, right: 0, left: -20, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke="rgba(200,200,200,0.1)"
                      />
                      <XAxis
                        dataKey="timestamp"
                        tickFormatter={(v) => format(new Date(v), "HH:mm")}
                        tick={{ fontSize: 10 }}
                        axisLine={false}
                        tickLine={false}
                        minTickGap={30}
                      />
                      <YAxis
                        tick={{ fontSize: 10 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <RechartsTooltip
                        contentStyle={{
                          borderRadius: "8px",
                          border: "none",
                          boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)",
                        }}
                        labelFormatter={(v) => format(new Date(v), "PPpp")}
                      />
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
                        strokeWidth={1}
                        strokeDasharray="5 5"
                        dot={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </div>
        )}
      </SettingsCard>

      {/* === ROW 3: Action Buttons === */}
      <div className="flex flex-col sm:flex-row gap-3">
        <Button
          variant="outline"
          className="flex-1 h-16 bg-white dark:bg-[#1a1b1e] border-gray-200/80 dark:border-white/[0.07] hover:border-emerald-500 dark:hover:border-emerald-500 transition-all group rounded-md"
          onClick={handleOptimize}
          disabled={isOptimizing}
        >
          <div className="flex items-center gap-3 w-full px-1">
            <div className="p-2 bg-emerald-50 dark:bg-emerald-500/10 rounded-md group-hover:bg-emerald-100 transition-colors">
              {isOptimizing ? (
                <RefreshCw className="w-4 h-4 animate-spin text-emerald-600" />
              ) : (
                <Database className="w-4 h-4 text-emerald-600" />
              )}
            </div>
            <div className="text-left">
              <p className="text-[13px] font-semibold text-gray-900 dark:text-gray-100">
                Optimize Database
              </p>
              <p className={hintCls}>Defragment tables & rebuild indexes</p>
            </div>
          </div>
        </Button>

        <Button
          variant="outline"
          className="flex-1 h-16 bg-white dark:bg-[#1a1b1e] border-gray-200/80 dark:border-white/[0.07] hover:border-amber-500 dark:hover:border-amber-500 transition-all group rounded-md"
          onClick={handlePurgeCache}
          disabled={isPurging || cache.status !== "online"}
        >
          <div className="flex items-center gap-3 w-full px-1">
            <div className="p-2 bg-amber-50 dark:bg-amber-500/10 rounded-md group-hover:bg-amber-100 transition-colors">
              {isPurging ? (
                <RefreshCw className="w-4 h-4 animate-spin text-amber-600" />
              ) : (
                <Trash2 className="w-4 h-4 text-amber-600" />
              )}
            </div>
            <div className="text-left">
              <p className="text-[13px] font-semibold text-gray-900 dark:text-gray-100">
                Purge Redis Cache
              </p>
              <p className={hintCls}>
                {cache.status === "online"
                  ? `${cache.keyCount ?? 0} keys · ${cache.memoryUsed ?? "—"} in use`
                  : "Redis is offline — start it to enable purge"}
              </p>
            </div>
          </div>
        </Button>
      </div>

      {/* === ROW 4: Maintenance Activity Log === */}
      {optimizeLog && (
        <SettingsCard
          title="Maintenance Activity Log"
          description={
            <>
              {optimizeLog.filter((r) => r.status === "success").length}{" "}
              succeeded ·{" "}
              {optimizeLog.filter((r) => r.status === "failed").length} failed
            </>
          }
          bodyClassName="p-0 max-h-48 overflow-y-auto"
        >
          {optimizeLog.map((entry, i) => (
            <div
              key={i}
              className="flex items-center gap-3 px-4 py-2.5 border-b border-gray-100 dark:border-white/[0.06] last:border-0"
            >
              {entry.status === "success" ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              ) : (
                <XCircle className="w-3.5 h-3.5 text-rose-500 shrink-0" />
              )}
              <span className="text-xs font-medium text-gray-700 dark:text-gray-300 flex-1">
                {entry.table}
              </span>
              <span
                className={`text-[11px] ${entry.status === "failed" ? "text-rose-500" : "text-gray-400"}`}
              >
                {entry.note || entry.status}
              </span>
            </div>
          ))}
        </SettingsCard>
      )}

      {/* === ROW 5: Table Analysis === */}
      <SettingsCard
        title="Table Analysis"
        description={
          <>
            {dbData?.tables?.length || 0} tables ·{" "}
            {dbData?.summary?.totalRows?.toLocaleString() || 0} total rows
          </>
        }
        action={
          <div className="relative w-52">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
            <Input
              placeholder="Search tables..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className={cn(
                inputCls,
                "w-full pl-9 focus-visible:ring-emerald-500/30 outline-none",
              )}
            />
          </div>
        }
        bodyClassName="p-0"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead
              className={cn(
                "bg-gray-50/70 dark:bg-white/[0.03] border-b border-gray-100 dark:border-white/[0.06]",
                sectionHeadingCls,
              )}
            >
              <tr>
                <th className="px-5 py-3">Table Name</th>
                <th className="px-5 py-3">Rows</th>
                <th className="px-5 py-3">Data Size</th>
                <th className="px-5 py-3">Index Size</th>
                <th className="px-5 py-3">Engine</th>
                <th className="px-5 py-3">Last Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
              {filteredTables.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className={cn(hintCls, "px-5 py-8 text-center")}
                  >
                    No tables found
                  </td>
                </tr>
              ) : (
                filteredTables.map((table) => (
                  <tr
                    key={table.name}
                    className="hover:bg-gray-50/50 dark:hover:bg-white/5 transition-colors"
                  >
                    <td className="px-5 py-3 text-xs font-medium text-gray-700 dark:text-gray-300">
                      {table.name}
                    </td>
                    <td className="px-5 py-3 text-xs text-gray-500 dark:text-gray-400">
                      {Number(table.rows || 0).toLocaleString()}
                    </td>
                    <td className="px-5 py-3 text-xs text-emerald-600 dark:text-emerald-400">
                      {formatSize(table.dataSize)}
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2">
                        <div className="w-16 h-1 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-blue-400 rounded-full"
                            style={{
                              width: `${Math.min(100, (Number(table.indexSize) / (Number(table.dataSize) || 1)) * 100)}%`,
                            }}
                          ></div>
                        </div>
                        <span className={cn(hintCls, "tabular-nums")}>
                          {formatSize(table.indexSize)}
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-3">
                      <Badge
                        variant="outline"
                        className="text-[9px] px-1.5 py-0 h-4 border-gray-200/80 dark:border-white/[0.08] text-gray-500 dark:text-gray-400"
                      >
                        {table.engine}
                      </Badge>
                    </td>
                    <td className={cn(hintCls, "px-5 py-3")}>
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
      <div className="flex items-start gap-2 p-3 bg-blue-50/50 dark:bg-blue-500/5 rounded-md border border-blue-100/50 dark:border-blue-500/10">
        <Info className="w-3.5 h-3.5 text-blue-500 mt-0.5 shrink-0" />
        <p className="text-[11px] text-blue-600/80 dark:text-blue-400/80">
          Stats are fetched live from the database engine every 30 seconds.
          Tables like <strong>audit_logs</strong> and <strong>sales</strong>{" "}
          should be optimized periodically. Redis must be running for cache
          purge to work.
        </p>
      </div>
    </div>
  );
}
