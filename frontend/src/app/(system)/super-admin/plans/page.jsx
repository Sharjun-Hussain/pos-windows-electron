"use client";

import {
  Activity,
  BadgeDollarSign,
  CheckCircle2,
  Crown,
  Edit3,
  Layers,
  Network,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";
import { useSession } from "next-auth/react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import PlanForm from "./plan-form";

const TIER_STYLE = {
  Essential: {
    box: "bg-blue-500/10 border-blue-500/20",
    icon: "text-blue-600 dark:text-blue-400",
    dot: "bg-blue-500",
  },
  Professional: {
    box: "bg-emerald-500/10 border-emerald-500/20",
    icon: "text-emerald-600 dark:text-emerald-400",
    dot: "bg-emerald-500",
  },
  Enterprise: {
    box: "bg-violet-500/10 border-violet-500/20",
    icon: "text-violet-600 dark:text-violet-400",
    dot: "bg-violet-500",
  },
};

const tierStyleOf = (name) =>
  TIER_STYLE[name] || {
    box: "bg-muted border-border/60",
    icon: "text-muted-foreground",
    dot: "bg-muted-foreground",
  };

const featureCountOf = (p) =>
  Array.isArray(p?.features) ? p.features.length : 0;

const priceOf = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

export default function BusinessPlansPage() {
  const { data: session } = useSession();
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [query, setQuery] = useState("");
  const [statusTab, setStatusTab] = useState("all");

  const fetchPlans = async (silent = false) => {
    try {
      if (silent) setRefreshing(true);
      else setLoading(true);
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/plans?withCounts=1`,
        {
          headers: { Authorization: `Bearer ${session?.accessToken}` },
        },
      );
      const data = await response.json();
      if (data.status === "success") {
        setPlans(data.data?.data || data.data || []);
      } else {
        toast.error(data.message || "Failed to fetch plans");
      }
    } catch {
      toast.error("Failed to fetch plans");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (session?.accessToken) fetchPlans();
  }, [session]);

  const stats = useMemo(() => {
    const total = plans.length;
    const active = plans.filter((p) => p.is_active).length;
    const priced = plans.filter(
      (p) => priceOf(p.price_monthly) > 0 || priceOf(p.price_yearly) > 0,
    ).length;
    const features = plans.reduce((a, p) => a + featureCountOf(p), 0);
    const orgs = plans.reduce(
      (a, p) => a + (Number(p.organization_count) || 0),
      0,
    );
    return { total, active, priced, features, orgs };
  }, [plans]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return plans.filter((p) => {
      if (statusTab === "active" && !p.is_active) return false;
      if (statusTab === "inactive" && p.is_active) return false;
      if (!q) return true;
      return (
        String(p.name || "").toLowerCase().includes(q) ||
        String(p.description || "").toLowerCase().includes(q)
      );
    });
  }, [plans, query, statusTab]);

  const handleSubmit = async (values) => {
    try {
      setIsSubmitting(true);
      const method = selectedPlan ? "PUT" : "POST";
      const url = selectedPlan
        ? `${process.env.NEXT_PUBLIC_API_BASE_URL}/plans/${selectedPlan.id}`
        : `${process.env.NEXT_PUBLIC_API_BASE_URL}/plans`;

      const response = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session?.accessToken}`,
        },
        body: JSON.stringify(values),
      });

      const data = await response.json();
      if (data.status === "success") {
        toast.success(selectedPlan ? "Plan updated" : "Plan created");
        setIsDialogOpen(false);
        setSelectedPlan(null);
        fetchPlans(true);
      } else {
        toast.error(data.message || "Something went wrong");
      }
    } catch {
      toast.error("Failed to save plan");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (plan) => {
    if (!confirm(`Delete the "${plan.name}" plan? Orgs on it will be left without a plan.`))
      return;
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/plans/${plan.id}`,
        {
          method: "DELETE",
          headers: { Authorization: `Bearer ${session?.accessToken}` },
        },
      );
      const data = await response.json();
      if (data.status === "success") {
        toast.success("Plan deleted successfully");
        fetchPlans(true);
      } else {
        toast.error(data.message || "Failed to delete plan");
      }
    } catch {
      toast.error("Error deleting plan");
    }
  };

  const kpis = [
    {
      label: "Total Tiers",
      value: String(stats.total),
      hint: "Configured plans",
      icon: Layers,
    },
    {
      label: "Active Plans",
      value: String(stats.active),
      hint: `${stats.total - stats.active} inactive`,
      icon: CheckCircle2,
    },
    {
      label: "Priced Tiers",
      value: `${stats.priced}/${stats.total}`,
      hint:
        stats.priced < stats.total
          ? "Some tiers still at 0.00"
          : "All tiers priced",
      icon: BadgeDollarSign,
      alert: stats.priced < stats.total,
    },
    {
      label: "Feature Grants",
      value: String(stats.features),
      hint: "Keys across all tiers",
      icon: Activity,
    },
  ];

  return (
    <div className="flex flex-1 w-full bg-background font-sans relative overflow-hidden">
      <div className="fixed inset-0 -z-10 h-full w-full bg-background" />

      <div className="flex-1 flex flex-col h-full overflow-hidden min-w-0">
        {/* ── Header ── */}
        <header className="px-8 py-6 z-10 shrink-0">
          <div className="flex items-center justify-between gap-6">
            <div className="flex items-center gap-4 min-w-0">
              <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-100 dark:border-emerald-500/20 shadow-sm shrink-0">
                <Layers className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-3 flex-wrap">
                  <h1 className="text-xl font-bold text-foreground tracking-tight">
                    Subscription Plans
                  </h1>
                  <Badge
                    variant="success"
                    className="font-bold px-2.5 py-0.5 rounded-md shadow-none text-[10px] uppercase tracking-wider"
                  >
                    Revenue Architecture
                  </Badge>
                </div>
                <p className="text-[11px] text-muted-foreground font-semibold mt-0.5">
                  Tiers &bull; feature matrices &bull; limits &bull; pricing —
                  ERP register plans
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <Button
                variant="outline"
                size="icon"
                className="h-10 w-10 rounded-md bg-background border-border/60"
                onClick={() => fetchPlans(true)}
                disabled={refreshing || loading}
                title="Refresh plans"
              >
                <RefreshCw
                  className={cn("h-4 w-4", refreshing && "animate-spin")}
                />
              </Button>
              <Button
                onClick={() => {
                  setSelectedPlan(null);
                  setIsDialogOpen(true);
                }}
                className="h-10 px-5 gap-2 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm shadow-sm transition-all active:scale-95"
              >
                <Plus className="h-4 w-4" /> Create Plan
              </Button>
            </div>
          </div>
        </header>

        {/* ── Body ── */}
        <div className="flex-1 overflow-y-auto scrollbar-thin">
          <div className="w-full max-w-[1440px] mx-auto px-8 pb-16 flex flex-col gap-6">
            {/* KPI strip */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              {kpis.map((k) => (
                <Card
                  key={k.label}
                  className={cn(
                    "border shadow-sm rounded-xl bg-card gap-0 py-0 overflow-hidden",
                    k.alert
                      ? "border-amber-500/30"
                      : "border-border/60",
                  )}
                >
                  <div className="p-5 flex flex-row items-center justify-start gap-4 text-left w-full">
                    <span
                      className={cn(
                        "p-2.5 rounded-lg border shrink-0 flex items-center justify-center",
                        k.alert
                          ? "bg-amber-500/10 border-amber-500/20"
                          : "bg-muted border-border/60",
                      )}
                    >
                      <k.icon
                        className={cn(
                          "h-4 w-4",
                          k.alert
                            ? "text-amber-600 dark:text-amber-400"
                            : "text-foreground",
                        )}
                      />
                    </span>
                    <span className="min-w-0 flex-1 text-left">
                      <span className="block text-[10px] font-bold text-muted-foreground uppercase tracking-wider truncate">
                        {k.label}
                      </span>
                      <span className="block text-xl font-bold text-foreground tabular-nums leading-tight mt-0.5">
                        {k.value}
                      </span>
                      <span className="block text-[11px] text-muted-foreground font-medium truncate mt-0.5">
                        {k.hint}
                      </span>
                    </span>
                  </div>
                </Card>
              ))}
            </div>

            {/* Table card */}
            <Card className="border border-border/60 shadow-sm rounded-xl overflow-hidden bg-card">
              {/* Toolbar */}
              <div className="px-6 py-4 border-b border-border/40 bg-muted/30 flex flex-col lg:flex-row lg:items-center gap-3 justify-between">
                <div className="flex items-center gap-3">
                  <span className="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-100 dark:border-emerald-500/20">
                    <Crown className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-foreground">
                      Plan tiers
                    </h3>
                    <p className="text-[11px] text-muted-foreground font-medium">
                      {filtered.length} of {plans.length} tiers shown
                    </p>
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                  <div className="flex bg-muted p-1 rounded-lg border border-border/40">
                    {[
                      { id: "all", label: "All" },
                      { id: "active", label: "Active" },
                      { id: "inactive", label: "Inactive" },
                    ].map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setStatusTab(t.id)}
                        className={cn(
                          "px-3 py-1.5 text-[11px] font-bold rounded-md transition-all",
                          statusTab === t.id
                            ? "bg-background shadow-sm text-emerald-600 ring-1 ring-border/20"
                            : "text-muted-foreground hover:text-foreground",
                        )}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/40" />
                    <Input
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Search plans..."
                      className="pl-9 h-9 w-full sm:w-56 bg-background border-border/60 rounded-lg text-sm"
                    />
                  </div>
                </div>
              </div>

              {/* Table */}
              <div className="overflow-x-auto scrollbar-thin">
                <table className="w-full text-sm min-w-[860px]">
                  <thead>
                    <tr className="text-[10px] uppercase tracking-wider text-muted-foreground border-b border-border/40 bg-muted/20">
                      <th className="text-left font-bold px-6 py-3">Plan</th>
                      <th className="text-left font-bold px-6 py-3">Features</th>
                      <th className="text-right font-bold px-6 py-3">Limits</th>
                      <th className="text-right font-bold px-6 py-3">
                        Price M / Y
                      </th>
                      <th className="text-right font-bold px-6 py-3">Trial</th>
                      <th className="text-right font-bold px-6 py-3">Status</th>
                      <th className="text-right font-bold px-6 py-3">
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/20">
                    {loading ? (
                      Array.from({ length: 3 }).map((_, i) => (
                        <tr key={`skel-${i}`} className="animate-pulse">
                          <td colSpan={7} className="px-6 py-5">
                            <div className="h-4 rounded bg-muted w-2/3" />
                          </td>
                        </tr>
                      ))
                    ) : filtered.length === 0 ? (
                      <tr>
                        <td
                          colSpan={7}
                          className="px-6 py-14 text-center"
                        >
                          <Sparkles className="h-8 w-8 text-muted-foreground/30 mx-auto mb-3" />
                          <p className="text-sm font-bold text-foreground">
                            {plans.length === 0
                              ? "No plans yet"
                              : "No plans match your filter"}
                          </p>
                          <p className="text-xs text-muted-foreground font-medium mt-1">
                            {plans.length === 0
                              ? "Create your first tier to start selling."
                              : "Try another keyword or status tab."}
                          </p>
                        </td>
                      </tr>
                    ) : (
                      filtered.map((p) => {
                        const ts = tierStyleOf(p.name);
                        const fc = featureCountOf(p);
                        const unpriced =
                          priceOf(p.price_monthly) <= 0 &&
                          priceOf(p.price_yearly) <= 0;
                        return (
                          <tr
                            key={p.id}
                            className="hover:bg-muted/40 transition-colors group"
                          >
                            <td className="px-6 py-4">
                              <div className="flex items-center gap-3 min-w-0">
                                <span
                                  className={cn(
                                    "p-2 rounded-lg border shrink-0 flex items-center justify-center",
                                    ts.box,
                                  )}
                                >
                                  <Layers
                                    className={cn("h-4 w-4", ts.icon)}
                                  />
                                </span>
                                <span className="min-w-0">
                                  <span className="flex items-center gap-2">
                                    <span className="font-bold text-foreground text-[14px] truncate">
                                      {p.name}
                                    </span>
                                    <span
                                      className={cn(
                                        "size-1.5 rounded-full shrink-0",
                                        ts.dot,
                                      )}
                                    />
                                  </span>
                                  <span className="block text-[11px] text-muted-foreground font-medium truncate max-w-[240px]">
                                    {p.description || "No description"}
                                  </span>
                                  <span className="flex items-center gap-1 mt-0.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                                    <Users className="h-3 w-3" />
                                    {p.organization_count ?? "—"}{" "}
                                    {(p.organization_count ?? 0) === 1
                                      ? "org"
                                      : "orgs"}{" "}
                                    on this tier
                                  </span>
                                </span>
                              </div>
                            </td>
                            <td className="px-6 py-4">
                              <Badge
                                variant="secondary"
                                className="bg-muted border border-border/60 font-bold text-[11px] rounded-md tabular-nums"
                                title={
                                  Array.isArray(p.features)
                                    ? p.features.join(", ")
                                    : ""
                                }
                              >
                                {p.features?.includes("all_features")
                                  ? "All features"
                                  : `${fc} keys`}
                              </Badge>
                            </td>
                            <td className="px-6 py-4 text-right font-sans">
                              <div className="flex items-center justify-end gap-1.5 flex-wrap">
                                <Badge
                                  variant="secondary"
                                  className="bg-muted border border-border/60 font-semibold text-[11px] rounded-md gap-1 tabular-nums"
                                  title="Branch limit"
                                >
                                  <Network className="h-3 w-3 text-muted-foreground" />
                                  {p.max_branches === -1
                                    ? "Unlimited"
                                    : `${p.max_branches} br`}
                                </Badge>
                                <Badge
                                  variant="secondary"
                                  className="bg-muted border border-border/60 font-semibold text-[11px] rounded-md gap-1 tabular-nums"
                                  title="User seats included"
                                >
                                  <Users className="h-3 w-3 text-muted-foreground" />
                                  {p.max_users === -1
                                    ? "Unlimited"
                                    : `${p.max_users} users`}
                                </Badge>
                              </div>
                              {priceOf(p.price_per_additional_user) > 0 && (
                                <p
                                  className="text-[10px] text-muted-foreground font-semibold tabular-nums mt-1 whitespace-nowrap"
                                  title="Price per extra member beyond included seats"
                                >
                                  +
                                  {priceOf(
                                    p.price_per_additional_user,
                                  ).toLocaleString()}{" "}
                                  / extra member
                                </p>
                              )}
                            </td>
                            <td className="px-6 py-4 text-right">
                              <p
                                className={cn(
                                  "text-[13px] font-semibold font-sans tabular-nums whitespace-nowrap",
                                  unpriced
                                    ? "text-amber-600 dark:text-amber-400"
                                    : "text-foreground",
                                )}
                              >
                                {priceOf(p.price_monthly).toLocaleString()} /
                                {" "}
                                {priceOf(p.price_yearly).toLocaleString()}
                              </p>
                              <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider">
                                {unpriced ? "Not priced" : "per mo / yr"}
                              </p>
                            </td>
                            <td className="px-6 py-4 text-right text-[13px] font-semibold text-foreground tabular-nums whitespace-nowrap font-sans">
                              {p.trial_days || 0}d
                            </td>
                            <td className="px-6 py-4 text-right">
                              <Badge
                                variant={
                                  p.is_active ? "success" : "secondary"
                                }
                                className="rounded-full text-[10px] uppercase font-bold tracking-wider px-3"
                              >
                                {p.is_active ? "Active" : "Inactive"}
                              </Badge>
                            </td>
                            <td className="px-6 py-4">
                              <div className="flex justify-end gap-1">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 rounded-lg text-muted-foreground hover:text-foreground"
                                  title={`Edit ${p.name}`}
                                  onClick={() => {
                                    setSelectedPlan(p);
                                    setIsDialogOpen(true);
                                  }}
                                >
                                  <Edit3 className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 rounded-lg text-muted-foreground hover:text-rose-600 hover:bg-rose-500/10"
                                  title={`Delete ${p.name}`}
                                  onClick={() => handleDelete(p)}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              <div className="px-6 py-3 border-t border-border/40 bg-muted/20 flex items-center justify-between">
                <p className="text-[11px] text-muted-foreground font-semibold">
                  Billing source of truth — edits apply to new signups and
                  live gating instantly
                </p>
                <Separator className="hidden" />
                <p className="text-[11px] font-bold text-foreground tabular-nums">
                  {plans.length} tiers · {stats.orgs} orgs assigned
                </p>
              </div>
            </Card>
          </div>
        </div>
      </div>

      {/* Create / edit sheet (unchanged form) */}
      <Sheet open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <SheetContent className="sm:max-w-2xl p-0 border-l border-border/40 shadow-2xl bg-background overflow-hidden flex flex-col h-full">
          <SheetHeader className="px-8 py-6 border-b border-border bg-background shrink-0">
            <div className="flex items-center gap-3 mb-1">
              <div className="p-2 bg-emerald-100 dark:bg-emerald-500/20 rounded-md">
                <Layers className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
              </div>
              <SheetTitle className="text-xl font-bold text-foreground">
                {selectedPlan
                  ? "Update Subscription Plan"
                  : "Initialize New Tier"}
              </SheetTitle>
            </div>
            <SheetDescription className="text-sm text-muted-foreground">
              {selectedPlan
                ? "Modify service level, limits, pricing and feature matrix."
                : "Define a new service tier and its associated feature set."}
            </SheetDescription>
          </SheetHeader>

          <div className="flex-1 overflow-y-auto px-8 py-8 thin-scrollbar bg-background">
            <PlanForm
              initialData={selectedPlan}
              onSubmit={handleSubmit}
              onCancel={() => {
                setIsDialogOpen(false);
                setSelectedPlan(null);
              }}
              isSubmitting={isSubmitting}
            />
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}


