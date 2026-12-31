"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowLeft,
  ChevronDown,
  Flame,
  PackageCheck,
  Printer,
  Save,
  Scale,
  User,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { usePermission } from "@/hooks/use-permission";
import { PERMISSIONS } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import {
  useGoldApi,
  formatGrams,
  formatPavan,
  gramsToPavan,
  pavanToGrams,
  SL_PURITY_PRESETS,
  today,
  calcFineWeight,
  calcGoldValue,
  calcValueOfFineGram,
  fetchOrgList,
  printDocumentHtml,
} from "./gold-api";

const PURITY_PRESETS = SL_PURITY_PRESETS;

// Purchases (old-gold buyback) value gold at the shop's BUYING rate per gram.
// Legacy rate rows without buy_rate_per_gram fall back to the single rate.
const buyRatePerGram = (rate) => {
  const buy = Number(rate?.buy_rate_per_gram);
  return buy > 0 ? buy : Number(rate?.rate_per_gram) || 0;
};

const PAYMENT_METHODS = [
  { id: "cash", label: "Cash" },
  { id: "bank", label: "Bank" },
  { id: "upi", label: "UPI" },
  { id: "card", label: "Card" },
  { id: "cheque", label: "Cheque" },
];

const PARTY_TYPES = [
  { id: "walk_in", label: "Walk-in" },
  { id: "customer", label: "Customer" },
  { id: "supplier", label: "Supplier" },
];

