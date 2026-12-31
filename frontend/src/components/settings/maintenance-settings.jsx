"use client";
import { format } from "date-fns";
import {
  AlertTriangle,
  Bell,
  Calendar as CalendarIcon,
  CheckCircle2,
  Clock,
  Globe,
  HardDrive,
  Loader2,
  RotateCcw,
  Save,
  Settings2,
  ShieldAlert,
} from "lucide-react";
import { useSession } from "next-auth/react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import api from "@/lib/axios";
import { cn } from "@/lib/utils";
import { SettingsCard, switchCls } from "./settings-primitives";

const DEFAULT_CONFIG = {
  enabled: false,
  is_maintenance_time: false,
  enable_before_alert: false,
  start_time: "",
  end_time: "",
  messages: { en: "", ta: "", si: "" },
};

const formatDuration = (start, end) => {
  if (!start || !end) return null;
  const ms = new Date(end).getTime() - new Date(start).getTime();
  if (!Number.isFinite(ms) || ms <= 0) return "Invalid range";
  const mins = Math.round(ms / 60000);
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
};

export function MaintenanceSettings() {
  const [saved, setSaved] = useState(DEFAULT_CONFIG);
  const [config, setConfig] = useState(DEFAULT_CONFIG);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const { data: session } = useSession();

  useEffect(() => {
    if (!session?.accessToken) return;
    api
      .get("/system-maintenance/status", {
        headers: { Authorization: `Bearer ${session.accessToken}` },
      })
      .then((res) => {
        const c = res.data?.data || res.data;
        if (c) {
          const next = {
            ...DEFAULT_CONFIG,
            ...c,
            messages: { ...DEFAULT_CONFIG.messages, ...(c.messages || {}) },
          };
          setConfig(next);
          setSaved(next);
        }
      })
      .finally(() => setIsLoading(false));
  }, [session]);

  const dirty = useMemo(
    () => JSON.stringify(config) !== JSON.stringify(saved),
    [config, saved],
  );

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await api.post("/maintenance/config", config, {
        headers: { Authorization: `Bearer ${session.accessToken}` },
      });
      setSaved(config);
      toast.success("System maintenance schedule updated remotely.");
    } catch (_error) {
      toast.error("Failed to update maintenance settings.");
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12">
        <div className="h-[420px] animate-skeleton-shimmer rounded-xl border border-border/50 bg-muted/60 lg:col-span-8" />
        <div className="h-[280px] animate-skeleton-shimmer rounded-xl border border-border/50 bg-muted/60 lg:col-span-4" />
      </div>
    );
  }

  const handleDateUpdate = (field, newDate) => {
    if (!newDate) return;
    const current = config[field] ? new Date(config[field]) : new Date();
    newDate.setHours(current.getHours());
    newDate.setMinutes(current.getMinutes());
    setConfig({ ...config, [field]: newDate.toISOString() });
  };

  const handleTimeUpdate = (field, timeStr) => {
    if (!timeStr) return;
    const [hours, minutes] = timeStr.split(":");
    const current = config[field] ? new Date(config[field]) : new Date();
    current.setHours(Number(hours), Number(minutes));
    setConfig({ ...config, [field]: current.toISOString() });
  };

  const getTimeStr = (field) => {
    if (!config[field]) return "00:00";
    const d = new Date(config[field]);
    return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  };

  const getDateObj = (field) =>
    config[field] ? new Date(config[field]) : undefined;

  const isLockout = config.enabled && config.is_maintenance_time;
  const isAlert = config.enabled && config.enable_before_alert;
  const duration = formatDuration(config.start_time, config.end_time);

  const statusMeta = isLockout
    ? {
        label: "Immediate lockout active",
        desc: "All non-Super Admin users are currently blocked from accessing the system.",
        cls: "border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-400",
        dot: "bg-rose-500",
        icon: ShieldAlert,
      }
    : isAlert
      ? {
          label: "Pre-maintenance alert active",
          desc: "Online users see a dismissible warning banner in the header.",
          cls: "border-blue-500/25 bg-blue-500/10 text-blue-700 dark:text-blue-400",
          dot: "bg-blue-500",
          icon: Bell,
        }
      : config.enabled
        ? {
            label: "Maintenance window armed",
            desc: "Engine is enabled and waiting for the scheduled UTC window.",
            cls: "border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-400",
            dot: "bg-amber-500",
            icon: Clock,
          }
        : {
            label: "All services online",
            desc: "Maintenance mode is turned off. Customers have normal access.",
            cls: "border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
            dot: "bg-emerald-500",
            icon: CheckCircle2,
          };

  const StatusIcon = statusMeta.icon;

  return (
    <div className="space-y-3.5 animate-in fade-in duration-300">
      {/* Live Status Strip */}
      <div
        className={cn(
          "flex flex-wrap items-center justify-between gap-2.5 rounded-xl border px-4 py-2.5",
          statusMeta.cls,
        )}
      >
        <div className="flex items-center gap-2.5">
          <StatusIcon className="size-4 shrink-0" />
          <div className="flex flex-wrap items-baseline gap-x-2 text-[12.5px]">
            <span className="font-semibold">{statusMeta.label}</span>
            <span className="opacity-85">{statusMeta.desc}</span>
          </div>
        </div>
        {dirty && (
          <span className="rounded-md border border-current/25 bg-background/60 px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-wider">
            Unsaved changes
          </span>
        )}
      </div>

      {/* Main 2-Column Layout */}
      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12">
        {/* Left: Engine & Schedule */}
        <div className="space-y-3.5 lg:col-span-8">
          <SettingsCard
            icon={Settings2}
            tint="emerald"
            title="Maintenance Engine"
            description="Master switch governing scheduled downtime and lockouts"
            className="rounded-xl border-border/80"
            action={
              <Switch
                checked={config.enabled}
                onCheckedChange={(v) => setConfig({ ...config, enabled: v })}
                className={switchCls}
              />
            }
            bodyClassName="p-4"
          >
            <div
              className={cn(
                "space-y-4 transition-opacity duration-200",
                !config.enabled && "pointer-events-none opacity-50",
              )}
            >
              {/* Mode Selector Cards */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div
                  className={cn(
                    "rounded-xl border p-3.5 transition-colors",
                    config.enable_before_alert
                      ? "border-blue-500/40 bg-blue-500/5"
                      : "border-border/80 bg-background/60 hover:border-blue-500/30",
                  )}
                >
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <span className="flex size-8 items-center justify-center rounded-lg border border-blue-500/20 bg-blue-500/10 text-blue-600 dark:text-blue-400">
                      <Bell className="size-4" />
                    </span>
                    <Switch
                      checked={config.enable_before_alert}
                      onCheckedChange={(v) =>
                        setConfig({
                          ...config,
                          enable_before_alert: v,
                          ...(v ? { is_maintenance_time: false } : {}),
                        })
                      }
                      className="data-[state=checked]:bg-blue-600"
                    />
                  </div>
                  <h4 className="text-[13px] font-semibold text-foreground">
                    Pre-Maintenance Alert
                  </h4>
                  <p className="mt-1 text-[11.5px] leading-relaxed text-muted-foreground">
                    Display a dismissible warning banner in the header before
                    downtime starts.
                  </p>
                </div>

                <div
                  className={cn(
                    "rounded-xl border p-3.5 transition-colors",
                    config.is_maintenance_time
                      ? "border-rose-500/45 bg-rose-500/5"
                      : "border-border/80 bg-background/60 hover:border-rose-500/30",
                  )}
                >
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <span className="flex size-8 items-center justify-center rounded-lg border border-rose-500/25 bg-rose-500/10 text-rose-600 dark:text-rose-400">
                      <HardDrive className="size-4" />
                    </span>
                    <Switch
                      checked={config.is_maintenance_time}
                      onCheckedChange={(v) =>
                        setConfig({
                          ...config,
                          is_maintenance_time: v,
                          ...(v ? { enable_before_alert: false } : {}),
                        })
                      }
                      className="data-[state=checked]:bg-rose-600"
                    />
                  </div>
                  <h4 className="text-[13px] font-semibold text-foreground">
                    Immediate Lockout
                  </h4>
                  <p className="mt-1 text-[11.5px] leading-relaxed text-muted-foreground">
                    Immediately lock out all users except Super Admins, ignoring
                    the schedule.
                  </p>
                </div>
              </div>

              {/* Execution Schedule Window */}
              <div className="space-y-2.5 border-t border-border/60 pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    <CalendarIcon className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                    Execution Schedule Window (UTC)
                  </h4>
                  {duration && (
                    <span
                      className={cn(
                        "rounded-md border px-2 py-0.5 text-[10.5px] font-semibold tabular-nums",
                        duration === "Invalid range"
                          ? "border-rose-500/25 bg-rose-500/10 text-rose-600 dark:text-rose-400"
                          : "border-border bg-muted text-foreground",
                      )}
                    >
                      Duration: {duration}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 rounded-xl border border-border/70 bg-muted/25 p-3.5 sm:grid-cols-2">
                  {[
                    { key: "start_time", label: "Start Execution (UTC)" },
                    { key: "end_time", label: "Service Restoration (UTC)" },
                  ].map(({ key, label }) => (
                    <div key={key} className="min-w-0 space-y-1.5">
                      <Label className="text-[12px] font-medium text-foreground">
                        {label}
                      </Label>
                      <div className="grid grid-cols-[1fr_104px] gap-2">
                        <Popover>
                          <PopoverTrigger asChild>
                            <Button
                              variant="outline"
                              className={cn(
                                "h-8.5 w-full justify-start overflow-hidden rounded-lg border-border bg-background text-left text-[12.5px] font-medium shadow-none",
                                !config[key] && "text-muted-foreground",
                              )}
                            >
                              <CalendarIcon className="mr-1.5 size-3.5 shrink-0" />
                              <span className="truncate">
                                {getDateObj(key)
                                  ? format(getDateObj(key), "MMM d, yyyy")
                                  : "Pick date"}
                              </span>
                            </Button>
                          </PopoverTrigger>
                          <PopoverContent className="w-auto p-0" align="start">
                            <Calendar
                              mode="single"
                              selected={getDateObj(key)}
                              onSelect={(d) => handleDateUpdate(key, d)}
                              initialFocus
                            />
                          </PopoverContent>
                        </Popover>
                        <Input
                          type="time"
                          className="h-8.5 rounded-lg border-border bg-background text-[12.5px] font-medium tabular-nums"
                          value={getTimeStr(key)}
                          onChange={(e) =>
                            handleTimeUpdate(key, e.target.value)
                          }
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Multilingual Display Messages */}
              <div className="space-y-2.5 border-t border-border/60 pt-4">
                <h4 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  <Globe className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                  Multilingual Display Messages
                </h4>
                <div className="space-y-2.5">
                  {[
                    {
                      lang: "en",
                      label: "English",
                      dot: "bg-blue-500",
                      placeholder:
                        "e.g. We are performing scheduled maintenance…",
                    },
                    {
                      lang: "ta",
                      label: "Tamil",
                      dot: "bg-amber-500",
                      placeholder: "பராமரிப்பு பணிகள் நடைபெறுகின்றன…",
                    },
                    {
                      lang: "si",
                      label: "Sinhala",
                      dot: "bg-rose-500",
                      placeholder: "නඩත්තු කටයුතු සිදු කෙරේ…",
                    },
                  ].map(({ lang, label, dot, placeholder }) => (
                    <div
                      key={lang}
                      className="grid items-center gap-1.5 sm:grid-cols-[110px_1fr]"
                    >
                      <Label className="flex items-center gap-2 text-[12.5px] font-medium text-foreground">
                        <span className={cn("size-2 rounded-full", dot)} />
                        {label}
                      </Label>
                      <Input
                        value={config.messages?.[lang] || ""}
                        onChange={(e) =>
                          setConfig({
                            ...config,
                            messages: {
                              ...config.messages,
                              [lang]: e.target.value,
                            },
                          })
                        }
                        placeholder={placeholder}
                        className="h-8.5 rounded-lg border-border bg-background text-[12.5px]"
                      />
                    </div>
                  ))}
                </div>

                {config.messages?.en && (
                  <div className="mt-3 rounded-lg border border-border/70 bg-muted/30 px-3 py-2">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                      Banner preview (English)
                    </p>
                    <p className="mt-0.5 text-[12.5px] font-medium text-foreground">
                      {config.messages.en}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </SettingsCard>
        </div>

        {/* Right: Deploy Summary */}
        <div className="lg:col-span-4">
          <div className="sticky top-4 space-y-3 rounded-xl border border-border/80 bg-card p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] dark:shadow-none">
            <div className="flex items-center gap-2.5">
              <span className="flex size-8 items-center justify-center rounded-lg border border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
                <Settings2 className="size-4" />
              </span>
              <div>
                <h3 className="text-[13.5px] font-semibold text-foreground">
                  Deploy Schedule
                </h3>
                <p className="text-[11px] text-muted-foreground">
                  Applies instantly to active sessions
                </p>
              </div>
            </div>

            <dl className="divide-y divide-border/50 rounded-lg border border-border/70 bg-muted/20 px-3 text-[12px]">
              <div className="flex items-center justify-between py-2">
                <dt className="text-muted-foreground">Engine</dt>
                <dd className="font-semibold text-foreground">
                  {config.enabled ? "Enabled" : "Disabled"}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2">
                <dt className="text-muted-foreground">Mode</dt>
                <dd className="font-semibold text-foreground">
                  {isLockout
                    ? "Immediate Lockout"
                    : isAlert
                      ? "Header Alert"
                      : "Scheduled"}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2">
                <dt className="text-muted-foreground">Duration</dt>
                <dd className="font-semibold text-foreground tabular-nums">
                  {duration || "Not set"}
                </dd>
              </div>
            </dl>

            <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/25 bg-amber-500/10 p-3 text-[11.5px] text-amber-800 dark:text-amber-300">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              <div>
                <p className="font-semibold">Super Admin bypass</p>
                <p className="mt-0.5 opacity-90">
                  Super Admins can bypass the lockout overlay at any time to
                  verify updates.
                </p>
              </div>
            </div>

            <div className="flex gap-2">
              {dirty && (
                <Button
                  variant="outline"
                  onClick={() => setConfig(saved)}
                  disabled={isSaving}
                  className="h-9 gap-1.5 rounded-lg border-border px-3 text-[12.5px]"
                >
                  <RotateCcw className="size-3.5" />
                  Discard
                </Button>
              )}
              <Button
                onClick={handleSave}
                disabled={isSaving}
                className="h-9 flex-1 gap-1.5 rounded-lg bg-emerald-600 text-[13px] font-semibold text-white hover:bg-emerald-700"
              >
                {isSaving ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Save className="size-3.5" />
                )}
                {isSaving ? "Saving…" : "Save Schedule"}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
