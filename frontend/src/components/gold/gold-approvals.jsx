"use client";

import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Clock,
  Eye,
  Gem,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { PageHeader } from "@/components/general/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { usePermission } from "@/hooks/use-permission";
import { PERMISSIONS } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import {
  fetchOrgList,
  formatGrams,
  karatLabel,
  today,
  useGoldApi,
} from "./gold-api";

const STATUS_META = {
  out: {
    label: "Out on approval",
    className:
      "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
  },
  partial: {
    label: "Partially returned",
    className: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30",
  },
  closed: {
    label: "Closed",
    className:
      "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  },
  cancelled: {
    label: "Cancelled",
    className:
      "bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30",
  },
};

const ITEM_STATUS_META = {
  out: {
    label: "Out",
    className:
      "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
  },
  returned: {
    label: "Returned",
    className:
      "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  },
  converted: {
    label: "Sold / Converted",
    className:
      "bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/30",
  },
};

const STATUS_FILTERS = [
  { value: "all", label: "All notes" },
  { value: "open", label: "Out on approval" },
  { value: "overdue", label: "Overdue" },
  { value: "closed", label: "Closed" },
];

const addDays = (ymd, days) => {
  const d = new Date(`${ymd}T00:00:00`);
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

let draftSeq = 0;
const newDraft = (purity = 916) => {
  draftSeq += 1;
  return {
    key: `draft-${draftSeq}`,
    tag_id: "",
    description: "",
    hallmark: "",
    gross_weight: "",
    stone_weight: "0",
    purity: String(purity),
  };
};

const emptyForm = () => {
  const out = today();
  return {
    customer_id: "walkin",
    customer_name: "",
    customer_phone: "",
    out_date: out,
    expected_return_date: addDays(out, 1),
    notes: "",
  };
};

function InfoRow({ label, value }) {
  return (
    <div className="flex items-start justify-between gap-3 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-medium">{value}</span>
    </div>
  );
}

function KpiCard({ label, value, sub, tone = "text-foreground", icon: Icon }) {
  return (
    <Card>
      <CardContent className="flex items-start justify-between gap-3 p-4">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
            {label}
          </p>
          <p className={cn("mt-1 text-xl font-semibold tabular-nums", tone)}>
            {value}
          </p>
          {sub && (
            <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
              {sub}
            </p>
          )}
        </div>
        {Icon && (
          <span className="rounded-lg bg-muted p-2 text-muted-foreground">
            <Icon className="h-4 w-4" />
          </span>
        )}
      </CardContent>
    </Card>
  );
}

export default function GoldApprovals() {
  const { request, branchId, token, ready } = useGoldApi();
  const { hasPermission } = usePermission();
  const { formatCurrency } = useAppSettings();
  const canManage = hasPermission(PERMISSIONS.GOLD_MANAGE);

  const [approvals, setApprovals] = useState([]);
  const [summary, setSummary] = useState({});
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");

  const [customers, setCustomers] = useState([]);
  const [availableTags, setAvailableTags] = useState([]);

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState(emptyForm());
  const [drafts, setDrafts] = useState(() => [newDraft()]);
  const [saving, setSaving] = useState(false);

  const [detailOpen, setDetailOpen] = useState(false);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [returningId, setReturningId] = useState(null);

  const loadApprovals = useCallback(async () => {
    const qs = new URLSearchParams({ limit: "100" });
    if (branchId) qs.set("branch_id", branchId);
    if (statusFilter !== "all") qs.set("status", statusFilter);
    if (search.trim()) qs.set("q", search.trim());
    const data = await request(`/approvals?${qs.toString()}`);
    setApprovals(data.approvals || []);
    setSummary(data.summary || {});
  }, [request, branchId, statusFilter, search]);

  useEffect(() => {
    if (!ready) return;
    let alive = true;
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        await loadApprovals();
      } catch (err) {
        if (alive) toast.error(err.message);
      } finally {
        if (alive) setLoading(false);
      }
    }, 200);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [ready, loadApprovals]);

  const loadPickers = useCallback(async () => {
    if (!ready) return;
    try {
      const [tagsRes] = await Promise.all([
        request("/tags?status=available&limit=200"),
        token
          ? fetchOrgList(token, "/customers?size=200").then(setCustomers)
          : Promise.resolve(),
      ]);
      setAvailableTags(tagsRes.tags || []);
    } catch {
      setAvailableTags([]);
    }
  }, [ready, request, token]);

  useEffect(() => {
    if (!ready) return;
    loadPickers();
  }, [ready, loadPickers]);

  const branchTags = useMemo(
    () =>
      availableTags.filter(
        (t) => !branchId || String(t.branch_id) === String(branchId),
      ),
    [availableTags, branchId],
  );

  const tagsById = useMemo(() => {
    const map = new Map();
    for (const t of branchTags) map.set(String(t.id), t);
    return map;
  }, [branchTags]);

  const setDraft = (key, patch) =>
    setDrafts((prev) =>
      prev.map((d) => (d.key === key ? { ...d, ...patch } : d)),
    );

  const openCreate = () => {
    setForm(emptyForm());
    setDrafts([newDraft()]);
    setCreateOpen(true);
    loadPickers();
  };

  const submitCreate = async (e) => {
    e.preventDefault();
    if (!branchId) {
      toast.error("No branch selected for your account");
      return;
    }
    const items = [];
    for (let i = 0; i < drafts.length; i += 1) {
      const d = drafts[i];
      if (d.tag_id) {
        items.push({ tag_id: d.tag_id });
        continue;
      }
      const gross = Number(d.gross_weight);
      const purity = Number(d.purity);
      if (!(gross > 0)) {
        toast.error(`Item ${i + 1}: enter gross weight`);
        return;
      }
      if (!(purity > 0 && purity <= 1000)) {
        toast.error(`Item ${i + 1}: enter a valid purity (e.g. 916)`);
        return;
      }
      items.push({
        description: d.description.trim() || "Loose gold item",
        ...(d.hallmark.trim() ? { hallmark: d.hallmark.trim() } : {}),
        gross_weight: gross,
        stone_weight: Number(d.stone_weight) || 0,
        purity,
      });
    }
    if (items.length === 0) {
      toast.error("Add at least one item");
      return;
    }

    setSaving(true);
    try {
      const res = await request("/approvals", {
        method: "POST",
        body: {
          branch_id: branchId,
          ...(form.customer_id && form.customer_id !== "walkin"
            ? { customer_id: form.customer_id }
            : {
                ...(form.customer_name.trim()
                  ? { customer_name: form.customer_name.trim() }
                  : {}),
                ...(form.customer_phone.trim()
                  ? { customer_phone: form.customer_phone.trim() }
                  : {}),
              }),
          out_date: form.out_date,
          ...(form.expected_return_date
            ? { expected_return_date: form.expected_return_date }
            : {}),
          ...(form.notes.trim() ? { notes: form.notes.trim() } : {}),
          items,
        },
      });
      const created = res.approval;
      toast.success(`Approval note ${created.approval_number} created`);
      setCreateOpen(false);
      await loadApprovals();
      loadPickers();
      setDetail(created);
      setDetailOpen(true);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const openDetail = async (id) => {
    setDetailOpen(true);
    setDetailLoading(true);
    try {
      const res = await request(`/approvals/${id}`);
      setDetail(res.approval);
    } catch (err) {
      toast.error(err.message);
      setDetailOpen(false);
    } finally {
      setDetailLoading(false);
    }
  };

  const returnItems = async (itemIds = null) => {
    if (!detail) return;
    const key = itemIds ? itemIds[0] : "all";
    setReturningId(key);
    try {
      const res = await request(`/approvals/${detail.id}/return`, {
        method: "POST",
        body: itemIds ? { item_ids: itemIds } : {},
      });
      const updated = res.approval;
      setDetail(updated);
      toast.success(
        itemIds
          ? "Item returned to stock"
          : updated.status === "closed"
            ? "All items returned — note closed"
            : "Out items returned to stock",
      );
      await loadApprovals();
      loadPickers();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setReturningId(null);
    }
  };

  const outItems = useMemo(
    () => (detail?.items || []).filter((it) => it.item_status === "out"),
    [detail],
  );

  return (
    <div className="flex flex-col gap-6 p-6">
      <PageHeader
        title="Gold Approvals"
        icon={ClipboardList}
        description="Memo-out notes for pieces taken to show family — still shop stock until sold."
        actions={
          canManage && (
            <Button size="sm" onClick={openCreate}>
              <Plus className="mr-2 h-4 w-4" />
              New Approval
            </Button>
          )
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Open notes"
          value={summary.open || 0}
          sub={`${summary.partial || 0} partially returned`}
          icon={ClipboardList}
        />
        <KpiCard
          label="Pieces out"
          value={summary.pieces_out || 0}
          sub={`${formatGrams(summary.fine_weight_out || 0)} fine gold`}
          tone="text-amber-600 dark:text-amber-400"
          icon={Gem}
        />
        <KpiCard
          label="Overdue"
          value={summary.overdue || 0}
          sub="Expected return date passed"
          tone={
            (summary.overdue || 0) > 0
              ? "text-rose-600 dark:text-rose-400"
              : "text-foreground"
          }
          icon={AlertTriangle}
        />
        <KpiCard
          label="Closed notes"
          value={summary.closed || 0}
          sub={`${summary.pieces_returned || 0} returned · ${summary.pieces_converted || 0} sold`}
          tone="text-emerald-600 dark:text-emerald-400"
          icon={CheckCircle2}
        />
      </div>

      <Card>
        <CardContent className="flex flex-col gap-4 p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search approval number, customer, phone or notes"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full sm:w-48">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STATUS_FILTERS.map((s) => (
                  <SelectItem key={s.value} value={s.value}>
                    {s.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {loading ? (
            <div className="grid gap-2">
              <Skeleton className="h-14" />
              <Skeleton className="h-14" />
              <Skeleton className="h-14" />
            </div>
          ) : approvals.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-10 text-center">
              <ClipboardList className="h-8 w-8 text-muted-foreground/60" />
              <p className="text-sm font-medium">No approval notes found</p>
              <p className="text-xs text-muted-foreground">
                Issue a note when a customer takes gold pieces to show family.
                No sale or ledger entry is posted until they buy.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-muted-foreground">
                    <th className="py-2 pr-4 font-medium">Note #</th>
                    <th className="py-2 pr-4 font-medium">Customer</th>
                    <th className="py-2 pr-4 font-medium">Out date</th>
                    <th className="py-2 pr-4 font-medium">Expected back</th>
                    <th className="py-2 pr-4 text-right font-medium">Pieces</th>
                    <th className="py-2 pr-4 text-right font-medium">
                      Fine out
                    </th>
                    <th className="py-2 pr-4 font-medium">Status</th>
                    <th className="py-2 font-medium" />
                  </tr>
                </thead>
                <tbody>
                  {approvals.map((a) => {
                    const meta = STATUS_META[a.status] || STATUS_META.out;
                    return (
                      <tr
                        key={a.id}
                        className={cn(
                          "border-b last:border-0",
                          a.is_overdue && "bg-rose-500/5",
                        )}
                      >
                        <td className="py-2.5 pr-4">
                          <p className="font-semibold tabular-nums">
                            {a.approval_number}
                          </p>
                          {a.notes && (
                            <p className="max-w-48 truncate text-xs text-muted-foreground">
                              {a.notes}
                            </p>
                          )}
                        </td>
                        <td className="py-2.5 pr-4">
                          <p className="font-medium">
                            {a.customer_name ||
                              a.customer?.name ||
                              "Walk-in customer"}
                          </p>
                          {(a.customer_phone || a.customer?.phone) && (
                            <p className="text-xs text-muted-foreground">
                              {a.customer_phone || a.customer?.phone}
                            </p>
                          )}
                        </td>
                        <td className="py-2.5 pr-4 tabular-nums">
                          {a.out_date}
                        </td>
                        <td className="py-2.5 pr-4 tabular-nums">
                          <span
                            className={cn(
                              a.is_overdue && "font-semibold text-rose-600",
                            )}
                          >
                            {a.expected_return_date || "—"}
                          </span>
                          {a.is_overdue && (
                            <Badge
                              variant="outline"
                              className="ml-2 border-rose-500/40 text-[10px] text-rose-600"
                            >
                              Overdue
                            </Badge>
                          )}
                        </td>
                        <td className="py-2.5 pr-4 text-right tabular-nums">
                          {a.counts?.out || 0} out / {a.counts?.total || 0}
                        </td>
                        <td className="py-2.5 pr-4 text-right tabular-nums">
                          {formatGrams(a.counts?.fine_weight_out || 0)}
                        </td>
                        <td className="py-2.5 pr-4">
                          <Badge
                            variant="outline"
                            className={cn("text-[11px]", meta.className)}
                          >
                            {meta.label}
                          </Badge>
                        </td>
                        <td className="py-2.5 text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openDetail(a.id)}
                          >
                            <Eye className="mr-1.5 h-3.5 w-3.5" />
                            View
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create approval note */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-h-[88vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>New Gold Approval Note</DialogTitle>
          </DialogHeader>
          <form onSubmit={submitCreate} className="mt-2 grid gap-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label>Customer</Label>
                <Select
                  value={form.customer_id}
                  onValueChange={(v) => setForm({ ...form, customer_id: v })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="walkin">
                      Walk-in / no customer
                    </SelectItem>
                    {customers.map((c) => (
                      <SelectItem key={c.id} value={String(c.id)}>
                        {c.name}
                        {c.phone ? ` · ${c.phone}` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="expected_return_date">
                  Expected return date
                </Label>
                <Input
                  id="expected_return_date"
                  type="date"
                  value={form.expected_return_date}
                  onChange={(e) =>
                    setForm({ ...form, expected_return_date: e.target.value })
                  }
                />
              </div>
            </div>

            {form.customer_id === "walkin" && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-2">
                  <Label htmlFor="customer_name">Customer name</Label>
                  <Input
                    id="customer_name"
                    placeholder="Optional"
                    value={form.customer_name}
                    onChange={(e) =>
                      setForm({ ...form, customer_name: e.target.value })
                    }
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="customer_phone">Phone</Label>
                  <Input
                    id="customer_phone"
                    placeholder="Optional"
                    value={form.customer_phone}
                    onChange={(e) =>
                      setForm({ ...form, customer_phone: e.target.value })
                    }
                  />
                </div>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="out_date">Out date</Label>
                <Input
                  id="out_date"
                  type="date"
                  value={form.out_date}
                  onChange={(e) =>
                    setForm({ ...form, out_date: e.target.value })
                  }
                  required
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="approval_notes">Notes</Label>
                <Input
                  id="approval_notes"
                  placeholder="e.g. Shown to family, will confirm tomorrow"
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                />
              </div>
            </div>

            <div className="grid gap-2">
              <div className="flex items-center justify-between">
                <Label>Items taken out</Label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setDrafts((prev) => [...prev, newDraft()])}
                >
                  <Plus className="mr-1.5 h-3.5 w-3.5" />
                  Add item
                </Button>
              </div>
              <div className="grid gap-2">
                {drafts.map((d, idx) => {
                  const tag = d.tag_id ? tagsById.get(String(d.tag_id)) : null;
                  return (
                    <div
                      key={d.key}
                      className="grid gap-2 rounded-lg border bg-muted/20 p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-muted-foreground">
                          Item {idx + 1}
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-muted-foreground hover:text-rose-600"
                          disabled={drafts.length === 1}
                          onClick={() =>
                            setDrafts((prev) =>
                              prev.filter((x) => x.key !== d.key),
                            )
                          }
                          aria-label="Remove item"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                      <Select
                        value={d.tag_id || "loose"}
                        onValueChange={(v) =>
                          setDraft(d.key, { tag_id: v === "loose" ? "" : v })
                        }
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Pick a tagged piece or enter a loose item" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="loose">
                            Loose item (manual weight entry)
                          </SelectItem>
                          {branchTags.map((t) => (
                            <SelectItem key={t.id} value={String(t.id)}>
                              {t.tag_code} — {t.description} (
                              {formatGrams(t.net_gold_weight)} @ {t.purity})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {tag ? (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-background px-3 py-2 text-xs">
                          <span className="font-medium">
                            {tag.description}
                            {tag.huid ? ` · HUID ${tag.huid}` : ""}
                          </span>
                          <span className="text-muted-foreground tabular-nums">
                            {formatGrams(tag.gross_weight)} gross ·{" "}
                            {karatLabel(tag.purity)} ({tag.purity}) ·{" "}
                            {formatGrams(tag.fine_weight)} fine
                          </span>
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                          <div className="col-span-2 grid gap-1 sm:col-span-1">
                            <Label className="text-[11px]">Description</Label>
                            <Input
                              placeholder="Loose gold ring"
                              value={d.description}
                              onChange={(e) =>
                                setDraft(d.key, {
                                  description: e.target.value,
                                })
                              }
                            />
                          </div>
                          <div className="grid gap-1">
                            <Label className="text-[11px]">Gross g</Label>
                            <Input
                              type="number"
                              min="0"
                              step="0.001"
                              value={d.gross_weight}
                              onChange={(e) =>
                                setDraft(d.key, {
                                  gross_weight: e.target.value,
                                })
                              }
                            />
                          </div>
                          <div className="grid gap-1">
                            <Label className="text-[11px]">Stone g</Label>
                            <Input
                              type="number"
                              min="0"
                              step="0.001"
                              value={d.stone_weight}
                              onChange={(e) =>
                                setDraft(d.key, {
                                  stone_weight: e.target.value,
                                })
                              }
                            />
                          </div>
                          <div className="grid gap-1">
                            <Label className="text-[11px]">Purity</Label>
                            <Input
                              type="number"
                              min="1"
                              max="1000"
                              step="1"
                              value={d.purity}
                              onChange={(e) =>
                                setDraft(d.key, { purity: e.target.value })
                              }
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-md border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
              Tagged pieces are marked <strong>Reserved</strong> in stock — the
              vault balance and accounts are unchanged until a sale is made.
            </div>

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Creating…" : "Issue Approval Note"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Approval detail sheet */}
      <Sheet open={detailOpen} onOpenChange={setDetailOpen}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-2xl">
          <SheetHeader>
            <SheetTitle className="flex flex-wrap items-center gap-2">
              {detail ? `Approval ${detail.approval_number}` : "Approval Note"}
              {detail && (
                <Badge
                  variant="outline"
                  className={cn(
                    "text-[11px]",
                    (STATUS_META[detail.status] || STATUS_META.out).className,
                  )}
                >
                  {(STATUS_META[detail.status] || STATUS_META.out).label}
                </Badge>
              )}
              {detail?.is_overdue && (
                <Badge
                  variant="outline"
                  className="border-rose-500/40 text-[11px] text-rose-600"
                >
                  <AlertTriangle className="mr-1 h-3 w-3" />
                  Overdue
                </Badge>
              )}
            </SheetTitle>
          </SheetHeader>

          {detailLoading || !detail ? (
            <div className="mt-4 grid gap-2">
              <Skeleton className="h-24" />
              <Skeleton className="h-32" />
            </div>
          ) : (
            <div className="mt-5 flex flex-col gap-5">
              <div className="grid gap-2 rounded-lg border p-4">
                <InfoRow
                  label="Customer"
                  value={
                    detail.customer_name ||
                    detail.customer?.name ||
                    "Walk-in customer"
                  }
                />
                {(detail.customer_phone || detail.customer?.phone) && (
                  <InfoRow
                    label="Phone"
                    value={detail.customer_phone || detail.customer?.phone}
                  />
                )}
                <InfoRow label="Out date" value={detail.out_date} />
                <InfoRow
                  label="Expected return"
                  value={detail.expected_return_date || "Not set"}
                />
                {detail.closed_at && (
                  <InfoRow
                    label="Closed at"
                    value={new Date(detail.closed_at).toLocaleString()}
                  />
                )}
                <InfoRow
                  label="Pieces"
                  value={`${detail.counts?.out || 0} out · ${detail.counts?.returned || 0} returned · ${detail.counts?.converted || 0} sold`}
                />
                <InfoRow
                  label="Fine weight out"
                  value={formatGrams(detail.counts?.fine_weight_out || 0)}
                />
                {detail.notes && <InfoRow label="Notes" value={detail.notes} />}
              </div>

              <div className="grid gap-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold">Items</h3>
                  {canManage && outItems.length > 0 && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={returningId !== null}
                      onClick={() => returnItems(null)}
                    >
                      <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                      {returningId === "all"
                        ? "Returning…"
                        : "Return all out items"}
                    </Button>
                  )}
                </div>

                {(detail.items || []).map((it) => {
                  const imeta =
                    ITEM_STATUS_META[it.item_status] || ITEM_STATUS_META.out;
                  return (
                    <div
                      key={it.id}
                      className={cn(
                        "rounded-lg border p-3",
                        it.item_status === "returned" && "bg-muted/30",
                        it.item_status === "converted" && "bg-violet-500/5",
                      )}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold">
                            {it.tag_code
                              ? `${it.tag_code} · ${it.description || "Tagged gold item"}`
                              : it.description || "Loose gold item"}
                          </p>
                          <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                            {formatGrams(it.gross_weight)} gross ·{" "}
                            {formatGrams(it.stone_weight)} stone ·{" "}
                            {formatGrams(it.net_gold_weight)} net ·{" "}
                            {karatLabel(it.purity)} ({it.purity}) ·{" "}
                            {formatGrams(it.fine_weight)} fine
                          </p>
                          {it.hallmark && (
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              HUID: {it.hallmark}
                            </p>
                          )}
                        </div>
                        <Badge
                          variant="outline"
                          className={cn(
                            "shrink-0 text-[11px]",
                            imeta.className,
                          )}
                        >
                          {imeta.label}
                        </Badge>
                      </div>

                      {it.item_status === "out" && canManage && (
                        <div className="mt-2 flex justify-end">
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={returningId !== null}
                            onClick={() => returnItems([it.id])}
                          >
                            <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                            {returningId === it.id
                              ? "Returning…"
                              : "Return to stock"}
                          </Button>
                        </div>
                      )}
                      {it.item_status === "returned" && (
                        <p className="mt-2 text-xs text-muted-foreground">
                          Returned{" "}
                          {it.returned_at
                            ? new Date(it.returned_at).toLocaleString()
                            : ""}
                        </p>
                      )}
                      {it.item_status === "converted" && (
                        <p className="mt-2 text-xs text-muted-foreground">
                          Sold on{" "}
                          {it.converted_at
                            ? new Date(it.converted_at).toLocaleString()
                            : "gold sale"}
                          {it.gold_sale?.sale_number ? (
                            <>
                              {" · "}
                              <Link
                                href="/gold/sales"
                                className="font-medium text-violet-600 hover:underline"
                              >
                                {it.gold_sale.sale_number}
                                {it.gold_sale.net_amount
                                  ? ` · ${formatCurrency(it.gold_sale.net_amount)}`
                                  : ""}
                              </Link>
                            </>
                          ) : null}
                        </p>
                      )}
                      {it.notes && (
                        <p className="mt-1 text-xs text-muted-foreground whitespace-pre-line">
                          {it.notes}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center gap-2 rounded-lg border bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
                <Clock className="h-3.5 w-3.5 shrink-0" />
                To sell a piece on approval, open Gold POS or Sales, pick its
                reserved tag and complete the normal sale — it converts this
                note automatically and posts revenue/COGS.
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
