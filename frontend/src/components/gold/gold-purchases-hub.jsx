"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Eye, Flame, PackageCheck, Plus, Printer, Scale, Trash2 } from "lucide-react";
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
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { usePermission } from "@/hooks/use-permission";
import { PERMISSIONS } from "@/lib/permissions";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { cn } from "@/lib/utils";
import {
  useGoldApi,
  formatGrams,
  formatPavan,
  calcFineWeight,
  printDocumentHtml,
} from "./gold-api";

const PAY_STATUS = {
  paid: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  partially_paid: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
  unpaid: "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30",
};

const EMPTY_ITEM = { description: "", weight: "", purity: 916 };

export default function GoldPurchasesHub({ defaultTab = "purchases" }) {
  const router = useRouter();
  const { request, branchId, ready } = useGoldApi();
  const { hasPermission } = usePermission();
  const { formatCurrency } = useAppSettings();
  const canManage = hasPermission(PERMISSIONS.GOLD_MANAGE);

  const [tab, setTab] = useState(defaultTab);
  const [purchases, setPurchases] = useState([]);
  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState(null);
  const [meltDetail, setMeltDetail] = useState(null);

  const [meltOpen, setMeltOpen] = useState(false);
  const [items, setItems] = useState([{ ...EMPTY_ITEM }]);
  const [output, setOutput] = useState({ weight: "", purity: 916 });
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [pRes, mRes] = await Promise.all([
        request("/purchases?limit=200"),
        request("/melts?limit=200"),
      ]);
      setPurchases(pRes.purchases || []);
      setBatches(mRes.batches || []);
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

  const meltPreview = useMemo(() => {
    const inputFine = items.reduce((s, it) => s + calcFineWeight(it.weight, it.purity), 0);
    const outFine = calcFineWeight(output.weight, output.purity);
    const kalivu = inputFine - outFine;
    const pct = inputFine > 0 ? (kalivu / inputFine) * 100 : 0;
    return { inputFine, outFine, kalivu, pct };
  }, [items, output]);

  const submitMelt = async (e) => {
    e.preventDefault();
    if (!branchId) return toast.error("No branch selected");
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
          output: { weight: Number(output.weight), purity: Number(output.purity) },
        },
      });
      toast.success(`Melt ${res.batch.batch_number} recorded`);
      setMeltOpen(false);
      setItems([{ ...EMPTY_ITEM }]);
      setOutput({ weight: "", purity: 916 });
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const openPurchase = async (id) => {
    try {
      setDetail(await request(`/purchases/${id}`));
    } catch (err) {
      toast.error(err.message);
    }
  };

  const openMelt = async (id) => {
    try {
      setMeltDetail(await request(`/melts/${id}`));
    } catch (err) {
      toast.error(err.message);
    }
  };

  const printPurchase = (d) => {
    const p = d.purchase;
    printDocumentHtml(
      `Purchase ${p.purchase_number}`,
      `<h1>Old-Gold Purchase Voucher — ${p.purchase_number}</h1>
       <div class="meta">Date: ${String(p.purchase_date).slice(0, 10)} · Party: ${p.party_name || p.party_type}${p.party_nic ? ` · NIC: ${p.party_nic}` : ""}${p.party_phone ? ` · ${p.party_phone}` : ""}</div>
       <div class="summary">
         <div><span>Gross / Net Gold</span><span>${formatGrams(p.gross_weight)} / ${formatGrams(p.net_gold_weight ?? p.gross_weight)}</span></div>
         <div><span>Pavan (8g)</span><span>${formatPavan(p.net_gold_weight ?? p.gross_weight)}</span></div>
         <div><span>Gross Value</span><span>${formatCurrency(p.gross_value)}</span></div>
         <div><span>Deductions</span><span>−${formatCurrency(p.total_deduction_amount)}</span></div>
         <div class="total"><span>Net Payable</span><span>${formatCurrency(p.net_payable)}</span></div>
         <div><span>Paid</span><span>${formatCurrency(p.paid_amount)}</span></div>
       </div>`
    );
  };

  const purchaseCols = useMemo(
    () => [
      {
        accessorKey: "purchase_number",
        header: "Number",
        size: 165,
        cell: ({ row }) => (
          <div>
            <span className="font-semibold text-xs tabular-nums">{row.original.purchase_number}</span>
            {row.original.melt_required && (
              <Badge variant="outline" className="ml-1.5 text-[10px] border-orange-500/40 text-orange-600">
                <Flame className="h-2.5 w-2.5 mr-0.5" /> Melt
              </Badge>
            )}
          </div>
        ),
      },
      {
        accessorKey: "purchase_date",
        header: "Date",
        size: 115,
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground whitespace-nowrap">
            {String(row.original.purchase_date).slice(0, 10)}
          </span>
        ),
      },
      {
        accessorKey: "party_name",
        header: "Party / NIC",
        size: 210,
        cell: ({ row }) => (
          <div className="text-xs min-w-0">
            <p className="font-medium truncate">{row.original.party_name || row.original.party_type}</p>
            {(row.original.party_nic || row.original.party_phone) && (
              <p className="text-[10px] text-muted-foreground truncate">
                {[row.original.party_nic, row.original.party_phone].filter(Boolean).join(" · ")}
              </p>
            )}
          </div>
        ),
      },
      {
        accessorKey: "net_weight",
        size: 165,
        header: () => <div className="w-full text-right">Vault Metal (g · Pavan)</div>,
        cell: ({ row }) => (
          <div className="text-right text-xs font-semibold tabular-nums">
            {formatGrams(row.original.net_weight)}
            <span className="block text-[10px] font-normal text-muted-foreground">
              {formatPavan(row.original.net_weight)}
            </span>
          </div>
        ),
      },
      {
        accessorKey: "net_payable",
        size: 145,
        header: () => <div className="w-full text-right">Net Payable</div>,
        cell: ({ row }) => (
          <div className="text-right font-bold text-xs tabular-nums">
            {formatCurrency(row.original.net_payable)}
          </div>
        ),
      },
      {
        accessorKey: "payment_status",
        header: "Status",
        size: 110,
        cell: ({ row }) => (
          <Badge variant="outline" className={cn("capitalize text-[11px]", PAY_STATUS[row.original.payment_status] || "")}>
            {String(row.original.payment_status).replace("_", " ")}
          </Badge>
        ),
      },
      {
        id: "actions",
        size: 100,
        header: () => <div className="w-full text-right">View</div>,
        cell: ({ row }) => (
          <div className="text-right">
            <Button
              variant="ghost"
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                openPurchase(row.original.id);
              }}
            >
              <Eye className="h-4 w-4 mr-1" /> Open
            </Button>
          </div>
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [formatCurrency]
  );

  const meltCols = useMemo(
    () => [
      {
        accessorKey: "batch_number",
        header: "Batch #",
        size: 150,
        cell: ({ row }) => (
          <span className="font-semibold text-xs tabular-nums">{row.original.batch_number}</span>
        ),
      },
      {
        accessorKey: "melt_date",
        header: "Date",
        size: 115,
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground whitespace-nowrap">
            {String(row.original.melt_date).slice(0, 10)}
          </span>
        ),
      },
      {
        accessorKey: "input_fine_weight",
        size: 145,
        header: () => <div className="w-full text-right">Input Fine</div>,
        cell: ({ row }) => (
          <div className="text-right text-xs tabular-nums">
            {formatGrams(row.original.input_fine_weight)}
            <span className="block text-[10px] text-muted-foreground">{formatPavan(row.original.input_fine_weight)}</span>
          </div>
        ),
      },
      {
        accessorKey: "output_fine_weight",
        size: 145,
        header: () => <div className="w-full text-right">Output Fine</div>,
        cell: ({ row }) => (
          <div className="text-right text-xs tabular-nums">
            {formatGrams(row.original.output_fine_weight)}
            <span className="block text-[10px] text-muted-foreground">{formatPavan(row.original.output_fine_weight)}</span>
          </div>
        ),
      },
      {
        accessorKey: "kalivu_weight",
        size: 165,
        header: () => <div className="w-full text-right">Kalivu (கழிவு)</div>,
        cell: ({ row }) => (
          <div className="text-right text-xs font-bold text-rose-600 tabular-nums">
            {formatGrams(row.original.kalivu_weight)} ({Number(row.original.kalivu_pct).toFixed(2)}%)
          </div>
        ),
      },
      {
        id: "actions",
        size: 100,
        header: () => <div className="w-full text-right">View</div>,
        cell: ({ row }) => (
          <div className="text-right">
            <Button
              variant="ghost"
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                openMelt(row.original.id);
              }}
            >
              <Eye className="h-4 w-4 mr-1" /> Open
            </Button>
          </div>
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const totalPayable = purchases.reduce((s, p) => s + Number(p.net_payable || 0), 0);
  const totalMetal = purchases.reduce((s, p) => s + Number(p.net_weight || 0), 0);
  const totalKalivu = batches.reduce((s, b) => s + Number(b.kalivu_weight || 0), 0);

  const statCards = (
    <div className="space-y-3">
      <div className="inline-flex rounded-xl border bg-muted/40 p-1">
        <button
          type="button"
          onClick={() => setTab("purchases")}
          className={cn(
            "px-4 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5",
            tab === "purchases" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground"
          )}
        >
          <PackageCheck className="h-3.5 w-3.5" /> Old-Gold Buyback ({purchases.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("melts")}
          className={cn(
            "px-4 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5",
            tab === "melts" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground"
          )}
        >
          <Flame className="h-3.5 w-3.5" /> Melting / உருக்கு ({batches.length})
        </button>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          {
            label: "Total Buyback Value",
            value: formatCurrency(totalPayable),
            sub: `${purchases.length} purchases`,
            icon: PackageCheck,
            gradient: "from-emerald-500 to-teal-400",
          },
          {
            label: "Metal Acquired (Fine)",
            value: formatGrams(totalMetal),
            sub: formatPavan(totalMetal),
            icon: Scale,
            gradient: "from-amber-500 to-orange-400",
          },
          {
            label: "Total Melt Kalivu (கழிவு)",
            value: formatGrams(totalKalivu),
            sub: formatPavan(totalKalivu),
            icon: Flame,
            gradient: "from-rose-500 to-orange-400",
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
      {tab === "purchases" ? (
        <ResourceManagementLayout
          headerTitle="Purchases & Melting (கொள்முதல் & உருக்கு)"
          data={purchases}
          columns={purchaseCols}
          isLoading={loading}
          storageKey="gold_purchases_table_v2"
          exportFileName="gold-purchases"
          searchColumn="purchase_number"
          searchPlaceholder="Search purchase #…"
          statCardsComponent={statCards}
          addButtonLabel={canManage ? "New Purchase" : undefined}
          onAddClick={canManage ? () => router.push("/gold/purchases/new") : undefined}
          onRowClick={(row) => openPurchase(row.id)}
        />
      ) : (
        <ResourceManagementLayout
          headerTitle="Purchases & Melting (கொள்முதல் & உருக்கு)"
          data={batches}
          columns={meltCols}
          isLoading={loading}
          storageKey="gold_melts_table_v2"
          exportFileName="gold-melts"
          searchColumn="batch_number"
          searchPlaceholder="Search batch #…"
          statCardsComponent={statCards}
          addButtonLabel={canManage ? "New Melt Batch" : undefined}
          onAddClick={canManage ? () => setMeltOpen(true) : undefined}
          onRowClick={(row) => openMelt(row.id)}
        />
      )}

      {/* Slide-over Purchase Detail Sheet */}
      <Sheet open={!!detail} onOpenChange={(v) => !v && setDetail(null)}>
        <SheetContent className="sm:max-w-lg overflow-y-auto">
          {detail?.purchase && (
            <div className="space-y-4">
              <SheetHeader>
                <SheetTitle className="flex items-center justify-between pr-6">
                  <span>{detail.purchase.purchase_number}</span>
                  <Button variant="outline" size="sm" onClick={() => printPurchase(detail)}>
                    <Printer className="h-4 w-4 mr-1.5" /> Print
                  </Button>
                </SheetTitle>
              </SheetHeader>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-lg border p-3">
                  <p className="text-muted-foreground">Party</p>
                  <p className="font-semibold">{detail.purchase.party_name || detail.purchase.party_type}</p>
                  {detail.purchase.party_nic && <p className="text-muted-foreground">NIC: {detail.purchase.party_nic}</p>}
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-muted-foreground">Vault Metal</p>
                  <p className="font-semibold text-emerald-600">{formatGrams(detail.purchase.net_weight)}</p>
                  <p className="text-muted-foreground">{formatPavan(detail.purchase.net_weight)}</p>
                </div>
              </div>
              <div className="rounded-xl bg-muted/40 border p-3.5 text-sm space-y-1">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Gross Value</span>
                  <span>{formatCurrency(detail.purchase.gross_value)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Deductions</span>
                  <span>−{formatCurrency(detail.purchase.total_deduction_amount)}</span>
                </div>
                <div className="flex justify-between font-bold border-t pt-1">
                  <span>Net Payable</span>
                  <span className="text-amber-600">{formatCurrency(detail.purchase.net_payable)}</span>
                </div>
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Paid</span>
                  <span>{formatCurrency(detail.purchase.paid_amount)}</span>
                </div>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      {/* Slide-over Melt Detail Sheet */}
      <Sheet open={!!meltDetail} onOpenChange={(v) => !v && setMeltDetail(null)}>
        <SheetContent className="sm:max-w-lg overflow-y-auto">
          {meltDetail?.batch && (
            <div className="space-y-4">
              <SheetHeader>
                <SheetTitle>{meltDetail.batch.batch_number}</SheetTitle>
              </SheetHeader>
              <div className="space-y-2">
                {(meltDetail.items || []).map((it) => (
                  <div key={it.id} className="rounded-lg border p-2.5 text-xs flex justify-between">
                    <span>{it.description || "Input item"}</span>
                    <span>{formatGrams(it.weight)} @ {it.purity}</span>
                  </div>
                ))}
              </div>
              <div className="rounded-xl bg-muted/40 border p-3.5 text-sm space-y-1">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Input Fine</span>
                  <span>{formatGrams(meltDetail.batch.input_fine_weight)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Output Fine</span>
                  <span>{formatGrams(meltDetail.batch.output_fine_weight)}</span>
                </div>
                <div className="flex justify-between font-bold text-rose-600 border-t pt-1">
                  <span>Kalivu (கழிவு)</span>
                  <span>{formatGrams(meltDetail.batch.kalivu_weight)} ({Number(meltDetail.batch.kalivu_pct).toFixed(2)}%)</span>
                </div>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      {/* New Melt Modal */}
      <Dialog open={meltOpen} onOpenChange={setMeltOpen}>
        <DialogContent className="w-[95vw] sm:max-w-xl max-h-[88vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Record Melt Batch (உருக்கு)</DialogTitle>
          </DialogHeader>
          <form onSubmit={submitMelt} className="grid gap-4 mt-1">
            <div className="space-y-2">
              <Label>Input Items</Label>
              {items.map((it, idx) => (
                <div key={`m-${idx}`} className="flex items-center gap-2">
                  <Input
                    className="flex-1 min-w-0"
                    placeholder="Description"
                    value={it.description}
                    onChange={(e) => setItems(items.map((x, i) => (i === idx ? { ...x, description: e.target.value } : x)))}
                  />
                  <Input
                    className="w-24 shrink-0 tabular-nums"
                    type="number"
                    min="0.001"
                    step="0.001"
                    placeholder="Wt (g)"
                    value={it.weight}
                    onChange={(e) => setItems(items.map((x, i) => (i === idx ? { ...x, weight: e.target.value } : x)))}
                  />
                  <Input
                    className="w-20 shrink-0 tabular-nums"
                    type="number"
                    min="1"
                    max="1000"
                    placeholder="Purity"
                    value={it.purity}
                    onChange={(e) => setItems(items.map((x, i) => (i === idx ? { ...x, purity: e.target.value } : x)))}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="shrink-0"
                    disabled={items.length === 1}
                    onClick={() => setItems(items.filter((_, i) => i !== idx))}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
              <Button type="button" variant="outline" size="sm" onClick={() => setItems([...items, { ...EMPTY_ITEM }])}>
                <Plus className="h-4 w-4 mr-1" /> Add Item
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-3 rounded-xl border p-3">
              <div className="grid gap-1">
                <Label className="text-xs">Output Weight (g)</Label>
                <Input
                  type="number"
                  min="0.001"
                  step="0.001"
                  value={output.weight}
                  onChange={(e) => setOutput({ ...output, weight: e.target.value })}
                  required
                />
              </div>
              <div className="grid gap-1">
                <Label className="text-xs">Output Purity</Label>
                <Input
                  type="number"
                  min="1"
                  max="1000"
                  value={output.purity}
                  onChange={(e) => setOutput({ ...output, purity: e.target.value })}
                  required
                />
              </div>
            </div>
            <div className="rounded-lg bg-muted/40 border p-3 text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Input Fine</span>
                <span>{formatGrams(meltPreview.inputFine)} ({formatPavan(meltPreview.inputFine)})</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Output Fine</span>
                <span>{formatGrams(meltPreview.outFine)} ({formatPavan(meltPreview.outFine)})</span>
              </div>
              <div className="flex justify-between font-bold text-rose-600 border-t pt-1">
                <span>Est. Kalivu (கழிவு)</span>
                <span>{formatGrams(meltPreview.kalivu)} ({meltPreview.pct.toFixed(2)}%)</span>
              </div>
            </div>
            <Button type="submit" disabled={saving} className="bg-amber-600 hover:bg-amber-700 text-white font-bold">
              {saving ? "Saving…" : "Record Melt Batch"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

