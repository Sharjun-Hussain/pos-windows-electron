"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { SuiteLink } from "@/components/navigation/SuiteLink";
import { toast } from "sonner";
import { 
  Globe, 
  Coins, 
  Clock, 
  CalendarDays, 
  SlidersHorizontal, 
  User, 
  ExternalLink, 
  RefreshCw, 
  CheckCircle2, 
  Sparkles,
  Sliders,
  Calendar,
  Layers,
  Check
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";

const API = process.env.NEXT_PUBLIC_API_BASE_URL;

const CURRENCIES = [
  { code: "LKR", label: "LKR - Sri Lankan Rupee (Rs)", symbol: "Rs" },
  { code: "USD", label: "USD - US Dollar ($)", symbol: "$" },
  { code: "EUR", label: "EUR - Euro (€)", symbol: "€" },
  { code: "GBP", label: "GBP - British Pound (£)", symbol: "£" },
  { code: "AUD", label: "AUD - Australian Dollar (A$)", symbol: "A$" },
  { code: "CAD", label: "CAD - Canadian Dollar (C$)", symbol: "C$" },
  { code: "SGD", label: "SGD - Singapore Dollar (S$)", symbol: "S$" },
  { code: "AED", label: "AED - UAE Dirham (AED)", symbol: "AED" },
  { code: "INR", label: "INR - Indian Rupee (₹)", symbol: "₹" },
  { code: "JPY", label: "JPY - Japanese Yen (¥)", symbol: "¥" },
];

const TIMEZONES = [
  { value: "Asia/Colombo", label: "Asia/Colombo (GMT+5:30)" },
  { value: "Asia/Kolkata", label: "Asia/Kolkata (GMT+5:30)" },
  { value: "Asia/Dubai", label: "Asia/Dubai (GMT+4:00)" },
  { value: "Europe/London", label: "Europe/London (GMT+0:00 / +1:00)" },
  { value: "America/New_York", label: "America/New_York (GMT-5:00)" },
  { value: "Asia/Singapore", label: "Asia/Singapore (GMT+8:00)" },
  { value: "Australia/Sydney", label: "Australia/Sydney (GMT+10:00)" },
  { value: "UTC", label: "UTC (Coordinated Universal Time)" },
];

const DATE_FORMATS = [
  { value: "MM/DD/YYYY", label: "MM/DD/YYYY", sample: "09/26/2026" },
  { value: "DD/MM/YYYY", label: "DD/MM/YYYY", sample: "26/09/2026" },
  { value: "YYYY-MM-DD", label: "YYYY-MM-DD", sample: "2026-09-26" },
  { value: "D MMM, YYYY", label: "D MMM, YYYY", sample: "26 Sep, 2026" },
];

const WEEK_STARTS = [
  { value: "Monday", label: "Monday (Standard business week)" },
  { value: "Sunday", label: "Sunday (Traditional calendar view)" },
  { value: "Saturday", label: "Saturday (Middle East business week)" },
];

const DEFAULTS = {
  currency: "LKR",
  timezone: "Asia/Colombo",
  dateFormat: "MM/DD/YYYY",
  weekStart: "Monday",
  includeWeekends: true,
  compactWeek: false,
};

export default function PreferenceSettings() {
  const { data: session, status: authStatus } = useSession();
  const api = useMemo(
    () => ({
      Authorization: `Bearer ${session?.accessToken}`,
      "Content-Type": "application/json",
    }),
    [session?.accessToken],
  );
  const authed = authStatus === "authenticated" && !!session?.accessToken;

  const [prefs, setPrefs] = useState(DEFAULTS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!authed) return;
    setLoading(true);
    try {
      const res = await fetch(`${API}/crm/settings`, { headers: api });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        const saved = data?.data?.preferences || {};
        setPrefs({ ...DEFAULTS, ...saved });
      }
    } catch {
      setPrefs(DEFAULTS);
    } finally {
      setLoading(false);
    }
  }, [api, authed]);

  useEffect(() => {
    load();
  }, [load]);

  const save = async (patch) => {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    setSaving(true);
    try {
      const res = await fetch(`${API}/crm/settings`, {
        method: "POST",
        headers: api,
        body: JSON.stringify({ preferences: patch }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.status !== "success")
        throw new Error(data.message || "Failed to save preferences");
      const saved = data?.data?.preferences || {};
      setPrefs((p) => ({ ...p, ...saved }));
      toast.success("Preferences updated successfully");
    } catch (err) {
      toast.error(err.message || "Error saving preferences");
      load();
    } finally {
      setSaving(false);
    }
  };

  const currentCurrency = useMemo(() => {
    return CURRENCIES.find((c) => c.code === prefs.currency) || CURRENCIES[0];
  }, [prefs.currency]);

  const currentDateSample = useMemo(() => {
    const found = DATE_FORMATS.find((f) => f.value === prefs.dateFormat);
    return found ? found.sample : "09/26/2026";
  }, [prefs.dateFormat]);

  if (loading) {
    return (
      <div className="w-full py-16 flex flex-col items-center justify-center space-y-3 text-slate-400">
        <RefreshCw className="w-6 h-6 animate-spin text-emerald-500" />
        <span className="text-[13px] font-medium">Loading workspace preferences…</span>
      </div>
    );
  }

  return (
    <div className="w-full space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300 pb-12">
      {/* Top Header & Overview Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200/80 dark:border-slate-800">
        <div>
          <h2 className="text-[20px] font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            <SlidersHorizontal className="w-5 h-5 text-emerald-500" />
            CRM Workspace Preferences
          </h2>
          <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-0.5">
            Configure regional defaults, currency formatting, timezone calculation, and calendar layouts.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              setPrefs(DEFAULTS);
              save(DEFAULTS);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors border border-slate-200/80 dark:border-slate-800"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Reset Defaults
          </button>
        </div>
      </div>

      {/* KPI Summary Grid (4 Cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* KPI 1: Base Currency */}
        <div className="bg-white dark:bg-[#1a1b1e] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-semibold text-slate-500 dark:text-slate-400">
              Base Currency
            </span>
            <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
              <Coins className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-[22px] font-bold text-slate-900 dark:text-white tracking-tight">
              {currentCurrency.code}
            </span>
            <span className="text-[12px] font-semibold text-emerald-500">
              ({currentCurrency.symbol})
            </span>
          </div>
          <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500 truncate">
            {currentCurrency.label}
          </p>
        </div>

        {/* KPI 2: System Timezone */}
        <div className="bg-white dark:bg-[#1a1b1e] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-semibold text-slate-500 dark:text-slate-400">
              Workspace Timezone
            </span>
            <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
              <Globe className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2">
            <span className="text-[18px] font-bold text-slate-900 dark:text-white tracking-tight truncate block">
              {prefs.timezone.split("/")[1] || prefs.timezone}
            </span>
          </div>
          <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500 truncate">
            Full Zone: {prefs.timezone}
          </p>
        </div>

        {/* KPI 3: Date Format */}
        <div className="bg-white dark:bg-[#1a1b1e] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-semibold text-slate-500 dark:text-slate-400">
              Date Format
            </span>
            <div className="p-2 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
              <CalendarDays className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2">
            <span className="text-[18px] font-bold text-slate-900 dark:text-white tracking-tight">
              {prefs.dateFormat}
            </span>
          </div>
          <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500 truncate">
            Sample: {currentDateSample}
          </p>
        </div>

        {/* KPI 4: Week Start */}
        <div className="bg-white dark:bg-[#1a1b1e] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-semibold text-slate-500 dark:text-slate-400">
              Calendar Start Day
            </span>
            <div className="p-2 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-[20px] font-bold text-slate-900 dark:text-white tracking-tight">
              {prefs.weekStart}
            </span>
          </div>
          <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500 truncate">
            {prefs.includeWeekends ? "Includes Weekends" : "Weekdays Only"}
          </p>
        </div>
      </div>

      {/* Main 2-Column Responsive Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Workspace Locale & Regional Defaults (Span 7) */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white dark:bg-[#1a1b1e] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 shadow-xs space-y-6">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800/80 pb-4">
              <div>
                <h3 className="text-[16px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Globe className="w-4 h-4 text-emerald-500" />
                  Workspace Regional & Financial Defaults
                </h3>
                <p className="text-[12px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Applied to deal valuations, pipeline metrics, reports, and timeline timestamps across the organization.
                </p>
              </div>
            </div>

            {/* Currency Selector */}
            <div className="space-y-2">
              <label className="text-[13px] font-semibold text-slate-800 dark:text-slate-200 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Coins className="w-3.5 h-3.5 text-emerald-500" />
                  Default Currency
                </span>
                <span className="text-[11px] font-normal text-slate-400">
                  Affects deal amounts & report totals
                </span>
              </label>
              <Select
                value={prefs.currency}
                onValueChange={(val) => save({ currency: val })}
              >
                <SelectTrigger className="w-full bg-slate-50/50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 h-10 text-[13px]">
                  <SelectValue placeholder="Select currency" />
                </SelectTrigger>
                <SelectContent className="bg-white dark:bg-[#1a1b1e] border-slate-200 dark:border-slate-800">
                  {CURRENCIES.map((c) => (
                    <SelectItem key={c.code} value={c.code} className="text-[13px] cursor-pointer">
                      <div className="flex items-center justify-between w-full gap-4">
                        <span>{c.label}</span>
                        <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                          {c.symbol}
                        </span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Timezone Selector */}
            <div className="space-y-2">
              <label className="text-[13px] font-semibold text-slate-800 dark:text-slate-200 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 text-emerald-500" />
                  System Timezone
                </span>
                <span className="text-[11px] font-normal text-slate-400">
                  Reminders & activity logs use this zone
                </span>
              </label>
              <Select
                value={prefs.timezone}
                onValueChange={(val) => save({ timezone: val })}
              >
                <SelectTrigger className="w-full bg-slate-50/50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 h-10 text-[13px]">
                  <SelectValue placeholder="Select timezone" />
                </SelectTrigger>
                <SelectContent className="bg-white dark:bg-[#1a1b1e] border-slate-200 dark:border-slate-800">
                  {TIMEZONES.map((tz) => (
                    <SelectItem key={tz.value} value={tz.value} className="text-[13px] cursor-pointer">
                      {tz.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Date Format Selector */}
            <div className="space-y-2">
              <label className="text-[13px] font-semibold text-slate-800 dark:text-slate-200 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <CalendarDays className="w-3.5 h-3.5 text-amber-500" />
                  Date Format Standard
                </span>
                <span className="text-[11px] font-normal text-slate-400">
                  Interface tables & exported documents
                </span>
              </label>
              <Select
                value={prefs.dateFormat}
                onValueChange={(val) => save({ dateFormat: val })}
              >
                <SelectTrigger className="w-full bg-slate-50/50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 h-10 text-[13px]">
                  <SelectValue placeholder="Select date format" />
                </SelectTrigger>
                <SelectContent className="bg-white dark:bg-[#1a1b1e] border-slate-200 dark:border-slate-800">
                  {DATE_FORMATS.map((fmt) => (
                    <SelectItem key={fmt.value} value={fmt.value} className="text-[13px] cursor-pointer">
                      <div className="flex items-center justify-between w-full gap-4">
                        <span className="font-mono">{fmt.label}</span>
                        <span className="text-[11px] text-slate-400">e.g. {fmt.sample}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Week Start Day Selector */}
            <div className="space-y-2">
              <label className="text-[13px] font-semibold text-slate-800 dark:text-slate-200 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-purple-500" />
                  Week Starts On
                </span>
                <span className="text-[11px] font-normal text-slate-400">
                  Determines calendar grid layout
                </span>
              </label>
              <Select
                value={prefs.weekStart}
                onValueChange={(val) => save({ weekStart: val })}
              >
                <SelectTrigger className="w-full bg-slate-50/50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 h-10 text-[13px]">
                  <SelectValue placeholder="Select start day" />
                </SelectTrigger>
                <SelectContent className="bg-white dark:bg-[#1a1b1e] border-slate-200 dark:border-slate-800">
                  {WEEK_STARTS.map((ws) => (
                    <SelectItem key={ws.value} value={ws.value} className="text-[13px] cursor-pointer">
                      {ws.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Formatting Live Preview Strip */}
            <div className="mt-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
                  Live Formatting Preview
                </span>
                <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                  Active
                </span>
              </div>
              <div className="grid grid-cols-2 gap-4 text-[12px] pt-1">
                <div>
                  <div className="text-slate-400 text-[11px]">Formatted Deal Value</div>
                  <div className="font-semibold text-slate-800 dark:text-slate-200 font-mono mt-0.5">
                    {currentCurrency.symbol} 4,850,000.00
                  </div>
                </div>
                <div>
                  <div className="text-slate-400 text-[11px]">Formatted Timestamp</div>
                  <div className="font-semibold text-slate-800 dark:text-slate-200 font-mono mt-0.5">
                    {currentDateSample} (GMT+5:30)
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Calendar Display & Personal Settings (Span 5) */}
        <div className="lg:col-span-5 space-y-6">
          {/* Calendar Display Preferences */}
          <div className="bg-white dark:bg-[#1a1b1e] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 shadow-xs space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800/80 pb-3">
              <h3 className="text-[16px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Calendar className="w-4 h-4 text-purple-500" />
                Calendar Display Rules
              </h3>
            </div>

            {/* Toggle 1: Include Weekends */}
            <div className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-900/40">
              <div className="space-y-0.5 pr-4">
                <div className="text-[13px] font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                  Include Weekends
                </div>
                <div className="text-[12px] text-slate-500 dark:text-slate-400">
                  Display Saturday and Sunday columns on the CRM activity calendar view.
                </div>
              </div>
              <Switch
                checked={!!prefs.includeWeekends}
                onCheckedChange={(checked) => save({ includeWeekends: checked })}
              />
            </div>

            {/* Toggle 2: Compact Week */}
            <div className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-900/40">
              <div className="space-y-0.5 pr-4">
                <div className="text-[13px] font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                  Compact Week Layout
                </div>
                <div className="text-[12px] text-slate-500 dark:text-slate-400">
                  Reduce hour grid height for denser daily schedule overview.
                </div>
              </div>
              <Switch
                checked={!!prefs.compactWeek}
                onCheckedChange={(checked) => save({ compactWeek: checked })}
              />
            </div>
          </div>

          {/* Personal Settings Card */}
          <div className="bg-gradient-to-br from-emerald-500/5 via-purple-500/5 to-slate-50/50 dark:from-emerald-500/10 dark:via-purple-500/10 dark:to-slate-900/50 border border-emerald-500/20 dark:border-emerald-500/30 rounded-2xl p-6 shadow-xs space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-emerald-500 text-white shadow-md shadow-emerald-500/20">
                <User className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-[15px] font-bold text-slate-900 dark:text-white">
                  Personal Account Preferences
                </h4>
                <p className="text-[12px] text-slate-500 dark:text-slate-400">
                  Theme mode, profile details & personal email signatures
                </p>
              </div>
            </div>

            <p className="text-[12px] text-slate-600 dark:text-slate-300 leading-relaxed">
              Looking to customize your personal avatar, notification preferences, dark mode theme toggle, or password credentials? Manage your user account on your personal profile page.
            </p>

            <SuiteLink href="/profile" suite="erp" className="block">
              <button className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 text-[13px] font-semibold transition-all shadow-sm">
                <span>Go to Personal Profile</span>
                <ExternalLink className="w-4 h-4" />
              </button>
            </SuiteLink>
          </div>
        </div>
      </div>

      {/* Floating Save Status Toast Indicator */}
      {saving && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-[12px] font-semibold shadow-2xl flex items-center gap-2 animate-in fade-in slide-in-from-bottom-3 duration-200">
          <RefreshCw className="w-3.5 h-3.5 animate-spin text-emerald-400 dark:text-emerald-600" />
          <span>Saving workspace preferences…</span>
        </div>
      )}
    </div>
  );
}

