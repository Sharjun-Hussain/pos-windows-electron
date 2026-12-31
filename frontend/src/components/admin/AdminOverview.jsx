"use client";

import {
  AlertTriangle,
  AreaChart as AreaChartIcon,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Building2,
  CalendarClock,
  CheckCircle2,
  Clock,
  CreditCard,
  ExternalLink,
  Layers,
  LifeBuoy,
  Plus,
  RefreshCw,
  Target,
  TrendingUp,
  UserPlus,
} from "lucide-react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { useEffect, useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  appLink,
  canPlatform,
  daysText,
  formatDay,
  formatLkr,
  PLATFORM,
  usePlatform,
} from "@/lib/platform";
import { cn } from "@/lib/utils";
import PlanRequests from "./customers/PlanRequests";
import {
  AdminPage,
  Blank,
  cardClass,
  EmptyState,
  initials,
  KpiCard,
  LoadError,
  Panel,
  primaryButton,
  quietButton,
  StateBadge,
} from "./ui";

const monthName = (b, style = "short") =>
  new Date(b.year, b.month - 1, 1).toLocaleDateString("en-GB", {
    month: style,
    ...(style === "long" ? { year: "numeric" } : {}),
  });

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

const STATUS_SERIES = [
  { key: "active", label: "Active", color: "#10b981", dot: "bg-emerald-500" },
  { key: "trial", label: "Trial", color: "#3b82f6", dot: "bg-blue-500" },
  { key: "expired", label: "Expired", color: "#f43f5e", dot: "bg-rose-500" },
  {
    key: "suspended",
    label: "Suspended",
    color: "#94a3b8",
    dot: "bg-slate-400",
  },
];

const PLAN_COLORS = [
  "bg-emerald-500",
  "bg-blue-500",
  "bg-violet-500",
  "bg-amber-500",
  "bg-cyan-500",
  "bg-slate-400",
];

const PRIORITY_STYLE = {
  urgent: "border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-400",
  high: "border-orange-500/25 bg-orange-500/10 text-orange-700 dark:text-orange-400",
  medium: "border-blue-500/20 bg-blue-500/10 text-blue-700 dark:text-blue-400",
  low: "border-border bg-muted text-muted-foreground",
};

const TICKET_STATUS = {
  open: {
    label: "Needs reply",
    cls: "border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-400",
  },
  in_progress: {
    label: "In progress",
    cls: "border-blue-500/20 bg-blue-500/10 text-blue-700 dark:text-blue-400",
  },
  waiting_customer: {
    label: "Waiting",
    cls: "border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-400",
  },
};

function SignupTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  return (
    <div className="rounded-lg border border-border bg-popover px-3 py-2 text-[12px] text-popover-foreground shadow-md">
      <p className="font-medium text-muted-foreground">{row.fullLabel}</p>
      <p className="mt-0.5 font-semibold tabular-nums">
        {plural(row.count, "new customer")}
      </p>
    </div>
  );
}

function StatusTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  return (
    <div className="rounded-lg border border-border bg-popover px-2.5 py-1.5 text-[12px] text-popover-foreground shadow-md">
      <div className="flex items-center gap-1.5">
        <span
          className="size-2 rounded-full"
          style={{ backgroundColor: row.color }}
        />
        <span className="font-medium">{row.label}</span>
        <span className="font-bold tabular-nums">{row.value}</span>
      </div>
    </div>
  );
}