export default function GoldPurchaseCreate() {
  const router = useRouter();
  const { request, branchId, token, ready } = useGoldApi();
  const { hasPermission } = usePermission();
  const { formatCurrency } = useAppSettings();
  const canManage = hasPermission(PERMISSIONS.GOLD_MANAGE);

  const [customers, setCustomers] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [ratesByPurity, setRatesByPurity] = useState({});
  const [activeRate, setActiveRate] = useState(null);
  const [saving, setSaving] = useState(false);
  const [paidTouched, setPaidTouched] = useState(false);
  const [alreadyMelted, setAlreadyMelted] = useState(false);
  const [showDeductions, setShowDeductions] = useState(false);

  const [form, setForm] = useState({
    party_type: "walk_in",
    customer_id: "",
    supplier_id: "",
    party_name: "",
    party_phone: "",
    party_nic: "",
    gross_weight: "",
    gross_pavan: "",
    stone_weight: "0",
    purity: 916,
    kalivu_weight: "0",
    seetharam_pct: "0",
    kooli_amount: "0",
    paid_amount: "",
    payment_method: "cash",
    melt_required: false,
    notes: "",
    purchase_date: today(),
  });

  useEffect(() => {
    if (!token) return;
    fetchOrgList(token, "/customers?size=200").then(setCustomers);
    fetchOrgList(token, "/suppliers?size=200").then(setSuppliers);
  }, [token]);

  useEffect(() => {
    if (!ready) return;
    Promise.all(
      PURITY_PRESETS.map((p) =>
        request(`/rates/current?purity=${p.purity}`)
          .then((r) => [p.purity, r])
          .catch(() => [p.purity, null])
      )
    ).then((results) => {
      const map = {};
      for (const [p, r] of results) {
        if (r) map[p] = r;
      }
      setRatesByPurity(map);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  useEffect(() => {
    if (!ready) return;
    const purity = Number(form.purity);
    if (!(purity > 0 && purity <= 1000)) {
      setActiveRate(null);
      return;
    }
    request(`/rates/current?purity=${purity}`)
      .then((r) => setActiveRate(r))
      .catch(() => setActiveRate(null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, form.purity]);

  const preview = useMemo(() => {
    const gross = Number(form.gross_weight) || 0;
    const stone = Number(form.stone_weight) || 0;
    const netGold = Math.max(0, gross - stone);
    const fine = calcFineWeight(netGold, form.purity);
    const kalivuWt = Number(form.kalivu_weight) || 0;
    const netWeight = Math.max(0, fine - kalivuWt);

    if (!activeRate) {
      return {
        gross,
        stone,
        netGold,
        fine,
        kalivuWt,
        kalivuVal: 0,
        seethVal: 0,
        kooliVal: Number(form.kooli_amount) || 0,
        grossVal: 0,
        totalDed: 0,
        netPayable: 0,
        netWeight,
        paid: 0,
        balance: 0,
      };
    }

    const rpg = buyRatePerGram(activeRate);
    const rp = Number(activeRate.purity);
    const grossVal = calcGoldValue(netGold, form.purity, rpg, rp);
    const perFine = calcValueOfFineGram(rpg, rp);
    const kalivuVal = kalivuWt * perFine;
    const seethVal = (grossVal * (Number(form.seetharam_pct) || 0)) / 100;
    const kooliVal = Number(form.kooli_amount) || 0;
    const totalDed = kalivuVal + seethVal + kooliVal;
    const netPayable = Math.max(0, grossVal - totalDed);
    const paidRaw = paidTouched ? Number(form.paid_amount) || 0 : netPayable;
    const paid = Math.min(netPayable, Math.max(0, paidRaw));

    return {
      gross,
      stone,
      netGold,
      fine,
      kalivuWt,
      kalivuVal,
      seethVal,
      kooliVal,
      grossVal,
      totalDed,
      netPayable,
      netWeight,
      paid,
      balance: Math.max(0, netPayable - paid),
    };
  }, [form, activeRate, paidTouched]);

  const printVoucher = (p, deductions = []) => {
    const dRows = deductions
      .map(
        (d) => `<tr>
          <td>${d.label || d.deduction_type}</td>
          <td>${d.basis} (${d.basis_value})</td>
          <td class="r">${Number(d.weight_effect) > 0 ? formatGrams(d.weight_effect) : "—"}</td>
          <td class="r">${formatCurrency(d.amount)}</td>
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

  const submit = async (andPrint = false) => {
    if (!canManage) return toast.error("gold:manage permission required");
    if (!branchId) return toast.error("No branch selected for your account");
    if (!(Number(form.gross_weight) > 0)) return toast.error("Enter gross weight > 0");
    if ((Number(form.stone_weight) || 0) >= Number(form.gross_weight)) {
      return toast.error("Stone weight must be less than gross weight");
    }
    if (!activeRate) return toast.error("Set today's active gold rate first");

    setSaving(true);
    try {
      const deductions = [];
      if (Number(form.seetharam_pct) > 0) {
        deductions.push({
          deduction_type: "setharam",
          label: "சேதாரம்",
          basis: "percent_of_value",
          basis_value: Number(form.seetharam_pct),
        });
      }
      if (Number(form.kooli_amount) > 0) {
        deductions.push({
          deduction_type: "kooli",
          label: "கூலி",
          basis: "flat_amount",
          basis_value: Number(form.kooli_amount),
        });
      }

      const selectedParty =
        form.party_type === "customer"
          ? customers.find((c) => String(c.id) === String(form.customer_id))
          : form.party_type === "supplier"
            ? suppliers.find((s) => String(s.id) === String(form.supplier_id))
            : null;

      const paidToSend = paidTouched
        ? Math.max(0, Number(form.paid_amount) || 0)
        : preview.netPayable;

      const res = await request("/purchases", {
        method: "POST",
        body: {
          branch_id: branchId,
          party_type: form.party_type,
          ...(form.party_type === "customer" && form.customer_id ? { customer_id: form.customer_id } : {}),
          ...(form.party_type === "supplier" && form.supplier_id ? { supplier_id: form.supplier_id } : {}),
          ...(selectedParty?.name || form.party_name
            ? { party_name: selectedParty?.name || form.party_name }
            : {}),
          ...(selectedParty?.phone || form.party_phone
            ? { party_phone: selectedParty?.phone || form.party_phone }
            : {}),
          ...(form.party_nic ? { party_nic: form.party_nic.trim() } : {}),
          gross_weight: Number(form.gross_weight),
          stone_weight: Number(form.stone_weight) || 0,
          purity: Number(form.purity),
          kalivu_weight: Number(form.kalivu_weight) || 0,
          deductions,
          paid_amount: Math.round(paidToSend * 100) / 100,
          payment_method: form.payment_method,
          melt_required: Boolean(form.melt_required),
          ...(form.notes ? { notes: form.notes.trim() } : {}),
        },
      });
      const p = res.purchase;
      toast.success(`Purchase ${p.purchase_number} saved — ${formatCurrency(p.net_payable)}`);
      if (andPrint) {
        const detail = await request(`/purchases/${p.id}`).catch(() => ({ purchase: p, deductions: [] }));
        printVoucher(detail.purchase, detail.deductions);
      }
      router.push("/gold/purchases");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-muted/15 p-4 md:p-6">
      <div className="max-w-7xl mx-auto space-y-5">
        {/* Top Header Bar (matches DirectGrnMainPage pattern) */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Button variant="outline" size="sm" asChild className="h-9 rounded-xl">
              <Link href="/gold/purchases">
                <ArrowLeft className="h-4 w-4 mr-1.5" />
                Back
              </Link>
            </Button>
            <div>
              <h1 className="text-xl font-bold tracking-tight flex items-center gap-2">
                <PackageCheck className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                New Gold Purchase
              </h1>
              <p className="text-xs text-muted-foreground">
                Record old-gold buyback or bullion intake with stone &amp; kalivu reconciliation.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {PURITY_PRESETS.map((p) => {
              const r = ratesByPurity[p.purity];
              return (
                <div
                  key={p.purity}
                  className={cn(
                    "px-3 py-1.5 rounded-lg border text-xs flex items-center gap-1.5",
                    r
                      ? "bg-amber-500/10 border-amber-500/30 text-amber-900 dark:text-amber-200"
                      : "bg-muted/40 border-border text-muted-foreground"
                  )}
                >
                  <span className="font-bold">{p.label}</span>
                  <span className="opacity-70">{p.purity}</span>
                  <span className="font-semibold">
                    {r ? `${formatCurrency(buyRatePerGram(r))}/g` : "—"}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Main 2-Column Workspace */}
        <div className="grid gap-5 lg:grid-cols-12 items-start">
          {/* LEFT: Spacious Section Cards */}
          <div className="space-y-5 min-w-0 lg:col-span-8">
            {/* 1. Party Card */}
            <Card className="rounded-2xl shadow-sm">
              <CardHeader className="pb-3 flex flex-row flex-wrap items-center justify-between gap-3 space-y-0">
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <User className="h-4 w-4 text-muted-foreground" />
                  Seller / Party Details
                </CardTitle>
                <div className="inline-flex rounded-lg border bg-muted/40 p-0.5">
                  {PARTY_TYPES.map((pt) => (
                    <button
                      type="button"
                      key={pt.id}
                      onClick={() =>
                        setForm({
                          ...form,
                          party_type: pt.id,
                          customer_id: "",
                          supplier_id: "",
                        })
                      }
                      className={cn(
                        "px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors",
                        form.party_type === pt.id
                          ? "bg-background shadow-sm text-foreground"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {pt.label}
                    </button>
                  ))}
                </div>
              </CardHeader>
              <CardContent>
                {form.party_type === "customer" ? (
                  <div className="grid gap-2 max-w-md">
                    <Label>Customer</Label>
                    <Select
                      value={form.customer_id || "none"}
                      onValueChange={(v) =>
                        setForm({ ...form, customer_id: v === "none" ? "" : v })
                      }
                    >
                      <SelectTrigger className="h-10">
                        <SelectValue placeholder="Select customer…" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Select customer…</SelectItem>
                        {customers.map((c) => (
                          <SelectItem key={c.id} value={c.id}>
                            {c.name}{c.phone ? ` (${c.phone})` : ""}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                ) : form.party_type === "supplier" ? (
                  <div className="grid gap-2 max-w-md">
                    <Label>Supplier</Label>
                    <Select
                      value={form.supplier_id || "none"}
                      onValueChange={(v) =>
                        setForm({ ...form, supplier_id: v === "none" ? "" : v })
                      }
                    >
                      <SelectTrigger className="h-10">
                        <SelectValue placeholder="Select supplier…" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Select supplier…</SelectItem>
                        {suppliers.map((s) => (
                          <SelectItem key={s.id} value={s.id}>
                            {s.name}{s.phone ? ` (${s.phone})` : ""}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-3">
                    <div className="grid gap-1.5">
                      <Label htmlFor="gp_name">Seller Name</Label>
                      <Input
                        id="gp_name"
                        className="h-10"
                        placeholder="Optional walk-in name"
                        value={form.party_name}
                        onChange={(e) => setForm({ ...form, party_name: e.target.value })}
                      />
                    </div>
                    <div className="grid gap-1.5">
                      <Label htmlFor="gp_phone">Phone Number</Label>
                      <Input
                        id="gp_phone"
                        className="h-10"
                        placeholder="Optional phone"
                        value={form.party_phone}
                        onChange={(e) => setForm({ ...form, party_phone: e.target.value })}
                      />
                    </div>
                    <div className="grid gap-1.5">
                      <Label htmlFor="gp_nic">NIC (அடையாள அட்டை)</Label>
                      <Input
                        id="gp_nic"
                        className="h-10"
                        placeholder="e.g. 199012345678 / 901234567V"
                        value={form.party_nic}
                        onChange={(e) => setForm({ ...form, party_nic: e.target.value })}
                      />
                    </div>
                  </div>
                )}
                {form.party_type !== "walk_in" && (
                  <div className="grid gap-1.5 max-w-xs mt-3">
                    <Label htmlFor="gp_nic_party">NIC No (அடையாள அட்டை)</Label>
                    <Input
                      id="gp_nic_party"
                      className="h-10"
                      placeholder="Optional KYC NIC"
                      value={form.party_nic}
                      onChange={(e) => setForm({ ...form, party_nic: e.target.value })}
                    />
                  </div>
                )}
              </CardContent>
            </Card>

            {/* 2. Metal Weight & Purity Card */}
            <Card className="rounded-2xl shadow-sm">
              <CardHeader className="pb-3 flex flex-row flex-wrap items-center justify-between gap-3 space-y-0">
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <Scale className="h-4 w-4 text-muted-foreground" />
                  Metal Weight &amp; Purity
                </CardTitle>
                <div className="flex gap-1.5">
                  {PURITY_PRESETS.map((p) => (
                    <button
                      type="button"
                      key={p.purity}
                      onClick={() => setForm({ ...form, purity: p.purity })}
                      className={cn(
                        "px-3 py-1 rounded-lg border text-xs font-bold transition-colors",
                        Number(form.purity) === p.purity
                          ? "bg-amber-500 text-white border-amber-500 shadow-sm"
                          : "bg-muted/40 text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {p.label} ({p.purity})
                    </button>
                  ))}
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                  <div className="grid gap-1.5">
                    <Label htmlFor="gp_pavan">Pavan (பவுன் / 8g)</Label>
                    <Input
                      id="gp_pavan"
                      type="number"
                      min="0.001"
                      step="0.001"
                      className="h-11 text-base font-bold text-amber-700 dark:text-amber-300"
                      placeholder="0.000"
                      value={form.gross_pavan}
                      onChange={(e) => {
                        const val = e.target.value;
                        const n = Number(val);
                        setForm({
                          ...form,
                          gross_pavan: val,
                          gross_weight: val && Number.isFinite(n) ? pavanToGrams(n).toFixed(3) : "",
                        });
                      }}
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="gp_gross">Gross Weight (g)</Label>
                    <Input
                      id="gp_gross"
                      type="number"
                      min="0.001"
                      step="0.001"
                      className="h-11 text-base font-bold"
                      placeholder="0.000"
                      value={form.gross_weight}
                      onChange={(e) => {
                        const val = e.target.value;
                        const n = Number(val);
                        setForm({
                          ...form,
                          gross_weight: val,
                          gross_pavan: val && Number.isFinite(n) ? gramsToPavan(n).toFixed(3) : "",
                        });
                      }}
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="gp_stone">Stone / Less (g)</Label>
                    <Input
                      id="gp_stone"
                      type="number"
                      min="0"
                      step="0.001"
                      className="h-11 text-base"
                      value={form.stone_weight}
                      onChange={(e) => setForm({ ...form, stone_weight: e.target.value })}
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="gp_purity">Purity (per mille)</Label>
                    <Input
                      id="gp_purity"
                      type="number"
                      min="1"
                      max="1000"
                      className="h-11 text-base"
                      value={form.purity}
                      onChange={(e) => setForm({ ...form, purity: e.target.value })}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 rounded-xl border bg-muted/30 px-3.5 py-2.5">
                  <div>
                    <p className="text-xs font-semibold">Already melted / melt-tested</p>
                    <p className="text-[11px] text-muted-foreground">
                      Otherwise record melting loss later in Melt Batch.
                    </p>
                  </div>
                  <Switch
                    checked={alreadyMelted}
                    onCheckedChange={(v) => {
                      setAlreadyMelted(v);
                      if (!v) setForm((f) => ({ ...f, kalivu_weight: "0" }));
                    }}
                  />
                </div>

                {alreadyMelted && (
                  <div className="grid gap-1.5 sm:max-w-xs">
                    <Label htmlFor="gp_kalivu">Loss (g)</Label>
                    <Input
                      id="gp_kalivu"
                      type="number"
                      min="0"
                      step="0.001"
                      className="h-11 text-base"
                      value={form.kalivu_weight}
                      onChange={(e) => setForm({ ...form, kalivu_weight: e.target.value })}
                    />
                  </div>
                )}

                <div className="grid gap-3 sm:grid-cols-3 rounded-xl bg-muted/40 border p-3 text-xs">
                  <div>
                    <span className="text-muted-foreground block">Net Gold Weight</span>
                    <span className="font-bold text-sm">{formatGrams(preview.netGold)}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground block">Fine Gold Weight</span>
                    <span className="font-bold text-sm">{formatGrams(preview.fine)}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground block">Vault Metal Added</span>
                    <span className="font-bold text-sm text-emerald-600 dark:text-emerald-400">
                      {formatGrams(preview.netWeight)} ({formatPavan(preview.netWeight)})
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* 3. Deductions & Payment Card */}
            <Card className="rounded-2xl shadow-sm">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <Wallet className="h-4 w-4 text-muted-foreground" />
                  Deductions &amp; Settlement
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <button
                  type="button"
                  onClick={() => setShowDeductions((v) => !v)}
                  className="flex w-full items-center justify-between gap-3 rounded-xl border bg-muted/30 px-3.5 py-2.5 text-left transition-colors hover:bg-muted/50"
                >
                  <div>
                    <p className="text-xs font-semibold">Counter Deductions (optional)</p>
                    <p className="text-[11px] text-muted-foreground">
                      {Number(form.seetharam_pct) > 0 || Number(form.kooli_amount) > 0
                        ? `Wastage ${Number(form.seetharam_pct) || 0}% · Refining ${Number(form.kooli_amount) || 0}`
                        : "Wastage % or refining fee (reduces payout only)"}
                    </p>
                  </div>
                  <ChevronDown
                    className={cn(
                      "h-4 w-4 text-muted-foreground transition-transform",
                      showDeductions && "rotate-180"
                    )}
                  />
                </button>

                {showDeductions && (
                  <div className="space-y-2">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="grid gap-1.5">
                        <Label htmlFor="gp_seeth">Wastage (%)</Label>
                        <Input
                          id="gp_seeth"
                          type="number"
                          min="0"
                          step="0.01"
                          className="h-10"
                          value={form.seetharam_pct}
                          onChange={(e) => setForm({ ...form, seetharam_pct: e.target.value })}
                        />
                      </div>
                      <div className="grid gap-1.5">
                        <Label htmlFor="gp_kooli">Refining Charge (flat)</Label>
                        <Input
                          id="gp_kooli"
                          type="number"
                          min="0"
                          step="0.01"
                          className="h-10"
                          value={form.kooli_amount}
                          onChange={(e) => setForm({ ...form, kooli_amount: e.target.value })}
                        />
                      </div>
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      Reduces payout only — does not remove vault gold.
                    </p>
                  </div>
                )}

                <div className="space-y-2">
                  <Label>Payment Method</Label>
                  <div className="grid grid-cols-5 gap-2">
                    {PAYMENT_METHODS.map((pm) => (
                      <button
                        type="button"
                        key={pm.id}
                        onClick={() => setForm({ ...form, payment_method: pm.id })}
                        className={cn(
                          "py-2 rounded-lg text-xs font-semibold border whitespace-nowrap transition-colors",
                          form.payment_method === pm.id
                            ? "bg-foreground text-background border-foreground"
                            : "bg-muted/40 text-muted-foreground hover:text-foreground"
                        )}
                      >
                        {pm.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="grid gap-1.5">
                    <Label htmlFor="gp_paid">Paid Amount</Label>
                    <div className="relative">
                      <Input
                        id="gp_paid"
                        type="number"
                        min="0"
                        step="0.01"
                        className="h-10 pr-16 font-semibold"
                        placeholder={preview.netPayable.toFixed(2)}
                        value={paidTouched ? form.paid_amount : ""}
                        onChange={(e) => {
                          setPaidTouched(true);
                          setForm({ ...form, paid_amount: e.target.value });
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setPaidTouched(false);
                          setForm({ ...form, paid_amount: "" });
                        }}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-bold text-amber-600 hover:underline"
                      >
                        FULL
                      </button>
                    </div>
                  </div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="gp_notes">Notes / Reference</Label>
                    <Input
                      id="gp_notes"
                      className="h-10"
                      placeholder="Optional memo"
                      value={form.notes}
                      onChange={(e) => setForm({ ...form, notes: e.target.value })}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-xl border bg-muted/30 px-4 py-3">
                  <div>
                    <Label htmlFor="gp_melt" className="flex items-center gap-1.5 text-sm font-medium cursor-pointer">
                      <Flame className="h-4 w-4 text-orange-500" />
                      Flag for Melting (Urukku)
                    </Label>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Mark this purchase for the next melting batch.
                    </p>
                  </div>
                  <Switch
                    id="gp_melt"
                    checked={Boolean(form.melt_required)}
                    onCheckedChange={(v) => setForm({ ...form, melt_required: v })}
                  />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* RIGHT: Sticky Purchase Voucher Summary */}
          <Card className="rounded-2xl shadow-sm lg:col-span-4 lg:sticky lg:top-6">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-semibold">Voucher Summary</CardTitle>
                <Badge
                  variant="outline"
                  className={cn(
                    "text-[11px]",
                    activeRate
                      ? "border-amber-500/40 text-amber-700 dark:text-amber-300"
                      : "border-destructive/40 text-destructive"
                  )}
                >
                  {activeRate ? `${formatCurrency(buyRatePerGram(activeRate))}/g` : "No Rate"}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2 text-sm border-b pb-3">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Gross Value</span>
                  <span className="font-medium">{formatCurrency(preview.grossVal)}</span>
                </div>
                {preview.kalivuVal > 0 && (
                  <div className="flex justify-between text-muted-foreground">
                    <span>− Kalivu ({formatGrams(preview.kalivuWt)})</span>
                    <span>{formatCurrency(preview.kalivuVal)}</span>
                  </div>
                )}
                {preview.seethVal > 0 && (
                  <div className="flex justify-between text-muted-foreground">
                    <span>− சேதாரம் ({form.seetharam_pct}%)</span>
                    <span>{formatCurrency(preview.seethVal)}</span>
                  </div>
                )}
                {preview.kooliVal > 0 && (
                  <div className="flex justify-between text-muted-foreground">
                    <span>− கூலி</span>
                    <span>{formatCurrency(preview.kooliVal)}</span>
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                  Net Payable
                </p>
                <p className="text-3xl font-bold tracking-tight text-amber-600 dark:text-amber-400 tabular-nums">
                  {formatCurrency(preview.netPayable)}
                </p>
                <div className="flex justify-between text-sm pt-2">
                  <span className="text-muted-foreground">Paid ({form.payment_method})</span>
                  <span className="font-semibold">{formatCurrency(preview.paid)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Balance Owed</span>
                  <span
                    className={cn(
                      "font-bold",
                      preview.balance > 0.005 ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400"
                    )}
                  >
                    {formatCurrency(preview.balance)}
                  </span>
                </div>
              </div>

              {!activeRate && (
                <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-2.5 text-xs text-destructive">
                  No active rate for purity {form.purity}.{" "}
                  <Link href="/gold/rates" className="underline font-semibold">
                    Set gold rate first.
                  </Link>
                </div>
              )}

              <div className="space-y-2 pt-2">
                <Button
                  type="button"
                  disabled={saving || !activeRate || !canManage}
                  onClick={() => submit(false)}
                  className="w-full h-11 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl"
                >
                  <Save className="h-4 w-4 mr-2" />
                  {saving ? "Saving…" : "Record Purchase"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={saving || !activeRate || !canManage}
                  onClick={() => submit(true)}
                  className="w-full h-10 rounded-xl font-semibold"
                >
                  <Printer className="h-4 w-4 mr-2" />
                  Save &amp; Print Voucher
                </Button>
              </div>

              <p className="text-[11px] text-muted-foreground leading-snug">
                Only kalivu removes physical grams from the vault; cash deductions only reduce net payable.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

