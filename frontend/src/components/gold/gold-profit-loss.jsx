"use client";

import {
  BarChart3,
  Download,
  Gem,
  Printer,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  formatGrams,
  formatPavan,
  karatLabel,
  printDocumentHtml,
  today,
  useGoldApi,
} from "./gold-api";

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
  const lines = [
    headers.map(esc).join(","),
    ...rows.map((r) => r.map(esc).join(",")),
  ];
  const blob = new Blob([lines.join("\n")], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
};

const num = (v) => Number(v) || 0;
const pctText = (v) => `${num(v).toFixed(2)}%`;

function KpiCard({ label, value, sub, tone = "text-foreground" }) {
  return (
    <div className="rounded-xl border bg-card px-4 py-3">
      <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <p className={cn("mt-1 text-lg font-semibold tabular-nums", tone)}>
        {value}
      </p>
      {sub && (
        <p className="text-xs text-muted-foreground tabular-nums">{sub}</p>
      )}
    </div>
  );
}

function StatementRow({ label, value, bold, tone, indent }) {
  return (
    <div
      className={cn(
        "flex items-center justify-between py-1.5 text-sm",
        bold && "font-semibold",
        indent && "pl-4",
      )}
    >
      <span className={cn(!bold && "text-muted-foreground")}>{label}</span>
      <span className={cn("tabular-nums", tone)}>{value}</span>
    </div>
  );
}

