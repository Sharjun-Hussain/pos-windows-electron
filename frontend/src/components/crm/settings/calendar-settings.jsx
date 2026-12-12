"use client";

import React, { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import { 
  CalendarDays, 
  RefreshCw, 
  CheckCircle2, 
  Zap, 
  ShieldCheck, 
  ArrowRight,
  Sparkles,
  Check
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Btn, Modal, Toggle } from "./ui";

const API = process.env.NEXT_PUBLIC_API_BASE_URL;

const PROVIDERS = [
  {
    id: "google",
    title: "Google Calendar",
    subtitle: "Google Workspace & Personal Google Accounts",
    desc: "Automatically push CRM activities and sync your Google Calendar schedule in real-time.",
    iconCls: "bg-emerald-500/10 text-emerald-600 border-emerald-500/20",
    color: "#10b981",
  },
  {
    id: "microsoft",
    title: "Outlook / Microsoft 365",
    subtitle: "Microsoft Exchange & Office 365 Suites",
    desc: "Connect Microsoft Graph to sync Outlook meetings, video links and busy availability.",
    iconCls: "bg-sky-500/10 text-sky-600 border-sky-500/20",
    color: "#0ea5e9",
  },
];

export default function CalendarSettings() {
  const { data: session, status } = useSession();
  const [loading, setLoading] = useState(true);
  const [connections, setConnections] = useState({
    google: null,
    microsoft: null,
  });
  const [msConfigured, setMsConfigured] = useState(true);
  const [busy, setBusy] = useState(null);
  const [confirmDisconnect, setConfirmDisconnect] = useState(null);

  const auth = () => ({
    Authorization: `Bearer ${session?.accessToken}`,
  });

  const load = async () => {
    const res = await fetch(`${API}/crm/calendar/status`, {
      headers: auth(),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || "Failed to load status");
    setConnections({
      google: data.data?.google || null,
      microsoft: data.data?.microsoft || null,
    });
    setMsConfigured(data.data?.microsoft_configured !== false);
  };

  useEffect(() => {
    if (status !== "authenticated" || !session?.accessToken) return;
    (async () => {
      setLoading(true);
      try {
        await load();
      } catch (err) {
        toast.error(err.message || "Failed to load calendar status");
      } finally {
        setLoading(false);
      }
    })();
  }, [status, session]);

  const connect = async (provider) => {
    setBusy(provider);
    try {
      const res = await fetch(
        `${API}/crm/calendar/auth-url?provider=${provider}`,
        { headers: auth() }
      );
      const data = await res.json();
      if (res.ok && data.data?.url) {
        window.location.href = data.data.url;
      } else {
        toast.error(data.message || "Failed to start sign-in");
        setBusy(null);
      }
    } catch {
      toast.error("Failed to start sign-in");
      setBusy(null);
    }
  };

  const toggle = async (provider, key, value) => {
    setConnections((prev) => ({
      ...prev,
      [provider]: prev[provider]
        ? { ...prev[provider], [key]: value }
        : prev[provider],
    }));
    try {
      const res = await fetch(`${API}/crm/calendar/toggles`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...auth() },
        body: JSON.stringify({ provider, [key]: value }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || "Failed to save preference");
      }
      toast.success("Calendar preference updated");
    } catch (err) {
      toast.error(err.message);
      load().catch(() => {});
    }
  };

  const disconnect = async (provider) => {
    try {
      const res = await fetch(`${API}/crm/calendar/disconnect`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...auth() },
        body: JSON.stringify({ provider }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || "Failed to disconnect");
      }
      toast.success("Calendar disconnected");
      setConfirmDisconnect(null);
      await load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const syncNow = async () => {
    setBusy("sync");
    try {
      const res = await fetch(`${API}/crm/calendar/sync-now`, {
        method: "POST",
        headers: auth(),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Sync failed");
      toast.success(data.message || "Calendar synchronization complete");
      await load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(null);
    }
  };

  const activeConnCount = (connections.google ? 1 : 0) + (connections.microsoft ? 1 : 0);

  if (loading) {
    return (
      <div className="w-full py-16 flex flex-col items-center justify-center gap-3 text-slate-400">
        <div className="size-8 rounded-full border-2 border-emerald-500 border-t-transparent animate-spin" />
        <p className="text-xs font-semibold">Loading Calendar Synchronization Status…</p>
      </div>
    );
  }

  return (
    <div className="w-full space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-500 pb-12">
      
      {/* Executive KPI Top Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Active Connections", value: `${activeConnCount} / 2 Connected`, icon: CalendarDays, iconCls: "bg-emerald-500/10 border-emerald-500/20 text-emerald-600" },
          { label: "Google Workspace", value: connections.google ? "Connected" : "Disconnected", sub: connections.google?.email, icon: CheckCircle2, iconCls: connections.google ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-600" : "bg-slate-500/10 border-slate-500/20 text-slate-400" },
          { label: "Outlook / Office 365", value: connections.microsoft ? "Connected" : msConfigured ? "Ready" : "Config Needed", sub: connections.microsoft?.email, icon: CheckCircle2, iconCls: connections.microsoft ? "bg-sky-500/10 border-sky-500/20 text-sky-600" : "bg-slate-500/10 border-slate-500/20 text-slate-400" },
          { label: "Sync Engine", value: "2-Way Realtime", sub: "Auto push & pull", icon: Zap, iconCls: "bg-amber-500/10 border-amber-500/20 text-amber-600" },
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
              {card.sub && <p className="text-xs font-medium text-slate-400 truncate max-w-[150px] mt-0.5">{card.sub}</p>}
            </div>
            <div className={cn("p-3 border rounded-xl shrink-0", card.iconCls)}>
              <card.icon className="w-5 h-5" />
            </div>
          </div>
        ))}
      </div>

      {/* Sync Control Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-5 bg-white dark:bg-[#1a1b1e] border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs">
        <div className="flex items-center gap-3.5">
          <div className="p-3 bg-emerald-500/10 text-emerald-600 border border-emerald-500/20 rounded-xl">
            <RefreshCw className={cn("w-5 h-5", busy === "sync" && "animate-spin")} />
          </div>
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">Calendar Synchronization Hub</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Keep your CRM schedule in sync with external calendars</p>
          </div>
        </div>
        <Btn
          onClick={syncNow}
          disabled={busy === "sync"}
          className="!px-4 !py-2.5 !text-xs font-semibold shrink-0"
        >
          <RefreshCw className={cn("w-3.5 h-3.5 mr-1.5", busy === "sync" && "animate-spin")} />
          {busy === "sync" ? "Synchronizing…" : "Sync All Now"}
        </Btn>
      </div>

      {/* Main 2-Column Responsive Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* Left Column (Span 7): Provider Accounts */}
        <div className="lg:col-span-7 space-y-6">
          
          {PROVIDERS.map((p, idx) => {
            const conn = connections[p.id];
            const blocked = p.id === "microsoft" && !msConfigured;
            return (
              <div
                key={p.id}
                style={{ animationDelay: `${idx * 80}ms` }}
                className="bg-white dark:bg-[#1a1b1e] border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden transition-all duration-300 animate-in fade-in slide-in-from-left-2 fill-mode-both"
              >
                <div className="p-6 border-b border-slate-100 dark:border-slate-800/80 flex items-start justify-between gap-4">
                  <div className="flex items-start gap-4">
                    <div className={cn("p-3 border rounded-2xl shrink-0 mt-0.5", p.iconCls)}>
                      <CalendarDays className="w-6 h-6" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-semibold text-slate-900 dark:text-white">{p.title}</h3>
                        <span className={cn(
                          "px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide",
                          conn ? "bg-emerald-100 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" : "bg-slate-100 dark:bg-slate-800 text-slate-400"
                        )}>
                          {conn ? "Connected" : "Not Linked"}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-1">{p.desc}</p>
                    </div>
                  </div>
                </div>

                <div className="p-6 space-y-4">
                  {conn ? (
                    <>
                      <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/40 border border-slate-200/60 dark:border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                        <div>
                          <p className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                            <Check className="w-3.5 h-3.5 text-emerald-500" />
                            {conn.email || "Active User Connection"}
                          </p>
                          <p className="text-[11px] text-slate-400 dark:text-slate-500 font-medium mt-0.5">
                            {conn.last_synced_at
                              ? `Last synchronized on ${new Date(conn.last_synced_at).toLocaleDateString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}`
                              : "Ready for automatic sync"}
                          </p>
                        </div>
                        <Btn
                          variant="outline"
                          className="!px-3 !py-1.5 !text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 border-rose-200 dark:border-rose-900/40 shrink-0"
                          onClick={() => setConfirmDisconnect(p.id)}
                        >
                          Disconnect
                        </Btn>
                      </div>

                      <div className="divide-y divide-slate-100 dark:divide-slate-800/60 pt-2">
                        <div className="py-3 flex items-center justify-between gap-4">
                          <div>
                            <p className="text-xs font-semibold text-slate-900 dark:text-white">Push CRM Activities</p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                              Write new meetings, calls and tasks assigned to you straight to your calendar.
                            </p>
                          </div>
                          <Toggle
                            on={conn.sync_activities !== false}
                            onChange={(v) => toggle(p.id, "sync_activities", v)}
                            ariaLabel={`${p.title} activity push`}
                          />
                        </div>

                        <div className="py-3 flex items-center justify-between gap-4">
                          <div>
                            <p className="text-xs font-semibold text-slate-900 dark:text-white">Pull Busy Slots & Availability</p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                              Prevent double-booking by importing external calendar events as busy slots.
                            </p>
                          </div>
                          <Toggle
                            on={conn.sync_busy !== false}
                            onChange={(v) => toggle(p.id, "sync_busy", v)}
                            ariaLabel={`${p.title} busy slot pull`}
                          />
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="p-4 rounded-xl bg-slate-50/60 dark:bg-slate-900/30 border border-slate-200/60 dark:border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                      <div>
                        <p className="text-xs font-semibold text-slate-900 dark:text-white">
                          {blocked ? "Backend Environment Setup Required" : "Connect your account"}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                          {blocked
                            ? "Provide MS_CLIENT_ID and MS_CLIENT_SECRET in backend .env to enable Microsoft authentication."
                            : "Grant permission to sync your personal or work calendar schedule."}
                        </p>
                      </div>
                      <Btn
                        onClick={() => connect(p.id)}
                        disabled={busy === p.id || blocked}
                        className="!px-4 !py-2 !text-xs font-semibold shrink-0"
                      >
                        {busy === p.id ? "Connecting…" : `Connect ${p.title}`}
                      </Btn>
                    </div>
                  )}
                </div>
              </div>
            );
          })}

        </div>

        {/* Right Column (Span 5): Sync Guides & Granular Sync Link */}
        <div className="lg:col-span-5 space-y-6">
          
          {/* Advanced Sync Page Card */}
          <div className="p-6 bg-linear-to-br from-emerald-500/10 via-emerald-500/5 to-transparent border border-emerald-500/20 rounded-2xl shadow-xs space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-emerald-500/20 text-emerald-600 rounded-xl">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">Advanced Sync Rules</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Configure deep calendar push options</p>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed font-medium">
              Manage custom event colors, default notification alerts, automated meeting link generation (Google Meet / Microsoft Teams), and cross-team availability rules.
            </p>

            <Btn
              variant="outline"
              className="w-full !justify-center !py-2.5 !text-xs font-semibold bg-white dark:bg-[#1a1b1e]"
              onClick={() => {
                window.location.href = "/crm/settings/calendar-sync";
              }}
            >
              Open Dedicated Sync Engine <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
            </Btn>
          </div>

          {/* Feature Highlights Card */}
          <div className="bg-white dark:bg-[#1a1b1e] border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
            <div className="p-6 border-b border-slate-100 dark:border-slate-800/80 flex items-center gap-3">
              <div className="p-2.5 bg-sky-500/10 text-sky-600 rounded-xl">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">How Synchronization Works</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Enterprise security & data protection</p>
              </div>
            </div>

            <div className="p-6 space-y-4">
              {[
                { title: "Real-time Automatic Push", desc: "Activities created in CRM update your primary calendar within seconds." },
                { title: "Privacy Preserved", desc: "Private personal events imported from Google or Outlook hide title details from teammates." },
                { title: "OAuth 2.0 Security", desc: "Your passwords are never stored. Access tokens are encrypted at rest." },
              ].map((item) => (
                <div key={item.title} className="flex items-start gap-3">
                  <div className="size-5 rounded-full bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0 mt-0.5">
                    <Check className="w-3 h-3" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-slate-900 dark:text-white">{item.title}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-0.5">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

        </div>

      </div>

      {/* Disconnect Modal */}
      <Modal
        open={!!confirmDisconnect}
        onClose={() => setConfirmDisconnect(null)}
        title="Disconnect Calendar Integration?"
        desc="CRM activities will no longer push to this external calendar."
        footer={
          <>
            <Btn variant="ghost" onClick={() => setConfirmDisconnect(null)}>
              Cancel
            </Btn>
            <Btn variant="danger" onClick={() => disconnect(confirmDisconnect)}>
              Disconnect Integration
            </Btn>
          </>
        }
      >
        <p className="text-xs text-slate-600 dark:text-slate-300">
          Disconnecting stops automatic synchronization. Existing calendar events previously created will remain in your external calendar until deleted manually.
        </p>
      </Modal>

    </div>
  );
}
