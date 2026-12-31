"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  Check,
  Layers,
  Plus,
  Settings,
  Trash2,
  TrendingUp,
  Upload,
  X,
} from "lucide-react";
import { ResourceManagementLayout } from "@/components/general/resource-management-layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { usePermission } from "@/hooks/use-permission";
import { PERMISSIONS } from "@/lib/permissions";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { cn } from "@/lib/utils";
import {
  useGoldApi,
  today,
  PAVAN_GRAMS,
  SL_PURITY_PRESETS,
  karatLabel,
} from "./gold-api";
import GoldLiveMarketBoard from "./gold-live-market-board";

const STATUS_BADGE = {
  active:
    "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  pending:
    "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
  rejected:
    "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30",
  superseded: "bg-muted text-muted-foreground border-border",
};

const makeRowId = () => `r_${Math.random().toString(36).slice(2, 9)}`;

const buildDefaultBoardRows = (marketData = null, side = null) => {
  const byPurity = Object.fromEntries(
    (marketData?.rates || []).map((r) => [Math.round(Number(r.purity)), r])
  );
  return SL_PURITY_PRESETS.map((p) => {
    const m = byPurity[p.purity];
    const sellGram = side === "buy" ? null : m?.sell_per_gram;
    const buyGram = side === "sell" ? null : m?.buy_per_gram;
    const hasSell = Number(sellGram) > 0;
    const hasBuy = Number(buyGram) > 0;
    return {
      id: makeRowId(),
      karat_label: p.label,
      purity: String(p.purity),
      rate_per_gram: hasSell ? Number(sellGram).toFixed(2) : "",
      rate_per_pavan: hasSell ? (Number(sellGram) * PAVAN_GRAMS).toFixed(2) : "",
      buy_per_gram: hasBuy ? Number(buyGram).toFixed(2) : "",
      buy_per_pavan: hasBuy ? (Number(buyGram) * PAVAN_GRAMS).toFixed(2) : "",
    };
  });
};

const suggestKaratFromPurity = (purity) => {
  const n = Number(purity);
  if (!Number.isFinite(n) || n <= 0 || n > 1000) return "";
  const exact = SL_PURITY_PRESETS.find((p) => p.purity === Math.round(n));
  if (exact) return exact.label;
  return `${Math.round((n / 1000) * 24)}K`;
};

