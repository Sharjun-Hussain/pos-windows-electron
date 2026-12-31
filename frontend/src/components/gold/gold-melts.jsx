"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Hammer, Plus, Trash2, Eye, Printer } from "lucide-react";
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
import { usePermission } from "@/hooks/use-permission";
import { PERMISSIONS } from "@/lib/permissions";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import {
  useGoldApi,
  formatGrams,
  calcFineWeight,
  printDocumentHtml,
} from "./gold-api";

const EMPTY_ITEM = { description: "", weight: "", purity: 916 };

export default function GoldMelts() {
  const { request, branchId, ready } = useGoldApi();
  const { hasPermission } = usePermission();
  const { formatCurrency } = useAppSettings();
  const canManage = hasPermission(PERMISSIONS.GOLD_MANAGE);

  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [items, setItems] = useState([{ ...EMPTY_ITEM }]);
  const [output, setOutput] = useState({ weight: "", purity: 916 });
  const [detail, setDetail] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const data = await request("/melts?limit=50");
      setBatches(data.batches || []);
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

  const setItem = (i, patch) =>
    setItems(items.map((it, idx) => (idx === i ? { ...it, ...patch } : it)));

  const preview = useMemo(() => {
    const inputGross = items.reduce((s, it) => s + (Number(it.weight) || 0), 0);
    const inputFine = items.reduce(
      (s, it) => s + calcFineWeight(it.weight, it.purity),
      0
    );
    const outFine = calcFineWeight(output.weight, output.purity);
    const kalivu = inputFine - outFine;
    const pct = inputFine > 0 ? (kalivu / inputFine) * 100 : 0;
    return { inputGross, inputFine, outFine, kalivu, pct };
  }, [items, output]);

  const openDetail = async (id) => {
    try {
      const data = await request(`/melts/${id}`);
      setDetail(data);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const printDetail = () => {
    if (!detail?.batch) return;
    const b = detail.batch;
    const rows = (detail.items || [])
      .map(
        (it) => `<tr>
          <td>${it.description || "Input item"}</td>
          <td class="r">${formatGrams(it.weight)}</td>
          <td class="r">${it.purity || "—"}</td>
          <td class="r">${formatGrams(it.fine_weight)}</td>
        </tr>`
      )
      .join("");
    printDocumentHtml(
      `Melt ${b.batch_number}`,
      `<h1>Melt Batch ${b.batch_number}</h1>
       <div class="meta">Date: ${String(b.melt_date).slice(0, 10)} · Status: ${b.status}</div>
       <table>
         <thead><tr><th>Input Item</th><th class="r">Gross</th><th class="r">Purity</th><th class="r">Fine</th></tr></thead>
         <tbody>${rows}</tbody>
       </table>
       <div class="summary">
         <div><span>Input Fine</span><span>${formatGrams(b.input_fine_weight)}</span></div>
         <div><span>Output Fine (${b.output_purity})</span><span>${formatGrams(b.output_fine_weight)}</span></div>
         <div><span>Kalivu (${Number(b.kalivu_pct).toFixed(2)}%)</span><span>${formatGrams(b.kalivu_weight)}</span></div>
         <div class="total"><span>Kalivu Market Value</span><span>${formatCurrency(b.kalivu_value)}</span></div>
       </div>`
    );
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!branchId) {
      toast.error("No branch selected for your account");
      return;
    }
    setSaving(true);
    try {
      const res = await request("/melts", {
        method: "POST",
        body: {
          branch_id: branchId,
          items: items
            .filter((it) => Number(it.weight) > 0)
            .map((it) => ({
              description: it.description || undefined,
              weight: Number(it.weight),
              purity: Number(it.purity),
            })),
          output: {
            weight: Number(output.weight),
            purity: Number(output.purity),
          },
        },
      });
      const b = res.batch;
      toast.success(
        `Melt ${b.batch_number} — kalivu ${formatGrams(b.kalivu_weight)} (${Number(b.kalivu_pct).toFixed(2)}%)`
      );
      setOpen(false);
      setItems([{ ...EMPTY_ITEM }]);
      setOutput({ weight: "", purity: 916 });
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
        title="Melting (Urukku)"
        icon={Hammer}
        actions={
          canManage ? (
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild>
                <Button size="sm">
                  <Plus className="h-4 w-4 mr-2" />
                  New Melt Batch
                </Button>
              </DialogTrigger>
              <DialogContent className="max-h-[85vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Record Melt Batch</DialogTitle>
                </DialogHeader>
                <form onSubmit={submit} className="grid gap-4 mt-2">
                  <div>
                    <Label className="mb-2 block">Input Items</Label>
                    <div className="grid gap-2">
                      {items.map((it, i) => (
                        <div
                          key={i}
                          className="grid grid-cols-[1fr_100px_90px_36px] gap-2"
                        >
                          <Input
                            placeholder="Description"
                            value={it.description}
                            onChange={(e) =>
                              setItem(i, { description: e.target.value })
                            }
                          />
                          <Input
                            type="number"
                            min="0.001"
                            step="0.001"
                            placeholder="Weight g"
                            value={it.weight}
                            onChange={(e) =>
                              setItem(i, { weight: e.target.value })
                            }
                          />
                          <Input
                            type="number"
                            min="1"
                            max="1000"
                            placeholder="Purity"
                            value={it.purity}
                            onChange={(e) =>
                              setItem(i, { purity: e.target.value })
                            }
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() =>
                              setItems(items.filter((_, idx) => idx !== i))
                            }
                            disabled={items.length === 1}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      ))}
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="mt-2"
                      onClick={() => setItems([...items, { ...EMPTY_ITEM }])}
                    >
                      <Plus className="h-4 w-4 mr-1" /> Add Item
                    </Button>
                  </div>

                  <div className="grid grid-cols-2 gap-4 rounded-md border p-3">
                    <div className="grid gap-2">
                      <Label htmlFor="out_weight">Output Weight (g)</Label>
                      <Input
                        id="out_weight"
                        type="number"
                        min="0.001"
                        step="0.001"
                        value={output.weight}
                        onChange={(e) =>
                          setOutput({ ...output, weight: e.target.value })
                        }
                        required
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="out_purity">Output Purity</Label>
                      <Input
                        id="out_purity"
                        type="number"
                        min="1"
                        max="1000"
                        value={output.purity}
                        onChange={(e) =>
                          setOutput({ ...output, purity: e.target.value })
                        }
                        required
                      />
                    </div>
                  </div>

                  <div className="rounded-md bg-muted/50 border p-3 text-sm grid gap-1">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Input Fine</span>
                      <span>{formatGrams(preview.inputFine)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Output Fine</span>
                      <span>{formatGrams(preview.outFine)}</span>
                    </div>
                    <div
                      className={`flex justify-between font-semibold border-t pt-1 ${
                        preview.kalivu < -0.0005 ? "text-destructive" : ""
                      }`}
                    >
                      <span>Estimated Kalivu</span>
                      <span>
                        {formatGrams(preview.kalivu)} ({preview.pct.toFixed(2)}%)
                      </span>
                    </div>
                  </div>

                  <p className="text-xs text-muted-foreground">
                    Input fine gold − output fine gold = கழிவு (kalivu). The
                    loss leaves the vault and is booked as wastage at
                    moving-average cost.
                  </p>

                  <Button type="submit" disabled={saving}>
                    {saving ? "Saving…" : "Record Melt"}
                  </Button>
                </form>
              </DialogContent>
            </Dialog>
          ) : null
        }
      />

      <Card>
        <CardContent className="pt-6">
          {loading ? (
            <Skeleton className="h-40" />
          ) : batches.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No melt batches yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-muted-foreground border-b">
                    <th className="py-2 pr-4">Batch</th>
                    <th className="py-2 pr-4">Date</th>
                    <th className="py-2 pr-4 text-right">Input Fine</th>
                    <th className="py-2 pr-4 text-right">Output Fine</th>
                    <th className="py-2 pr-4 text-right">Kalivu</th>
                    <th className="py-2 pr-4 text-right">Kalivu Value</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2"></th>
                  </tr>
                </thead>
                <tbody>
                  {batches.map((b) => (
                    <tr key={b.id} className="border-b last:border-0">
                      <td className="py-2 pr-4 font-medium">
                        {b.batch_number}
                      </td>
                      <td className="py-2 pr-4 whitespace-nowrap">
                        {String(b.melt_date).slice(0, 10)}
                      </td>
                      <td className="py-2 pr-4 text-right">
                        {formatGrams(b.input_fine_weight)}
                      </td>
                      <td className="py-2 pr-4 text-right">
                        {formatGrams(b.output_fine_weight)}
                      </td>
                      <td className="py-2 pr-4 text-right">
                        {formatGrams(b.kalivu_weight)} (
                        {Number(b.kalivu_pct).toFixed(2)}%)
                      </td>
                      <td className="py-2 pr-4 text-right">
                        {formatCurrency(b.kalivu_value)}
                      </td>
                      <td className="py-2 pr-4">
                        <Badge
                          variant={
                            b.status === "completed" ? "default" : "secondary"
                          }
                        >
                          {b.status}
                        </Badge>
                      </td>
                      <td className="py-2 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openDetail(b.id)}
                        >
                          <Eye className="h-4 w-4 mr-1" /> View
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={!!detail} onOpenChange={(v) => !v && setDetail(null)}>
        <DialogContent className="w-[95vw] max-w-2xl sm:max-w-2xl max-h-[85vh] overflow-y-auto">
          {detail?.batch && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center justify-between pr-6">
                  <span>Melt Batch {detail.batch.batch_number}</span>
                  <Button variant="outline" size="sm" onClick={printDetail}>
                    <Printer className="h-4 w-4 mr-2" /> Print
                  </Button>
                </DialogTitle>
              </DialogHeader>
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-muted-foreground border-b">
                    <th className="py-2 pr-3">Input Item</th>
                    <th className="py-2 pr-3 text-right">Weight</th>
                    <th className="py-2 pr-3 text-right">Purity</th>
                    <th className="py-2 text-right">Fine</th>
                  </tr>
                </thead>
                <tbody>
                  {(detail.items || []).map((it) => (
                    <tr key={it.id} className="border-b last:border-0">
                      <td className="py-2 pr-3">
                        {it.description || "Input item"}
                      </td>
                      <td className="py-2 pr-3 text-right">
                        {formatGrams(it.weight)}
                      </td>
                      <td className="py-2 pr-3 text-right">
                        {it.purity || "—"}
                      </td>
                      <td className="py-2 text-right">
                        {formatGrams(it.fine_weight)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="grid grid-cols-3 gap-3 text-sm pt-2">
                <div className="rounded-md border p-3">
                  <p className="text-xs text-muted-foreground">Input Fine</p>
                  <p className="font-semibold">
                    {formatGrams(detail.batch.input_fine_weight)}
                  </p>
                </div>
                <div className="rounded-md border p-3">
                  <p className="text-xs text-muted-foreground">Output Fine</p>
                  <p className="font-semibold">
                    {formatGrams(detail.batch.output_fine_weight)}
                  </p>
                </div>
                <div className="rounded-md border p-3">
                  <p className="text-xs text-muted-foreground">
                    Kalivu ({Number(detail.batch.kalivu_pct).toFixed(2)}%)
                  </p>
                  <p className="font-semibold">
                    {formatGrams(detail.batch.kalivu_weight)}
                  </p>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
