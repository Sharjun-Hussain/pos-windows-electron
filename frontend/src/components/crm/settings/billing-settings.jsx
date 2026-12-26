"use client";

import { Check, Sparkles } from "lucide-react";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Block, Chip } from "./ui";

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
    return (
      <div className="px-4 py-10 text-center text-[13px] text-slate-400">
        Loading billing…
      </div>
    );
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

  const meters = [
    {
      label: "Active users",
      used: usage.users ?? 0,
      cap: usage.maxUsers ?? null,
      color: "#10b981",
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
    <div>
      <Block
        title="Current plan"
        desc="Your workspace subscription. Plan changes are handled by your administrator."
      >
        <div className="px-4 py-4">
          <div className="rounded-xl bg-gradient-to-br from-emerald-500/10 to-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 p-5 flex flex-col sm:flex-row sm:items-center gap-4">
            <span className="w-11 h-11 rounded-xl bg-emerald-500 text-white flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </span>
            <div className="flex-1 min-w-0">
              <p className="text-[16px] font-extrabold text-slate-900 dark:text-white flex items-center gap-2 flex-wrap">
                {plan?.name || sub.tier || "No active plan"}{" "}
                {sub.status && (
                  <span
                    className={cn(
                      "text-[10px] font-bold uppercase px-2 py-0.5 rounded-full text-white",
                      String(sub.status).toLowerCase() === "active" ||
                        String(sub.status).toLowerCase() === "trial"
                        ? "bg-emerald-500"
                        : "bg-amber-500",
                    )}
                  >
                    {sub.status}
                  </span>
                )}
              </p>
              <p className="text-[12.5px] text-slate-500 dark:text-slate-400 mt-0.5">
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
            <div className="mt-4 grid sm:grid-cols-2 gap-2">
              {planFeatures.map((f) => (
                <div
                  key={f}
                  className="flex items-center gap-2 text-[12.5px] text-slate-600 dark:text-slate-300"
                >
                  <span className="w-5 h-5 rounded-full bg-emerald-100 dark:bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
                    <Check className="w-3 h-3" strokeWidth={3} />
                  </span>
                  {f}
                </div>
              ))}
            </div>
          )}
        </div>
      </Block>

      <Block title="Usage" desc="Live counts from your workspace.">
        <div className="px-4 py-4 flex flex-col gap-4">
          {meters.map((m) => {
            const pct =
              m.cap && m.cap > 0
                ? Math.min(100, Math.round((m.used / m.cap) * 100))
                : null;
            return (
              <div key={m.label}>
                <div className="flex items-center justify-between mb-1">
                  <p className="text-[12.5px] font-semibold text-slate-700 dark:text-slate-300">
                    {m.label}
                  </p>
                  <p className="text-[11.5px] text-slate-400 tabular-nums">
                    {m.hideCap
                      ? `${m.used.toLocaleString()} active`
                      : m.cap
                        ? `${m.used.toLocaleString()} / ${m.cap.toLocaleString()}`
                        : `${m.used.toLocaleString()}`}
                  </p>
                </div>
                {pct !== null && (
                  <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${pct}%`, backgroundColor: m.color }}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </Block>

      <Block
        title="Subscription history"
        desc="Past subscription payments on this workspace."
      >
        <div className="divide-y divide-slate-100 dark:divide-slate-800/60">
          {history.length === 0 && (
            <p className="px-4 py-6 text-[12px] text-slate-400 text-center">
              No subscription payments recorded yet.
            </p>
          )}
          {history.map((h) => (
            <div key={h.id} className="px-4 py-3.5 flex items-center gap-3">
              <div className="flex-1 min-w-0">
                <p className="text-[13px] font-semibold text-slate-800 dark:text-slate-200 truncate">
                  {h.tier || "Subscription"}
                  {h.billingCycle ? ` · ${h.billingCycle}` : ""}
                </p>
                <p className="text-[11px] text-slate-400">
                  {fmtDate(h.purchaseDate)}
                  {h.transactionId ? ` · ${h.transactionId}` : ""}
                  {h.paymentMethod ? ` · ${h.paymentMethod}` : ""}
                </p>
              </div>
              <span className="text-[12.5px] font-bold text-slate-700 dark:text-slate-300 tabular-nums shrink-0">
                {fmtMoney(h.amount, h.currency)}
              </span>
              <span
                className={cn(
                  "text-[10px] font-bold uppercase px-2 py-0.5 rounded-full shrink-0",
                  String(h.paymentStatus || "").toLowerCase() === "paid"
                    ? "bg-emerald-100 dark:bg-emerald-500/10 text-emerald-600"
                    : "bg-amber-100 text-amber-600",
                )}
              >
                {h.paymentStatus || "—"}
              </span>
            </div>
          ))}
        </div>
      </Block>

      <Block
        title="Plan management"
        desc="Changes go through workspace billing."
      >
        <div className="px-4 py-4 flex flex-wrap items-center gap-2">
          <Chip label="Card payments: via administrator" />
          <Chip label={`Status: ${sub.status || "unknown"}`} color="#0ea5e9" />
        </div>
      </Block>
    </div>
  );
}