export default function GoldRates() {
  const { request, ready } = useGoldApi();
  const { hasPermission } = usePermission();
  const { formatCurrency } = useAppSettings();
  const canManage = hasPermission(PERMISSIONS.GOLD_RATE_MANAGE);
  const canConfig = hasPermission(PERMISSIONS.GOLD_MANAGE);

  const [rates, setRates] = useState([]);
  const [marketData, setMarketData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("all");

  // Single custom rate modal
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    rate_date: today(),
    purity: "916",
    karat_label: "22K",
    rate_per_gram: "",
    rate_per_pavan: "",
    buy_per_gram: "",
    buy_per_pavan: "",
    notes: "",
  });

  // Multi-karat rate board modal (with optional CSV mode)
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkMode, setBulkMode] = useState("board"); // "board" | "csv"
  const [bulkDate, setBulkDate] = useState(today());
  const [bulkNotes, setBulkNotes] = useState("");
  const [bulkRows, setBulkRows] = useState(() => buildDefaultBoardRows());
  const [bulkSaving, setBulkSaving] = useState(false);

  // Optional CSV fallback inside bulk modal
  const [importForm, setImportForm] = useState({
    provider: "manual_import",
    auto_apply: true,
    entriesText: `${today()}, 916, 22K, 35480`,
  });

  const [reviewingId, setReviewingId] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const data = await request("/rates?limit=250");
      setRates(data.rates || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!ready) return;
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  const setRatePerGram = (val) => {
    const n = Number(val);
    setForm((prev) => ({
      ...prev,
      rate_per_gram: val,
      rate_per_pavan:
        val && Number.isFinite(n) ? (n * PAVAN_GRAMS).toFixed(2) : "",
    }));
  };

  const setRatePerPavan = (val) => {
    const n = Number(val);
    setForm((prev) => ({
      ...prev,
      rate_per_pavan: val,
      rate_per_gram:
        val && Number.isFinite(n) ? (n / PAVAN_GRAMS).toFixed(2) : "",
    }));
  };

  const setBuyPerGram = (val) => {
    const n = Number(val);
    setForm((prev) => ({
      ...prev,
      buy_per_gram: val,
      buy_per_pavan:
        val && Number.isFinite(n) ? (n * PAVAN_GRAMS).toFixed(2) : "",
    }));
  };

  const setBuyPerPavan = (val) => {
    const n = Number(val);
    setForm((prev) => ({
      ...prev,
      buy_per_pavan: val,
      buy_per_gram:
        val && Number.isFinite(n) ? (n / PAVAN_GRAMS).toFixed(2) : "",
    }));
  };

  const updateBulkRow = (id, field, value) => {
    setBulkRows((prev) =>
      prev.map((row) => {
        if (row.id !== id) return row;
        if (field === "purity") {
          return {
            ...row,
            purity: value,
            karat_label: row.karat_label || suggestKaratFromPurity(value),
          };
        }
        if (
          field === "rate_per_gram" ||
          field === "rate_per_pavan" ||
          field === "buy_per_gram" ||
          field === "buy_per_pavan"
        ) {
          const n = Number(value);
          const isPavan = field.endsWith("_per_pavan");
          const isBuy = field.startsWith("buy_");
          const paired = isBuy
            ? isPavan
              ? "buy_per_gram"
              : "buy_per_pavan"
            : isPavan
              ? "rate_per_gram"
              : "rate_per_pavan";
          return {
            ...row,
            [field]: value,
            [paired]:
              value && Number.isFinite(n)
                ? (isPavan ? n / PAVAN_GRAMS : n * PAVAN_GRAMS).toFixed(2)
                : "",
          };
        }
        return { ...row, [field]: value };
      })
    );
  };

  const fillBulkFromMarket = (side) => {
    if (!marketData?.rates?.length) {
      return toast.error("Live market rates are still loading");
    }
    const byPurity = Object.fromEntries(
      marketData.rates.map((r) => [Math.round(Number(r.purity)), r])
    );
    const sides = side === "both" ? ["buy", "sell"] : [side];
    setBulkRows((prev) =>
      prev.map((row) => {
        const pNum = Number(row.purity);
        const exact = byPurity[Math.round(pNum)];
        const base24 = byPurity[999];
        let next = row;
        for (const s of sides) {
          const perGram = exact
            ? s === "buy"
              ? exact.buy_per_gram
              : exact.sell_per_gram
            : base24 && pNum > 0 && pNum <= 1000
              ? (s === "buy" ? base24.buy_per_gram : base24.sell_per_gram) *
                (pNum / 1000)
              : null;
          if (!(Number(perGram) > 0)) continue;
          const gramKey = s === "buy" ? "buy_per_gram" : "rate_per_gram";
          const pavanKey = s === "buy" ? "buy_per_pavan" : "rate_per_pavan";
          next = {
            ...next,
            [gramKey]: Number(perGram).toFixed(2),
            [pavanKey]: (Number(perGram) * PAVAN_GRAMS).toFixed(2),
          };
        }
        return next;
      })
    );
    toast.success(
      side === "both"
        ? "Filled buying & selling rates from live market"
        : `Filled from live market ${side === "buy" ? "buying" : "selling"} rates`
    );
  };

  const addCustomBulkRow = () => {
    setBulkRows((prev) => [
      ...prev,
      {
        id: makeRowId(),
        karat_label: "",
        purity: "",
        rate_per_gram: "",
        rate_per_pavan: "",
        buy_per_gram: "",
        buy_per_pavan: "",
      },
    ]);
  };

  const filtered = useMemo(
    () =>
      rates.filter((r) => statusFilter === "all" || r.status === statusFilter),
    [rates, statusFilter]
  );

  const latestActive = useMemo(() => {
    const map = {};
    for (const r of rates) {
      if (r.status !== "active") continue;
      const k = Math.round(Number(r.purity));
      if (!map[k]) map[k] = r;
    }
    return map;
  }, [rates]);

  const submit = async (e) => {
    e.preventDefault();
    const purityNum = Number(form.purity);
    if (!Number.isFinite(purityNum) || purityNum <= 0 || purityNum > 1000) {
      return toast.error("Purity must be between 1 and 1000 (e.g. 916, 833, 750)");
    }
    if (!(Number(form.rate_per_gram) > 0) || !(Number(form.buy_per_gram) > 0)) {
      return toast.error(
        "Enter both selling and buying rates per Pavan (8g) or per Gram (1g)"
      );
    }
    setSaving(true);
    try {
      await request("/rates", {
        method: "POST",
        body: {
          rate_date: form.rate_date,
          purity: purityNum,
          karat_label:
            form.karat_label.trim() ||
            suggestKaratFromPurity(purityNum) ||
            karatLabel(purityNum),
          rate_per_gram: Number(form.rate_per_gram),
          buy_rate_per_gram: Number(form.buy_per_gram),
          notes: form.notes.trim() || null,
        },
      });
      toast.success(
        `${form.karat_label || karatLabel(purityNum)} (${purityNum}) selling & buying rates saved & active`
      );
      setOpen(false);
      setForm({
        rate_date: today(),
        purity: form.purity,
        karat_label: form.karat_label,
        rate_per_gram: "",
        rate_per_pavan: "",
        buy_per_gram: "",
        buy_per_pavan: "",
        notes: "",
      });
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const submitBulkBoard = async (e) => {
    e.preventDefault();
    const rowsWithPurity = bulkRows.filter(
      (r) =>
        Number(r.purity) > 0 &&
        Number(r.purity) <= 1000 &&
        (Number(r.rate_per_gram) > 0 || Number(r.buy_per_gram) > 0)
    );
    if (rowsWithPurity.length === 0) {
      return toast.error(
        "Enter at least one karat with valid selling & buying rates"
      );
    }
    const incomplete = rowsWithPurity.find(
      (r) => !(Number(r.rate_per_gram) > 0) || !(Number(r.buy_per_gram) > 0)
    );
    if (incomplete) {
      return toast.error(
        `Enter both selling and buying rates for ${
          incomplete.karat_label || incomplete.purity
        }`
      );
    }
    const validRows = rowsWithPurity;
    setBulkSaving(true);
    try {
      let savedCount = 0;
      for (const row of validRows) {
        const purityNum = Number(row.purity);
        await request("/rates", {
          method: "POST",
          body: {
            rate_date: bulkDate,
            purity: purityNum,
            karat_label:
              row.karat_label.trim() ||
              suggestKaratFromPurity(purityNum) ||
              karatLabel(purityNum),
            rate_per_gram: Number(row.rate_per_gram),
            buy_rate_per_gram: Number(row.buy_per_gram),
            notes: bulkNotes.trim() || null,
          },
        });
        savedCount += 1;
      }
      toast.success(
        `${savedCount} rate(s) (selling & buying) published & active for ${bulkDate}`
      );
      setBulkOpen(false);
      setBulkNotes("");
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBulkSaving(false);
    }
  };

  const submitImport = async (e) => {
    e.preventDefault();
    const lines = importForm.entriesText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const entries = [];
    for (const line of lines) {
      const parts = line.split(",").map((p) => p.trim());
      if (parts.length < 3) {
        return toast.error(
          `Invalid line: "${line}". Use: date, purity, [karat], rate/g`
        );
      }
      const [rate_date, purityStr, third, fourth] = parts;
      const karat_label = fourth !== undefined ? third : karatLabel(purityStr);
      const rateStr = fourth !== undefined ? fourth : third;
      if (!rate_date || !(Number(purityStr) > 0) || !(Number(rateStr) > 0)) {
        return toast.error(`Invalid values: "${line}"`);
      }
      entries.push({
        rate_date,
        purity: Number(purityStr),
        karat_label,
        rate_per_gram: Number(rateStr),
      });
    }
    setBulkSaving(true);
    try {
      const res = await request("/rates/import", {
        method: "POST",
        body: {
          provider: importForm.provider.trim() || "manual_import",
          auto_apply: Boolean(importForm.auto_apply),
          entries,
        },
      });
      toast.success(`${res.rates?.length || entries.length} rate(s) imported`);
      setBulkOpen(false);
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBulkSaving(false);
    }
  };

  const review = async (id, action) => {
    setReviewingId(id);
    try {
      await request(`/rates/${id}/review`, {
        method: "POST",
        body: { action },
      });
      toast.success(`Rate ${action}d`);
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setReviewingId(null);
    }
  };

  const applyMarketRate = (m) => {
    const sellGram = Number(
      m.sell_per_gram ?? (m.side !== "buy" ? m.rate_per_gram : 0)
    );
    const buyGram = Number(
      m.buy_per_gram ?? (m.side === "buy" ? m.rate_per_gram : 0)
    );
    setForm({
      rate_date: today(),
      purity: String(m.purity),
      karat_label: m.karat_label || karatLabel(m.purity),
      rate_per_gram: sellGram > 0 ? sellGram.toFixed(2) : "",
      rate_per_pavan:
        sellGram > 0 ? (sellGram * PAVAN_GRAMS).toFixed(2) : "",
      buy_per_gram: buyGram > 0 ? buyGram.toFixed(2) : "",
      buy_per_pavan: buyGram > 0 ? (buyGram * PAVAN_GRAMS).toFixed(2) : "",
      notes: "From live market (buy & sell)",
    });
    setOpen(true);
  };

  const openBulkBoard = () => {
    setBulkMode("board");
    setBulkDate(today());
    setBulkRows(buildDefaultBoardRows(marketData, null));
    setBulkOpen(true);
  };

  const columns = useMemo(
    () => [
      {
        accessorKey: "rate_date",
        header: "Date",
        size: 180,
        cell: ({ row }) => (
          <div className="flex flex-col min-w-0">
            <span className="text-xs tabular-nums whitespace-nowrap">
              {row.original.rate_date}
            </span>
            {row.original.notes && (
              <span className="text-[11px] text-muted-foreground truncate">
                {row.original.notes}
              </span>
            )}
          </div>
        ),
      },
      {
        accessorKey: "purity",
        header: "Karat / Purity",
        size: 130,
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            <Badge variant="secondary" className="font-bold text-[11px]">
              {row.original.karat_label || karatLabel(row.original.purity)}
            </Badge>
            <span className="text-xs text-muted-foreground tabular-nums">
              {row.original.purity}
            </span>
          </div>
        ),
      },
      {
        id: "rate_per_pavan",
        size: 170,
        header: () => <div className="w-full text-right">Selling · Pavan (8g)</div>,
        cell: ({ row }) => (
          <div className="text-right font-semibold text-foreground tabular-nums">
            {formatCurrency(Number(row.original.rate_per_gram) * PAVAN_GRAMS)}
          </div>
        ),
      },
      {
        accessorKey: "rate_per_gram",
        size: 140,
        header: () => <div className="w-full text-right">Selling · Gram (1g)</div>,
        cell: ({ row }) => (
          <div className="text-right text-muted-foreground tabular-nums">
            {formatCurrency(row.original.rate_per_gram)}
          </div>
        ),
      },
      {
        id: "buy_rate_per_gram",
        size: 160,
        header: () => <div className="w-full text-right">Buying (1g · 8g)</div>,
        cell: ({ row }) => {
          const hasBuy = Number(row.original.buy_rate_per_gram) > 0;
          const buy = hasBuy
            ? Number(row.original.buy_rate_per_gram)
            : Number(row.original.rate_per_gram);
          return (
            <div className="text-right tabular-nums">
              <div
                className={cn(
                  "font-semibold",
                  hasBuy
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-muted-foreground"
                )}
              >
                {formatCurrency(buy)}
              </div>
              <div className="text-[11px] text-muted-foreground">
                {formatCurrency(buy * PAVAN_GRAMS)} / 8g
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: "source",
        header: "Source",
        size: 130,
        cell: ({ row }) => (
          <span className="capitalize text-xs text-muted-foreground truncate block">
            {row.original.source}
            {row.original.provider ? ` (${row.original.provider})` : ""}
          </span>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        size: 110,
        cell: ({ row }) => (
          <Badge
            variant="outline"
            className={cn(
              "capitalize text-[11px]",
              STATUS_BADGE[row.original.status] || ""
            )}
          >
            {row.original.status}
          </Badge>
        ),
      },
      ...(canManage
        ? [
            {
              id: "actions",
              size: 185,
              header: () => <div className="w-full text-right">Review</div>,
              cell: ({ row }) =>
                row.original.status === "pending" ? (
                  <div className="flex justify-end gap-1">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={reviewingId === row.original.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        review(row.original.id, "approve");
                      }}
                    >
                      <Check className="h-3.5 w-3.5 mr-1" /> Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={reviewingId === row.original.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        review(row.original.id, "reject");
                      }}
                    >
                      <X className="h-3.5 w-3.5 mr-1" /> Reject
                    </Button>
                  </div>
                ) : (
                  <div className="text-right text-muted-foreground text-xs">
                    —
                  </div>
                ),
            },
          ]
        : []),
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [formatCurrency, canManage, reviewingId]
  );

  // Show active shop rates across all standard + any custom active purities
  const activeSummaryPurities = useMemo(() => {
    const base = [999, 916, 875, 750];
    const extras = Object.keys(latestActive)
      .map(Number)
      .filter((p) => !base.includes(p))
      .sort((a, b) => b - a);
    return [...base, ...extras];
  }, [latestActive]);

  const statCards = (
    <div className="flex flex-col gap-4">
      <GoldLiveMarketBoard
        onLoaded={setMarketData}
        onApplyRate={canManage ? applyMarketRate : undefined}
      />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {activeSummaryPurities.map((purity) => {
          const r = latestActive[purity];
          const gradient =
            purity === 999
              ? "from-amber-500 to-yellow-400"
              : purity === 916
                ? "from-emerald-500 to-teal-400"
                : purity === 875
                  ? "from-orange-500 to-amber-400"
                  : purity === 750
                    ? "from-rose-500 to-pink-400"
                    : "from-indigo-500 to-blue-400";
          return (
            <div
              key={purity}
              className="bg-card rounded-xl p-5 border border-border shadow-xs flex items-center gap-4"
            >
              <div
                className={cn(
                  "p-3 rounded-lg bg-gradient-to-br text-white shadow-sm shrink-0",
                  gradient
                )}
              >
                <TrendingUp className="w-5 h-5" />
              </div>
              <div className="flex flex-col min-w-0">
                <p className="text-[12px] font-medium text-muted-foreground uppercase tracking-wider truncate">
                  Shop {r?.karat_label || karatLabel(purity)} ({purity})
                </p>
                <h3 className="text-xl font-bold text-foreground tabular-nums leading-tight mt-0.5 truncate">
                  {r
                    ? formatCurrency(Number(r.rate_per_gram) * PAVAN_GRAMS)
                    : "—"}
                </h3>
                <p className="text-[11px] text-muted-foreground tabular-nums mt-0.5">
                  {r
                    ? `Sell ${formatCurrency(r.rate_per_gram)}/g · Buy ${formatCurrency(
                        Number(r.buy_rate_per_gram) > 0
                          ? r.buy_rate_per_gram
                          : r.rate_per_gram
                      )}/g`
                    : "No active shop rate"}
                </p>
                {r && (
                  <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium tabular-nums">
                    Buy {formatCurrency(
                      (Number(r.buy_rate_per_gram) > 0
                        ? Number(r.buy_rate_per_gram)
                        : Number(r.rate_per_gram)) * PAVAN_GRAMS
                    )} / 8g
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <>
      <ResourceManagementLayout
        headerTitle="Gold Rates (தங்க விலை)"
        data={filtered}
        columns={columns}
        isLoading={loading}
        storageKey="gold_rates_table_v1"
        exportFileName="gold-rates"
        searchColumn="rate_date"
        searchPlaceholder="Search by date…"
        statCardsComponent={statCards}
        addButtonLabel={canManage ? "Set Custom Rate" : undefined}
        onAddClick={canManage ? () => setOpen(true) : undefined}
        filterComponents={
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-36 h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="superseded">Superseded</SelectItem>
              <SelectItem value="rejected">Rejected</SelectItem>
            </SelectContent>
          </Select>
        }
        extraActions={
          <div className="flex items-center gap-2">
            {canManage && (
              <Button variant="outline" size="sm" onClick={openBulkBoard}>
                <Layers className="h-4 w-4 mr-1.5" /> Set Multiple
              </Button>
            )}
            {canConfig && (
              <Button
                variant="outline"
                size="icon"
                className="h-9 w-9"
                asChild
                title="Gold Settings"
              >
                <Link href="/gold/settings">
                  <Settings className="h-4 w-4" />
                </Link>
              </Button>
            )}
          </div>
        }
      />

      {/* Single Custom Rate Modal — any karat, any purity, any date */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="w-[95vw] sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Set Shop Gold Rate (தினசரி விலை)</DialogTitle>
            <DialogDescription>
              Pick a preset or enter any custom karat and purity (1–1000). Saves both selling and buying rates active immediately for POS, buybacks, and locks.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submit} className="grid gap-4 mt-1">
            <div className="grid gap-1.5">
              <Label htmlFor="r_date">Rate Date</Label>
              <Input
                id="r_date"
                type="date"
                value={form.rate_date}
                onChange={(e) =>
                  setForm({ ...form, rate_date: e.target.value })
                }
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label>Quick Presets</Label>
              <div className="grid grid-cols-5 gap-1.5">
                {SL_PURITY_PRESETS.map((p) => {
                  const selected = Number(form.purity) === p.purity;
                  return (
                    <button
                      type="button"
                      key={p.purity}
                      onClick={() =>
                        setForm({
                          ...form,
                          purity: String(p.purity),
                          karat_label: p.label,
                        })
                      }
                      className={cn(
                        "py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer",
                        selected
                          ? "bg-amber-500 text-white border-amber-500"
                          : "bg-muted/40 text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {p.label}
                      <span className="block text-[10px] font-normal opacity-80">
                        {p.purity}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="r_karat">Karat Label (custom OK)</Label>
                <Input
                  id="r_karat"
                  placeholder="e.g. 22K, 20K, 9K"
                  value={form.karat_label}
                  onChange={(e) =>
                    setForm({ ...form, karat_label: e.target.value })
                  }
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="r_purity">Purity (1–1000)</Label>
                <Input
                  id="r_purity"
                  type="number"
                  step="0.1"
                  min="1"
                  max="1000"
                  placeholder="e.g. 916, 833, 375"
                  value={form.purity}
                  onChange={(e) => {
                    const next = e.target.value;
                    setForm((prev) => ({
                      ...prev,
                      purity: next,
                      karat_label:
                        suggestKaratFromPurity(next) || prev.karat_label,
                    }));
                  }}
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-amber-500" />
                <Label className="text-amber-600 dark:text-amber-400">
                  SELLING RATE
                </Label>
                <span className="text-[11px] text-muted-foreground">
                  charged to customers
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-1.5">
                  <Label htmlFor="r_pavan">Sell per Pavan (பவுன் / 8g)</Label>
                  <Input
                    id="r_pavan"
                    type="number"
                    min="0.01"
                    step="0.01"
                    className="h-11 font-semibold tabular-nums"
                    placeholder="e.g. 285000"
                    value={form.rate_per_pavan}
                    onChange={(e) => setRatePerPavan(e.target.value)}
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="r_gram">Sell per Gram (1g)</Label>
                  <Input
                    id="r_gram"
                    type="number"
                    min="0.01"
                    step="0.01"
                    className="h-11 font-semibold tabular-nums"
                    placeholder="e.g. 35625"
                    value={form.rate_per_gram}
                    onChange={(e) => setRatePerGram(e.target.value)}
                    required
                  />
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                <Label className="text-emerald-600 dark:text-emerald-400">
                  BUYING RATE
                </Label>
                <span className="text-[11px] text-muted-foreground">
                  paid for old gold
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-1.5">
                  <Label htmlFor="r_buy_pavan">Buy per Pavan (பவுன் / 8g)</Label>
                  <Input
                    id="r_buy_pavan"
                    type="number"
                    min="0.01"
                    step="0.01"
                    className="h-11 font-semibold tabular-nums"
                    placeholder="e.g. 280000"
                    value={form.buy_per_pavan}
                    onChange={(e) => setBuyPerPavan(e.target.value)}
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="r_buy_gram">Buy per Gram (1g)</Label>
                  <Input
                    id="r_buy_gram"
                    type="number"
                    min="0.01"
                    step="0.01"
                    className="h-11 font-semibold tabular-nums"
                    placeholder="e.g. 35000"
                    value={form.buy_per_gram}
                    onChange={(e) => setBuyPerGram(e.target.value)}
                    required
                  />
                </div>
              </div>
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="r_notes">Notes (optional)</Label>
              <Input
                id="r_notes"
                placeholder="e.g. Morning Sea Street rate, mid-day update"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={saving}
                className="bg-amber-500 hover:bg-amber-600 text-white font-semibold"
              >
                {saving ? "Saving…" : "Save Active Rate"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Set Multiple Rates / Board Editor (with optional CSV paste tab) */}
      <Dialog open={bulkOpen} onOpenChange={setBulkOpen}>
        <DialogContent className="w-[95vw] sm:max-w-5xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex items-center justify-between gap-3 pr-6">
              <div>
                <DialogTitle>Set Multiple Karat Rates</DialogTitle>
                <DialogDescription>
                  Publish all standard or custom karats together — no CSV needed.
                </DialogDescription>
              </div>
              <div className="inline-flex items-center rounded-lg border border-border bg-muted/40 p-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setBulkMode("board")}
                  className={cn(
                    "px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer",
                    bulkMode === "board"
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  Rate Board
                </button>
                <button
                  type="button"
                  onClick={() => setBulkMode("csv")}
                  className={cn(
                    "px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer flex items-center gap-1",
                    bulkMode === "csv"
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Upload className="h-3 w-3" /> CSV
                </button>
              </div>
            </div>
          </DialogHeader>

          {bulkMode === "board" ? (
            <form onSubmit={submitBulkBoard} className="grid gap-4 mt-1">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div className="grid gap-1.5 w-full sm:w-44">
                  <Label htmlFor="b_date">Rate Date</Label>
                  <Input
                    id="b_date"
                    type="date"
                    value={bulkDate}
                    onChange={(e) => setBulkDate(e.target.value)}
                    required
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => fillBulkFromMarket("both")}
                  >
                    Fill Both
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="border-emerald-500/40 text-emerald-700 dark:text-emerald-300"
                    onClick={() => fillBulkFromMarket("buy")}
                  >
                    Fill Buy
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="border-amber-500/40 text-amber-700 dark:text-amber-300"
                    onClick={() => fillBulkFromMarket("sell")}
                  >
                    Fill Sell
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={addCustomBulkRow}
                  >
                    <Plus className="h-3.5 w-3.5 mr-1" /> Add Custom Karat
                  </Button>
                </div>
              </div>

              <div className="rounded-lg border border-border overflow-x-auto">
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-border bg-muted/40 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                      <th className="py-2.5 px-3 text-left w-24">Karat</th>
                      <th className="py-2.5 px-3 text-left w-24">Purity</th>
                      <th className="py-2.5 px-3 text-right text-amber-600 dark:text-amber-400">
                        Sell · Pavan
                      </th>
                      <th className="py-2.5 px-3 text-right text-amber-600 dark:text-amber-400">
                        Sell · Gram
                      </th>
                      <th className="py-2.5 px-3 text-right text-emerald-600 dark:text-emerald-400">
                        Buy · Pavan
                      </th>
                      <th className="py-2.5 px-3 text-right text-emerald-600 dark:text-emerald-400">
                        Buy · Gram
                      </th>
                      <th className="py-2.5 px-2 w-10" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {bulkRows.map((row) => (
                      <tr key={row.id} className="hover:bg-muted/20">
                        <td className="py-2 px-3">
                          <Input
                            placeholder="20K"
                            className="h-9 text-xs font-semibold"
                            value={row.karat_label}
                            onChange={(e) =>
                              updateBulkRow(row.id, "karat_label", e.target.value)
                            }
                          />
                        </td>
                        <td className="py-2 px-3">
                          <Input
                            type="number"
                            step="0.1"
                            min="1"
                            max="1000"
                            placeholder="833"
                            className="h-9 text-xs tabular-nums"
                            value={row.purity}
                            onChange={(e) =>
                              updateBulkRow(row.id, "purity", e.target.value)
                            }
                          />
                        </td>
                        <td className="py-2 px-3">
                          <Input
                            type="number"
                            step="0.01"
                            min="0"
                            placeholder="0.00"
                            className="h-9 text-xs text-right tabular-nums"
                            value={row.rate_per_pavan}
                            onChange={(e) =>
                              updateBulkRow(
                                row.id,
                                "rate_per_pavan",
                                e.target.value
                              )
                            }
                          />
                        </td>
                        <td className="py-2 px-3">
                          <Input
                            type="number"
                            step="0.01"
                            min="0"
                            placeholder="0.00"
                            className="h-9 text-xs text-right tabular-nums"
                            value={row.rate_per_gram}
                            onChange={(e) =>
                              updateBulkRow(row.id, "rate_per_gram", e.target.value)
                            }
                          />
                        </td>
                        <td className="py-2 px-3">
                          <Input
                            type="number"
                            step="0.01"
                            min="0"
                            placeholder="0.00"
                            className="h-9 text-xs text-right tabular-nums"
                            value={row.buy_per_pavan}
                            onChange={(e) =>
                              updateBulkRow(row.id, "buy_per_pavan", e.target.value)
                            }
                          />
                        </td>
                        <td className="py-2 px-3">
                          <Input
                            type="number"
                            step="0.01"
                            min="0"
                            placeholder="0.00"
                            className="h-9 text-xs text-right tabular-nums"
                            value={row.buy_per_gram}
                            onChange={(e) =>
                              updateBulkRow(row.id, "buy_per_gram", e.target.value)
                            }
                          />
                        </td>
                        <td className="py-2 px-2 text-center">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-destructive"
                            onClick={() =>
                              setBulkRows((prev) =>
                                prev.filter((r) => r.id !== row.id)
                              )
                            }
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="b_notes">Notes (optional)</Label>
                <Input
                  id="b_notes"
                  placeholder="e.g. Morning Colombo rate board"
                  value={bulkNotes}
                  onChange={(e) => setBulkNotes(e.target.value)}
                />
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <p className="text-[11px] text-muted-foreground">
                  Blank rows are skipped. Each karat needs both selling &amp; buying rates. Existing same-day rates for the same purity are superseded safely.
                </p>
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setBulkOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={bulkSaving}
                    className="bg-amber-500 hover:bg-amber-600 text-white font-semibold"
                  >
                    {bulkSaving ? "Publishing…" : "Publish All Rates"}
                  </Button>
                </div>
              </div>
            </form>
          ) : (
            <form onSubmit={submitImport} className="grid gap-4 mt-1">
              <div className="grid gap-1.5">
                <Label htmlFor="imp_prov">Provider</Label>
                <Input
                  id="imp_prov"
                  value={importForm.provider}
                  onChange={(e) =>
                    setImportForm({ ...importForm, provider: e.target.value })
                  }
                  required
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="imp_lines">
                  Date, Purity, Karat, Rate per Gram
                </Label>
                <textarea
                  id="imp_lines"
                  rows={5}
                  className="w-full rounded-md border bg-background px-3 py-2 text-xs font-mono"
                  value={importForm.entriesText}
                  onChange={(e) =>
                    setImportForm({
                      ...importForm,
                      entriesText: e.target.value,
                    })
                  }
                  required
                />
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  id="imp_auto"
                  checked={importForm.auto_apply}
                  onCheckedChange={(v) =>
                    setImportForm({ ...importForm, auto_apply: v })
                  }
                />
                <Label htmlFor="imp_auto" className="text-xs cursor-pointer">
                  Auto-apply immediately (skip review)
                </Label>
              </div>
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setBulkOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={bulkSaving}>
                  {bulkSaving ? "Importing…" : "Import Rates"}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
