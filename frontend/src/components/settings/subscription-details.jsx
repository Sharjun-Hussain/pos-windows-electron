"use client";

import { useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import {
 BadgeCheck,
 Building2,
 CalendarDays,
 Clock3,
 CreditCard,
 Headset,
 Layers,
 Network,
 Phone,
 ReceiptText,
 ShieldCheck,
 Users,
 Wallet,
 Zap,
} from "lucide-react";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

const fmtNum = (v) => (Number(v) || 0).toLocaleString();

export function SubscriptionDetails() {
 const { business, formatDate } = useAppSettings();
 const { data: session, status } = useSession();
 const plan = business?.plan;
 const expiryDate = business?.subscription_expiry_date;
 const [crmUsage, setCrmUsage] = useState(null);
 const [crmHistory, setCrmHistory] = useState([]);

 useEffect(() => {
 if (status !== "authenticated" || !session?.accessToken) return;
 fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/crm/settings/billing`, {
 headers: { Authorization: `Bearer ${session.accessToken}` },
 })
 .then((r) => (r.ok ? r.json().catch(() => ({})) : {}))
 .then((d) => {
 if (d?.data) {
 setCrmUsage(d.data.usage || null);
 setCrmHistory(Array.isArray(d.data.history) ? d.data.history : []);
 }
 })
 .catch(() => {});
 }, [status, session?.accessToken]);

 const daysRemaining = useMemo(() => {
 if (business?.is_master) return Number.POSITIVE_INFINITY;
 if (!expiryDate) {
 // If no explicit expiry date is set, check whether status is explicitly Expired
 if (business?.subscription_status === "Expired") return 0;
 return Number.POSITIVE_INFINITY;
 }
 const diff = new Date(expiryDate).getTime() - Date.now();
 const d = Math.ceil(diff / (1000 * 60 * 60 * 24));
 return d > 0 ? d : 0;
 }, [business?.is_master, business?.subscription_status, expiryDate]);

 const isExpired = business?.subscription_status === "Expired" || (Boolean(expiryDate) && daysRemaining <= 0);
 const isUrgent = !business?.is_master && Number.isFinite(daysRemaining) && daysRemaining <= 7 && daysRemaining > 0;
 const isInfinite = !Number.isFinite(daysRemaining) || business?.is_master;
 const healthPct = isInfinite
 ? 100
 : isExpired
 ? 4
 : Math.min(100, Math.max(4, (Number(daysRemaining) / 30) * 100));

 const statusVariant = isExpired
 ? "destructive"
 : isUrgent
 ? "warning"
 : "success";

 const statusDot = isExpired
 ? "bg-rose-500"
 : isUrgent
 ? "bg-amber-500"
 : "bg-emerald-500";

 // Badge text must follow the computed expiry, not the raw DB string —
 // subscription_status stays "Active"/"Trial" in the DB after the date passes.
 const displayStatus = business?.is_master
 ? (business?.subscription_status || "Active")
 : isExpired
 ? "Expired"
 : (business?.subscription_status || "Active");

 const tier = business?.subscription_tier || "Essential";
 const billingCycle = business?.billing_cycle || "Monthly";
 const branchMode = business?.is_multi_branch ? "Multi-Branch" : "Single Branch";
 const maxBranches =
 business?.is_master || plan?.max_branches === -1
 ? "Unlimited"
 : (plan?.max_branches ?? "1 Branch");
 const maxUsers = business?.is_master
 ? "Unlimited"
 : (plan?.max_users ?? "5 Users");

 const quotas = [
 {
 icon: Network,
 label: "Branch Quota",
 value: String(maxBranches),
 hint: branchMode,
 },
 {
 icon: Users,
 label: "User Seats",
 value: String(maxUsers),
 hint: "Active workspace members",
 },
 {
 icon: Layers,
 label: "Feature Pack",
 value: "Standard Modules",
 hint: `${tier} tier entitlements`,
 },
 {
 icon: Building2,
 label: "Deployment",
 value: branchMode,
 hint: `Billed ${billingCycle.toLowerCase()}`,
 },
 ];

 const entitlements = [
 { label: "Maximum Branches", value: String(maxBranches), icon: Network },
 { label: "Active Users", value: String(maxUsers), icon: Users },
 { label: "Billing Cycle", value: billingCycle, icon: Wallet },
 { label: "Branch Mode", value: branchMode, icon: Building2 },
 { label: "Feature Access", value: "Standard Modules", icon: ShieldCheck },
 {
 label: "Renewal Policy",
 value: business?.is_master ? "Lifetime — no renewal" : `Auto-renews ${billingCycle.toLowerCase()}`,
 icon: BadgeCheck,
 },
 ];

 const crmMeters = crmUsage
 ? [
 {
 label: "Team members",
 value: crmUsage.users,
 suffix: crmUsage.maxUsers ? `/ ${crmUsage.maxUsers}` : "",
 pct: crmUsage.maxUsers
 ? Math.min(100, (Number(crmUsage.users || 0) / Number(crmUsage.maxUsers || 1)) * 100)
 : null,
 },
 { label: "Emails sent · 30d", value: crmUsage.emailsSent30d, suffix: "", pct: null },
 { label: "WhatsApp sent · 30d", value: crmUsage.whatsappSent30d, suffix: "", pct: null },
 {
 label: "Live endpoints",
 value: crmUsage.activeEndpoints,
 suffix: `of ${crmUsage.webhookEndpoints ?? "—"}`,
 pct: null,
 },
 ]
 : [];

 return (
 <div className="w-full flex flex-col gap-6 animate-in fade-in slide-in-from-bottom-2 duration-500">
 {/* ── HERO: plan identity + renewal ─────────────────────────── */}
 <Card className="border border-slate-300 dark:border-slate-700 shadow-sm rounded-xl overflow-hidden bg-card">
 <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[220px]">
 {/* Left: identity */}
 <div className="lg:col-span-8 p-6 sm:p-8 flex flex-col gap-5">
 <div className="flex items-start justify-between gap-4 flex-wrap">
 <div className="flex items-center gap-4 min-w-0">
 <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-100 dark:border-emerald-500/20 shadow-sm shrink-0">
 <Zap className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />
 </div>
 <div className="min-w-0">
 <p className="text-xs font-medium text-slate-600 dark:text-slate-300 ">
 Active workspace plan
 </p>
 <h2 className="text-2xl font-semibold text-foreground leading-tight truncate">
 {plan?.name || "Standard Plan"}
 </h2>
 <p className="text-xs text-slate-600 dark:text-slate-300 font-medium mt-0.5">
 Tier {tier} &bull; {branchMode} &bull; {billingCycle} billing
 </p>
 </div>
 </div>
 <div className="flex items-center gap-2 flex-wrap">
 <Badge
 variant={statusVariant}
 className="font-medium px-3 py-1 rounded-md shadow-none text-xs gap-1.5"
 >
 <span className={cn("size-1.5 rounded-full", statusDot)} />
 {displayStatus}
 </Badge>
 <Badge
 variant="secondary"
 className="bg-muted border border-slate-300 dark:border-slate-700 font-medium px-3 py-1 rounded-md shadow-none text-xs"
 >
 {tier}
 </Badge>
 </div>
 </div>

 <Separator className="border-border/40" />

 {/* entitlement mini-table */}
 <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-px bg-border/40 border border-border/40 rounded-xl overflow-hidden">
 {entitlements.slice(0, 6).map((f) => (
 <div
 key={f.label}
 className="bg-card px-4 py-3.5 flex items-center gap-3 hover:bg-muted/40 transition-colors"
 >
 <span className="p-1.5 rounded-md bg-muted border border-border/40 shrink-0">
 <f.icon className="h-3.5 w-3.5 text-slate-600 dark:text-slate-300" />
 </span>
 <span className="min-w-0">
 <span className="block text-xs font-medium text-slate-600 dark:text-slate-300 truncate">
 {f.label}
 </span>
 <span className="block text-[13px] font-medium text-foreground truncate">
 {f.value}
 </span>
 </span>
 </div>
 ))}
 </div>
 </div>

 {/* Right: renewal rail */}
 <div className="lg:col-span-4 bg-muted/30 border-t lg:border-t-0 lg:border-l border-border/40 p-6 sm:p-8 flex flex-col gap-5">
 <div className="flex items-center justify-between">
 <p className="text-xs font-medium text-slate-600 dark:text-slate-300 ">
 Renewal control
 </p>
 <Badge
 variant="outline"
 className="bg-background border-slate-300 dark:border-slate-700 font-medium text-xs rounded-md"
 >
 {billingCycle}
 </Badge>
 </div>

 <div className="flex items-end justify-between gap-4">
 <div>
 <p className="text-xs font-medium text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
 <CalendarDays className="h-3.5 w-3.5" /> Expiry date
 </p>
 <p className="text-xl font-semibold text-foreground tabular-nums mt-1">
 {business?.is_master
 ? "Lifetime"
 : expiryDate
 ? formatDate(expiryDate)
 : "Never"}
 </p>
 </div>
 <div className="text-right">
 <p className="text-xs font-medium text-slate-600 dark:text-slate-300 flex items-center justify-end gap-1.5">
 <Clock3 className="h-3.5 w-3.5" /> Remaining
 </p>
 <p className="mt-1 flex items-baseline justify-end gap-1">
 <span
 className={cn(
 "text-3xl font-semibold tabular-nums leading-none",
 isInfinite
 ? "text-emerald-600 dark:text-emerald-400"
 : isExpired
 ? "text-rose-600"
 : isUrgent
 ? "text-amber-600"
 : "text-emerald-600 dark:text-emerald-400",
 )}
 >
 {isInfinite
 ? "∞"
 : fmtNum(daysRemaining)}
 </span>
 <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
 {isInfinite ? "Unlimited" : "days"}
 </span>
 </p>
 </div>
 </div>

 <div>
 <div className="w-full bg-muted border border-border/40 h-2 rounded-full overflow-hidden">
 <div
 className={cn(
 "h-full transition-all duration-700",
 isInfinite
 ? "bg-emerald-500"
 : isExpired
 ? "bg-rose-500"
 : isUrgent
 ? "bg-amber-500"
 : "bg-emerald-500",
 )}
 style={{ width: `${healthPct}%` }}
 />
 </div>
 <div className="flex items-center justify-between mt-2">
 <p className="text-xs text-slate-600 dark:text-slate-300 font-medium">
 {business?.is_master
 ? "Master workspace — never expires"
 : isInfinite
 ? "Active plan — no expiration date"
 : isExpired
 ? "Plan expired — renew to restore full access"
 : isUrgent
 ? "Renewal due within 7 days"
 : `Healthy — ${fmtNum(daysRemaining)} days of cover`}
 </p>
 <p className="text-xs font-medium text-foreground tabular-nums">
 {Math.round(healthPct)}%
 </p>
 </div>
 </div>

 <div className="mt-auto flex items-center gap-2 bg-background border border-slate-300 dark:border-slate-700 rounded-xl px-4 py-3">
 <CreditCard className="h-4 w-4 text-slate-600 dark:text-slate-300 shrink-0" />
 <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
 Renews on{" "}
 <span className="text-foreground font-medium">
 {billingCycle}
 </span>{" "}
 cycle.
 </p>
 </div>
 </div>
 </div>
 </Card>

 {/* ── QUOTA STRIP ───────────────────────────────────────────── */}
 <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
 {quotas.map((q) => (
 <Card
 key={q.label}
 className="border border-slate-300 dark:border-slate-700 shadow-sm rounded-xl bg-card gap-0 py-0 overflow-hidden hover:bg-muted/30 transition-colors"
 >
 <div className="p-5 flex flex-row items-center justify-start gap-4 text-left w-full">
 <span className="p-2.5 rounded-lg bg-muted border border-slate-300 dark:border-slate-700 shrink-0 flex items-center justify-center">
 <q.icon className="h-4 w-4 text-foreground" />
 </span>
 <span className="min-w-0 flex-1 text-left">
 <span className="block text-xs font-medium text-slate-600 dark:text-slate-300 truncate text-left">
 {q.label}
 </span>
 <span className="block text-base font-medium text-foreground truncate text-left leading-tight mt-0.5">
 {q.value}
 </span>
 <span className="block text-xs text-slate-600 dark:text-slate-300 font-medium truncate text-left mt-0.5">
 {q.hint}
 </span>
 </span>
 </div>
 </Card>
 ))}
 </div>

 {/* ── MAIN 12-COL GRID ──────────────────────────────────────── */}
 <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
 {/* Left: operations (8) */}
 <div className="xl:col-span-8 flex flex-col gap-6 min-w-0">
 {/* Capabilities table */}
 <Card className="border border-slate-300 dark:border-slate-700 shadow-sm rounded-xl overflow-hidden bg-card">
 <div className="px-6 py-4 border-b border-border/40 bg-muted/30 flex items-center justify-between gap-4">
 <div className="flex items-center gap-3">
 <span className="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-100 dark:border-emerald-500/20">
 <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
 </span>
 <div>
 <h3 className="text-sm font-semibold text-foreground">
 Plan entitlements
 </h3>
 <p className="text-xs text-slate-600 dark:text-slate-300 font-medium">
 Enforced limits for this workspace
 </p>
 </div>
 </div>
 <Badge
 variant="secondary"
 className="bg-background border border-slate-300 dark:border-slate-700 font-medium text-xs rounded-md"
 >
 {tier}
 </Badge>
 </div>
 <div className="overflow-x-auto scrollbar-thin">
 <table className="w-full text-sm min-w-[520px]">
 <thead>
 <tr className="text-xs text-slate-600 dark:text-slate-300 border-b border-border/40 bg-muted/20">
 <th className="text-left font-medium px-6 py-3">Capability</th>
 <th className="text-right font-medium px-6 py-3">Limit</th>
 <th className="text-right font-medium px-6 py-3 hidden sm:table-cell">
 Enforcement
 </th>
 </tr>
 </thead>
 <tbody className="divide-y divide-border/20">
 {entitlements.map((r) => (
 <tr key={r.label} className="hover:bg-muted/40 transition-colors">
 <td className="px-6 py-3.5">
 <span className="flex items-center gap-2.5 font-medium text-foreground text-[13px]">
 <r.icon className="h-4 w-4 text-slate-600 dark:text-slate-300 shrink-0" />
 {r.label}
 </span>
 </td>
 <td className="px-6 py-3.5 text-right font-medium text-foreground text-[13px] tabular-nums">
 {r.value}
 </td>
 <td className="px-6 py-3.5 text-right hidden sm:table-cell">
 <Badge
 variant="outline"
 className="text-xs font-medium rounded-md bg-background"
 >
 Enforced
 </Badge>
 </td>
 </tr>
 ))}
 </tbody>
 </table>
 </div>
 </Card>

 {/* CRM live usage */}
 <Card className="border border-slate-300 dark:border-slate-700 shadow-sm rounded-xl overflow-hidden bg-card">
 <div className="px-6 py-4 border-b border-border/40 bg-muted/30 flex items-center justify-between gap-4">
 <div className="flex items-center gap-3">
 <span className="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-100 dark:border-emerald-500/20">
 <Zap className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
 </span>
 <div>
 <h3 className="text-sm font-semibold text-foreground">
 Live usage meters
 </h3>
 <p className="text-xs text-slate-600 dark:text-slate-300 font-medium">
 Synced from billing API — last 30 days
 </p>
 </div>
 </div>
 <Badge
 variant={crmUsage ? "success" : "secondary"}
 className="font-medium text-xs rounded-md"
 >
 {crmUsage ? "Live" : "Offline"}
 </Badge>
 </div>
 {crmUsage ? (
 <div className="p-6 grid grid-cols-1 sm:grid-cols-2 2xl:grid-cols-4 gap-4">
 {crmMeters.map((m) => (
 <div
 key={m.label}
 className="rounded-xl border border-slate-300 dark:border-slate-700 bg-muted/20 p-4 flex flex-col gap-2"
 >
 <p className="text-2xl font-semibold text-foreground tabular-nums leading-none">
 {fmtNum(m.value)}
 {m.suffix && (
 <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
 {" "}
 {m.suffix}
 </span>
 )}
 </p>
 <p className="text-xs font-medium text-slate-600 dark:text-slate-300 ">
 {m.label}
 </p>
 {m.pct != null && (
 <div className="w-full h-1.5 rounded-full bg-muted border border-border/40 overflow-hidden">
 <div
 className="h-full bg-emerald-500 transition-all"
 style={{ width: `${Math.min(100, m.pct)}%` }}
 />
 </div>
 )}
 </div>
 ))}
 </div>
 ) : (
 <div className="p-10 flex flex-col items-center justify-center text-center gap-2">
 <Zap className="h-8 w-8 text-slate-600 dark:text-slate-300/30" />
 <p className="text-sm font-medium text-foreground">No live meters</p>
 <p className="text-xs text-slate-600 dark:text-slate-300 font-medium max-w-sm">
 Usage meters appear here once the billing service reports
 activity for this workspace.
 </p>
 </div>
 )}
 </Card>

 {/* Payment history — full industrial table */}
 <Card
 id="payment-history"
 className="border border-slate-300 dark:border-slate-700 shadow-sm rounded-xl overflow-hidden bg-card scroll-mt-6"
 >
 <div className="px-6 py-4 border-b border-border/40 bg-muted/30 flex items-center justify-between gap-4">
 <div className="flex items-center gap-3">
 <span className="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-100 dark:border-emerald-500/20">
 <ReceiptText className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
 </span>
 <div>
 <h3 className="text-sm font-semibold text-foreground">
 Payment history
 </h3>
 <p className="text-xs text-slate-600 dark:text-slate-300 font-medium">
 Auditable invoices for this workspace
 </p>
 </div>
 </div>
 <Badge
 variant="secondary"
 className="bg-background border border-slate-300 dark:border-slate-700 font-medium text-xs rounded-md tabular-nums"
 >
 {crmHistory.length} records
 </Badge>
 </div>
 {crmHistory.length > 0 ? (
 <div className="overflow-x-auto scrollbar-thin max-h-[420px] overflow-y-auto">
 <table className="w-full text-sm min-w-[720px]">
 <thead className="sticky top-0 z-10">
 <tr className="text-xs text-slate-600 dark:text-slate-300 bg-muted border-b border-border/40">
 <th className="text-left font-medium px-6 py-3">Plan / Tier</th>
 <th className="text-left font-medium px-6 py-3">Date</th>
 <th className="text-left font-medium px-6 py-3">Transaction</th>
 <th className="text-right font-medium px-6 py-3">Amount</th>
 <th className="text-right font-medium px-6 py-3">Status</th>
 </tr>
 </thead>
 <tbody className="divide-y divide-border/20">
 {crmHistory.map((h) => (
 <tr key={h.id} className="hover:bg-muted/40 transition-colors">
 <td className="px-6 py-3.5">
 <p className="font-medium text-foreground text-[13px]">
 {h.tier || "Subscription"}
 </p>
 <p className="text-xs text-slate-600 dark:text-slate-300 font-medium">
 {h.billingCycle || billingCycle}
 </p>
 </td>
 <td className="px-6 py-3.5 text-[13px] text-slate-600 dark:text-slate-300 font-medium tabular-nums whitespace-nowrap">
 {h.purchaseDate
 ? new Date(h.purchaseDate).toLocaleDateString(undefined, {
 month: "short",
 day: "numeric",
 year: "numeric",
 })
 : "—"}
 </td>
 <td className="px-6 py-3.5 font-mono text-xs text-slate-600 dark:text-slate-300 truncate max-w-[180px]">
 {h.transactionId || "—"}
 </td>
 <td className="px-6 py-3.5 text-right font-medium text-foreground text-[13px] tabular-nums whitespace-nowrap">
 {h.currency || ""} {fmtNum(h.amount)}
 </td>
 <td className="px-6 py-3.5 text-right">
 <Badge variant="outline" className="text-xs font-medium rounded-md bg-background">
 {h.paymentStatus || "—"}
 </Badge>
 </td>
 </tr>
 ))}
 </tbody>
 </table>
 </div>
 ) : (
 <div className="p-10 flex flex-col items-center justify-center text-center gap-2">
 <ReceiptText className="h-8 w-8 text-slate-600 dark:text-slate-300/30" />
 <p className="text-sm font-medium text-foreground">No invoices yet</p>
 <p className="text-xs text-slate-600 dark:text-slate-300 font-medium max-w-sm">
 Completed subscription payments will be listed here with
 date, transaction reference and status.
 </p>
 </div>
 )}
 </Card>
 </div>

 {/* Right: support rail (4) */}
 <div className="xl:col-span-4 flex flex-col gap-6 xl:sticky xl:top-6 min-w-0">
 <Card className="border border-emerald-500/20 bg-emerald-500/[0.04] dark:bg-emerald-500/5 shadow-sm rounded-xl overflow-hidden">
 <div className="p-6 flex flex-col gap-4">
 <div className="flex items-center gap-3">
 <span className="p-2 rounded-lg bg-emerald-600 text-white shadow-sm">
 <Headset className="h-4 w-4" />
 </span>
 <div>
 <h3 className="text-sm font-semibold text-foreground">
 Upgrade & support
 </h3>
 <p className="text-xs text-slate-600 dark:text-slate-300 font-medium">
 Enterprise quotes in ~2 hours
 </p>
 </div>
 </div>
 <Separator className="border-emerald-500/10" />
 <p className="text-[13px] text-slate-600 dark:text-slate-300 font-medium leading-relaxed">
 Need more branches, seats or modules? Our team will map your
 current {tier} usage to the right plan — no downtime, limits
 applied instantly after upgrade.
 </p>
 <a
 href="tel:+94785706441"
 className="w-full h-11 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium rounded-lg transition-all flex items-center justify-center gap-2 shadow-sm active:scale-[0.98]"
 >
 <Phone className="h-4 w-4" /> +94 78 570 6441
 </a>
 <p className="text-xs text-slate-600 dark:text-slate-300 font-medium text-center">
 Mon–Sat · 9:00–21:00 IST · Enterprise desk
 </p>
 </div>
 </Card>

 <Card className="border border-slate-300 dark:border-slate-700 shadow-sm rounded-xl overflow-hidden bg-card">
 <div className="px-6 py-4 border-b border-border/40 bg-muted/30">
 <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
 <Wallet className="h-4 w-4 text-slate-600 dark:text-slate-300" /> Billing facts
 </h3>
 </div>
 <div className="p-6 flex flex-col gap-3 text-[13px]">
 {[
 ["Current tier", tier],
 ["Billing cycle", billingCycle],
 ["Branch mode", branchMode],
 ["Status", displayStatus],
 ].map(([k, v]) => (
 <div key={k} className="flex items-center justify-between gap-4">
 <span className="text-slate-600 dark:text-slate-300 font-medium">{k}</span>
 <span className="font-medium text-foreground text-right truncate">{v}</span>
 </div>
 ))}
 <Separator className="my-1 border-border/40" />
 <p className="text-xs text-slate-600 dark:text-slate-300 font-medium leading-relaxed">
 Invoices are issued per billing cycle. Keep payment references
 from the history table for audit reconciliation.
 </p>
 </div>
 </Card>
 </div>
 </div>
 </div>
 );
}

