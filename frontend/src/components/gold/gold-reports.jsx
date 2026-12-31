"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  BarChart3,
  Download,
  Flame,
  Gem,
  PackageCheck,
  Printer,
  ShoppingCart,
  Wrench,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { cn } from "@/lib/utils";
import {
  useGoldApi,
  formatGrams,
  formatPavan,
  karatLabel,
  printDocumentHtml,
  today,
} from "./gold-api";

const TABS = [
  { id: "summary", label: "Daily Summary", icon: BarChart3 },
  { id: "sales", label: "Sales", icon: ShoppingCart },
  { id: "purchases", label: "Purchases & KYC", icon: PackageCheck },
  { id: "vault", label: "Vault & Stock", icon: Gem },
  { id: "melts", label: "Melting Loss", icon: Flame },
  { id: "jobs", label: "Jobs & Credit", icon: Wrench },
];

const ymdOffset = (days) => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
};

const monthStart = () => {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), 1).toISOString().slice(0, 10);
};

const downloadCsv = (filename, headers, rows) => {
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const lines = [headers.map(esc).join(","), ...rows.map((r) => r.map(esc).join(","))];
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
};

function KpiCard({ label, value, sub, tone = "text-foreground" }) {
  return (
    <div className="rounded-xl border bg-card px-4 py-3">
      <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <p className={cn("mt-1 text-lg font-semibold tabular-nums", tone)}>{value}</p>
      {sub && <p className="text-xs text-muted-foreground tabular-nums">{sub}</p>}
    </div>
  );
}

