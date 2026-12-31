"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { History, Plus, Scale, Tag as TagIcon, Wallet } from "lucide-react";
import { ResourceManagementLayout } from "@/components/general/resource-management-layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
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
  formatGrams,
  formatDualWeight,
  formatPavan,
  gramsToPavan,
  pavanToGrams,
  calcFineWeight,
  calcValueOfFineGram,
  SL_PURITY_PRESETS,
  karatLabel,
} from "./gold-api";

const TAG_STATUS = {
  available: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  reserved: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
  sold: "bg-muted text-muted-foreground border-border",
  melted: "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30",
};

const EMPTY_OPENING = {
  txn_date: today(),
  gross_weight: "",
  gross_pavan: "",
  stone_weight: "0",
  purity: "916",
  valuation_mode: "rate", // "rate" | "custom"
  total_value: "",
  notes: "Opening vault balance (ஆரம்ப இருப்பு)",
};

const EMPTY_TAG = {
  tag_code: "",
  description: "",
  huid: "",
  gross_weight: "",
  gross_pavan: "",
  stone_weight: "0",
  purity: "916",
  wastage_pct: "0",
  making_charge_type: "flat",
  making_charge_value: "0",
  add_to_vault: false,
  notes: "",
};

const JEWELRY_QUICK_TYPES = [
  "Chain",
  "Bangle",
  "Ring",
  "Earring",
  "Necklace",
  "Thali",
  "Bracelet",
  "Coin",
];

