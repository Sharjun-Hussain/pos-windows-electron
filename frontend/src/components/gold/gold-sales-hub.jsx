"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Clock, Eye, Lock, Printer, Scale, ShoppingCart } from "lucide-react";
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
  formatGrams,
  formatPavan,
  gramsToPavan,
  pavanToGrams,
  fetchOrgList,
  printDocumentHtml,
  SL_PURITY_PRESETS,
  karatLabel,
} from "./gold-api";

const PAY_STATUS = {
  paid: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  partially_paid: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
  unpaid: "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30",
};

const LOCK_STATUS = {
  locked: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
  converted: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  expired: "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30",
};

const EMPTY_LOCK = {
  customer_id: "",
  party_name: "",
  purity: 916,
  gross_weight: "",
  gross_pavan: "",
  quoted_amount: "",
  validity_hours: "",
  notes: "",
};

export default function GoldSalesHub({ defaultTab = "sales" }) {
  const { request, branchId, token, ready } = useGoldApi();
  const { hasPermission } = usePermission();
  const { formatCurrency } = useAppSettings();
  const canManage = hasPermission(PERMISSIONS.GOLD_MANAGE);

  const [tab, setTab] = useState(defaultTab);
  const [sales, setSales] = useState([]);
  const [locks, setLocks] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState(null);
  const [lockOpen, setLockOpen] = useState(false);
  const [lockForm, setLockForm] = useState(EMPTY_LOCK);
  const [saving, setSaving] = useState(false);
  const [expiring, setExpiring] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [sRes, lRes] = await Promise.all([
        request("/sales?limit=200"),
        request("/rate-locks?limit=200"),
      ]);
      setSales(sRes.sales || []);
      setLocks(lRes.locks || []);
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

  useEffect(() => {
    if (!token) return;
    fetchOrgList(token, "/customers?size=200").then(setCustomers);
  }, [token]);

  const customerName = (id) =>
    customers.find((c) => String(c.id) === String(id))?.name || null;

  const openDetail = async (id) => {
    try {
      const data = await request(`/sales/${id}`);
      setDetail(data);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const printInvoice = (d = detail) => {
    if (!d?.sale) return;
    const s = d.sale;
    const rows = (d.items || [])
      .map(
        (it) => `<tr>
          <td>${it.item_description || "Gold item"}${it.hallmark ? ` (${it.hallmark})` : ""}</td>
          <td class="r">${formatGrams(it.gross_weight)}</td>
          <td class="r">${formatGrams(it.net_gold_weight ?? it.gross_weight)}</td>
          <td class="r">${formatPavan(it.net_gold_weight ?? it.gross_weight)}</td>
          <td class="r">${it.purity}</td>
          <td class="r">${formatCurrency(it.net_amount)}</td>
        </tr>`
      )
      .join("");
    printDocumentHtml(
      `Invoice ${s.sale_number}`,
      `<h1>Gold Invoice — ${s.sale_number}</h1>
       <div class="meta">Date: ${String(s.sale_date).slice(0, 10)} · Rate: ${formatCurrency(s.rate_per_gram)}/g (${s.rate_purity})</div>
       <table>
         <thead><tr><th>Item</th><th class="r">Gross</th><th class="r">Net Gold</th><th class="r">Pavan</th><th class="r">Purity</th><th class="r">Amount</th></tr></thead>
         <tbody>${rows}</tbody>
       </table>
       <div class="summary">
         <div><span>Gold Value</span><span>${formatCurrency(s.gross_value)}</span></div>
         <div><span>Charges (சேதாரம்/கூலி)</span><span>+${formatCurrency(s.total_deduction_amount)}</span></div>
         ${Number(s.tax_amount) > 0 ? `<div><span>Tax</span><span>+${formatCurrency(s.tax_amount)}</span></div>` : ""}
         <div class="total"><span>Invoice Total</span><span>${formatCurrency(s.net_amount)}</span></div>
         ${Number(s.exchange_amount) > 0 ? `<div><span>Old-Gold Exchange</span><span>−${formatCurrency(s.exchange_amount)}</span></div>` : ""}
         <div><span>Paid</span><span>${formatCurrency(s.paid_amount)}</span></div>
       </div>`
    );
  };

  const syncLockWt = (field, val) => {
    const n = Number(val);
    if (field === "g") {
      setLockForm((p) => ({
        ...p,
        gross_weight: val,
        gross_pavan: val && Number.isFinite(n) ? gramsToPavan(n).toFixed(3) : "",
      }));
    } else {
      setLockForm((p) => ({
        ...p,
        gross_pavan: val,
        gross_weight: val && Number.isFinite(n) ? pavanToGrams(n).toFixed(3) : "",
      }));
    }
  };

  const submitLock = async (e) => {
    e.preventDefault();
    if (!branchId) return toast.error("No branch selected");
    if (!(Number(lockForm.gross_weight) > 0) && !(Number(lockForm.quoted_amount) > 0)) {
      return toast.error("Enter weight or quoted amount");
    }
    setSaving(true);
    try {
      const res = await request("/rate-locks", {
        method: "POST",
        body: {
          branch_id: branchId,
          ...(lockForm.customer_id ? { customer_id: lockForm.customer_id } : {}),
          ...(lockForm.party_name ? { party_name: lockForm.party_name } : {}),
          purity: Number(lockForm.purity),
          ...(Number(lockForm.gross_weight) > 0 ? { gross_weight: Number(lockForm.gross_weight) } : {}),
          ...(Number(lockForm.quoted_amount) > 0 ? { quoted_amount: Number(lockForm.quoted_amount) } : {}),
          ...(Number(lockForm.validity_hours) > 0 ? { validity_hours: Number(lockForm.validity_hours) } : {}),
          ...(lockForm.notes ? { notes: lockForm.notes } : {}),
        },
      });
      toast.success(`Rate lock ${res.lock.lock_number} created`);
      setLockOpen(false);
      setLockForm(EMPTY_LOCK);
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const expireLocks = async () => {
    setExpiring(true);
    try {
      const res = await request("/rate-locks/expire", { method: "POST" });
      toast.success(`${res.expired || 0} stale lock(s) expired`);
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setExpiring(false);
    }
  };

  const saleCols = useMemo(
    () => [
      {
        accessorKey: "sale_number",
        header: "Invoice #",
        size: 145,
        cell: ({ row }) => (
          <span className="font-semibold text-xs tabular-nums">{row.original.sale_number}</span>
        ),
      },
      {
        accessorKey: "sale_date",
        header: "Date",
        size: 115,
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground whitespace-nowrap">
            {String(row.original.sale_date).slice(0, 10)}
          </span>
        ),
      },
      {
        accessorKey: "gross_weight",
        size: 155,
        header: () => <div className="w-full text-right">Weight (g · Pavan)</div>,
        cell: ({ row }) => (
          <div className="text-right text-xs tabular-nums">
            {formatGrams(row.original.net_gold_weight ?? row.original.gross_weight)}
            <span className="block text-[10px] text-muted-foreground">
              {formatPavan(row.original.net_gold_weight ?? row.original.gross_weight)}
            </span>
          </div>
        ),
      },
      {
        accessorKey: "net_amount",
        size: 140,
        header: () => <div className="w-full text-right">Total</div>,
        cell: ({ row }) => (
          <div className="text-right font-bold text-xs tabular-nums">
            {formatCurrency(row.original.net_amount)}
          </div>
        ),
      },
      {
        accessorKey: "paid_amount",
        size: 140,
        header: () => <div className="w-full text-right">Paid</div>,
        cell: ({ row }) => (
          <div className="text-right text-xs text-muted-foreground tabular-nums">
            {formatCurrency(row.original.paid_amount)}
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
                openDetail(row.original.id);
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

  const lockCols = useMemo(
    () => [
      {
        accessorKey: "lock_number",
        header: "Lock #",
        size: 140,
        cell: ({ row }) => (
          <span className="font-semibold text-xs tabular-nums">{row.original.lock_number}</span>
        ),
      },
      {
        id: "customer",
        header: "Customer",
        size: 190,
        cell: ({ row }) => (
          <span className="text-xs block truncate">
            {customerName(row.original.customer_id) || row.original.party_name || "—"}
          </span>
        ),
      },
      {
        accessorKey: "purity",
        header: "Purity",
        size: 95,
        cell: ({ row }) => (
          <Badge variant="secondary" className="text-[11px]">
            {karatLabel(row.original.purity)}
          </Badge>
        ),
      },
      {
        accessorKey: "gross_weight",
        size: 155,
        header: () => <div className="w-full text-right">Weight (g · Pavan)</div>,
        cell: ({ row }) =>
          Number(row.original.gross_weight) > 0 ? (
            <div className="text-right text-xs tabular-nums">
              {formatGrams(row.original.gross_weight)}
              <span className="block text-[10px] text-muted-foreground">
                {formatPavan(row.original.gross_weight)}
              </span>
            </div>
          ) : (
            <div className="text-right text-xs">—</div>
          ),
      },
      {
        accessorKey: "rate_per_gram",
        size: 135,
        header: () => <div className="w-full text-right">Locked / g</div>,
        cell: ({ row }) => (
          <div className="text-right font-semibold text-xs text-amber-600 tabular-nums">
            {formatCurrency(row.original.rate_per_gram)}
          </div>
        ),
      },
      {
        accessorKey: "expires_at",
        header: "Expires",
        size: 150,
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground whitespace-nowrap">
            {String(row.original.expires_at).slice(0, 16).replace("T", " ")}
          </span>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        size: 110,
        cell: ({ row }) => (
          <Badge variant="outline" className={cn("capitalize text-[11px]", LOCK_STATUS[row.original.status] || "")}>
            {row.original.status}
          </Badge>
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [formatCurrency, customers]
  );

  const totalSales = sales.reduce((s, x) => s + Number(x.net_amount || 0), 0);
  const totalMetal = sales.reduce((s, x) => s + Number(x.fine_weight || 0), 0);
  const activeLocks = locks.filter((l) => l.status === "locked").length;

  const statCards = (
    <div className="space-y-3">
      <div className="inline-flex rounded-xl border bg-muted/40 p-1">
        <button
          type="button"
          onClick={() => setTab("sales")}
          className={cn(
            "px-4 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5",
            tab === "sales" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground"
          )}
        >
          <ShoppingCart className="h-3.5 w-3.5" /> Sales History ({sales.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("locks")}
          className={cn(
            "px-4 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5",
            tab === "locks" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground"
          )}
        >
          <Lock className="h-3.5 w-3.5" /> Rate Locks ({activeLocks} active)
        </button>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          {
            label: "Total Sales",
            value: formatCurrency(totalSales),
            sub: `${sales.length} invoices`,
            icon: ShoppingCart,
            gradient: "from-emerald-500 to-teal-400",
          },
          {
            label: "Fine Gold Sold",
            value: formatGrams(totalMetal),
            sub: formatPavan(totalMetal),
            icon: Scale,
            gradient: "from-amber-500 to-orange-400",
          },
          {
            label: "Active Rate Locks",
            value: activeLocks,
            sub: `${locks.length} total locks`,
            icon: Lock,
            gradient: "from-indigo-500 to-blue-400",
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
      {tab === "sales" ? (
        <ResourceManagementLayout
          headerTitle="Sales & Rate Locks (விற்பனை)"
          data={sales}
          columns={saleCols}
          isLoading={loading}
          storageKey="gold_sales_table_v1"
          exportFileName="gold-sales"
          searchColumn="sale_number"
          searchPlaceholder="Search invoice #…"
          statCardsComponent={statCards}
          onRowClick={(row) => openDetail(row.id)}
          extraActions={
            <Button size="sm" asChild className="bg-amber-600 hover:bg-amber-700 text-white">
              <Link href="/pos">Go to POS</Link>
            </Button>
          }
        />
      ) : (
        <ResourceManagementLayout
          headerTitle="Sales & Rate Locks (விற்பனை)"
          data={locks}
          columns={lockCols}
          isLoading={loading}
          storageKey="gold_locks_table_v1"
          exportFileName="gold-rate-locks"
          searchColumn="lock_number"
          searchPlaceholder="Search lock #…"
          statCardsComponent={statCards}
          addButtonLabel={canManage ? "New Rate Lock" : undefined}
          onAddClick={canManage ? () => setLockOpen(true) : undefined}
          extraActions={
            canManage ? (
              <Button variant="outline" size="sm" onClick={expireLocks} disabled={expiring}>
                <Clock className="h-4 w-4 mr-1.5" />
                {expiring ? "Checking…" : "Expire Stale"}
              </Button>
            ) : null
          }
        />
      )}

      {/* Slide-over Sale Detail Sheet */}
      <Sheet open={!!detail} onOpenChange={(v) => !v && setDetail(null)}>
        <SheetContent className="sm:max-w-lg overflow-y-auto">
          {detail?.sale && (
            <div className="space-y-4">
              <SheetHeader>
                <SheetTitle className="flex items-center justify-between pr-6">
                  <span>{detail.sale.sale_number}</span>
                  <Button variant="outline" size="sm" onClick={() => printInvoice(detail)}>
                    <Printer className="h-4 w-4 mr-1.5" /> Print
                  </Button>
                </SheetTitle>
              </SheetHeader>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-lg border p-3">
                  <p className="text-muted-foreground">Date</p>
                  <p className="font-semibold">{String(detail.sale.sale_date).slice(0, 10)}</p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-muted-foreground">Rate Snapshot</p>
                  <p className="font-semibold">{formatCurrency(detail.sale.rate_per_gram)}/g</p>
                </div>
              </div>
              <div className="space-y-2">
                {(detail.items || []).map((it) => (
                  <div key={it.id} className="rounded-lg border p-3 text-xs flex justify-between">
                    <div>
                      <p className="font-semibold">{it.item_description || "Gold item"}</p>
                      <p className="text-muted-foreground">
                        {formatGrams(it.net_gold_weight ?? it.gross_weight)} ({formatPavan(it.net_gold_weight ?? it.gross_weight)}) · {karatLabel(it.purity)}
                      </p>
                    </div>
                    <span className="font-bold">{formatCurrency(it.net_amount)}</span>
                  </div>
                ))}
              </div>
              <div className="rounded-xl bg-muted/40 border p-3.5 text-sm space-y-1">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Gold Value</span>
                  <span>{formatCurrency(detail.sale.gross_value)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Charges (சேதாரம் / கூலி)</span>
                  <span>+{formatCurrency(detail.sale.total_deduction_amount)}</span>
                </div>
                {Number(detail.sale.tax_amount) > 0 && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Tax</span>
                    <span>+{formatCurrency(detail.sale.tax_amount)}</span>
                  </div>
                )}
                <div className="flex justify-between font-bold border-t pt-1">
                  <span>Invoice Total</span>
                  <span className="text-amber-600">{formatCurrency(detail.sale.net_amount)}</span>
                </div>
                {Number(detail.sale.exchange_amount) > 0 && (
                  <div className="flex justify-between text-emerald-600">
                    <span>Old-Gold Exchange</span>
                    <span>−{formatCurrency(detail.sale.exchange_amount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Paid</span>
                  <span>{formatCurrency(detail.sale.paid_amount)}</span>
                </div>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      {/* Create Rate Lock Modal */}
      <Dialog open={lockOpen} onOpenChange={setLockOpen}>
        <DialogContent className="w-[95vw] sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>New Rate Lock (விலை பூட்டு)</DialogTitle>
          </DialogHeader>
          <form onSubmit={submitLock} className="grid gap-3.5 mt-1">
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label>Customer</Label>
                <Select
                  value={lockForm.customer_id || "none"}
                  onValueChange={(v) => setLockForm({ ...lockForm, customer_id: v === "none" ? "" : v })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Walk-in" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Walk-in</SelectItem>
                    {customers.map((c) => (
                      <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="lk_name">Party Name</Label>
                <Input
                  id="lk_name"
                  value={lockForm.party_name}
                  onChange={(e) => setLockForm({ ...lockForm, party_name: e.target.value })}
                />
              </div>
            </div>
            <div className="grid grid-cols-5 gap-1">
              {SL_PURITY_PRESETS.map((p) => (
                <button
                  type="button"
                  key={p.purity}
                  onClick={() => setLockForm({ ...lockForm, purity: p.purity })}
                  className={cn(
                    "py-1.5 rounded-lg border text-xs font-bold",
                    Number(lockForm.purity) === p.purity
                      ? "bg-amber-500 text-white border-amber-500"
                      : "bg-muted/40 text-muted-foreground"
                  )}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="lk_pavan">Weight (பவுன் / 8g)</Label>
                <Input
                  id="lk_pavan"
                  type="number"
                  min="0.001"
                  step="0.001"
                  value={lockForm.gross_pavan}
                  onChange={(e) => syncLockWt("p", e.target.value)}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="lk_g">Weight (g)</Label>
                <Input
                  id="lk_g"
                  type="number"
                  min="0.001"
                  step="0.001"
                  value={lockForm.gross_weight}
                  onChange={(e) => syncLockWt("g", e.target.value)}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="lk_amt">Quoted Amount (optional)</Label>
                <Input
                  id="lk_amt"
                  type="number"
                  min="0"
                  step="0.01"
                  value={lockForm.quoted_amount}
                  onChange={(e) => setLockForm({ ...lockForm, quoted_amount: e.target.value })}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="lk_hrs">Valid Hours</Label>
                <Input
                  id="lk_hrs"
                  type="number"
                  min="1"
                  max="720"
                  placeholder="Default"
                  value={lockForm.validity_hours}
                  onChange={(e) => setLockForm({ ...lockForm, validity_hours: e.target.value })}
                />
              </div>
            </div>
            <Button type="submit" disabled={saving} className="bg-amber-600 hover:bg-amber-700 text-white font-bold">
              {saving ? "Locking…" : "Create Rate Lock"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

