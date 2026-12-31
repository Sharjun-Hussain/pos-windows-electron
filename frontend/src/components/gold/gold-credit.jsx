"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Banknote, Eye, Scale, Wallet } from "lucide-react";
import { ResourceManagementLayout } from "@/components/general/resource-management-layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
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
import { useGoldApi, formatGrams, formatPavan } from "./gold-api";

const STATUS_BADGE = {
  open: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
  closed: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  written_off: "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30",
  paid: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  partial: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
  pending: "bg-muted text-muted-foreground border-border",
};

export default function GoldCredit() {
  const { request, ready } = useGoldApi();
  const { hasPermission } = usePermission();
  const { formatCurrency } = useAppSettings();
  const canCollect = hasPermission(PERMISSIONS.GOLD_CREDIT_MANAGE);

  const [accounts, setAccounts] = useState([]);
  const [statusFilter, setStatusFilter] = useState("open");
  const [loading, setLoading] = useState(true);
  const [statement, setStatement] = useState(null);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState("cash");
  const [paying, setPaying] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const data = await request("/credit/accounts?limit=200");
      setAccounts(data.accounts || []);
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

  const filtered = useMemo(
    () => accounts.filter((a) => statusFilter === "all" || a.status === statusFilter),
    [accounts, statusFilter]
  );

  const openStatement = async (id) => {
    try {
      setStatement(await request(`/credit/accounts/${id}`));
      setPayAmount("");
    } catch (err) {
      toast.error(err.message);
    }
  };

  const collect = async (e) => {
    e.preventDefault();
    if (!(Number(payAmount) > 0)) return;
    setPaying(true);
    try {
      await request(`/credit/accounts/${statement.account.id}/payments`, {
        method: "POST",
        body: { amount: Number(payAmount), method: payMethod },
      });
      toast.success(`Collected ${formatCurrency(payAmount)}`);
      await openStatement(statement.account.id);
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setPaying(false);
    }
  };

  const columns = useMemo(
    () => [
      {
        accessorKey: "account_number",
        header: "Account #",
        size: 145,
        cell: ({ row }) => (
          <span className="font-semibold text-xs tabular-nums">{row.original.account_number}</span>
        ),
      },
      {
        accessorKey: "mode",
        header: "Mode",
        size: 155,
        cell: ({ row }) => (
          <Badge variant={row.original.mode === "fixed_weight" ? "default" : "secondary"} className="text-[11px]">
            {row.original.mode === "fixed_weight" ? "Fixed Weight (பவுன்)" : "Fixed LKR"}
          </Badge>
        ),
      },
      {
        accessorKey: "principal_amount",
        size: 145,
        header: () => <div className="w-full text-right">Principal</div>,
        cell: ({ row }) => (
          <div className="text-right text-xs tabular-nums">
            {formatCurrency(row.original.principal_amount)}
          </div>
        ),
      },
      {
        accessorKey: "balance_amount",
        size: 145,
        header: () => <div className="w-full text-right">Balance (LKR)</div>,
        cell: ({ row }) => (
          <div className="text-right font-bold text-xs tabular-nums">
            {formatCurrency(row.original.balance_amount)}
          </div>
        ),
      },
      {
        accessorKey: "balance_weight",
        size: 160,
        header: () => <div className="w-full text-right">Balance (g · Pavan)</div>,
        cell: ({ row }) =>
          row.original.mode === "fixed_weight" ? (
            <div className="text-right text-xs font-semibold tabular-nums">
              {formatGrams(row.original.balance_weight)}
              <span className="block text-[10px] font-normal text-muted-foreground">
                {formatPavan(row.original.balance_weight)}
              </span>
            </div>
          ) : (
            <div className="text-right text-xs text-muted-foreground">—</div>
          ),
      },
      {
        accessorKey: "status",
        header: "Status",
        size: 105,
        cell: ({ row }) => (
          <Badge variant="outline" className={cn("capitalize text-[11px]", STATUS_BADGE[row.original.status] || "")}>
            {row.original.status}
          </Badge>
        ),
      },
      {
        id: "actions",
        size: 110,
        header: () => <div className="w-full text-right">Statement</div>,
        cell: ({ row }) => (
          <div className="text-right">
            <Button
              variant="ghost"
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                openStatement(row.original.id);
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

  const openBal = accounts
    .filter((a) => a.status === "open")
    .reduce((s, a) => s + Number(a.balance_amount || 0), 0);
  const openWt = accounts
    .filter((a) => a.status === "open" && a.mode === "fixed_weight")
    .reduce((s, a) => s + Number(a.balance_weight || 0), 0);

  const statCards = (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {[
        {
          label: "Open Accounts",
          value: accounts.filter((a) => a.status === "open").length,
          sub: `${accounts.length} total accounts`,
          icon: Wallet,
          gradient: "from-indigo-500 to-blue-400",
        },
        {
          label: "Outstanding Principal",
          value: formatCurrency(openBal),
          sub: "Open balance (LKR)",
          icon: Banknote,
          gradient: "from-emerald-500 to-teal-400",
        },
        {
          label: "Fixed-Weight Owed",
          value: formatGrams(openWt),
          sub: formatPavan(openWt),
          icon: Scale,
          gradient: "from-amber-500 to-orange-400",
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
  );

  const acc = statement?.account;

  return (
    <>
      <ResourceManagementLayout
        headerTitle="Credit / Loans (அடகு / கடன்)"
        data={filtered}
        columns={columns}
        isLoading={loading}
        storageKey="gold_credit_table_v1"
        exportFileName="gold-credit"
        searchColumn="account_number"
        searchPlaceholder="Search account #…"
        statCardsComponent={statCards}
        onRowClick={(row) => openStatement(row.id)}
        filterComponents={
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-36 h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="open">Open</SelectItem>
              <SelectItem value="closed">Closed</SelectItem>
              <SelectItem value="all">All</SelectItem>
            </SelectContent>
          </Select>
        }
      />

      <Sheet open={!!statement} onOpenChange={(v) => !v && setStatement(null)}>
        <SheetContent className="sm:max-w-xl overflow-y-auto">
          {acc && (
            <div className="space-y-4">
              <SheetHeader>
                <SheetTitle>
                  {acc.account_number} · {acc.mode === "fixed_weight" ? "Fixed Weight" : "Fixed LKR"}
                </SheetTitle>
              </SheetHeader>

              <div className="grid grid-cols-3 gap-2.5 text-xs">
                <div className="rounded-lg border p-2.5">
                  <p className="text-muted-foreground">Principal</p>
                  <p className="font-bold mt-0.5">{formatCurrency(acc.principal_amount)}</p>
                </div>
                <div className="rounded-lg border p-2.5">
                  <p className="text-muted-foreground">Balance</p>
                  <p className="font-bold mt-0.5">{formatCurrency(acc.balance_amount)}</p>
                </div>
                <div className="rounded-lg border p-2.5">
                  <p className="text-muted-foreground">Weight Owed</p>
                  <p className="font-bold mt-0.5">
                    {acc.mode === "fixed_weight" ? formatPavan(acc.balance_weight) : "—"}
                  </p>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2">
                  Installments
                </h3>
                <div className="space-y-1.5">
                  {(statement.installments || []).map((i) => (
                    <div key={i.id} className="rounded-lg border p-2.5 text-xs flex items-center justify-between">
                      <div>
                        <span className="font-semibold">#{i.installment_no}</span> · {String(i.due_date).slice(0, 10)}
                        {Number(i.scheduled_weight) > 0 && (
                          <span className="text-muted-foreground ml-1.5">({formatGrams(i.scheduled_weight)})</span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold">{formatCurrency(i.current_due)}</span>
                        <Badge variant="outline" className={cn("capitalize text-[10px]", STATUS_BADGE[i.status] || "")}>
                          {i.status}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2">
                  Payment History
                </h3>
                {(statement.payments || []).length === 0 ? (
                  <p className="text-xs text-muted-foreground">No payments yet.</p>
                ) : (
                  <div className="space-y-1.5">
                    {statement.payments.map((p) => (
                      <div key={p.id} className="rounded-lg border p-2.5 text-xs flex items-center justify-between">
                        <div>
                          <span className="tabular-nums text-muted-foreground">{String(p.payment_date).slice(0, 10)}</span> · <span className="capitalize">{p.method || "cash"}</span>
                        </div>
                        <div className="text-right">
                          <span className="font-bold">{formatCurrency(p.amount)}</span>
                          {acc.mode === "fixed_weight" && (
                            <span className="block text-[10px] text-muted-foreground">
                              {formatGrams(p.weight_equivalent)} @ {formatCurrency(p.rate_used)}/g
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {acc.status === "open" && canCollect && (
                <form onSubmit={collect} className="rounded-xl border bg-muted/30 p-3.5 space-y-3">
                  <h3 className="text-xs font-bold flex items-center gap-1.5">
                    <Banknote className="h-4 w-4 text-emerald-600" /> Collect Payment
                  </h3>
                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="col-span-2 grid gap-1">
                      <Label htmlFor="gc_pay" className="text-xs">Amount</Label>
                      <Input
                        id="gc_pay"
                        type="number"
                        min="0.01"
                        step="0.01"
                        value={payAmount}
                        onChange={(e) => setPayAmount(e.target.value)}
                        required
                      />
                    </div>
                    <div className="grid gap-1">
                      <Label className="text-xs">Method</Label>
                      <Select value={payMethod} onValueChange={setPayMethod}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="cash">Cash</SelectItem>
                          <SelectItem value="bank">Bank</SelectItem>
                          <SelectItem value="upi">UPI</SelectItem>
                          <SelectItem value="cheque">Cheque</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <Button type="submit" disabled={paying} className="w-full bg-amber-600 hover:bg-amber-700 text-white font-bold">
                    {paying ? "Collecting…" : "Collect Payment"}
                  </Button>
                </form>
              )}
            </div>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}
