"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  PackageCheck,
  Plus,
  Eye,
  Printer,
  Search,
  RefreshCcw,
  Scale,
  Banknote,
  Wallet,
  AlertCircle,
  Flame,
  Download,
} from "lucide-react";
import { PageHeader } from "@/components/general/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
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
import { exportToCSV } from "@/lib/exportUtils";
import { cn } from "@/lib/utils";
import { useGoldApi, formatGrams, printDocumentHtml } from "./gold-api";

const STATUS_BADGE = {
  paid: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  partially_paid: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
  unpaid: "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30",
};

export default function GoldPurchases() {
  const { request, ready } = useGoldApi();
  const { hasPermission } = usePermission();
  const { formatCurrency } = useAppSettings();
  const canManage = hasPermission(PERMISSIONS.GOLD_MANAGE);

  const [purchases, setPurchases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const load = async () => {
    setLoading(true);
    try {
      const data = await request("/purchases?limit=100");
      setPurchases(data.purchases || []);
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

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return purchases.filter((p) => {
      if (statusFilter !== "all" && p.payment_status !== statusFilter) return false;
      if (!q) return true;
      return (
        String(p.purchase_number || "").toLowerCase().includes(q) ||
        String(p.party_name || "").toLowerCase().includes(q) ||
        String(p.party_phone || "").toLowerCase().includes(q)
      );
    });
  }, [purchases, search, statusFilter]);

  const kpis = useMemo(() => {
    const totalPayable = purchases.reduce((s, p) => s + Number(p.net_payable || 0), 0);
    const totalPaid = purchases.reduce((s, p) => s + Number(p.paid_amount || 0), 0);
    const totalMetal = purchases.reduce((s, p) => s + Number(p.net_weight || 0), 0);
    return {
      count: purchases.length,
      totalPayable,
      totalPaid,
      outstanding: Math.max(0, totalPayable - totalPaid),
      totalMetal,
    };
  }, [purchases]);

  const handleExport = () => {
    if (filtered.length === 0) return toast.error("No purchases to export");
    exportToCSV(
      filtered.map((p) => ({
        Number: p.purchase_number,
        Date: String(p.purchase_date).slice(0, 10),
        Party: p.party_name || p.party_type,
        Phone: p.party_phone || "",
        Gross_g: p.gross_weight,
        Stone_g: p.stone_weight || 0,
        Net_Gold_g: p.net_gold_weight ?? p.gross_weight,
        Purity: p.purity,
        Vault_Fine_g: p.net_weight,
        Net_Payable: p.net_payable,
        Paid: p.paid_amount,
        Status: p.payment_status,
      })),
      "gold-purchases.csv"
    );
  };

  const openDetail = async (id) => {
    try {
      const data = await request(`/purchases/${id}`);
      setDetail(data);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const printDetail = (d = detail) => {
    if (!d?.purchase) return;
    const p = d.purchase;
    const dRows = (d.deductions || [])
      .map(
        (row) => `<tr>
          <td>${row.label || row.deduction_type}</td>
          <td>${row.basis} (${row.basis_value})</td>
          <td class="r">${Number(row.weight_effect) > 0 ? formatGrams(row.weight_effect) : "—"}</td>
          <td class="r">${formatCurrency(row.amount)}</td>
        </tr>`
      )
      .join("");
    printDocumentHtml(
      `Purchase Voucher ${p.purchase_number}`,
      `<h1>Gold Purchase Voucher — ${p.purchase_number}</h1>
       <div class="meta">Date: ${String(p.purchase_date).slice(0, 10)} · Party: ${p.party_name || p.party_type}${p.party_phone ? ` (${p.party_phone})` : ""} · Rate: ${formatCurrency(p.rate_per_gram)}/g (${p.rate_purity})</div>
       <table>
         <thead><tr><th>Gross</th><th class="r">Stone</th><th class="r">Net Gold</th><th class="r">Purity</th><th class="r">Fine</th><th class="r">Vault Metal</th><th class="r">Gross Value</th></tr></thead>
         <tbody><tr>
           <td>${formatGrams(p.gross_weight)}</td>
           <td class="r">${formatGrams(p.stone_weight || 0)}</td>
           <td class="r">${formatGrams(p.net_gold_weight ?? p.gross_weight)}</td>
           <td class="r">${p.purity}</td>
           <td class="r">${formatGrams(p.fine_weight)}</td>
           <td class="r">${formatGrams(p.net_weight)}</td>
           <td class="r">${formatCurrency(p.gross_value)}</td>
         </tr></tbody>
       </table>
       ${dRows ? `<table><thead><tr><th>Deduction</th><th>Basis</th><th class="r">Metal Δ</th><th class="r">Amount</th></tr></thead><tbody>${dRows}</tbody></table>` : ""}
       <div class="summary">
         <div><span>Gross Value</span><span>${formatCurrency(p.gross_value)}</span></div>
         <div><span>Total Deductions</span><span>−${formatCurrency(p.total_deduction_amount)}</span></div>
         <div class="total"><span>Net Payable</span><span>${formatCurrency(p.net_payable)}</span></div>
         <div><span>Paid (${p.payment_method || "—"})</span><span>${formatCurrency(p.paid_amount)}</span></div>
         <div><span>Balance Owed</span><span>${formatCurrency(Math.max(0, Number(p.net_payable) - Number(p.paid_amount)))}</span></div>
       </div>`
    );
  };

  return (
    <div className="flex flex-col gap-5 p-6">
      <PageHeader
        title="Gold Purchases"
        icon={PackageCheck}
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={handleExport}>
              <Download className="h-4 w-4 mr-2" />
              Export
            </Button>
            <Button variant="outline" size="sm" onClick={load} disabled={loading}>
              <RefreshCcw className="h-4 w-4 mr-2" />
              Refresh
            </Button>
            {canManage && (
              <Button size="sm" asChild className="bg-amber-600 hover:bg-amber-700 text-white">
                <Link href="/gold/purchases/new">
                  <Plus className="h-4 w-4 mr-2" />
                  New Purchase
                </Link>
              </Button>
            )}
          </div>
        }
      />

      {/* KPI Summary Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="rounded-xl">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Total Purchases</p>
              <p className="text-xl font-bold mt-0.5">{formatCurrency(kpis.totalPayable)}</p>
              <p className="text-[11px] text-muted-foreground">{kpis.count} record(s)</p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-amber-500/10 flex items-center justify-center">
              <Banknote className="h-5 w-5 text-amber-600 dark:text-amber-400" />
            </div>
          </CardContent>
        </Card>
        <Card className="rounded-xl">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Vault Metal Bought</p>
              <p className="text-xl font-bold mt-0.5">{formatGrams(kpis.totalMetal)}</p>
              <p className="text-[11px] text-muted-foreground">fine grams added</p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-emerald-500/10 flex items-center justify-center">
              <Scale className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            </div>
          </CardContent>
        </Card>
        <Card className="rounded-xl">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Total Paid</p>
              <p className="text-xl font-bold mt-0.5">{formatCurrency(kpis.totalPaid)}</p>
              <p className="text-[11px] text-muted-foreground">settled payouts</p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-blue-500/10 flex items-center justify-center">
              <Wallet className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            </div>
          </CardContent>
        </Card>
        <Card className="rounded-xl">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Balance Owed</p>
              <p className={cn("text-xl font-bold mt-0.5", kpis.outstanding > 0.005 ? "text-rose-600 dark:text-rose-400" : "")}>
                {formatCurrency(kpis.outstanding)}
              </p>
              <p className="text-[11px] text-muted-foreground">payable remaining</p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-rose-500/10 flex items-center justify-center">
              <AlertCircle className="h-5 w-5 text-rose-600 dark:text-rose-400" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filter Toolbar + Table */}
      <Card className="rounded-xl">
        <CardContent className="pt-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search purchase #, party, phone…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 h-9"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-40 h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="paid">Paid</SelectItem>
                <SelectItem value="partially_paid">Partially paid</SelectItem>
                <SelectItem value="unpaid">Unpaid</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {loading ? (
            <Skeleton className="h-44" />
          ) : filtered.length === 0 ? (
            <div className="text-center py-12 space-y-2">
              <p className="text-sm text-muted-foreground">No matching gold purchases found.</p>
              {canManage && (
                <Button size="sm" variant="outline" asChild>
                  <Link href="/gold/purchases/new">
                    <Plus className="h-4 w-4 mr-1.5" /> Record First Purchase
                  </Link>
                </Button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs uppercase tracking-wider text-muted-foreground border-b">
                    <th className="py-2.5 pr-4">Number</th>
                    <th className="py-2.5 pr-4">Date</th>
                    <th className="py-2.5 pr-4">Party</th>
                    <th className="py-2.5 pr-4 text-right">Gross / Net</th>
                    <th className="py-2.5 pr-4 text-right">Vault (Fine)</th>
                    <th className="py-2.5 pr-4 text-right">Net Payable</th>
                    <th className="py-2.5 pr-4 text-right">Paid</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((p) => (
                    <tr key={p.id} className="border-b last:border-0 hover:bg-muted/30 transition-colors">
                      <td className="py-3 pr-4">
                        <div className="font-mono font-semibold text-xs">{p.purchase_number}</div>
                        {p.melt_required && (
                          <Badge variant="outline" className="text-[10px] mt-0.5 border-orange-500/40 text-orange-600">
                            <Flame className="h-2.5 w-2.5 mr-0.5" /> Melt
                          </Badge>
                        )}
                      </td>
                      <td className="py-3 pr-4 whitespace-nowrap text-xs text-muted-foreground">
                        {String(p.purchase_date).slice(0, 10)}
                      </td>
                      <td className="py-3 pr-4">
                        <div className="font-medium text-xs">{p.party_name || p.party_type}</div>
                        {p.party_phone && (
                          <div className="text-[11px] text-muted-foreground">{p.party_phone}</div>
                        )}
                      </td>
                      <td className="py-3 pr-4 text-right text-xs whitespace-nowrap">
                        <div>{formatGrams(p.gross_weight)}</div>
                        {Number(p.stone_weight) > 0 && (
                          <div className="text-[11px] text-muted-foreground">
                            net {formatGrams(p.net_gold_weight ?? p.gross_weight)}
                          </div>
                        )}
                      </td>
                      <td className="py-3 pr-4 text-right text-xs font-semibold">
                        {formatGrams(p.net_weight)}
                      </td>
                      <td className="py-3 pr-4 text-right font-semibold text-xs">
                        {formatCurrency(p.net_payable)}
                      </td>
                      <td className="py-3 pr-4 text-right text-xs text-muted-foreground">
                        {formatCurrency(p.paid_amount)}
                      </td>
                      <td className="py-3 pr-4">
                        <Badge
                          variant="outline"
                          className={cn("capitalize text-[11px]", STATUS_BADGE[p.payment_status] || "")}
                        >
                          {String(p.payment_status).replace("_", " ")}
                        </Badge>
                      </td>
                      <td className="py-3 text-right whitespace-nowrap">
                        <Button variant="ghost" size="sm" onClick={() => openDetail(p.id)}>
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

      {/* Voucher Detail & Print Modal */}
      <Dialog open={!!detail} onOpenChange={(v) => !v && setDetail(null)}>
        <DialogContent className="w-[95vw] max-w-2xl sm:max-w-2xl max-h-[85vh] overflow-y-auto">
          {detail?.purchase && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center justify-between pr-6">
                  <span>Purchase Voucher {detail.purchase.purchase_number}</span>
                  <Button variant="outline" size="sm" onClick={() => printDetail(detail)}>
                    <Printer className="h-4 w-4 mr-2" /> Print
                  </Button>
                </DialogTitle>
              </DialogHeader>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                <div className="rounded-lg border p-3">
                  <p className="text-[11px] text-muted-foreground">Gross / Stone</p>
                  <p className="font-semibold text-xs">
                    {formatGrams(detail.purchase.gross_weight)} / {formatGrams(detail.purchase.stone_weight || 0)}
                  </p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-[11px] text-muted-foreground">Net Gold @ Purity</p>
                  <p className="font-semibold text-xs">
                    {formatGrams(detail.purchase.net_gold_weight ?? detail.purchase.gross_weight)} @ {detail.purchase.purity}
                  </p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-[11px] text-muted-foreground">Vault Metal Added</p>
                  <p className="font-semibold text-xs text-emerald-600">
                    {formatGrams(detail.purchase.net_weight)}
                  </p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-[11px] text-muted-foreground">Rate Snapshot</p>
                  <p className="font-semibold text-xs">
                    {formatCurrency(detail.purchase.rate_per_gram)}/g
                  </p>
                </div>
              </div>
              {(detail.deductions || []).length > 0 && (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-muted-foreground border-b">
                      <th className="py-2 pr-3">Deduction</th>
                      <th className="py-2 pr-3">Basis</th>
                      <th className="py-2 pr-3 text-right">Metal Δ</th>
                      <th className="py-2 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.deductions.map((d) => (
                      <tr key={d.id} className="border-b last:border-0">
                        <td className="py-2 pr-3">{d.label || d.deduction_type}</td>
                        <td className="py-2 pr-3 text-xs text-muted-foreground">
                          {d.basis} ({d.basis_value})
                        </td>
                        <td className="py-2 pr-3 text-right text-xs">
                          {Number(d.weight_effect) > 0 ? formatGrams(d.weight_effect) : "—"}
                        </td>
                        <td className="py-2 text-right font-medium">{formatCurrency(d.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              <div className="rounded-lg bg-muted/50 border p-3 text-sm grid gap-1">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Gross Value</span>
                  <span>{formatCurrency(detail.purchase.gross_value)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Total Deductions</span>
                  <span>−{formatCurrency(detail.purchase.total_deduction_amount)}</span>
                </div>
                <div className="flex justify-between font-bold border-t pt-1">
                  <span>Net Payable</span>
                  <span className="text-amber-600 dark:text-amber-400">
                    {formatCurrency(detail.purchase.net_payable)}
                  </span>
                </div>
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Paid ({detail.purchase.payment_method || "—"})</span>
                  <span>{formatCurrency(detail.purchase.paid_amount)}</span>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
