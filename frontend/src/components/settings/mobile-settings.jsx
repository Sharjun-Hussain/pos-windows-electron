"use client";

import React, { useState, useEffect } from "react";
import { Smartphone, Truck, Monitor, Save, Loader2, History, Tag, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";
import { useSession } from "next-auth/react";
import { useSettings } from "@/app/hooks/swr/useSettings";

const DEFAULT_SETTINGS = {
    latestVersion: "1.0.0",
    minVersion: "",
    storeUrl: "",
};

const APPS = [
    {
        id: "mobile",
        name: "POS Mobile App",
        subtitle: "Inzeedo POS Retail application for mobile cashier devices",
        icon: Smartphone,
        tag: "flutter_erp",
        badge: "POS Retail",
    },
    {
        id: "distributor_mobile",
        name: "Distributor App",
        subtitle: "CoDesk Distribution app for field reps & wholesale distributors",
        icon: Truck,
        tag: "distributor_app",
        badge: "Distribution",
    },
    {
        id: "desktop",
        name: "CoDesk Windows",
        subtitle: "Offline Windows Desktop POS & ERP (.exe)",
        icon: Monitor,
        tag: "pos-windows",
        badge: "Windows .exe",
    },
];

const SectionHeader = ({ icon: Icon, title }) => (
    <div className="flex items-center gap-2.5 mb-5">
        <div className="p-1.5 bg-emerald-50 dark:bg-emerald-500/10 rounded-md">
            <Icon className="h-4 w-4 text-emerald-600" />
        </div>
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{title}</h3>
    </div>
);

export function MobileSettings() {
    const { data: session } = useSession();
    const { useModularSettings, updateModularSettings } = useSettings();

    const [activeApp, setActiveApp] = useState("mobile"); // "mobile" | "distributor_mobile"
    const { data: appSettings, isLoading, mutate } = useModularSettings(activeApp);

    const [settings, setSettings] = useState(DEFAULT_SETTINGS);
    const [isSaving, setIsSaving] = useState(false);

    const currentAppMeta = APPS.find((a) => a.id === activeApp) || APPS[0];
    const history = Array.isArray(appSettings?.data?.history) ? appSettings.data.history : [];

    useEffect(() => {
        if (appSettings?.data) {
            setSettings({ ...DEFAULT_SETTINGS, ...appSettings.data });
        } else {
            setSettings(DEFAULT_SETTINGS);
        }
    }, [appSettings, activeApp]);

    const updateSetting = (key, value) => {
        setSettings((prev) => ({ ...prev, [key]: value }));
    };

    const handleSave = async () => {
        if (!session?.accessToken) return;
        setIsSaving(true);
        try {
            await updateModularSettings(activeApp, settings);
            toast.success(`${currentAppMeta.name} update configuration applied successfully`);
            mutate();
        } catch (error) {
            console.error(error);
            toast.error(`Failed to save ${currentAppMeta.name} settings`);
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="space-y-6">
            {/* App Target Switcher Tabs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-5xl">
                {APPS.map((app) => {
                    const Icon = app.icon;
                    const isSelected = activeApp === app.id;
                    return (
                        <div
                            key={app.id}
                            onClick={() => setActiveApp(app.id)}
                            className={`cursor-pointer p-4 rounded-xl border transition-all ${
                                isSelected
                                    ? "bg-white dark:bg-[#18181b] border-emerald-500 dark:border-emerald-500 shadow-sm ring-1 ring-emerald-500/20"
                                    : "bg-slate-50/60 dark:bg-[#111113] border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 opacity-80 hover:opacity-100"
                            }`}
                        >
                            <div className="flex items-start justify-between">
                                <div className="flex items-center gap-3">
                                    <div
                                        className={`p-2 rounded-lg ${
                                            isSelected
                                                ? "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600"
                                                : "bg-slate-100 dark:bg-slate-800 text-slate-500"
                                        }`}
                                    >
                                        <Icon className="h-5 w-5" />
                                    </div>
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <span className="font-bold text-sm text-slate-900 dark:text-white">
                                                {app.name}
                                            </span>
                                            <span className="text-[10px] font-semibold tracking-wider uppercase px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                                {app.badge}
                                            </span>
                                        </div>
                                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-1">
                                            {app.subtitle}
                                        </p>
                                    </div>
                                </div>
                                {isSelected && (
                                    <CheckCircle2 className="h-4 w-4 text-emerald-600 flex-shrink-0" />
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>

            {isLoading ? (
                <div className="flex h-72 items-center justify-center">
                    <Loader2 className="h-8 w-8 animate-spin text-emerald-600" />
                </div>
            ) : (
                <div className="max-w-5xl grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6 animate-in fade-in slide-in-from-bottom-4 duration-300 items-start">
                    {/* Settings Form Card */}
                    <Card className="p-6 border-slate-200 dark:border-[#2a2b2e] shadow-sm">
                        <SectionHeader
                            icon={currentAppMeta.icon}
                            title={`${currentAppMeta.name} Version Configuration`}
                        />
                        <div className="space-y-4 max-w-sm">
                            <div className="space-y-1.5">
                                <Label className="text-[11px] text-slate-500 font-semibold uppercase tracking-wide">
                                    Latest Version (soft nudge)
                                </Label>
                                <Input
                                    value={settings.latestVersion || ""}
                                    onChange={(e) => updateSetting("latestVersion", e.target.value)}
                                    placeholder="e.g. 1.0.5"
                                    className="h-10 text-[13px] font-semibold"
                                />
                                <p className="text-xs text-slate-500 pt-1">
                                    Apps older than this will display a dismissible &quot;Update Available&quot; bottom sheet.
                                </p>
                            </div>

                            <div className="space-y-1.5 pt-2">
                                <Label className="text-[11px] text-slate-500 font-semibold uppercase tracking-wide">
                                    Minimum Required Version (hard block)
                                </Label>
                                <Input
                                    value={settings.minVersion || ""}
                                    onChange={(e) => updateSetting("minVersion", e.target.value)}
                                    placeholder={`Defaults to latest (${settings.latestVersion || "1.0.0"})`}
                                    className="h-10 text-[13px] font-semibold border-red-200 dark:border-red-500/30 focus-visible:ring-red-500/30"
                                />
                                <p className="text-xs text-slate-500 pt-1">
                                    Apps older than this will be blocked with an unclosable mandatory update screen. Leave empty to enforce the latest version above.
                                </p>
                            </div>

                            <div className="space-y-1.5 pt-2">
                                <Label className="text-[11px] text-slate-500 font-semibold uppercase tracking-wide">
                                    Play Store / Direct APK Link
                                </Label>
                                <Input
                                    value={settings.storeUrl || ""}
                                    onChange={(e) => updateSetting("storeUrl", e.target.value)}
                                    placeholder="https://pos-api-v2.inzeedo.lk/downloads/distributor.apk"
                                    className="h-10 text-[13px] font-semibold"
                                />
                                <p className="text-xs text-slate-500 pt-1">
                                    Optional. Direct APK download URL or Google Play Store link. If empty, the app will try to open Google Play Store using the app package name.
                                </p>
                            </div>
                        </div>

                        <div className="pt-6">
                            <Button
                                onClick={handleSave}
                                disabled={isSaving}
                                className="w-44 bg-emerald-600 hover:bg-emerald-700 text-white font-bold h-10 text-sm rounded-lg shadow-sm"
                            >
                                {isSaving ? (
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                ) : (
                                    <Save className="mr-2 h-4 w-4" />
                                )}
                                {isSaving ? "Saving..." : `Apply to ${currentAppMeta.badge}`}
                            </Button>
                        </div>
                    </Card>

                    {/* Side history panel — stored on every version change */}
                    <Card className="p-5 border-slate-200 dark:border-[#2a2b2e] shadow-sm lg:sticky lg:top-4">
                        <div className="flex items-center gap-2.5 mb-1">
                            <div className="p-1.5 bg-slate-100 dark:bg-slate-800 rounded-md">
                                <History className="h-4 w-4 text-slate-600 dark:text-slate-300" />
                            </div>
                            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                                {currentAppMeta.badge} History
                            </h3>
                        </div>
                        <p className="text-xs text-slate-500 mb-4 ml-9">
                            {history.length > 0
                                ? `${history.length} version release${history.length > 1 ? "s" : ""} recorded`
                                : "No releases recorded yet"}
                        </p>

                        {history.length === 0 ? (
                            <div className="ml-9 text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-700 rounded-lg p-3">
                                History will appear here each time you Apply Config with a new version for {currentAppMeta.name}.
                            </div>
                        ) : (
                            <ol className="relative ml-3 border-l border-slate-200 dark:border-slate-700 space-y-4 pl-4 max-h-[420px] overflow-y-auto pr-1">
                                {history.map((h, idx) => (
                                    <li key={`${h.version}-${h.updatedAt}-${idx}`} className="relative">
                                        <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-4 ring-emerald-50 dark:ring-emerald-500/10" />
                                        <div className="flex items-center gap-1.5">
                                            <Tag className="h-3 w-3 text-slate-400" />
                                            <span className="text-[13px] font-bold text-slate-900 dark:text-white">
                                                {h.version}
                                            </span>
                                            {idx === 0 && (
                                                <span className="text-[10px] font-semibold uppercase tracking-wide bg-emerald-100 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 px-1.5 py-0.5 rounded">
                                                    Current
                                                </span>
                                            )}
                                        </div>
                                        <p className="text-[11px] text-slate-500 mt-0.5">
                                            {h.updatedAt ? new Date(h.updatedAt).toLocaleString() : "—"}
                                        </p>
                                        {h.minVersion ? (
                                            <p className="text-[11px] font-semibold text-red-500 mt-0.5">
                                                Min Required: {h.minVersion}
                                            </p>
                                        ) : null}
                                        {h.storeUrl ? (
                                            <p
                                                className="text-[11px] text-slate-500 truncate mt-0.5"
                                                title={h.storeUrl}
                                            >
                                                {h.storeUrl}
                                            </p>
                                        ) : null}
                                    </li>
                                ))}
                            </ol>
                        )}
                    </Card>
                </div>
            )}
        </div>
    );
}
