"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Tag, Plus } from "lucide-react";
import { PageHeader } from "@/components/general/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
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
import { useGoldApi, formatGrams, calcFineWeight } from "./gold-api";

const STATUS_VARIANT = {
  available: "default",
  reserved: "secondary",
  sold: "outline",
  melted: "destructive",
  returned: "secondary",
};

const EMPTY = {
  tag_code: "",
  description: "",
  huid: "",
  gross_weight: "",
  stone_weight: "0",
  purity: 916,
  wastage_pct: "0",
  making_charge_type: "flat",
  making_charge_value: "0",
  add_to_vault: false,
  notes: "",
};

export default function GoldTags() {
  const { request, branchId, ready } = useGoldApi();
  const { hasPermission } = usePermission();
  const { formatCurrency } = useAppSettings();
  const canManage = hasPermission(PERMISSIONS.GOLD_MANAGE);

  const [tags, setTags] = useState([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(EMPTY);

  const load = async (status = statusFilter) => {
    setLoading(true);
    try {
      const qs = status && status !== "all" ? `&status=${status}` : "";
      const data = await request(`/tags?limit=100${qs}`);
      setTags(data.tags || []);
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

  const preview = useMemo(() => {
    const net = Math.max(
      0,
      (Number(form.gross_weight) || 0) - (Number(form.stone_weight) || 0)
    );
    const fine = calcFineWeight(net, form.purity);
    return { net, fine };
  }, [form.gross_weight, form.stone_weight, form.purity]);

  const submit = async (e) => {
    e.preventDefault();
    if (!branchId) {
      toast.error("No branch selected for your account");
      return;
    }
    setSaving(true);
    try {
      const res = await request("/tags", {
        method: "POST",
        body: {
          branch_id: branchId,
          tag_code: form.tag_code.trim(),
          description: form.description.trim(),
          ...(form.huid ? { huid: form.huid.trim() } : {}),
          gross_weight: Number(form.gross_weight),
          stone_weight: Number(form.stone_weight) || 0,
          purity: Number(form.purity),
          wastage_pct: Number(form.wastage_pct) || 0,
          making_charge_type: form.making_charge_type,
          making_charge_value: Number(form.making_charge_value) || 0,
          add_to_vault: Boolean(form.add_to_vault),
          ...(form.notes ? { notes: form.notes.trim() } : {}),
        },
      });
      toast.success(`Tag ${res.tag.tag_code} created`);
      setOpen(false);
      setForm({ ...EMPTY, purity: form.purity });
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 p-6">
      <PageHeader
        title="Gold Tags"
        icon={Tag}
        actions={
          <div className="flex items-center gap-2">
            <Select
              value={statusFilter}
              onValueChange={(v) => {
                setStatusFilter(v);
                load(v);
              }}
            >
              <SelectTrigger className="w-36">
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
            {canManage && (
              <Dialog open={open} onOpenChange={setOpen}>
                <DialogTrigger asChild>
                  <Button size="sm">
                    <Plus className="h-4 w-4 mr-2" />
                    Add Tag
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-h-[85vh] overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle>Add Tagged Jewelry Piece</DialogTitle>
                  </DialogHeader>
                  <form onSubmit={submit} className="grid gap-4 mt-2">
                    <div className="grid gap-1.5">
                      <Label>Stock Source</Label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setForm({ ...form, add_to_vault: false })}
                          className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                            !form.add_to_vault
                              ? "bg-emerald-600 text-white border-emerald-600"
                              : "bg-muted/40 text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          From Raw Gold
                        </button>
                        <button
                          type="button"
                          onClick={() => setForm({ ...form, add_to_vault: true })}
                          className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                            form.add_to_vault
                              ? "bg-emerald-600 text-white border-emerald-600"
                              : "bg-muted/40 text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          Opening / New Stock
                        </button>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="grid gap-2">
                        <Label htmlFor="tag_code">Tag Code / Barcode</Label>
                        <Input
                          id="tag_code"
                          placeholder="e.g. TAG-0001"
                          value={form.tag_code}
                          onChange={(e) =>
                            setForm({ ...form, tag_code: e.target.value })
                          }
                          required
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="huid">HUID / Hallmark</Label>
                        <Input
                          id="huid"
                          placeholder="Optional"
                          value={form.huid}
                          onChange={(e) =>
                            setForm({ ...form, huid: e.target.value })
                          }
                        />
                      </div>
                    </div>

                    <div className="grid gap-2">
                      <Label htmlFor="description">Description</Label>
                      <Input
                        id="description"
                        placeholder="e.g. 22K Gold Bangle"
                        value={form.description}
                        onChange={(e) =>
                          setForm({ ...form, description: e.target.value })
                        }
                        required
                      />
                    </div>

                    <div className="grid grid-cols-3 gap-4">
                      <div className="grid gap-2">
                        <Label htmlFor="gross_weight">Gross (g)</Label>
                        <Input
                          id="gross_weight"
                          type="number"
                          min="0.001"
                          step="0.001"
                          value={form.gross_weight}
                          onChange={(e) =>
                            setForm({ ...form, gross_weight: e.target.value })
                          }
                          required
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="stone_weight">Stone / Less (g)</Label>
                        <Input
                          id="stone_weight"
                          type="number"
                          min="0"
                          step="0.001"
                          value={form.stone_weight}
                          onChange={(e) =>
                            setForm({ ...form, stone_weight: e.target.value })
                          }
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="purity">Purity</Label>
                        <Input
                          id="purity"
                          type="number"
                          min="1"
                          max="1000"
                          value={form.purity}
                          onChange={(e) =>
                            setForm({ ...form, purity: e.target.value })
                          }
                          required
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-4">
                      <div className="grid gap-2">
                        <Label htmlFor="wastage_pct">Wastage %</Label>
                        <Input
                          id="wastage_pct"
                          type="number"
                          min="0"
                          step="0.01"
                          value={form.wastage_pct}
                          onChange={(e) =>
                            setForm({ ...form, wastage_pct: e.target.value })
                          }
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label>Making Type</Label>
                        <Select
                          value={form.making_charge_type}
                          onValueChange={(v) =>
                            setForm({ ...form, making_charge_type: v })
                          }
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="flat">Flat</SelectItem>
                            <SelectItem value="per_gram">Per Gram</SelectItem>
                            <SelectItem value="percent">Percent</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="making_val">Making Value</Label>
                        <Input
                          id="making_val"
                          type="number"
                          min="0"
                          step="0.01"
                          value={form.making_charge_value}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              making_charge_value: e.target.value,
                            })
                          }
                        />
                      </div>
                    </div>

                    <div className="rounded-md bg-muted/50 border p-3 text-sm flex justify-between">
                      <span>
                        Net Gold: <strong>{formatGrams(preview.net)}</strong>
                      </span>
                      <span>
                        Fine: <strong>{formatGrams(preview.fine)}</strong>
                      </span>
                    </div>

                    <Button type="submit" disabled={saving}>
                      {saving ? "Saving…" : "Create Tag"}
                    </Button>
                  </form>
                </DialogContent>
              </Dialog>
            )}
          </div>
        }
      />

      <Card>
        <CardContent className="pt-6">
          {loading ? (
            <Skeleton className="h-40" />
          ) : tags.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No tagged pieces yet. Add your first showroom piece above.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-muted-foreground border-b">
                    <th className="py-2 pr-4">Tag #</th>
                    <th className="py-2 pr-4">Description</th>
                    <th className="py-2 pr-4">HUID</th>
                    <th className="py-2 pr-4 text-right">Gross</th>
                    <th className="py-2 pr-4 text-right">Stone</th>
                    <th className="py-2 pr-4 text-right">Net Gold</th>
                    <th className="py-2 pr-4 text-right">Purity</th>
                    <th className="py-2 pr-4 text-right">Making</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {tags.map((t) => (
                    <tr key={t.id} className="border-b last:border-0">
                      <td className="py-2 pr-4 font-medium">{t.tag_code}</td>
                      <td className="py-2 pr-4">{t.description}</td>
                      <td className="py-2 pr-4 text-muted-foreground">
                        {t.huid || "—"}
                      </td>
                      <td className="py-2 pr-4 text-right">
                        {formatGrams(t.gross_weight)}
                      </td>
                      <td className="py-2 pr-4 text-right">
                        {Number(t.stone_weight) > 0
                          ? formatGrams(t.stone_weight)
                          : "—"}
                      </td>
                      <td className="py-2 pr-4 text-right font-medium">
                        {formatGrams(t.net_gold_weight)}
                      </td>
                      <td className="py-2 pr-4 text-right">{t.purity}</td>
                      <td className="py-2 pr-4 text-right">
                        {Number(t.making_charge_value) > 0
                          ? t.making_charge_type === "percent"
                            ? `${t.making_charge_value}%`
                            : `${formatCurrency(t.making_charge_value)}${t.making_charge_type === "per_gram" ? "/g" : ""}`
                          : "—"}
                      </td>
                      <td className="py-2">
                        <Badge variant={STATUS_VARIANT[t.status] || "outline"}>
                          {t.status}
                        </Badge>
                      </td>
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

