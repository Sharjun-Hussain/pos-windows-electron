"use client";

import { SuiteLink } from "@/components/navigation/SuiteLink";
import {
  Activity,
  Check,
  CreditCard,
  History,
  Sparkles,
} from "lucide-react";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Block,
  Chip,
  LoadingBlock,
  Pill,
  StatCard,
} from "./ui";

const API = process.env.NEXT_PUBLIC_API_BASE_URL;

const fmtDate = (iso) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

const fmtMoney = (amount, currency) => {
  const n = Number(amount || 0);
  if (!Number.isFinite(n)) return "—";
  return `${currency || "LKR"} ${n.toLocaleString()}`;
};

export default function BillingSettings() {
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
  const [summary, setSummary] = useState(null);

  const load = useCallback(async () => {
    if (!authed) return;
    setLoading(true);
    try {
      const res = await fetch(`${API}/crm/settings/billing`, { headers: api });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.status !== "success")
        throw new Error(data.message || "Failed to load billing");
      setSummary(data.data);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [api, authed]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return <LoadingBlock label="Loading billing…" />;
  }

  const plan = summary?.plan;
  const sub = summary?.subscription || {};
  const usage = summary?.usage || {};
  const history = summary?.history || [];
  const planFeatures = Array.isArray(plan?.features)
    ? plan.features
    : typeof plan?.features === "string"
      ? plan.features
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
      : [];
  const subStatus = String(sub.status || "").toLowerCase();
  const statusTone =
    subStatus === "active" || subStatus === "trial"
      ? "emerald"
      : subStatus
        ? "amber"
        : "slate";

  const meters = [
    {
      label: "Active users",
      used: usage.users ?? 0,
      cap: usage.maxUsers ?? null,
      color: "#248259",
    },
    {
      label: "CRM emails sent (30d)",
      used: usage.emailsSent30d ?? 0,
      cap: null,
      color: "#0ea5e9",
    },
    {
      label: "WhatsApp sent (30d)",
      used: usage.whatsappSent30d ?? 0,
      cap: null,
      color: "#8b5cf6",
    },
    {
      label: "Live webhook endpoints",
      used: usage.activeEndpoints ?? 0,
      cap: usage.webhookEndpoints ?? 0,
      color: "#f59e0b",
      hideCap: true,
    },
  ];

  return (
    <div className="animate-in fade-in duration-300">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        <StatCard
          icon={Sparkles}
          label="Current plan"
          value={plan?.name || sub.tier || "No active plan"}
          sub={
            plan?.price_monthly != null
              ? `${fmtMoney(plan.price_monthly, "LKR")} / month`
              : "Managed by administrator"
          }
          tint="emerald"
        />
        <StatCard
          icon={CreditCard}
          label="Subscription status"
          value={sub.status ? String(sub.status) : "—"}
          sub={sub.billingCycle ? `${sub.billingCycle} billing` : "Workspace subscription"}
          tint={statusTone === "emerald" ? "emerald" : "amber"}
        />
        <StatCard
          icon={History}
          label="Renews on"
          value={sub.expiryDate ? fmtDate(sub.expiryDate) : "—"}
          sub={sub.expiryDate ? "Next billing date" : "No renewal scheduled"}
          tint="blue"
        />
        <StatCard
          icon={Activity}
          label="Active users"
          value={
            usage.maxUsers
              ? `${usage.users ?? 0} / ${usage.maxUsers}`
              : `${usage.users ?? 0}`
          }
          sub="Seats in use"
          tint="violet"
        />
      </div>

      <Block
        icon={Sparkles}
        title="Current plan"
        desc="Your price, payments and plan changes are on the Subscription page."
        action={
          <SuiteLink
            href="/subscription"
            suite="erp"
            className="text-[12px] font-semibold text-[#248259] underline-offset-4 hover:underline"
          >
            Open Subscription
          </SuiteLink>
        }
      >
        <div className="px-4 py-4">
          <div className="rounded-lg bg-slate-50 dark:bg-[#101114] border border-slate-200 dark:border-[#23252a] px-4 py-3.5 flex flex-col sm:flex-row sm:items-center gap-3">
            <span className="w-9 h-9 rounded-lg bg-[#248259] text-white flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" strokeWidth={1.75} />
            </span>
            <div className="flex-1 min-w-0">
              <p className="text-[14px] font-semibold text-slate-900 dark:text-slate-100 tracking-tight flex items-center gap-2 flex-wrap">
                {plan?.name || sub.tier || "No active plan"}
                {sub.status && (
                  <Pill tone={statusTone}>{sub.status}</Pill>
                )}
              </p>
              <p className="text-[11.5px] text-slate-500 dark:text-slate-400 mt-0.5">
                {plan?.price_monthly != null &&
                  `${fmtMoney(plan.price_monthly, "LKR")} / month`}
                {plan?.price_monthly != null && sub.expiryDate ? " · " : ""}
                {sub.expiryDate ? `renews ${fmtDate(sub.expiryDate)}` : ""}
                {!plan?.price_monthly && !sub.expiryDate
                  ? "Contact your administrator for plan details."
                  : ""}
              </p>
            </div>
          </div>
          {planFeatures.length > 0 && (
            <div className="mt-3.5 grid sm:grid-cols-2 gap-x-4 gap-y-2">
              {planFeatures.map((f) => (
                <div
                  key={f}
                  className="flex items-center gap-2 text-[12px] text-slate-600 dark:text-slate-300"
                >
                  <span className="w-4 h-4 rounded-full bg-[#248259]/10 dark:bg-emerald-500/15 text-[#248259] dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <Check className="w-2.5 h-2.5" strokeWidth={3} />
                  </span>
                  {f}
                </div>
              ))}
            </div>
          )}
        </div>
      </Block>

      <Block
        icon={Activity}
        title="Usage"
        desc="Live counts from your workspace."
      >
        <div className="px-4 py-4 flex flex-col gap-3.5">
          {meters.map((m) => {
            const pct =
              m.cap && m.cap > 0
                ? Math.min(100, Math.round((m.used / m.cap) * 100))
                : null;
            return (
              <div key={m.label}>
                <div className="flex items-center justify-between mb-1.5">
                  <p className="text-[12px] font-medium text-slate-700 dark:text-slate-300">
                    {m.label}
                  </p>
                  <p className="text-[11.5px] text-slate-400 dark:text-slate-500 tabular-nums">
                    {m.hideCap
                      ? `${Number(m.used || 0).toLocaleString()} active`
                      : m.cap
                        ? `${Number(m.used || 0).toLocaleString()} / ${Number(m.cap).toLocaleString()}`
                        : `${Number(m.used || 0).toLocaleString()}`}
                  </p>
                </div>
                <div className="h-1.5 rounded-full bg-slate-100 dark:bg-[#1f2127] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${pct ?? (m.used > 0 ? 100 : 0)}%`,
                      backgroundColor: m.color,
                      opacity: pct === null ? 0.55 : 1,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </Block>

      <Block
        icon={History}
        title="Subscription history"
        desc="Past subscription payments on this workspace."
      >
        <div className="divide-y divide-slate-100 dark:divide-[#1f2127]">
          {history.length === 0 && (
            <p className="px-4 py-6 text-[12px] text-slate-400 dark:text-slate-500 text-center">
              No subscription payments recorded yet.
            </p>
          )}
          {history.map((h) => {
            const paid = String(h.paymentStatus || "").toLowerCase() === "paid";
            return (
              <div key={h.id} className="px-4 py-3 flex items-center gap-3">
                <div className="flex-1 min-w-0">
                  <p className="text-[12.5px] font-medium text-slate-800 dark:text-slate-200 truncate">
                    {h.tier || "Subscription"}
                    {h.billingCycle ? ` · ${h.billingCycle}` : ""}
                  </p>
                  <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5 truncate">
                    {fmtDate(h.purchaseDate)}
                    {h.transactionId ? ` · ${h.transactionId}` : ""}
                    {h.paymentMethod ? ` · ${h.paymentMethod}` : ""}
                  </p>
                </div>
                <span className="text-[12.5px] font-semibold text-slate-700 dark:text-slate-200 tabular-nums shrink-0">
                  {fmtMoney(h.amount, h.currency)}
                </span>
                <Pill tone={paid ? "emerald" : "amber"} className="shrink-0">
                  {h.paymentStatus || "—"}
                </Pill>
              </div>
            );
          })}
        </div>
      </Block>

      <Block
        icon={CreditCard}
        title="Plan management"
        desc="Changes go through workspace billing."
      >
        <div className="px-4 py-3.5 flex flex-wrap items-center gap-2">
          <Chip label="Card payments: via administrator" />
          <Chip
            label={`Status: ${sub.status || "unknown"}`}
            tone={statusTone === "emerald" ? "emerald" : "sky"}
          />
        </div>
      </Block>
    </div>
  );
}
