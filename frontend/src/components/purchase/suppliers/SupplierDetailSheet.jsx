"use client";

import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpDown,
  ArrowUpRight,
  Clock,
  ExternalLink,
  FileText,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Printer,
  Receipt,
  Search,
  ShoppingCart,
  TrendingUp,
  User,
  Wallet,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { DataActions } from "@/components/general/DataActions";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

const AGING_BUCKETS = [
  { key: "current", label: "Not Due" },
  { key: "1_30", label: "1–30 Days" },
  { key: "31_60", label: "31–60 Days" },
  { key: "61_90", label: "61–90 Days" },
  { key: "over_90", label: "90+ Days" },
];

const PAYMENT_STATUS_VARIANTS = {
  paid: "success",
  partially_paid: "warning",
  unpaid: "destructive",
};

const PO_STATUS_VARIANTS = {
  received: "success",
  partially_received: "info",
  approved: "info",
  pending: "warning",
  cancelled: "destructive",
};

const escapeHtml = (value) =>
  String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

const daysOverdueFrom = (dateValue) => {
  if (!dateValue) return 0;
  const due = new Date(dateValue);
  const today = new Date();
  due.setHours(0, 0, 0, 0);
  today.setHours(0, 0, 0, 0);
  return Math.floor((today - due) / (1000 * 60 * 60 * 24));
};

