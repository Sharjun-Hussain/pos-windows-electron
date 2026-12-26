"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import Link from "next/link";
import { toast } from "sonner";
import { 
  KeyRound, 
  Webhook, 
  Plus, 
  Trash2, 
  Copy, 
  Check, 
  RefreshCw, 
  Share2, 
  Blocks, 
  Activity, 
  Server, 
  Code, 
  ExternalLink, 
  ShieldCheck, 
  Sparkles,
  Send,
  CheckCircle2,
  AlertCircle,
  Terminal,
  Clock,
  User,
  Zap
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";

const API = process.env.NEXT_PUBLIC_API_BASE_URL;

const relTime = (iso) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Never used";
  const mins = Math.floor((Date.now() - d.getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
};

const fmtDate = (iso) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

export default function IntegrationSettings() {
  const { data: session, status: authStatus } = useSession();
  const api = useMemo(
    () => ({
      Authorization: `Bearer ${session?.accessToken}`,
      "Content-Type": "application/json",
    }),
    [session?.accessToken],
  );
  const authed = authStatus === "authenticated" && !!session?.accessToken;

  const [loading, setLoading] = useState(true);
  const [keys, setKeys] = useState([]);
  const [hooks, setHooks] = useState([]);
  const [events, setEvents] = useState([]);
  const [apps, setApps] = useState([]);
  const [newSecret, setNewSecret] = useState(null);
  const [keyModal, setKeyModal] = useState(false);
  const [keyForm, setKeyForm] = useState("");
  const [hookModal, setHookModal] = useState(false);
  const [hookForm, setHookForm] = useState({ url: "", events: [] });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!authed) return;
    setLoading(true);
    try {
      const [kRes, hRes, eRes, aRes] = await Promise.all([
        fetch(`${API}/crm/integrations/keys`, { headers: api }),
        fetch(`${API}/crm/integrations/webhooks`, { headers: api }),
        fetch(`${API}/crm/integrations/events`, { headers: api }),
        fetch(`${API}/crm/integrations/connected`, { headers: api }),
      ]);
      const [k, h, e, a] = await Promise.all([
        kRes.json().catch(() => ({})),
        hRes.json().catch(() => ({})),
        eRes.json().catch(() => ({})),
        aRes.json().catch(() => ({})),
      ]);
      if (!kRes.ok) throw new Error(k.message || "Failed to load API keys");
      setKeys(Array.isArray(k?.data) ? k.data : []);
      if (hRes.ok) setHooks(Array.isArray(h?.data) ? h.data : []);
      if (eRes.ok)
        setEvents(
          (Array.isArray(e?.data) ? e.data : []).map((x) =>
            typeof x === "string" ? x : x.value,
          ),
        );
      if (aRes.ok) setApps(Array.isArray(a?.data) ? a.data : []);
    } catch (err) {
      toast.error(err.message || "Error loading integrations");
    } finally {
      setLoading(false);
    }
  }, [api, authed]);

  useEffect(() => {
    load();
  }, [load]);

  const createKey = async () => {
    if (!keyForm.trim()) return toast.error("Please give the API key a label");
    setSaving(true);
    try {
      const res = await fetch(`${API}/crm/integrations/keys`, {
        method: "POST",
        headers: api,
        body: JSON.stringify({ name: keyForm.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.status !== "success")
        throw new Error(data.message || "Failed to create key");
      setNewSecret(data.data);
      setKeyForm("");
      setKeyModal(false);
      toast.success("API Key generated successfully");
      load();
    } catch (err) {
      toast.error(err.message || "Error creating key");
    } finally {
      setSaving(false);
    }
  };

  const revokeKey = async (id, name) => {
    try {
      const res = await fetch(`${API}/crm/integrations/keys/${id}`, {
        method: "DELETE",
        headers: api,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.status !== "success")
        throw new Error(data.message || "Failed to revoke key");
      setKeys((prev) => prev.filter((k) => k.id !== id));
      toast.success(`Key "${name}" revoked`);
    } catch (err) {
      toast.error(err.message || "Error revoking key");
    }
  };

  const toggleHookEvent = (ev) => {
    setHookForm((f) => ({
      ...f,
      events: f.events.includes(ev)
        ? f.events.filter((x) => x !== ev)
        : [...f.events, ev],
    }));
  };

  const addHook = async () => {
    if (!/^https?:\/\//i.test(hookForm.url.trim()))
      return toast.error("Enter a valid http(s) URL");
    if (hookForm.events.length === 0)
      return toast.error("Select at least one event subscription");
    setSaving(true);
    try {
      const res = await fetch(`${API}/crm/integrations/webhooks`, {
        method: "POST",
        headers: api,
        body: JSON.stringify({
          url: hookForm.url.trim(),
          events: hookForm.events,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.status !== "success")
        throw new Error(data.message || "Failed to add endpoint");
      setHooks((prev) => [data.data, ...prev]);
      setHookModal(false);
      setHookForm({ url: "", events: [] });
      toast.success("Webhook endpoint added successfully");
    } catch (err) {
      toast.error(err.message || "Error adding endpoint");
    } finally {
      setSaving(false);
    }
  };

  const toggleHook = async (hook) => {
    try {
      const res = await fetch(`${API}/crm/integrations/webhooks/${hook.id}`, {
        method: "PATCH",
        headers: api,
        body: JSON.stringify({ is_active: !hook.is_active }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.status !== "success")
        throw new Error(data.message || "Failed to toggle webhook");
      setHooks((prev) => prev.map((h) => (h.id === hook.id ? data.data : h)));
      toast.success(`Webhook endpoint ${!hook.is_active ? "activated" : "paused"}`);
    } catch (err) {
      toast.error(err.message || "Error updating webhook");
    }
  };

  const deleteHook = async (hook) => {
    try {
      const res = await fetch(`${API}/crm/integrations/webhooks/${hook.id}`, {
        method: "DELETE",
        headers: api,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.status !== "success")
        throw new Error(data.message || "Failed to delete endpoint");
      setHooks((prev) => prev.filter((h) => h.id !== hook.id));
      toast.success("Webhook endpoint deleted");
    } catch (err) {
      toast.error(err.message || "Error deleting endpoint");
    }
  };

  const testHook = async (hook) => {
    try {
      const res = await fetch(
        `${API}/crm/integrations/webhooks/${hook.id}/test`,
        { method: "POST", headers: api },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.status !== "success")
        throw new Error(data.message || "Test failed");
      toast.success(data.message || "Test event dispatched successfully");
      load();
    } catch (err) {
      toast.error(err.message || "Error sending test webhook");
    }
  };

  const connectedAppsCount = useMemo(() => {
    return apps.filter((a) => a.connected).length;
  }, [apps]);

  const activeHooksCount = useMemo(() => {
    return hooks.filter((h) => h.is_active).length;
  }, [hooks]);

  if (loading) {
    return (
      <div className="w-full py-16 flex flex-col items-center justify-center space-y-3 text-slate-400">
        <RefreshCw className="w-6 h-6 animate-spin text-emerald-500" />
        <span className="text-[13px] font-medium">Loading developer integrations…</span>
      </div>
    );
  }

  return (
    <div className="w-full space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300 pb-12">
      {/* Top Header & Overview Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200/80 dark:border-slate-800">
        <div>
          <h2 className="text-[20px] font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            <Blocks className="w-5 h-5 text-emerald-500" />
            Developer Integrations & APIs
          </h2>
          <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-0.5">
            Manage machine API access keys, webhooks, real-time event streams, and connected apps.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setKeyModal(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-semibold text-white bg-emerald-600 hover:bg-emerald-700 transition-colors shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" />
            Generate API Key
          </button>
          <button
            onClick={() => setHookModal(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors border border-slate-200/80 dark:border-slate-800"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Webhook
          </button>
        </div>
      </div>

      {/* KPI Summary Grid (4 Cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* KPI 1: Active API Keys */}
        <div className="bg-white dark:bg-[#1a1b1e] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-semibold text-slate-500 dark:text-slate-400">
              Active API Keys
            </span>
            <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
              <KeyRound className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-[22px] font-bold text-slate-900 dark:text-white tracking-tight">
              {keys.length}
            </span>
            <span className="text-[12px] font-semibold text-emerald-500">
              Machine Keys
            </span>
          </div>
          <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500 truncate">
            {keys.length > 0 ? `Latest: ${keys[0]?.name}` : "No machine keys configured"}
          </p>
        </div>

        {/* KPI 2: Live Webhooks */}
        <div className="bg-white dark:bg-[#1a1b1e] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-semibold text-slate-500 dark:text-slate-400">
              Webhook Endpoints
            </span>
            <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
              <Webhook className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-[22px] font-bold text-slate-900 dark:text-white tracking-tight">
              {activeHooksCount} / {hooks.length}
            </span>
            <span className="text-[12px] font-semibold text-emerald-500">
              Active
            </span>
          </div>
          <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500 truncate">
            {hooks.length > 0 ? `${hooks.length} endpoints configured` : "No active webhooks"}
          </p>
        </div>

        {/* KPI 3: Connected Integrations */}
        <div className="bg-white dark:bg-[#1a1b1e] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-semibold text-slate-500 dark:text-slate-400">
              Connected Apps
            </span>
            <div className="p-2 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
              <Share2 className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-[22px] font-bold text-slate-900 dark:text-white tracking-tight">
              {connectedAppsCount}
            </span>
            <span className="text-[12px] font-semibold text-amber-500">
              App{connectedAppsCount === 1 ? "" : "s"} Connected
            </span>
          </div>
          <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500 truncate">
            {apps.length} total apps available
          </p>
        </div>

        {/* KPI 4: API Protocol & Status */}
        <div className="bg-white dark:bg-[#1a1b1e] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-semibold text-slate-500 dark:text-slate-400">
              REST API Version
            </span>
            <div className="p-2 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20">
              <Server className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-[22px] font-bold text-slate-900 dark:text-white tracking-tight">
              v1.0
            </span>
            <span className="text-[12px] font-semibold text-emerald-500 flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3" /> Healthy
            </span>
          </div>
          <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500 truncate">
            Base Endpoint: /api/v1/crm
          </p>
        </div>
      </div>

      {/* Newly Generated Secret Banner */}
      {newSecret && (
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 shadow-xs space-y-2 animate-in fade-in slide-in-from-top-2 duration-300">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span className="text-[13px] font-bold text-emerald-800 dark:text-emerald-200">
                API Key Created — Copy it now, it will never be displayed again!
              </span>
            </div>
            <button
              onClick={() => setNewSecret(null)}
              className="text-[12px] font-medium text-slate-500 hover:text-slate-800 dark:hover:text-white"
            >
              Dismiss
            </button>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <code className="flex-1 px-3 py-2 rounded-xl bg-white dark:bg-[#0f0f11] border border-emerald-500/20 text-[12px] font-mono break-all text-slate-900 dark:text-emerald-300 shadow-inner">
              {newSecret.secret}
            </code>
            <button
              onClick={() => {
                navigator.clipboard?.writeText(newSecret.secret);
                toast.success("API Secret copied to clipboard!");
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[12px] font-semibold transition-colors shrink-0 shadow-sm"
            >
              <Copy className="w-3.5 h-3.5" />
              Copy Secret
            </button>
          </div>

          <p className="text-[11.5px] text-slate-600 dark:text-slate-400 pt-0.5">
            Pass this secret header as <code className="px-1 py-0.5 rounded bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 font-mono">X-API-Key</code> on all REST requests to <code className="px-1 py-0.5 rounded bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 font-mono">/api/v1/crm/*</code>.
          </p>
        </div>
      )}

      {/* Main 2-Column Responsive Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: API Keys & Webhooks (Span 7) */}
        <div className="lg:col-span-7 space-y-6">
          {/* Section 1: API Keys */}
          <div className="bg-white dark:bg-[#1a1b1e] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800/80 pb-3">
              <div>
                <h3 className="text-[16px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-emerald-500" />
                  Machine API Keys
                </h3>
                <p className="text-[12px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Secure access tokens for automated scripts, backend services, and external tools.
                </p>
              </div>
              <button
                onClick={() => setKeyModal(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-semibold text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-500/10 border border-emerald-500/20 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Generate Key
              </button>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {keys.length === 0 ? (
                <div className="py-8 text-center space-y-2">
                  <KeyRound className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
                  <p className="text-[13px] font-semibold text-slate-600 dark:text-slate-400">
                    No machine API keys generated yet
                  </p>
                  <p className="text-[12px] text-slate-400">
                    Generate an API key to allow external scripts to query lead and deal endpoints.
                  </p>
                </div>
              ) : (
                keys.map((k) => (
                  <div key={k.id} className="py-3.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center justify-center shrink-0">
                        <KeyRound className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[13px] font-bold text-slate-900 dark:text-white truncate flex items-center gap-2">
                          {k.name}
                          <span className="text-[11px] font-normal text-slate-400">
                            by {k.creator?.name || "Team Member"}
                          </span>
                        </div>
                        <div className="text-[11.5px] text-slate-400 font-mono truncate flex items-center gap-2 mt-0.5">
                          <span>Prefix: <strong className="text-slate-700 dark:text-slate-300">{k.key_prefix}</strong></span>
                          <span>•</span>
                          <span>Created {fmtDate(k.created_at)}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-[11px] text-slate-400 hidden sm:block">
                        Used {k.last_used_at ? relTime(k.last_used_at) : "never"}
                      </span>
                      <button
                        type="button"
                        title="Revoke API key"
                        onClick={() => revokeKey(k.id, k.name)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Section 2: Webhooks */}
          <div className="bg-white dark:bg-[#1a1b1e] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800/80 pb-3">
              <div>
                <h3 className="text-[16px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Webhook className="w-4 h-4 text-emerald-500" />
                  Webhooks & Real-time Event Streams
                </h3>
                <p className="text-[12px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Receive signed HTTP POST JSON payloads whenever lead, deal, or quote events occur.
                </p>
              </div>
              <button
                onClick={() => setHookModal(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-semibold text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-500/10 border border-emerald-500/20 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Endpoint
              </button>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {hooks.length === 0 ? (
                <div className="py-8 text-center space-y-2">
                  <Webhook className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
                  <p className="text-[13px] font-semibold text-slate-600 dark:text-slate-400">
                    No webhook endpoints registered
                  </p>
                  <p className="text-[12px] text-slate-400">
                    Add a HTTPS webhook listener URL to stream event notifications to your server.
                  </p>
                </div>
              ) : (
                hooks.map((h) => (
                  <div key={h.id} className="py-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 mt-0.5 shrink-0">
                          <Webhook className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[13px] font-bold text-slate-900 dark:text-white font-mono break-all">
                            {h.url}
                          </p>
                          <div className="flex items-center gap-2 mt-1">
                            <span className={cn(
                              "text-[10px] font-semibold px-2 py-0.5 rounded-full border",
                              h.is_active 
                                ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20" 
                                : "bg-slate-100 dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-700"
                            )}>
                              {h.is_active ? "Active" : "Paused"}
                            </span>
                            {h.last_status && (
                              <span className="text-[11px] text-slate-400">
                                Last Status: <strong className="text-slate-700 dark:text-slate-300 font-mono">{h.last_status}</strong>
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <Switch
                          checked={!!h.is_active}
                          onCheckedChange={() => toggleHook(h)}
                        />
                        <button
                          onClick={() => testHook(h)}
                          className="px-2.5 py-1 rounded-lg text-[11.5px] font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                        >
                          Send Test
                        </button>
                        <button
                          onClick={() => deleteHook(h)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors"
                          title="Delete endpoint"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Subscribed Events Pills */}
                    <div className="flex flex-wrap gap-1.5 pl-11">
                      {(h.events || []).map((ev) => (
                        <span key={ev} className="px-2 py-0.5 rounded-md text-[10.5px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200/60 dark:border-slate-700/60 font-mono">
                          {ev}
                        </span>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Connected Ecosystem & Developer Docs (Span 5) */}
        <div className="lg:col-span-5 space-y-6">
          {/* Connected Application Ecosystem */}
          <div className="bg-white dark:bg-[#1a1b1e] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800/80 pb-3">
              <h3 className="text-[16px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Share2 className="w-4 h-4 text-amber-500" />
                Connected Application Ecosystem
              </h3>
            </div>

            <div className="space-y-3">
              {apps.map((a) => (
                <div
                  key={a.id}
                  className="p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={cn(
                        "w-9 h-9 rounded-xl flex items-center justify-center text-[13px] font-bold shrink-0 border",
                        a.connected
                          ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20"
                          : "bg-slate-100 dark:bg-slate-800 text-slate-400 border-slate-200 dark:border-slate-700",
                      )}
                    >
                      {a.name.slice(0, 1)}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[13px] font-bold text-slate-900 dark:text-white truncate">
                        {a.name}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {a.detail}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={cn(
                        "text-[10px] font-semibold px-2 py-0.5 rounded-full border hidden sm:inline-block",
                        a.connected
                          ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
                          : "bg-slate-100 dark:bg-slate-800 text-slate-400 border-slate-200 dark:border-slate-700",
                      )}
                    >
                      {a.connected ? "Connected" : "Inactive"}
                    </span>
                    <Link href={a.href || "#"}>
                      <button className="px-3 py-1 rounded-lg text-[12px] font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 transition-colors flex items-center gap-1">
                        <span>Configure</span>
                        <ExternalLink className="w-3 h-3" />
                      </button>
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Developer Quick Reference Card */}
          <div className="bg-gradient-to-br from-emerald-500/5 via-purple-500/5 to-slate-50/50 dark:from-emerald-500/10 dark:via-purple-500/10 dark:to-slate-900/50 border border-emerald-500/20 dark:border-emerald-500/30 rounded-2xl p-6 shadow-xs space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-emerald-500 text-white shadow-md shadow-emerald-500/20">
                <Terminal className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-[15px] font-bold text-slate-900 dark:text-white">
                  Developer Quick Reference
                </h4>
                <p className="text-[12px] text-slate-500 dark:text-slate-400">
                  REST API specs & webhook signatures
                </p>
              </div>
            </div>

            <div className="space-y-3 text-[12px] text-slate-600 dark:text-slate-300 font-mono">
              <div className="p-3 rounded-xl bg-slate-900 text-slate-200 space-y-1 overflow-x-auto text-[11px]">
                <div className="text-slate-400 font-sans">Header Authorization:</div>
                <div className="text-emerald-400">X-API-Key: crm_live_xxxxxxxxxxxx</div>
                <div className="text-slate-400 font-sans pt-1">Webhook Signature Header:</div>
                <div className="text-amber-400">X-Inzeedo-Signature-256: sha256=...</div>
              </div>
            </div>

            <div className="pt-1 flex items-center justify-between text-[12px]">
              <span className="text-slate-500">Rate Limit: 1,000 req / min</span>
              <span className="text-emerald-500 font-semibold flex items-center gap-1">
                JSON Payload Format <Code className="w-3.5 h-3.5" />
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Dialog 1: Generate API Key */}
      <Dialog open={keyModal} onOpenChange={setKeyModal}>
        <DialogContent className="bg-white dark:bg-[#1a1b1e] border-slate-200 dark:border-slate-800 max-w-md">
          <DialogHeader>
            <DialogTitle className="text-[17px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <KeyRound className="w-5 h-5 text-emerald-500" />
              Generate New API Key
            </DialogTitle>
            <DialogDescription className="text-[13px] text-slate-500 dark:text-slate-400">
              Create a machine key for external API communication. Secrets are only shown once upon creation.
            </DialogDescription>
          </DialogHeader>

          <div className="py-2 space-y-3">
            <label htmlFor="api-key-label" className="text-[13px] font-semibold text-slate-800 dark:text-slate-200 block">
              Key Label / Purpose
            </label>
            <Input
              id="api-key-label"
              value={keyForm}
              onChange={(e) => setKeyForm(e.target.value)}
              placeholder="e.g. Mobile App Backend, Zapier Sync..."
              className="bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800"
            />
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <button
              type="button"
              onClick={() => setKeyModal(false)}
              className="px-4 py-2 rounded-xl text-[13px] font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={createKey}
              disabled={saving}
              className="px-4 py-2 rounded-xl text-[13px] font-semibold text-white bg-emerald-600 hover:bg-emerald-700 transition-colors shadow-sm disabled:opacity-50"
            >
              {saving ? "Generating…" : "Generate Key"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog 2: Add Webhook Endpoint */}
      <Dialog open={hookModal} onOpenChange={setHookModal}>
        <DialogContent className="bg-white dark:bg-[#1a1b1e] border-slate-200 dark:border-slate-800 max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-[17px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Webhook className="w-5 h-5 text-emerald-500" />
              Add Webhook Endpoint
            </DialogTitle>
            <DialogDescription className="text-[13px] text-slate-500 dark:text-slate-400">
              Subscribe to real-time events. Payload signatures are computed via SHA-256 HMAC.
            </DialogDescription>
          </DialogHeader>

          <div className="py-2 space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="hook-url" className="text-[13px] font-semibold text-slate-800 dark:text-slate-200 block">
                Endpoint Target URL (HTTPS)
              </label>
              <Input
                id="hook-url"
                value={hookForm.url}
                onChange={(e) => setHookForm((f) => ({ ...f, url: e.target.value }))}
                placeholder="https://your-server.com/api/webhooks/crm"
                className="bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 font-mono text-[12.5px]"
              />
            </div>

            <div className="space-y-2">
              <label className="text-[13px] font-semibold text-slate-800 dark:text-slate-200 block">
                Subscribe to CRM Events
              </label>
              <div className="flex flex-wrap gap-2">
                {(events.length > 0
                  ? events
                  : [
                      "lead_created",
                      "deal_stage_changed",
                      "deal_status_changed",
                      "quote_status_changed",
                    ]
                ).map((ev) => {
                  const active = hookForm.events.includes(ev);
                  return (
                    <button
                      key={ev}
                      type="button"
                      onClick={() => toggleHookEvent(ev)}
                      className={cn(
                        "px-3 py-1.5 rounded-xl text-[12px] font-semibold font-mono transition-all border",
                        active
                          ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 border-emerald-500/30"
                          : "bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800",
                      )}
                    >
                      {active ? "✓ " : "+ "}{ev}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <button
              type="button"
              onClick={() => setHookModal(false)}
              className="px-4 py-2 rounded-xl text-[13px] font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={addHook}
              disabled={saving}
              className="px-4 py-2 rounded-xl text-[13px] font-semibold text-white bg-emerald-600 hover:bg-emerald-700 transition-colors shadow-sm disabled:opacity-50"
            >
              {saving ? "Adding Endpoint…" : "Add Endpoint"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Floating Action / Saving Status Toast */}
      {saving && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-[12px] font-semibold shadow-2xl flex items-center gap-2 animate-in fade-in slide-in-from-bottom-3 duration-200">
          <RefreshCw className="w-3.5 h-3.5 animate-spin text-emerald-400 dark:text-emerald-600" />
          <span>Processing integration update…</span>
        </div>
      )}
    </div>
  );
}

