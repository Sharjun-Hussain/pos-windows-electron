"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Lock, Plus, Clock } from "lucide-react";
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
import { useGoldApi, fetchOrgList, formatGrams } from "./gold-api";

const STATUS_VARIANT = {
  locked: "default",
  converted: "secondary",
  expired: "destructive",
  repriced: "outline",
  cancelled: "outline",
};

const EMPTY = {
  customer_id: "",
  party_name: "",
  purity: 916,
  gross_weight: "",
  quoted_amount: "",
  validity_hours: "",
  notes: "",
};

export default function GoldRateLocks() {
  const { request, branchId, token, ready } = useGoldApi();
  const { hasPermission } = usePermission();
  const { formatCurrency } = useAppSettings();
  const canManage = hasPermission(PERMISSIONS.GOLD_MANAGE);

  const [locks, setLocks] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [expiring, setExpiring] = useState(false);
  const [form, setForm] = useState(EMPTY);

  const load = async (status = statusFilter) => {
    setLoading(true);
    try {
      const qs = status && status !== "all" ? `&status=${status}` : "";
      const data = await request(`/rate-locks?limit=100${qs}`);
      setLocks(data.locks || []);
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

  const submit = async (e) => {
    e.preventDefault();
    if (!branchId) {
      toast.error("No branch selected for your account");
      return;
    }
    if (!(Number(form.gross_weight) > 0) && !(Number(form.quoted_amount) > 0)) {
      toast.error("Enter gross weight or quoted amount");
      return;
    }
    setSaving(true);
    try {
      const body = {
        branch_id: branchId,
        ...(form.customer_id ? { customer_id: form.customer_id } : {}),
        ...(form.party_name ? { party_name: form.party_name } : {}),
        purity: Number(form.purity),
        ...(Number(form.gross_weight) > 0
          ? { gross_weight: Number(form.gross_weight) }
          : {}),
        ...(Number(form.quoted_amount) > 0
          ? { quoted_amount: Number(form.quoted_amount) }
          : {}),
        ...(Number(form.validity_hours) > 0
          ? { validity_hours: Number(form.validity_hours) }
          : {}),
        ...(form.notes ? { notes: form.notes } : {}),
      };
      const res = await request("/rate-locks", { method: "POST", body });
      const lock = res.lock;
      toast.success(
        `Rate lock ${lock.lock_number} created @ ${formatCurrency(lock.rate_per_gram)}/g`
      );
      setOpen(false);
      setForm({ ...EMPTY, purity: form.purity });
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const expireStale = async () => {
    setExpiring(true);
    try {
      const res = await request("/rate-locks/expire", { method: "POST" });
      toast.success(`${res.expired || 0} expired lock(s) updated`);
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setExpiring(false);
    }
  };

  const customerName = (id) =>
    customers.find((c) => String(c.id) === String(id))?.name || null;

  return (
    <div className="flex flex-col gap-6 p-6">
      <PageHeader
        title="Rate Locks"
        icon={Lock}
        actions={
          <div className="flex items-center gap-2">
            <Select
              value={statusFilter}
              onValueChange={(v) => {
                setStatusFilter(v);
                load(v);
              }}
            >
              <SelectTrigger className="w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="locked">Locked</SelectItem>
                <SelectItem value="converted">Converted</SelectItem>
                <SelectItem value="expired">Expired</SelectItem>
                <SelectItem value="cancelled">Cancelled</SelectItem>
              </SelectContent>
            </Select>
            {canManage && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={expireStale}
                  disabled={expiring}
                >
                  <Clock className="h-4 w-4 mr-2" />
                  {expiring ? "Checking…" : "Expire Stale"}
                </Button>
                <Dialog open={open} onOpenChange={setOpen}>
                  <DialogTrigger asChild>
                    <Button size="sm">
                      <Plus className="h-4 w-4 mr-2" />
                      New Rate Lock
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-h-[85vh] overflow-y-auto">
                    <DialogHeader>
                      <DialogTitle>Lock Today&apos;s Gold Rate</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={submit} className="grid gap-4 mt-2">
                      <div className="grid grid-cols-2 gap-4">
                        <div className="grid gap-2">
                          <Label>Customer (optional)</Label>
                          <Select
                            value={form.customer_id || "none"}
                            onValueChange={(v) =>
                              setForm({
                                ...form,
                                customer_id: v === "none" ? "" : v,
                              })
                            }
                          >
                            <SelectTrigger>
                              <SelectValue placeholder="Walk-in / any" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="none">Walk-in</SelectItem>
                              {customers.map((c) => (
                                <SelectItem key={c.id} value={c.id}>
                                  {c.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="grid gap-2">
                          <Label htmlFor="party_name">Party Name</Label>
                          <Input
                            id="party_name"
                            placeholder="Optional"
                            value={form.party_name}
                            onChange={(e) =>
                              setForm({ ...form, party_name: e.target.value })
                            }
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-4">
                        <div className="grid gap-2">
                          <Label htmlFor="purity">Purity</Label>
                          <Input
                            id="purity"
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
                        <div className="grid gap-2">
                          <Label htmlFor="gross_weight">Weight (g)</Label>
                          <Input
                            id="gross_weight"
                            type="number"
                            min="0.001"
                            step="0.001"
                            value={form.gross_weight}
                            onChange={(e) =>
                              setForm({ ...form, gross_weight: e.target.value })
                            }
                          />
                        </div>
                        <div className="grid gap-2">
                          <Label htmlFor="validity_hours">Valid (hrs)</Label>
                          <Input
                            id="validity_hours"
                            type="number"
                            min="1"
                            max="720"
                            placeholder="Default"
                            value={form.validity_hours}
                            onChange={(e) =>
                              setForm({
                                ...form,
                                validity_hours: e.target.value,
                              })
                            }
                          />
                        </div>
                      </div>

                      <div className="grid gap-2">
                        <Label htmlFor="quoted_amount">
                          Quoted Amount (optional if weight set)
                        </Label>
                        <Input
                          id="quoted_amount"
                          type="number"
                          min="0.01"
                          step="0.01"
                          value={form.quoted_amount}
                          onChange={(e) =>
                            setForm({ ...form, quoted_amount: e.target.value })
                          }
                        />
                      </div>

                      <div className="grid gap-2">
                        <Label htmlFor="notes">Notes</Label>
                        <Input
                          id="notes"
                          placeholder="Order ref, advance info, etc."
                          value={form.notes}
                          onChange={(e) =>
                            setForm({ ...form, notes: e.target.value })
                          }
                        />
                      </div>

                      <p className="text-xs text-muted-foreground">
                        Freezes the active gold rate for the selected validity
                        window. A customer-owned lock can only be converted by
                        that same customer and branch.
                      </p>

                      <Button type="submit" disabled={saving}>
                        {saving ? "Locking…" : "Create Rate Lock"}
                      </Button>
                    </form>
                  </DialogContent>
                </Dialog>
              </>
            )}
          </div>
        }
      />

      <Card>
        <CardContent className="pt-6">
          {loading ? (
            <Skeleton className="h-40" />
          ) : locks.length === 0 ? (
            <p className="text-sm text-muted-foreground">No rate locks yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-muted-foreground border-b">
                    <th className="py-2 pr-4">Lock #</th>
                    <th className="py-2 pr-4">Customer</th>
                    <th className="py-2 pr-4">Purity</th>
                    <th className="py-2 pr-4 text-right">Weight</th>
                    <th className="py-2 pr-4 text-right">Locked Rate</th>
                    <th className="py-2 pr-4 text-right">Quoted</th>
                    <th className="py-2 pr-4 text-right">Price Δ</th>
                    <th className="py-2 pr-4">Expires</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {locks.map((l) => (
                    <tr key={l.id} className="border-b last:border-0">
                      <td className="py-2 pr-4 font-medium">{l.lock_number}</td>
                      <td className="py-2 pr-4">
                        {customerName(l.customer_id) || l.party_name || "—"}
                      </td>
                      <td className="py-2 pr-4">{l.purity}</td>
                      <td className="py-2 pr-4 text-right">
                        {Number(l.gross_weight) > 0
                          ? formatGrams(l.gross_weight)
                          : "—"}
                      </td>
                      <td className="py-2 pr-4 text-right">
                        {formatCurrency(l.rate_per_gram)}
                      </td>
                      <td className="py-2 pr-4 text-right">
                        {formatCurrency(l.quoted_amount)}
                      </td>
                      <td className="py-2 pr-4 text-right">
                        {Number(l.price_diff_amount) !== 0
                          ? formatCurrency(l.price_diff_amount)
                          : "—"}
                      </td>
                      <td className="py-2 pr-4 whitespace-nowrap">
                        {String(l.expires_at).slice(0, 16).replace("T", " ")}
                      </td>
                      <td className="py-2">
                        <Badge variant={STATUS_VARIANT[l.status] || "outline"}>
                          {l.status}
                        </Badge>
                      </td>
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