export default function GoldStockHub({ defaultTab = "vault" }) {
  const { request, branchId, ready } = useGoldApi();
  const { hasPermission } = usePermission();
  const { formatCurrency } = useAppSettings();
  const canManage = hasPermission(PERMISSIONS.GOLD_MANAGE);

  const [tab, setTab] = useState(defaultTab); // 'vault' | 'tags'
  const [balance, setBalance] = useState(null);
  const [entries, setEntries] = useState([]);
  const [tags, setTags] = useState([]);
  const [loading, setLoading] = useState(true);
  const [branchScope, setBranchScope] = useState("all");
  const [tagStatus, setTagStatus] = useState("all");

  const [openingOpen, setOpeningOpen] = useState(false);
  const [tagOpen, setTagOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [openingForm, setOpeningForm] = useState(EMPTY_OPENING);
  const [openingRate, setOpeningRate] = useState(null);
  const [tagForm, setTagForm] = useState(EMPTY_TAG);
  const [tagRate, setTagRate] = useState(null);

  // Preview active shop rate for the selected tag purity
  useEffect(() => {
    if (!tagOpen || !ready) return;
    const p = Number(tagForm.purity);
    if (!(p > 0 && p <= 1000)) {
      setTagRate(null);
      return;
    }
    let alive = true;
    request(`/rates/current?purity=${p}`)
      .then((r) => {
        if (alive) setTagRate(r);
      })
      .catch(() => {
        if (alive) setTagRate(null);
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tagOpen, tagForm.purity, ready]);

  const tagPreview = useMemo(() => {
    const gross = Math.max(0, Number(tagForm.gross_weight) || 0);
    const stone = Math.max(0, Number(tagForm.stone_weight) || 0);
    const netGold = Math.max(0, gross - stone);
    const purity = Number(tagForm.purity) || 0;
    const fine = purity > 0 && purity <= 1000 ? calcFineWeight(netGold, purity) : 0;
    const metalVal =
      tagRate && fine > 0
        ? fine * calcValueOfFineGram(tagRate.rate_per_gram, tagRate.purity)
        : 0;
    const wastageVal = metalVal * ((Number(tagForm.wastage_pct) || 0) / 100);
    const mcRaw = Math.max(0, Number(tagForm.making_charge_value) || 0);
    const makingVal =
      tagForm.making_charge_type === "per_gram"
        ? mcRaw * netGold
        : tagForm.making_charge_type === "percent"
          ? metalVal * (mcRaw / 100)
          : mcRaw;
    const estPrice = metalVal + wastageVal + makingVal;
    const stoneInvalid = gross > 0 && stone >= gross;
    return { gross, stone, netGold, fine, metalVal, wastageVal, makingVal, estPrice, stoneInvalid };
  }, [tagForm, tagRate]);

  const generateTagCode = () => {
    let maxNum = 0;
    for (const t of tags) {
      const m = String(t.tag_code || "").match(/^TAG-(\d+)$/i);
      if (m) maxNum = Math.max(maxNum, Number(m[1]));
    }
    const next = `TAG-${String(maxNum + 1).padStart(4, "0")}`;
    setTagForm((prev) => ({ ...prev, tag_code: next }));
  };

  // Preview active shop rate for the selected opening purity
  useEffect(() => {
    if (!openingOpen || !ready) return;
    const p = Number(openingForm.purity);
    if (!(p > 0 && p <= 1000)) {
      setOpeningRate(null);
      return;
    }
    let alive = true;
    request(`/rates/current?purity=${p}`)
      .then((r) => {
        if (alive) setOpeningRate(r);
      })
      .catch(() => {
        if (alive) setOpeningRate(null);
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openingOpen, openingForm.purity, ready]);

  const openingPreview = useMemo(() => {
    const gross = Math.max(0, Number(openingForm.gross_weight) || 0);
    const stone = Math.max(0, Number(openingForm.stone_weight) || 0);
    const netGold = Math.max(0, gross - stone);
    const purity = Number(openingForm.purity) || 0;
    const fine = purity > 0 && purity <= 1000 ? calcFineWeight(netGold, purity) : 0;
    const rateVal =
      openingRate && fine > 0
        ? fine * calcValueOfFineGram(openingRate.rate_per_gram, openingRate.purity)
        : 0;
    const customVal = Math.max(0, Number(openingForm.total_value) || 0);
    const estValue =
      openingForm.valuation_mode === "custom" ? customVal : rateVal;
    const stoneInvalid = gross > 0 && stone >= gross;
    return { gross, stone, netGold, fine, rateVal, estValue, stoneInvalid };
  }, [openingForm, openingRate]);

  const load = async (scope = branchScope) => {
    setLoading(true);
    try {
      const bq = scope === "branch" && branchId ? `branch_id=${branchId}` : "";
      const [bal, led, tagRes] = await Promise.all([
        request(`/ledger/balance${bq ? `?${bq}` : ""}`),
        request(`/ledger?limit=200${bq ? `&${bq}` : ""}`),
        request(`/tags?limit=200${bq ? `&${bq}` : ""}`),
      ]);
      setBalance(bal);
      setEntries(led.entries || []);
      setTags(tagRes.tags || []);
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

  const filteredTags = useMemo(
    () => tags.filter((t) => tagStatus === "all" || t.status === tagStatus),
    [tags, tagStatus]
  );

  const syncOpeningWeight = (field, val) => {
    const n = Number(val);
    if (field === "g") {
      setOpeningForm((p) => ({
        ...p,
        gross_weight: val,
        gross_pavan: val && Number.isFinite(n) ? gramsToPavan(n).toFixed(3) : "",
      }));
    } else {
      setOpeningForm((p) => ({
        ...p,
        gross_pavan: val,
        gross_weight: val && Number.isFinite(n) ? pavanToGrams(n).toFixed(3) : "",
      }));
    }
  };

  const syncTagWeight = (field, val) => {
    const n = Number(val);
    if (field === "g") {
      setTagForm((p) => ({
        ...p,
        gross_weight: val,
        gross_pavan: val && Number.isFinite(n) ? gramsToPavan(n).toFixed(3) : "",
      }));
    } else {
      setTagForm((p) => ({
        ...p,
        gross_pavan: val,
        gross_weight: val && Number.isFinite(n) ? pavanToGrams(n).toFixed(3) : "",
      }));
    }
  };

  const submitOpening = async (e) => {
    e.preventDefault();
    if (!branchId) return toast.error("No branch selected");
    if (!(Number(openingForm.gross_weight) > 0)) return toast.error("Enter weight > 0");
    if (openingPreview.stoneInvalid) {
      return toast.error("Stone weight must be less than gross weight");
    }
    const p = Number(openingForm.purity);
    if (!Number.isFinite(p) || p <= 0 || p > 1000) {
      return toast.error("Purity must be between 1 and 1000");
    }
    if (openingForm.valuation_mode === "custom" && !(Number(openingForm.total_value) > 0)) {
      return toast.error("Enter a custom total cost value");
    }
    setSaving(true);
    try {
      await request("/ledger/opening", {
        method: "POST",
        body: {
          branch_id: branchId,
          txn_date: openingForm.txn_date || undefined,
          gross_weight: Number(openingForm.gross_weight),
          stone_weight: Number(openingForm.stone_weight) || 0,
          purity: p,
          ...(openingForm.valuation_mode === "custom" && Number(openingForm.total_value) > 0
            ? { total_value: Number(openingForm.total_value) }
            : {}),
          notes: openingForm.notes || "Opening gold balance",
        },
      });
      toast.success("Opening gold balance added to vault");
      setOpeningOpen(false);
      setOpeningForm({ ...EMPTY_OPENING, txn_date: today() });
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const submitTag = async (e) => {
    e.preventDefault();
    if (!branchId) return toast.error("No branch selected");
    if (!tagForm.tag_code.trim() || !tagForm.description.trim()) {
      return toast.error("Tag code and description are required");
    }
    if (tagPreview.stoneInvalid) {
      return toast.error("Stone weight must be less than gross weight");
    }
    const p = Number(tagForm.purity);
    if (!Number.isFinite(p) || p <= 0 || p > 1000) {
      return toast.error("Purity must be between 1 and 1000");
    }
    setSaving(true);
    try {
      const res = await request("/tags", {
        method: "POST",
        body: {
          branch_id: branchId,
          tag_code: tagForm.tag_code.trim(),
          description: tagForm.description.trim(),
          ...(tagForm.huid ? { huid: tagForm.huid.trim() } : {}),
          gross_weight: Number(tagForm.gross_weight),
          stone_weight: Number(tagForm.stone_weight) || 0,
          purity: p,
          wastage_pct: Number(tagForm.wastage_pct) || 0,
          making_charge_type: tagForm.making_charge_type,
          making_charge_value: Number(tagForm.making_charge_value) || 0,
          add_to_vault: Boolean(tagForm.add_to_vault),
          ...(tagForm.notes.trim() ? { notes: tagForm.notes.trim() } : {}),
        },
      });
      toast.success(`Tag ${res.tag.tag_code} added`);
      setTagOpen(false);
      setTagForm({ ...EMPTY_TAG, purity: String(p) });
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const ledgerColumns = useMemo(
    () => [
      {
        accessorKey: "txn_date",
        header: "Date",
        size: 115,
        cell: ({ row }) => (
          <span className="text-xs tabular-nums whitespace-nowrap text-muted-foreground">
            {String(row.original.txn_date).slice(0, 10)}
          </span>
        ),
      },
      {
        accessorKey: "txn_type",
        header: "Type",
        size: 115,
        cell: ({ row }) => (
          <Badge variant="outline" className="capitalize text-[11px]">
            {String(row.original.txn_type).replace("_", " ")}
          </Badge>
        ),
      },
      {
        accessorKey: "weight_delta",
        size: 165,
        header: () => <div className="w-full text-right">Metal Δ (g · Pavan)</div>,
        cell: ({ row }) => {
          const w = Number(row.original.weight_delta);
          const sp = row.original.source_purity;
          const gw = row.original.gross_weight;
          return (
            <div className={cn("text-right font-semibold tabular-nums text-xs", w < 0 ? "text-rose-600" : "text-emerald-600")}>
              {w >= 0 ? "+" : ""}
              {formatGrams(w)}
              <span className="block text-[10px] font-normal opacity-80">
                {formatPavan(w)}
                {sp ? ` · ${karatLabel(sp)}` : ""}
                {gw ? ` (${formatGrams(gw)} gross)` : ""}
              </span>
            </div>
          );
        },
      },
      {
        accessorKey: "value_delta",
        size: 150,
        header: () => <div className="w-full text-right">Value Δ</div>,
        cell: ({ row }) => (
          <div className="text-right tabular-nums text-xs">
            {formatCurrency(row.original.value_delta)}
          </div>
        ),
      },
      {
        accessorKey: "balance_weight_after",
        size: 185,
        header: () => <div className="w-full text-right">Balance (Fine)</div>,
        cell: ({ row }) => {
          const balVal =
            branchScope === "branch" && row.original.branch_balance_weight_after !== undefined
              ? row.original.branch_balance_weight_after
              : row.original.balance_weight_after;
          return balVal !== null ? (
            <div className="text-right text-xs font-medium tabular-nums whitespace-nowrap">
              {formatDualWeight(balVal)}
            </div>
          ) : (
            <div className="text-right text-xs">—</div>
          );
        },
      },
      {
        accessorKey: "notes",
        header: "Notes",
        size: 260,
        minSize: 200,
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground block truncate" title={row.original.notes || ""}>
            {row.original.notes || "—"}
          </span>
        ),
      },
    ],
    [formatCurrency, branchScope]
  );

  const tagColumns = useMemo(
    () => [
      {
        accessorKey: "tag_code",
        header: "Tag #",
        size: 130,
        cell: ({ row }) => (
          <span className="font-semibold text-xs tabular-nums text-amber-700 dark:text-amber-300">
            {row.original.tag_code}
          </span>
        ),
      },
      {
        accessorKey: "description",
        header: "Item Description",
        size: 260,
        minSize: 180,
        cell: ({ row }) => (
          <div className="min-w-0">
            <p className="font-medium text-xs truncate">{row.original.description}</p>
            {row.original.huid && (
              <p className="text-[10px] text-muted-foreground">HUID: {row.original.huid}</p>
            )}
          </div>
        ),
      },
      {
        accessorKey: "purity",
        header: "Purity",
        size: 115,
        cell: ({ row }) => (
          <Badge variant="secondary" className="text-[11px]">
            {karatLabel(row.original.purity)} ({row.original.purity})
          </Badge>
        ),
      },
      {
        accessorKey: "gross_weight",
        size: 120,
        header: () => <div className="w-full text-right">Gross</div>,
        cell: ({ row }) => (
          <div className="text-right text-xs tabular-nums">
            {formatGrams(row.original.gross_weight)}
          </div>
        ),
      },
      {
        accessorKey: "net_gold_weight",
        size: 165,
        header: () => <div className="w-full text-right">Net Gold (g · Pavan)</div>,
        cell: ({ row }) => (
          <div className="text-right text-xs font-bold tabular-nums">
            {formatGrams(row.original.net_gold_weight)}
            <span className="block text-[10px] font-normal text-muted-foreground">
              {formatPavan(row.original.net_gold_weight)}
            </span>
          </div>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        size: 110,
        cell: ({ row }) => (
          <Badge variant="outline" className={cn("capitalize text-[11px]", TAG_STATUS[row.original.status] || "")}>
            {row.original.status}
          </Badge>
        ),
      },
    ],
    []
  );

  const availTags = tags.filter((t) => t.status === "available").length;

  const statCards = (
    <div className="space-y-3">
      <div className="inline-flex rounded-xl border bg-muted/40 p-1">
        <button
          type="button"
          onClick={() => setTab("vault")}
          className={cn(
            "px-4 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors",
            tab === "vault" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"
          )}
        >
          <History className="h-3.5 w-3.5" /> Vault &amp; Ledger (இருப்பு)
        </button>
        <button
          type="button"
          onClick={() => setTab("tags")}
          className={cn(
            "px-4 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors",
            tab === "tags" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"
          )}
        >
          <TagIcon className="h-3.5 w-3.5" /> Tagged Pieces ({availTags} avail.)
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {[
          {
            label: "Raw Gold (Untagged)",
            value: balance ? formatGrams(balance.raw_weight ?? balance.weight) : "—",
            sub: balance ? formatPavan(balance.raw_weight ?? balance.weight) : "Safe / scrap",
            icon: Scale,
            gradient: "from-amber-500 to-orange-400",
          },
          {
            label: "Tagged Stock",
            value: balance ? formatGrams(balance.tagged_weight ?? 0) : "—",
            sub: `${availTags} available pieces`,
            icon: TagIcon,
            gradient: "from-indigo-500 to-blue-400",
          },
          {
            label: "Total Gold Owned",
            value: balance ? formatGrams(balance.weight) : "—",
            sub: balance ? formatPavan(balance.weight) : "Raw + Tagged",
            icon: Scale,
            gradient: "from-emerald-500 to-teal-400",
          },
          {
            label: "Vault Value (Avg Cost)",
            value: balance ? formatCurrency(balance.value) : "—",
            sub: branchScope === "branch" ? "Current branch" : "All branches",
            icon: Wallet,
            gradient: "from-slate-600 to-slate-500",
          },
        ].map((card) => (
          <div
            key={card.label}
            className="bg-card rounded-xl p-5 border border-border shadow-xs flex items-center gap-4"
          >
            <div
              className={cn(
                "p-3 rounded-lg bg-gradient-to-br text-white shadow-sm shrink-0",
                card.gradient
              )}
            >
              <card.icon className="w-5 h-5" />
            </div>
            <div className="flex flex-col min-w-0">
              <p className="text-[12px] font-medium text-muted-foreground uppercase tracking-wider truncate">
                {card.label}
              </p>
              <h3 className="text-xl sm:text-2xl font-bold text-foreground tabular-nums leading-tight mt-0.5 truncate">
                {card.value}
              </h3>
              <p className="text-[11px] text-muted-foreground tabular-nums truncate mt-0.5">
                {card.sub}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <>
      {tab === "vault" ? (
        <ResourceManagementLayout
          headerTitle="Gold Stock (தங்க இருப்பு)"
          data={entries}
          columns={ledgerColumns}
          isLoading={loading}
          storageKey="gold_ledger_table_v1"
          exportFileName="gold-vault-ledger"
          searchColumn="notes"
          searchPlaceholder="Search notes…"
          statCardsComponent={statCards}
          addButtonLabel={canManage ? "Opening Balance" : undefined}
          onAddClick={canManage ? () => setOpeningOpen(true) : undefined}
          filterComponents={
            branchId ? (
              <Select
                value={branchScope}
                onValueChange={(v) => {
                  setBranchScope(v);
                  load(v);
                }}
              >
                <SelectTrigger className="w-36 h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All branches</SelectItem>
                  <SelectItem value="branch">Current branch</SelectItem>
                </SelectContent>
              </Select>
            ) : null
          }
          extraActions={
            canManage ? (
              <Button variant="outline" size="sm" onClick={() => setTagOpen(true)}>
                <Plus className="h-4 w-4 mr-1.5" /> Add Tag
              </Button>
            ) : null
          }
        />
      ) : (
        <ResourceManagementLayout
          headerTitle="Gold Stock (தங்க இருப்பு)"
          data={filteredTags}
          columns={tagColumns}
          isLoading={loading}
          storageKey="gold_tags_table_v1"
          exportFileName="gold-tags"
          searchColumn="description"
          searchPlaceholder="Search tags…"
          statCardsComponent={statCards}
          addButtonLabel={canManage ? "Add Tag" : undefined}
          onAddClick={canManage ? () => setTagOpen(true) : undefined}
          filterComponents={
            <Select value={tagStatus} onValueChange={setTagStatus}>
              <SelectTrigger className="w-36 h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="available">Available</SelectItem>
                <SelectItem value="sold">Sold</SelectItem>
                <SelectItem value="reserved">Reserved</SelectItem>
                <SelectItem value="melted">Melted</SelectItem>
              </SelectContent>
            </Select>
          }
        />
      )}

      {/* Opening Balance Modal (Wide 2-Column Layout) */}
      <Dialog open={openingOpen} onOpenChange={setOpeningOpen}>
        <DialogContent className="w-[95vw] sm:max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Opening Gold Balance (ஆரம்ப இருப்பு)</DialogTitle>
          </DialogHeader>
          <form onSubmit={submitOpening} className="grid grid-cols-1 lg:grid-cols-12 gap-5 mt-1 items-start">
            {/* LEFT: Inputs */}
            <div className="lg:col-span-7 grid gap-4 min-w-0">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="grid gap-1.5">
                  <Label htmlFor="op_date">As-of Date</Label>
                  <Input
                    id="op_date"
                    type="date"
                    value={openingForm.txn_date}
                    onChange={(e) => setOpeningForm({ ...openingForm, txn_date: e.target.value })}
                    required
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="op_purity">Custom Purity (1–1000)</Label>
                  <div className="flex items-center gap-2">
                    <Input
                      id="op_purity"
                      type="number"
                      step="0.1"
                      min="1"
                      max="1000"
                      className="tabular-nums"
                      value={openingForm.purity}
                      onChange={(e) => setOpeningForm({ ...openingForm, purity: e.target.value })}
                      required
                    />
                    <span className="text-xs text-muted-foreground shrink-0">
                      {karatLabel(openingForm.purity)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Karat Preset Selector */}
              <div className="space-y-1.5">
                <Label>Karat / Purity (தரம்)</Label>
                <div className="grid grid-cols-5 gap-1.5">
                  {SL_PURITY_PRESETS.map((p) => {
                    const selected = Number(openingForm.purity) === p.purity;
                    return (
                      <button
                        type="button"
                        key={p.purity}
                        onClick={() =>
                          setOpeningForm({ ...openingForm, purity: String(p.purity) })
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

              {/* Dual Weight Inputs */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="grid gap-1.5">
                  <Label htmlFor="op_pavan" className="text-xs">Pavan (பவுன் / 8g)</Label>
                  <Input
                    id="op_pavan"
                    type="number"
                    min="0.001"
                    step="0.001"
                    className="font-semibold tabular-nums"
                    placeholder="0.000"
                    value={openingForm.gross_pavan}
                    onChange={(e) => syncOpeningWeight("p", e.target.value)}
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="op_g" className="text-xs">Gross (g)</Label>
                  <Input
                    id="op_g"
                    type="number"
                    min="0.001"
                    step="0.001"
                    className="font-semibold tabular-nums"
                    placeholder="0.000"
                    value={openingForm.gross_weight}
                    onChange={(e) => syncOpeningWeight("g", e.target.value)}
                    required
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="op_stone" className="text-xs">Stone / Less (g)</Label>
                  <Input
                    id="op_stone"
                    type="number"
                    min="0"
                    step="0.001"
                    className="tabular-nums"
                    value={openingForm.stone_weight}
                    onChange={(e) => setOpeningForm({ ...openingForm, stone_weight: e.target.value })}
                  />
                </div>
              </div>
              {openingPreview.stoneInvalid && (
                <p className="text-xs text-destructive -mt-2">
                  Stone weight must be smaller than gross weight.
                </p>
              )}

              {/* Valuation Mode */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label className="text-xs">Cost Valuation</Label>
                  <div className="inline-flex rounded-lg border border-border bg-muted/40 p-0.5">
                    <button
                      type="button"
                      onClick={() => setOpeningForm({ ...openingForm, valuation_mode: "rate" })}
                      className={cn(
                        "px-2.5 py-1 rounded-md text-[11px] font-medium cursor-pointer",
                        openingForm.valuation_mode === "rate"
                          ? "bg-background text-foreground shadow-xs"
                          : "text-muted-foreground"
                      )}
                    >
                      Active Shop Rate
                    </button>
                    <button
                      type="button"
                      onClick={() => setOpeningForm({ ...openingForm, valuation_mode: "custom" })}
                      className={cn(
                        "px-2.5 py-1 rounded-md text-[11px] font-medium cursor-pointer",
                        openingForm.valuation_mode === "custom"
                          ? "bg-background text-foreground shadow-xs"
                          : "text-muted-foreground"
                      )}
                    >
                      Custom Cost
                    </button>
                  </div>
                </div>

                {openingForm.valuation_mode === "custom" ? (
                  <Input
                    id="op_val"
                    type="number"
                    min="0.01"
                    step="0.01"
                    className="tabular-nums"
                    placeholder="Enter total inventory cost (LKR)"
                    value={openingForm.total_value}
                    onChange={(e) => setOpeningForm({ ...openingForm, total_value: e.target.value })}
                    required
                  />
                ) : (
                  <p className="text-[11px] text-muted-foreground">
                    {openingRate
                      ? `Using active ${openingRate.karat_label || karatLabel(openingRate.purity)} rate: ${formatCurrency(openingRate.rate_per_gram)}/g (${formatCurrency(Number(openingRate.rate_per_gram) * 8)}/Pavan).`
                      : "No active shop rate found for this purity — switch to Custom Cost or set today's rate in Gold Rates."}
                  </p>
                )}
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="op_notes">Notes</Label>
                <Input
                  id="op_notes"
                  value={openingForm.notes}
                  onChange={(e) => setOpeningForm({ ...openingForm, notes: e.target.value })}
                />
              </div>
            </div>

            {/* RIGHT: Live Vault Summary & Actions */}
            <div className="lg:col-span-5 rounded-xl border border-border bg-muted/30 p-4 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Vault Impact Preview
              </p>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Gross Weight</span>
                  <span className="tabular-nums">{formatDualWeight(openingPreview.gross)}</span>
                </div>
                {openingPreview.stone > 0 && (
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">− Stone / Less</span>
                    <span className="tabular-nums">{formatGrams(openingPreview.stone)}</span>
                  </div>
                )}
                <div className="flex justify-between gap-2 border-t border-border/60 pt-2">
                  <span className="text-muted-foreground">Net Gold</span>
                  <span className="font-medium tabular-nums">
                    {formatDualWeight(openingPreview.netGold)}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Fine Gold Added (24K eq.)</span>
                  <span className="font-semibold text-foreground tabular-nums">
                    {formatDualWeight(openingPreview.fine)}
                  </span>
                </div>
                <div className="flex justify-between gap-2 border-t border-border/60 pt-2.5 items-baseline">
                  <span className="text-muted-foreground font-medium">Vault Cost Value</span>
                  <span className="text-lg font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {openingPreview.estValue > 0 ? formatCurrency(openingPreview.estValue) : "—"}
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-2 pt-3 border-t border-border/60">
                <Button
                  type="submit"
                  disabled={saving || openingPreview.stoneInvalid}
                  className="w-full bg-amber-500 hover:bg-amber-600 text-white font-semibold"
                >
                  {saving ? "Saving…" : "Record Opening Balance"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={() => setOpeningOpen(false)}
                >
                  Cancel
                </Button>
              </div>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add Gold Tag Modal (Wide Flexible 2-Column Layout) */}
      <Dialog open={tagOpen} onOpenChange={setTagOpen}>
        <DialogContent className="w-[95vw] sm:max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Add Tagged Piece (நகை குறிச்சொல்)</DialogTitle>
          </DialogHeader>
          <form onSubmit={submitTag} className="grid grid-cols-1 lg:grid-cols-12 gap-5 mt-1 items-start">
            {/* LEFT: Tag Form Fields */}
            <div className="lg:col-span-7 grid gap-4 min-w-0">
              {/* Stock Source */}
              <div className="grid gap-1.5">
                <Label>Stock Source</Label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setTagForm({ ...tagForm, add_to_vault: false })}
                    className={cn(
                      "rounded-lg border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer",
                      !tagForm.add_to_vault
                        ? "bg-emerald-600 text-white border-emerald-600"
                        : "bg-muted/40 text-muted-foreground hover:text-foreground",
                    )}
                  >
                    From Raw Gold
                  </button>
                  <button
                    type="button"
                    onClick={() => setTagForm({ ...tagForm, add_to_vault: true })}
                    className={cn(
                      "rounded-lg border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer",
                      tagForm.add_to_vault
                        ? "bg-emerald-600 text-white border-emerald-600"
                        : "bg-muted/40 text-muted-foreground hover:text-foreground",
                    )}
                  >
                    Opening / New Stock
                  </button>
                </div>
              </div>
              {/* Tag Code + Auto + HUID */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="grid gap-1.5">
                  <Label htmlFor="tg_code">Tag Code / Barcode</Label>
                  <div className="flex gap-1.5">
                    <Input
                      id="tg_code"
                      placeholder="TAG-0001"
                      className="tabular-nums font-medium"
                      value={tagForm.tag_code}
                      onChange={(e) => setTagForm({ ...tagForm, tag_code: e.target.value })}
                      required
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="shrink-0 h-9 px-2.5 text-xs"
                      onClick={generateTagCode}
                    >
                      Auto
                    </Button>
                  </div>
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="tg_huid">HUID / Hallmark</Label>
                  <Input
                    id="tg_huid"
                    placeholder="Optional"
                    value={tagForm.huid}
                    onChange={(e) => setTagForm({ ...tagForm, huid: e.target.value })}
                  />
                </div>
              </div>

              {/* Description + Quick Jewelry Chips */}
              <div className="space-y-1.5">
                <Label htmlFor="tg_desc">Description</Label>
                <Input
                  id="tg_desc"
                  placeholder="e.g. 22K Rope Chain"
                  value={tagForm.description}
                  onChange={(e) => setTagForm({ ...tagForm, description: e.target.value })}
                  required
                />
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {JEWELRY_QUICK_TYPES.map((type) => (
                    <button
                      type="button"
                      key={type}
                      onClick={() =>
                        setTagForm((prev) => ({
                          ...prev,
                          description: `${karatLabel(prev.purity)} ${type}`,
                        }))
                      }
                      className="px-2 py-0.5 rounded-md border border-border bg-muted/40 text-[11px] text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
                    >
                      {type}
                    </button>
                  ))}
                </div>
              </div>

              {/* Karat Presets + Custom Purity */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label>Karat / Purity (தரம்)</Label>
                  <div className="flex items-center gap-2">
                    <Label htmlFor="tg_purity" className="text-[11px] text-muted-foreground">
                      Custom:
                    </Label>
                    <Input
                      id="tg_purity"
                      type="number"
                      step="0.1"
                      min="1"
                      max="1000"
                      className="h-7 w-24 text-xs tabular-nums"
                      value={tagForm.purity}
                      onChange={(e) => setTagForm({ ...tagForm, purity: e.target.value })}
                      required
                    />
                    <span className="text-xs text-muted-foreground">
                      ({karatLabel(tagForm.purity)})
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {SL_PURITY_PRESETS.map((p) => {
                    const selected = Number(tagForm.purity) === p.purity;
                    return (
                      <button
                        type="button"
                        key={p.purity}
                        onClick={() => setTagForm({ ...tagForm, purity: String(p.purity) })}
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

              {/* Dual Weight + Stone */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="grid gap-1.5">
                  <Label htmlFor="tg_pavan" className="text-xs">Pavan (பவுன் / 8g)</Label>
                  <Input
                    id="tg_pavan"
                    type="number"
                    min="0.001"
                    step="0.001"
                    placeholder="0.000"
                    className="font-semibold tabular-nums"
                    value={tagForm.gross_pavan}
                    onChange={(e) => syncTagWeight("p", e.target.value)}
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="tg_g" className="text-xs">Gross (g)</Label>
                  <Input
                    id="tg_g"
                    type="number"
                    min="0.001"
                    step="0.001"
                    placeholder="0.000"
                    className="font-semibold tabular-nums"
                    value={tagForm.gross_weight}
                    onChange={(e) => syncTagWeight("g", e.target.value)}
                    required
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="tg_st" className="text-xs">Stone / Less (g)</Label>
                  <Input
                    id="tg_st"
                    type="number"
                    min="0"
                    step="0.001"
                    className="tabular-nums"
                    value={tagForm.stone_weight}
                    onChange={(e) => setTagForm({ ...tagForm, stone_weight: e.target.value })}
                  />
                </div>
              </div>
              {tagPreview.stoneInvalid && (
                <p className="text-xs text-destructive -mt-2">
                  Stone weight must be smaller than gross weight.
                </p>
              )}

              {/* Wastage + Making Charge */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="grid gap-1.5">
                  <Label htmlFor="tg_w" className="text-xs">Wastage (சேதாரம் %)</Label>
                  <Input
                    id="tg_w"
                    type="number"
                    min="0"
                    step="0.01"
                    className="tabular-nums"
                    value={tagForm.wastage_pct}
                    onChange={(e) => setTagForm({ ...tagForm, wastage_pct: e.target.value })}
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label className="text-xs">Making Type</Label>
                  <Select
                    value={tagForm.making_charge_type}
                    onValueChange={(v) => setTagForm({ ...tagForm, making_charge_type: v })}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="flat">Flat (LKR)</SelectItem>
                      <SelectItem value="per_gram">Per Gram (LKR/g)</SelectItem>
                      <SelectItem value="percent">Percent (%)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="tg_m" className="text-xs">
                    {tagForm.making_charge_type === "per_gram"
                      ? "கூலி (LKR / g)"
                      : tagForm.making_charge_type === "percent"
                        ? "கூலி (%)"
                        : "கூலி (LKR)"}
                  </Label>
                  <Input
                    id="tg_m"
                    type="number"
                    min="0"
                    step="0.01"
                    className="tabular-nums"
                    value={tagForm.making_charge_value}
                    onChange={(e) => setTagForm({ ...tagForm, making_charge_value: e.target.value })}
                  />
                </div>
              </div>

              {/* Notes */}
              <div className="grid gap-1.5">
                <Label htmlFor="tg_notes" className="text-xs">Notes (optional)</Label>
                <Input
                  id="tg_notes"
                  placeholder="e.g. Tray A2, bridal collection, stone details"
                  value={tagForm.notes}
                  onChange={(e) => setTagForm({ ...tagForm, notes: e.target.value })}
                />
              </div>
            </div>

            {/* RIGHT: Live Tag Price & Weight Preview + Actions */}
            <div className="lg:col-span-5 rounded-xl border border-border bg-muted/30 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Tag Summary
                </p>
                <Badge variant="secondary" className="text-[11px]">
                  {karatLabel(tagForm.purity)} ({tagForm.purity})
                </Badge>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Gross Weight</span>
                  <span className="tabular-nums">{formatDualWeight(tagPreview.gross)}</span>
                </div>
                {tagPreview.stone > 0 && (
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">− Stone / Less</span>
                    <span className="tabular-nums">{formatGrams(tagPreview.stone)}</span>
                  </div>
                )}
                <div className="flex justify-between gap-2 border-t border-border/60 pt-2">
                  <span className="text-muted-foreground">Net Gold</span>
                  <span className="font-medium tabular-nums">
                    {formatDualWeight(tagPreview.netGold)}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Fine Gold (24K eq.)</span>
                  <span className="font-medium tabular-nums">
                    {formatDualWeight(tagPreview.fine)}
                  </span>
                </div>

                {tagRate ? (
                  <>
                    <div className="flex justify-between gap-2 border-t border-border/60 pt-2">
                      <span className="text-muted-foreground">
                        Metal Value ({formatCurrency(tagRate.rate_per_gram)}/g)
                      </span>
                      <span className="tabular-nums">{formatCurrency(tagPreview.metalVal)}</span>
                    </div>
                    {tagPreview.wastageVal > 0 && (
                      <div className="flex justify-between gap-2 text-muted-foreground">
                        <span>+ Wastage (சேதாரம் {tagForm.wastage_pct}%)</span>
                        <span className="tabular-nums">{formatCurrency(tagPreview.wastageVal)}</span>
                      </div>
                    )}
                    {tagPreview.makingVal > 0 && (
                      <div className="flex justify-between gap-2 text-muted-foreground">
                        <span>+ Making (கூலி)</span>
                        <span className="tabular-nums">{formatCurrency(tagPreview.makingVal)}</span>
                      </div>
                    )}
                    <div className="flex justify-between gap-2 border-t border-border/60 pt-2.5 items-baseline">
                      <span className="font-semibold text-foreground">Est. Selling Price</span>
                      <span className="text-lg font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                        {formatCurrency(tagPreview.estPrice)}
                      </span>
                    </div>
                  </>
                ) : (
                  <p className="text-[11px] text-muted-foreground border-t border-border/60 pt-2">
                    No active shop rate for this purity — set today&apos;s rate in Gold Rates to preview selling price.
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-2 pt-3 border-t border-border/60">
                <Button
                  type="submit"
                  disabled={saving || tagPreview.stoneInvalid}
                  className="w-full bg-amber-500 hover:bg-amber-600 text-white font-semibold"
                >
                  {saving ? "Saving…" : "Create Gold Tag"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={() => setTagOpen(false)}
                >
                  Cancel
                </Button>
              </div>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

