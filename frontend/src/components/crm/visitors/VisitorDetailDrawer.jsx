"use client";

import {
  Building2,
  CheckCircle2,
  ExternalLink,
  EyeOff,
  FileText,
  Flame,
  Globe,
  Loader2,
  MapPin,
  MessageSquare,
  MousePointerClick,
  RotateCcw,
  Save,
  Sparkles,
  User,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  API,
  TIER_STYLES,
  countryFlag,
  fmtDuration,
  fmtRelative,
  fmtWhen,
  initialOf,
  shortPath,
  visitorLabel,
} from "./visitorUtils";

const eventIconMeta = (type) => {
  switch (type) {
    case "identify":
      return {
        icon: User,
        cls: "bg-emerald-100 dark:bg-emerald-900/60 text-emerald-600 dark:text-emerald-300",
      };
    case "form_submit":
      return {
        icon: FileText,
        cls: "bg-violet-100 dark:bg-violet-900/60 text-violet-600 dark:text-violet-300",
      };
    case "chat_start":
      return {
        icon: MessageSquare,
        cls: "bg-blue-100 dark:bg-blue-900/60 text-blue-600 dark:text-blue-300",
      };
    case "click":
      return {
        icon: MousePointerClick,
        cls: "bg-amber-100 dark:bg-amber-900/60 text-amber-600 dark:text-amber-300",
      };
    case "scroll":
      return {
        icon: Sparkles,
        cls: "bg-sky-100 dark:bg-sky-900/60 text-sky-600 dark:text-sky-300",
      };
    default:
      return {
        icon: Globe,
        cls: "bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300",
      };
  }
};

