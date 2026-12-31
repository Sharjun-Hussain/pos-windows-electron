"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  ClipboardList,
  Coins,
  Gem,
  PencilLine,
  TrendingUp,
  PackageCheck,
  Wallet,
  History,
  Activity,
  BarChart3,
  PieChart as PieIcon,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { useTranslation } from "@/hooks/useTranslation";
import { cn } from "@/lib/utils";
import {
  useGoldApi,
  formatGrams,
  formatPavan,
  PAVAN_GRAMS,
  karatLabel,
  SL_PURITY_PRESETS,
  today,
} from "./gold-api";
import GoldLiveMarketBoard from "./gold-live-market-board";

const MIX_COLORS = ["#10b981", "#3b82f6", "#f59e0b", "#ef4444", "#8b5cf6", "#06b6d4"];
const IN_COLOR = "#10b981";
const OUT_COLOR = "#f43f5e";
const RANGES = [7, 30, 60];

const tipBase =
  "bg-card/95 backdrop-blur-md border border-border/80 rounded-xl px-3 py-2 shadow-lg outline-none";

const RateTooltip = ({ active, payload, label, formatCurrency, unitLabel = "/ Pavan (8g)" }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className={tipBase}>
      <p className="text-[11px] font-bold text-muted-foreground mb-1">{label}</p>
      {payload.map((entry) => (
        <p
          key={entry.dataKey}
          className="text-[12px] font-semibold tabular-nums"
          style={{ color: entry.color }}
        >
          {entry.name}: {formatCurrency(entry.value)} {unitLabel}
        </p>
      ))}
    </div>
  );
};

const GramsTooltip = ({ active, payload, label, unit = "g" }) => {
  if (!active || !payload?.length) return null;
  const v = Number(payload[0].value);
  const title = label || payload[0]?.name;
  return (
    <div className={tipBase}>
      {title && (
        <p className="text-[11px] font-bold text-muted-foreground mb-0.5 capitalize">{title}</p>
      )}
      <p
        className={cn(
          "text-[13px] font-semibold",
          v >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400",
        )}
      >
        {v >= 0 ? "+" : ""}
        {v.toFixed(3)} {unit}
      </p>
    </div>
  );
};

const MoneyTooltip = ({ active, payload, label, formatCurrency }) => {
  if (!active || !payload?.length) return null;
  const title = label || payload[0]?.name;
  return (
    <div className={tipBase}>
      {title && (
        <p className="text-[11px] font-bold text-muted-foreground mb-0.5 capitalize">{title}</p>
      )}
      <p className="text-[13px] font-semibold text-foreground">
        {formatCurrency(payload[0].value)}
      </p>
    </div>
  );
};

const ChartHeader = ({ icon: Icon, tone, title, desc, children }) => (
  <div className="flex items-center justify-between gap-3 mb-5">
    <div className="flex items-center gap-2.5 min-w-0">
      <div className={cn("size-8 rounded-lg flex items-center justify-center shrink-0", tone || "bg-muted/50 text-muted-foreground")}>
        <Icon className="h-4 w-4" />
      </div>
      <div className="min-w-0">
        <h3 className="text-sm font-semibold text-foreground truncate">{title}</h3>
        <p className="text-[11px] text-muted-foreground truncate">{desc}</p>
      </div>
    </div>
    {children}
  </div>
);

const RangeToggle = ({ range, onChange }) => (
  <div className="inline-flex items-center p-0.5 bg-muted/60 dark:bg-muted/40 border border-border/80 rounded-lg shrink-0">
    {RANGES.map((d) => (
      <button
        key={d}
        onClick={() => onChange(d)}
        className={cn(
          "px-2.5 py-1 rounded-md text-[11px] font-bold transition-all cursor-pointer",
          range === d
            ? "bg-background text-foreground shadow-xs"
            : "text-muted-foreground hover:text-foreground",
        )}
      >
        {d}D
      </button>
    ))}
  </div>
);

const StatChip = ({ label, value, tone = "text-foreground" }) => (
  <div className="flex flex-col min-w-0">
    <span className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
      {label}
    </span>
    <span className={cn("text-sm font-bold tabular-nums truncate", tone)}>{value}</span>
  </div>
);

const chartBox = "bg-card rounded-xl p-4 sm:p-6 border border-border shadow-xs";

/**
 * Gold dashboard panel — advanced analytics for jewelry-industry orgs:
 * live market rate + stat cards, rate-trend chart with range toggle and
 * high/low/avg/change chips, vault in/out donut, daily net-weight bars,
 * movement-mix donut and recent ledger movements.
 */