function AcquisitionPanel({ months }) {
  const [chartType, setChartType] = useState("bar");

  const stats = useMemo(() => {
    const chartData = months.map((m) => ({
      ...m,
      label: monthName(m, "short"),
      fullLabel: monthName(m, "long"),
    }));
    const total = chartData.reduce((s, m) => s + m.count, 0);
    const current = chartData.at(-1)?.count || 0;
    const prev = chartData.at(-2)?.count || 0;
    const peak = chartData.reduce(
      (best, m) => (m.count > best.count ? m : best),
      chartData[0] || { label: "—", count: 0 },
    );
    const delta =
      prev > 0
        ? Math.round(((current - prev) / prev) * 100)
        : current > 0
          ? 100
          : 0;
    return { chartData, total, current, prev, peak, delta };
  }, [months]);

  const up = stats.delta >= 0;

  return (
    <Panel
      title="Customer acquisition"
      note={`Last 6 months · ${plural(stats.total, "signup")}`}
      icon={TrendingUp}
      className="lg:col-span-7"
      action={
        <div className="inline-flex items-center rounded-lg border border-border/80 bg-muted/50 p-0.5">
          <button
            type="button"
            onClick={() => setChartType("bar")}
            aria-label="Bar chart"
            aria-pressed={chartType === "bar"}
            className={cn(
              "flex size-6.5 cursor-pointer items-center justify-center rounded-md transition-colors",
              chartType === "bar"
                ? "bg-background text-emerald-600 shadow-xs dark:text-emerald-400"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <BarChart3 className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setChartType("area")}
            aria-label="Area chart"
            aria-pressed={chartType === "area"}
            className={cn(
              "flex size-6.5 cursor-pointer items-center justify-center rounded-md transition-colors",
              chartType === "area"
                ? "bg-background text-emerald-600 shadow-xs dark:text-emerald-400"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <AreaChartIcon className="size-3.5" />
          </button>
        </div>
      }
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3 tabular-nums">
            <span>
              This month:{" "}
              <strong className="text-foreground">{stats.current}</strong>
            </span>
            <span className="text-border">|</span>
            <span>
              Peak:{" "}
              <strong className="text-foreground">
                {stats.peak?.label} ({stats.peak?.count})
              </strong>
            </span>
          </div>
          {stats.current > 0 || stats.prev > 0 ? (
            <span
              className={cn(
                "inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[11px] font-semibold tabular-nums",
                stats.delta === 0
                  ? "bg-muted text-muted-foreground"
                  : up
                    ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                    : "bg-rose-500/10 text-rose-700 dark:text-rose-400",
              )}
            >
              {stats.delta !== 0 &&
                (up ? (
                  <ArrowUpRight className="size-3" />
                ) : (
                  <ArrowDownRight className="size-3" />
                ))}
              {stats.prev === 0 && stats.current > 0
                ? `+${stats.current} vs last mo`
                : `${stats.delta > 0 ? "+" : ""}${stats.delta}% vs last mo`}
            </span>
          ) : null}
        </div>
      }
    >
      <div className="h-[208px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          {chartType === "bar" ? (
            <BarChart
              data={stats.chartData}
              margin={{ top: 8, right: 6, left: -24, bottom: 0 }}
            >
              <CartesianGrid
                vertical={false}
                stroke="var(--border)"
                strokeDasharray="3 3"
              />
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 11.5, fill: "var(--muted-foreground)" }}
                dy={6}
              />
              <YAxis
                allowDecimals={false}
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 11.5, fill: "var(--muted-foreground)" }}
              />
              <Tooltip
                cursor={{ fill: "var(--muted)", opacity: 0.45 }}
                content={<SignupTooltip />}
              />
              <Bar
                dataKey="count"
                fill="#10b981"
                radius={[5, 5, 0, 0]}
                maxBarSize={38}
              />
            </BarChart>
          ) : (
            <AreaChart
              data={stats.chartData}
              margin={{ top: 8, right: 8, left: -24, bottom: 0 }}
            >
              <defs>
                <linearGradient
                  id="admin-signup-grad"
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop offset="0%" stopColor="#10b981" stopOpacity={0.22} />
                  <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid
                vertical={false}
                stroke="var(--border)"
                strokeDasharray="3 3"
              />
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 11.5, fill: "var(--muted-foreground)" }}
                dy={6}
              />
              <YAxis
                allowDecimals={false}
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 11.5, fill: "var(--muted-foreground)" }}
              />
              <Tooltip
                cursor={{
                  stroke: "var(--muted-foreground)",
                  strokeDasharray: "4 4",
                }}
                content={<SignupTooltip />}
              />
              <Area
                type="monotone"
                dataKey="count"
                stroke="#10b981"
                strokeWidth={2}
                fill="url(#admin-signup-grad)"
                activeDot={{
                  r: 4,
                  fill: "#10b981",
                  stroke: "var(--card)",
                  strokeWidth: 2,
                }}
              />
            </AreaChart>
          )}
        </ResponsiveContainer>
      </div>
    </Panel>
  );
}