export default function GoldReports() {
  const { request, branchId, ready } = useGoldApi();
  const { formatCurrency } = useAppSettings();

  const [tab, setTab] = useState("summary");
  const [from, setFrom] = useState(monthStart());
  const [to, setTo] = useState(today());
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);

  const load = async (targetTab = tab, f = from, t = to) => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (branchId) qs.set("branch_id", branchId);
      if (targetTab !== "vault") {
        qs.set("from", f);
        qs.set("to", t);
      }
      const endpointMap = {
        summary: "/reports/daily-summary",
        sales: "/reports/sales",
        purchases: "/reports/purchases",
        vault: "/reports/vault",
        melts: "/reports/melts",
        jobs: "/reports/jobs-credit",
      };
      const res = await request(`${endpointMap[targetTab]}?${qs.toString()}`);
      setData(res);
    } catch (err) {
      toast.error(err.message);
      setData(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!ready) return;
    load(tab, from, to);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, tab, from, to, branchId]);

  const applyPreset = (preset) => {
    const t = today();
    if (preset === "today") {
      setFrom(t);
      setTo(t);
    } else if (preset === "7d") {
      setFrom(ymdOffset(6));
      setTo(t);
    } else if (preset === "30d") {
      setFrom(ymdOffset(29));
      setTo(t);
    } else if (preset === "month") {
      setFrom(monthStart());
      setTo(t);
    }
  };

  const handleExportCsv = () => {
    if (!data) return;
    if (tab === "sales") {
      downloadCsv(
        `gold-sales-${from}-to-${to}.csv`,
        ["Sale #", "Date", "Customer", "Purity", "Gross (g)", "Fine (g)", "Exchange", "Tax", "Net", "Paid", "Balance", "Method", "Status"],
        (data.rows || []).map((r) => [
          r.sale_number,
          String(r.sale_date).slice(0, 10),
          r.customer_name,
          karatLabel(r.purity),
          r.gross_weight,
          r.fine_weight,
          r.exchange_amount,
          r.tax_amount,
          r.net_amount,
          r.paid_amount,
          r.balance_due,
          r.payment_method,
          r.payment_status,
        ]),
      );
    } else if (tab === "purchases") {
      downloadCsv(
        `gold-purchases-kyc-${from}-to-${to}.csv`,
        ["Purchase #", "Date", "Type", "Party", "Phone", "NIC", "Purity", "Gross (g)", "Stone (g)", "Fine (g)", "Loss (g)", "Deduction", "Net Payable", "Paid", "Melt Flag"],
        (data.rows || []).map((r) => [
          r.purchase_number,
          String(r.purchase_date).slice(0, 10),
          r.party_type,
          r.party_name,
          r.party_phone || "",
          r.party_nic || "",
          karatLabel(r.purity),
          r.gross_weight,
          r.stone_weight,
          r.fine_weight,
          r.loss_weight,
          r.deduction_amount,
          r.net_payable,
          r.paid_amount,
          r.melt_required ? "Yes" : "No",
        ]),
      );
    } else if (tab === "melts") {
      downloadCsv(
        `gold-melts-${from}-to-${to}.csv`,
        ["Batch #", "Date", "Input (g)", "Input Fine (g)", "Output (g)", "Output Fine (g)", "Loss (g)", "Loss %", "Loss Value"],
        (data.rows || []).map((r) => [
          r.batch_number,
          String(r.melt_date).slice(0, 10),
          r.input_weight,
          r.input_fine_weight,
          r.output_weight,
          r.output_fine_weight,
          r.loss_weight,
          r.loss_pct,
          r.loss_value,
        ]),
      );
    } else {
      toast.info("Switch to Sales, Purchases & KYC, or Melting Loss to export CSV.");
    }
  };

  const handlePrint = () => {
    if (!data) return;
    const title = `Gold Report - ${TABS.find((t) => t.id === tab)?.label || tab}`;
    printDocumentHtml(
      title,
      `<h1>${title}</h1>
       <p class="meta">Period: ${from} to ${to}</p>
       <pre style="font-family:inherit;white-space:pre-wrap;font-size:12px">${JSON.stringify(data.totals || data.cashflow || data.vault || data, null, 2)}</pre>`,
    );
  };

  return (
    <div className="space-y-5 p-4 md:p-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600">
            <BarChart3 className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-semibold tracking-tight">Gold Reports</h1>
            <p className="text-sm text-muted-foreground">
              Daily summary, sales, purchases &amp; KYC, vault stock, melting loss, jobs &amp; credit.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleExportCsv}>
            <Download className="mr-1.5 h-4 w-4" />
            Export CSV
          </Button>
          <Button variant="outline" size="sm" onClick={handlePrint}>
            <Printer className="mr-1.5 h-4 w-4" />
            Print
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                active
                  ? "bg-emerald-600 text-white border-emerald-600"
                  : "bg-card text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Date Range */}
      {tab !== "vault" && (
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: "today", label: "Today" },
            { id: "7d", label: "7D" },
            { id: "30d", label: "30D" },
            { id: "month", label: "This Month" },
          ].map((p) => (
            <Button key={p.id} variant="outline" size="sm" onClick={() => applyPreset(p.id)}>
              {p.label}
            </Button>
          ))}
          <div className="flex items-center gap-2 ml-auto">
            <Input type="date" className="h-9 w-[150px]" value={from} onChange={(e) => setFrom(e.target.value)} />
            <span className="text-xs text-muted-foreground">to</span>
            <Input type="date" className="h-9 w-[150px]" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
        </div>
      )}

      {/* Body */}
      {loading ? (
        <div className="rounded-xl border bg-card p-10 text-center text-sm text-muted-foreground">
          Loading report...
        </div>
      ) : !data ? (
        <div className="rounded-xl border bg-card p-10 text-center text-sm text-muted-foreground">
          Unable to load report data.
        </div>
      ) : tab === "summary" ? (
        <div className="space-y-4">
          <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
            <KpiCard label="Sales Total" value={formatCurrency(data.sales?.net_amount)} sub={`${data.sales?.count || 0} sales · ${formatGrams(data.sales?.fine_weight)}`} tone="text-emerald-600" />
            <KpiCard label="Old-Gold Purchases" value={formatCurrency(data.purchases?.net_payable)} sub={`${data.purchases?.count || 0} buys · ${formatGrams(data.purchases?.fine_weight)}`} />
            <KpiCard label="Cash In (Total)" value={formatCurrency(data.cashflow?.total_in)} sub={`Credit ${formatCurrency(data.credit?.collected)} · Jobs ${formatCurrency(data.jobs?.collected)}`} tone="text-emerald-600" />
            <KpiCard label="Closing Vault" value={formatPavan(data.vault?.closing_weight)} sub={`${formatGrams(data.vault?.closing_weight)} · ${formatCurrency(data.vault?.closing_value)}`} />
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <div className="rounded-xl border bg-card p-4 space-y-2 text-sm">
              <h3 className="font-semibold">Cash In by Method</h3>
              {Object.keys(data.cashflow?.by_method_in || {}).length === 0 ? (
                <p className="text-xs text-muted-foreground">No inflows in this range.</p>
              ) : (
                Object.entries(data.cashflow.by_method_in).map(([k, v]) => (
                  <div key={k} className="flex justify-between capitalize">
                    <span className="text-muted-foreground">{k}</span>
                    <span className="font-semibold tabular-nums">{formatCurrency(v)}</span>
                  </div>
                ))
              )}
            </div>
            <div className="rounded-xl border bg-card p-4 space-y-2 text-sm">
              <h3 className="font-semibold">Cash Out by Method</h3>
              {Object.keys(data.cashflow?.by_method_out || {}).length === 0 ? (
                <p className="text-xs text-muted-foreground">No outflows in this range.</p>
              ) : (
                Object.entries(data.cashflow.by_method_out).map(([k, v]) => (
                  <div key={k} className="flex justify-between capitalize">
                    <span className="text-muted-foreground">{k}</span>
                    <span className="font-semibold tabular-nums text-rose-600">{formatCurrency(v)}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      ) : tab === "sales" ? (
        <div className="space-y-4">
          <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
            <KpiCard label="Sales" value={data.totals?.count || 0} />
            <KpiCard label="Fine Weight Sold" value={formatGrams(data.totals?.fine_weight)} />
            <KpiCard label="Net Sales" value={formatCurrency(data.totals?.net_amount)} tone="text-emerald-600" />
            <KpiCard label="Balance Due" value={formatCurrency(data.totals?.balance_due)} tone="text-rose-600" />
          </div>
          <div className="rounded-xl border bg-card overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
                  <th className="px-4 py-3">Sale #</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Purity</th>
                  <th className="px-4 py-3 text-right">Fine (g)</th>
                  <th className="px-4 py-3 text-right">Net</th>
                  <th className="px-4 py-3 text-right">Balance</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {(data.rows || []).length === 0 ? (
                  <tr><td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">No sales in this range.</td></tr>
                ) : (data.rows || []).map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-2.5 font-medium whitespace-nowrap">{r.sale_number}<div className="text-[11px] text-muted-foreground">{String(r.sale_date).slice(0, 10)}</div></td>
                    <td className="px-4 py-2.5">{r.customer_name}</td>
                    <td className="px-4 py-2.5">{karatLabel(r.purity)}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{Number(r.fine_weight).toFixed(3)}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums font-medium">{formatCurrency(r.net_amount)}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-rose-600">{formatCurrency(r.balance_due)}</td>
                    <td className="px-4 py-2.5"><Badge variant="outline" className="text-[11px] capitalize">{String(r.payment_status || "").replace(/_/g, " ")}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : tab === "purchases" ? (
        <div className="space-y-4">
          <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
            <KpiCard label="Purchases" value={data.totals?.count || 0} sub={`${data.totals?.melt_flagged || 0} flagged for melting`} />
            <KpiCard label="Fine Weight" value={formatGrams(data.totals?.fine_weight)} />
            <KpiCard label="Net Payable" value={formatCurrency(data.totals?.net_payable)} />
            <KpiCard label="Paid Out" value={formatCurrency(data.totals?.paid_amount)} tone="text-emerald-600" />
          </div>
          <div className="rounded-xl border bg-card overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
                  <th className="px-4 py-3">Voucher</th>
                  <th className="px-4 py-3">Seller</th>
                  <th className="px-4 py-3">NIC</th>
                  <th className="px-4 py-3">Purity</th>
                  <th className="px-4 py-3 text-right">Net/Fine (g)</th>
                  <th className="px-4 py-3 text-right">Payable</th>
                  <th className="px-4 py-3">Melt</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {(data.rows || []).length === 0 ? (
                  <tr><td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">No purchases in this range.</td></tr>
                ) : (data.rows || []).map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-2.5 font-medium whitespace-nowrap">{r.purchase_number}<div className="text-[11px] text-muted-foreground">{String(r.purchase_date).slice(0, 10)}</div></td>
                    <td className="px-4 py-2.5">{r.party_name}{r.party_phone && <div className="text-[11px] text-muted-foreground">{r.party_phone}</div>}</td>
                    <td className="px-4 py-2.5 tabular-nums text-xs">{r.party_nic || "—"}</td>
                    <td className="px-4 py-2.5">{karatLabel(r.purity)}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{Number(r.fine_weight).toFixed(3)}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums font-medium">{formatCurrency(r.net_payable)}</td>
                    <td className="px-4 py-2.5">{r.melt_required ? <Badge variant="outline" className="text-amber-600 border-amber-500/30 text-[11px]">Yes</Badge> : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : tab === "vault" ? (
        <div className="space-y-4">
          <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
            <KpiCard label="Raw Gold" value={formatGrams(data.vault?.raw_weight)} sub="Untagged safe / scrap" tone="text-amber-600" />
            <KpiCard label="Tagged Stock" value={formatGrams(data.vault?.tagged_weight)} sub={`${data.by_status?.find((s) => s.status === "available")?.count || 0} available pieces`} tone="text-sky-600" />
            <KpiCard label="Total Owned" value={formatGrams(data.vault?.fine_weight)} sub={formatPavan(data.vault?.fine_weight)} tone="text-emerald-600" />
            <KpiCard label="Vault Value" value={formatCurrency(data.vault?.value)} />
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <div className="rounded-xl border bg-card p-4 space-y-2 text-sm">
              <h3 className="font-semibold">Tagged Stock by Status</h3>
              {(data.by_status || []).length === 0 ? <p className="text-xs text-muted-foreground">No tagged stock yet.</p> : data.by_status.map((s) => (
                <div key={s.status} className="flex justify-between capitalize">
                  <span className="text-muted-foreground">{s.status} ({s.count})</span>
                  <span className="font-semibold tabular-nums">{formatGrams(s.fine_weight)}</span>
                </div>
              ))}
            </div>
            <div className="rounded-xl border bg-card p-4 space-y-2 text-sm">
              <h3 className="font-semibold">Available Stock by Purity</h3>
              {(data.available_by_purity || []).length === 0 ? <p className="text-xs text-muted-foreground">No available tags.</p> : data.available_by_purity.map((p) => (
                <div key={p.purity} className="flex justify-between">
                  <span className="text-muted-foreground">{karatLabel(p.purity)} · {p.purity} ({p.count})</span>
                  <span className="font-semibold tabular-nums">{formatGrams(p.gross_weight)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : tab === "melts" ? (
        <div className="space-y-4">
          <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
            <KpiCard label="Batches" value={data.totals?.count || 0} />
            <KpiCard label="Input Fine" value={formatGrams(data.totals?.input_fine_weight)} />
            <KpiCard label="Output Fine" value={formatGrams(data.totals?.output_fine_weight)} tone="text-emerald-600" />
            <KpiCard label="Melting Loss" value={formatGrams(data.totals?.loss_weight)} sub={`${data.totals?.loss_pct || 0}% · ${formatCurrency(data.totals?.loss_value)}`} tone="text-rose-600" />
          </div>
          <div className="rounded-xl border bg-card overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
                  <th className="px-4 py-3">Batch #</th>
                  <th className="px-4 py-3 text-right">Input Fine</th>
                  <th className="px-4 py-3 text-right">Output Fine</th>
                  <th className="px-4 py-3 text-right">Loss (g)</th>
                  <th className="px-4 py-3 text-right">Loss %</th>
                  <th className="px-4 py-3 text-right">Loss Value</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {(data.rows || []).length === 0 ? (
                  <tr><td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">No melt batches in this range.</td></tr>
                ) : (data.rows || []).map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-2.5 font-medium">{r.batch_number}<div className="text-[11px] text-muted-foreground">{String(r.melt_date).slice(0, 10)}</div></td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{Number(r.input_fine_weight).toFixed(3)}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{Number(r.output_fine_weight).toFixed(3)}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-rose-600 font-medium">{Number(r.loss_weight).toFixed(3)}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{r.loss_pct}%</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{formatCurrency(r.loss_value)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          <div className="rounded-xl border bg-card p-4 space-y-2 text-sm">
            <h3 className="font-semibold">Jobs &amp; Repairs</h3>
            <div className="flex justify-between"><span className="text-muted-foreground">Total Jobs</span><span className="font-semibold">{data.jobs?.total || 0}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Active / Ready</span><span className="font-semibold">{data.jobs?.active || 0} / {data.jobs?.ready || 0}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Overdue</span><span className="font-semibold text-rose-600">{data.jobs?.overdue || 0}</span></div>
            <div className="flex justify-between border-t pt-2"><span className="text-muted-foreground">Revenue</span><span className="font-semibold tabular-nums">{formatCurrency(data.jobs?.revenue)}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Tech Cost</span><span className="tabular-nums">{formatCurrency(data.jobs?.tech_cost)}</span></div>
            <div className="flex justify-between font-semibold"><span>Profit</span><span className="tabular-nums text-emerald-600">{formatCurrency(data.jobs?.profit)}</span></div>
          </div>
          <div className="rounded-xl border bg-card p-4 space-y-2 text-sm">
            <h3 className="font-semibold">Credit / Pawn Loans</h3>
            <div className="flex justify-between"><span className="text-muted-foreground">Open Accounts</span><span className="font-semibold">{data.credit?.open_accounts || 0}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Outstanding Amount</span><span className="font-semibold tabular-nums text-rose-600">{formatCurrency(data.credit?.outstanding_amount)}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Outstanding Weight</span><span className="font-semibold tabular-nums">{formatGrams(data.credit?.outstanding_weight)}</span></div>
            <div className="flex justify-between border-t pt-2"><span className="text-muted-foreground">Collected (period)</span><span className="font-semibold tabular-nums text-emerald-600">{formatCurrency(data.credit?.collected_in_range)}</span></div>
          </div>
          <div className="rounded-xl border bg-card p-4 space-y-2 text-sm">
            <h3 className="font-semibold">Rate Locks</h3>
            <div className="flex justify-between"><span className="text-muted-foreground">Total Locks</span><span className="font-semibold">{data.rate_locks?.total || 0}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Active</span><span className="font-semibold text-amber-600">{data.rate_locks?.locked || 0}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Converted</span><span className="font-semibold text-emerald-600">{data.rate_locks?.converted || 0}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Expired</span><span className="font-semibold text-rose-600">{data.rate_locks?.expired || 0}</span></div>
            <div className="flex justify-between border-t pt-2"><span className="text-muted-foreground">Quoted Total</span><span className="font-semibold tabular-nums">{formatCurrency(data.rate_locks?.quoted_total)}</span></div>
          </div>
        </div>
      )}
    </div>
  );
}