export function SupplierDetailSheet({
  supplier,
  open,
  onOpenChange,
  accessToken,
  onSuccess,
  onSettle,
}) {
  const [activeTab, setActiveTab] = useState("overview");
  const [ledgerData, setLedgerData] = useState([]);
  const [currentBalance, setCurrentBalance] = useState(0);
  const [billsData, setBillsData] = useState([]);
  const [poData, setPoData] = useState([]);
  const [agingData, setAgingData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [isToggling, setIsToggling] = useState(false);

  const [billFilter, setBillFilter] = useState("all");
  const [ledgerSearch, setLedgerSearch] = useState("");
  const [ledgerOrder, setLedgerOrder] = useState("desc");

  const { formatCurrency, formatDate, business } = useAppSettings();

  const fetchSupplierProfileData = useCallback(async () => {
    if (!supplier?.id || !accessToken) return;
    const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL;
    const headers = { Authorization: `Bearer ${accessToken}` };

    const safeJson = async (url) => {
      try {
        const res = await fetch(url, { headers });
        if (!res.ok) return null;
        return await res.json();
      } catch {
        return null;
      }
    };

    try {
      setLoading(true);
      const [ledgerRes, billsRes, agingRes, poRes] = await Promise.all([
        safeJson(`${baseUrl}/suppliers/${supplier.id}/ledger`),
        safeJson(
          `${baseUrl}/accounting/bills?supplier_id=${supplier.id}&size=100`,
        ),
        safeJson(`${baseUrl}/accounting/aging/ap?supplier_id=${supplier.id}`),
        safeJson(
          `${baseUrl}/purchase-orders?supplier_id=${supplier.id}&size=100`,
        ),
      ]);

      if (ledgerRes?.status === "success") {
        setLedgerData(ledgerRes.data?.ledger || []);
        setCurrentBalance(Number(ledgerRes.data?.current_balance || 0));
      } else {
        setLedgerData([]);
        setCurrentBalance(
          Number(supplier.current_balance || supplier.opening_balance || 0),
        );
      }

      if (billsRes?.status === "success") {
        const rows = Array.isArray(billsRes.data?.data)
          ? billsRes.data.data
          : Array.isArray(billsRes.data)
            ? billsRes.data
            : [];
        setBillsData(rows);
      } else {
        // Fallback to standard GRN endpoint when finance:view permission is absent
        const grnRes = await safeJson(
          `${baseUrl}/suppliers/grn?supplier_id=${supplier.id}&size=100`,
        );
        const rows = Array.isArray(grnRes?.data?.data)
          ? grnRes.data.data
          : Array.isArray(grnRes?.data)
            ? grnRes.data
            : [];
        setBillsData(
          rows.map((grn) => {
            const total =
              Number(grn.total_amount || 0) + Number(grn.tax_amount || 0);
            const paid = Number(grn.paid_amount || 0);
            return { ...grn, total, outstanding: Math.max(0, total - paid) };
          }),
        );
      }

      if (agingRes?.status === "success") {
        setAgingData(agingRes.data || null);
      } else {
        setAgingData(null);
      }

      if (poRes?.status === "success") {
        const rows = Array.isArray(poRes.data?.data)
          ? poRes.data.data
          : Array.isArray(poRes.data)
            ? poRes.data
            : [];
        setPoData(rows);
      } else {
        setPoData([]);
      }
    } finally {
      setLoading(false);
    }
  }, [
    supplier?.id,
    supplier?.current_balance,
    supplier?.opening_balance,
    accessToken,
  ]);

  useEffect(() => {
    if (open && supplier?.id) {
      setActiveTab("overview");
      setBillFilter("all");
      setLedgerSearch("");
      fetchSupplierProfileData();
    }
  }, [open, supplier?.id, fetchSupplierProfileData]);

  const handleToggleStatus = async () => {
    const action = supplier?.is_active ? "deactivate" : "activate";
    setIsToggling(true);

    toast.promise(
      fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/suppliers/${supplier?.id}/${action}`,
        {
          method: "PATCH",
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      ),
      {
        loading: `${action === "activate" ? "Activating" : "Deactivating"} supplier...`,
        success: () => {
          setIsToggling(false);
          onSuccess?.();
          return `Supplier ${action === "activate" ? "activated" : "deactivated"} successfully!`;
        },
        error: () => {
          setIsToggling(false);
          return `Failed to ${action} supplier`;
        },
      },
    );
  };

  const agingBuckets = useMemo(() => {
    if (agingData?.totals) return agingData.totals;
    return { current: 0, "1_30": 0, "31_60": 0, "61_90": 0, over_90: 0 };
  }, [agingData]);

  const billMetrics = useMemo(() => {
    return billsData.reduce(
      (acc, bill) => {
        const total = Number(
          bill.total ??
            Number(bill.total_amount || 0) + Number(bill.tax_amount || 0),
        );
        const paid = Number(bill.paid_amount || 0);
        const outstanding = Math.max(
          0,
          Number(bill.outstanding ?? total - paid),
        );
        acc.totalPurchased += total;
        acc.totalPaid += paid;
        acc.outstanding += outstanding;
        if (bill.payment_status !== "paid" && outstanding > 0.01) {
          acc.openBills += 1;
        }
        return acc;
      },
      { totalPurchased: 0, totalPaid: 0, outstanding: 0, openBills: 0 },
    );
  }, [billsData]);

  const overdueAmount = useMemo(() => {
    if (agingData?.totals) {
      return (
        Number(agingData.totals["1_30"] || 0) +
        Number(agingData.totals["31_60"] || 0) +
        Number(agingData.totals["61_90"] || 0) +
        Number(agingData.totals.over_90 || 0)
      );
    }
    return billsData.reduce((sum, bill) => {
      const outstanding = Number(bill.outstanding || 0);
      if (outstanding <= 0.01 || bill.payment_status === "paid") return sum;
      const days = daysOverdueFrom(
        bill.due_date || bill.bill_date || bill.received_date,
      );
      return days > 0 ? sum + outstanding : sum;
    }, 0);
  }, [agingData, billsData]);

  const openPoCount = useMemo(
    () =>
      poData.filter((po) => !["received", "cancelled"].includes(po.status))
        .length,
    [poData],
  );

  const recentTransactions = useMemo(() => {
    return [...ledgerData].reverse().slice(0, 5);
  }, [ledgerData]);

  const filteredBills = useMemo(() => {
    return billsData.filter((bill) => {
      const outstanding = Number(bill.outstanding || 0);
      const isPaid = bill.payment_status === "paid" || outstanding <= 0.01;
      const isOverdue =
        !isPaid &&
        daysOverdueFrom(bill.due_date || bill.bill_date || bill.received_date) >
          0;
      if (billFilter === "open") return !isPaid;
      if (billFilter === "overdue") return isOverdue;
      if (billFilter === "paid") return isPaid;
      return true;
    });
  }, [billsData, billFilter]);

  const displayedLedger = useMemo(() => {
    const query = ledgerSearch.trim().toLowerCase();
    const filtered = query
      ? ledgerData.filter(
          (t) =>
            t.description?.toLowerCase().includes(query) ||
            t.reference_type?.toLowerCase().includes(query),
        )
      : ledgerData;
    return ledgerOrder === "desc" ? [...filtered].reverse() : filtered;
  }, [ledgerData, ledgerSearch, ledgerOrder]);

  const exportData = useMemo(() => {
    return ledgerData.map((t) => ({
      Date: formatDate(t.transaction_date),
      Description: t.description,
      Reference: t.reference_type,
      Type: t.type === "credit" ? "Credit (+Payable)" : "Debit (-Payment)",
      Amount: Number(t.amount || 0),
      Balance: Number(t.balance || 0),
    }));
  }, [ledgerData, formatDate]);

  const handlePrintStatement = () => {
    if (!supplier) return;
    const printWindow = window.open("", "_blank", "width=900,height=700");
    if (!printWindow) {
      toast.error("Please allow pop-ups to print the supplier statement");
      return;
    }

    const rowsHtml = [...ledgerData]
      .reverse()
      .slice(0, 100)
      .map(
        (t) => `
          <tr>
            <td>${escapeHtml(formatDate(t.transaction_date))}</td>
            <td>${escapeHtml(t.description)}</td>
            <td>${escapeHtml(t.reference_type)}</td>
            <td style="text-align:right">${t.type === "credit" ? "+" : "-"}${escapeHtml(formatCurrency(t.amount))}</td>
            <td style="text-align:right">${escapeHtml(formatCurrency(t.balance))}</td>
          </tr>`,
      )
      .join("");

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Supplier Statement - ${escapeHtml(supplier.name)}</title>
          <style>
            body { font-family: system-ui, -apple-system, sans-serif; color: #111; padding: 28px; font-size: 12px; }
            .header { display: flex; justify-content: space-between; border-bottom: 2px solid #e5e7eb; padding-bottom: 16px; margin-bottom: 20px; }
            h1 { margin: 0 0 4px; font-size: 18px; }
            .muted { color: #6b7280; }
            .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 20px; }
            .kpi { border: 1px solid #e5e7eb; border-radius: 8px; padding: 10px 12px; }
            .kpi-label { font-size: 10px; text-transform: uppercase; color: #6b7280; }
            .kpi-val { font-size: 14px; font-weight: 700; margin-top: 4px; }
            table { width: 100%; border-collapse: collapse; }
            th, td { border-bottom: 1px solid #e5e7eb; padding: 8px 6px; text-align: left; }
            th { background: #f9fafb; font-size: 11px; text-transform: uppercase; color: #374151; }
          </style>
        </head>
        <body>
          <div class="header">
            <div>
              <h1>${escapeHtml(business?.name || "Supplier Statement")}</h1>
              <div class="muted">Supplier: <strong>${escapeHtml(supplier.name)}</strong> ${supplier.code ? `(${escapeHtml(supplier.code)})` : ""}</div>
              <div class="muted">${escapeHtml(supplier.phone || "")} ${supplier.email ? `• ${escapeHtml(supplier.email)}` : ""}</div>
            </div>
            <div style="text-align:right">
              <div class="muted">Statement Date: ${escapeHtml(formatDate(new Date()))}</div>
              <div style="font-size:16px;font-weight:700;margin-top:4px;">Balance: ${escapeHtml(formatCurrency(Math.abs(currentBalance)))}</div>
              <div class="muted">${currentBalance > 0 ? "You Owe Supplier" : currentBalance < 0 ? "Supplier Owes You" : "Settled"}</div>
            </div>
          </div>
          <div class="kpis">
            <div class="kpi"><div class="kpi-label">Total Purchased</div><div class="kpi-val">${escapeHtml(formatCurrency(billMetrics.totalPurchased))}</div></div>
            <div class="kpi"><div class="kpi-label">Total Paid</div><div class="kpi-val">${escapeHtml(formatCurrency(billMetrics.totalPaid))}</div></div>
            <div class="kpi"><div class="kpi-label">Overdue</div><div class="kpi-val">${escapeHtml(formatCurrency(overdueAmount))}</div></div>
            <div class="kpi"><div class="kpi-label">Open Bills</div><div class="kpi-val">${billMetrics.openBills}</div></div>
          </div>
          <table>
            <thead>
              <tr><th>Date</th><th>Description</th><th>Ref</th><th style="text-align:right">Amount</th><th style="text-align:right">Balance</th></tr>
            </thead>
            <tbody>${rowsHtml || '<tr><td colspan="5" style="text-align:center;padding:20px;">No ledger entries.</td></tr>'}</tbody>
          </table>
        </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    printWindow.print();
  };

  if (!supplier) return null;

  const isLiability = currentBalance > 0;
  const isSettled = Math.abs(currentBalance) <= 0.01;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="sm:max-w-4xl w-full flex flex-col h-full p-0 overflow-hidden bg-background shadow-2xl border-l">
        {/* --- HEADER --- */}
        <SheetHeader className="px-5 py-3.5 pr-12 border-b border-border/60 bg-muted/20 shrink-0">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <Avatar className="h-9 w-9 rounded-md border border-border shrink-0">
                <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">
                  {supplier.name?.substring(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="space-y-0.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <SheetTitle className="text-base font-semibold text-foreground tracking-tight truncate">
                    {supplier.name}
                  </SheetTitle>
                  <Badge
                    variant={supplier.is_active ? "success" : "slate"}
                    className="h-5 px-2 py-0 text-[11px] font-semibold shadow-none"
                  >
                    {supplier.is_active ? "Active" : "Inactive"}
                  </Badge>
                  {supplier.code && (
                    <Badge
                      variant="slate"
                      className="h-5 px-1.5 py-0 text-[10px] font-mono shadow-none"
                    >
                      {supplier.code}
                    </Badge>
                  )}
                </div>
                <SheetDescription className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground">
                  {supplier.contact_person && (
                    <span className="flex items-center gap-1">
                      <User className="h-3 w-3 opacity-70" />
                      {supplier.contact_person}
                    </span>
                  )}
                  {supplier.phone && (
                    <span className="flex items-center gap-1">
                      <Phone className="h-3 w-3 opacity-70" />
                      {supplier.phone}
                    </span>
                  )}
                  {supplier.email && (
                    <span className="flex items-center gap-1">
                      <Mail className="h-3 w-3 opacity-70" />
                      {supplier.email}
                    </span>
                  )}
                  <span className="flex items-center gap-1">
                    <Clock className="h-3 w-3 opacity-70" />
                    Added {formatDate(supplier.created_at || new Date())}
                  </span>
                </SheetDescription>
              </div>
            </div>

            <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-1 shrink-0">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-medium text-muted-foreground">
                  AP Balance
                </span>
                <Badge
                  variant={
                    isSettled
                      ? "slate"
                      : isLiability
                        ? "destructive"
                        : "success"
                  }
                  className="h-4 px-1.5 py-0 text-[10px] font-semibold shadow-none"
                >
                  {isSettled ? "Settled" : isLiability ? "You Owe" : "Credit"}
                </Badge>
              </div>
              <span
                className={cn(
                  "text-lg font-bold tabular-nums leading-none",
                  isSettled
                    ? "text-foreground"
                    : isLiability
                      ? "text-rose-600 dark:text-rose-400"
                      : "text-emerald-600 dark:text-emerald-400",
                )}
              >
                {formatCurrency(Math.abs(currentBalance))}
              </span>
            </div>
          </div>
        </SheetHeader>

        {/* --- TABS --- */}
        <Tabs
          value={activeTab}
          onValueChange={setActiveTab}
          className="flex-1 flex flex-col min-h-0"
        >
          <div className="px-5 border-b border-border/60 bg-muted/10 shrink-0">
            <TabsList className="bg-transparent h-9 w-full justify-start gap-4 p-0 border-none overflow-x-auto">
              {[
                { id: "overview", label: "Overview" },
                { id: "bills", label: `Bills & GRNs (${billsData.length})` },
                { id: "orders", label: `Purchase Orders (${poData.length})` },
                { id: "ledger", label: `Ledger (${ledgerData.length})` },
              ].map((tab) => (
                <TabsTrigger
                  key={tab.id}
                  value={tab.id}
                  className="relative rounded-none border-b-2 border-transparent px-3 py-2 text-[13px] font-medium text-muted-foreground hover:text-foreground transition-all duration-150 data-[state=active]:border-primary data-[state=active]:text-foreground data-[state=active]:shadow-none data-[state=active]:bg-transparent whitespace-nowrap"
                >
                  {tab.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>

          <div className="flex-1 overflow-y-auto p-6 space-y-5">
            {!supplier.is_active && (
              <Alert variant="destructive" className="py-3">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription className="text-sm font-medium">
                  This supplier is currently inactive. New purchase orders
                  cannot be created.
                </AlertDescription>
              </Alert>
            )}

            {/* === OVERVIEW TAB === */}
            <TabsContent value="overview" className="mt-0 space-y-5">
              {/* 4 Financial & Operational KPIs */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-lg border border-border/60 bg-card">
                  <span className="text-[11px] text-muted-foreground block mb-1">
                    Total Purchased
                  </span>
                  <span className="text-[16px] font-semibold tabular-nums text-foreground block">
                    {formatCurrency(billMetrics.totalPurchased)}
                  </span>
                  <span className="text-[11px] text-muted-foreground mt-0.5 block">
                    {billsData.length} bills / GRNs
                  </span>
                </div>

                <div className="p-3.5 rounded-lg border border-border/60 bg-card">
                  <span className="text-[11px] text-muted-foreground block mb-1">
                    Total Paid
                  </span>
                  <span className="text-[16px] font-semibold tabular-nums text-emerald-600 dark:text-emerald-400 block">
                    {formatCurrency(billMetrics.totalPaid)}
                  </span>
                  <span className="text-[11px] text-muted-foreground mt-0.5 block">
                    Allocated to bills
                  </span>
                </div>

                <div className="p-3.5 rounded-lg border border-border/60 bg-card">
                  <span className="text-[11px] text-muted-foreground block mb-1">
                    Overdue Payable
                  </span>
                  <span
                    className={cn(
                      "text-[16px] font-semibold tabular-nums block",
                      overdueAmount > 0
                        ? "text-red-600 dark:text-red-400"
                        : "text-foreground",
                    )}
                  >
                    {formatCurrency(overdueAmount)}
                  </span>
                  <span className="text-[11px] text-muted-foreground mt-0.5 block">
                    Past due date
                  </span>
                </div>

                <div className="p-3.5 rounded-lg border border-border/60 bg-card">
                  <span className="text-[11px] text-muted-foreground block mb-1">
                    Open Documents
                  </span>
                  <span className="text-[16px] font-semibold tabular-nums text-foreground block">
                    {billMetrics.openBills}{" "}
                    <span className="text-[12px] font-normal text-muted-foreground">
                      bills
                    </span>
                  </span>
                  <span className="text-[11px] text-muted-foreground mt-0.5 block">
                    {openPoCount} open POs
                  </span>
                </div>
              </div>

              {/* AP Aging Buckets */}
              <div className="rounded-lg border border-border/60 bg-card p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <TrendingUp className="h-4 w-4 text-muted-foreground" />
                    <span className="text-[12px] font-semibold text-foreground">
                      AP Aging Summary
                    </span>
                  </div>
                  <span className="text-[11px] text-muted-foreground">
                    Based on bill due dates
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  {AGING_BUCKETS.map((bucket) => {
                    const val = Number(agingBuckets[bucket.key] || 0);
                    const isOverdueBucket = bucket.key !== "current" && val > 0;
                    return (
                      <div
                        key={bucket.key}
                        className={cn(
                          "rounded-md border px-3 py-2.5 bg-muted/20",
                          isOverdueBucket
                            ? "border-red-200 dark:border-red-900/60 bg-red-500/5"
                            : "border-border/60",
                        )}
                      >
                        <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground block">
                          {bucket.label}
                        </span>
                        <span
                          className={cn(
                            "text-[13px] font-semibold tabular-nums mt-1 block",
                            isOverdueBucket
                              ? "text-red-600 dark:text-red-400"
                              : "text-foreground",
                          )}
                        >
                          {formatCurrency(val)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Supplier Master Details */}
              <div className="rounded-lg border border-border/60 bg-card p-4 space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-border/50">
                  <span className="text-[12px] font-semibold text-foreground">
                    Contact & Master Details
                  </span>
                  <span className="text-[11px] text-muted-foreground font-mono">
                    ID: {supplier.id?.slice(0, 8)}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 text-[13px]">
                  <div>
                    <span className="text-[11px] text-muted-foreground block mb-0.5">
                      Contact Person
                    </span>
                    <span className="font-medium text-foreground">
                      {supplier.contact_person || "—"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-muted-foreground block mb-0.5">
                      Phone Number
                    </span>
                    <span className="font-medium text-foreground">
                      {supplier.phone || "—"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-muted-foreground block mb-0.5">
                      Email Address
                    </span>
                    <span className="font-medium text-foreground truncate block">
                      {supplier.email || "—"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-muted-foreground block mb-0.5">
                      Supplier Code
                    </span>
                    <span className="font-medium text-foreground">
                      {supplier.code || "—"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-muted-foreground block mb-0.5">
                      Opening Balance
                    </span>
                    <span className="font-medium text-foreground tabular-nums">
                      {formatCurrency(Number(supplier.opening_balance || 0))}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-muted-foreground block mb-0.5">
                      Registered Date
                    </span>
                    <span className="font-medium text-foreground">
                      {formatDate(supplier.created_at || new Date())}
                    </span>
                  </div>
                  <div className="sm:col-span-2 md:col-span-3">
                    <span className="text-[11px] text-muted-foreground block mb-0.5 flex items-center gap-1">
                      <MapPin className="h-3 w-3" /> Address
                    </span>
                    <span className="font-medium text-foreground">
                      {supplier.address || "No address provided."}
                    </span>
                  </div>
                </div>
              </div>

              {/* Latest 5 Transactions (Newest First) */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-[13px] font-semibold text-foreground">
                    Latest Transactions
                  </h4>
                  {ledgerData.length > 5 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 text-xs"
                      onClick={() => setActiveTab("ledger")}
                    >
                      View all {ledgerData.length} entries
                    </Button>
                  )}
                </div>

                <div className="rounded-lg border border-border/60 overflow-x-auto bg-card">
                  <Table>
                    <TableHeader className="bg-muted/40">
                      <TableRow>
                        <TableHead className="text-[11px] font-medium">
                          Date
                        </TableHead>
                        <TableHead className="text-[11px] font-medium">
                          Description
                        </TableHead>
                        <TableHead className="text-right text-[11px] font-medium">
                          Amount
                        </TableHead>
                        <TableHead className="text-right text-[11px] font-medium">
                          Balance
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {loading ? (
                        <TableRow>
                          <TableCell colSpan={4} className="h-24 text-center">
                            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground mx-auto" />
                          </TableCell>
                        </TableRow>
                      ) : recentTransactions.length === 0 ? (
                        <TableRow>
                          <TableCell
                            colSpan={4}
                            className="h-24 text-center text-xs text-muted-foreground"
                          >
                            No transactions recorded yet.
                          </TableCell>
                        </TableRow>
                      ) : (
                        recentTransactions.map((t) => (
                          <TableRow key={t.id} className="text-[13px]">
                            <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                              {formatDate(t.transaction_date)}
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-col gap-0.5">
                                <span className="font-medium text-foreground">
                                  {t.description}
                                </span>
                                <Badge
                                  variant="secondary"
                                  className="w-fit text-[10px] uppercase px-1.5 py-0"
                                >
                                  {t.reference_type}
                                </Badge>
                              </div>
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              <span
                                className={cn(
                                  "font-medium inline-flex items-center gap-1",
                                  t.type === "debit"
                                    ? "text-emerald-600 dark:text-emerald-400"
                                    : "text-red-600 dark:text-red-400",
                                )}
                              >
                                {t.type === "debit" ? (
                                  <ArrowDownLeft className="h-3.5 w-3.5" />
                                ) : (
                                  <ArrowUpRight className="h-3.5 w-3.5" />
                                )}
                                {formatCurrency(t.amount)}
                              </span>
                            </TableCell>
                            <TableCell className="text-right font-medium tabular-nums">
                              {formatCurrency(t.balance)}
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </div>
            </TabsContent>

            {/* === BILLS & GRNS TAB === */}
            <TabsContent value="bills" className="mt-0 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    { id: "all", label: "All" },
                    { id: "open", label: "Unpaid / Partial" },
                    { id: "overdue", label: "Overdue" },
                    { id: "paid", label: "Paid" },
                  ].map((f) => (
                    <Button
                      key={f.id}
                      size="sm"
                      variant={billFilter === f.id ? "default" : "outline"}
                      className="h-7 px-2.5 text-xs"
                      onClick={() => setBillFilter(f.id)}
                    >
                      {f.label}
                    </Button>
                  ))}
                </div>
                <div className="text-xs text-muted-foreground tabular-nums">
                  Outstanding:{" "}
                  <strong className="text-foreground">
                    {formatCurrency(billMetrics.outstanding)}
                  </strong>
                </div>
              </div>

              {loading && billsData.length === 0 ? (
                <div className="space-y-2">
                  {[1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-12 w-full rounded-lg" />
                  ))}
                </div>
              ) : filteredBills.length === 0 ? (
                <div className="py-12 text-center border border-dashed border-border/70 rounded-lg bg-muted/10">
                  <Receipt className="w-7 h-7 text-muted-foreground/40 mx-auto mb-2" />
                  <p className="text-[13px] font-medium text-foreground">
                    No supplier bills found
                  </p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    Goods Received Notes (GRNs) and vendor bills will appear
                    here.
                  </p>
                </div>
              ) : (
                <div className="rounded-lg border border-border/60 overflow-x-auto bg-card">
                  <Table>
                    <TableHeader className="bg-muted/40">
                      <TableRow>
                        <TableHead className="text-[11px] font-medium">
                          Bill / GRN #
                        </TableHead>
                        <TableHead className="text-[11px] font-medium">
                          Bill Date
                        </TableHead>
                        <TableHead className="text-[11px] font-medium">
                          Due Date
                        </TableHead>
                        <TableHead className="text-right text-[11px] font-medium">
                          Total
                        </TableHead>
                        <TableHead className="text-right text-[11px] font-medium">
                          Paid
                        </TableHead>
                        <TableHead className="text-right text-[11px] font-medium">
                          Outstanding
                        </TableHead>
                        <TableHead className="text-right text-[11px] font-medium">
                          Status
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredBills.map((bill) => {
                        const total = Number(
                          bill.total ??
                            Number(bill.total_amount || 0) +
                              Number(bill.tax_amount || 0),
                        );
                        const paid = Number(bill.paid_amount || 0);
                        const outstanding = Math.max(
                          0,
                          Number(bill.outstanding ?? total - paid),
                        );
                        const status =
                          bill.payment_status ||
                          (outstanding <= 0.01
                            ? "paid"
                            : paid > 0
                              ? "partially_paid"
                              : "unpaid");
                        const overdueDays =
                          status !== "paid"
                            ? daysOverdueFrom(
                                bill.due_date ||
                                  bill.bill_date ||
                                  bill.received_date,
                              )
                            : 0;

                        return (
                          <TableRow
                            key={bill.id}
                            className="group cursor-pointer text-[13px] hover:bg-muted/40 transition-colors"
                            onClick={() =>
                              window.open(
                                `/purchase/grn/view/${bill.id}`,
                                "_blank",
                                "noopener,noreferrer",
                              )
                            }
                          >
                            <TableCell>
                              <a
                                href={`/purchase/grn/view/${bill.id}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="inline-flex items-center gap-1.5 font-medium text-foreground group-hover:text-emerald-600 dark:group-hover:text-emerald-400 hover:underline"
                              >
                                <span>
                                  {bill.bill_number || bill.grn_number}
                                </span>
                                <ExternalLink className="h-3 w-3 opacity-0 group-hover:opacity-70 transition-opacity" />
                              </a>
                              {bill.invoice_number && (
                                <div className="text-[11px] text-muted-foreground">
                                  Inv: {bill.invoice_number}
                                </div>
                              )}
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                              {formatDate(bill.bill_date || bill.received_date)}
                            </TableCell>
                            <TableCell className="text-xs whitespace-nowrap">
                              <div
                                className={cn(
                                  overdueDays > 0
                                    ? "text-red-600 dark:text-red-400 font-medium"
                                    : "text-muted-foreground",
                                )}
                              >
                                {bill.due_date
                                  ? formatDate(bill.due_date)
                                  : "—"}
                              </div>
                              {overdueDays > 0 && (
                                <span className="text-[10px] text-red-600 dark:text-red-400">
                                  {overdueDays}d overdue
                                </span>
                              )}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              {formatCurrency(total)}
                            </TableCell>
                            <TableCell className="text-right tabular-nums text-emerald-600 dark:text-emerald-400">
                              {formatCurrency(paid)}
                            </TableCell>
                            <TableCell className="text-right tabular-nums font-medium">
                              {formatCurrency(outstanding)}
                            </TableCell>
                            <TableCell className="text-right">
                              <Badge
                                variant={
                                  PAYMENT_STATUS_VARIANTS[status] || "slate"
                                }
                                className="h-5 px-2 py-0 text-[11px] font-semibold capitalize shadow-none"
                              >
                                {status.replaceAll("_", " ")}
                              </Badge>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
            </TabsContent>

            {/* === PURCHASE ORDERS TAB === */}
            <TabsContent value="orders" className="mt-0 space-y-4">
              {loading && poData.length === 0 ? (
                <div className="space-y-2">
                  {[1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-12 w-full rounded-lg" />
                  ))}
                </div>
              ) : poData.length === 0 ? (
                <div className="py-12 text-center border border-dashed border-border/70 rounded-lg bg-muted/10">
                  <ShoppingCart className="w-7 h-7 text-muted-foreground/40 mx-auto mb-2" />
                  <p className="text-[13px] font-medium text-foreground">
                    No purchase orders
                  </p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    Purchase orders issued to this supplier will appear here.
                  </p>
                </div>
              ) : (
                <div className="rounded-lg border border-border/60 overflow-x-auto bg-card">
                  <Table>
                    <TableHeader className="bg-muted/40">
                      <TableRow>
                        <TableHead className="text-[11px] font-medium">
                          PO #
                        </TableHead>
                        <TableHead className="text-[11px] font-medium">
                          Order Date
                        </TableHead>
                        <TableHead className="text-[11px] font-medium">
                          Expected Delivery
                        </TableHead>
                        <TableHead className="text-[11px] font-medium">
                          Branch
                        </TableHead>
                        <TableHead className="text-right text-[11px] font-medium">
                          Total Amount
                        </TableHead>
                        <TableHead className="text-right text-[11px] font-medium">
                          Status
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {poData.map((po) => (
                        <TableRow
                          key={po.id}
                          className="group cursor-pointer text-[13px] hover:bg-muted/40 transition-colors"
                          onClick={() =>
                            window.open(
                              `/purchase/purchase-orders/${po.id}`,
                              "_blank",
                              "noopener,noreferrer",
                            )
                          }
                        >
                          <TableCell className="font-medium text-foreground">
                            <a
                              href={`/purchase/purchase-orders/${po.id}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex items-center gap-1.5 font-medium text-foreground group-hover:text-emerald-600 dark:group-hover:text-emerald-400 hover:underline"
                            >
                              <span>{po.po_number}</span>
                              <ExternalLink className="h-3 w-3 opacity-0 group-hover:opacity-70 transition-opacity" />
                            </a>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                            {formatDate(po.order_date || po.created_at)}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                            {po.expected_delivery_date
                              ? formatDate(po.expected_delivery_date)
                              : "—"}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {po.branch?.name || "—"}
                          </TableCell>
                          <TableCell className="text-right font-medium tabular-nums">
                            {formatCurrency(Number(po.total_amount || 0))}
                          </TableCell>
                          <TableCell className="text-right">
                            <Badge
                              variant={
                                PO_STATUS_VARIANTS[po.status] || "warning"
                              }
                              className="h-5 px-2 py-0 text-[11px] font-semibold capitalize shadow-none"
                            >
                              {(po.status || "pending").replaceAll("_", " ")}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </TabsContent>

            {/* === FULL LEDGER TAB === */}
            <TabsContent value="ledger" className="mt-0 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-2 flex-1">
                  <div className="relative flex-1 max-w-xs">
                    <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <Input
                      value={ledgerSearch}
                      onChange={(e) => setLedgerSearch(e.target.value)}
                      placeholder="Filter description or ref..."
                      className="h-8 pl-8 text-xs"
                    />
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 text-xs gap-1.5"
                    onClick={() =>
                      setLedgerOrder((prev) =>
                        prev === "desc" ? "asc" : "desc",
                      )
                    }
                  >
                    <ArrowUpDown className="h-3.5 w-3.5" />
                    {ledgerOrder === "desc" ? "Newest First" : "Oldest First"}
                  </Button>
                </div>

                <DataActions
                  data={exportData}
                  fileName={`${supplier.name || "Supplier"}_AP_Ledger`}
                />
              </div>

              <div className="border border-border/60 rounded-lg overflow-x-auto bg-card">
                <Table>
                  <TableHeader className="bg-muted/40">
                    <TableRow>
                      <TableHead className="text-[11px] font-medium pl-4">
                        Date
                      </TableHead>
                      <TableHead className="text-[11px] font-medium">
                        Description
                      </TableHead>
                      <TableHead className="text-[11px] font-medium">
                        Reference
                      </TableHead>
                      <TableHead className="text-right text-[11px] font-medium">
                        Amount
                      </TableHead>
                      <TableHead className="text-right text-[11px] font-medium pr-4">
                        Balance
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {loading && ledgerData.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} className="h-24 text-center">
                          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground mx-auto" />
                        </TableCell>
                      </TableRow>
                    ) : displayedLedger.length === 0 ? (
                      <TableRow>
                        <TableCell
                          colSpan={5}
                          className="h-24 text-center text-xs text-muted-foreground"
                        >
                          <FileText className="h-6 w-6 text-muted-foreground/40 mx-auto mb-1.5" />
                          No ledger entries found.
                        </TableCell>
                      </TableRow>
                    ) : (
                      displayedLedger.map((t) => (
                        <TableRow
                          key={t.id}
                          className="text-[13px] hover:bg-muted/30"
                        >
                          <TableCell className="pl-4 text-xs text-muted-foreground whitespace-nowrap">
                            {formatDate(t.transaction_date)}
                          </TableCell>
                          <TableCell className="font-medium text-foreground">
                            {t.description}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground capitalize">
                            {t.reference_type}
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            <span
                              className={cn(
                                "font-medium inline-flex items-center gap-1",
                                t.type === "debit"
                                  ? "text-emerald-600 dark:text-emerald-400"
                                  : "text-red-600 dark:text-red-400",
                              )}
                            >
                              {t.type === "debit" ? (
                                <ArrowDownLeft className="h-3.5 w-3.5" />
                              ) : (
                                <ArrowUpRight className="h-3.5 w-3.5" />
                              )}
                              {formatCurrency(t.amount)}
                            </span>
                          </TableCell>
                          <TableCell className="pr-4 text-right font-medium tabular-nums">
                            {formatCurrency(t.balance)}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </TabsContent>
          </div>
        </Tabs>

        {/* --- FOOTER --- */}
        <SheetFooter className="px-5 py-2.5 border-t border-border/60 bg-card flex flex-col sm:flex-row items-center justify-between gap-2.5 shrink-0">
          <div className="hidden sm:flex items-center gap-3 text-xs text-muted-foreground tabular-nums">
            <span>
              Open Bills:{" "}
              <strong className="text-foreground">
                {billMetrics.openBills}
              </strong>
            </span>
            <span className="text-border">•</span>
            <span>
              Overdue:{" "}
              <strong
                className={cn(
                  overdueAmount > 0
                    ? "text-rose-600 dark:text-rose-400"
                    : "text-foreground",
                )}
              >
                {formatCurrency(overdueAmount)}
              </strong>
            </span>
          </div>
          <div className="flex flex-col sm:flex-row items-center gap-2 w-full sm:w-auto">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="w-full sm:w-auto h-8 text-xs"
              onClick={handleToggleStatus}
              disabled={isToggling}
            >
              {supplier.is_active ? "Deactivate" : "Activate"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="w-full sm:w-auto h-8 text-xs flex items-center justify-center gap-1.5"
              onClick={handlePrintStatement}
            >
              <Printer className="h-3.5 w-3.5" />
              Print Statement
            </Button>
            <Button
              type="button"
              size="sm"
              className="w-full sm:w-auto h-8 text-xs flex items-center justify-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white"
              onClick={() => onSettle?.(supplier)}
            >
              <Wallet className="h-3.5 w-3.5" />
              Record Payment
            </Button>
          </div>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
