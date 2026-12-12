"use client";

import {
  Building2,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  CreditCard,
  Loader2,
  Mail,
  MapPin,
  Network,
  Package,
  Phone,
  ReceiptText,
  Wallet,
  X,
} from "lucide-react";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { DataActions } from "@/components/general/DataActions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { format } from "@/lib/date-utils";
import { cn } from "@/lib/utils";

export function DistributorLedgerSheet({
  distributor,
  open,
  onOpenChange,
  accessToken,
}) {
  const [ledgerData, setLedgerData] = useState([]);
  const [ordersData, setOrdersData] = useState([]);
  const [itemsData, setItemsData] = useState([]);
  const [expandedOrders, setExpandedOrders] = useState(new Set());
  const [orderItemsMap, setOrderItemsMap] = useState({});
  const [loading, setLoading] = useState(false);
  const [_itemLoadingMap, setItemLoadingMap] = useState({});
  const [currentBalance, setCurrentBalance] = useState(0);
  const [activeTab, setActiveTab] = useState("overview");
  const [settleOpen, setSettleOpen] = useState(false);
  const [settleLoading, setSettleLoading] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [chequeDetails, setChequeDetails] = useState({
    bank_name: "",
    cheque_number: "",
    cheque_date: format(new Date(), "yyyy-MM-dd"),
    payee_payor_name: "",
  });

  const { formatCurrency, formatDate } = useAppSettings();

  const fetchLedger = useCallback(async () => {
    if (!distributor?.id || !accessToken) return;
    try {
      setLoading(true);
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/distributors/${distributor.id}/ledger`,
        { headers: { Authorization: `Bearer ${accessToken}` } },
      );
      const result = await response.json();
      if (result.status === "success") {
        setLedgerData(result.data.ledger || []);
        setCurrentBalance(result.data.current_balance || 0);
      }
    } catch (error) {
      console.error(error);
      toast.error("Failed to fetch wholesale ledger archive");
    } finally {
      setLoading(false);
    }
  }, [distributor?.id, accessToken]);

  const fetchOrders = useCallback(async () => {
    if (!distributor?.id || !accessToken) return;
    try {
      setLoading(true);
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/sales?distributor_id=${distributor.id}`,
        { headers: { Authorization: `Bearer ${accessToken}` } },
      );
      const result = await response.json();
      if (result.status === "success") {
        setOrdersData(
          Array.isArray(result.data?.data)
            ? result.data.data
            : Array.isArray(result.data)
              ? result.data
              : [],
        );
      }
    } catch (error) {
      console.error(error);
      toast.error("Failed to fetch distribution logs");
    } finally {
      setLoading(false);
    }
  }, [distributor?.id, accessToken]);

  const fetchPurchasedItems = useCallback(async () => {
    if (!distributor?.id || !accessToken) return;
    try {
      setLoading(true);
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/distributors/${distributor.id}/purchased-items`,
        { headers: { Authorization: `Bearer ${accessToken}` } },
      );
      const result = await response.json();
      if (result.status === "success") {
        setItemsData(
          Array.isArray(result.data)
            ? result.data
            : Array.isArray(result.data?.data)
              ? result.data.data
              : [],
        );
      }
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  }, [distributor?.id, accessToken]);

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
    if (open && distributor?.id) {
      if (activeTab === "ledger") fetchLedger();
      if (activeTab === "orders") fetchOrders();
      if (activeTab === "items") fetchPurchasedItems();
      if (activeTab === "overview") fetchLedger();
    }
  }, [
    open,
    distributor?.id,
    activeTab,
    fetchLedger,
    fetchOrders,
    fetchPurchasedItems,
  ]);

  const handleSettleSubmit = async (e) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const amount = parseFloat(formData.get("amount"));
    if (Number.isNaN(amount) || amount <= 0) {
      toast.error("Enter a valid payment amount");
      return;
    }
    const payload = {
      amount,
      payment_method: paymentMethod,
      description: formData.get("description"),
      transaction_date: new Date().toISOString(),
      cheque_details: paymentMethod === "cheque" ? chequeDetails : null,
    };
    try {
      setSettleLoading(true);
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/distributors/${distributor.id}/payments`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        },
      );
      const result = await response.json();
      if (result.status === "success") {
        toast.success("Payment recorded successfully");
        setSettleOpen(false);
        fetchLedger();
      } else {
        throw new Error(result.message);
      }
    } catch (error) {
      toast.error(error.message || "Could not record the payment");
    } finally {
      setSettleLoading(false);
    }
  };

  const isReceivable = currentBalance > 0;

  const [copiedField, setCopiedField] = useState(null);
  const copyToClipboard = (text, label) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedField(label);
    toast.success(`${label} copied to clipboard`);
    setTimeout(() => setCopiedField(null), 1500);
  };

  const initials = (distributor?.name || "D")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

  const tabs = [
    { id: "overview", label: "Overview" },
    { id: "orders", label: "Shipments", count: ordersData.length || null },
    { id: "ledger", label: "Ledger", count: ledgerData.length || null },
    { id: "items", label: "Inventory", count: itemsData.length || null },
  ];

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

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent className="w-full sm:max-w-2xl md:max-w-3xl lg:max-w-4xl flex flex-col h-full p-0 overflow-hidden bg-[#fafafa] dark:bg-[#111214] border-l border-[#e1e3e5] dark:border-[#2e3035] shadow-2xl [&>button]:hidden">
          {/* ── COMPACT HERO HEADER ─────────────────────────────────── */}
          <SheetHeader className="px-4 py-3 border-b border-[#e1e3e5] dark:border-[#2e3035] bg-white dark:bg-[#1a1b1e] shrink-0">
            <div className="flex items-center justify-between gap-3">
              {/* Left: Avatar & identifiers */}
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div className="size-11 rounded-lg bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-950/40 dark:to-indigo-950/30 border border-[#dcdfe3] dark:border-[#2e3035] shrink-0 flex items-center justify-center">
                  <span className="text-[13px] font-semibold text-blue-700 dark:text-blue-300">
                    {initials}
                  </span>
                </div>

                <div className="flex flex-col min-w-0 flex-1">
                  <div className="flex items-center gap-2 min-w-0">
                    <SheetTitle className="text-sm font-medium text-[#1a1a1a] dark:text-[#f3f4f6] truncate leading-tight">
                      {distributor?.name || "Distributor"}
                    </SheetTitle>
                    <span
                      className={cn(
                        "px-1.5 py-0.5 rounded text-[10px] font-normal uppercase tracking-wider shrink-0 border",
                        distributor?.is_active
                          ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/40"
                          : "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800/40",
                      )}
                    >
                      {distributor?.is_active ? "Authorized" : "Suspended"}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#616161] dark:text-[#9ca3af] mt-0.5">
                    <span className="flex items-center gap-1 font-mono">
                      <Network className="size-2.5" />
                      <span className="text-[#1a1a1a] dark:text-[#f3f4f6]">
                        #{String(distributor?.id || "").slice(0, 8)}
                      </span>
                      {distributor?.id ? (
                        <button
                          type="button"
                          onClick={() =>
                            copyToClipboard(
                              String(distributor.id),
                              "Partner ID",
                            )
                          }
                          className="hover:text-[#005bd3] dark:hover:text-[#4790fd] transition-colors"
                          title="Copy partner ID"
                        >
                          {copiedField === "Partner ID" ? (
                            <Check className="size-2.5" />
                          ) : (
                            <Copy className="size-2.5" />
                          )}
                        </button>
                      ) : null}
                    </span>
                    {distributor?.email ? (
                      <>
                        <span>•</span>
                        <span className="truncate max-w-[180px]">
                          {distributor.email}
                        </span>
                      </>
                    ) : null}
                  </div>
                </div>
              </div>

              {/* Right: Outstanding balance + actions + close */}
              <div className="flex items-center gap-2 shrink-0">
                <div className="text-right hidden sm:block">
                  <p className="text-[10px] uppercase tracking-wider font-semibold text-[#8c9196] dark:text-[#9ca3af]">
                    Outstanding
                  </p>
                  <div className="flex items-center justify-end gap-1.5">
                    <span className="text-base font-semibold tabular-nums text-[#1a1a1a] dark:text-[#f3f4f6]">
                      {formatCurrency(Math.abs(currentBalance || 0))}
                    </span>
                    <span
                      className={cn(
                        "px-1.5 py-0.5 rounded text-[10px] font-semibold border",
                        isReceivable
                          ? "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800/40"
                          : "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/40",
                      )}
                    >
                      {isReceivable ? "DR" : "CR"}
                    </span>
                  </div>
                </div>

                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 rounded-md hover:bg-[#f1f2f4] dark:hover:bg-[#25272c] text-[#616161] dark:text-[#9ca3af] hover:text-[#1a1a1a] dark:hover:text-[#f3f4f6]"
                  onClick={() => onOpenChange(false)}
                  title="Close"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>

            {/* Underline sub-tabs */}
            <div className="flex items-center gap-4 mt-2.5 border-t border-[#f1f2f4] dark:border-[#26282d] pt-2">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    "text-xs font-normal pb-1 border-b-2 transition-all cursor-pointer flex items-center gap-1.5",
                    activeTab === tab.id
                      ? "border-[#005bd3] dark:border-[#4790fd] text-[#005bd3] dark:text-[#4790fd]"
                      : "border-transparent text-[#616161] dark:text-[#9ca3af] hover:text-[#1a1a1a] dark:hover:text-[#f3f4f6]",
                  )}
                >
                  <span>{tab.label}</span>
                  {tab.count ? (
                    <span className="bg-[#f1f2f4] dark:bg-[#25272c] text-[#616161] dark:text-[#9ca3af] px-1.5 rounded-full text-[10px]">
                      {tab.count}
                    </span>
                  ) : null}
                </button>
              ))}
            </div>
          </SheetHeader>

          {/* ── CONTENT ─────────────────────────────────────────────── */}
          <Tabs
            value={activeTab}
            onValueChange={setActiveTab}
            className="flex-1 flex flex-col min-h-0"
          >
            <ScrollArea className="flex-1 bg-[#f7f7f8] dark:bg-[#0f0f11] min-h-0">
              <div className="p-3.5 sm:p-4 space-y-3 min-w-0 max-w-full">
                {/* OVERVIEW TAB */}
                <TabsContent value="overview" className="mt-0 space-y-3">
                  {/* 1. Colorful KPI Strip */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {/* Outstanding */}
                    <div className="bg-gradient-to-br from-amber-50/80 to-white dark:from-amber-950/20 dark:to-[#1a1b1e] p-2.5 rounded-lg border border-amber-200/70 dark:border-amber-800/40 flex flex-col justify-between shadow-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] uppercase tracking-wider font-semibold text-amber-700 dark:text-amber-400">
                          Outstanding
                        </span>
                        <div className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                      </div>
                      <div className="flex items-baseline gap-1 mt-1">
                        <span className="text-sm font-medium text-amber-950 dark:text-amber-200 truncate">
                          {formatCurrency(Math.abs(currentBalance || 0))}
                        </span>
                        <span className="text-[10px] text-amber-800/70 dark:text-amber-400/70">
                          {isReceivable ? "DR" : "CR"}
                        </span>
                      </div>
                    </div>

                    {/* Total Volume */}
                    <div className="bg-gradient-to-br from-indigo-50/80 to-white dark:from-indigo-950/20 dark:to-[#1a1b1e] p-2.5 rounded-lg border border-indigo-200/70 dark:border-indigo-800/40 flex flex-col justify-between shadow-xs">
                      <span className="text-[10px] uppercase tracking-wider font-semibold text-indigo-700 dark:text-indigo-400">
                        Total Volume
                      </span>
                      <span className="text-sm font-medium text-indigo-950 dark:text-indigo-200 mt-1 truncate">
                        {formatCurrency(
                          parseFloat(distributor?.totalSpent || 0),
                        )}
                      </span>
                    </div>

                    {/* Credit Limit */}
                    <div className="bg-gradient-to-br from-sky-50/80 to-white dark:from-sky-950/20 dark:to-[#1a1b1e] p-2.5 rounded-lg border border-sky-200/70 dark:border-sky-800/40 flex flex-col justify-between shadow-xs">
                      <span className="text-[10px] uppercase tracking-wider font-semibold text-sky-700 dark:text-sky-400">
                        Credit Limit
                      </span>
                      <span className="text-sm font-medium text-sky-950 dark:text-sky-200 mt-1 truncate">
                        {formatCurrency(distributor?.credit_limit || 0)}
                      </span>
                    </div>

                    {/* Shipments */}
                    <div className="bg-gradient-to-br from-violet-50/80 to-white dark:from-violet-950/20 dark:to-[#1a1b1e] p-2.5 rounded-lg border border-violet-200/70 dark:border-violet-800/40 flex flex-col justify-between shadow-xs">
                      <span className="text-[10px] uppercase tracking-wider font-semibold text-violet-700 dark:text-violet-400">
                        Shipments
                      </span>
                      <span className="text-sm font-medium text-violet-950 dark:text-violet-200 mt-1">
                        {distributor?.visits || 0}
                      </span>
                    </div>
                  </div>

                  {/* 2. Contact Info Matrix */}
                  <div className="bg-white dark:bg-[#1a1b1e] rounded-lg border border-[#e1e3e5] dark:border-[#2e3035] overflow-hidden shadow-xs">
                    <div className="px-3 py-2 border-b border-[#e1e3e5] dark:border-[#2e3035] flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-blue-500" />
                      <span className="text-xs font-medium text-[#1a1a1a] dark:text-[#f3f4f6]">
                        Contact &amp; Logistics
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 p-3 text-xs">
                      <div className="flex items-center justify-between py-1.5 border-b border-[#f1f2f4] dark:border-[#26282d]">
                        <span className="flex items-center gap-1.5 text-[#616161] dark:text-[#9ca3af]">
                          <Mail className="size-3.5" /> Email
                        </span>
                        <span className="flex items-center gap-1.5 text-[#1a1a1a] dark:text-[#f3f4f6] truncate max-w-[180px]">
                          {distributor?.email || "—"}
                          {distributor?.email ? (
                            <button
                              type="button"
                              onClick={() =>
                                copyToClipboard(distributor.email, "Email")
                              }
                              className="text-[#8c9196] hover:text-[#005bd3] dark:hover:text-[#4790fd] transition-colors"
                            >
                              {copiedField === "Email" ? (
                                <Check className="size-2.5" />
                              ) : (
                                <Copy className="size-2.5" />
                              )}
                            </button>
                          ) : null}
                        </span>
                      </div>

                      <div className="flex items-center justify-between py-1.5 border-b border-[#f1f2f4] dark:border-[#26282d]">
                        <span className="flex items-center gap-1.5 text-[#616161] dark:text-[#9ca3af]">
                          <Phone className="size-3.5" /> Phone
                        </span>
                        <span className="text-[#1a1a1a] dark:text-[#f3f4f6] font-mono">
                          {distributor?.phone || "—"}
                        </span>
                      </div>

                      <div className="flex items-center justify-between py-1.5 border-b border-[#f1f2f4] dark:border-[#26282d]">
                        <span className="flex items-center gap-1.5 text-[#616161] dark:text-[#9ca3af]">
                          <MapPin className="size-3.5" /> Warehouse
                        </span>
                        <span
                          className="text-[#1a1a1a] dark:text-[#f3f4f6] truncate max-w-[180px]"
                          title={distributor?.address}
                        >
                          {distributor?.address || "—"}
                        </span>
                      </div>

                      <div className="flex items-center justify-between py-1.5 border-b border-[#f1f2f4] dark:border-[#26282d]">
                        <span className="flex items-center gap-1.5 text-[#616161] dark:text-[#9ca3af]">
                          <Network className="size-3.5" /> Partner ID
                        </span>
                        <span className="text-[#1a1a1a] dark:text-[#f3f4f6] font-mono text-[11px] truncate max-w-[180px]">
                          {distributor?.id || "—"}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* 3. Settlement Action Card */}
                  <div className="bg-white dark:bg-[#1a1b1e] rounded-lg border border-[#e1e3e5] dark:border-[#2e3035] p-3 flex items-center justify-between gap-3 shadow-xs">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="p-2 rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/40 shrink-0">
                        <Wallet className="size-4 text-blue-600 dark:text-blue-400" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[13px] font-medium text-[#1a1a1a] dark:text-[#f3f4f6]">
                          Record Payment
                        </p>
                        <p className="text-[11px] text-[#616161] dark:text-[#9ca3af] truncate">
                          Log a payment and clear this distributor's dues.
                        </p>
                      </div>
                    </div>
                    <Button
                      onClick={() => setSettleOpen(true)}
                      size="sm"
                      className="h-8 text-xs font-medium gap-1.5 bg-[#1a1a1a] dark:bg-white hover:bg-[#303030] dark:hover:bg-[#e1e3e5] text-white dark:text-[#1a1a1a] rounded-md shrink-0"
                    >
                      <Wallet className="h-3.5 w-3.5" />
                      Record Payment
                    </Button>
                  </div>
                </TabsContent>

                {/* SHIPMENTS TAB */}
                <TabsContent value="orders" className="mt-0">
                  <div className="bg-white dark:bg-[#1a1b1e] rounded-lg border border-[#e1e3e5] dark:border-[#2e3035] overflow-hidden shadow-xs">
                    <div className="px-3 py-2 border-b border-[#e1e3e5] dark:border-[#2e3035] bg-gradient-to-r from-slate-50 via-indigo-50/30 to-slate-50 dark:from-[#1a1b1e] dark:via-[#1e1c29] dark:to-[#1a1b1e] flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-indigo-500" />
                        <span className="text-xs font-medium text-[#1a1a1a] dark:text-[#f3f4f6]">
                          Distribution Shipments
                        </span>
                      </div>
                      <span className="text-[11px] text-indigo-700 dark:text-indigo-400 font-normal bg-indigo-50 dark:bg-indigo-950/40 px-2 py-0.5 rounded-full border border-indigo-200 dark:border-indigo-800/40">
                        {ordersData.length} record
                        {ordersData.length === 1 ? "" : "s"}
                      </span>
                    </div>
                    <div className="w-full overflow-x-auto">
                      <Table className="min-w-[620px]">
                        <TableHeader className="bg-[#f7f7f8] dark:bg-[#1a1b1e] border-b border-[#e1e3e5] dark:border-[#2e3035]">
                          <TableRow className="hover:bg-transparent border-b border-[#e1e3e5] dark:border-[#2e3035]">
                            <TableHead className="w-8 h-7"></TableHead>
                            <TableHead className="h-7 py-1 px-3 text-xs font-normal text-[#616161] dark:text-[#9ca3af]">
                              Manifest
                            </TableHead>
                            <TableHead className="h-7 py-1 px-3 text-xs font-normal text-[#616161] dark:text-[#9ca3af]">
                              Date
                            </TableHead>
                            <TableHead className="h-7 py-1 px-3 text-xs font-normal text-[#616161] dark:text-[#9ca3af] text-center">
                              Status
                            </TableHead>
                            <TableHead className="h-7 py-1 px-3 text-xs font-normal text-[#616161] dark:text-[#9ca3af] text-right">
                              Volume
                            </TableHead>
                            <TableHead className="h-7 py-1 px-3 text-xs font-normal text-[#616161] dark:text-[#9ca3af] text-right">
                              Paid
                            </TableHead>
                            <TableHead className="h-7 py-1 px-3 text-xs font-normal text-[#616161] dark:text-[#9ca3af] text-right">
                              Owed
                            </TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {loading && ordersData.length === 0 ? (
                            <TableRow>
                              <TableCell
                                colSpan={7}
                                className="h-24 text-center"
                              >
                                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground mx-auto" />
                              </TableCell>
                            </TableRow>
                          ) : ordersData.length === 0 ? (
                            <TableRow>
                              <TableCell
                                colSpan={7}
                                className="h-24 text-center text-sm text-muted-foreground"
                              >
                                No distribution records found.
                              </TableCell>
                            </TableRow>
                          ) : (
                            ordersData.map((order) => (
                              <React.Fragment key={order.id}>
                                <TableRow
                                  className="cursor-pointer border-b border-[#f1f2f4] dark:border-[#26282d] transition-colors hover:bg-indigo-50/30 dark:hover:bg-indigo-950/20"
                                  onClick={() => toggleOrderItems(order.id)}
                                >
                                  <TableCell className="pl-3">
                                    {expandedOrders.has(order.id) ? (
                                      <ChevronUp className="h-4 w-4 text-[#8c9196]" />
                                    ) : (
                                      <ChevronDown className="h-4 w-4 text-[#8c9196]" />
                                    )}
                                  </TableCell>
                                  <TableCell className="text-[12px] font-medium text-[#1a1a1a] dark:text-[#f3f4f6]">
                                    <span className="flex items-center gap-1.5 font-mono">
                                      <ReceiptText className="h-3 w-3 text-[#8c9196]" />
                                      #{order.invoice_number}
                                    </span>
                                  </TableCell>
                                  <TableCell className="text-[11px] text-[#616161] dark:text-[#9ca3af] whitespace-nowrap">
                                    {formatDate(order.sale_date)}
                                  </TableCell>
                                  <TableCell className="text-center">
                                    <Badge
                                      variant="outline"
                                      className={cn(
                                        "text-[10px] font-normal px-2 py-0 h-5",
                                        order.payment_status === "paid"
                                          ? "text-emerald-700 border-emerald-200 bg-emerald-50 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800/40"
                                          : "text-amber-700 border-amber-200 bg-amber-50 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-800/40",
                                      )}
                                    >
                                      {order.payment_status?.replace("_", " ")}
                                    </Badge>
                                  </TableCell>
                                  <TableCell className="text-right text-[12px] font-mono text-[#1a1a1a] dark:text-[#f3f4f6]">
                                    {formatCurrency(order.payable_amount)}
                                  </TableCell>
                                  <TableCell className="text-right text-[12px] font-mono text-emerald-600 dark:text-emerald-400">
                                    {formatCurrency(order.paid_amount)}
                                  </TableCell>
                                  <TableCell className="text-right text-[12px] font-mono text-rose-600 dark:text-rose-400">
                                    {formatCurrency(
                                      Math.max(
                                        0,
                                        order.payable_amount -
                                          order.paid_amount,
                                      ),
                                    )}
                                  </TableCell>
                                </TableRow>
                                {expandedOrders.has(order.id) && (
                                  <TableRow className="bg-[#fafafa] dark:bg-[#16171a]">
                                    <TableCell colSpan={7} className="p-0">
                                      <div className="px-8 py-3">
                                        <div className="bg-white dark:bg-[#1a1b1e] border border-[#e1e3e5] dark:border-[#2e3035] p-3 rounded-lg shadow-xs">
                                          {!order.items ||
                                          order.items.length === 0 ? (
                                            <div className="py-4 text-center text-xs text-muted-foreground flex flex-col items-center gap-2">
                                              <Package className="h-4 w-4 opacity-20" />
                                              No itemized records available for
                                              this manifest.
                                            </div>
                                          ) : (
                                            <div className="space-y-1">
                                              {order.items.map((item, i) => (
                                                <div
                                                  key={
                                                    item.id ||
                                                    item.product_id ||
                                                    i
                                                  }
                                                  className="flex items-center justify-between text-xs py-1.5 border-b border-[#f1f2f4] dark:border-[#26282d] last:border-0 last:pb-0"
                                                >
                                                  <div className="flex items-center gap-3">
                                                    <div className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
                                                    <div className="flex flex-col">
                                                      <span className="font-medium text-[#1a1a1a] dark:text-[#f3f4f6] leading-none">
                                                        {item.product?.name ||
                                                          item.product_name ||
                                                          "Unknown Product"}
                                                      </span>
                                                      {item.variant?.name && (
                                                        <span className="text-[10px] text-[#8c9196] mt-1 uppercase tracking-wider">
                                                          {item.variant.name}
                                                        </span>
                                                      )}
                                                    </div>
                                                    <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#25272c] text-[#616161] dark:text-[#9ca3af] text-[10px] font-mono">
                                                      x{item.quantity}
                                                    </span>
                                                  </div>
                                                  <span className="font-mono text-[#1a1a1a] dark:text-[#f3f4f6]">
                                                    {formatCurrency(
                                                      item.total_price ||
                                                        item.unit_price *
                                                          item.quantity,
                                                    )}
                                                  </span>
                                                </div>
                                              ))}
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    </TableCell>
                                  </TableRow>
                                )}
                              </React.Fragment>
                            ))
                          )}
                        </TableBody>
                      </Table>
                    </div>
                  </div>
                </TabsContent>

                {/* LEDGER TAB */}
                <TabsContent value="ledger" className="mt-0 space-y-3">
                  <div className="bg-white dark:bg-[#1a1b1e] rounded-lg border border-[#e1e3e5] dark:border-[#2e3035] overflow-hidden shadow-xs">
                    <div className="px-3 py-2 border-b border-[#e1e3e5] dark:border-[#2e3035] bg-gradient-to-r from-slate-50 via-emerald-50/30 to-slate-50 dark:from-[#1a1b1e] dark:via-[#162722] dark:to-[#1a1b1e] flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-emerald-500" />
                        <span className="text-xs font-medium text-[#1a1a1a] dark:text-[#f3f4f6]">
                          Wholesale Ledger Statement
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] text-emerald-700 dark:text-emerald-400 font-normal bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800/40">
                          {ledgerData.length} entr
                          {ledgerData.length === 1 ? "y" : "ies"}
                        </span>
                        <DataActions
                          data={exportData}
                          fileName={`${distributor?.name || "Distributor"}_Wholesale_Statement`}
                          showPrint
                        />
                      </div>
                    </div>

                    <div className="w-full overflow-x-auto">
                      <Table className="min-w-[520px]">
                        <TableHeader className="bg-[#f7f7f8] dark:bg-[#1a1b1e] border-b border-[#e1e3e5] dark:border-[#2e3035]">
                          <TableRow className="hover:bg-transparent border-b border-[#e1e3e5] dark:border-[#2e3035]">
                            <TableHead className="h-7 py-1 px-3 text-xs font-normal text-[#616161] dark:text-[#9ca3af]">
                              Date
                            </TableHead>
                            <TableHead className="h-7 py-1 px-3 text-xs font-normal text-[#616161] dark:text-[#9ca3af]">
                              Description
                            </TableHead>
                            <TableHead className="h-7 py-1 px-3 text-xs font-normal text-[#616161] dark:text-[#9ca3af] text-right">
                              Amount
                            </TableHead>
                            <TableHead className="h-7 py-1 px-3 text-xs font-normal text-[#616161] dark:text-[#9ca3af] text-right">
                              Balance
                            </TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {loading && ledgerData.length === 0 ? (
                            <TableRow>
                              <TableCell
                                colSpan={4}
                                className="h-24 text-center"
                              >
                                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground mx-auto" />
                              </TableCell>
                            </TableRow>
                          ) : ledgerData.length === 0 ? (
                            <TableRow>
                              <TableCell
                                colSpan={4}
                                className="h-24 text-center text-sm text-muted-foreground"
                              >
                                No ledger entries found.
                              </TableCell>
                            </TableRow>
                          ) : (
                            ledgerData.map((t) => (
                              <TableRow
                                key={t.id}
                                className="border-b border-[#f1f2f4] dark:border-[#26282d] transition-colors hover:bg-emerald-50/30 dark:hover:bg-emerald-950/10"
                              >
                                <TableCell className="px-3 text-[11px] text-[#616161] dark:text-[#9ca3af] whitespace-nowrap">
                                  {formatDate(t.transaction_date)}
                                </TableCell>
                                <TableCell className="px-3">
                                  <p className="text-xs font-medium text-[#1a1a1a] dark:text-[#f3f4f6]">
                                    {t.description}
                                  </p>
                                  <p className="text-[10px] text-[#8c9196] mt-0.5 capitalize">
                                    {t.reference_type}
                                  </p>
                                </TableCell>
                                <TableCell className="px-3 text-right">
                                  <span
                                    className={cn(
                                      "text-xs font-mono",
                                      t.type === "debit"
                                        ? "text-amber-600 dark:text-amber-400"
                                        : "text-blue-600 dark:text-blue-400",
                                    )}
                                  >
                                    {t.type === "debit" ? "-" : "+"}
                                    {formatCurrency(t.amount)}
                                  </span>
                                </TableCell>
                                <TableCell className="px-3 text-right">
                                  <span className="text-xs font-mono text-[#1a1a1a] dark:text-[#f3f4f6]">
                                    {formatCurrency(t.balance)}
                                  </span>
                                </TableCell>
                              </TableRow>
                            ))
                          )}
                        </TableBody>
                      </Table>
                    </div>
                  </div>
                </TabsContent>

                {/* INVENTORY TAB */}
                <TabsContent value="items" className="mt-0">
                  {loading && itemsData.length === 0 ? (
                    <div className="py-12 text-center">
                      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground mx-auto" />
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {!Array.isArray(itemsData) || itemsData.length === 0 ? (
                        <div className="col-span-2 py-12 text-center border border-dashed border-[#dcdfe3] dark:border-[#2e3035] rounded-lg">
                          <Package className="w-8 h-8 text-[#8c9196] mx-auto mb-2" />
                          <h4 className="font-medium text-sm text-[#616161] dark:text-[#9ca3af]">
                            No distributed assets found
                          </h4>
                        </div>
                      ) : (
                        itemsData.map((item, idx) => (
                          <div
                            key={item.product_id || item.product_name || idx}
                            className="bg-white dark:bg-[#1a1b1e] rounded-lg border border-[#e1e3e5] dark:border-[#2e3035] p-3 flex items-center justify-between shadow-xs hover:border-indigo-300 dark:hover:border-indigo-800/60 transition-colors"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="p-2 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/40 shrink-0">
                                <Package className="size-4 text-indigo-600 dark:text-indigo-400" />
                              </div>
                              <div className="min-w-0">
                                <p className="text-xs font-medium text-[#1a1a1a] dark:text-[#f3f4f6] truncate max-w-[150px]">
                                  {item.product_name}
                                </p>
                                <span className="text-[11px] text-[#616161] dark:text-[#9ca3af]">
                                  Bulk x{item.purchase_count} units
                                </span>
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <p className="text-[10px] uppercase tracking-wider font-semibold text-[#8c9196] dark:text-[#9ca3af] mb-0.5">
                                Last Shipment
                              </p>
                              <p className="text-[11px] text-[#1a1a1a] dark:text-[#f3f4f6]">
                                {formatDate(item.last_purchase_date)}
                              </p>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </TabsContent>
              </div>
            </ScrollArea>
          </Tabs>
        </SheetContent>
      </Sheet>

      {/* RECORD PAYMENT DIALOG */}
      <Dialog open={settleOpen} onOpenChange={setSettleOpen}>
        <DialogContent
          showCloseButton={false}
          className="sm:max-w-[460px] p-5 gap-0 rounded-xl bg-[#f1f2f4] dark:bg-[#0f0f11] border border-[#dcdfe3] dark:border-[#2e3035] flex flex-col max-h-[90vh] overflow-hidden data-[state=open]:duration-500 data-[state=closed]:duration-300 data-[state=open]:slide-in-from-top-[8%] data-[state=closed]:slide-out-to-top-[4%]"
          style={{ animationTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)" }}
        >
          <DialogHeader className="space-y-0 shrink-0">
            <div className="flex items-start gap-2.5 pr-6">
              <div className="mt-0.5 p-1.5 rounded-md bg-blue-50 dark:bg-blue-500/10 border border-blue-100 dark:border-blue-500/20 shrink-0">
                <Wallet className="size-3.5 text-blue-600 dark:text-blue-400" />
              </div>
              <div className="min-w-0">
                <DialogTitle className="text-[14px] font-semibold leading-tight text-[#1a1a1a] dark:text-[#f3f4f6]">
                  Record payment
                </DialogTitle>
                <p className="text-[12px] text-[#616161] dark:text-[#9ca3af] mt-1">
                  Log a payment from{" "}
                  <span className="font-medium text-[#303030] dark:text-[#d1d5db]">
                    {distributor?.name}
                  </span>{" "}
                  to clear their outstanding balance.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSettleOpen(false)}
              className="absolute top-3 right-3 p-1.5 rounded-md text-[#616161] dark:text-[#9ca3af] hover:bg-[#e1e3e5] dark:hover:bg-[#25272c] hover:text-[#1a1a1a] dark:hover:text-[#f3f4f6] transition-colors"
            >
              <X className="size-4" />
              <span className="sr-only">Close</span>
            </button>
          </DialogHeader>

          <form
            id="settlement-form"
            onSubmit={handleSettleSubmit}
            className="flex-1 flex flex-col min-h-0"
          >
            <div className="py-4 space-y-4 overflow-y-auto min-h-0">
              <div className="space-y-1.5">
                <Label
                  htmlFor="amount"
                  className="text-[13px] font-medium text-[#303030] dark:text-[#d1d5db]"
                >
                  Amount
                </Label>
                <Input
                  id="amount"
                  name="amount"
                  type="number"
                  step="0.01"
                  defaultValue={Math.abs(currentBalance || 0)}
                  className="h-9 px-3 text-[13px] font-mono rounded-lg border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#222428] text-[#1a1a1a] dark:text-[#f3f4f6] focus-visible:border-[#005bd3] dark:focus-visible:border-[#4790fd]"
                  required
                />
                {currentBalance ? (
                  <p className="text-[11px] text-[#616161] dark:text-[#9ca3af]">
                    Outstanding balance:{" "}
                    <span className="font-medium text-[#303030] dark:text-[#d1d5db]">
                      {formatCurrency(Math.abs(currentBalance || 0))}
                    </span>{" "}
                    {isReceivable ? "DR" : "CR"}
                  </p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label className="text-[13px] font-medium text-[#303030] dark:text-[#d1d5db]">
                  Payment Method
                </Label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: "cash", label: "Cash", icon: Wallet },
                    { id: "bank", label: "Bank", icon: Building2 },
                    { id: "cheque", label: "Cheque", icon: CreditCard },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setPaymentMethod(m.id)}
                      className={cn(
                        "flex items-center justify-center h-9 rounded-lg border text-[13px] font-medium transition-colors gap-1.5",
                        paymentMethod === m.id
                          ? "bg-[#1a1a1a] dark:bg-white border-[#1a1a1a] dark:border-white text-white dark:text-[#1a1a1a]"
                          : "bg-white dark:bg-[#1a1b1e] border-[#c9cccf] dark:border-[#383a40] text-[#616161] dark:text-[#9ca3af] hover:bg-[#f7f7f7] dark:hover:bg-[#25272c]",
                      )}
                    >
                      <m.icon className="h-3.5 w-3.5" />
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              <div
                className={cn(
                  "grid transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]",
                  paymentMethod === "cheque"
                    ? "grid-rows-[1fr] opacity-100"
                    : "grid-rows-[0fr] opacity-0",
                )}
              >
                <div className="overflow-hidden">
                  <div className="p-3 bg-white dark:bg-[#1a1b1e] rounded-lg border border-[#dcdfe3] dark:border-[#2e3035] space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label className="text-[12px] font-medium text-[#616161] dark:text-[#9ca3af]">
                          Bank Name
                        </Label>
                        <Input
                          value={chequeDetails.bank_name}
                          onChange={(e) =>
                            setChequeDetails({
                              ...chequeDetails,
                              bank_name: e.target.value,
                            })
                          }
                          placeholder="e.g. Commercial Bank"
                          className="h-9 px-3 text-[13px] rounded-lg border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#222428] text-[#1a1a1a] dark:text-[#f3f4f6] focus-visible:border-[#005bd3] dark:focus-visible:border-[#4790fd]"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-[12px] font-medium text-[#616161] dark:text-[#9ca3af]">
                          Cheque Number
                        </Label>
                        <Input
                          value={chequeDetails.cheque_number}
                          onChange={(e) =>
                            setChequeDetails({
                              ...chequeDetails,
                              cheque_number: e.target.value,
                            })
                          }
                          placeholder="Serial code"
                          className="h-9 px-3 text-[13px] rounded-lg border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#222428] text-[#1a1a1a] dark:text-[#f3f4f6] focus-visible:border-[#005bd3] dark:focus-visible:border-[#4790fd]"
                        />
                      </div>
                      <div className="col-span-2 space-y-1.5">
                        <Label className="text-[12px] font-medium text-[#616161] dark:text-[#9ca3af]">
                          Cheque Date
                        </Label>
                        <Input
                          type="date"
                          value={chequeDetails.cheque_date}
                          onChange={(e) =>
                            setChequeDetails({
                              ...chequeDetails,
                              cheque_date: e.target.value,
                            })
                          }
                          className="h-9 px-3 text-[13px] rounded-lg border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#222428] text-[#1a1a1a] dark:text-[#f3f4f6] focus-visible:border-[#005bd3] dark:focus-visible:border-[#4790fd]"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="description"
                  className="text-[13px] font-medium text-[#303030] dark:text-[#d1d5db]"
                >
                  Notes
                </Label>
                <Input
                  id="description"
                  name="description"
                  placeholder="Optional note for this payment"
                  className="h-9 px-3 text-[13px] rounded-lg border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#222428] text-[#1a1a1a] dark:text-[#f3f4f6] dark:placeholder-[#6b7280] focus-visible:border-[#005bd3] dark:focus-visible:border-[#4790fd]"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-[#e1e3e5] dark:border-[#2e3035] shrink-0 flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setSettleOpen(false)}
                className="h-8 px-3 text-[13px] font-medium border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#1a1b1e] hover:bg-[#f7f7f7] dark:hover:bg-[#25272c] text-[#303030] dark:text-[#f3f4f6] shadow-xs rounded-lg transition-colors"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={settleLoading}
                className="h-8 px-3.5 text-[13px] font-semibold bg-[#1a1a1a] dark:bg-white hover:bg-[#303030] dark:hover:bg-[#e1e3e5] text-white dark:text-[#1a1a1a] rounded-lg transition-all disabled:opacity-60 min-w-[110px]"
              >
                {settleLoading ? (
                  <>
                    <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                    Saving...
                  </>
                ) : (
                  "Record Payment"
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