export default function VisitorDetailDrawer({
  detail,
  loading,
  token,
  onClose,
  onRefresh,
  onOpenSession,
}) {
  const [tab, setTab] = useState("timeline");
  const [saving, setSaving] = useState(false);
  const [enriching, setEnriching] = useState(false);
  const [converting, setConverting] = useState(false);
  const [showConvertForm, setShowConvertForm] = useState(false);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [companyDomain, setCompanyDomain] = useState("");
  const [notes, setNotes] = useState("");

  const [leadTitle, setLeadTitle] = useState("");
  const [leadValue, setLeadValue] = useState("");
  const [leadCurrency, setLeadCurrency] = useState("LKR");

  const visitor = detail?.visitor;

  useEffect(() => {
    if (!visitor) return;
    setTab("timeline");
    setShowConvertForm(false);
    setName(visitor.name || "");
    setEmail(visitor.email || "");
    setCompanyName(visitor.company_name || "");
    setCompanyDomain(visitor.company_domain || "");
    setNotes(visitor.notes || "");
    setLeadTitle(
      [visitor.name, visitor.company_name].filter(Boolean).join(" — ") ||
        visitor.email ||
        `Website visitor ${String(visitor.visitor_id || "").slice(0, 6)}`,
    );
    setLeadValue("");
  }, [visitor?.id]);

  if (!detail && !loading) return null;

  const tier = TIER_STYLES[visitor?.quality_tier] || TIER_STYLES.cold;

  const saveProfile = async () => {
    if (!visitor || !token || saving) return;
    setSaving(true);
    try {
      const res = await fetch(`${API}/crm/visitors/${visitor.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name,
          email,
          company_name: companyName,
          company_domain: companyDomain,
          notes,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || "Failed to save visitor");
      toast.success("Visitor updated");
      onRefresh?.(visitor.id);
    } catch (err) {
      toast.error(err.message || "Failed to save visitor");
    } finally {
      setSaving(false);
    }
  };

  const toggleDismiss = async () => {
    if (!visitor || !token || saving) return;
    setSaving(true);
    try {
      const next = !visitor.is_dismissed;
      const res = await fetch(`${API}/crm/visitors/${visitor.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ is_dismissed: next }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || "Failed to update status");
      toast.success(next ? "Visitor dismissed" : "Visitor restored to inbox");
      onClose?.();
      onRefresh?.(null);
    } catch (err) {
      toast.error(err.message || "Failed to update status");
    } finally {
      setSaving(false);
    }
  };

  const enrich = async () => {
    if (!visitor || !token || enriching) return;
    setEnriching(true);
    try {
      const res = await fetch(`${API}/crm/visitors/${visitor.id}/enrich`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || "Enrichment failed");
      toast.success(json?.message || "Enrichment complete");
      onRefresh?.(visitor.id);
    } catch (err) {
      toast.error(err.message || "Enrichment failed");
    } finally {
      setEnriching(false);
    }
  };

  const convert = async (e) => {
    e?.preventDefault();
    if (!visitor || !token || converting) return;
    setConverting(true);
    try {
      const res = await fetch(`${API}/crm/visitors/${visitor.id}/convert`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: leadTitle,
          value: leadValue,
          currency: leadCurrency,
          name,
          email,
          company_name: companyName,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || "Could not create lead");
      toast.success("Lead created from visitor");
      setShowConvertForm(false);
      onRefresh?.(visitor.id);
    } catch (err) {
      toast.error(err.message || "Could not create lead");
    } finally {
      setConverting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/45"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg h-full bg-white dark:bg-[#1a1b1e] shadow-2xl flex flex-col border-l border-slate-200 dark:border-slate-800"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">
              Visitor intelligence
            </h2>
            {visitor?.is_online && (
              <span className="flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Live
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {loading ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-2 text-slate-400">
            <Loader2 className="w-5 h-5 animate-spin" />
            <p className="text-[12px] font-semibold">Loading visitor…</p>
          </div>
        ) : (
          visitor && (
            <div className="flex-1 overflow-y-auto custom-scrollbar p-5 space-y-4">
              {/* Identity Header */}
              <div className="flex items-start gap-3">
                <div className="relative shrink-0">
                  {visitor.company_logo_url ? (
                    <img
                      src={visitor.company_logo_url}
                      alt={visitorLabel(visitor)}
                      className="w-12 h-12 rounded-xl object-cover border border-slate-200 dark:border-slate-700 bg-white"
                    />
                  ) : (
                    <span className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#248259] to-emerald-700 text-white text-[17px] font-bold flex items-center justify-center">
                      {initialOf(visitorLabel(visitor))}
                    </span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-[15.5px] font-bold text-slate-900 dark:text-white truncate">
                      {visitorLabel(visitor)}
                    </p>
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 text-[10.5px] font-bold px-2 py-0.5 rounded-full",
                        tier.badge,
                      )}
                    >
                      <Flame className="w-3 h-3" />
                      {tier.label} · {visitor.intent_score || 0}
                    </span>
                  </div>
                  <p className="text-[12px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {visitor.email ||
                      visitor.company_domain ||
                      "Anonymous visitor"}
                  </p>
                  <div className="flex items-center gap-3 mt-1.5 text-[11px] text-slate-400 flex-wrap">
                    {(visitor.city || visitor.country) && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3 h-3" />
                        {countryFlag(visitor.country_code)}{" "}
                        {[visitor.city, visitor.country]
                          .filter(Boolean)
                          .join(", ")}
                      </span>
                    )}
                    {visitor.company_industry && (
                      <span className="inline-flex items-center gap-1">
                        <Building2 className="w-3 h-3" />
                        {visitor.company_industry}
                        {visitor.company_size
                          ? ` · ${visitor.company_size}`
                          : ""}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Intent Score Meter */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-3.5 bg-slate-50/70 dark:bg-slate-800/30">
                <div className="flex items-center justify-between text-[11.5px] mb-1.5">
                  <span className="font-bold text-slate-700 dark:text-slate-200">
                    Intent Score
                  </span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {visitor.intent_score || 0} / 100
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all",
                      tier.bar,
                    )}
                    style={{
                      width: `${Math.min(100, visitor.intent_score || 0)}%`,
                    }}
                  />
                </div>
                {Array.isArray(visitor.score_reasons) &&
                  visitor.score_reasons.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-2.5">
                      {visitor.score_reasons.map((reason) => (
                        <span
                          key={reason}
                          className="text-[10.5px] font-medium px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                        >
                          {reason}
                        </span>
                      ))}
                    </div>
                  )}
              </div>

              {/* CRM Match Links */}
              {(visitor.lead ||
                visitor.matched_contact ||
                visitor.matched_company ||
                visitor.chat_session) && (
                <div className="flex flex-wrap gap-2">
                  {visitor.lead && (
                    <Link
                      href="/crm/leads"
                      className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Lead: {visitor.lead.title}
                      <ExternalLink className="w-3 h-3" />
                    </Link>
                  )}
                  {visitor.matched_company && (
                    <Link
                      href="/crm/contacts"
                      className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30"
                    >
                      <Building2 className="w-3.5 h-3.5" />
                      {visitor.matched_company.name}
                    </Link>
                  )}
                  {visitor.chat_session && (
                    <Link
                      href="/crm/leads/live-chat"
                      className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-500/30"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      Chat ({visitor.chat_session.status})
                    </Link>
                  )}
                </div>
              )}

              {/* Primary Action Row */}
              <div className="flex items-center gap-2 flex-wrap">
                {!visitor.converted && (
                  <button
                    type="button"
                    onClick={() => setShowConvertForm((v) => !v)}
                    className="flex-1 flex items-center justify-center gap-2 bg-[#248259] hover:bg-[#1e6f4a] text-white py-2 px-3 rounded-lg text-[12.5px] font-bold transition-colors"
                  >
                    <User className="w-4 h-4" />
                    Convert to Lead
                  </button>
                )}
                <button
                  type="button"
                  onClick={enrich}
                  disabled={enriching}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-[12px] font-bold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60"
                >
                  {enriching ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5 text-violet-500" />
                  )}
                  Enrich
                </button>
                <button
                  type="button"
                  onClick={toggleDismiss}
                  disabled={saving}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-[12px] font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  {visitor.is_dismissed ? (
                    <>
                      <RotateCcw className="w-3.5 h-3.5" />
                      Restore
                    </>
                  ) : (
                    <>
                      <EyeOff className="w-3.5 h-3.5" />
                      Dismiss
                    </>
                  )}
                </button>
              </div>

              {/* Convert to Lead Inline Form */}
              {showConvertForm && !visitor.converted && (
                <form
                  onSubmit={convert}
                  className="rounded-xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/50 dark:bg-emerald-500/10 p-3.5 space-y-2.5"
                >
                  <p className="text-[12px] font-bold text-emerald-800 dark:text-emerald-300">
                    New CRM Lead
                  </p>
                  <input
                    value={leadTitle}
                    onChange={(e) => setLeadTitle(e.target.value)}
                    placeholder="Lead title"
                    className="w-full bg-white dark:bg-[#0f0f11] border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-1.5 text-[12.5px] outline-none"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      min="0"
                      value={leadValue}
                      onChange={(e) => setLeadValue(e.target.value)}
                      placeholder="Est. value (optional)"
                      className="w-full bg-white dark:bg-[#0f0f11] border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-1.5 text-[12.5px] outline-none"
                    />
                    <select
                      value={leadCurrency}
                      onChange={(e) => setLeadCurrency(e.target.value)}
                      className="w-full bg-white dark:bg-[#0f0f11] border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-1.5 text-[12.5px] outline-none"
                    >
                      <option value="LKR">LKR</option>
                      <option value="USD">USD</option>
                      <option value="EUR">EUR</option>
                      <option value="GBP">GBP</option>
                    </select>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowConvertForm(false)}
                      className="px-3 py-1.5 rounded-lg text-[11.5px] font-bold text-slate-600 dark:text-slate-300"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={converting}
                      className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-[11.5px] font-bold bg-[#248259] text-white disabled:opacity-60"
                    >
                      {converting && (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      )}
                      Create Lead
                    </button>
                  </div>
                </form>
              )}

              {/* Tabs */}
              <div className="flex gap-1 border-b border-slate-200 dark:border-slate-800">
                {[
                  {
                    id: "timeline",
                    label: `Timeline (${detail.events?.length || 0})`,
                  },
                  {
                    id: "sessions",
                    label: `Sessions (${detail.sessions?.length || 0})`,
                  },
                  { id: "profile", label: "Details & Notes" },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    className={cn(
                      "px-3 py-2 text-[12px] font-bold border-b-2 transition-colors -mb-px",
                      tab === t.id
                        ? "border-[#248259] text-[#248259]"
                        : "border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300",
                    )}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {/* Timeline tab */}
              {tab === "timeline" && (
                <div className="space-y-2">
                  {(detail.events || []).map((event) => {
                    const meta = eventIconMeta(event.type);
                    const Icon = meta.icon;
                    return (
                      <div
                        key={event.id}
                        className="flex items-start gap-2.5 bg-slate-50 dark:bg-slate-800/40 rounded-lg px-3 py-2.5"
                      >
                        <span
                          className={cn(
                            "w-7 h-7 rounded-full flex items-center justify-center shrink-0 mt-0.5",
                            meta.cls,
                          )}
                        >
                          <Icon className="w-3.5 h-3.5" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-[12px] font-semibold text-slate-800 dark:text-slate-200 truncate">
                            {event.type === "pageview"
                              ? event.title || shortPath(event.page_url)
                              : event.title || event.type}
                          </p>
                          <p className="text-[10.5px] text-slate-400 truncate">
                            {shortPath(event.page_url)} ·{" "}
                            {fmtWhen(event.created_at)}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                  {(!detail.events || detail.events.length === 0) && (
                    <p className="text-[12px] text-slate-400 py-6 text-center">
                      No events recorded for this session.
                    </p>
                  )}
                </div>
              )}

              {/* Sessions tab */}
              {tab === "sessions" && (
                <div className="space-y-2">
                  {(detail.sessions || []).map((rs) => (
                    <button
                      key={rs.id}
                      type="button"
                      onClick={() => onOpenSession?.(rs.id)}
                      className={cn(
                        "w-full text-left rounded-lg border px-3 py-2.5 transition-colors",
                        rs.id === visitor.id
                          ? "border-[#248259] bg-emerald-50/40 dark:bg-emerald-500/10"
                          : "border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/40",
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[12px] font-bold text-slate-800 dark:text-slate-200 truncate">
                          {shortPath(rs.first_page_url)}
                        </span>
                        <span className="text-[10.5px] font-semibold text-slate-400 shrink-0">
                          {fmtRelative(rs.last_seen_at)}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                        <span>{rs.page_views} pages</span>
                        <span>{fmtDuration(rs.duration_seconds)}</span>
                        <span>Score {rs.intent_score || 0}</span>
                        <span>{rs.source || "Direct"}</span>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {/* Profile & Tech/UTM tab */}
              {tab === "profile" && (
                <div className="space-y-4">
                  <div className="space-y-2.5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Identity &amp; Notes
                    </p>
                    <div className="grid sm:grid-cols-2 gap-2">
                      <input
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Full name"
                        className="bg-white dark:bg-[#0f0f11] border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-1.5 text-[12px] outline-none"
                      />
                      <input
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="Email address"
                        className="bg-white dark:bg-[#0f0f11] border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-1.5 text-[12px] outline-none"
                      />
                      <input
                        value={companyName}
                        onChange={(e) => setCompanyName(e.target.value)}
                        placeholder="Company name"
                        className="bg-white dark:bg-[#0f0f11] border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-1.5 text-[12px] outline-none"
                      />
                      <input
                        value={companyDomain}
                        onChange={(e) => setCompanyDomain(e.target.value)}
                        placeholder="Company domain (acme.com)"
                        className="bg-white dark:bg-[#0f0f11] border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-1.5 text-[12px] outline-none"
                      />
                    </div>
                    <textarea
                      rows={3}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Sales notes about this visitor…"
                      className="w-full bg-white dark:bg-[#0f0f11] border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-[12px] outline-none"
                    />
                    <button
                      type="button"
                      onClick={saveProfile}
                      disabled={saving}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-[12px] font-bold bg-[#248259] text-white disabled:opacity-60"
                    >
                      {saving ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Save className="w-3.5 h-3.5" />
                      )}
                      Save details
                    </button>
                  </div>

                  <div className="rounded-lg border border-slate-200 dark:border-slate-700 divide-y divide-slate-100 dark:divide-slate-800">
                    {[
                      { k: "Source", v: visitor.source || "Direct" },
                      {
                        k: "UTM Campaign",
                        v: visitor.utm_campaign || "—",
                      },
                      {
                        k: "UTM Source / Medium",
                        v:
                          [visitor.utm_source, visitor.utm_medium]
                            .filter(Boolean)
                            .join(" / ") || "—",
                      },
                      {
                        k: "Browser / OS",
                        v:
                          [visitor.browser, visitor.os]
                            .filter(Boolean)
                            .join(" · ") || "—",
                      },
                      { k: "Device", v: visitor.device || "desktop" },
                      { k: "IP Address", v: visitor.ip_address || "—" },
                      { k: "ISP / Network", v: visitor.isp || "—" },
                      {
                        k: "Enrichment",
                        v: visitor.enrichment_source || "None",
                      },
                      { k: "First seen", v: fmtWhen(visitor.created_at) },
                      { k: "Last seen", v: fmtWhen(visitor.last_seen_at) },
                      {
                        k: "Landing page",
                        v: shortPath(visitor.first_page_url),
                      },
                      { k: "Referrer", v: shortPath(visitor.referrer) },
                    ].map((row) => (
                      <div
                        key={row.k}
                        className="flex items-center justify-between gap-3 px-3 py-2"
                      >
                        <span className="text-[11px] text-slate-400 shrink-0">
                          {row.k}
                        </span>
                        <span
                          className="text-[11.5px] font-semibold text-slate-700 dark:text-slate-300 truncate"
                          title={row.v}
                        >
                          {row.v}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )
        )}
      </div>
    </div>
  );
}
