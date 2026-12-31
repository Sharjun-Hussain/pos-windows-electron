"use client";

import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  History,
  Info,
  Loader2,
  Monitor,
  Save,
  Smartphone,
  Tag,
  Truck,
} from "lucide-react";
import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useSettings } from "@/app/hooks/swr/useSettings";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { SettingsCard } from "./settings-primitives";

const DEFAULT_SETTINGS = {
  latestVersion: "1.0.0",
  minVersion: "",
  storeUrl: "",
};

const APPS = [
  {
    id: "mobile",
    name: "POS Mobile App",
    subtitle: "Inzeedo POS Retail app for mobile cashiers",
    icon: Smartphone,
    tag: "flutter_erp",
    badge: "POS Retail",
    storeLabel: "Play Store / Direct APK Link",
    storePlaceholder: "https://pos-api-v2.inzeedo.lk/downloads/pos.apk",
    storeHelp:
      "Optional. Direct APK download URL or Play Store link. If empty, the app falls back to Google Play by package name.",
  },
  {
    id: "distributor_mobile",
    name: "Distributor App",
    subtitle: "Field sales & wholesale distribution mobile app",
    icon: Truck,
    tag: "distributor_app",
    badge: "Distribution",
    storeLabel: "Play Store / Direct APK Link",
    storePlaceholder: "https://pos-api-v2.inzeedo.lk/downloads/distributor.apk",
    storeHelp:
      "Optional. Direct APK download URL or Play Store link. If empty, the app falls back to Google Play by package name.",
  },
  {
    id: "desktop",
    name: "CoDesk Windows",
    subtitle: "Offline Windows Desktop POS & ERP (.exe)",
    icon: Monitor,
    tag: "pos-windows",
    badge: "Windows .exe",
    storeLabel: "Direct .exe Download Link",
    storePlaceholder:
      "https://pos-api-v2.inzeedo.lk/downloads/CoDesk-Setup.exe",
    storeHelp:
      "Optional. Direct URL to the Windows installer (.exe), shown in the desktop update dialog.",
  },
];

