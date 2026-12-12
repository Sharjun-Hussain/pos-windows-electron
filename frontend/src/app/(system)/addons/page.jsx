"use client";
import { pageTitle } from "@/config/brand";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import {
  Puzzle,
  Search,
  Check,
  ShoppingBag,
  Store,
  Banknote,
  ArrowRight,
  Zap,
  Loader2,
  CheckCircle2,
  CalendarClock,
  ExternalLink,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";

const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:5000/api/v1";

const ICONS = { ShoppingBag, Store, Banknote };
const ACCENTS = {
  orange: "text-orange-500 dark:text-orange-400",
  green: "text-emerald-500 dark:text-emerald-400",
  blue: "text-blue-500 dark:text-blue-400",
};
// Deep-link into the matching integration screen once subscribed
const MANAGE_URLS = {
  "daraz-integration": "/integrations/daraz",
  "shopify-integration": "/integrations/shopify",
};

const priceOf = (addon, cycle) =>
  Number(cycle === "Yearly" ? addon.price_yearly : addon.price_monthly) || 0;

export default function AddonsStorePage() {
  // HIDDEN UNTIL LAUNCH — page renders nothing; delete this early return to show the store.
  return null;

  // eslint-disable-next-line no-unreachable
  const { data: session } = useSession();
  const token =
    session?.accessToken || session?.user?.accessToken || "";

  const [addons, setAddons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [cycle, setCycle] = useState("Monthly");
  const [confirm, setConfirm] = useState(null); // { addon, action: "subscribe" | "cancel" }
  const [acting, setActing] = useState(false);

  const authHeaders = { Authorization: `Bearer ${token}` };

  const fetchAddons = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/addons/mine`, {
        headers: authHeaders,
      });
      const data = await res.json();
      if (data.status === "success") {
        setAddons(Array.isArray(data.data) ? data.data : []);
      } else {
        toast.error(data.message || "Failed to load add-ons");
      }
    } catch {
      toast.error("Network error while loading add-ons");
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  useEffect(() => {
    document.title = pageTitle("Add-ons Store");
  }, []);

  useEffect(() => {
    fetchAddons();
  }, [fetchAddons]);

  const handleConfirm = async () => {
    if (!confirm) return;
    setActing(true);
    try {
      const url =
        confirm.action === "subscribe"
          ? `${API_BASE}/addons/${confirm.addon.slug}/subscribe`
          : `${API_BASE}/addons/${confirm.addon.slug}/cancel`;
      const res = await fetch(url, {
        method: "POST",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body:
          confirm.action === "subscribe"
            ? JSON.stringify({ billing_cycle: cycle })
            : undefined,
      });
      const data = await res.json();
      if (data.status === "success") {
        toast.success(data.message);
        setConfirm(null);
        fetchAddons();
      } else {
        toast.error(data.message || "Action failed");
      }
    } catch {
      toast.error("Network error, please try again");
    } finally {
      setActing(false);
    }
  };

  const filtered = addons.filter(
    (a) =>
      a.name.toLowerCase().includes(search.toLowerCase()) ||
      (a.description || "").toLowerCase().includes(search.toLowerCase())
  );
  const activeSubs = addons.filter((a) => a.subscription?.status === "Active");
  const monthlySpend = activeSubs.reduce(
    (sum, a) =>
      sum +
      (a.subscription?.billing_cycle === "Yearly"
        ? Number(a.subscription?.amount || 0) / 12
        : Number(a.subscription?.amount || 0)),
    0
  );

  return (
    <div className="p-6 md:p-10 max-w-7xl mx-auto space-y-8 min-h-screen">
      {/* ─── HERO HEADER ─── */}
      <div className="relative overflow-hidden bg-slate-900 border border-slate-800 rounded-2xl p-8 shadow-xl text-white">
        <div className="absolute top-0 right-0 -mt-8 -mr-8 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <Puzzle className="w-3.5 h-3.5" />
              Extend your plan
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">
              Add-ons Store
            </h1>
            <p className="text-slate-400 text-sm max-w-2xl font-medium">
              Supercharge your ERP with Daraz & Shopify integrations and COD
              tracking — billed on top of your plan, cancel anytime.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="p-4 bg-slate-800/80 rounded-xl border border-slate-700/60 text-center min-w-28">
              <p className="text-xl font-bold text-emerald-400">
                {activeSubs.length}
              </p>
              <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                Subscribed
              </p>
            </div>
            <div className="p-4 bg-slate-800/80 rounded-xl border border-slate-700/60 text-center min-w-28">
              <p className="text-xl font-bold text-slate-200">
                LKR {Math.round(monthlySpend).toLocaleString()}
              </p>
              <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                /month active
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* ─── SEARCH + BILLING CYCLE ─── */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search add-ons..."
            className="pl-9 h-10 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-xs rounded-xl"
          />
        </div>

        <div className="flex items-center bg-slate-100 dark:bg-slate-900 p-1 rounded-xl border border-slate-200 dark:border-slate-800 shadow-inner shrink-0">
          {["Monthly", "Yearly"].map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCycle(c)}
              className={cn(
                "px-4 py-1.5 rounded-lg text-xs font-bold transition-all duration-200",
                cycle === c
                  ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm"
                  : "text-slate-500 dark:text-slate-400"
              )}
            >
              {c}
              {c === "Yearly" && (
                <span className="ml-1.5 text-[9px] px-1.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 font-black">
                  -17%
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* ─── ADD-ON GRID ─── */}
      {loading ? (
        <div className="flex items-center justify-center py-20 text-slate-500 text-sm gap-2">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading add-ons...
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-20 text-slate-500 text-sm">
          No add-ons found.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((addon) => {
            const Icon = ICONS[addon.icon] || Puzzle;
            const accent = ACCENTS[addon.accent] || ACCENTS.green;
            const sub = addon.subscription;
            const isActive = sub?.status === "Active";
            const manageUrl = MANAGE_URLS[addon.slug];

            return (
              <Card
                key={addon.id}
                className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md transition-all rounded-xl overflow-hidden flex flex-col group"
              >
                <CardContent className="p-6 flex flex-col flex-1 justify-between space-y-5">
                  <div className="space-y-4">
                    <div className="flex items-start justify-between">
                      <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700/60 group-hover:scale-105 transition-transform">
                        <Icon className={cn("w-6 h-6", accent)} />
                      </div>
                      <div className="flex items-center gap-2">
                        {addon.badge && (
                          <Badge className="bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20 text-[10px] font-bold">
                            {addon.badge}
                          </Badge>
                        )}
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border",
                            isActive
                              ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
                              : "bg-slate-100 dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-700"
                          )}
                        >
                          {isActive && <CheckCircle2 className="w-3 h-3" />}
                          {isActive ? "Subscribed" : "Available"}
                        </span>
                      </div>
                    </div>

                    <div>
                      <h3 className="text-base font-bold text-slate-900 dark:text-white">
                        {addon.name}
                      </h3>
                      {addon.tagline && (
                        <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 mt-0.5">
                          {addon.tagline}
                        </p>
                      )}
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-3 leading-relaxed font-medium">
                        {addon.description}
                      </p>
                    </div>

                    <div className="flex items-baseline gap-1">
                      <span className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                        LKR {priceOf(addon, cycle).toLocaleString()}
                      </span>
                      <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        / {cycle === "Yearly" ? "year" : "month"}
                      </span>
                    </div>

                    {(addon.features || []).length > 0 && (
                      <ul className="space-y-1.5">
                        {(addon.features || []).slice(0, 5).map((f, i) => (
                          <li
                            key={i}
                            className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300 font-medium"
                          >
                            <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                            {f}
                          </li>
                        ))}
                      </ul>
                    )}

                    {isActive && sub?.expires_at && (
                      <p className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        <CalendarClock className="w-3.5 h-3.5" />
                        {sub.billing_cycle} plan · renews{" "}
                        {new Date(sub.expires_at).toLocaleDateString()}
                      </p>
                    )}
                  </div>

                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 space-y-2">
                    {isActive ? (
                      <>
                        {manageUrl && (
                          <Link href={manageUrl} className="w-full block">
                            <Button className="w-full h-9 text-xs font-semibold justify-between rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm">
                              <span>Open Integration</span>
                              <ExternalLink className="w-3.5 h-3.5 ml-2" />
                            </Button>
                          </Link>
                        )}
                        <Button
                          variant="ghost"
                          onClick={() =>
                            setConfirm({ addon, action: "cancel" })
                          }
                          className="w-full h-9 text-xs font-semibold rounded-lg text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400"
                        >
                          Cancel subscription
                        </Button>
                      </>
                    ) : (
                      <Button
                        variant="outline"
                        onClick={() =>
                          setConfirm({ addon, action: "subscribe" })
                        }
                        className="w-full h-9 text-xs font-semibold justify-between rounded-lg border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300"
                      >
                        <span>
                          Subscribe · LKR{" "}
                          {priceOf(addon, cycle).toLocaleString()}/
                          {cycle === "Yearly" ? "yr" : "mo"}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 ml-2" />
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* ─── CONFIRM DIALOG ─── */}
      <Dialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {confirm?.action === "subscribe" ? "Subscribe to " : "Cancel "}
              {confirm?.addon.name}
              {confirm?.action === "cancel" ? "?" : ""}
            </DialogTitle>
            <DialogDescription>
              {confirm?.action === "subscribe" ? (
                <>
                  <span className="font-bold text-slate-900 dark:text-white">
                    LKR {confirm && priceOf(confirm.addon, cycle).toLocaleString()}
                  </span>{" "}
                  / {cycle === "Yearly" ? "year" : "month"}. The amount is
                  added to your organization bill and collected by our team —
                  no online payment needed right now. Cancel anytime.
                </>
              ) : (
                <>
                  Your subscription stays active until the end of the current
                  billing period. You can re-subscribe anytime.
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setConfirm(null)}
              disabled={acting}
            >
              Keep browsing
            </Button>
            <Button
              onClick={handleConfirm}
              disabled={acting}
              className={cn(
                confirm?.action === "subscribe"
                  ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                  : "bg-red-600 hover:bg-red-700 text-white"
              )}
            >
              {acting && <Loader2 className="w-3.5 h-3.5 mr-2 animate-spin" />}
              {confirm?.action === "subscribe"
                ? "Confirm subscription"
                : "Yes, cancel"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── FOOTNOTE ─── */}
      <p className="flex items-center justify-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 pb-4">
        <Zap className="w-3.5 h-3.5 text-emerald-500" />
        Add-on billing follows your organization invoice — contact support for
        receipts and upgrades.
      </p>
    </div>
  );
}
