"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { ArrowDownLeft, ArrowUpRight, RefreshCw, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { usePermission } from "@/hooks/use-permission";
import { PERMISSIONS } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import { useGoldApi } from "./gold-api";

const KARAT_META = {
  999: { text: "text-amber-600 dark:text-amber-400" },
  916: { text: "text-amber-600 dark:text-amber-400" },
  875: { text: "text-orange-600 dark:text-orange-400" },
  750: { text: "text-rose-600 dark:text-rose-400" },
  585: { text: "text-indigo-600 dark:text-indigo-400" },
};

const SECONDARY_KARATS = [999, 875, 750, 585];

/**
 * Sri Lankan Gold Market Rate Board — Hero 22K Benchmark + Colored Karat Tiles.
 * Clean typographic layout with Pavan (8g) / Gram (1g) switcher, zero nested
 * boxes, zero table clutter.
 */
export default function GoldLiveMarketBoard({
  onApplyRate,
  onSpreadUpdated,
  onLoaded,
  className,
}) {
  const { request, ready } = useGoldApi();
  const { formatCurrency } = useAppSettings();
  const { hasPermission } = usePermission();
  const canManage = hasPermission(PERMISSIONS.GOLD_MANAGE);

  const [data, setData] = useState(null);
  const [unit, setUnit] = useState("pavan"); // "pavan" | "gram"
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [spreadOpen, setSpreadOpen] = useState(false);
  const [savingSpread, setSavingSpread] = useState(false);
  const [spreadForm, setSpreadForm] = useState({
    premium_pct: 0,
    buy_margin_pct: 2.5,
    sell_margin_pct: 0.5,
  });

  const load = useCallback(
    async (force = false) => {
      if (!ready) return;
      if (force) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const res = await request(`/market-rates${force ? "?refresh=1" : ""}`);
        setData(res);
        if (onLoaded) onLoaded(res);
        if (res?.spread) {
          setSpreadForm({
            premium_pct: res.spread.premium_pct ?? 0,
            buy_margin_pct: res.spread.buy_margin_pct ?? 2.5,
            sell_margin_pct: res.spread.sell_margin_pct ?? 0.5,
          });
        }
      } catch (err) {
        setError(err.message || "Unable to load market rates");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready]
  );

  useEffect(() => {
    if (!ready) return;
    load(false);
    const id = setInterval(() => load(false), 5 * 60 * 1000);
    return () => clearInterval(id);
  }, [ready, load]);

  const saveSpread = async (e) => {
    e.preventDefault();
    setSavingSpread(true);
    try {
      await request("/config", {
        method: "PUT",
        body: {
          market_spread: {
            premium_pct: Number(spreadForm.premium_pct || 0),
            buy_margin_pct: Number(spreadForm.buy_margin_pct || 0),
            sell_margin_pct: Number(spreadForm.sell_margin_pct || 0),
          },
        },
      });
      toast.success("Market margins updated");
      setSpreadOpen(false);
      await load(false);
      if (onSpreadUpdated) onSpreadUpdated();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingSpread(false);
    }
  };

  const ratesByPurity = Object.fromEntries(
    (data?.rates || []).map((r) => [Number(r.purity), r])
  );
  const hero = ratesByPurity[916];
  const secondary = SECONDARY_KARATS.map((p) => ratesByPurity[p]).filter(Boolean);
  const isDirect = data?.pricing_mode === "direct";
  const sourceName = data?.source || "live feed";
  const sourceUrl = data?.source_url || null;

  const pickBuy = (r) => (unit === "pavan" ? r.buy_per_pavan : r.buy_per_gram);
  const pickSell = (r) => (unit === "pavan" ? r.sell_per_pavan : r.sell_per_gram);
  const pickSpot = (r) => (unit === "pavan" ? r.spot_per_pavan : r.spot_per_gram);
  const pickSpread = (r) => (unit === "pavan" ? r.spread_per_pavan : r.spread_per_gram);
  const altBuy = (r) => (unit === "pavan" ? `${formatCurrency(r.buy_per_gram)}/g` : `${formatCurrency(r.buy_per_pavan)}/8g`);
  const altSell = (r) => (unit === "pavan" ? `${formatCurrency(r.sell_per_gram)}/g` : `${formatCurrency(r.sell_per_pavan)}/8g`);
  const unitTag = unit === "pavan" ? "Pavan · 8g" : "Gram · 1g";

  const updatedLabel = (() => {
    if (!data?.as_of) return "";
    const d = new Date(data.as_of);
    if (Number.isNaN(d.getTime())) return String(data.as_of).slice(0, 16);
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  })();

  if (loading && !data) {
    return (
      <div className={cn("grid grid-cols-1 xl:grid-cols-12 gap-4", className)}>
        <Skeleton className="xl:col-span-5 h-56 rounded-2xl" />
        <div className="xl:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
          {SECONDARY_KARATS.map((k) => (
            <Skeleton key={k} className="h-[106px] rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <section className={cn("flex flex-col gap-3", className)}>
      {/* Minimal Toolbar */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 min-w-0">
          <h2 className="text-sm font-semibold text-foreground tracking-tight">
            Sri Lankan Gold Rates
          </h2>
          <span className="text-xs text-muted-foreground">
            இலங்கை தங்க விலை
          </span>
          {updatedLabel && (
            <span className="text-[11px] text-muted-foreground tabular-nums">
              · {updatedLabel}
            </span>
          )}
          {isDirect && (
            <span className="inline-flex items-center rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
              Ran Lanka · direct LKR
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="inline-flex items-center rounded-lg border border-border bg-muted/40 p-0.5">
            <button
              type="button"
              onClick={() => setUnit("pavan")}
              className={cn(
                "px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all cursor-pointer",
                unit === "pavan"
                  ? "bg-amber-500 text-white shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              Pavan (8g)
            </button>
            <button
              type="button"
              onClick={() => setUnit("gram")}
              className={cn(
                "px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all cursor-pointer",
                unit === "gram"
                  ? "bg-amber-500 text-white shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              Gram (1g)
            </button>
          </div>
          {canManage && !isDirect && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 text-xs"
              onClick={() => setSpreadOpen(true)}
            >
              <SlidersHorizontal className="h-3.5 w-3.5 mr-1.5" />
              Margins
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 text-xs"
            disabled={refreshing}
            onClick={() => load(true)}
          >
            <RefreshCw className={cn("h-3.5 w-3.5 mr-1.5", refreshing && "animate-spin")} />
            Refresh
          </Button>
        </div>
      </div>

      {error ? (
        <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-xs text-destructive">
          {error}
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          {/* Left Hero: 22K (916) Benchmark */}
          {hero && (
            <div className="xl:col-span-5 relative overflow-hidden rounded-2xl border border-amber-500/30 bg-gradient-to-br from-amber-500/[0.13] via-card to-card p-5 flex flex-col justify-between gap-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                    <span className="text-lg font-bold tracking-tight text-foreground">
                      22K · 916
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Sri Lankan Jewelry Benchmark · {unitTag}
                  </p>
                </div>
                {onApplyRate && (
                  <Button
                    type="button"
                    size="sm"
                    className="h-7 px-2.5 text-[11px] bg-amber-500 hover:bg-amber-600 text-white"
                    onClick={() =>
                      onApplyRate({
                        purity: hero.purity,
                        karat_label: hero.label,
                        buy_per_gram: hero.buy_per_gram,
                        buy_per_pavan: hero.buy_per_pavan,
                        sell_per_gram: hero.sell_per_gram,
                        sell_per_pavan: hero.sell_per_pavan,
                        side: "both",
                      })
                    }
                  >
                    Use Buy &amp; Sell
                  </Button>
                )}
              </div>

              {/* Clean typographic Buy / Sell split (no nested boxes) */}
              <div className="grid grid-cols-2 divide-x divide-border/70">
                <div className="pr-4 min-w-0">
                  <div className="flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                    <ArrowDownLeft className="h-3.5 w-3.5 shrink-0" />
                    <span>Buying (வாங்க)</span>
                  </div>
                  <p className="text-xl sm:text-2xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums tracking-tight mt-1 truncate">
                    {formatCurrency(pickBuy(hero))}
                  </p>
                  <p className="text-[11px] text-muted-foreground tabular-nums mt-0.5">
                    {altBuy(hero)}
                  </p>
                </div>

                <div className="pl-4 min-w-0">
                  <div className="flex items-center gap-1 text-[11px] font-medium text-amber-600 dark:text-amber-400">
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
                    <span>Selling (விற்க)</span>
                  </div>
                  <p className="text-xl sm:text-2xl font-bold text-amber-600 dark:text-amber-400 tabular-nums tracking-tight mt-1 truncate">
                    {formatCurrency(pickSell(hero))}
                  </p>
                  <p className="text-[11px] text-muted-foreground tabular-nums mt-0.5">
                    {altSell(hero)}
                  </p>
                </div>
              </div>

              {/* Compact market metrics footer */}
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-border/60 pt-3 text-[11px] text-muted-foreground tabular-nums">
                {isDirect ? (
                  <>
                    <span>
                      Source{" "}
                      {sourceUrl ? (
                        <a
                          href={sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-semibold text-foreground hover:underline"
                        >
                          {sourceName}
                        </a>
                      ) : (
                        <strong className="text-foreground font-semibold">{sourceName}</strong>
                      )}
                    </span>
                    <span>
                      Spread <strong className="text-foreground font-semibold">{formatCurrency(pickSpread(hero))}</strong>
                    </span>
                    {data?.stale && (
                      <span className="text-amber-600 dark:text-amber-400">Last known rate</span>
                    )}
                  </>
                ) : (
                  <>
                    <span>
                      Spot <strong className="text-foreground font-semibold">{formatCurrency(pickSpot(hero))}</strong>
                    </span>
                    <span>
                      Spread <strong className="text-foreground font-semibold">{formatCurrency(pickSpread(hero))}</strong>
                    </span>
                    {data?.spot_usd_per_oz && (
                      <span>XAU ${data.spot_usd_per_oz.toFixed(2)}</span>
                    )}
                    {data?.usd_lkr && (
                      <span>USD/LKR {data.usd_lkr.toFixed(2)}</span>
                    )}
                  </>
                )}
              </div>
            </div>
          )}

          {/* Right 2x2: Colored Accent Karat Tiles (24K, 21K, 18K, 14K) */}
          <div className="xl:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {secondary.map((r) => {
              const meta = KARAT_META[Number(r.purity)] || KARAT_META[999];
              return (
                <div
                  key={r.purity}
                  className="rounded-xl border border-border bg-card px-4 py-3.5 flex flex-col justify-between gap-3 transition-colors hover:bg-muted/25"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-baseline gap-2">
                      <span className={cn("text-base font-bold tracking-tight", meta.text)}>
                        {r.label}
                      </span>
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {r.purity}
                      </span>
                    </div>
                    <span className="text-[11px] text-muted-foreground tabular-nums">
                      Spread {formatCurrency(pickSpread(r))}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="min-w-0">
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-emerald-600 dark:text-emerald-400">
                        Buy · வாங்க
                      </span>
                      <p className="text-sm sm:text-base font-bold text-foreground tabular-nums truncate mt-0.5">
                        {formatCurrency(pickBuy(r))}
                      </p>
                      <p className="text-[10px] text-muted-foreground tabular-nums">
                        {altBuy(r)}
                      </p>
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-amber-600 dark:text-amber-400">
                        Sell · விற்க
                      </span>
                      <p className="text-sm sm:text-base font-bold text-foreground tabular-nums truncate mt-0.5">
                        {formatCurrency(pickSell(r))}
                      </p>
                      <p className="text-[10px] text-muted-foreground tabular-nums">
                        {altSell(r)}
                      </p>
                    </div>
                  </div>

                  {onApplyRate && (
                    <div className="flex items-center justify-end gap-2 border-t border-border/50 pt-2">
                      <button
                        type="button"
                        className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
                        onClick={() =>
                          onApplyRate({
                            purity: r.purity,
                            karat_label: r.label,
                            buy_per_gram: r.buy_per_gram,
                            buy_per_pavan: r.buy_per_pavan,
                            sell_per_gram: r.sell_per_gram,
                            sell_per_pavan: r.sell_per_pavan,
                            side: "both",
                          })
                        }
                      >
                        Use Buy &amp; Sell
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Adjust Margins Dialog */}
      <Dialog open={spreadOpen} onOpenChange={setSpreadOpen}>
        <DialogContent className="w-[95vw] sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Market Margins</DialogTitle>
            <DialogDescription>
              Tune the local premium and Buy/Sell margins applied to the global
              XAU/USD × USD/LKR fallback feed. When the Ran Lanka local rate
              feed is online its published buy &amp; sell prices are used
              directly and these margins are skipped.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={saveSpread} className="grid gap-4 mt-1">
            <div className="grid gap-1.5">
              <Label htmlFor="ms_prem">Local SL Premium (%)</Label>
              <Input
                id="ms_prem"
                type="number"
                step="0.1"
                min="-50"
                max="100"
                value={spreadForm.premium_pct}
                onChange={(e) =>
                  setSpreadForm({ ...spreadForm, premium_pct: e.target.value })
                }
              />
              <p className="text-[11px] text-muted-foreground">
                Added above international spot to align with Colombo / Sea Street rates.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="ms_buy">Buy Margin (-%)</Label>
                <Input
                  id="ms_buy"
                  type="number"
                  step="0.1"
                  min="0"
                  max="50"
                  value={spreadForm.buy_margin_pct}
                  onChange={(e) =>
                    setSpreadForm({ ...spreadForm, buy_margin_pct: e.target.value })
                  }
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="ms_sell">Sell Margin (+%)</Label>
                <Input
                  id="ms_sell"
                  type="number"
                  step="0.1"
                  min="0"
                  max="50"
                  value={spreadForm.sell_margin_pct}
                  onChange={(e) =>
                    setSpreadForm({ ...spreadForm, sell_margin_pct: e.target.value })
                  }
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                onClick={() => setSpreadOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={savingSpread}
                className="bg-amber-500 hover:bg-amber-600 text-white"
              >
                {savingSpread ? "Saving…" : "Save Margins"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </section>
  );
}
