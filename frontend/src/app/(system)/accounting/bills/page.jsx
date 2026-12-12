"use client";

import axios from "axios";
import {
  Edit3,
  ExternalLink,
  Loader2,
  Receipt,
  RefreshCcw,
} from "lucide-react";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { DataActions } from "@/components/general/DataActions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

const STATUS_VARIANTS = {
  paid: "success",
  partially_paid: "warning",
  unpaid: "destructive",
};

const daysOverdue = (dueDate) => {
  if (!dueDate) return 0;
  const d = new Date(dueDate);
  const now = new Date();
  d.setHours(0, 0, 0, 0);
  now.setHours(0, 0, 0, 0);
  return Math.floor((now - d) / (1000 * 60 * 60 * 24));
};

export default function VendorBillsPage() {
  const { data: session } = useSession();
  const { formatCurrency, formatDate } = useAppSettings();

  const [bills, setBills] = useState([]);
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [editingBill, setEditingBill] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    bill_number: "",
    bill_date: "",
    due_date: "",
    payment_terms: "",
    tax_amount: "0",
    invoice_number: "",
    notes: "",
  });

  const fetchBills = useCallback(async () => {
    if (!session?.accessToken) return;
    try {
      setLoading(true);
      const params = { size: 100 };
      if (statusFilter === "outstanding") params.only_outstanding = "true";
      else if (statusFilter !== "all") params.payment_status = statusFilter;

      const res = await axios.get(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/accounting/bills`,
        {
          headers: { Authorization: `Bearer ${session.accessToken}` },
          params,
        },
      );
      const rows = res.data?.data?.data || res.data?.data || [];
      setBills(Array.isArray(rows) ? rows : []);
    } catch (error) {
      console.error("Failed to fetch bills:", error);
      toast.error(error.response?.data?.message || "Failed to load bills");
    } finally {
      setLoading(false);
    }
  }, [session?.accessToken, statusFilter]);

  useEffect(() => {
    fetchBills();
  }, [fetchBills]);

  const filteredBills = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return bills;
    return bills.filter(
      (b) =>
        b.bill_number?.toLowerCase().includes(q) ||
        b.grn_number?.toLowerCase().includes(q) ||
        b.supplier?.name?.toLowerCase().includes(q) ||
        b.invoice_number?.toLowerCase().includes(q),
    );
  }, [bills, search]);

  const openEdit = (bill) => {
    setEditingBill(bill);
    setForm({
      bill_number: bill.bill_number || bill.grn_number || "",
      bill_date: (bill.bill_date || bill.received_date || "").slice(0, 10),
      due_date: (bill.due_date || "").slice(0, 10),
      payment_terms: bill.payment_terms || "",
      tax_amount: String(bill.tax_amount || 0),
      invoice_number: bill.invoice_number || "",
      notes: bill.notes || "",
    });
  };

  const handleSaveBill = async (e) => {
    e.preventDefault();
    if (!session?.accessToken || !editingBill) return;
    try {
      setSaving(true);
      await axios.put(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/accounting/bills/${editingBill.id}`,
        {
          ...form,
          tax_amount: Number(form.tax_amount || 0),
        },
        { headers: { Authorization: `Bearer ${session.accessToken}` } },
      );
      toast.success("Vendor bill updated");
      setEditingBill(null);
      fetchBills();
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to update bill");
    } finally {
      setSaving(false);
    }
  };

  const exportData = useMemo(() => {
    return filteredBills.map((b) => ({
      "Bill #": b.bill_number || b.grn_number,
      "GRN #": b.grn_number,
      Supplier: b.supplier?.name || "—",
      "Bill Date": formatDate(b.bill_date || b.received_date),
      "Due Date": b.due_date ? formatDate(b.due_date) : "—",
      Total: Number(b.total || 0),
      Paid: Number(b.paid_amount || 0),
      Outstanding: Number(b.outstanding || 0),
      Status: b.payment_status,
    }));
  }, [filteredBills, formatDate]);

  return (
    <div className="space-y-5 pb-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border/70">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground">
            Vendor Bills (GRNs)
          </h1>
          <p className="text-xs text-muted-foreground">
            Manage supplier bill numbers, payment terms, due dates, and AP
            settlement statuses.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 text-xs gap-1.5"
            onClick={fetchBills}
          >
            <RefreshCcw
              className={cn("h-3.5 w-3.5", loading && "animate-spin")}
            />
            Refresh
          </Button>
          <DataActions data={exportData} fileName="Vendor_Bills_AP" />
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: "all", label: "All" },
            { id: "outstanding", label: "Outstanding" },
            { id: "unpaid", label: "Unpaid" },
            { id: "partially_paid", label: "Partially Paid" },
            { id: "paid", label: "Paid" },
          ].map((f) => (
            <Button
              key={f.id}
              type="button"
              size="sm"
              variant={statusFilter === f.id ? "default" : "outline"}
              className="h-8 text-xs"
              onClick={() => setStatusFilter(f.id)}
            >
              {f.label}
            </Button>
          ))}
        </div>
        <Input
          placeholder="Search bill #, GRN #, or supplier..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="h-8 max-w-xs text-xs"
        />
      </div>

      {/* Bills Table */}
      <div className="rounded-xl border border-border/70 bg-card overflow-x-auto">
        <Table>
          <TableHeader className="bg-muted/40">
            <TableRow>
              <TableHead className="text-[11px] font-medium uppercase tracking-wide">
                Bill / GRN #
              </TableHead>
              <TableHead className="text-[11px] font-medium uppercase tracking-wide">
                Supplier
              </TableHead>
              <TableHead className="text-[11px] font-medium uppercase tracking-wide">
                Bill Date
              </TableHead>
              <TableHead className="text-[11px] font-medium uppercase tracking-wide">
                Due Date
              </TableHead>
              <TableHead className="text-right text-[11px] font-medium uppercase tracking-wide">
                Total
              </TableHead>
              <TableHead className="text-right text-[11px] font-medium uppercase tracking-wide">
                Paid
              </TableHead>
              <TableHead className="text-right text-[11px] font-medium uppercase tracking-wide">
                Outstanding
              </TableHead>
              <TableHead className="text-right text-[11px] font-medium uppercase tracking-wide">
                Status
              </TableHead>
              <TableHead className="text-right text-[11px] font-medium uppercase tracking-wide">
                Actions
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={9} className="h-32 text-center">
                  <Loader2 className="h-5 w-5 animate-spin text-muted-foreground mx-auto" />
                </TableCell>
              </TableRow>
            ) : filteredBills.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={9}
                  className="h-32 text-center text-xs text-muted-foreground"
                >
                  <Receipt className="h-6 w-6 text-muted-foreground/40 mx-auto mb-1.5" />
                  No vendor bills found.
                </TableCell>
              </TableRow>
            ) : (
              filteredBills.map((bill) => {
                const overdue =
                  bill.payment_status !== "paid"
                    ? daysOverdue(bill.due_date || bill.bill_date)
                    : 0;
                return (
                  <TableRow key={bill.id} className="text-[13px]">
                    <TableCell>
                      <a
                        href={`/purchase/grn/view/${bill.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-foreground hover:text-emerald-600 dark:hover:text-emerald-400 hover:underline"
                      >
                        <span>{bill.bill_number || bill.grn_number}</span>
                        <ExternalLink className="h-3 w-3 opacity-60" />
                      </a>
                      {bill.bill_number &&
                        bill.bill_number !== bill.grn_number && (
                          <div className="text-[11px] text-muted-foreground">
                            {bill.grn_number}
                          </div>
                        )}
                    </TableCell>
                    <TableCell className="text-xs font-medium">
                      {bill.supplier?.name || "—"}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                      {formatDate(bill.bill_date || bill.received_date)}
                    </TableCell>
                    <TableCell className="text-xs whitespace-nowrap">
                      <span
                        className={cn(
                          overdue > 0
                            ? "text-rose-600 dark:text-rose-400 font-medium"
                            : "text-muted-foreground",
                        )}
                      >
                        {bill.due_date ? formatDate(bill.due_date) : "—"}
                      </span>
                      {overdue > 0 && (
                        <div className="text-[10px] text-rose-600 dark:text-rose-400">
                          {overdue}d overdue
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatCurrency(bill.total)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-emerald-600 dark:text-emerald-400">
                      {formatCurrency(bill.paid_amount)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums font-semibold">
                      {formatCurrency(bill.outstanding)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge
                        variant={
                          STATUS_VARIANTS[bill.payment_status] || "slate"
                        }
                        className="h-5 px-2 py-0 text-[11px] font-semibold capitalize shadow-none"
                      >
                        {(bill.payment_status || "unpaid").replaceAll("_", " ")}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2 text-xs gap-1"
                        onClick={() => openEdit(bill)}
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Edit
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {/* Edit Bill Modal */}
      <Dialog
        open={Boolean(editingBill)}
        onOpenChange={(open) => !open && setEditingBill(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base">
              Edit Bill Terms ({editingBill?.grn_number})
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveBill} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Bill Number</Label>
                <Input
                  value={form.bill_number}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, bill_number: e.target.value }))
                  }
                  className="h-8 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Vendor Invoice #</Label>
                <Input
                  value={form.invoice_number}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, invoice_number: e.target.value }))
                  }
                  className="h-8 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Bill Date</Label>
                <Input
                  type="date"
                  value={form.bill_date}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, bill_date: e.target.value }))
                  }
                  className="h-8 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Due Date</Label>
                <Input
                  type="date"
                  value={form.due_date}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, due_date: e.target.value }))
                  }
                  className="h-8 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Payment Terms</Label>
                <Input
                  placeholder="e.g. Net 30"
                  value={form.payment_terms}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, payment_terms: e.target.value }))
                  }
                  className="h-8 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Tax Amount</Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  value={form.tax_amount}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, tax_amount: e.target.value }))
                  }
                  className="h-8 text-xs tabular-nums"
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Notes</Label>
              <Textarea
                value={form.notes}
                onChange={(e) =>
                  setForm((p) => ({ ...p, notes: e.target.value }))
                }
                className="min-h-[64px] text-xs"
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setEditingBill(null)}
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={saving}>
                {saving ? "Saving..." : "Save Changes"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

