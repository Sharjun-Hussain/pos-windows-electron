"use client";

import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpDown,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Loader2,
  Mail,
  Package,
  Phone,
  Printer,
  ReceiptText,
  Search,
  ShoppingBag,
  TrendingUp,
  User,
  Wallet,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { DataActions } from "@/components/general/DataActions";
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
import { exportCustomerLedgerExcel } from "@/lib/customerLedgerExcel";
import { cn } from "@/lib/utils";
import { RecordSettlementDialog } from "./RecordSettlementDialog";

const AGING_BUCKETS = [
  { key: "current", label: "Not Due" },
  { key: "1_30", label: "1–30 Days" },
  { key: "31_60", label: "31–60 Days" },
  { key: "61_90", label: "61–90 Days" },
  { key: "over_90", label: "90+ Days" },
];

const escapeHtml = (value) =>
  String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

export function CustomerLedgerSheet({
  customer,
  open,
  onOpenChange,
  accessToken,
}) {
  const [ledgerData, setLedgerData] = useState([]);
  const [ordersData, setOrdersData] = useState([]);
  const [itemsData, setItemsData] = useState([]);
  const [agingData, setAgingData] = useState(null);
  const [expandedOrders, setExpandedOrders] = useState(new Set());
  const [orderItemsMap, setOrderItemsMap] = useState({});
  const [loading, setLoading] = useState(false);
  const [itemLoadingMap, setItemLoadingMap] = useState({});
  const [currentBalance, setCurrentBalance] = useState(0);
  const [activeTab, setActiveTab] = useState("overview");
  const [settleOpen, setSettleOpen] = useState(false);
  const [exportingLedger, setExportingLedger] = useState(false);
  const [ledgerSearch, setLedgerSearch] = useState("");
  const [ledgerOrder, setLedgerOrder] = useState("desc");

  const { formatCurrency, formatDate, business, localization, finance } =
    useAppSettings();

  const fetchCustomerProfileData = useCallback(async () => {
    if (!customer?.id || !accessToken) return;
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
      const [ledgerRes, ordersRes, itemsRes, agingRes] = await Promise.all([
        safeJson(`${baseUrl}/customers/${customer.id}/ledger`),
        safeJson(`${baseUrl}/sales?customer_id=${customer.id}`),
        safeJson(`${baseUrl}/customers/${customer.id}/purchased-items`),
        safeJson(`${baseUrl}/accounting/aging/ar?customer_id=${customer.id}`),
      ]);

      if (ledgerRes?.status === "success") {
        setLedgerData(ledgerRes.data?.ledger || []);
        setCurrentBalance(Number(ledgerRes.data?.current_balance || 0));
      }

      if (ordersRes?.status === "success") {
        setOrdersData(
          Array.isArray(ordersRes.data?.data)
            ? ordersRes.data.data
            : Array.isArray(ordersRes.data)
              ? ordersRes.data
              : [],
        );
      }

      if (itemsRes?.status === "success") {
        setItemsData(
          Array.isArray(itemsRes.data)
            ? itemsRes.data
            : Array.isArray(itemsRes.data?.data)
              ? itemsRes.data.data
              : [],
        );
      }

      if (agingRes?.status === "success") {
        setAgingData(agingRes.data || null);
      } else {
        setAgingData(null);
      }
    } finally {
      setLoading(false);
    }
  }, [customer?.id, accessToken]);

  const toggleOrderItems = async (orderId) => {
    const newExpanded = new Set(expandedOrders);
    if (newExpanded.has(orderId)) {
      newExpanded.delete(orderId);
    } else {
      newExpanded.add(orderId);
      if (!orderItemsMap[orderId]) {
        try {
          setItemLoadingMap((prev) => ({ ...prev, [orderId]: true }));
          const res = await fetch(
            `${process.env.NEXT_PUBLIC_API_BASE_URL}/sales/${orderId}`,
            {
              headers: { Authorization: `Bearer ${accessToken}` },
            },
          );
          const result = await res.json();
          if (result.status === "success") {
            setOrderItemsMap((prev) => ({
              ...prev,
              [orderId]: result.data.items,
            }));
          }
        } catch (err) {
          console.error("Failed to fetch order items:", err);
          toast.error("Failed to fetch manifest entries");
        } finally {
          setItemLoadingMap((prev) => ({ ...prev, [orderId]: false }));
        }
      }
    }
    setExpandedOrders(newExpanded);
  };

  useEffect(() => {
    if (open && customer?.id) {
      setActiveTab("overview");
      setLedgerSearch("");
      fetchCustomerProfileData();
    }
  }, [open, customer?.id, fetchCustomerProfileData]);

  const isReceivable = currentBalance > 0;
  const isSettled = Math.abs(currentBalance) <= 0.01;

  const agingBuckets = useMemo(() => {
    if (agingData?.totals) return agingData.totals;
    return { current: 0, "1_30": 0, "31_60": 0, "61_90": 0, over_90: 0 };
  }, [agingData]);

  const overdueAmount = useMemo(() => {
    if (!agingData?.totals) return 0;
    return (
      Number(agingData.totals["1_30"] || 0) +
      Number(agingData.totals["31_60"] || 0) +
      Number(agingData.totals["61_90"] || 0) +
      Number(agingData.totals.over_90 || 0)
    );
  }, [agingData]);

  const recentTransactions = useMemo(
    () => [...ledgerData].reverse().slice(0, 5),
    [ledgerData],
  );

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
      Type: t.type === "debit" ? "Debit (-)" : "Credit (+)",
      Amount: t.amount,
      Balance: t.balance,
    }));
  }, [ledgerData, formatDate]);

  const handleLedgerExcelExport = useCallback(async () => {
    if (exportingLedger) return;

    try {
      setExportingLedger(true);
      await exportCustomerLedgerExcel({
        ledger: ledgerData,
        customer,
        currentBalance,
        business,
        localization,
        finance,
        formatDate,
      });
      toast.success("Branded ledger workbook exported");
    } catch (error) {
      console.error("Failed to export customer ledger workbook:", error);
      toast.error("Failed to export ledger workbook");
    } finally {
      setExportingLedger(false);
    }
  }, [
    ledgerData,
    customer,
    currentBalance,
    business,
    localization,
    finance,
    formatDate,
    exportingLedger,
  ]);

  const orderSummary = useMemo(() => {
    return ordersData.reduce(
      (summary, order) => {
        const payable = Number(order.payable_amount) || 0;
        const paid = Number(order.paid_amount) || 0;
        summary.payable += payable;
        summary.paid += paid;
        summary.outstanding += Math.max(0, payable - paid);
        return summary;
      },
      { payable: 0, paid: 0, outstanding: 0 },
    );
  }, [ordersData]);

  const handlePrintStatement = () => {
    if (!customer) return;
    const printWindow = window.open("", "_blank", "width=900,height=700");
    if (!printWindow) {
      toast.error("Please allow pop-ups to print the customer statement");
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
            <td style="text-align:right">${t.type === "debit" ? "-" : "+"}${escapeHtml(formatCurrency(t.amount))}</td>
            <td style="text-align:right">${escapeHtml(formatCurrency(t.balance))}</td>
          </tr>`,
      )
      .join("");

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Customer Statement - ${escapeHtml(customer.name)}</title>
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
              <h1>${escapeHtml(business?.name || "Customer Statement")}</h1>
              <div class="muted">Customer: <strong>${escapeHtml(customer.name)}</strong></div>
              <div class="muted">${escapeHtml(customer.phone || "")} ${customer.email ? `• ${escapeHtml(customer.email)}` : ""}</div>
            </div>
            <div style="text-align:right">
              <div class="muted">Statement Date: ${escapeHtml(formatDate(new Date()))}</div>
              <div style="font-size:16px;font-weight:700;margin-top:4px;">Balance: ${escapeHtml(formatCurrency(Math.abs(currentBalance)))}</div>
              <div class="muted">${isSettled ? "Settled" : isReceivable ? "Receivable (DR)" : "Credit (CR)"}</div>
            </div>
          </div>
          <div class="kpis">
            <div class="kpi"><div class="kpi-label">Lifetime Value</div><div class="kpi-val">${escapeHtml(formatCurrency(parseFloat(customer.totalSpent || 0)))}</div></div>
            <div class="kpi"><div class="kpi-label">Billed Orders</div><div class="kpi-val">${ordersData.length}</div></div>
            <div class="kpi"><div class="kpi-label">Overdue</div><div class="kpi-val">${escapeHtml(formatCurrency(overdueAmount))}</div></div>
            <div class="kpi"><div class="kpi-label">Credit Limit</div><div class="kpi-val">${escapeHtml(customer.credit_limit ? formatCurrency(customer.credit_limit) : "No limit")}</div></div>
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

  if (!customer) return null;

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent className="sm:max-w-4xl w-full p-0 flex flex-col h-full bg-background border-l shadow-2xl overflow-hidden">
          {/* COMPACT HEADER */}
          <SheetHeader className="px-5 py-3.5 pr-12 border-b border-border/60 bg-muted/20 shrink-0">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <Avatar className="h-9 w-9 rounded-md border border-border shrink-0">
                  <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">
                    {customer?.name?.substring(0, 2).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div className="space-y-0.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <SheetTitle className="text-base font-semibold text-foreground tracking-tight truncate">
                      {customer?.name}
                    </SheetTitle>
                    <Badge
                      variant={customer?.is_active ? "success" : "slate"}
                      className="h-5 px-2 py-0 text-[11px] font-semibold shadow-none"
                    >
                      {customer?.is_active ? "Active" : "Archived"}
                    </Badge>
                    {customer?.source && (
                      <Badge
                        variant="slate"
                        className="h-5 px-1.5 py-0 text-[10px] font-medium capitalize shadow-none"
                      >
                        {customer.source}
                      </Badge>
                    )}
                  </div>
                  <SheetDescription className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground">
                    {customer?.phone && (
                      <span className="flex items-center gap-1">
                        <Phone className="h-3 w-3 opacity-70" />
                        {customer.phone}
                      </span>
                    )}
                    {customer?.email && (
                      <span className="flex items-center gap-1">
                        <Mail className="h-3 w-3 opacity-70" />
                        {customer.email}
                      </span>
                    )}
                    {customer?.customer_group && (
                      <span className="flex items-center gap-1">
                        <User className="h-3 w-3 opacity-70" />
                        {customer.customer_group}
                      </span>
                    )}
                  </SheetDescription>
                </div>
              </div>

              <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-1 shrink-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-medium text-muted-foreground">
                    AR Balance
                  </span>
                  <Badge
                    variant={
                      isSettled ? "slate" : isReceivable ? "warning" : "success"
                    }
                    className="h-4 px-1.5 py-0 text-[10px] font-semibold shadow-none"
                  >
                    {isSettled ? "Settled" : isReceivable ? "DR" : "CR"}
                  </Badge>
                </div>
                <span
                  className={cn(
                    "text-lg font-bold tabular-nums leading-none",
                    isSettled
                      ? "text-foreground"
                      : isReceivable
                        ? "text-amber-600 dark:text-amber-400"
                        : "text-emerald-600 dark:text-emerald-400",
                  )}
                >
                  {formatCurrency(Math.abs(currentBalance || 0))}
                </span>
              </div>
            </div>
          </SheetHeader>

          {/* TABS NAVIGATION */}
          <Tabs
            value={activeTab}
            onValueChange={setActiveTab}
            className="flex-1 flex flex-col min-h-0"
          >
            <div className="px-5 border-b border-border/60 bg-muted/10 shrink-0">
              <TabsList className="bg-transparent h-9 w-full justify-start gap-4 p-0 border-none overflow-x-auto">
                {[
                  { id: "overview", label: "Overview" },
                  { id: "orders", label: `Orders (${ordersData.length})` },
                  { id: "ledger", label: `Ledger (${ledgerData.length})` },
                  {
                    id: "items",
                    label: `Purchased Items (${itemsData.length})`,
                  },
                ].map((tab) => (
                  <TabsTrigger
                    key={tab.id}
                    value={tab.id}
                    className="relative rounded-none border-b-2 border-transparent px-3 py-1.5 text-[12px] font-medium text-muted-foreground hover:text-foreground transition-all duration-150 data-[state=active]:border-primary data-[state=active]:text-foreground data-[state=active]:shadow-none data-[state=active]:bg-transparent whitespace-nowrap"
                  >
                    {tab.label}
                  </TabsTrigger>
                ))}
              </TabsList>
            </div>

            {/* TAB CONTENT AREA */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
              {/* OVERVIEW TAB */}
              <TabsContent value="overview" className="mt-0 space-y-4">
                {/* Account Metrics Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3.5 rounded-lg border border-border/60 bg-card">
                    <span className="text-[11px] font-normal text-muted-foreground block mb-1">
                      Lifetime Value
                    </span>
                    <span className="text-[16px] font-semibold tabular-nums text-foreground block">
                      {formatCurrency(parseFloat(customer?.totalSpent || 0))}
                    </span>
                    <span className="text-[11px] text-muted-foreground mt-0.5 block">
                      Total purchases
                    </span>
                  </div>

                  <div className="p-3.5 rounded-lg border border-border/60 bg-card">
                    <span className="text-[11px] font-normal text-muted-foreground block mb-1">
                      Loyalty Points
                    </span>
                    <span className="text-[16px] font-semibold tabular-nums text-foreground block">
                      {(customer?.loyaltyPoints || 0).toLocaleString()}{" "}
                      <span className="text-[12px] font-normal text-muted-foreground">
                        pts
                      </span>
                    </span>
                    <span className="text-[11px] text-muted-foreground mt-0.5 block">
                      Rewards balance
                    </span>
                  </div>

                  <div className="p-3.5 rounded-lg border border-border/60 bg-card">
                    <span className="text-[11px] font-normal text-muted-foreground block mb-1">
                      Total Visits
                    </span>
                    <span className="text-[16px] font-semibold tabular-nums text-foreground block">
                      {customer?.visits || 0}
                    </span>
                    <span className="text-[11px] text-muted-foreground mt-0.5 block">
                      Store transactions
                    </span>
                  </div>

                  <div className="p-3.5 rounded-lg border border-border/60 bg-card">
                    <span className="text-[11px] font-normal text-muted-foreground block mb-1">
                      Credit Limit
                    </span>
                    <span className="text-[16px] font-semibold tabular-nums text-foreground block">
                      {customer?.credit_limit
                        ? formatCurrency(customer.credit_limit)
                        : "No limit"}
                    </span>
                    <span className="text-[11px] text-muted-foreground mt-0.5 block">
                      Receivable cap
                    </span>
                  </div>
                </div>

                {/* AR Aging Buckets */}
                <div className="rounded-lg border border-border/60 bg-card p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <TrendingUp className="h-4 w-4 text-muted-foreground" />
                      <span className="text-[12px] font-semibold text-foreground">
                        AR Aging Summary
                      </span>
                    </div>
                    <span className="text-[11px] text-muted-foreground">
                      Based on invoice due dates
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                    {AGING_BUCKETS.map((bucket) => {
                      const val = Number(agingBuckets[bucket.key] || 0);
                      const isOverdueBucket =
                        bucket.key !== "current" && val > 0;
                      return (
                        <div
                          key={bucket.key}
                          className={cn(
                            "rounded-md border px-3 py-2.5 bg-muted/20",
                            isOverdueBucket
                              ? "border-rose-500/30 bg-rose-500/5"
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
                                ? "text-rose-600 dark:text-rose-400"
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

                {/* Contact & Profile Information */}
                <div className="rounded-lg border border-border/60 bg-card p-4 space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-border/50">
                    <span className="text-[12px] font-semibold text-foreground">
                      Contact & Details
                    </span>
                    <span className="text-[11px] text-muted-foreground font-mono">
                      ID: {String(customer?.id).slice(0, 8)}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 text-[13px]">
                    <div>
                      <span className="text-[11px] text-muted-foreground block mb-0.5">
                        Phone Number
                      </span>
                      <span className="font-medium text-foreground">
                        {customer?.phone || "—"}
                      </span>
                    </div>
                    <div>
                      <span className="text-[11px] text-muted-foreground block mb-0.5">
                        Email Address
                      </span>
                      <span className="font-medium text-foreground truncate block">
                        {customer?.email || "—"}
                      </span>
                    </div>
                    <div>
                      <span className="text-[11px] text-muted-foreground block mb-0.5">
                        Tax / VAT Number
                      </span>
                      <span className="font-medium text-foreground">
                        {customer?.tax_number || "—"}
                      </span>
                    </div>
                    <div>
                      <span className="text-[11px] text-muted-foreground block mb-0.5">
                        Customer Group
                      </span>
                      <span className="font-medium text-foreground">
                        {customer?.customer_group || "Regular"}
                      </span>
                    </div>
                    <div>
                      <span className="text-[11px] text-muted-foreground block mb-0.5">
                        Acquisition Source
                      </span>
                      <span className="font-medium text-foreground capitalize">
                        {customer?.source || "Walk-In"}
                      </span>
                    </div>
                    <div>
                      <span className="text-[11px] text-muted-foreground block mb-0.5">
                        Created Date
                      </span>
                      <span className="font-medium text-foreground">
                        {formatDate(
                          customer?.created_at || customer?.created_date,
                        )}
                      </span>
                    </div>
                    <div className="sm:col-span-2 md:col-span-3">
                      <span className="text-[11px] text-muted-foreground block mb-0.5">
                        Address
                      </span>
                      <span className="font-medium text-foreground">
                        {customer?.address || "—"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Latest 5 Transactions */}
                <div className="space-y-2.5">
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
                        {loading && ledgerData.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={4} className="h-20 text-center">
                              <Loader2 className="h-4 w-4 animate-spin text-muted-foreground mx-auto" />
                            </TableCell>
                          </TableRow>
                        ) : recentTransactions.length === 0 ? (
                          <TableRow>
                            <TableCell
                              colSpan={4}
                              className="h-20 text-center text-xs text-muted-foreground"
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
                                <div className="font-medium text-foreground">
                                  {t.description}
                                </div>
                                <span className="text-[10px] uppercase text-muted-foreground">
                                  {t.reference_type}
                                </span>
                              </TableCell>
                              <TableCell className="text-right tabular-nums">
                                <span
                                  className={cn(
                                    "font-medium inline-flex items-center gap-1",
                                    t.type === "debit"
                                      ? "text-amber-600 dark:text-amber-400"
                                      : "text-emerald-600 dark:text-emerald-400",
                                  )}
                                >
                                  {t.type === "debit" ? (
                                    <ArrowUpRight className="h-3.5 w-3.5" />
                                  ) : (
                                    <ArrowDownLeft className="h-3.5 w-3.5" />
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

              {/* ORDERS TAB */}
              <TabsContent value="orders" className="mt-0 space-y-4">
                <div className="flex flex-col gap-3 rounded-xl border border-border/70 bg-card px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <ReceiptText className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                      <h3 className="text-[13px] font-semibold text-foreground">
                        Order history
                      </h3>
                      <Badge
                        variant="secondary"
                        className="h-5 rounded-md px-1.5 text-[10px] font-medium"
                      >
                        {ordersData.length}
                      </Badge>
                    </div>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      Loaded invoices and their settlement position
                    </p>
                  </div>

                  {ordersData.length > 0 && (
                    <div className="grid grid-cols-3 divide-x divide-border/70 overflow-hidden rounded-lg border border-border/70 bg-muted/20">
                      {[
                        { label: "Billed", value: orderSummary.payable },
                        { label: "Collected", value: orderSummary.paid },
                        {
                          label: "Outstanding",
                          value: orderSummary.outstanding,
                        },
                      ].map((metric) => (
                        <div
                          key={metric.label}
                          className="min-w-0 px-3 py-2 text-right sm:min-w-[108px]"
                        >
                          <span className="block text-[9px] font-medium uppercase tracking-wider text-muted-foreground">
                            {metric.label}
                          </span>
                          <span
                            className={cn(
                              "mt-0.5 block truncate text-[12px] font-semibold tabular-nums text-foreground",
                              metric.label === "Outstanding" &&
                                metric.value > 0 &&
                                "text-amber-600 dark:text-amber-400",
                            )}
                          >
                            {formatCurrency(metric.value)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {loading && ordersData.length === 0 ? (
                  <div className="space-y-2.5">
                    {[1, 2, 3].map((row) => (
                      <div
                        key={row}
                        className="rounded-xl border border-border/70 bg-card p-4"
                      >
                        <div className="flex items-center gap-3">
                          <Skeleton className="h-9 w-9 rounded-lg" />
                          <div className="flex-1 space-y-2">
                            <Skeleton className="h-3.5 w-40" />
                            <Skeleton className="h-3 w-24" />
                          </div>
                          <Skeleton className="h-8 w-44" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : ordersData.length === 0 ? (
                  <div className="flex min-h-[240px] flex-col items-center justify-center rounded-xl border border-dashed border-border/80 bg-muted/10 px-6 text-center">
                    <div className="mb-3 grid h-11 w-11 place-items-center rounded-xl border border-border/70 bg-background shadow-xs">
                      <ShoppingBag className="h-5 w-5 text-muted-foreground" />
                    </div>
                    <h3 className="text-sm font-semibold text-foreground">
                      No orders recorded
                    </h3>
                    <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground">
                      Completed customer sales will appear here with payment and
                      item-level details.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {ordersData.map((order) => {
                      const payable = Number(order.payable_amount) || 0;
                      const paid = Number(order.paid_amount) || 0;
                      const outstanding = Math.max(0, payable - paid);
                      const isExpanded = expandedOrders.has(order.id);
                      const isPaid =
                        order.payment_status === "paid" || outstanding === 0;
                      const paymentLabel =
                        order.payment_status?.replaceAll("_", " ") ||
                        (isPaid ? "paid" : "unpaid");
                      const items =
                        order.items || orderItemsMap[order.id] || [];

                      return (
                        <article
                          key={order.id}
                          className={cn(
                            "overflow-hidden rounded-xl border bg-card transition-all duration-200",
                            isExpanded
                              ? "border-emerald-500/35 shadow-[0_8px_28px_-22px_rgba(16,185,129,0.8)]"
                              : "border-border/70 hover:border-border hover:shadow-xs",
                          )}
                        >
                          <button
                            type="button"
                            onClick={() => toggleOrderItems(order.id)}
                            aria-expanded={isExpanded}
                            className="group flex w-full flex-col gap-4 p-4 text-left sm:flex-row sm:items-center"
                          >
                            <div className="flex min-w-0 flex-1 items-center gap-3">
                              <span
                                className={cn(
                                  "grid h-9 w-9 shrink-0 place-items-center rounded-lg border transition-colors",
                                  isExpanded
                                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                                    : "border-border/70 bg-muted/30 text-muted-foreground group-hover:text-foreground",
                                )}
                              >
                                {isExpanded ? (
                                  <ChevronUp className="h-4 w-4" />
                                ) : (
                                  <ChevronDown className="h-4 w-4" />
                                )}
                              </span>

                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <a
                                    href={`/sales/invoices/${order.id}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={(e) => e.stopPropagation()}
                                    className="inline-flex items-center gap-1 truncate font-mono text-[13px] font-semibold tracking-tight text-foreground hover:text-emerald-600 dark:hover:text-emerald-400 hover:underline"
                                  >
                                    <span>
                                      {order.invoice_number?.startsWith("#")
                                        ? order.invoice_number
                                        : `#${order.invoice_number}`}
                                    </span>
                                    <ExternalLink className="h-3 w-3 opacity-60" />
                                  </a>
                                  <Badge
                                    variant={isPaid ? "success" : "warning"}
                                    className="h-5 px-2 py-0 text-[11px] font-semibold capitalize shadow-none"
                                  >
                                    {isPaid ? (
                                      <CheckCircle2 className="mr-1 h-2.5 w-2.5" />
                                    ) : (
                                      <AlertCircle className="mr-1 h-2.5 w-2.5" />
                                    )}
                                    {paymentLabel}
                                  </Badge>
                                </div>
                                <span className="mt-1 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                                  <CalendarDays className="h-3 w-3" />
                                  {formatDate(
                                    order.sale_date || order.created_at,
                                  )}
                                </span>
                              </div>
                            </div>

                            <div className="grid w-full grid-cols-3 gap-2 sm:w-auto sm:min-w-[390px] sm:gap-5">
                              <div className="min-w-0 sm:text-right">
                                <span className="block text-[9px] font-medium uppercase tracking-wider text-muted-foreground">
                                  Payable
                                </span>
                                <span className="mt-0.5 block truncate text-[12px] font-semibold tabular-nums text-foreground">
                                  {formatCurrency(payable)}
                                </span>
                              </div>
                              <div className="min-w-0 sm:text-right">
                                <span className="block text-[9px] font-medium uppercase tracking-wider text-muted-foreground">
                                  Paid
                                </span>
                                <span className="mt-0.5 block truncate text-[12px] font-medium tabular-nums text-emerald-600 dark:text-emerald-400">
                                  {formatCurrency(paid)}
                                </span>
                              </div>
                              <div className="min-w-0 text-right">
                                <span className="block text-[9px] font-medium uppercase tracking-wider text-muted-foreground">
                                  Balance
                                </span>
                                <span
                                  className={cn(
                                    "mt-0.5 block truncate text-[12px] font-semibold tabular-nums",
                                    outstanding > 0
                                      ? "text-amber-600 dark:text-amber-400"
                                      : "text-muted-foreground",
                                  )}
                                >
                                  {formatCurrency(outstanding)}
                                </span>
                              </div>
                            </div>
                          </button>

                          {isExpanded && (
                            <div className="border-t border-border/60 bg-muted/15 px-4 pb-4 pt-3 sm:px-5">
                              <div className="mb-2.5 flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                  <Package className="h-3.5 w-3.5 text-muted-foreground" />
                                  <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                                    Line-item manifest
                                  </span>
                                </div>
                                {!itemLoadingMap[order.id] &&
                                  items.length > 0 && (
                                    <span className="text-[10px] tabular-nums text-muted-foreground">
                                      {items.length}{" "}
                                      {items.length === 1 ? "item" : "items"}
                                    </span>
                                  )}
                              </div>

                              {itemLoadingMap[order.id] ? (
                                <div className="space-y-2 rounded-lg border border-border/60 bg-background p-3">
                                  {[1, 2].map((line) => (
                                    <div
                                      key={line}
                                      className="flex items-center justify-between gap-4"
                                    >
                                      <Skeleton className="h-3.5 w-48" />
                                      <Skeleton className="h-3.5 w-20" />
                                    </div>
                                  ))}
                                </div>
                              ) : items.length === 0 ? (
                                <div className="rounded-lg border border-dashed border-border/70 bg-background/60 py-6 text-center text-xs text-muted-foreground">
                                  No itemized records are available for this
                                  invoice.
                                </div>
                              ) : (
                                <div className="overflow-hidden rounded-lg border border-border/70 bg-background">
                                  <div className="hidden grid-cols-[minmax(0,1fr)_70px_120px_120px] border-b border-border/60 bg-muted/30 px-3 py-2 text-[9px] font-semibold uppercase tracking-wider text-muted-foreground sm:grid">
                                    <span>Product</span>
                                    <span className="text-center">Qty</span>
                                    <span className="text-right">
                                      Unit price
                                    </span>
                                    <span className="text-right">
                                      Line total
                                    </span>
                                  </div>
                                  <div className="divide-y divide-border/50">
                                    {items.map((item, index) => {
                                      const quantity =
                                        Number(item.quantity) || 0;
                                      const unitPrice =
                                        Number(item.unit_price) || 0;
                                      const lineTotal =
                                        Number(
                                          item.total_price ?? item.total_amount,
                                        ) || unitPrice * quantity;
                                      const variantName = item.variant?.name;
                                      const hasVariant =
                                        variantName &&
                                        variantName.toLowerCase() !== "default";

                                      return (
                                        <div
                                          key={item.id || index}
                                          className="px-3 py-2.5 transition-colors hover:bg-muted/20 sm:grid sm:grid-cols-[minmax(0,1fr)_70px_120px_120px] sm:items-center"
                                        >
                                          <div className="min-w-0">
                                            <span className="block truncate text-[12px] font-medium text-foreground">
                                              {item.product?.name ||
                                                item.product_name ||
                                                "Unknown product"}
                                            </span>
                                            {hasVariant && (
                                              <span className="mt-0.5 block truncate text-[10px] text-muted-foreground">
                                                Variant: {variantName}
                                              </span>
                                            )}
                                          </div>
                                          <div className="mt-2 flex items-center justify-between sm:mt-0 sm:block sm:text-center">
                                            <span className="text-[9px] font-medium uppercase tracking-wide text-muted-foreground sm:hidden">
                                              Quantity
                                            </span>
                                            <span className="text-[11px] font-medium tabular-nums text-foreground">
                                              {quantity % 1 === 0
                                                ? quantity
                                                : quantity.toFixed(2)}
                                            </span>
                                          </div>
                                          <div className="mt-1 flex items-center justify-between sm:mt-0 sm:block sm:text-right">
                                            <span className="text-[9px] font-medium uppercase tracking-wide text-muted-foreground sm:hidden">
                                              Unit price
                                            </span>
                                            <span className="text-[11px] tabular-nums text-muted-foreground">
                                              {formatCurrency(unitPrice)}
                                            </span>
                                          </div>
                                          <div className="mt-1 flex items-center justify-between sm:mt-0 sm:block sm:text-right">
                                            <span className="text-[9px] font-medium uppercase tracking-wide text-muted-foreground sm:hidden">
                                              Line total
                                            </span>
                                            <span className="text-[12px] font-semibold tabular-nums text-foreground">
                                              {formatCurrency(lineTotal)}
                                            </span>
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                )}
              </TabsContent>

              {/* LEDGER TAB */}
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
                    fileName={`${customer?.name || "Customer"}_Ledger_Statement`}
                    onExportExcel={handleLedgerExcelExport}
                    isExporting={exportingLedger}
                  />
                </div>

                <div className="border border-border/60 rounded-lg shadow-none overflow-hidden bg-background">
                  <Table>
                    <TableHeader className="bg-muted/40">
                      <TableRow className="hover:bg-transparent border-b border-border/60">
                        <TableHead className="text-[11px] font-medium text-muted-foreground pl-4">
                          Date
                        </TableHead>
                        <TableHead className="text-[11px] font-medium text-muted-foreground">
                          Description
                        </TableHead>
                        <TableHead className="text-[11px] font-medium text-muted-foreground">
                          Reference
                        </TableHead>
                        <TableHead className="text-right text-[11px] font-medium text-muted-foreground">
                          Amount
                        </TableHead>
                        <TableHead className="text-right text-[11px] font-medium text-muted-foreground pr-4">
                          Balance
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {loading && ledgerData.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={5} className="h-24 text-center">
                            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground mx-auto" />
                          </TableCell>
                        </TableRow>
                      ) : displayedLedger.length === 0 ? (
                        <TableRow>
                          <TableCell
                            colSpan={5}
                            className="h-24 text-center text-[12px] text-muted-foreground"
                          >
                            No ledger entries found.
                          </TableCell>
                        </TableRow>
                      ) : (
                        displayedLedger.map((t) => (
                          <TableRow
                            key={t.id}
                            className="transition-colors hover:bg-muted/30 border-b border-border/50 text-[13px]"
                          >
                            <TableCell className="pl-4 py-2.5 text-[12px] text-muted-foreground whitespace-nowrap">
                              {formatDate(t.transaction_date)}
                            </TableCell>
                            <TableCell className="py-2.5 font-medium text-foreground">
                              {t.description}
                            </TableCell>
                            <TableCell className="py-2.5 text-[12px] text-muted-foreground capitalize">
                              {t.reference_type}
                            </TableCell>
                            <TableCell className="text-right py-2.5 font-medium tabular-nums">
                              <span
                                className={cn(
                                  t.type === "debit"
                                    ? "text-amber-600 dark:text-amber-400"
                                    : "text-emerald-600 dark:text-emerald-400",
                                )}
                              >
                                {t.type === "debit" ? "-" : "+"}
                                {formatCurrency(t.amount)}
                              </span>
                            </TableCell>
                            <TableCell className="pr-4 text-right py-2.5 font-medium tabular-nums text-foreground">
                              {formatCurrency(t.balance)}
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </TabsContent>

              {/* PURCHASED ITEMS TAB */}
              <TabsContent value="items" className="mt-0">
                {loading && itemsData.length === 0 ? (
                  <div className="space-y-2">
                    {[1, 2, 3].map((i) => (
                      <div
                        key={i}
                        className="flex items-center justify-between p-3.5 bg-background border border-border/60 rounded-lg"
                      >
                        <Skeleton className="h-4 w-48" />
                        <Skeleton className="h-4 w-20" />
                      </div>
                    ))}
                  </div>
                ) : !Array.isArray(itemsData) || itemsData.length === 0 ? (
                  <div className="py-12 text-center border border-dashed border-border/70 rounded-lg bg-muted/10">
                    <Package className="w-7 h-7 text-muted-foreground/40 mx-auto mb-2" />
                    <p className="text-[13px] font-medium text-foreground">
                      No items purchased
                    </p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      This customer has not purchased any products yet.
                    </p>
                  </div>
                ) : (
                  <div className="border border-border/60 rounded-lg shadow-none overflow-hidden bg-background">
                    <Table>
                      <TableHeader className="bg-muted/40">
                        <TableRow className="hover:bg-transparent border-b border-border/60">
                          <TableHead className="text-[11px] font-medium text-muted-foreground pl-4">
                            Product Name
                          </TableHead>
                          <TableHead className="text-center text-[11px] font-medium text-muted-foreground">
                            Qty Purchased
                          </TableHead>
                          <TableHead className="text-right text-[11px] font-medium text-muted-foreground pr-4">
                            Last Purchase Date
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {itemsData.map((item, idx) => (
                          <TableRow
                            key={item.product_name || idx}
                            className="transition-colors hover:bg-muted/30 border-b border-border/50 text-[13px]"
                          >
                            <TableCell className="pl-4 py-2.5">
                              <span className="font-medium text-foreground block">
                                {item.product_name}
                              </span>
                            </TableCell>
                            <TableCell className="text-center py-2.5">
                              <Badge
                                variant="slate"
                                className="h-5 px-2 py-0 text-[11px] font-medium shadow-none"
                              >
                                {item.purchase_count} units
                              </Badge>
                            </TableCell>
                            <TableCell className="pr-4 text-right py-2.5 text-[12px] text-muted-foreground tabular-nums">
                              {formatDate(item.last_purchase_date)}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </TabsContent>
            </div>
          </Tabs>

          {/* COMPACT FOOTER */}
          <SheetFooter className="px-5 py-2.5 border-t border-border/60 bg-card flex flex-col sm:flex-row items-center justify-between gap-2.5 shrink-0">
            <div className="hidden sm:flex items-center gap-3 text-xs text-muted-foreground tabular-nums">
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
              <span className="text-border">•</span>
              <span>
                Credit Limit:{" "}
                <strong className="text-foreground">
                  {customer?.credit_limit
                    ? formatCurrency(customer.credit_limit)
                    : "No limit"}
                </strong>
              </span>
            </div>
            <div className="flex flex-col sm:flex-row items-center gap-2 w-full sm:w-auto">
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
                onClick={() => setSettleOpen(true)}
                disabled={!isReceivable}
                className="w-full sm:w-auto h-8 text-xs flex items-center justify-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                <Wallet className="h-3.5 w-3.5" />
                Record Settlement
              </Button>
            </div>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      <RecordSettlementDialog
        open={settleOpen}
        onOpenChange={setSettleOpen}
        customer={customer}
        accessToken={accessToken}
        onSuccess={fetchCustomerProfileData}
      />
    </>
  );
}