export default function GoldDashboard() {
  const { request, ready } = useGoldApi();
  const { formatCurrency } = useAppSettings();
  const { t } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [settings, setSettings] = useState(null);
  const [rate, setRate] = useState(null);
  const [balance, setBalance] = useState(null);
  const [recent, setRecent] = useState([]);
  const [rateHistory, setRateHistory] = useState([]);
  const [marketHistory, setMarketHistory] = useState([]);
  const [marketRates, setMarketRates] = useState([]);
  const [activeRates, setActiveRates] = useState([]);
  const [selectedPurity, setSelectedPurity] = useState(null);
  const [rateModalOpen, setRateModalOpen] = useState(false);
  const [rateForm, setRateForm] = useState({
    sell_per_pavan: "",
    sell_per_gram: "",
    buy_per_pavan: "",
    buy_per_gram: "",
    notes: "",
  });
  const [savingRate, setSavingRate] = useState(false);
  const [trendMode, setTrendMode] = useState("market"); // 'market' | 'shop'
  const [ledger, setLedger] = useState([]);
  const [range, setRange] = useState(30);

  const tr = (k, fb) => t(`gold_dashboard.${k}`, fb);

  const loadMarketHistory = async (targetRange = range, targetPurity = settings?.default_purity || 916) => {
    try {
      const mh = await request(`/market-rates/history?range=${targetRange}&purity=${targetPurity}`);
      setMarketHistory(mh?.series || []);
    } catch {
      setMarketHistory([]);
    }
  };

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const cfg = await request("/config");
      setSettings(cfg.settings);
      const purity = cfg.settings?.default_purity || 916;
      setSelectedPurity((prev) => prev || purity);
      try {
        const r = await request(`/rates/current?purity=${purity}`);
        setRate(r);
      } catch {
        setRate(null); // no active rate yet
      }
      try {
        const mr = await request("/market-rates");
        setMarketRates(mr?.rates || []);
      } catch {
        setMarketRates([]);
      }
      const bal = await request("/ledger/balance");
      setBalance(bal);
      const led = await request("/ledger?limit=8");
      setRecent(led.entries || []);
      let shopHist = [];
      try {
        const rl = await request("/rates?limit=60");
        const allRates = rl.rates || [];
        setActiveRates(allRates.filter((r) => r.status === "active"));
        shopHist = allRates
          .filter((r) => r.status === "active" && Number(r.purity) === Number(purity))
          .sort((a, b) => String(a.rate_date).localeCompare(String(b.rate_date)))
          .map((r) => ({
            short: String(r.rate_date).slice(5),
            date: String(r.rate_date).slice(0, 10),
            rate: Number(r.rate_per_gram),
            sell_per_pavan: Number((Number(r.rate_per_gram) * PAVAN_GRAMS).toFixed(2)),
          }));
        setRateHistory(shopHist);
      } catch {
        setRateHistory([]);
      }
      await loadMarketHistory(range, purity);
      try {
        const full = await request("/ledger?limit=200");
        setLedger(full.entries || []);
      } catch {
        setLedger([]);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!ready) return; // wait for the session token (no 401 flash on refresh)
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  useEffect(() => {
    if (!ready || !settings) return;
    loadMarketHistory(range, settings?.default_purity || 916);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [range]);

  const purity = settings?.default_purity || rate?.purity || 916;
  const cutoff = useMemo(() => {
    const d = new Date(Date.now() - range * 86400000);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }, [range]);

  // ---- ranged series -------------------------------------------------------
  const rangedRates = useMemo(
    () => rateHistory.filter((r) => r.date >= cutoff),
    [rateHistory, cutoff],
  );
  const rangedLedger = useMemo(
    () => ledger.filter((e) => String(e.txn_date).slice(0, 10) >= cutoff),
    [ledger, cutoff],
  );

  const activeTrendSeries = trendMode === "market" ? marketHistory : rangedRates;
  const rateStats = useMemo(() => {
    if (activeTrendSeries.length === 0) return null;
    const vals = activeTrendSeries.map((r) =>
      Number(trendMode === "market" ? r.sell_per_pavan : r.sell_per_pavan)
    );
    const first = vals[0];
    const last = vals[vals.length - 1];
    const change = last - first;
    return {
      high: Math.max(...vals),
      low: Math.min(...vals),
      avg: vals.reduce((a, b) => a + b, 0) / vals.length,
      change,
      changePct: first ? (change / first) * 100 : 0,
    };
  }, [activeTrendSeries, trendMode]);

  // Daily net weight (in − out) per day from the ledger.
  const dailyNet = useMemo(() => {
    const map = new Map();
    for (const e of rangedLedger) {
      const d = String(e.txn_date).slice(0, 10);
      map.set(d, (map.get(d) || 0) + Number(e.weight_delta || 0));
    }
    return [...map.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([d, net]) => ({ short: d.slice(5), date: d, net: Number(net.toFixed(3)) }));
  }, [rangedLedger]);

  // Vault in/out totals (metal weight only — never ₹ fees).
  const vaultFlow = useMemo(() => {
    let inW = 0;
    let outW = 0;
    for (const e of rangedLedger) {
      const w = Number(e.weight_delta || 0);
      if (w > 0) inW += w;
      else if (w < 0) outW += Math.abs(w);
    }
    return [
      { name: tr("weight_in", "Weight In"), value: Number(inW.toFixed(3)) },
      { name: tr("weight_out", "Weight Out"), value: Number(outW.toFixed(3)) },
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rangedLedger]);

  // Value mix by transaction type (purchase / sale / melt / credit …).
  const mixData = useMemo(() => {
    const map = new Map();
    for (const e of rangedLedger) {
      const k = String(e.txn_type || "other");
      map.set(k, (map.get(k) || 0) + Math.abs(Number(e.value_delta || 0)));
    }
    return [...map.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([type, value]) => ({ name: type, value: Number(value.toFixed(2)) }));
  }, [rangedLedger]);

  const cards = [
    {
      title: tr("current_rate", "Shop Rate"),
      value: rate
        ? `${formatCurrency(Number(rate.rate_per_gram) * PAVAN_GRAMS)}`
        : tr("no_active_rate", "No active rate"),
      sub: rate
        ? `${karatLabel(rate.purity)} · Sell ${formatCurrency(rate.rate_per_gram)}/g · Buy ${formatCurrency(Number(rate.buy_rate_per_gram) > 0 ? rate.buy_rate_per_gram : rate.rate_per_gram)}/g · ${rate.rate_date}`
        : tr("set_rate_hint", "Approve or set today's rate"),
      href: "/gold/rates",
      icon: TrendingUp,
      accent: "bg-amber-500/12 text-amber-600 dark:text-amber-400",
    },
    {
      title: tr("vault_balance", "Vault Balance"),
      value: balance ? formatPavan(balance.weight) : "—",
      sub: balance
        ? `${formatGrams(balance.weight)} · ${formatCurrency(balance.value)}`
        : "",
      href: "/gold/stock",
      icon: Gem,
      accent: "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400",
    },
    {
      title: tr("gold_purchases", "Purchases & Melt"),
      value: tr("record_old_gold", "Old-gold buyback"),
      sub: tr("kalivu_hint", "Kalivu · சேதாரம் · கூலி · NIC"),
      href: "/gold/purchases",
      icon: PackageCheck,
      accent: "bg-blue-500/12 text-blue-600 dark:text-blue-400",
    },
    {
      title: tr("credit_loans", "Credit / Loans"),
      value: tr("fixed_money_weight", "Pawn & gold loans"),
      sub: tr("installments", "Installment collections"),
      href: "/gold/credit",
      icon: Wallet,
      accent: "bg-rose-500/12 text-rose-600 dark:text-rose-400",
    },
    {
      title: tr("gold_approvals", "Approvals / Memo Out"),
      value: tr("pieces_out_on_approval", "Pieces out to show"),
      sub: tr("approvals_hint", "Still shop stock until sold"),
      href: "/gold/approvals",
      icon: ClipboardList,
      accent: "bg-violet-500/12 text-violet-600 dark:text-violet-400",
    },
  ];

  const axisTick = { fontSize: 11, fontWeight: 600 };
  const gridProps = {
    strokeDasharray: "3 3",
    vertical: false,
    stroke: "rgba(128,128,128,0.15)",
  };

  const activePurity = selectedPurity || settings?.default_purity || 916;
  const heroShopRate =
    activeRates.find((r) => Number(r.purity) === Number(activePurity)) || null;
  const heroMarketRow =
    marketRates.find((r) => Number(r.purity) === Number(activePurity)) || null;
  const todayStr = today();
  const heroIsToday = heroShopRate && String(heroShopRate.rate_date || "").startsWith(todayStr);

  const openQuickRateModal = () => {
    const seedSellGram = heroShopRate
      ? Number(heroShopRate.rate_per_gram)
      : heroMarketRow
        ? Number(heroMarketRow.sell_per_gram)
        : 0;
    const seedBuyGram = heroShopRate
      ? Number(heroShopRate.buy_rate_per_gram) > 0
        ? Number(heroShopRate.buy_rate_per_gram)
        : Number(heroShopRate.rate_per_gram)
      : heroMarketRow
        ? Number(heroMarketRow.buy_per_gram)
        : 0;
    setRateForm({
      sell_per_gram: seedSellGram > 0 ? seedSellGram.toFixed(2) : "",
      sell_per_pavan:
        seedSellGram > 0 ? (seedSellGram * PAVAN_GRAMS).toFixed(0) : "",
      buy_per_gram: seedBuyGram > 0 ? seedBuyGram.toFixed(2) : "",
      buy_per_pavan:
        seedBuyGram > 0 ? (seedBuyGram * PAVAN_GRAMS).toFixed(0) : "",
      notes: "",
    });
    setRateModalOpen(true);
  };

  const saveQuickRate = async (e) => {
    e.preventDefault();
    const sellGram = Number(rateForm.sell_per_gram);
    const buyGram = Number(rateForm.buy_per_gram);
    if (!(sellGram > 0) || !(buyGram > 0)) {
      toast.error("Enter both selling and buying rates per Pavan or per Gram.");
      return;
    }
    setSavingRate(true);
    try {
      await request("/rates", {
        method: "POST",
        body: {
          rate_date: todayStr,
          purity: Number(activePurity),
          karat_label: karatLabel(activePurity),
          rate_per_gram: Number(sellGram.toFixed(2)),
          buy_rate_per_gram: Number(buyGram.toFixed(2)),
          ...(rateForm.notes.trim() ? { notes: rateForm.notes.trim() } : {}),
        },
      });
      toast.success(`${karatLabel(activePurity)} selling & buying rates updated for today`);
      setRateModalOpen(false);
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingRate(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {error && (
        <div className="rounded-md border border-destructive/50 bg-destructive/10 p-4 text-sm text-destructive">
          {error}
        </div>
      )}

      {/* ---- Hero Today's Rates Card + Big Update Button ---- */}
      <Card className="rounded-2xl border shadow-xs">
        <CardContent className="p-5 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
                <Coins className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-semibold">Today&apos;s Rates</h2>
                  <span
                    className={cn(
                      "rounded-full border px-2.5 py-0.5 text-[11px] font-semibold",
                      !heroShopRate
                        ? "border-rose-500/30 bg-rose-500/10 text-rose-600"
                        : heroIsToday
                          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600"
                          : "border-amber-500/30 bg-amber-500/10 text-amber-600",
                    )}
                  >
                    {!heroShopRate
                      ? "Not set"
                      : heroIsToday
                        ? "Set today"
                        : `Old · ${String(heroShopRate.rate_date).slice(0, 10)}`}
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {SL_PURITY_PRESETS.map((p) => (
                    <button
                      key={p.purity}
                      type="button"
                      onClick={() => setSelectedPurity(p.purity)}
                      className={cn(
                        "rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition-colors cursor-pointer",
                        Number(activePurity) === p.purity
                          ? "bg-amber-500 text-white"
                          : "bg-muted text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {p.label} · {p.purity}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <Button
              size="lg"
              onClick={openQuickRateModal}
              className="bg-emerald-600 hover:bg-emerald-700 text-white h-11 px-5 shrink-0"
            >
              <PencilLine className="mr-2 h-4 w-4" />
              Change Today&apos;s Rate
            </Button>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border bg-muted/30 p-3.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Your Shop Rate ({karatLabel(activePurity)})
              </p>
              <p
                className={cn(
                  "mt-1 text-xl font-bold tabular-nums",
                  !heroShopRate && "text-rose-600",
                )}
              >
                {heroShopRate
                  ? `${formatCurrency(Number(heroShopRate.rate_per_gram) * PAVAN_GRAMS)}`
                  : "Not set yet"}
              </p>
              {heroShopRate ? (
                <>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    Sell {formatCurrency(heroShopRate.rate_per_gram)} / g
                  </p>
                  <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    Buy{" "}
                    {formatCurrency(
                      Number(heroShopRate.buy_rate_per_gram) > 0
                        ? heroShopRate.buy_rate_per_gram
                        : heroShopRate.rate_per_gram,
                    )}{" "}
                    / g
                  </p>
                </>
              ) : (
                <p className="text-xs text-muted-foreground tabular-nums">
                  Click Change Today&apos;s Rate
                </p>
              )}
            </div>
            <div className="rounded-xl border border-amber-500/25 bg-amber-500/8 p-3.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                Market Sell
              </p>
              <p className="mt-1 text-xl font-bold tabular-nums">
                {heroMarketRow ? formatCurrency(heroMarketRow.sell_per_pavan) : "—"}
              </p>
              <p className="text-xs text-muted-foreground tabular-nums">
                {heroMarketRow
                  ? `${formatCurrency(heroMarketRow.sell_per_gram)} / g · per Pavan (8g)`
                  : "Live feed"}
              </p>
            </div>
            <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/8 p-3.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                Market Buy
              </p>
              <p className="mt-1 text-xl font-bold tabular-nums">
                {heroMarketRow ? formatCurrency(heroMarketRow.buy_per_pavan) : "—"}
              </p>
              <p className="text-xs text-muted-foreground tabular-nums">
                {heroMarketRow
                  ? `${formatCurrency(heroMarketRow.buy_per_gram)} / g · per Pavan (8g)`
                  : "Live feed"}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Dialog open={rateModalOpen} onOpenChange={setRateModalOpen}>
        <DialogContent className="sm:max-w-[520px]">
          <DialogHeader>
            <DialogTitle>Update Today&apos;s Rate ({karatLabel(activePurity)})</DialogTitle>
            <DialogDescription>
              Set both the selling price (sales) and buying price (old-gold purchases).
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={saveQuickRate} className="space-y-4">
            {heroMarketRow && (
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="text-amber-600 border-amber-500/35 whitespace-normal h-auto py-2 text-xs leading-tight"
                    onClick={() =>
                      setRateForm((f) => ({
                        ...f,
                        sell_per_gram: Number(heroMarketRow.sell_per_gram).toFixed(2),
                        sell_per_pavan: Number(heroMarketRow.sell_per_pavan).toFixed(0),
                      }))
                    }
                  >
                    Use Market Sell ({formatCurrency(heroMarketRow.sell_per_pavan)})
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="text-emerald-600 border-emerald-500/35 whitespace-normal h-auto py-2 text-xs leading-tight"
                    onClick={() =>
                      setRateForm((f) => ({
                        ...f,
                        buy_per_gram: Number(heroMarketRow.buy_per_gram).toFixed(2),
                        buy_per_pavan: Number(heroMarketRow.buy_per_pavan).toFixed(0),
                      }))
                    }
                  >
                    Use Market Buy ({formatCurrency(heroMarketRow.buy_per_pavan)})
                  </Button>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="w-full text-xs text-muted-foreground hover:text-foreground"
                  onClick={() =>
                    setRateForm((f) => ({
                      ...f,
                      sell_per_gram: Number(heroMarketRow.sell_per_gram).toFixed(2),
                      sell_per_pavan: Number(heroMarketRow.sell_per_pavan).toFixed(0),
                      buy_per_gram: Number(heroMarketRow.buy_per_gram).toFixed(2),
                      buy_per_pavan: Number(heroMarketRow.buy_per_pavan).toFixed(0),
                    }))
                  }
                >
                  Fill both buying &amp; selling from market
                </Button>
              </div>
            )}

            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-amber-500" />
                <Label className="text-amber-600 dark:text-amber-400">SELLING RATE</Label>
                <span className="text-[11px] text-muted-foreground">charged to customers</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="qr_sell_pavan">Sell per Pavan (8g)</Label>
                  <Input
                    id="qr_sell_pavan"
                    type="number"
                    step="1"
                    min="0"
                    value={rateForm.sell_per_pavan}
                    onChange={(e) => {
                      const v = e.target.value;
                      const n = Number(v);
                      setRateForm((f) => ({
                        ...f,
                        sell_per_pavan: v,
                        sell_per_gram: n > 0 ? (n / PAVAN_GRAMS).toFixed(2) : "",
                      }));
                    }}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="qr_sell_gram">Sell per Gram (1g)</Label>
                  <Input
                    id="qr_sell_gram"
                    type="number"
                    step="0.01"
                    min="0"
                    value={rateForm.sell_per_gram}
                    onChange={(e) => {
                      const v = e.target.value;
                      const n = Number(v);
                      setRateForm((f) => ({
                        ...f,
                        sell_per_gram: v,
                        sell_per_pavan: n > 0 ? (n * PAVAN_GRAMS).toFixed(0) : "",
                      }));
                    }}
                  />
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                <Label className="text-emerald-600 dark:text-emerald-400">BUYING RATE</Label>
                <span className="text-[11px] text-muted-foreground">paid for old gold</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="qr_buy_pavan">Buy per Pavan (8g)</Label>
                  <Input
                    id="qr_buy_pavan"
                    type="number"
                    step="1"
                    min="0"
                    value={rateForm.buy_per_pavan}
                    onChange={(e) => {
                      const v = e.target.value;
                      const n = Number(v);
                      setRateForm((f) => ({
                        ...f,
                        buy_per_pavan: v,
                        buy_per_gram: n > 0 ? (n / PAVAN_GRAMS).toFixed(2) : "",
                      }));
                    }}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="qr_buy_gram">Buy per Gram (1g)</Label>
                  <Input
                    id="qr_buy_gram"
                    type="number"
                    step="0.01"
                    min="0"
                    value={rateForm.buy_per_gram}
                    onChange={(e) => {
                      const v = e.target.value;
                      const n = Number(v);
                      setRateForm((f) => ({
                        ...f,
                        buy_per_gram: v,
                        buy_per_pavan: n > 0 ? (n * PAVAN_GRAMS).toFixed(0) : "",
                      }));
                    }}
                  />
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Notes (optional)</Label>
              <Input
                value={rateForm.notes}
                onChange={(e) => setRateForm((f) => ({ ...f, notes: e.target.value }))}
                placeholder="e.g. Morning Sea Street rate"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setRateModalOpen(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={savingRate}
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                {savingRate ? "Saving..." : `Save ${karatLabel(activePurity)} Rate`}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* ---- Live Sri Lankan Market Board (Buy & Sell) ---- */}
      <GoldLiveMarketBoard
        onSpreadUpdated={() => loadMarketHistory(range, purity)}
      />

      {/* ---- Stat cards ---- */}
      {loading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {cards.map((c) => {
            const inner = (
              <div className="flex flex-col gap-2 min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-medium text-muted-foreground truncate">
                    {c.title}
                  </p>
                  <span className={cn("size-7 rounded-lg flex items-center justify-center shrink-0", c.accent)}>
                    <c.icon className="h-3.5 w-3.5" />
                  </span>
                </div>
                <h3 className="text-lg font-semibold text-foreground tabular-nums tracking-tight truncate">
                  {c.value}
                </h3>
                {c.sub && (
                  <p className="text-[11px] text-muted-foreground truncate">
                    {c.sub}
                  </p>
                )}
              </div>
            );
            const cls =
              "bg-card text-card-foreground rounded-xl p-4 sm:p-5 border border-border flex items-start transition-colors hover:bg-muted/30 min-w-0";
            return c.href ? (
              <Link key={c.title} href={c.href} className={cls}>
                {inner}
              </Link>
            ) : (
              <div key={c.title} className={cls}>
                {inner}
              </div>
            );
          })}
        </div>
      )}

      {/* ---- Full analytics section ---- */}
      {!loading && (
        <div className="flex flex-col gap-5">
          <div className="flex items-center gap-3">
            <div className="size-8 rounded-lg bg-indigo-500/12 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <BarChart3 className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-foreground tracking-tight">
                {tr("analytics", "Gold Analytics")}
              </h2>
              <p className="text-xs text-muted-foreground">
                {tr("analytics_desc", "Rates, vault flows and movement mix")}
              </p>
            </div>
            <div className="ml-auto">
              <RangeToggle range={range} onChange={setRange} />
            </div>
          </div>

          {/* Row 1: Rate Trend (2/3) + Vault In/Out (1/3) */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className={cn(chartBox, "lg:col-span-2")}>
              <ChartHeader
                icon={TrendingUp}
                tone="bg-amber-500/12 text-amber-600 dark:text-amber-400"
                title={
                  trendMode === "market"
                    ? `${karatLabel(purity)} SL Market Buy / Sell Trend`
                    : `${karatLabel(purity)} Shop Rate Trend`
                }
                desc={
                  trendMode === "market"
                    ? `Last ${marketHistory.length} days · LKR per Pavan (8g)`
                    : `Last ${rangedRates.length} active shop rates · LKR per Pavan (8g)`
                }
              >
                <div className="flex items-center gap-3 shrink-0">
                  <div className="inline-flex items-center p-0.5 bg-muted/60 border border-border/80 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setTrendMode("market")}
                      className={cn(
                        "px-2 py-1 rounded-md text-[10px] font-bold transition-all cursor-pointer",
                        trendMode === "market"
                          ? "bg-background text-foreground shadow-xs"
                          : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      SL Market
                    </button>
                    <button
                      type="button"
                      onClick={() => setTrendMode("shop")}
                      className={cn(
                        "px-2 py-1 rounded-md text-[10px] font-bold transition-all cursor-pointer",
                        trendMode === "shop"
                          ? "bg-background text-foreground shadow-xs"
                          : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      Shop
                    </button>
                  </div>
                  {rateStats && (
                    <div className="hidden xl:flex items-center gap-3 shrink-0">
                      <StatChip
                        label={tr("rate_high", "High")}
                        value={formatCurrency(rateStats.high)}
                      />
                      <StatChip
                        label={tr("rate_low", "Low")}
                        value={formatCurrency(rateStats.low)}
                      />
                      <StatChip
                        label={tr("rate_change", "Change")}
                        value={`${rateStats.change >= 0 ? "+" : ""}${rateStats.changePct.toFixed(2)}%`}
                        tone={
                          rateStats.change >= 0
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-rose-600 dark:text-rose-400"
                        }
                      />
                    </div>
                  )}
                </div>
              </ChartHeader>
              {activeTrendSeries.length >= 2 ? (
                <div className="h-[260px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={activeTrendSeries} margin={{ top: 5, right: 8, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id="goldSellGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.3} />
                          <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="goldBuyGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#10b981" stopOpacity={0.22} />
                          <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid {...gridProps} />
                      <XAxis dataKey="short" tick={axisTick} tickLine={false} axisLine={false} />
                      <YAxis
                        tick={axisTick}
                        tickLine={false}
                        axisLine={false}
                        width={64}
                        domain={["auto", "auto"]}
                        tickFormatter={(v) =>
                          Math.abs(v) >= 1000
                            ? `${(v / 1000).toFixed(Math.abs(v) >= 10000 ? 0 : 1)}k`
                            : v
                        }
                      />
                      <Tooltip content={<RateTooltip formatCurrency={formatCurrency} unitLabel="/ Pavan (8g)" />} />
                      <Area
                        type="monotone"
                        name="Sell (விற்க)"
                        dataKey="sell_per_pavan"
                        stroke="#f59e0b"
                        strokeWidth={2.5}
                        fill="url(#goldSellGrad)"
                        dot={activeTrendSeries.length <= 15 ? { r: 3, fill: "#f59e0b" } : false}
                        activeDot={{ r: 5 }}
                      />
                      {trendMode === "market" && (
                        <Area
                          type="monotone"
                          name="Buy (வாங்க)"
                          dataKey="buy_per_pavan"
                          stroke="#10b981"
                          strokeWidth={2}
                          fill="url(#goldBuyGrad)"
                          dot={activeTrendSeries.length <= 15 ? { r: 2.5, fill: "#10b981" } : false}
                          activeDot={{ r: 4 }}
                        />
                      )}
                      {trendMode === "market" && (
                        <Legend
                          verticalAlign="bottom"
                          iconType="circle"
                          formatter={(value) => (
                            <span className="text-[11px] font-semibold text-muted-foreground">
                              {value}
                            </span>
                          )}
                        />
                      )}
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="py-10 text-center space-y-2">
                  <p className="text-xs text-muted-foreground">
                    {trendMode === "shop"
                      ? "Approve or add at least 2 daily shop rates to plot your shop trend."
                      : "Market history feed is currently unavailable."}
                  </p>
                  {trendMode === "shop" && (
                    <Link
                      href="/gold/rates"
                      className="inline-block text-xs font-semibold text-amber-600 hover:underline"
                    >
                      Go to Gold Rates →
                    </Link>
                  )}
                </div>
              )}
            </div>

            <div className={chartBox}>
              <ChartHeader
                icon={Gem}
                tone="bg-emerald-500/12 text-emerald-600 dark:text-emerald-400"
                title={tr("vault_flow", "Vault In / Out")}
                desc={tr("vault_flow_desc", "Metal weight moved")}
              />
              {vaultFlow.some((d) => d.value > 0) ? (
                <div className="h-[260px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={vaultFlow}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={55}
                        outerRadius={85}
                        paddingAngle={4}
                      >
                        <Cell fill={IN_COLOR} />
                        <Cell fill={OUT_COLOR} />
                      </Pie>
                      <Tooltip content={<GramsTooltip unit="g" />} />
                      <Legend
                        verticalAlign="bottom"
                        iconType="circle"
                        formatter={(value) => (
                          <span className="text-[11px] font-semibold text-muted-foreground">
                            {value}
                          </span>
                        )}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="py-10 text-center space-y-1.5">
                  <p className="text-xs text-muted-foreground">No vault movements yet.</p>
                  <Link href="/gold/stock" className="inline-block text-xs font-semibold text-emerald-600 hover:underline">
                    + Add Opening Balance →
                  </Link>
                </div>
              )}
            </div>
          </div>

          {/* Row 2: Daily net weight (2/3) + Movement mix (1/3) */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className={cn(chartBox, "lg:col-span-2")}>
              <ChartHeader
                icon={Activity}
                tone="bg-cyan-500/12 text-cyan-600 dark:text-cyan-400"
                title={tr("daily_movements", "Daily Net Movements")}
                desc={tr("daily_movements_desc", "Net metal weight added or removed per day")}
              />
              {dailyNet.length > 0 ? (
                <div className="h-[240px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={dailyNet} margin={{ top: 5, right: 8, left: 0, bottom: 0 }}>
                      <CartesianGrid {...gridProps} />
                      <XAxis dataKey="short" tick={axisTick} tickLine={false} axisLine={false} />
                      <YAxis
                        tick={axisTick}
                        tickLine={false}
                        axisLine={false}
                        width={64}
                        tickFormatter={(v) => `${Number(v).toFixed(1)}g`}
                      />
                      <Tooltip content={<GramsTooltip unit="g" />} cursor={{ fill: "hsl(var(--muted))" }} />
                      <Bar dataKey="net" radius={[4, 4, 0, 0]}>
                        {dailyNet.map((d, i) => (
                          <Cell
                            key={i}
                            fill={d.net >= 0 ? IN_COLOR : OUT_COLOR}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="py-10 text-center space-y-1.5">
                  <p className="text-xs text-muted-foreground">
                    Record opening stock, an old-gold buyback, or a sale to see daily net grams.
                  </p>
                  <div className="flex items-center justify-center gap-4 text-xs font-semibold">
                    <Link href="/gold/purchases/new" className="text-amber-600 hover:underline">
                      New Buyback →
                    </Link>
                    <Link href="/pos" className="text-emerald-600 hover:underline">
                      Open POS →
                    </Link>
                  </div>
                </div>
              )}
            </div>

            <div className={chartBox}>
              <ChartHeader
                icon={PieIcon}
                tone="bg-violet-500/12 text-violet-600 dark:text-violet-400"
                title={tr("movement_mix", "Movement Mix")}
                desc={tr("movement_mix_desc", "Value by transaction type")}
              />
              {mixData.length > 0 ? (
                <div className="h-[240px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={mixData}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={50}
                        outerRadius={80}
                        paddingAngle={3}
                      >
                        {mixData.map((_, i) => (
                          <Cell key={i} fill={MIX_COLORS[i % MIX_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip content={<MoneyTooltip formatCurrency={formatCurrency} />} />
                      <Legend
                        verticalAlign="bottom"
                        iconType="circle"
                        formatter={(value) => (
                          <span className="text-[11px] font-semibold text-muted-foreground capitalize">
                            {value}
                          </span>
                        )}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="py-10 text-center space-y-1.5">
                  <p className="text-xs text-muted-foreground">No transaction mix yet.</p>
                  <Link href="/gold/stock" className="inline-block text-xs font-semibold text-violet-600 hover:underline">
                    View Gold Stock →
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ---- Recent movements ---- */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-row items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
              <History className="h-4 w-4 text-muted-foreground" />
              {tr("recent_movements", "Recent Gold Movements")}
            </h3>
            <Link
              href="/gold/ledger"
              className="text-xs font-semibold text-primary hover:underline flex items-center gap-1"
            >
              {tr("full_ledger", "Full ledger")}
            </Link>
          </div>
          {recent.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {tr("no_movements", "No movements yet.")}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-muted-foreground border-b">
                    <th className="py-2 pr-4">Date</th>
                    <th className="py-2 pr-4">Type</th>
                    <th className="py-2 pr-4 text-right">Weight Δ</th>
                    <th className="py-2 pr-4 text-right">Value Δ</th>
                    <th className="py-2">Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {recent.map((e) => (
                    <tr key={e.id} className="border-b last:border-0">
                      <td className="py-2 pr-4 whitespace-nowrap">
                        {String(e.txn_date).slice(0, 10)}
                      </td>
                      <td className="py-2 pr-4 capitalize">{e.txn_type}</td>
                      <td className="py-2 pr-4 text-right">
                        {Number(e.weight_delta) >= 0 ? "+" : ""}
                        {formatGrams(e.weight_delta)}
                      </td>
                      <td className="py-2 pr-4 text-right">
                        {formatCurrency(e.value_delta)}
                      </td>
                      <td className="py-2 text-muted-foreground">{e.notes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
