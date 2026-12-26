"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import { 
  Megaphone, 
  LayoutList, 
  MessageSquare, 
  Workflow, 
  Bot, 
  Plus
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Btn, Toggle } from "./ui";

const API = process.env.NEXT_PUBLIC_API_BASE_URL;

const toList = (payload) => {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.data?.data)) return payload.data.data;
  return [];
};

export default function MarketingSettings() {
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
  const [forms, setForms] = useState([]);
  const [sequences, setSequences] = useState([]);
  const [campaigns, setCampaigns] = useState([]);
  const [marketing, setMarketing] = useState({});
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!authed) return;
    setLoading(true);
    try {
      const [fRes, sRes, cRes, cfgRes] = await Promise.all([
        fetch(`${API}/crm/web-forms`, { headers: api }),
        fetch(`${API}/crm/sequences`, { headers: api }),
        fetch(`${API}/crm/campaigns`, { headers: api }),
        fetch(`${API}/crm/settings`, { headers: api }),
      ]);
      const [f, s, c, cfg] = await Promise.all([
        fRes.json().catch(() => ({})),
        sRes.json().catch(() => ({})),
        cRes.json().catch(() => ({})),
        cfgRes.json().catch(() => ({})),
      ]);
      if (fRes.ok) setForms(toList(f?.data ?? f));
      if (sRes.ok) setSequences(toList(s?.data ?? s));
      if (cRes.ok) setCampaigns(toList(c?.data ?? c));
      if (cfgRes.ok) setMarketing(cfg?.data?.marketing || {});
    } catch (err) {
      toast.error(err.message || "Failed to load marketing settings");
    } finally {
      setLoading(false);
    }
  }, [api, authed]);

  useEffect(() => {
    load();
  }, [load]);

  const saveMarketing = async (patch, successMessage) => {
    setSaving(true);
    try {
      const res = await fetch(`${API}/crm/settings`, {
        method: "POST",
        headers: api,
        body: JSON.stringify({ marketing: patch }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.status !== "success")
        throw new Error(data.message || "Failed to save settings");
      setMarketing(data?.data?.marketing || {});
      if (successMessage) toast.success(successMessage);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const toggleForm = async (form) => {
    const next = form.status === "active" ? "paused" : "active";
    try {
      const res = await fetch(`${API}/crm/web-forms/${form.id}`, {
        method: "PATCH",
        headers: api,
        body: JSON.stringify({ status: next }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.status !== "success")
        throw new Error(data.message || "Failed to update form");
      setForms((prev) =>
        prev.map((x) => (x.id === form.id ? { ...x, status: next } : x))
      );
      toast.success(`Form ${next}`);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const activeFormsCount = useMemo(
    () => forms.filter((f) => f.status === "active").length,
    [forms]
  );

  if (loading) {
    return (
      <div className="w-full py-16 flex flex-col items-center justify-center gap-3 text-slate-400">
        <div className="size-8 rounded-full border-2 border-emerald-500 border-t-transparent animate-spin" />
        <p className="text-xs font-semibold">Loading Marketing & Automation Configuration…</p>
      </div>
    );
  }

  return (
    <div className="w-full space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-500 pb-12">
      
      {/* Executive KPI Top Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Active Web Forms", value: activeFormsCount, sub: `(${forms.length} total forms)`, icon: LayoutList, iconCls: "bg-emerald-500/10 border-emerald-500/20 text-emerald-600" },
          { label: "Outreach Sequences", value: sequences.length, sub: "Automated flows", icon: Workflow, iconCls: "bg-emerald-500/10 border-emerald-500/20 text-emerald-600" },
          { label: "Broadcast Campaigns", value: campaigns.length, sub: "Email broadcasts", icon: Megaphone, iconCls: "bg-purple-500/10 border-purple-500/20 text-purple-600" },
          { label: "Live Chat & Bot", value: marketing.liveChatWidget ? "Widget Active" : "Disabled", icon: Bot, iconCls: "bg-sky-500/10 border-sky-500/20 text-sky-600" },
        ].map((card, idx) => (
          <div
            key={card.label}
            className="p-5 bg-white dark:bg-[#1a1b1e] border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs flex items-center justify-between transition-all duration-300 animate-in fade-in slide-in-from-bottom-2 fill-mode-both hover:shadow-md"
            style={{ animationDelay: `${idx * 60}ms` }}
          >
            <div>
              <p className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 uppercase">{card.label}</p>
              <p className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums mt-1">
                {card.value}
              </p>
              {card.sub && <p className="text-xs font-medium text-slate-400 truncate mt-0.5">{card.sub}</p>}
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
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">Marketing & Growth Hub</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Inbound lead capture forms, chatbot flows, drip sequences and broadcast rules</p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/crm/sequences">
            <Btn variant="outline" className="!px-3.5 !py-2 !text-xs font-semibold shrink-0">
              <Workflow className="w-3.5 h-3.5 mr-1.5" /> Open Sequence Builder
            </Btn>
          </Link>
          <Link href="/crm/leads/web-forms">
            <Btn variant="outline" className="!px-3.5 !py-2 !text-xs font-semibold shrink-0">
              <Plus className="w-3.5 h-3.5 mr-1.5" /> New Web Form
            </Btn>
          </Link>
        </div>
      </div>

      {/* Main 2-Column Responsive Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* Left Column (Span 7): Web Forms & Sequences */}
        <div className="lg:col-span-7 space-y-8">
          
          {/* Web Forms Card */}
          <div className="bg-white dark:bg-[#1a1b1e] border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
            <div className="p-6 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-emerald-500/10 text-emerald-600 rounded-xl">
                  <LayoutList className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">Embeddable Web Forms</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Inbound lead capture forms hosted on your websites</p>
                </div>
              </div>
              <Link href="/crm/leads/web-forms">
                <Btn variant="outline" className="!px-3 !py-1.5 !text-xs font-semibold">
                  Manage All
                </Btn>
              </Link>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {forms.length === 0 && (
                <div className="p-8 text-center text-xs text-slate-400 font-medium">
                  No web forms created yet. Build your first embeddable lead form to capture website visitors.
                </div>
              )}
              {forms.map((f, idx) => (
                <div
                  key={f.id}
                  style={{ animationDelay: `${idx * 40}ms` }}
                  className="p-6 flex items-center justify-between gap-4 hover:bg-slate-50/50 dark:hover:bg-slate-900/30 transition-colors animate-in fade-in slide-in-from-left-2 fill-mode-both duration-300"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {f.name}
                      </p>
                      <span className={cn(
                        "px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase shrink-0",
                        f.status === "active" ? "bg-emerald-100 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" : "bg-slate-100 dark:bg-slate-800 text-slate-400"
                      )}>
                        {f.status || "Draft"}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 dark:text-slate-500 font-medium mt-1">
                      {f.submissions != null ? `${f.submissions} total submissions` : "Capturing lead responses"}
                    </p>
                  </div>
                  <Toggle
                    on={f.status === "active"}
                    onChange={() => toggleForm(f)}
                    ariaLabel={`Toggle ${f.name}`}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Sequences Card */}
          <div className="bg-white dark:bg-[#1a1b1e] border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
            <div className="p-6 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-emerald-500/10 text-emerald-600 rounded-xl">
                  <Workflow className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">Automated Outreach Sequences</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Drip email sequences and multi-step seller task workflows</p>
                </div>
              </div>
              <Link href="/crm/sequences">
                <Btn variant="outline" className="!px-3 !py-1.5 !text-xs font-semibold">
                  Open Builder
                </Btn>
              </Link>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {sequences.length === 0 && (
                <div className="p-8 text-center text-xs text-slate-400 font-medium">
                  No automated sequences created yet. Create a multi-step sequence to nurture leads automatically.
                </div>
              )}
              {sequences.slice(0, 6).map((s, idx) => (
                <div
                  key={s.id}
                  style={{ animationDelay: `${idx * 40}ms` }}
                  className="p-6 flex items-center justify-between gap-4 hover:bg-slate-50/50 dark:hover:bg-slate-900/30 transition-colors animate-in fade-in slide-in-from-left-2 fill-mode-both duration-300"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="p-2.5 bg-emerald-500/10 text-emerald-600 rounded-xl shrink-0">
                      <Workflow className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {s.name}
                      </p>
                      <p className="text-xs text-slate-400 dark:text-slate-500 font-medium mt-0.5">
                        {(s.steps || []).length} steps · Status: <span className="text-slate-600 dark:text-slate-300 font-semibold">{s.status || "draft"}</span>
                      </p>
                    </div>
                  </div>
                  <Link href="/crm/sequences">
                    <Btn variant="ghost" className="!px-3 !py-1.5 !text-xs font-semibold">
                      Configure
                    </Btn>
                  </Link>
                </div>
              ))}
            </div>
          </div>

        </div>

        {/* Right Column (Span 5): Chat Widget & Campaign Policies */}
        <div className="lg:col-span-5 space-y-8">
          
          {/* Chatbot & Live Chat Card */}
          <div className="bg-white dark:bg-[#1a1b1e] border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
            <div className="p-6 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-sky-500/10 text-sky-600 rounded-xl">
                  <Bot className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">Chatbot & Live Chat</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Conversational widget for website visitors</p>
                </div>
              </div>
              <Link href="/crm/leads/chatbot">
                <Btn variant="outline" className="!px-3 !py-1.5 !text-xs font-semibold">
                  Flows
                </Btn>
              </Link>
            </div>

            <div className="p-6 space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">Enable Website Live Chat Widget</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                    Allow visitors to start real-time chats or submit contact messages.
                  </p>
                </div>
                <Toggle
                  on={!!marketing.liveChatWidget}
                  onChange={(v) => saveMarketing({ liveChatWidget: v }, "Live chat preference updated")}
                  ariaLabel="Live chat widget"
                />
              </div>

              <div className="pt-2">
                <Link href="/crm/leads/chatbot">
                  <Btn variant="outline" className="w-full !justify-center !py-2 !text-xs font-semibold">
                    <MessageSquare className="w-3.5 h-3.5 mr-1.5 text-sky-500" /> Open Chatbot Flow Builder
                  </Btn>
                </Link>
              </div>
            </div>
          </div>

          {/* Campaign Automation Rules Card */}
          <div className="bg-white dark:bg-[#1a1b1e] border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
            <div className="p-6 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-purple-500/10 text-purple-600 rounded-xl">
                  <Megaphone className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">Broadcast Campaign Rules</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Global delivery and subscription policies</p>
                </div>
              </div>
              <Link href="/crm/campaigns">
                <Btn variant="outline" className="!px-3 !py-1.5 !text-xs font-semibold">
                  Campaigns
                </Btn>
              </Link>
            </div>

            <div className="p-6 divide-y divide-slate-100 dark:divide-slate-800/60">
              <div className="py-3.5 flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">Auto-Launch Scheduled Campaigns</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                    Automatically dispatch scheduled broadcasts without manual trigger.
                  </p>
                </div>
                <Toggle
                  on={marketing.autoLaunch !== false}
                  onChange={(v) => saveMarketing({ autoLaunch: v }, "Auto-launch setting updated")}
                  ariaLabel="Auto-launch campaigns"
                />
              </div>

              <div className="py-3.5 flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">Weekly Performance Digest</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                    Email admins a weekly report of campaign opens and conversions.
                  </p>
                </div>
                <Toggle
                  on={!!marketing.weeklyDigest}
                  onChange={(v) => saveMarketing({ weeklyDigest: v }, "Digest preference updated")}
                  ariaLabel="Weekly digest"
                />
              </div>

              <div className="py-3.5 flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">Require Double Opt-In Confirmation</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                    Send confirmation email to new subscribers before sending broadcasts.
                  </p>
                </div>
                <Toggle
                  on={!!marketing.doubleOptIn}
                  onChange={(v) => saveMarketing({ doubleOptIn: v }, "Opt-in policy updated")}
                  ariaLabel="Require double opt-in"
                />
              </div>

              <div className="py-3.5 flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">Auto-Unsubscribe Hard Bounces</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                    Remove hard-bounced email addresses automatically to protect domain reputation.
                  </p>
                </div>
                <Toggle
                  on={marketing.autoUnsubBounces !== false}
                  onChange={(v) => saveMarketing({ autoUnsubBounces: v }, "Bounce policy updated")}
                  ariaLabel="Auto-unsubscribe bounces"
                />
              </div>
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
