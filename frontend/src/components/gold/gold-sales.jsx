"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { ShoppingCart, Plus, Trash2, Eye, Printer } from "lucide-react";
import { PageHeader } from "@/components/general/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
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
import {
  useGoldApi,
  formatGrams,
  calcFineWeight,
  calcGoldValue,
  fetchOrgList,
  printDocumentHtml,
} from "./gold-api";

const EMPTY_ITEM = {
  tag_id: "",
  description: "",
  hallmark: "",
  gross_weight: "",
  stone_weight: "0",
  purity: 916,
};

const EMPTY = {
  seetharam_pct: "0",
  kooli_amount: "0",
  gold_tax_pct: "0",
  charge_tax_pct: "0",
  use_exchange: false,
  ex_gross: "",
  ex_stone: "0",
  ex_purity: 916,
  ex_kalivu: "0",
  paid_amount: "",
  payment_method: "cash",
  customer_id: "",
  rate_lock_id: "",
  use_credit: false,
  credit_mode: "fixed_money",
  installment_count: "4",
};

export default function GoldSales() {
  const { request, branchId, token, ready } = useGoldApi();
  const { hasPermission } = usePermission();
  const { formatCurrency } = useAppSettings();
  const canManage = hasPermission(PERMISSIONS.GOLD_MANAGE);

  const [sales, setSales] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [locks, setLocks] = useState([]);
  const [tags, setTags] = useState([]);
  const [activeRate, setActiveRate] = useState(null);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [items, setItems] = useState([{ ...EMPTY_ITEM }]);
  const [form, setForm] = useState(EMPTY);
  const [detail, setDetail] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const data = await request("/sales?limit=50");
      setSales(data.sales || []);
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
    if (!token || !ready) return;
    fetchOrgList(token, "/customers?size=200").then(setCustomers);
    request("/rate-locks?status=locked&limit=100")
      .then((d) => setLocks(d.locks || []))
      .catch(() => setLocks([]));
    request("/tags?status=available,reserved&limit=200")
      .then((d) => setTags(d.tags || []))
      .catch(() => setTags([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, ready]);

  // Filter rate locks to match branch + customer (customer-owned lock cannot
  // be used by a walk-in or another customer on the backend).
  const eligibleLocks = useMemo(
    () =>
      locks.filter((l) => {
        if (branchId && String(l.branch_id) !== String(branchId)) return false;
        if (l.customer_id) {
          return (
            Boolean(form.customer_id) &&
            String(l.customer_id) === String(form.customer_id)
          );
        }
        return true;
      }),
    [locks, branchId, form.customer_id]
  );

  const selectedLock = useMemo(
    () => eligibleLocks.find((l) => l.id === form.rate_lock_id) || null,
    [eligibleLocks, form.rate_lock_id]
  );

  const primaryPurity = Number(items[0]?.purity) || 916;
  useEffect(() => {
    if (!ready || !open || selectedLock) return;
    if (!(primaryPurity > 0 && primaryPurity <= 1000)) {
      setActiveRate(null);
      return;
    }
    request(`/rates/current?purity=${primaryPurity}`)
      .then((r) => setActiveRate(r))
      .catch(() => setActiveRate(null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, open, primaryPurity, selectedLock]);

  const setItem = (i, patch) =>
    setItems(items.map((it, idx) => (idx === i ? { ...it, ...patch } : it)));

  const branchTags = useMemo(
    () =>
      tags.filter(
        (t) => !branchId || String(t.branch_id) === String(branchId)
      ),
    [tags, branchId]
  );

  const preview = useMemo(() => {
    const ratePerGram = selectedLock
      ? Number(selectedLock.rate_per_gram)
      : Number(activeRate?.rate_per_gram || 0);
    const ratePurity = selectedLock
      ? Number(selectedLock.purity)
      : Number(activeRate?.purity || 0);

    const grossWeight = items.reduce(
      (s, it) => s + (Number(it.gross_weight) || 0),
      0
    );
    const netGoldWeight = items.reduce(
      (s, it) =>
        s +
        Math.max(
          0,
          (Number(it.gross_weight) || 0) - (Number(it.stone_weight) || 0)
        ),
      0
    );
    const fineWeight = items.reduce((s, it) => {
      const ng = Math.max(
        0,
        (Number(it.gross_weight) || 0) - (Number(it.stone_weight) || 0)
      );
      return s + calcFineWeight(ng, it.purity);
    }, 0);
    const avgPurity =
      netGoldWeight > 0 ? (fineWeight / netGoldWeight) * 1000 : 0;
    const goldVal =
      ratePerGram > 0 && ratePurity > 0
        ? calcGoldValue(netGoldWeight, avgPurity, ratePerGram, ratePurity)
        : 0;
    const seethVal = (goldVal * (Number(form.seetharam_pct) || 0)) / 100;
    const kooliVal = Number(form.kooli_amount) || 0;
    const charges = seethVal + kooliVal;
    const taxVal =
      (goldVal * (Number(form.gold_tax_pct) || 0)) / 100 +
      (charges * (Number(form.charge_tax_pct) || 0)) / 100;
    const netAmount = goldVal + charges + taxVal;

    let exEst = 0;
    if (form.use_exchange && Number(form.ex_gross) > 0 && ratePerGram > 0 && ratePurity > 0) {
      const exNet = Math.max(
        0,
        (Number(form.ex_gross) || 0) - (Number(form.ex_stone) || 0)
      );
      const exFine = calcFineWeight(exNet, form.ex_purity);
      const exPayableFine = Math.max(0, exFine - (Number(form.ex_kalivu) || 0));
      exEst = Math.min(
        netAmount,
        (exPayableFine * 1000 * ratePerGram) / ratePurity
      );
    }

    const afterExchange = Math.max(0, netAmount - exEst);
    const paid = Math.min(afterExchange, Number(form.paid_amount) || 0);
    const lockWeightExceeded =
      selectedLock &&
      Number(selectedLock.gross_weight) > 0 &&
      grossWeight > Number(selectedLock.gross_weight) + 0.0000005;

    return {
      ratePerGram,
      ratePurity,
      grossWeight,
      netGoldWeight,
      fineWeight,
      goldVal,
      seethVal,
      kooliVal,
      taxVal,
      exEst,
      afterExchange,
      netAmount,
      balance: Math.max(0, afterExchange - paid),
      lockWeightExceeded,
    };
  }, [items, form, activeRate, selectedLock]);

  const openDetail = async (id) => {
    try {
      const data = await request(`/sales/${id}`);
      setDetail(data);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const printDetail = () => {
    if (!detail?.sale) return;
    const s = detail.sale;
    const rows = (detail.items || [])
      .map(
        (it) => `<tr>
          <td>${it.item_description || "Gold item"}${it.hallmark ? ` (${it.hallmark})` : ""}</td>
          <td class="r">${formatGrams(it.gross_weight)}</td>
          <td class="r">${it.purity}</td>
          <td class="r">${formatGrams(it.fine_weight)}</td>
          <td class="r">${formatCurrency(it.gross_value)}</td>
          <td class="r">${formatCurrency(it.net_amount)}</td>
        </tr>`
      )
      .join("");
    printDocumentHtml(
      `Invoice ${s.sale_number}`,
      `<h1>Gold Sale ${s.sale_number}</h1>
       <div class="meta">Date: ${String(s.sale_date).slice(0, 10)} · Rate: ${formatCurrency(s.rate_per_gram)}/g (${s.rate_purity})</div>
       <table>
         <thead><tr><th>Item</th><th class="r">Gross</th><th class="r">Purity</th><th class="r">Fine</th><th class="r">Gold</th><th class="r">Line Total</th></tr></thead>
         <tbody>${rows}</tbody>
       </table>
       <div class="summary">
         <div><span>Gold Value</span><span>${formatCurrency(s.gross_value)}</span></div>
         <div><span>Charges (சேதாரம்/கூலி)</span><span>+${formatCurrency(s.total_deduction_amount)}</span></div>
         <div class="total"><span>Net Total</span><span>${formatCurrency(s.net_amount)}</span></div>
         <div><span>Paid</span><span>${formatCurrency(s.paid_amount)}</span></div>
       </div>`
    );
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!branchId) {
      toast.error("No branch selected for your account");
      return;
    }
    if (form.use_credit && !form.customer_id) {
      toast.error("Credit sales need a customer");
      return;
    }
    const validItems = items.filter((it) => Number(it.gross_weight) > 0);
    if (validItems.length === 0) {
      toast.error("Add at least one item with weight > 0");
      return;
    }
    if (preview.lockWeightExceeded) {
      toast.error(
        `Total weight exceeds locked weight (${formatGrams(selectedLock.gross_weight)})`
      );
      return;
    }
    setSaving(true);
    try {
      const charges = [];
      if (Number(form.seetharam_pct) > 0) {
        charges.push({
          deduction_type: "setharam",
          label: "சேதாரம்",
          basis: "percent_of_value",
          basis_value: Number(form.seetharam_pct),
        });
      }
      if (Number(form.kooli_amount) > 0) {
        charges.push({
          deduction_type: "kooli",
          label: "கூலி",
          basis: "flat_amount",
          basis_value: Number(form.kooli_amount),
        });
      }

      const body = {
        branch_id: branchId,
        ...(form.customer_id ? { customer_id: form.customer_id } : {}),
        ...(form.rate_lock_id && selectedLock
          ? { rate_lock_id: form.rate_lock_id }
          : {}),
        items: validItems.map((it) =>
          it.tag_id
            ? { tag_id: it.tag_id }
            : {
                description: it.description || "Gold item",
                ...(it.hallmark ? { hallmark: it.hallmark } : {}),
                gross_weight: Number(it.gross_weight),
                stone_weight: Number(it.stone_weight) || 0,
                purity: Number(it.purity),
              }
        ),
        charges,
        gold_tax_pct: Number(form.gold_tax_pct) || 0,
        charge_tax_pct: Number(form.charge_tax_pct) || 0,
        ...(form.use_exchange && Number(form.ex_gross) > 0
          ? {
              exchange: {
                gross_weight: Number(form.ex_gross),
                stone_weight: Number(form.ex_stone) || 0,
                purity: Number(form.ex_purity) || primaryPurity,
                kalivu_weight: Number(form.ex_kalivu) || 0,
              },
            }
          : {}),
        paid_amount: Number(form.paid_amount) || 0,
        payment_method: form.payment_method,
      };
      if (form.use_credit) {
        body.credit = {
          mode: form.credit_mode,
          installments: {
            count: Number(form.installment_count) || 4,
            interval_days: 30,
          },
        };
      }

      const res = await request("/sales", { method: "POST", body });
      const sale = res.sale;
      toast.success(
        `Sale ${sale.sale_number} recorded — ${formatCurrency(sale.net_amount)}` +
          (res.creditAccount
            ? ` on credit ${res.creditAccount.account_number}`
            : "")
      );
      setOpen(false);
      setItems([{ ...EMPTY_ITEM }]);
      setForm(EMPTY);
      load();
      request("/rate-locks?status=locked&limit=100")
        .then((d) => setLocks(d.locks || []))
        .catch(() => {});
      request("/tags?status=available,reserved&limit=200")
        .then((d) => setTags(d.tags || []))
        .catch(() => {});
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 p-6">
      <PageHeader
        title="Gold Sales"
        icon={ShoppingCart}
        actions={
          canManage ? (
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild>
                <Button size="sm">
                  <Plus className="h-4 w-4 mr-2" />
                  New Sale
                </Button>
              </DialogTrigger>
              <DialogContent className="w-[95vw] max-h-[85vh] overflow-y-auto max-w-2xl sm:max-w-2xl">
                <DialogHeader>
                  <DialogTitle>Record Gold Sale</DialogTitle>
                </DialogHeader>
                <form onSubmit={submit} className="grid gap-4 mt-2">
                  <div>
                    <Label className="mb-2 block">Items</Label>
                    <div className="grid gap-2">
                      {items.map((it, i) => (
                        <div key={i} className="grid gap-2 rounded-md border p-2">
                          {branchTags.length > 0 && (
                            <Select
                              value={it.tag_id || "manual"}
                              onValueChange={(v) => {
                                if (v === "manual") {
                                  setItem(i, { tag_id: "" });
                                  return;
                                }
                                const tag = branchTags.find((t) => t.id === v);
                                if (tag) {
                                  setItem(i, {
                                    tag_id: tag.id,
                                    description: tag.description,
                                    hallmark: tag.huid || "",
                                    gross_weight: String(tag.gross_weight),
                                    stone_weight: String(tag.stone_weight || 0),
                                    purity: Number(tag.purity),
                                  });
                                }
                              }}
                            >
                              <SelectTrigger>
                                <SelectValue placeholder="Manual entry or pick a tag" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="manual">
                                  Manual weight entry
                                </SelectItem>
                                {branchTags.map((t) => (
                                  <SelectItem key={t.id} value={t.id}>
                                    {t.tag_code} — {t.description} (
                                    {formatGrams(t.net_gold_weight)} @ {t.purity})
                                    {t.status === "reserved" ? " · On approval" : ""}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          )}
                          <div className="grid grid-cols-[1fr_90px_76px_72px_68px_36px] gap-2">
                            <Input
                              placeholder="Description"
                              value={it.description}
                              disabled={Boolean(it.tag_id)}
                              onChange={(e) =>
                                setItem(i, { description: e.target.value })
                              }
                            />
                            <Input
                              placeholder="HUID"
                              value={it.hallmark}
                              disabled={Boolean(it.tag_id)}
                              onChange={(e) =>
                                setItem(i, { hallmark: e.target.value })
                              }
                            />
                            <Input
                              type="number"
                              min="0.001"
                              step="0.001"
                              placeholder="Gross g"
                              value={it.gross_weight}
                              disabled={Boolean(it.tag_id)}
                              onChange={(e) =>
                                setItem(i, { gross_weight: e.target.value })
                              }
                              required
                            />
                            <Input
                              type="number"
                              min="0"
                              step="0.001"
                              placeholder="Stone g"
                              value={it.stone_weight}
                              disabled={Boolean(it.tag_id)}
                              onChange={(e) =>
                                setItem(i, { stone_weight: e.target.value })
                              }
                            />
                            <Input
                              type="number"
                              min="1"
                              max="1000"
                              placeholder="Purity"
                              value={it.purity}
                              disabled={Boolean(it.tag_id)}
                              onChange={(e) =>
                                setItem(i, { purity: e.target.value })
                              }
                              required
                            />
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              disabled={items.length === 1}
                              onClick={() =>
                                setItems(items.filter((_, idx) => idx !== i))
                              }
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="mt-2"
                      onClick={() =>
                        setItems([
                          ...items,
                          { ...EMPTY_ITEM, purity: primaryPurity },
                        ])
                      }
                    >
                      <Plus className="h-4 w-4 mr-1" /> Add Item
                    </Button>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="grid gap-2">
                      <Label>Customer (optional)</Label>
                      <Select
                        value={form.customer_id || "walkin"}
                        onValueChange={(v) =>
                          setForm({
                            ...form,
                            customer_id: v === "walkin" ? "" : v,
                            rate_lock_id: "",
                          })
                        }
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Walk-in" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="walkin">Walk-in</SelectItem>
                          {customers.map((c) => (
                            <SelectItem key={c.id} value={c.id}>
                              {c.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid gap-2">
                      <Label>Rate Lock (optional)</Label>
                      <Select
                        value={form.rate_lock_id || "none"}
                        onValueChange={(v) =>
                          setForm({
                            ...form,
                            rate_lock_id: v === "none" ? "" : v,
                          })
                        }
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Use today's rate" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">
                            Use today&apos;s rate
                          </SelectItem>
                          {eligibleLocks.map((l) => (
                            <SelectItem key={l.id} value={l.id}>
                              {l.lock_number} — {formatGrams(l.gross_weight)} @{" "}
                              {formatCurrency(l.rate_per_gram)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="grid grid-cols-4 gap-3">
                    <div className="grid gap-2">
                      <Label htmlFor="seetharam">சேதாரம் (%)</Label>
                      <Input
                        id="seetharam"
                        type="number"
                        min="0"
                        step="0.01"
                        value={form.seetharam_pct}
                        onChange={(e) =>
                          setForm({ ...form, seetharam_pct: e.target.value })
                        }
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="kooli">கூலி (flat)</Label>
                      <Input
                        id="kooli"
                        type="number"
                        min="0"
                        step="0.01"
                        value={form.kooli_amount}
                        onChange={(e) =>
                          setForm({ ...form, kooli_amount: e.target.value })
                        }
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="gold_tax">Gold Tax %</Label>
                      <Input
                        id="gold_tax"
                        type="number"
                        min="0"
                        max="100"
                        step="0.01"
                        value={form.gold_tax_pct}
                        onChange={(e) =>
                          setForm({ ...form, gold_tax_pct: e.target.value })
                        }
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="charge_tax">Making Tax %</Label>
                      <Input
                        id="charge_tax"
                        type="number"
                        min="0"
                        max="100"
                        step="0.01"
                        value={form.charge_tax_pct}
                        onChange={(e) =>
                          setForm({ ...form, charge_tax_pct: e.target.value })
                        }
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <Switch
                      checked={form.use_exchange}
                      onCheckedChange={(v) =>
                        setForm({ ...form, use_exchange: v })
                      }
                    />
                    <Label className="cursor-pointer">
                      Old-gold exchange on same bill
                    </Label>
                  </div>

                  {form.use_exchange && (
                    <div className="grid grid-cols-4 gap-3 rounded-md border p-3">
                      <div className="grid gap-2">
                        <Label htmlFor="ex_gross">Ex. Gross (g)</Label>
                        <Input
                          id="ex_gross"
                          type="number"
                          min="0.001"
                          step="0.001"
                          value={form.ex_gross}
                          onChange={(e) =>
                            setForm({ ...form, ex_gross: e.target.value })
                          }
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="ex_stone">Ex. Stone (g)</Label>
                        <Input
                          id="ex_stone"
                          type="number"
                          min="0"
                          step="0.001"
                          value={form.ex_stone}
                          onChange={(e) =>
                            setForm({ ...form, ex_stone: e.target.value })
                          }
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="ex_purity">Ex. Purity</Label>
                        <Input
                          id="ex_purity"
                          type="number"
                          min="1"
                          max="1000"
                          value={form.ex_purity}
                          onChange={(e) =>
                            setForm({ ...form, ex_purity: e.target.value })
                          }
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="ex_kalivu">Ex. Kalivu (g)</Label>
                        <Input
                          id="ex_kalivu"
                          type="number"
                          min="0"
                          step="0.001"
                          value={form.ex_kalivu}
                          onChange={(e) =>
                            setForm({ ...form, ex_kalivu: e.target.value })
                          }
                        />
                      </div>
                    </div>
                  )}

                  <div className="flex items-center gap-3">
                    <Switch
                      checked={form.use_credit}
                      onCheckedChange={(v) =>
                        setForm({ ...form, use_credit: v })
                      }
                    />
                    <Label className="cursor-pointer">
                      Sell on credit (installments)
                    </Label>
                  </div>

                  {form.use_credit && (
                    <div className="grid grid-cols-2 gap-4 rounded-md border p-3">
                      <div className="grid gap-2">
                        <Label>Mode</Label>
                        <Select
                          value={form.credit_mode}
                          onValueChange={(v) =>
                            setForm({ ...form, credit_mode: v })
                          }
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="fixed_money">
                              Fixed Money
                            </SelectItem>
                            <SelectItem value="fixed_weight">
                              Fixed Weight (g)
                            </SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="installments">Installments</Label>
                        <Input
                          id="installments"
                          type="number"
                          min="1"
                          max="360"
                          value={form.installment_count}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              installment_count: e.target.value,
                            })
                          }
                        />
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-4">
                    <div className="grid gap-2">
                      <Label htmlFor="paid">Paid</Label>
                      <Input
                        id="paid"
                        type="number"
                        min="0"
                        step="0.01"
                        value={form.paid_amount}
                        onChange={(e) =>
                          setForm({ ...form, paid_amount: e.target.value })
                        }
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label>Payment Method</Label>
                      <Select
                        value={form.payment_method}
                        onValueChange={(v) =>
                          setForm({ ...form, payment_method: v })
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="cash">Cash</SelectItem>
                          <SelectItem value="bank">Bank</SelectItem>
                          <SelectItem value="upi">UPI</SelectItem>
                          <SelectItem value="card">Card</SelectItem>
                          <SelectItem value="cheque">Cheque</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="rounded-md bg-muted/50 border p-3 text-sm grid gap-1">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">
                        Rate {selectedLock ? `(Locked ${selectedLock.lock_number})` : "(Active)"}
                      </span>
                      <span>
                        {preview.ratePerGram > 0
                          ? `${formatCurrency(preview.ratePerGram)} / g (${preview.ratePurity})`
                          : "No active rate"}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">
                        Net Gold / Fine Weight
                      </span>
                      <span>
                        {formatGrams(preview.netGoldWeight)} /{" "}
                        {formatGrams(preview.fineWeight)}
                      </span>
                    </div>
                    {preview.lockWeightExceeded && (
                      <p className="text-xs text-destructive">
                        Sold weight exceeds lock cap (
                        {formatGrams(selectedLock.gross_weight)}).
                      </p>
                    )}
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Gold Value</span>
                      <span>{formatCurrency(preview.goldVal)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">
                        Charges (+ சேதாரம் / + கூலி)
                      </span>
                      <span>
                        +{formatCurrency(preview.seethVal + preview.kooliVal)}
                      </span>
                    </div>
                    {preview.taxVal > 0 && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">
                          Tax (Gold / Making)
                        </span>
                        <span>+{formatCurrency(preview.taxVal)}</span>
                      </div>
                    )}
                    {preview.exEst > 0 && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">
                          Est. Old-Gold Exchange
                        </span>
                        <span>−{formatCurrency(preview.exEst)}</span>
                      </div>
                    )}
                    <div className="flex justify-between font-semibold border-t pt-1">
                      <span>
                        {preview.exEst > 0 ? "Est. Due After Exchange" : "Est. Net Total"}
                      </span>
                      <span>
                        {formatCurrency(
                          preview.exEst > 0
                            ? preview.afterExchange
                            : preview.netAmount
                        )}
                      </span>
                    </div>
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>Balance Due</span>
                      <span>{formatCurrency(preview.balance)}</span>
                    </div>
                  </div>

                  <Button type="submit" disabled={saving}>
                    {saving ? "Saving…" : "Record Sale"}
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
          ) : sales.length === 0 ? (
            <p className="text-sm text-muted-foreground">No sales yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-muted-foreground border-b">
                    <th className="py-2 pr-4">Number</th>
                    <th className="py-2 pr-4">Date</th>
                    <th className="py-2 pr-4 text-right">Weight</th>
                    <th className="py-2 pr-4 text-right">Rate / g</th>
                    <th className="py-2 pr-4 text-right">Net Amount</th>
                    <th className="py-2 pr-4 text-right">Paid</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2"></th>
                  </tr>
                </thead>
                <tbody>
                  {sales.map((s) => (
                    <tr key={s.id} className="border-b last:border-0">
                      <td className="py-2 pr-4 font-medium">{s.sale_number}</td>
                      <td className="py-2 pr-4 whitespace-nowrap">
                        {String(s.sale_date).slice(0, 10)}
                      </td>
                      <td className="py-2 pr-4 text-right">
                        {formatGrams(s.gross_weight)}
                      </td>
                      <td className="py-2 pr-4 text-right">
                        {formatCurrency(s.rate_per_gram)}
                      </td>
                      <td className="py-2 pr-4 text-right">
                        {formatCurrency(s.net_amount)}
                      </td>
                      <td className="py-2 pr-4 text-right">
                        {formatCurrency(s.paid_amount)}
                      </td>
                      <td className="py-2 pr-4">
                        <Badge
                          variant={
                            s.payment_status === "paid"
                              ? "default"
                              : s.payment_status === "partially_paid"
                                ? "secondary"
                                : "destructive"
                          }
                        >
                          {s.payment_status}
                        </Badge>
                      </td>
                      <td className="py-2 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openDetail(s.id)}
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
          {detail?.sale && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center justify-between pr-6">
                  <span>Sale {detail.sale.sale_number}</span>
                  <Button variant="outline" size="sm" onClick={printDetail}>
                    <Printer className="h-4 w-4 mr-2" /> Print
                  </Button>
                </DialogTitle>
              </DialogHeader>
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-muted-foreground border-b">
                    <th className="py-2 pr-3">Item</th>
                    <th className="py-2 pr-3 text-right">Gross</th>
                    <th className="py-2 pr-3 text-right">Purity</th>
                    <th className="py-2 pr-3 text-right">Gold</th>
                    <th className="py-2 text-right">Net</th>
                  </tr>
                </thead>
                <tbody>
                  {(detail.items || []).map((it) => (
                    <tr key={it.id} className="border-b last:border-0">
                      <td className="py-2 pr-3">
                        {it.item_description || "Gold item"}
                        {it.hallmark ? ` (${it.hallmark})` : ""}
                      </td>
                      <td className="py-2 pr-3 text-right">
                        {formatGrams(it.gross_weight)}
                      </td>
                      <td className="py-2 pr-3 text-right">{it.purity}</td>
                      <td className="py-2 pr-3 text-right">
                        {formatCurrency(it.gross_value)}
                      </td>
                      <td className="py-2 text-right font-medium">
                        {formatCurrency(it.net_amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="rounded-md bg-muted/50 border p-3 text-sm grid gap-1">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Gold Value</span>
                  <span>{formatCurrency(detail.sale.gross_value)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    Charges (சேதாரம் / கூலி)
                  </span>
                  <span>
                    +{formatCurrency(detail.sale.total_deduction_amount)}
                  </span>
                </div>
                <div className="flex justify-between font-semibold border-t pt-1">
                  <span>Net Total</span>
                  <span>{formatCurrency(detail.sale.net_amount)}</span>
                </div>
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Paid</span>
                  <span>{formatCurrency(detail.sale.paid_amount)}</span>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
