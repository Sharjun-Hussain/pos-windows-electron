"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { History, RefreshCcw, Plus } from "lucide-react";
import { PageHeader } from "@/components/general/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { useGoldApi, formatGrams } from "./gold-api";

const TXN_TYPES = [
  "opening",
  "purchase",
  "melt_in",
  "melt_out",
  "sale",
  "kalivu_loss",
  "adjustment",
];

export default function GoldLedger() {
  const { request, branchId, ready } = useGoldApi();
  const { hasPermission } = usePermission();
  const { formatCurrency } = useAppSettings();
  const canManage = hasPermission(PERMISSIONS.GOLD_MANAGE);

  const [balance, setBalance] = useState(null);
  const [entries, setEntries] = useState([]);
  const [txnType, setTxnType] = useState("all");
  const [branchScope, setBranchScope] = useState("all");
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    gross_weight: "",
    stone_weight: "0",
    purity: 916,
    total_value: "",
    notes: "Opening vault balance",
  });

  const load = async (type = txnType, scope = branchScope) => {
    setLoading(true);
    try {
      const bQuery =
        scope === "branch" && branchId ? `branch_id=${branchId}` : "";
      const lParams = [
        "limit=100",
        type && type !== "all" ? `txn_type=${type}` : "",
        bQuery,
      ]
        .filter(Boolean)
        .join("&");
      const [bal, led] = await Promise.all([
        request(`/ledger/balance${bQuery ? `?${bQuery}` : ""}`),
        request(`/ledger?${lParams}`),
      ]);
      setBalance(bal);
      setEntries(led.entries || []);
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

  const submitOpening = async (e) => {
    e.preventDefault();
    if (!branchId) {
      toast.error("No branch selected for your account");
      return;
    }
    setSaving(true);
    try {
      const body = {
        branch_id: branchId,
        gross_weight: Number(form.gross_weight),
        stone_weight: Number(form.stone_weight) || 0,
        purity: Number(form.purity),
        ...(Number(form.total_value) > 0
          ? { total_value: Number(form.total_value) }
          : {}),
        notes: form.notes || "Opening gold balance",
      };
      await request("/ledger/opening", { method: "POST", body });
      toast.success("Opening gold balance recorded");
      setOpen(false);
      setForm({
        gross_weight: "",
        stone_weight: "0",
        purity: form.purity,
        total_value: "",
        notes: "Opening vault balance",
      });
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
        title="Gold Ledger"
        icon={History}
        actions={
          <div className="flex items-center gap-2">
            {branchId && (
              <Select
                value={branchScope}
                onValueChange={(v) => {
                  setBranchScope(v);
                  load(txnType, v);
                }}
              >
                <SelectTrigger className="w-36">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All branches</SelectItem>
                  <SelectItem value="branch">Current branch</SelectItem>
                </SelectContent>
              </Select>
            )}
            <Select
              value={txnType}
              onValueChange={(v) => {
                setTxnType(v);
                load(v, branchScope);
              }}
            >
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All movements</SelectItem>
                {TXN_TYPES.map((t) => (
                  <SelectItem key={t} value={t}>
                    {t.replace("_", " ")}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {canManage && (
              <Dialog open={open} onOpenChange={setOpen}>
                <DialogTrigger asChild>
                  <Button size="sm">
                    <Plus className="h-4 w-4 mr-2" />
                    Opening Balance
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Record Opening Gold Balance</DialogTitle>
                  </DialogHeader>
                  <form onSubmit={submitOpening} className="grid gap-4 mt-2">
                    <div className="grid grid-cols-3 gap-4">
                      <div className="grid gap-2">
                        <Label htmlFor="op_gross">Gross (g)</Label>
                        <Input
                          id="op_gross"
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
                        <Label htmlFor="op_stone">Stone (g)</Label>
                        <Input
                          id="op_stone"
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
                        <Label htmlFor="op_purity">Purity</Label>
                        <Input
                          id="op_purity"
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
                    <div className="grid gap-2">
                      <Label htmlFor="op_val">
                        Total Cost Value (optional — uses active rate if blank)
                      </Label>
                      <Input
                        id="op_val"
                        type="number"
                        min="0"
                        step="0.01"
                        value={form.total_value}
                        onChange={(e) =>
                          setForm({ ...form, total_value: e.target.value })
                        }
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="op_notes">Notes</Label>
                      <Input
                        id="op_notes"
                        value={form.notes}
                        onChange={(e) =>
                          setForm({ ...form, notes: e.target.value })
                        }
                      />
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Posts Dr Gold Inventory / Cr Opening Balance Equity so you
                      can start selling existing vault stock without faking a
                      purchase.
                    </p>
                    <Button type="submit" disabled={saving}>
                      {saving ? "Saving…" : "Record Opening Balance"}
                    </Button>
                  </form>
                </DialogContent>
              </Dialog>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={() => load()}
              disabled={loading}
            >
              <RefreshCcw className="h-4 w-4 mr-2" />
              Refresh
            </Button>
          </div>
        }
      />

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">
              Vault Weight {branchScope === "branch" ? "(Branch)" : "(All)"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">
              {loading ? "—" : formatGrams(balance?.weight)}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              fine grams of metal
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">
              Vault Value
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">
              {loading ? "—" : formatCurrency(balance?.value)}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              at moving-average cost
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">
              Entries
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">
              {loading ? "—" : entries.length}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              shown (max 100)
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="pt-6">
          {loading ? (
            <Skeleton className="h-40" />
          ) : entries.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No ledger entries yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-muted-foreground border-b">
                    <th className="py-2 pr-4">Date</th>
                    <th className="py-2 pr-4">Type</th>
                    <th className="py-2 pr-4">Reference</th>
                    <th className="py-2 pr-4 text-right">Weight Δ</th>
                    <th className="py-2 pr-4 text-right">Value Δ</th>
                    <th className="py-2 pr-4 text-right">Balance (g)</th>
                    <th className="py-2 pr-4 text-right">Balance Value</th>
                    <th className="py-2">Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map((e) => (
                    <tr key={e.id} className="border-b last:border-0">
                      <td className="py-2 pr-4 whitespace-nowrap">
                        {String(e.txn_date).slice(0, 10)}
                      </td>
                      <td className="py-2 pr-4">
                        <Badge variant="outline" className="capitalize">
                          {e.txn_type}
                        </Badge>
                      </td>
                      <td className="py-2 pr-4 text-muted-foreground">
                        {e.ref_type}
                      </td>
                      <td
                        className={`py-2 pr-4 text-right ${
                          Number(e.weight_delta) < 0
                            ? "text-red-600"
                            : "text-emerald-600"
                        }`}
                      >
                        {Number(e.weight_delta) >= 0 ? "+" : ""}
                        {formatGrams(e.weight_delta)}
                      </td>
                      <td className="py-2 pr-4 text-right">
                        {formatCurrency(e.value_delta)}
                      </td>
                      <td className="py-2 pr-4 text-right">
                        {e.balance_weight_after !== null
                          ? formatGrams(e.balance_weight_after)
                          : "—"}
                      </td>
                      <td className="py-2 pr-4 text-right">
                        {e.balance_value_after !== null
                          ? formatCurrency(e.balance_value_after)
                          : "—"}
                      </td>
                      <td className="py-2 text-muted-foreground">{e.notes}</td>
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
