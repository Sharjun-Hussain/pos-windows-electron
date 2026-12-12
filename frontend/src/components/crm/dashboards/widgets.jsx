"use client";

import { CheckSquare, ChevronDown, LayoutDashboard, Loader2, RefreshCw, Target } from "lucide-react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const API = process.env.NEXT_PUBLIC_API_BASE_URL;

export const PALETTE = [
  "#10b981",
  "#6366f1",
  "#0ea5e9",
  "#f59e0b",
  "#8b5cf6",
  "#ef4444",
  "#14b8a6",
  "#f97316",
];

export const fmtMoney = (v) => {
  const n = Number(v) || 0;
  return `LKR ${n.toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
};

export const fmtNum = (v) => (Number(v) || 0).toLocaleString();

export const fmtDate = (iso) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

export const relTime = (iso) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const mins = Math.floor((Date.now() - d.getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const h = Math.floor(mins / 60);
  if (h < 24) return `${h}h ago`;
  const days = Math.floor(h / 24);
  if (days < 7) return `${days}d ago`;
  return fmtDate(iso);
};

export const tooltipStyle = {
  backgroundColor: "#1a1b1e",
  border: "1px solid #1e293b",
  borderRadius: 10,
  fontSize: 12,
  color: "#e2e8f0",
};

export function useDashboard(endpoint) {
  const { data: session, status } = useSession();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    if (status !== "authenticated" || !session?.accessToken) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API}/crm/dashboard/${endpoint}`, {
        headers: { Authorization: `Bearer ${session.accessToken}` },
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json.status !== "success")
        throw new Error(json.message || "Failed to load dashboard");
      setData(json.data);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [endpoint, status, session?.accessToken]);

  useEffect(() => {
    load();
  }, [load]);

  return { data, loading, error, reload: load };
}

const tints = {
  emerald:
    "bg-emerald-100 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  blue: "bg-blue-100 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400",
  violet:
    "bg-violet-100 dark:bg-violet-500/10 text-violet-600 dark:text-violet-400",
  amber:
    "bg-amber-100 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400",
  rose: "bg-rose-100 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400",
  slate: "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400",
};

export function KpiCard({ icon: Icon, label, value, sub, tint = "emerald", href, momPct }) {
  const isPos = typeof momPct === "number" && momPct >= 0;
  const hasMom = typeof momPct === "number" && !Number.isNaN(momPct);

  const body = (
    <>
      <span className={cn("p-2 rounded-lg shrink-0", tints[tint])}>
        <Icon className="w-4 h-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center justify-between gap-1">
          <span className="block text-[18px] leading-6 font-bold text-slate-900 dark:text-white tabular-nums truncate">
            {value}
          </span>
          {hasMom && (
            <span
              className={cn(
                "inline-flex items-center gap-0.5 text-[10px] font-extrabold px-1.5 py-0.5 rounded-md shrink-0",
                isPos
                  ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-400"
                  : "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-400"
              )}
              title={`${isPos ? "Up" : "Down"} ${Math.abs(momPct)}% compared to last month`}
            >
              {isPos ? "▲" : "▼"}{Math.abs(momPct)}%
            </span>
          )}
        </span>
        <span className="block text-[10.5px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 truncate">
          {label}
        </span>
        {!!sub && (
          <span className="block text-[11px] text-slate-400 dark:text-slate-500 truncate mt-0.5">
            {sub}
          </span>
        )}
      </span>
    </>
  );
  const cls =
    "rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1a1b1e] px-3.5 py-3 flex items-center gap-2.5 min-w-0 transition-shadow";
  return href ? (
    <Link href={href} className={cn(cls, "hover:shadow-md")}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

export function DashCard({ title, sub, action, children, className }) {
  return (
    <section
      className={cn(
        "rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1a1b1e] overflow-hidden flex flex-col min-w-0",
        className,
      )}
    >
      <div className="px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3 shrink-0">
        <div className="min-w-0">
          <h3 className="text-[13.5px] font-bold text-slate-900 dark:text-white tracking-tight">
            {title}
          </h3>
          {!!sub && (
            <p className="text-[11.5px] text-slate-400 dark:text-slate-500 mt-0.5 truncate">
              {sub}
            </p>
          )}
        </div>
        {action}
      </div>
      <div className="flex-1 min-h-0">{children}</div>
    </section>
  );
}

export function EmptyBlock({ text }) {
  return (
    <div className="m-4 px-4 py-8 text-center border border-dashed border-slate-200 dark:border-slate-700 rounded-xl">
      <p className="text-[12px] text-slate-400 dark:text-slate-500 font-medium">
        {text}
      </p>
    </div>
  );
}

export function DashSkeleton() {
  return (
    <div className="flex flex-col gap-4 animate-pulse" aria-hidden="true">
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3">
        {[0, 1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1a1b1e] p-4 flex items-center gap-3"
          >
            <div className="w-9 h-9 rounded-lg bg-slate-200/70 dark:bg-slate-800 shrink-0" />
            <div className="flex-1 space-y-1.5">
              <div className="h-4 w-14 rounded bg-slate-200/70 dark:bg-slate-800" />
              <div className="h-3 w-20 rounded bg-slate-200/70 dark:bg-slate-800" />
            </div>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1a1b1e] p-4 space-y-3">
          <div className="h-4 w-40 rounded bg-slate-200/70 dark:bg-slate-800" />
          <div className="h-24 rounded-lg bg-slate-200/70 dark:bg-slate-800" />
          <div className="space-y-2">
            {[0, 1, 2].map((r) => (
              <div
                key={r}
                className="h-9 rounded-lg bg-slate-200/50 dark:bg-slate-800/60"
              />
            ))}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1a1b1e] p-4 space-y-3">
          <div className="h-4 w-32 rounded bg-slate-200/70 dark:bg-slate-800" />
          <div className="h-40 rounded-full bg-slate-200/50 dark:bg-slate-800/60 w-40 mx-auto" />
        </div>
      </div>
    </div>
  );
}

export function DashError({ message, onRetry }) {
  return (
    <div className="rounded-xl border border-rose-200 dark:border-rose-500/20 bg-rose-50 dark:bg-rose-500/5 p-6 text-center">
      <p className="text-[13px] font-bold text-rose-600 dark:text-rose-400">
        Couldn&apos;t load this dashboard
      </p>
      <p className="text-[12px] text-slate-500 dark:text-slate-400 mt-1">
        {message || "Something went wrong."}
      </p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-3 inline-flex items-center gap-1.5 text-[12px] font-bold text-white bg-[#248259] hover:bg-[#1e6f4a] px-3.5 py-1.5 rounded-lg transition-colors"
        >
          <Loader2 className="w-3.5 h-3.5" /> Retry
        </button>
      )}
    </div>
  );
}