export default function GoldProfitLoss() {
  const { request, branchId, ready } = useGoldApi();
  const { formatCurrency } = useAppSettings();

  const [from, setFrom] = useState(monthStart());
  const [to, setTo] = useState(today());
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);

  const load = async (f = from, t = to) => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (branchId) qs.set("branch_id", branchId);
      qs.set("from", f);
      qs.set("to", t);
      const res = await request(`/reports/profit-loss?${qs.toString()}`);
      setData(res);
    } catch (err) {
      toast.error(err.message);
      setData(null);
    } finally {
      setLoading(false);
    }
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: reload when range, branch or session readiness changes
  useEffect(() => {
    if (!ready) return;
    load(from, to);
  }, [ready, from, to, branchId]);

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
    downloadCsv(
      `gold-profit-loss-${from}-to-${to}.csv`,
      [
        "Sale #",
        "Date",
        "Customer",
        "Karat",
        "Purity",
        "Fine (g)",
        "Revenue",
        "COGS",
        "Gross Profit",
        "Margin %",
        "Payment Method",
        "Status",
      ],
      (data.rows || []).map((r) => [
        r.sale_number,
        String(r.sale_date).slice(0, 10),
        r.customer_name,
        r.karat ? `${r.karat}K` : "",
        r.purity,
        r.fine_weight,
        r.revenue,
        r.cogs,
        r.gross_profit,
        r.margin_pct,
        r.payment_method || "",
        r.status || "",
      ]),
    );
  };

  const handlePrint = () => {
    if (!data) return;
    const t = data.totals || {};
    const title = "Gold Profit & Loss Statement";
    const row = (label, amount) =>
      `<tr><td>${label}</td><td style="text-align:right">${formatCurrency(amount)}</td></tr>`;
    printDocumentHtml(
      title,
      `<h1>${title}</h1>
       <p class="meta">Period: ${from} to ${to}</p>
       <table style="width:100%;border-collapse:collapse;margin-top:12px">
         <thead>
           <tr><th style="text-align:left">Income</th><th style="text-align:right">Amount</th></tr>
         </thead>
         <tbody>
           ${row("Gold Sales Revenue", t.revenue)}
           ${row("Service Revenue", t.service_revenue)}
           ${row("Other Income", t.other_income)}
           ${row("Revaluation Gain", t.revaluation_gain)}
           ${row("Other Revenue", t.other_revenue)}
           <tr><td><strong>Total Income</strong></td><td style="text-align:right"><strong>${formatCurrency(t.total_income)}</strong></td></tr>
         </tbody>
         <thead>
           <tr><th style="text-align:left">Expenses</th><th style="text-align:right">Amount</th></tr>
         </thead>
         <tbody>
           ${row("Cost of Goods Sold", t.cogs)}
           ${row("Technician / Workshop Cost", t.technician_cost)}
           ${row("Wastage Expense", t.wastage_expense)}
           ${row("Revaluation Loss", t.revaluation_loss)}
           ${row("Other Expenses", t.other_expenses)}
           <tr><td><strong>Total Expenses</strong></td><td style="text-align:right"><strong>${formatCurrency(t.total_expenses)}</strong></td></tr>
           <tr><td><strong>Net Profit</strong></td><td style="text-align:right"><strong>${formatCurrency(t.net_profit)} (${pctText(t.net_margin_pct)})</strong></td></tr>
         </tbody>
       </table>`,
    );
  };

  const totals = data?.totals || {};
  const netPositive = num(totals.net_profit) >= 0;
  const grossPositive = num(totals.gross_profit) >= 0;

  return (
    <div className="space-y-5 p-4 md:p-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600">
            <TrendingUp className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-semibold tracking-tight">
              Gold Profit &amp; Loss
            </h1>
            <p className="text-sm text-muted-foreground">
              Per-sale profit, monthly statement and karat-wise margins.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCsv}
            disabled={!data}
          >
            <Download className="mr-1.5 h-4 w-4" />
            Export CSV
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handlePrint}
            disabled={!data}
          >
            <Printer className="mr-1.5 h-4 w-4" />
            Print
          </Button>
        </div>
      </div>

      {/* Date Range */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: "today", label: "Today" },
          { id: "7d", label: "7D" },
          { id: "30d", label: "30D" },
          { id: "month", label: "This Month" },
        ].map((p) => (
          <Button
            key={p.id}
            variant="outline"
            size="sm"
            onClick={() => applyPreset(p.id)}
          >
            {p.label}
          </Button>
        ))}
        <div className="flex items-center gap-2 ml-auto">
          <Input
            type="date"
            className="h-9 w-[150px]"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
          />
          <span className="text-xs text-muted-foreground">to</span>
          <Input
            type="date"
            className="h-9 w-[150px]"
            value={to}
            onChange={(e) => setTo(e.target.value)}
          />
        </div>
      </div>

      {loading ? (
        <div className="rounded-xl border bg-card p-10 text-center text-sm text-muted-foreground">
          Loading report...
        </div>
      ) : !data ? (
        <div className="rounded-xl border bg-card p-10 text-center text-sm text-muted-foreground">
          Unable to load report data.
        </div>
      ) : (
        <div className="space-y-5">
          {/* KPIs */}
          <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
            <KpiCard
              label="Sales Revenue"
              value={formatCurrency(totals.revenue)}
              sub={`${totals.sales_count || 0} sales · ${formatGrams(totals.fine_weight)}`}
            />
            <KpiCard
              label="COGS"
              value={formatCurrency(totals.cogs)}
              sub="Historical average cost"
            />
            <KpiCard
              label="Gross Profit"
              value={formatCurrency(totals.gross_profit)}
              sub={`Margin ${pctText(totals.gross_margin_pct)}`}
              tone={grossPositive ? "text-emerald-600" : "text-rose-600"}
            />
            <KpiCard
              label="Net Profit"
              value={formatCurrency(totals.net_profit)}
              sub={`Margin ${pctText(totals.net_margin_pct)}`}
              tone={netPositive ? "text-emerald-600" : "text-rose-600"}
            />
          </div>

          {/* Statement + Breakdowns */}
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border bg-card p-4">
              <h3 className="mb-2 flex items-center gap-1.5 font-semibold">
                <BarChart3 className="h-4 w-4 text-amber-600" />
                Profit &amp; Loss Statement
              </h3>
              <StatementRow
                label="Gold Sales Revenue"
                value={formatCurrency(totals.revenue)}
              />
              <StatementRow
                label="Service Revenue"
                value={formatCurrency(totals.service_revenue)}
                indent
              />
              <StatementRow
                label="Other Income"
                value={formatCurrency(totals.other_income)}
                indent
              />
              <StatementRow
                label="Revaluation Gain"
                value={formatCurrency(totals.revaluation_gain)}
                indent
              />
              <StatementRow
                label="Other Revenue"
                value={formatCurrency(totals.other_revenue)}
                indent
              />
              <div className="border-t my-1.5" />
              <StatementRow
                label="Total Income"
                value={formatCurrency(totals.total_income)}
                bold
              />
              <StatementRow
                label="Cost of Goods Sold"
                value={formatCurrency(totals.cogs)}
              />
              <StatementRow
                label="Technician / Workshop Cost"
                value={formatCurrency(totals.technician_cost)}
                indent
              />
              <StatementRow
                label="Wastage Expense"
                value={formatCurrency(totals.wastage_expense)}
                indent
              />
              <StatementRow
                label="Revaluation Loss"
                value={formatCurrency(totals.revaluation_loss)}
                indent
              />
              <StatementRow
                label="Other Expenses"
                value={formatCurrency(totals.other_expenses)}
                indent
              />
              <div className="border-t my-1.5" />
              <StatementRow
                label="Total Expenses"
                value={formatCurrency(totals.total_expenses)}
                bold
              />
              <div className="border-t my-2" />
              <StatementRow
                label="Net Profit"
                value={formatCurrency(totals.net_profit)}
                bold
                tone={netPositive ? "text-emerald-600" : "text-rose-600"}
              />
            </div>

            <div className="space-y-4">
              <div className="rounded-xl border bg-card p-4">
                <h3 className="mb-2 flex items-center gap-1.5 font-semibold text-emerald-600">
                  <TrendingUp className="h-4 w-4" />
                  Income Breakdown
                </h3>
                {(data.income_breakdown || []).length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    No income recorded in this range.
                  </p>
                ) : (
                  data.income_breakdown.map((a) => (
                    <div
                      key={a.code}
                      className="flex justify-between py-1 text-sm"
                    >
                      <span className="text-muted-foreground">
                        {a.code} · {a.name}
                      </span>
                      <span className="font-medium tabular-nums">
                        {formatCurrency(a.amount)}
                      </span>
                    </div>
                  ))
                )}
              </div>
              <div className="rounded-xl border bg-card p-4">
                <h3 className="mb-2 flex items-center gap-1.5 font-semibold text-rose-600">
                  <TrendingDown className="h-4 w-4" />
                  Expense Breakdown
                </h3>
                {(data.expense_breakdown || []).length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    No expenses recorded in this range.
                  </p>
                ) : (
                  data.expense_breakdown.map((a) => (
                    <div
                      key={a.code}
                      className="flex justify-between py-1 text-sm"
                    >
                      <span className="text-muted-foreground">
                        {a.code} · {a.name}
                      </span>
                      <span className="font-medium tabular-nums">
                        {formatCurrency(a.amount)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Monthly P&L */}
          <div>
            <h3 className="mb-2 font-semibold">Monthly Profit &amp; Loss</h3>
            <div className="rounded-xl border bg-card overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
                    <th className="px-4 py-3">Month</th>
                    <th className="px-4 py-3 text-right">Sales</th>
                    <th className="px-4 py-3 text-right">Revenue</th>
                    <th className="px-4 py-3 text-right">COGS</th>
                    <th className="px-4 py-3 text-right">Gross Profit</th>
                    <th className="px-4 py-3 text-right">Other Income</th>
                    <th className="px-4 py-3 text-right">Expenses</th>
                    <th className="px-4 py-3 text-right">Net Profit</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {(data.monthly || []).length === 0 ? (
                    <tr>
                      <td
                        colSpan={8}
                        className="px-4 py-10 text-center text-muted-foreground"
                      >
                        No activity in this range.
                      </td>
                    </tr>
                  ) : (
                    data.monthly.map((m) => (
                      <tr key={m.month}>
                        <td className="px-4 py-2.5 font-medium whitespace-nowrap">
                          {m.month}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums">
                          {m.sales_count}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums">
                          {formatCurrency(m.revenue)}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums">
                          {formatCurrency(m.cogs)}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums font-medium">
                          {formatCurrency(m.gross_profit)}
                          <div className="text-[11px] font-normal text-muted-foreground">
                            {pctText(m.gross_margin_pct)}
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums">
                          {formatCurrency(
                            num(m.service_revenue) +
                              num(m.other_income) +
                              num(m.revaluation_gain) +
                              num(m.other_revenue),
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums">
                          {formatCurrency(m.total_expenses)}
                        </td>
                        <td
                          className={cn(
                            "px-4 py-2.5 text-right tabular-nums font-semibold",
                            num(m.net_profit) >= 0
                              ? "text-emerald-600"
                              : "text-rose-600",
                          )}
                        >
                          {formatCurrency(m.net_profit)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Karat-wise */}
          <div>
            <h3 className="mb-2 flex items-center gap-1.5 font-semibold">
              <Gem className="h-4 w-4 text-amber-600" />
              Karat-wise Profit
            </h3>
            <div className="rounded-xl border bg-card overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
                    <th className="px-4 py-3">Karat / Purity</th>
                    <th className="px-4 py-3 text-right">Items</th>
                    <th className="px-4 py-3 text-right">Fine Weight</th>
                    <th className="px-4 py-3 text-right">Revenue</th>
                    <th className="px-4 py-3 text-right">COGS</th>
                    <th className="px-4 py-3 text-right">Gross Profit</th>
                    <th className="px-4 py-3 text-right">Margin</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {(data.by_karat || []).length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-4 py-10 text-center text-muted-foreground"
                      >
                        No gold sold in this range.
                      </td>
                    </tr>
                  ) : (
                    data.by_karat.map((k) => (
                      <tr key={k.purity}>
                        <td className="px-4 py-2.5 font-medium whitespace-nowrap">
                          {k.karat ? `${k.karat}K` : karatLabel(k.purity)}
                          <div className="text-[11px] font-normal text-muted-foreground">
                            Purity {k.purity}
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums">
                          {k.item_count}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums">
                          {formatGrams(k.fine_weight)}
                          <div className="text-[11px] text-muted-foreground">
                            {formatPavan(k.fine_weight)}
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums">
                          {formatCurrency(k.revenue)}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums">
                          {formatCurrency(k.cogs)}
                        </td>
                        <td
                          className={cn(
                            "px-4 py-2.5 text-right tabular-nums font-medium",
                            num(k.gross_profit) >= 0
                              ? "text-emerald-600"
                              : "text-rose-600",
                          )}
                        >
                          {formatCurrency(k.gross_profit)}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums">
                          {pctText(k.margin_pct)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Per-sale */}
          <div>
            <h3 className="mb-2 font-semibold">Per-Sale Profit</h3>
            <div className="rounded-xl border bg-card overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
                    <th className="px-4 py-3">Sale #</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Karat</th>
                    <th className="px-4 py-3 text-right">Fine (g)</th>
                    <th className="px-4 py-3 text-right">Revenue</th>
                    <th className="px-4 py-3 text-right">COGS</th>
                    <th className="px-4 py-3 text-right">Gross Profit</th>
                    <th className="px-4 py-3 text-right">Margin</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {(data.rows || []).length === 0 ? (
                    <tr>
                      <td
                        colSpan={8}
                        className="px-4 py-10 text-center text-muted-foreground"
                      >
                        No sales in this range.
                      </td>
                    </tr>
                  ) : (
                    data.rows.map((r) => (
                      <tr key={r.id}>
                        <td className="px-4 py-2.5 font-medium whitespace-nowrap">
                          {r.sale_number}
                          <div className="text-[11px] font-normal text-muted-foreground">
                            {String(r.sale_date).slice(0, 10)}
                          </div>
                        </td>
                        <td className="px-4 py-2.5">{r.customer_name}</td>
                        <td className="px-4 py-2.5 whitespace-nowrap">
                          {r.karat ? `${r.karat}K` : karatLabel(r.purity)}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums">
                          {num(r.fine_weight).toFixed(3)}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums">
                          {formatCurrency(r.revenue)}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums">
                          {formatCurrency(r.cogs)}
                        </td>
                        <td
                          className={cn(
                            "px-4 py-2.5 text-right tabular-nums font-medium",
                            num(r.gross_profit) >= 0
                              ? "text-emerald-600"
                              : "text-rose-600",
                          )}
                        >
                          {formatCurrency(r.gross_profit)}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums">
                          {pctText(r.margin_pct)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