export function MobileSettings() {
  const { data: session } = useSession();
  const { useModularSettings, updateModularSettings } = useSettings();

  const [activeApp, setActiveApp] = useState("mobile");
  const {
    data: appSettings,
    isLoading,
    mutate,
  } = useModularSettings(activeApp);

  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [isSaving, setIsSaving] = useState(false);

  const currentAppMeta = APPS.find((a) => a.id === activeApp) || APPS[0];
  const history = Array.isArray(appSettings?.data?.history)
    ? appSettings.data.history
    : [];

  useEffect(() => {
    if (appSettings?.data) {
      setSettings({ ...DEFAULT_SETTINGS, ...appSettings.data });
    } else {
      setSettings(DEFAULT_SETTINGS);
    }
  }, [appSettings]);

  const updateSetting = (key, value) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = async () => {
    if (!session?.accessToken) return;
    setIsSaving(true);
    try {
      await updateModularSettings(activeApp, settings);
      toast.success(
        `${currentAppMeta.name} update configuration applied successfully`,
      );
      mutate();
    } catch (error) {
      console.error(error);
      toast.error(`Failed to save ${currentAppMeta.name} settings`);
    } finally {
      setIsSaving(false);
    }
  };

  const effectiveMin = settings.minVersion || settings.latestVersion || "1.0.0";

  return (
    <div className="space-y-3.5 animate-in fade-in duration-300">
      {/* 3-Column Balanced App Switcher */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {APPS.map((app) => {
          const Icon = app.icon;
          const isSelected = activeApp === app.id;
          return (
            <button
              type="button"
              key={app.id}
              onClick={() => setActiveApp(app.id)}
              className={cn(
                "w-full cursor-pointer rounded-xl border p-3.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600",
                isSelected
                  ? "border-emerald-500/60 bg-card shadow-xs ring-1 ring-emerald-500/20"
                  : "border-border/80 bg-card/60 hover:border-border hover:bg-card",
              )}
            >
              <div className="flex items-start justify-between gap-2.5">
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className={cn(
                      "flex size-9 shrink-0 items-center justify-center rounded-lg border",
                      isSelected
                        ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                        : "border-border bg-muted text-muted-foreground",
                    )}
                  >
                    <Icon className="size-4.5" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="truncate text-[13px] font-semibold text-foreground">
                        {app.name}
                      </span>
                      <span className="rounded bg-muted px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wider text-muted-foreground">
                        {app.badge}
                      </span>
                    </div>
                    <p className="mt-0.5 line-clamp-1 text-[11.5px] text-muted-foreground">
                      {app.subtitle}
                    </p>
                  </div>
                </div>
                {isSelected && (
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                )}
              </div>
            </button>
          );
        })}
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-[1fr_340px]">
          <div className="h-[340px] animate-skeleton-shimmer rounded-xl border border-border/50 bg-muted/60" />
          <div className="h-[340px] animate-skeleton-shimmer rounded-xl border border-border/50 bg-muted/60" />
        </div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-3.5 lg:grid-cols-[1fr_340px]">
          {/* Configuration Form */}
          <SettingsCard
            icon={currentAppMeta.icon}
            tint="emerald"
            title={`${currentAppMeta.name} Version Policy`}
            description={`Target package: ${currentAppMeta.tag}`}
            className="rounded-xl border-border/80"
            bodyClassName="space-y-4 p-4"
          >
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-[12px] font-semibold text-foreground">
                  Latest Version
                </Label>
                <Input
                  value={settings.latestVersion || ""}
                  onChange={(e) =>
                    updateSetting("latestVersion", e.target.value)
                  }
                  placeholder="e.g. 1.0.5"
                  className="h-9 rounded-lg border-border bg-background font-mono text-[13px]"
                />
                <p className="text-[11px] leading-snug text-muted-foreground">
                  Older versions see a dismissible &ldquo;Update
                  Available&rdquo; prompt.
                </p>
              </div>

              <div className="space-y-1.5">
                <Label className="text-[12px] font-semibold text-foreground">
                  Minimum Required Version
                </Label>
                <Input
                  value={settings.minVersion || ""}
                  onChange={(e) => updateSetting("minVersion", e.target.value)}
                  placeholder={`Defaults to ${settings.latestVersion || "1.0.0"}`}
                  className="h-9 rounded-lg border-rose-500/35 bg-background font-mono text-[13px] focus-visible:ring-rose-500/25"
                />
                <p className="text-[11px] leading-snug text-muted-foreground">
                  Older versions are blocked until updated. Leave blank to match
                  latest.
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-[12px] font-semibold text-foreground">
                {currentAppMeta.storeLabel}
              </Label>
              <div className="flex gap-2">
                <Input
                  value={settings.storeUrl || ""}
                  onChange={(e) => updateSetting("storeUrl", e.target.value)}
                  placeholder={currentAppMeta.storePlaceholder}
                  className="h-9 rounded-lg border-border bg-background font-mono text-[12.5px]"
                />
                {settings.storeUrl && (
                  <a
                    href={settings.storeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Open download link"
                    aria-label="Open download link"
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  >
                    <ExternalLink className="size-4" />
                  </a>
                )}
              </div>
              <p className="text-[11px] leading-snug text-muted-foreground">
                {currentAppMeta.storeHelp}
              </p>
            </div>

            {/* Effective Rollout Behavior Preview */}
            <div className="grid grid-cols-1 gap-2 rounded-xl border border-border/70 bg-muted/25 p-3 sm:grid-cols-3">
              <div className="flex items-start gap-2 rounded-lg border border-rose-500/20 bg-rose-500/5 px-2.5 py-2">
                <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-rose-600 dark:text-rose-400" />
                <div className="min-w-0 text-[11px]">
                  <p className="font-mono font-bold text-rose-700 dark:text-rose-400">
                    &lt; {effectiveMin}
                  </p>
                  <p className="text-muted-foreground">Forced block</p>
                </div>
              </div>
              <div className="flex items-start gap-2 rounded-lg border border-amber-500/20 bg-amber-500/5 px-2.5 py-2">
                <Info className="mt-0.5 size-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                <div className="min-w-0 text-[11px]">
                  <p className="font-mono font-bold text-amber-700 dark:text-amber-400">
                    &lt; {settings.latestVersion || "1.0.0"}
                  </p>
                  <p className="text-muted-foreground">Optional prompt</p>
                </div>
              </div>
              <div className="flex items-start gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-2.5 py-2">
                <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <div className="min-w-0 text-[11px]">
                  <p className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                    ≥ {settings.latestVersion || "1.0.0"}
                  </p>
                  <p className="text-muted-foreground">Up to date</p>
                </div>
              </div>
            </div>

            <div className="flex justify-end border-t border-border/60 pt-3.5">
              <Button
                onClick={handleSave}
                disabled={isSaving}
                className="h-9 gap-1.5 rounded-lg bg-emerald-600 px-4 text-[13px] font-semibold text-white hover:bg-emerald-700"
              >
                {isSaving ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Save className="size-3.5" />
                )}
                {isSaving ? "Saving…" : `Apply to ${currentAppMeta.badge}`}
              </Button>
            </div>
          </SettingsCard>

          {/* Release History Timeline */}
          <SettingsCard
            icon={History}
            tint="blue"
            title="Release History"
            description={
              history.length > 0
                ? `${history.length} release${history.length > 1 ? "s" : ""} recorded`
                : "No releases recorded yet"
            }
            className="rounded-xl border-border/80 lg:sticky lg:top-4"
            bodyClassName="p-4"
          >
            {history.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border p-4 text-center text-[12px] text-muted-foreground">
                Releases appear here each time you apply a new version for{" "}
                {currentAppMeta.name}.
              </div>
            ) : (
              <ol className="relative ml-2.5 max-h-[380px] space-y-3.5 overflow-y-auto border-l border-border pl-4 pr-1 scrollbar-thin">
                {history.map((h, idx) => (
                  <li
                    key={`${h.version}-${h.updatedAt}-${idx}`}
                    className="relative"
                  >
                    <span
                      className={cn(
                        "absolute -left-[21.5px] top-1.5 size-2.5 rounded-full ring-4 ring-card",
                        idx === 0 ? "bg-emerald-500" : "bg-muted-foreground/40",
                      )}
                    />
                    <div className="flex items-center gap-1.5">
                      <Tag className="size-3 text-muted-foreground" />
                      <span className="font-mono text-[12.5px] font-bold text-foreground">
                        {h.version}
                      </span>
                      {idx === 0 && (
                        <span className="rounded border border-emerald-500/20 bg-emerald-500/10 px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                          Current
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                      {h.updatedAt
                        ? new Date(h.updatedAt).toLocaleString()
                        : "—"}
                    </p>
                    {h.minVersion ? (
                      <p className="mt-0.5 font-mono text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                        Min required: {h.minVersion}
                      </p>
                    ) : null}
                    {h.storeUrl ? (
                      <p
                        className="mt-0.5 truncate font-mono text-[10.5px] text-muted-foreground"
                        title={h.storeUrl}
                      >
                        {h.storeUrl}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ol>
            )}
          </SettingsCard>
        </div>
      )}
    </div>
  );
}
