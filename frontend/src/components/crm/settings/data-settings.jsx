"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import { 
  Database, 
  Upload, 
  ArrowDownToLine, 
  History, 
  GitMerge, 
  Clock, 
  FileSpreadsheet, 
  Users, 
  HardDrive,
  Sparkles,
  ArrowRight
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Btn, Toggle } from "./ui";

const API = process.env.NEXT_PUBLIC_API_BASE_URL;

const SCHEDULES = [
  "Daily at 03:00",
  "Daily at 06:00",
  "Weekly on Sunday",
  "Twice a day",
];
const RETENTIONS = ["30 days", "90 days", "1 year", "Forever"];

export default function DataSettings() {
  const router = useRouter();
  const { data: session, status: authStatus } = useSession();
  const api = useMemo(
    () => ({
      Authorization: `Bearer ${session?.accessToken}`,
      "Content-Type": "application/json",
    }),
    [session?.accessToken]
  );
  const authed = authStatus === "authenticated" && !!session?.accessToken;

  const [loading, setLoading] = useState(true);
  const [backups, setBackups] = useState({});
  const [dupGroups, setDupGroups] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!authed) return;
    setLoading(true);
    try {
      const [cfgRes, dupRes] = await Promise.all([
        fetch(`${API}/crm/settings`, { headers: api }),
        fetch(`${API}/crm/contacts/duplicates`, { headers: api }),
      ]);
      const [cfg, dup] = await Promise.all([
        cfgRes.json().catch(() => ({})),
        dupRes.json().catch(() => ({})),
      ]);
      if (!cfgRes.ok) throw new Error(cfg.message || "Failed to load settings");
      setBackups(cfg?.data?.backups || {});
      if (dupRes.ok) {
        const groups = Array.isArray(dup?.data)
          ? dup.data
          : Array.isArray(dup?.data?.groups)
            ? dup.data.groups
            : [];
        setDupGroups(groups.length);
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [api, authed]);

  useEffect(() => {
    load();
  }, [load]);

  const saveBackups = async (patch, successMessage) => {
    setSaving(true);
    try {
      const res = await fetch(`${API}/crm/settings`, {
        method: "POST",
        headers: api,
        body: JSON.stringify({ backups: patch }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.status !== "success")
        throw new Error(data.message || "Failed to save settings");
      setBackups(data?.data?.backups || {});
      if (successMessage) toast.success(successMessage);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="w-full py-16 flex flex-col items-center justify-center gap-3 text-slate-400">
        <div className="size-8 rounded-full border-2 border-emerald-500 border-t-transparent animate-spin" />
        <p className="text-xs font-semibold">Loading Data Management Configuration…</p>
      </div>
    );
  }

  return (
    <div className="w-full space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-500 pb-12">
      
      {/* Executive KPI Top Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Automatic Backups", value: backups.auto !== false ? "Active" : "Disabled", icon: HardDrive, iconCls: "bg-emerald-500/10 border-emerald-500/20 text-emerald-600" },
          { label: "Snapshot Schedule", value: backups.schedule || "Daily 03:00", icon: Clock, iconCls: "bg-emerald-500/10 border-emerald-500/20 text-emerald-600" },
          { label: "Backup Retention", value: backups.retention || "30 days", icon: History, iconCls: "bg-amber-500/10 border-amber-500/20 text-amber-600" },
          { label: "Duplicate Status", value: dupGroups === null ? "Scanning..." : dupGroups === 0 ? "Clean" : `${dupGroups} Groups`, icon: GitMerge, iconCls: "bg-rose-500/10 border-rose-500/20 text-rose-600" },
        ].map((card, idx) => (
          <div
            key={card.label}
            className="p-5 bg-white dark:bg-[#1a1b1e] border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs flex items-center justify-between transition-all duration-300 animate-in fade-in slide-in-from-bottom-2 fill-mode-both hover:shadow-md"
            style={{ animationDelay: `${idx * 60}ms` }}
          >
            <div>
              <p className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 uppercase">{card.label}</p>
              <p className="text-xl font-bold text-slate-900 dark:text-white tabular-nums mt-1">
                {card.value}
              </p>
            </div>
            <div className={cn("p-3 border rounded-xl shrink-0", card.iconCls)}>
              <card.icon className="w-5 h-5" />
            </div>
          </div>
        ))}
      </div>

      {/* Toolbar / Actions Header */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 p-4 bg-white dark:bg-[#1a1b1e] border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs">
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">Data Governance & Storage</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Data imports, full workspace exports, scheduled snapshots and deduplication</p>
        </div>
        <div className="flex items-center gap-2">
          <Btn
            variant="outline"
            className="!px-3.5 !py-2 !text-xs font-semibold shrink-0"
            onClick={() => router.push("/crm/export")}
          >
            <ArrowDownToLine className="w-3.5 h-3.5 mr-1.5" /> Export Data
          </Btn>
          <Btn
            variant="outline"
            className="!px-3.5 !py-2 !text-xs font-semibold shrink-0"
            onClick={() => router.push("/crm/import")}
          >
            <Upload className="w-3.5 h-3.5 mr-1.5" /> Import Data
          </Btn>
        </div>
      </div>

      {/* Main 2-Column Responsive Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* Left Column (Span 7): Import & Export Cards */}
        <div className="lg:col-span-7 space-y-8">
          
          {/* Data Import Card */}
          <div className="bg-white dark:bg-[#1a1b1e] border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
            <div className="p-6 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-emerald-500/10 text-emerald-600 rounded-xl">
                  <Upload className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">Import Records & Sources</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Migrate contacts, companies and deals into your CRM</p>
                </div>
              </div>
              <Btn
                variant="outline"
                className="!px-3 !py-1.5 !text-xs font-semibold"
                onClick={() => router.push("/crm/import")}
              >
                Import Wizard
              </Btn>
            </div>

            <div className="p-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
              {[
                {
                  label: "Spreadsheet Import",
                  desc: "CSV, XLSX files for contacts, deals & products",
                  icon: FileSpreadsheet,
                  color: "text-emerald-600 bg-emerald-500/10 border-emerald-500/20",
                },
                {
                  label: "Google Contacts",
                  desc: "Direct cloud sync for people directories",
                  icon: Users,
                  color: "text-sky-600 bg-sky-500/10 border-sky-500/20",
                },
                {
                  label: "CRM Migration",
                  desc: "Pipedrive, HubSpot, Salesforce imports",
                  icon: Database,
                  color: "text-purple-600 bg-purple-500/10 border-purple-500/20",
                },
              ].map((src, idx) => (
                <button
                  key={src.label}
                  type="button"
                  style={{ animationDelay: `${idx * 50}ms` }}
                  className="p-4 rounded-xl border border-slate-200/60 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/30 hover:border-emerald-500/50 transition-all text-left flex flex-col justify-between gap-3 group animate-in fade-in fill-mode-both"
                  onClick={() => router.push("/crm/import")}
                >
                  <div className={cn("p-2.5 rounded-lg border w-fit transition-transform group-hover:scale-105", src.color)}>
                    <src.icon className="w-4.5 h-4.5" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-slate-900 dark:text-white">{src.label}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-0.5">{src.desc}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Data Export Card */}
          <div className="bg-white dark:bg-[#1a1b1e] border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
            <div className="p-6 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-emerald-500/10 text-emerald-600 rounded-xl">
                  <ArrowDownToLine className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">Full Workspace Export</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Export CRM data into portable CSV, XLSX or JSON formats</p>
                </div>
              </div>
              <Btn
                variant="outline"
                className="!px-3 !py-1.5 !text-xs font-semibold"
                onClick={() => router.push("/crm/export")}
              >
                Export Engine
              </Btn>
            </div>

            <div className="p-6 space-y-4">
              <p className="text-xs text-slate-600 dark:text-slate-300 font-medium leading-relaxed">
                Download deals, people, business organizations, leads, and activity history into spreadsheet formats with custom field filters and date ranges.
              </p>
              <div className="pt-2">
                <Btn
                  variant="outline"
                  className="w-full !justify-center !py-2.5 !text-xs font-semibold"
                  onClick={() => router.push("/crm/export")}
                >
                  <ArrowDownToLine className="w-3.5 h-3.5 mr-1.5 text-emerald-500" /> Start Data Export
                </Btn>
              </div>
            </div>
          </div>

        </div>

        {/* Right Column (Span 5): Backups & Deduplication */}
        <div className="lg:col-span-5 space-y-8">
          
          {/* Backups & Snapshots Card */}
          <div className="bg-white dark:bg-[#1a1b1e] border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
            <div className="p-6 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-amber-500/10 text-amber-600 rounded-xl">
                  <History className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">Snapshots & Recovery</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Automatic workspace backups & restore wizard</p>
                </div>
              </div>
              <Btn
                variant="outline"
                className="!px-3 !py-1.5 !text-xs font-semibold"
                onClick={() => router.push("/crm/restore")}
              >
                Restore
              </Btn>
            </div>

            <div className="p-6 space-y-5">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">Automatic System Backups</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                    Take automated database snapshots on schedule.
                  </p>
                </div>
                <Toggle
                  on={backups.auto !== false}
                  onChange={(v) => saveBackups({ ...backups, auto: v }, "Backup preference updated")}
                  ariaLabel="Automatic backups"
                />
              </div>

              <div>
                <label htmlFor="backupSchedule" className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1.5">
                  Backup Frequency
                </label>
                <Select
                  value={backups.schedule || SCHEDULES[0]}
                  onValueChange={(v) => saveBackups({ ...backups, schedule: v }, "Schedule updated")}
                >
                  <SelectTrigger id="backupSchedule" className="w-full text-xs">
                    <SelectValue placeholder="Select schedule" />
                  </SelectTrigger>
                  <SelectContent>
                    {SCHEDULES.map((s) => (
                      <SelectItem key={s} value={s} className="text-xs">{s}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label htmlFor="backupRetention" className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1.5">
                  Snapshot Retention
                </label>
                <Select
                  value={backups.retention || RETENTIONS[0]}
                  onValueChange={(v) => saveBackups({ ...backups, retention: v }, "Retention updated")}
                >
                  <SelectTrigger id="backupRetention" className="w-full text-xs">
                    <SelectValue placeholder="Select retention" />
                  </SelectTrigger>
                  <SelectContent>
                    {RETENTIONS.map((r) => (
                      <SelectItem key={r} value={r} className="text-xs">{r}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800/60">
                <Btn
                  variant="outline"
                  className="w-full !justify-center !py-2 !text-xs font-semibold"
                  onClick={() => router.push("/crm/restore")}
                >
                  <History className="w-3.5 h-3.5 mr-1.5 text-amber-500" /> Open Restore Wizard
                </Btn>
              </div>
            </div>
          </div>

          {/* Merge Duplicates Card */}
          <div className="bg-white dark:bg-[#1a1b1e] border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
            <div className="p-6 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-rose-500/10 text-rose-600 rounded-xl">
                  <GitMerge className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">Contact Deduplication</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Merge duplicate contact and company records</p>
                </div>
              </div>
              <Btn
                variant="outline"
                className="!px-3 !py-1.5 !text-xs font-semibold"
                onClick={() => router.push("/crm/contacts/merge")}
              >
                Merge Now
              </Btn>
            </div>

            <div className="p-6 space-y-4">
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/40 border border-slate-200/60 dark:border-slate-800">
                <p className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-rose-500" />
                  Deduplication Scanner Status
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-1">
                  {dupGroups === null
                    ? "Scanning directory for duplicate contacts…"
                    : dupGroups === 0
                      ? "No duplicate groups detected. Contact database is clean."
                      : `${dupGroups} duplicate group${dupGroups === 1 ? "" : "s"} detected. Merge them in one pass without losing history.`}
                </p>
              </div>

              <Btn
                variant="outline"
                className="w-full !justify-center !py-2.5 !text-xs font-semibold"
                onClick={() => router.push("/crm/contacts/merge")}
              >
                Review & Merge Duplicates <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
              </Btn>
            </div>
          </div>

        </div>

      </div>

      {/* Floating Save Toast */}
      {saving && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold shadow-xl flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2">
          <div className="size-3 rounded-full border-2 border-emerald-400 border-t-transparent animate-spin" />
          Saving changes…
        </div>
      )}
    </div>
  );
}