export function DashboardHeaderSwitcher({ current = "overview", loading, reload }) {
  const DASHBOARDS = [
    {
      id: "overview",
      label: "Overview Dashboard",
      sub: "Pipeline, revenue, deals & activity at a glance",
      href: "/crm/dashboards/overview",
      icon: LayoutDashboard,
      tint: "text-emerald-500 bg-emerald-50 dark:bg-emerald-500/10",
    },
    {
      id: "leads",
      label: "Leads Dashboard",
      sub: "Lead acquisition, source performance & conversion",
      href: "/crm/dashboards/leads",
      icon: Target,
      tint: "text-amber-500 bg-amber-50 dark:bg-amber-500/10",
    },
    {
      id: "tasks",
      label: "Tasks & Activities",
      sub: "Task completion, call logs & agent productivity",
      href: "/crm/dashboards/tasks",
      icon: CheckSquare,
      tint: "text-blue-500 bg-blue-50 dark:bg-blue-500/10",
    },
  ];

  const activeDash = DASHBOARDS.find((d) => d.id === current) || DASHBOARDS[0];

  return (
    <div className="px-6 pt-5 pb-2 flex items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex items-center gap-2.5 px-3 py-1.5 -ml-3 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-all text-left group outline-none"
            >
              <div className={cn("p-2 rounded-lg shrink-0", activeDash.tint)}>
                <activeDash.icon className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <h1 className="text-[19px] font-bold text-slate-900 dark:text-white tracking-tight group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                    {activeDash.label}
                  </h1>
                  <ChevronDown className="w-4 h-4 text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300 transition-transform group-data-[state=open]:rotate-180" />
                </div>
                <p className="text-[12px] text-slate-500 dark:text-slate-400 font-normal">
                  {activeDash.sub}
                </p>
              </div>
            </button>
          </DropdownMenuTrigger>

          <DropdownMenuContent
            align="start"
            className="w-[320px] p-2 bg-white dark:bg-[#1a1b1e] border-slate-200 dark:border-slate-800 shadow-xl rounded-xl z-50"
          >
            <DropdownMenuLabel className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 px-2.5 py-1">
              Switch Dashboard
            </DropdownMenuLabel>

            <div className="space-y-1 mt-1">
              {DASHBOARDS.map((dash) => {
                const Icon = dash.icon;
                const isSelected = dash.id === current;
                return (
                  <DropdownMenuItem
                    key={dash.id}
                    asChild
                    className={cn(
                      "flex items-start gap-3 p-2.5 rounded-lg cursor-pointer transition-colors outline-none",
                      isSelected
                        ? "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-900 dark:text-emerald-300 font-semibold"
                        : "hover:bg-slate-100 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-200"
                    )}
                  >
                    <Link href={dash.href}>
                      <div className={cn("p-1.5 rounded-lg shrink-0 mt-0.5", dash.tint)}>
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <span className="text-[13px] font-bold block truncate">
                            {dash.label}
                          </span>
                          {isSelected && (
                            <span className="text-[10px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-emerald-600 text-white">
                              Active
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-slate-400 dark:text-slate-500 block truncate mt-0.5 font-normal">
                          {dash.sub}
                        </span>
                      </div>
                    </Link>
                  </DropdownMenuItem>
                );
              })}
            </div>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {!!reload && (
        <button
          type="button"
          onClick={reload}
          disabled={loading}
          className="flex items-center gap-1.5 text-[12px] font-bold text-slate-600 dark:text-slate-300 hover:text-emerald-600 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 transition-colors disabled:opacity-50 bg-white dark:bg-[#1a1b1e] shadow-xs"
        >
          <RefreshCw className={cn("w-3.5 h-3.5", loading && "animate-spin")} />
          Refresh
        </button>
      )}
    </div>
  );
}