function FleetBreakdownPanel({ counts, plans }) {
  const [tab, setTab] = useState("status");
  const total = counts?.all || 0;

  const statusData = STATUS_SERIES.map((s) => ({
    ...s,
    value: Number(counts?.[s.key] || 0),
  })).filter((s) => s.value > 0);

  return (
    <Panel
      title="Customer mix"
      note={
        tab === "status"
          ? "Live account health"
          : `${plural(plans.length, "tier")} in use`
      }
      icon={Layers}
      className="lg:col-span-5"
      action={
        <div className="inline-flex items-center rounded-lg border border-border/80 bg-muted/50 p-0.5 text-[11px] font-semibold">
          {[
            { id: "status", label: "Status" },
            { id: "plans", label: "Plans" },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={cn(
                "cursor-pointer rounded-md px-2 py-1 transition-colors",
                tab === t.id
                  ? "bg-background text-emerald-700 shadow-xs dark:text-emerald-400"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
      }
      footer={
        <div className="flex items-center justify-between">
          <span>Active share</span>
          <span className="font-semibold text-foreground tabular-nums">
            {total ? Math.round(((counts.active || 0) / total) * 100) : 0}%
            active
            {" · "}
            {counts.ending || 0} ending soon
          </span>
        </div>
      }
    >
      {total === 0 ? (
        <EmptyState
          icon={Building2}
          title="No customers yet"
          description="Breakdown appears once the first organization joins."
        />
      ) : tab === "status" ? (
        <div className="flex h-[208px] flex-col items-center justify-center gap-4 sm:flex-row">
          <div className="relative size-[148px] shrink-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={statusData}
                  dataKey="value"
                  nameKey="label"
                  innerRadius={48}
                  outerRadius={68}
                  paddingAngle={2}
                  strokeWidth={0}
                >
                  {statusData.map((entry) => (
                    <Cell key={entry.key} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip content={<StatusTooltip />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-[20px] font-bold leading-none text-foreground tabular-nums">
                {total}
              </span>
              <span className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Total
              </span>
            </div>
          </div>

          <ul className="grid w-full flex-1 grid-cols-2 gap-2 sm:grid-cols-1">
            {STATUS_SERIES.map((s) => {
              const count = Number(counts?.[s.key] || 0);
              const pct = total ? Math.round((count / total) * 100) : 0;
              return (
                <li key={s.key}>
                  <Link
                    href={`/admin/customers?state=${s.key}`}
                    className="flex items-center justify-between gap-2 rounded-lg border border-border/60 bg-muted/25 px-2.5 py-1.5 text-[12px] transition-colors hover:border-emerald-500/40 hover:bg-muted/60"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span
                        className={cn("size-2 shrink-0 rounded-full", s.dot)}
                      />
                      <span className="truncate font-medium text-foreground">
                        {s.label}
                      </span>
                    </span>
                    <span className="shrink-0 tabular-nums">
                      <strong className="font-semibold text-foreground">
                        {count}
                      </strong>
                      <span className="ml-1 text-[11px] text-muted-foreground">
                        {pct}%
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ) : plans.length === 0 ? (
        <EmptyState icon={Layers} title="No plans assigned" />
      ) : (
        <ul className="flex h-[208px] flex-col justify-center space-y-3 overflow-y-auto pr-1 thin-scrollbar">
          {plans.map((p, idx) => {
            const pct = total ? (p.count / total) * 100 : 0;
            return (
              <li key={p.name}>
                <div className="mb-1 flex items-center justify-between gap-2 text-[12.5px]">
                  <span className="flex min-w-0 items-center gap-2 font-medium text-foreground">
                    <span
                      className={cn(
                        "size-2 shrink-0 rounded-full",
                        PLAN_COLORS[idx % PLAN_COLORS.length],
                      )}
                    />
                    <span className="truncate">{p.name}</span>
                  </span>
                  <span className="shrink-0 tabular-nums">
                    <strong className="font-semibold text-foreground">
                      {p.count}
                    </strong>
                    <span className="ml-1.5 text-[11px] text-muted-foreground">
                      {Math.round(pct)}%
                    </span>
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all duration-500",
                      PLAN_COLORS[idx % PLAN_COLORS.length],
                    )}
                    style={{ width: `${Math.max(2, pct)}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

const urgencyTone = (days) => {
  if (days <= 2)
    return "border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-400";
  if (days <= 5)
    return "border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-400";
  return "border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400";
};

export default function AdminOverview() {
  const { data: session } = useSession();
  const { data, error, loading, refreshing, reload } = usePlatform(
    "/platform/overview",
    { refreshInterval: 120000 },
  );
  const [crmHref, setCrmHref] = useState("/crm");
  const [updatedAt, setUpdatedAt] = useState(null);

  useEffect(() => {
    setCrmHref(
      appLink("crm", "/crm", window.location.host, window.location.protocol),
    );
  }, []);

  useEffect(() => {
    if (data) setUpdatedAt(new Date());
  }, [data]);

  const c = data?.customers;
  const support = data?.support;
  const crm = data?.crm;
  const thisMonth = c?.signups.at(-1)?.count || 0;
  const firstName = session?.user?.name?.split(" ")[0];
  const activeRatio = c?.counts.all
    ? (c.counts.active / c.counts.all) * 100
    : 0;
  const arpu =
    c?.counts.active > 0
      ? Math.round((c.monthly_value || 0) / c.counts.active)
      : 0;
  const trialRatio = c?.counts.all ? (c.counts.trial / c.counts.all) * 100 : 0;
  const atRiskCount = (c?.counts.ending || 0) + (c?.counts.expired || 0);

  return (
    <AdminPage
      title={firstName ? `Welcome back, ${firstName}` : "Platform Overview"}
      text="Live SaaS snapshot across customers, plans, and support."
      icon={TrendingUp}
      badge={
        <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/20 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
          <span className="size-1.5 rounded-full bg-emerald-500" />
          Live
        </span>
      }
      meta={
        updatedAt && (
          <span suppressHydrationWarning className="tabular-nums">
            · Updated{" "}
            {updatedAt.toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </span>
        )
      }
      action={
        <>
          <button
            type="button"
            onClick={() => reload()}
            disabled={refreshing || loading}
            aria-label="Refresh overview"
            title="Refresh overview"
            className={cn(quietButton, "w-8.5 px-0")}
          >
            <RefreshCw
              className={cn("size-3.5", refreshing && "animate-spin")}
            />
          </button>
          {canPlatform(session, PLATFORM.CUSTOMERS_CREATE) && (
            <Link href="/admin/customers/new" className={primaryButton}>
              <Plus className="size-3.5" /> New customer
            </Link>
          )}
        </>
      }
    >
      {error ? (
        <LoadError error={error} onRetry={reload} />
      ) : loading || !data ? (
        <div className="space-y-3.5">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {["a", "b", "c", "d", "e"].map((k) => (
              <Blank key={k} className="h-[106px]" />
            ))}
          </div>
          <div className="grid gap-3.5 lg:grid-cols-12">
            <Blank className="h-[300px] lg:col-span-7" />
            <Blank className="h-[300px] lg:col-span-5" />
          </div>
          <div className="grid gap-3.5 lg:grid-cols-12">
            <Blank className="h-[260px] lg:col-span-5" />
            <Blank className="h-[260px] lg:col-span-7" />
          </div>
        </div>
      ) : (
        <div className="space-y-3.5">
          {/* Compact KPI Strip */}
          <div
            className={cn(
              "grid gap-3 sm:grid-cols-2",
              c && support
                ? "lg:grid-cols-3 xl:grid-cols-5"
                : c
                  ? "lg:grid-cols-4"
                  : "lg:grid-cols-1",
            )}
          >
            {c && (
              <>
                <KpiCard
                  label="Customers"
                  value={c.counts.all.toLocaleString()}
                  sublabel={`${Math.round(activeRatio)}% active`}
                  hint={
                    thisMonth
                      ? `+${thisMonth} joined this month`
                      : "No signups yet this month"
                  }
                  icon={Building2}
                  tone="slate"
                  progress={activeRatio}
                  href="/admin/customers"
                />
                <KpiCard
                  label="Monthly value"
                  value={formatLkr(c.monthly_value)}
                  sublabel={`${c.counts.active} active`}
                  hint={
                    arpu > 0
                      ? `~${formatLkr(arpu)} avg / active plan`
                      : "At current plan prices"
                  }
                  icon={CreditCard}
                  tone="emerald"
                  progress={100}
                  href="/admin/customers?state=active"
                />
                <KpiCard
                  label="On trial"
                  value={c.counts.trial.toLocaleString()}
                  sublabel={`${Math.round(trialRatio)}% of total`}
                  hint={
                    c.counts.suspended
                      ? `${plural(c.counts.suspended, "account")} suspended`
                      : "Evaluation accounts"
                  }
                  icon={Clock}
                  tone="blue"
                  progress={trialRatio}
                  href="/admin/customers?state=trial"
                />
                <KpiCard
                  label="Needs renewal"
                  value={c.counts.ending.toLocaleString()}
                  sublabel={
                    c.counts.expired
                      ? `${c.counts.expired} expired`
                      : "0 expired"
                  }
                  hint={
                    atRiskCount > 0
                      ? "Follow up before access pauses"
                      : "All plans comfortably active"
                  }
                  icon={atRiskCount > 0 ? AlertTriangle : CheckCircle2}
                  tone={
                    c.counts.expired > 0
                      ? "rose"
                      : c.counts.ending > 0
                        ? "amber"
                        : "emerald"
                  }
                  pulse={c.counts.expired > 0}
                  href={
                    c.counts.ending > 0
                      ? "/admin/customers?state=ending"
                      : "/admin/customers?state=expired"
                  }
                />
              </>
            )}
            {support && (
              <KpiCard
                label="Open tickets"
                value={support.open.toLocaleString()}
                sublabel={
                  support.unanswered
                    ? `${support.unanswered} new`
                    : "all replied"
                }
                hint={
                  support.unanswered
                    ? `${plural(support.unanswered, "ticket")} waiting first reply`
                    : "Support queue is caught up"
                }
                icon={LifeBuoy}
                tone={support.unanswered > 0 ? "rose" : "emerald"}
                pulse={support.unanswered > 0}
                href="/admin/support"
              />
            )}
          </div>

          {/* Connected CRM Compact Strip */}
          {crm && (
            <a
              href={crmHref}
              className={cn(
                cardClass,
                "group flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 transition-colors hover:border-emerald-500/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600",
              )}
            >
              <div className="flex items-center gap-2.5">
                <span className="flex size-7.5 shrink-0 items-center justify-center rounded-lg border border-blue-500/20 bg-blue-500/10 text-blue-600 dark:text-blue-400">
                  <Target className="size-4" />
                </span>
                <div className="leading-tight">
                  <p className="text-[13px] font-semibold text-foreground">
                    Sales CRM Pipeline
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Internal lead & deal tracker
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[12.5px] tabular-nums">
                <span className="flex items-center gap-1.5 text-muted-foreground">
                  <UserPlus className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                  <strong className="font-semibold text-foreground">
                    {crm.new_leads}
                  </strong>
                  <span>new this month</span>
                </span>
                <span className="hidden h-3.5 w-px bg-border sm:block" />
                <span className="text-muted-foreground">
                  <strong className="font-semibold text-foreground">
                    {crm.leads}
                  </strong>{" "}
                  total leads
                </span>
                <span className="hidden h-3.5 w-px bg-border sm:block" />
                <span className="text-muted-foreground">
                  <strong className="font-semibold text-foreground">
                    {crm.open_deals}
                  </strong>{" "}
                  open deals
                </span>
              </div>

              <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-emerald-700 transition-transform group-hover:translate-x-0.5 dark:text-emerald-400">
                Open CRM
                <ExternalLink className="size-3.5" />
              </span>
            </a>
          )}

          {c && <PlanRequests />}

          {/* Charts Row */}
          {c && (
            <div className="grid gap-3.5 lg:grid-cols-12">
              <AcquisitionPanel months={c.signups} />
              <FleetBreakdownPanel counts={c.counts} plans={c.plans} />
            </div>
          )}

          {/* Operations Row: Renewals + Support Queue */}
          {(c || support) && (
            <div className="grid gap-3.5 lg:grid-cols-12">
              {c && (
                <Panel
                  title="Ending in 7 days"
                  note="Call before subscription lapses"
                  icon={CalendarClock}
                  href="/admin/customers?state=ending"
                  className={support ? "lg:col-span-5" : "lg:col-span-12"}
                  bodyClassName="p-0"
                >
                  {c.ending.length ? (
                    <ul className="divide-y divide-border/60">
                      {c.ending.map((o) => (
                        <li key={o.id}>
                          <Link
                            href={`/admin/customers?open=${o.id}`}
                            className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-muted/40"
                          >
                            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border/80 bg-muted/60 text-[11px] font-bold text-foreground">
                              {initials(o.name)}
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-[13px] font-semibold text-foreground">
                                {o.name}
                              </p>
                              <p className="truncate text-[11.5px] text-muted-foreground">
                                {o.phone || o.email || "No contact saved"}
                                {" · "}
                                {o.state === "trial"
                                  ? "Trial"
                                  : o.plan_name || "Plan"}
                              </p>
                            </div>
                            <span
                              className={cn(
                                "shrink-0 rounded-md border px-2 py-0.5 text-[11px] font-semibold tabular-nums",
                                urgencyTone(o.days_left ?? 7),
                              )}
                            >
                              {daysText(o.days_left)}
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <EmptyState
                      icon={CheckCircle2}
                      title="No renewals due this week"
                      description="Every active and trial plan runs past the next 7 days."
                    />
                  )}
                </Panel>
              )}

              {support && (
                <Panel
                  title="Latest open tickets"
                  note={
                    support.unanswered
                      ? `${plural(support.unanswered, "ticket")} awaiting first reply`
                      : "All open tickets have been answered"
                  }
                  icon={LifeBuoy}
                  href="/admin/support"
                  linkText="Open inbox"
                  className={c ? "lg:col-span-7" : "lg:col-span-12"}
                  bodyClassName="p-0"
                >
                  {support.latest.length ? (
                    <ul className="divide-y divide-border/60">
                      {support.latest.map((t) => {
                        const st =
                          TICKET_STATUS[t.status] || TICKET_STATUS.open;
                        const prKey = String(
                          t.priority || "medium",
                        ).toLowerCase();
                        return (
                          <li key={t.id}>
                            <Link
                              href="/admin/support"
                              className="flex items-center justify-between gap-3 px-4 py-2.5 transition-colors hover:bg-muted/40"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5">
                                  {t.ticket_no && (
                                    <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] font-semibold text-muted-foreground">
                                      {t.ticket_no}
                                    </span>
                                  )}
                                  <span className="truncate text-[13px] font-semibold text-foreground">
                                    {t.title}
                                  </span>
                                </div>
                                <p className="mt-0.5 truncate text-[11.5px] text-muted-foreground">
                                  {t.organization?.name || "Unknown customer"}
                                  {t.updated_at &&
                                    ` · ${formatDay(t.updated_at)}`}
                                </p>
                              </div>
                              <div className="flex shrink-0 items-center gap-1.5">
                                {t.priority && (
                                  <span
                                    className={cn(
                                      "hidden rounded-md border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide sm:inline-flex",
                                      PRIORITY_STYLE[prKey] ||
                                        PRIORITY_STYLE.medium,
                                    )}
                                  >
                                    {prKey}
                                  </span>
                                )}
                                <span
                                  className={cn(
                                    "rounded-md border px-1.5 py-0.5 text-[10.5px] font-semibold whitespace-nowrap",
                                    st.cls,
                                  )}
                                >
                                  {st.label}
                                </span>
                              </div>
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <EmptyState
                      icon={CheckCircle2}
                      title="Inbox zero"
                      description="No open support tickets right now."
                    />
                  )}
                </Panel>
              )}
            </div>
          )}

          {/* Newest Customers Compact Table */}
          {c && (
            <Panel
              title="Newest customers"
              note="Most recently onboarded businesses"
              icon={Building2}
              href="/admin/customers"
              bodyClassName="p-0"
            >
              {c.recent.length ? (
                <div className="overflow-x-auto scrollbar-thin">
                  <table className="w-full min-w-[640px] text-left text-[12.5px]">
                    <thead>
                      <tr className="border-b border-border/60 bg-muted/20 text-[10.5px] font-bold uppercase tracking-wider text-muted-foreground">
                        <th className="px-4 py-2">Customer</th>
                        <th className="px-3 py-2">Contact</th>
                        <th className="px-3 py-2">Plan</th>
                        <th className="px-3 py-2">Joined</th>
                        <th className="px-3 py-2">Status</th>
                        <th className="px-4 py-2 text-right">Renewal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/50">
                      {c.recent.map((o) => (
                        <tr
                          key={o.id}
                          className="group transition-colors hover:bg-muted/35"
                        >
                          <td className="px-4 py-2.5">
                            <Link
                              href={`/admin/customers?open=${o.id}`}
                              className="flex items-center gap-2.5"
                            >
                              <span className="flex size-7 shrink-0 items-center justify-center rounded-md border border-emerald-500/20 bg-emerald-500/10 text-[10.5px] font-bold text-emerald-700 dark:text-emerald-400">
                                {initials(o.name)}
                              </span>
                              <span className="truncate font-semibold text-foreground group-hover:text-emerald-700 group-hover:underline dark:group-hover:text-emerald-400">
                                {o.name}
                              </span>
                            </Link>
                          </td>
                          <td className="px-3 py-2.5 text-muted-foreground">
                            <span className="block max-w-[200px] truncate">
                              {o.phone || o.email || "—"}
                            </span>
                          </td>
                          <td className="px-3 py-2.5">
                            <span className="font-medium text-foreground">
                              {o.plan_name || "No plan"}
                            </span>
                            {o.billing_cycle && (
                              <span className="ml-1.5 rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
                                {o.billing_cycle}
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-muted-foreground tabular-nums">
                            {formatDay(o.created_at)}
                          </td>
                          <td className="px-3 py-2.5">
                            <StateBadge state={o.state} />
                          </td>
                          <td className="px-4 py-2.5 text-right text-muted-foreground tabular-nums">
                            <Link
                              href={`/admin/customers?open=${o.id}`}
                              className="inline-flex items-center gap-1 hover:text-foreground"
                            >
                              {daysText(o.days_left)}
                              <ArrowRight className="size-3 opacity-0 transition-opacity group-hover:opacity-100" />
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyState
                  icon={Building2}
                  title="No customers yet"
                  description="Add your first customer to start tracking subscriptions."
                />
              )}
            </Panel>
          )}
        </div>
      )}
    </AdminPage>
  );
}
