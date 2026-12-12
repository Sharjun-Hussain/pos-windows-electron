"use client";

import axios from "axios";
import { CreditCard, Loader2, Plus, RefreshCcw, RotateCcw } from "lucide-react";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

export default function PaymentAllocationsPage() {
  const { data: session } = useSession();
  const { formatCurrency, formatDate } = useAppSettings();

  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [typeFilter, setTypeFilter] = useState("all");
  const [search, setSearch] = useState("");

  // Create payment modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [paymentType, setPaymentType] = useState("pay");
  const [partyType, setPartyType] = useState("supplier");
  const [parties, setParties] = useState([]);
  const [partyId, setPartyId] = useState("");
  const [outstandingDocs, setOutstandingDocs] = useState([]);
  const [allocations, setAllocations] = useState({});
  const [paymentDate, setPaymentDate] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [method, setMethod] = useState("cash");
  const [amount, setAmount] = useState("");
  const [referenceNo, setReferenceNo] = useState("");
  const [notes, setNotes] = useState("");

  const fetchPayments = useCallback(async () => {
    if (!session?.accessToken) return;
    try {
      setLoading(true);
      const params = { size: 100 };
      if (typeFilter !== "all") params.payment_type = typeFilter;
      if (search.trim()) params.search = search.trim();

      const res = await axios.get(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/accounting/payments`,
        {
          headers: { Authorization: `Bearer ${session.accessToken}` },
          params,
        },
      );
      const rows = res.data?.data?.data || res.data?.data || [];
      setPayments(Array.isArray(rows) ? rows : []);
    } catch (error) {
      console.error("Failed to load payments:", error);
      toast.error(error.response?.data?.message || "Failed to load payments");
    } finally {
      setLoading(false);
    }
  }, [session?.accessToken, typeFilter, search]);

  useEffect(() => {
    fetchPayments();
  }, [fetchPayments]);

  const fetchParties = useCallback(async () => {
    if (!session?.accessToken || !createOpen) return;
    try {
      const res = await axios.get(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/accounting/parties`,
        {
          headers: { Authorization: `Bearer ${session.accessToken}` },
          params: { type: partyType },
        },
      );
      setParties(res.data?.data || []);
    } catch {
      setParties([]);
    }
  }, [session?.accessToken, createOpen, partyType]);

  useEffect(() => {
    fetchParties();
    setPartyId("");
    setOutstandingDocs([]);
    setAllocations({});
  }, [fetchParties]);

  useEffect(() => {
    if (!session?.accessToken || !createOpen || !partyId) {
      setOutstandingDocs([]);
      setAllocations({});
      return;
    }
    axios
      .get(`${process.env.NEXT_PUBLIC_API_BASE_URL}/accounting/outstanding`, {
        headers: { Authorization: `Bearer ${session.accessToken}` },
        params: { party_type: partyType, party_id: partyId },
      })
      .then((res) => setOutstandingDocs(res.data?.data || []))
      .catch(() => setOutstandingDocs([]));
  }, [session?.accessToken, createOpen, partyType, partyId]);

  const handlePaymentTypeChange = (val) => {
    setPaymentType(val);
    setPartyType(val === "pay" ? "supplier" : "customer");
  };

  const totalAllocated = useMemo(
    () =>
      Object.values(allocations).reduce(
        (sum, val) => sum + (Number(val) || 0),
        0,
      ),
    [allocations],
  );

  const handleAutoAllocate = () => {
    let remaining = Number(amount || 0);
    if (remaining <= 0) {
      toast.error("Enter payment amount first");
      return;
    }
    const next = {};
    for (const doc of outstandingDocs) {
      if (remaining <= 0) break;
      const alloc = Math.min(remaining, Number(doc.outstanding || 0));
      if (alloc > 0) {
        next[doc.document_id] = alloc.toFixed(2);
        remaining -= alloc;
      }
    }
    setAllocations(next);
  };

  const handleCreatePayment = async (e) => {
    e.preventDefault();
    const amt = Number(amount || 0);
    if (!partyId || amt <= 0) {
      toast.error("Select a party and enter a positive amount");
      return;
    }

    const allocList = outstandingDocs
      .filter((doc) => Number(allocations[doc.document_id] || 0) > 0)
      .map((doc) => ({
        document_type: doc.document_type,
        document_id: doc.document_id,
        amount: Number(allocations[doc.document_id]),
      }));

    try {
      setSubmitting(true);
      await axios.post(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/accounting/payments`,
        {
          payment_type: paymentType,
          party_type: partyType,
          party_id: partyId,
          payment_date: paymentDate,
          mode_of_payment: method,
          reference_no: referenceNo || null,
          notes: notes || null,
          methods: [{ method, amount: amt }],
          allocations: allocList,
        },
        { headers: { Authorization: `Bearer ${session.accessToken}` } },
      );
      toast.success("Payment entry posted");
      setCreateOpen(false);
      setAmount("");
      setReferenceNo("");
      setNotes("");
      setAllocations({});
      fetchPayments();
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to record payment");
    } finally {
      setSubmitting(false);
    }
  };

  const handleReverse = async (paymentId) => {
    if (!session?.accessToken) return;
    try {
      await axios.post(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/accounting/payments/${paymentId}/reverse`,
        { reason: "Reversed from Account Center Payments" },
        { headers: { Authorization: `Bearer ${session.accessToken}` } },
      );
      toast.success("Payment reversed and documents reopened");
      fetchPayments();
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to reverse payment");
    }
  };

  const exportData = useMemo(() => {
    return payments.map((p) => ({
      "Payment #": p.payment_number,
      Date: formatDate(p.payment_date),
      Type: p.payment_type,
      Party: p.party_name || p.party_type,
      Method: p.mode_of_payment || "—",
      Amount: Number(p.total_amount || 0),
      Status: p.status,
    }));
  }, [payments, formatDate]);

  return (
    <div className="space-y-5 pb-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border/70">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground">
            Payment Entries & Allocations
          </h1>
          <p className="text-xs text-muted-foreground">
            Record customer receipts or supplier payments, allocate against open
            invoices/bills, and reverse entries.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 text-xs gap-1.5"
            onClick={fetchPayments}
          >
            <RefreshCcw
              className={cn("h-3.5 w-3.5", loading && "animate-spin")}
            />
            Refresh
          </Button>
          <DataActions data={exportData} fileName="Payment_Entries" />
          <Button
            type="button"
            size="sm"
            className="h-8 text-xs gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white"
            onClick={() => setCreateOpen(true)}
          >
            <Plus className="h-3.5 w-3.5" />
            Record Payment
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          {[
            { id: "all", label: "All" },
            { id: "receive", label: "Receipts (AR)" },
            { id: "pay", label: "Payments (AP)" },
          ].map((f) => (
            <Button
              key={f.id}
              type="button"
              size="sm"
              variant={typeFilter === f.id ? "default" : "outline"}
              className="h-8 text-xs"
              onClick={() => setTypeFilter(f.id)}
            >
              {f.label}
            </Button>
          ))}
        </div>
        <Input
          placeholder="Search payment # or reference..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="h-8 max-w-xs text-xs"
        />
      </div>

      {/* Payments Table */}
      <div className="rounded-xl border border-border/70 bg-card overflow-x-auto">
        <Table>
          <TableHeader className="bg-muted/40">
            <TableRow>
              <TableHead className="text-[11px] font-medium uppercase tracking-wide">
                Payment #
              </TableHead>
              <TableHead className="text-[11px] font-medium uppercase tracking-wide">
                Date
              </TableHead>
              <TableHead className="text-[11px] font-medium uppercase tracking-wide">
                Type
              </TableHead>
              <TableHead className="text-[11px] font-medium uppercase tracking-wide">
                Party
              </TableHead>
              <TableHead className="text-[11px] font-medium uppercase tracking-wide">
                Allocations
              </TableHead>
              <TableHead className="text-right text-[11px] font-medium uppercase tracking-wide">
                Amount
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
                <TableCell colSpan={8} className="h-32 text-center">
                  <Loader2 className="h-5 w-5 animate-spin text-muted-foreground mx-auto" />
                </TableCell>
              </TableRow>
            ) : payments.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={8}
                  className="h-32 text-center text-xs text-muted-foreground"
                >
                  <CreditCard className="h-6 w-6 text-muted-foreground/40 mx-auto mb-1.5" />
                  No payment entries recorded yet.
                </TableCell>
              </TableRow>
            ) : (
              payments.map((p) => (
                <TableRow key={p.id} className="text-[13px]">
                  <TableCell className="font-mono font-medium text-foreground">
                    {p.payment_number}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                    {formatDate(p.payment_date)}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        p.payment_type === "receive" ? "success" : "info"
                      }
                      className="h-5 px-2 py-0 text-[10px] capitalize shadow-none"
                    >
                      {p.payment_type}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs">
                    <div className="font-medium text-foreground">
                      {p.party_name || "—"}
                    </div>
                    <div className="text-[11px] text-muted-foreground capitalize">
                      {p.party_type}
                    </div>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {p.allocations?.length || 0} linked doc(s)
                  </TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">
                    {formatCurrency(p.total_amount)}
                  </TableCell>
                  <TableCell className="text-right">
                    <Badge
                      variant={p.status === "posted" ? "success" : "slate"}
                      className="h-5 px-2 py-0 text-[11px] font-semibold capitalize shadow-none"
                    >
                      {p.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    {p.status === "posted" && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2 text-xs text-rose-600 hover:text-rose-700 gap-1"
                        onClick={() => handleReverse(p.id)}
                      >
                        <RotateCcw className="h-3 w-3" />
                        Reverse
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Record Payment Modal */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-base">
              Record Payment & Allocate
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreatePayment} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Payment Type</Label>
                <Select
                  value={paymentType}
                  onValueChange={handlePaymentTypeChange}
                >
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pay">Pay Supplier (AP)</SelectItem>
                    <SelectItem value="receive">
                      Receive Customer / Dist (AR)
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label className="text-xs">Party Type</Label>
                <Select value={partyType} onValueChange={setPartyType}>
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="supplier">Supplier</SelectItem>
                    <SelectItem value="customer">Customer</SelectItem>
                    <SelectItem value="distributor">Distributor</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label className="text-xs">Party</Label>
                <Select value={partyId} onValueChange={setPartyId}>
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue placeholder="Select party..." />
                  </SelectTrigger>
                  <SelectContent>
                    {parties.map((p) => (
                      <SelectItem key={p.id} value={p.id} className="text-xs">
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Date</Label>
                <Input
                  type="date"
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  className="h-8 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Method</Label>
                <Select value={method} onValueChange={setMethod}>
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cash">Cash</SelectItem>
                    <SelectItem value="bank">Bank Transfer</SelectItem>
                    <SelectItem value="cheque">Cheque</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Amount</Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="0.00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="h-8 text-xs tabular-nums"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Reference #</Label>
                <Input
                  placeholder="Optional"
                  value={referenceNo}
                  onChange={(e) => setReferenceNo(e.target.value)}
                  className="h-8 text-xs"
                />
              </div>
            </div>

            {outstandingDocs.length > 0 && (
              <div className="space-y-2 border border-border/70 rounded-lg p-3 bg-muted/15">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold">
                    Outstanding Documents ({outstandingDocs.length})
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-muted-foreground tabular-nums">
                      Allocated: {formatCurrency(totalAllocated)}
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-7 text-[11px]"
                      onClick={handleAutoAllocate}
                    >
                      Auto-Allocate
                    </Button>
                  </div>
                </div>
                <div className="max-h-48 overflow-y-auto space-y-1.5">
                  {outstandingDocs.map((doc) => (
                    <div
                      key={doc.document_id}
                      className="flex items-center justify-between gap-2 text-xs bg-background rounded border border-border/60 px-2.5 py-1.5"
                    >
                      <div>
                        <span className="font-mono font-medium">
                          {doc.document_number}
                        </span>
                        <span className="text-muted-foreground ml-2">
                          Due: {formatCurrency(doc.outstanding)}
                        </span>
                      </div>
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        max={doc.outstanding}
                        placeholder="0.00"
                        value={allocations[doc.document_id] || ""}
                        onChange={(e) =>
                          setAllocations((prev) => ({
                            ...prev,
                            [doc.document_id]: e.target.value,
                          }))
                        }
                        className="h-7 w-28 text-xs text-right tabular-nums"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-1">
              <Label className="text-xs">Notes</Label>
              <Input
                placeholder="Optional payment memo..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="h-8 text-xs"
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setCreateOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={submitting}>
                {submitting ? "Posting..." : "Post Payment"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
