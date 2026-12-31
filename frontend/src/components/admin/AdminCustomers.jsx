"use client";

import {
  AlertTriangle,
  Building2,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Eye,
  PauseCircle,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import {
  canPlatform,
  daysText,
  formatDay,
  PLATFORM,
  usePlatform,
} from "@/lib/platform";
import { cn } from "@/lib/utils";
import CustomerSheet from "./customers/CustomerSheet";
import {
  AdminPage,
  Blank,
  cardClass,
  EmptyState,
  initials,
  inputClass,
  KpiCard,
  LoadError,
  primaryButton,
  quietButton,
  StateBadge,
} from "./ui";

const TABS = [
  { id: "all", label: "All" },
  { id: "active", label: "Active" },
  { id: "trial", label: "Trial" },
  { id: "ending", label: "Ending soon" },
  { id: "expired", label: "Expired" },
  { id: "suspended", label: "Suspended" },
];
const SIZE = 20;

const daysTone = (state, days) => {
  if (state === "expired" || (days !== null && days < 0))
    return "text-rose-600 dark:text-rose-400 font-semibold";
  if (state === "ending" || (days !== null && days >= 0 && days <= 7))
    return "text-amber-600 dark:text-amber-400 font-semibold";
  return "text-muted-foreground";
};

function exportCsv(rows) {
  const headers = [
    "Name",
    "Email",
    "Phone",
    "City",
    "Business Type",
    "Plan",
    "Billing Cycle",
    "Status",
    "Days Left",
    "Users",
    "Branches",
    "Joined",
  ];
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const lines = [
    headers.map(esc).join(","),
    ...rows.map((o) =>
      [
        o.name,
        o.email,
        o.phone,
        o.city,
        o.business_type,
        o.plan_name,
        o.billing_cycle,
        o.state,
        o.days_left,
        o.users,
        o.branches,
        o.created_at ? new Date(o.created_at).toISOString().slice(0, 10) : "",
      ]
        .map(esc)
        .join(","),
    ),
  ];
  const blob = new Blob([lines.join("\n")], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `customers-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function AdminCustomers() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { data: session } = useSession();
  const asked = params.get("state");
  const state = TABS.some((t) => t.id === asked) ? asked : "all";
  const search = params.get("q") || "";
  const page = Math.max(1, Number.parseInt(params.get("page"), 10) || 1);
  const openId = params.get("open");
  const [text, setText] = useState(search);

  useEffect(() => {
    setText(search);
  }, [search]);

  const go = (changes) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, String(v));
      else next.delete(k);
    }
    router.replace(`${pathname}${next.size ? `?${next}` : ""}`, {
      scroll: false,
    });
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: only typing starts a search
  useEffect(() => {
    if (text.trim() === search) return;
    const timer = setTimeout(() => go({ q: text.trim(), page: "" }), 300);
    return () => clearTimeout(timer);
  }, [text]);

  const query = new URLSearchParams({ state, page, size: SIZE });
  if (search) query.set("search", search);
  const { data, error, loading, refreshing, reload } = usePlatform(
    `/platform/customers?${query}`,
    { keepPreviousData: true },
  );

  const rows = data?.data || [];
  const counts = data?.counts;
  const total = data?.pagination?.total || 0;
  const pages = data?.pagination?.pages || 1;
  const canEdit = canPlatform(session, PLATFORM.CUSTOMERS_EDIT);
  const from = total === 0 ? 0 : (page - 1) * SIZE + 1;
  const to = Math.min(total, page * SIZE);

  return (
    <AdminPage
      title="Customers"
      text="Manage tenant organizations, subscriptions, and renewals."
      icon={Building2}
      badge={
        counts && (
          <span className="rounded-md border border-border bg-muted px-2 py-0.5 text-[11px] font-semibold text-foreground tabular-nums">
            {counts.all} total
          </span>
        )
      }
      action={
        <>
          <button
            type="button"
            onClick={() => exportCsv(rows)}
            disabled={rows.length === 0}
            className={quietButton}
            title="Export current view as CSV"
          >
            <Download className="size-3.5" />
            <span className="hidden sm:inline">Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => reload()}
            disabled={refreshing || loading}
            aria-label="Refresh customers"
            title="Refresh customers"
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
      {/* Clickable Summary KPI Strip */}
      {counts && (
        <div className="mb-3.5 grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-6">
          <KpiCard
            label="All"
            value={counts.all}
            icon={Building2}
            tone="slate"
            active={state === "all"}
            onClick={() => go({ state: "", page: "" })}
            className="p-3"
          />
          <KpiCard
            label="Active"
            value={counts.active}
            icon={CheckCircle2}
            tone="emerald"
            active={state === "active"}
            onClick={() => go({ state: "active", page: "" })}
            className="p-3"
          />
          <KpiCard
            label="Trial"
            value={counts.trial}
            icon={Clock}
            tone="blue"
            active={state === "trial"}
            onClick={() => go({ state: "trial", page: "" })}
            className="p-3"
          />
          <KpiCard
            label="Ending soon"
            value={counts.ending}
            icon={CalendarClock}
            tone={counts.ending > 0 ? "amber" : "slate"}
            active={state === "ending"}
            onClick={() => go({ state: "ending", page: "" })}
            className="p-3"
          />
          <KpiCard
            label="Expired"
            value={counts.expired}
            icon={AlertTriangle}
            tone={counts.expired > 0 ? "rose" : "slate"}
            pulse={counts.expired > 0}
            active={state === "expired"}
            onClick={() => go({ state: "expired", page: "" })}
            className="p-3"
          />
          <KpiCard
            label="Suspended"
            value={counts.suspended}
            icon={PauseCircle}
            tone="slate"
            active={state === "suspended"}
            onClick={() => go({ state: "suspended", page: "" })}
            className="p-3"
          />
        </div>
      )}

      {error ? (
        <LoadError error={error} onRetry={reload} />
      ) : (
        <div className={cn(cardClass, "overflow-hidden")}>
          {/* Toolbar */}
          <div className="flex flex-col gap-2.5 border-b border-border/60 bg-muted/20 px-4 py-2.5 lg:flex-row lg:items-center lg:justify-between">
            <div className="-mx-1 flex gap-1 overflow-x-auto px-1 no-scrollbar">
              {TABS.map((t) => {
                const active = state === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      go({ state: t.id === "all" ? "" : t.id, page: "" })
                    }
                    className={cn(
                      "inline-flex h-7.5 shrink-0 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-[12px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600",
                      active
                        ? "bg-background font-semibold text-emerald-700 shadow-xs ring-1 ring-border/80 dark:text-emerald-400"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground",
                    )}
                  >
                    {t.label}
                    {counts && (
                      <span
                        className={cn(
                          "rounded px-1 py-0 text-[10.5px] tabular-nums",
                          active
                            ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                            : "bg-muted text-muted-foreground",
                        )}
                      >
                        {counts[t.id]}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="relative lg:w-72">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                type="search"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Search name, email, phone or city…"
                aria-label="Search customers"
                className={cn(inputClass, "h-8 pl-8 pr-8 text-[12.5px]")}
              />
              {text && (
                <button
                  type="button"
                  onClick={() => {
                    setText("");
                    go({ q: "", page: "" });
                  }}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 flex size-5 -translate-y-1/2 cursor-pointer items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <X className="size-3" />
                </button>
              )}
            </div>
          </div>

          {/* Table */}
          {loading && !data ? (
            <div className="space-y-2 p-4">
              {["a", "b", "c", "d", "e", "f"].map((k) => (
                <Blank key={k} className="h-11" />
              ))}
            </div>
          ) : rows.length === 0 ? (
            <EmptyState
              icon={Building2}
              title="No customers match this view"
              description={
                search
                  ? `No organizations matched "${search}". Try a different keyword or clear your filter.`
                  : "Switch to another tab or onboard your first customer."
              }
              action={
                (search || state !== "all") && (
                  <button
                    type="button"
                    onClick={() => {
                      setText("");
                      go({ q: "", state: "", page: "" });
                    }}
                    className={quietButton}
                  >
                    Reset filters
                  </button>
                )
              }
              className="py-12"
            />
          ) : (
            <div className="overflow-x-auto scrollbar-thin">
              <table className="w-full min-w-[680px] text-left text-[12.5px]">
                <thead>
                  <tr className="border-b border-border/60 bg-muted/15 text-[10.5px] font-bold uppercase tracking-wider text-muted-foreground">
                    <th className="px-4 py-2.5">Customer</th>
                    <th className="px-3 py-2.5">Plan</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="hidden px-3 py-2.5 text-right lg:table-cell">
                      Users
                    </th>
                    <th className="hidden px-3 py-2.5 text-right lg:table-cell">
                      Branches
                    </th>
                    <th className="hidden px-3 py-2.5 xl:table-cell">Joined</th>
                    <th className="w-20 px-4 py-2.5 text-right">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/50">
                  {rows.map((o) => (
                    <tr
                      key={o.id}
                      onClick={() => go({ open: o.id })}
                      className="group cursor-pointer transition-colors hover:bg-muted/40"
                    >
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2.5">
                          <span
                            aria-hidden="true"
                            className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-emerald-500/20 bg-emerald-500/10 text-[11px] font-bold text-emerald-700 dark:text-emerald-400"
                          >
                            {initials(o.name)}
                          </span>
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                go({ open: o.id });
                              }}
                              className="block max-w-[260px] truncate text-left font-semibold text-foreground group-hover:text-emerald-700 group-hover:underline dark:group-hover:text-emerald-400"
                            >
                              {o.name}
                            </button>
                            <p className="max-w-[280px] truncate text-[11.5px] text-muted-foreground">
                              {[o.phone || o.email, o.city]
                                .filter(Boolean)
                                .join(" · ") || "No contact saved"}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <span className="font-medium text-foreground">
                          {o.plan_name || "No plan"}
                        </span>
                        <div className="mt-0.5 flex items-center gap-1.5">
                          {o.billing_cycle && (
                            <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
                              {o.billing_cycle}
                            </span>
                          )}
                          {o.business_type && (
                            <span className="truncate text-[10.5px] text-muted-foreground">
                              {o.business_type}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <StateBadge state={o.state} />
                        <span
                          className={cn(
                            "mt-0.5 block text-[11px] tabular-nums",
                            daysTone(o.state, o.days_left),
                          )}
                        >
                          {daysText(o.days_left)}
                        </span>
                      </td>
                      <td className="hidden px-3 py-2.5 text-right tabular-nums lg:table-cell">
                        <span className="inline-flex items-center gap-1 font-medium text-foreground">
                          <Users className="size-3 text-muted-foreground" />
                          {o.users}
                        </span>
                      </td>
                      <td className="hidden px-3 py-2.5 text-right font-medium text-foreground tabular-nums lg:table-cell">
                        {o.branches}
                      </td>
                      <td className="hidden px-3 py-2.5 text-muted-foreground tabular-nums xl:table-cell">
                        {formatDay(o.created_at)}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              go({ open: o.id });
                            }}
                            aria-label={`View ${o.name}`}
                            title="View details"
                            className="flex size-7.5 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                          >
                            <Eye className="size-3.5" />
                          </button>
                          {canEdit && (
                            <Link
                              href={`/admin/customers/${o.id}/edit`}
                              onClick={(e) => e.stopPropagation()}
                              aria-label={`Edit ${o.name}`}
                              title="Edit customer"
                              className="flex size-7.5 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                            >
                              <Pencil className="size-3.5" />
                            </Link>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Compact Footer / Pagination */}
          {total > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 bg-muted/15 px-4 py-2.5 text-[12px]">
              <span className="text-muted-foreground tabular-nums">
                Showing <strong className="text-foreground">{from}</strong>–
                <strong className="text-foreground">{to}</strong> of{" "}
                <strong className="text-foreground">{total}</strong> customers
                {refreshing && (
                  <span className="ml-2 text-emerald-600 dark:text-emerald-400">
                    Updating…
                  </span>
                )}
              </span>
              {pages > 1 && (
                <div className="flex items-center gap-1.5">
                  <span className="mr-1 text-muted-foreground tabular-nums">
                    Page {page} / {pages}
                  </span>
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => go({ page: page > 2 ? page - 1 : "" })}
                    className={cn(quietButton, "h-7.5 px-2.5 text-[12px]")}
                  >
                    <ChevronLeft className="size-3.5" /> Prev
                  </button>
                  <button
                    type="button"
                    disabled={page >= pages}
                    onClick={() => go({ page: page + 1 })}
                    className={cn(quietButton, "h-7.5 px-2.5 text-[12px]")}
                  >
                    Next <ChevronRight className="size-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <CustomerSheet
        id={openId}
        tab={params.get("tab")}
        onClose={() => go({ open: "", tab: "" })}
        onChanged={reload}
      />
    </AdminPage>
  );
}
