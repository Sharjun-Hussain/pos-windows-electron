"use client";

import React, { useState, useMemo, useCallback } from "react";
import { format } from "@/lib/date-utils";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import {
  History,
  Download,
  Search,
  Copy,
  Check,
  RotateCcw,
  Scale,
  ArrowUpRight,
  ArrowDownRight,
  Receipt,
  FileSpreadsheet,
  Building,
  User,
  Filter,
} from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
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
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

export function AccountLedgerSheet({
  isOpen,
  onOpenChange,
  account,
  transactions = [],
  isLoading = false,
  currencySymbol = "LKR",
}) {
  const [searchTerm, setSearchTerm] = useState("");
  const [filterType, setFilterType] = useState("all"); // 'all' | 'debit' | 'credit'
  const [copiedId, setCopiedId] = useState(null);

  // Normal balance direction
  const isNormalDebit = useMemo(() => {
    return ["asset", "expense"].includes(account?.type?.toLowerCase());
  }, [account?.type]);

  // Compute running balances chronologically
  const runningBalanceMap = useMemo(() => {
    if (!transactions || transactions.length === 0) return new Map();

    // Sort ascending by transaction_date to compute chronological progression
    const sortedAsc = [...transactions].sort(
      (a, b) => new Date(a.transaction_date) - new Date(b.transaction_date)
    );

    let running = 0;
    const map = new Map();

    sortedAsc.forEach((tx) => {
      const amount = parseFloat(tx.amount) || 0;
      if (isNormalDebit) {
        if (tx.type === "debit") running += amount;
        else running -= amount;
      } else {
        if (tx.type === "credit") running += amount;
        else running -= amount;
      }
      map.set(tx.id, running);
    });

    return map;
  }, [transactions, isNormalDebit]);

  // Overall Statistics
  const stats = useMemo(() => {
    let totalDebit = 0;
    let totalCredit = 0;

    (transactions || []).forEach((tx) => {
      const amt = parseFloat(tx.amount) || 0;
      if (tx.type === "debit") totalDebit += amt;
      else totalCredit += amt;
    });

    const netActivity = isNormalDebit
      ? totalDebit - totalCredit
      : totalCredit - totalDebit;

    return {
      totalDebit,
      totalCredit,
      netActivity,
      count: transactions.length,
    };
  }, [transactions, isNormalDebit]);

  // Filtered transactions
  const filteredTransactions = useMemo(() => {
    return (transactions || []).filter((tx) => {
      const search = searchTerm.toLowerCase().trim();
      const matchesSearch =
        !search ||
        tx.description?.toLowerCase().includes(search) ||
        tx.reference_type?.toLowerCase().includes(search) ||
        tx.reference_id?.toLowerCase().includes(search) ||
        tx.customer?.name?.toLowerCase().includes(search) ||
        tx.supplier?.name?.toLowerCase().includes(search);

      const matchesType =
        filterType === "all" || tx.type?.toLowerCase() === filterType;

      return matchesSearch && matchesType;
    });
  }, [transactions, searchTerm, filterType]);

  const handleCopy = useCallback((text, id) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    toast.success("Reference ID copied to clipboard");
    setTimeout(() => setCopiedId(null), 2000);
  }, []);

  // Export to CSV
  const handleExportCSV = useCallback(() => {
    if (!transactions || transactions.length === 0) {
      toast.error("No transactions to export");
      return;
    }

    const headers = [
      "Date",
      "Reference Type",
      "Reference ID",
      "Description",
      "Debit",
      "Credit",
      "Running Balance",
    ];

    const rows = filteredTransactions.map((tx) => {
      const amt = parseFloat(tx.amount) || 0;
      const debit = tx.type === "debit" ? amt.toFixed(2) : "0.00";
      const credit = tx.type === "credit" ? amt.toFixed(2) : "0.00";
      const running = runningBalanceMap.get(tx.id) ?? 0;

      return [
        `"${format(new Date(tx.transaction_date), "yyyy-MM-dd HH:mm")}"`,
        `"${tx.reference_type || ""}"`,
        `"${tx.reference_id || ""}"`,
        `"${(tx.description || "").replace(/"/g, '""')}"`,
        debit,
        credit,
        running.toFixed(2),
      ].join(",");
    });

    const csvContent = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute(
      "download",
      `ledger_${account?.code || "acc"}_${format(new Date(), "yyyyMMdd")}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("Ledger statement exported to CSV");
  }, [transactions, filteredTransactions, runningBalanceMap, account?.code]);

  const getReferenceBadgeClass = (refType) => {
    const r = (refType || "").toLowerCase();
    if (r.includes("grn") || r.includes("purchase")) {
      return "bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/20";
    }
    if (r.includes("sale") || r.includes("invoice")) {
      return "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20";
    }
    if (r.includes("expense")) {
      return "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20";
    }
    if (r.includes("journal")) {
      return "bg-purple-500/10 text-purple-700 dark:text-purple-400 border-purple-500/20";
    }
    return "bg-muted text-muted-foreground border-border";
  };

  const getAccountTypeBadge = (type) => {
    switch (type?.toLowerCase()) {
      case "asset":
        return "bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/20";
      case "liability":
        return "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20";
      case "equity":
        return "bg-purple-500/10 text-purple-700 dark:text-purple-400 border-purple-500/20";
      case "revenue":
        return "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20";
      case "expense":
        return "bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/20";
      default:
        return "bg-muted text-muted-foreground border-border";
    }
  };

  return (
    <Sheet open={isOpen} onOpenChange={onOpenChange}>
      <SheetContent className="flex flex-col w-full sm:max-w-4xl p-0 overflow-hidden bg-background shadow-2xl">
        {/* Header Section */}
        <SheetHeader className="px-6 py-5 border-b border-border bg-card/40">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pr-6">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-emerald-600 dark:text-emerald-400 shadow-2xs">
                <History className="size-5" />
              </div>
              <div className="text-left">
                <div className="flex items-center gap-2">
                  <SheetTitle className="text-lg font-bold tracking-tight">
                    {account?.name || "General Ledger"}
                  </SheetTitle>
                  {account?.type && (
                    <Badge
                      variant="outline"
                      className={cn(
                        "capitalize text-[10px] font-semibold border",
                        getAccountTypeBadge(account.type)
                      )}
                    >
                      {account.type}
                    </Badge>
                  )}
                </div>
                <SheetDescription className="text-xs text-muted-foreground mt-0.5 flex items-center gap-2">
                  <span>
                    Code:{" "}
                    <span className="font-mono font-medium text-foreground">
                      {account?.code || "—"}
                    </span>
                  </span>
                  <span>•</span>
                  <span>
                    Normal Balance:{" "}
                    <span className="font-medium text-foreground">
                      {isNormalDebit ? "Debit (DR)" : "Credit (CR)"}
                    </span>
                  </span>
                </SheetDescription>
              </div>
            </div>

            <div className="text-left sm:text-right">
              <p className="text-[11px] font-medium text-muted-foreground">
                Current Ledger Balance
              </p>
              <p className="text-2xl font-bold text-foreground tabular-nums font-sans">
                {currencySymbol}{" "}
                {parseFloat(
                  account?.debit || account?.credit || account?.balance || 0
                ).toLocaleString("en-US", {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </p>
            </div>
          </div>

          {/* Quick Metrics KPI Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-4 pt-3 border-t border-border/60">
            <div className="bg-background rounded-lg p-2.5 border border-border/70 flex flex-col">
              <span className="text-[10.5px] font-medium text-muted-foreground flex items-center gap-1">
                <ArrowDownRight className="size-3 text-emerald-600" />
                Total Debits
              </span>
              <span className="text-sm font-semibold text-foreground font-sans tabular-nums mt-0.5">
                {currencySymbol}{" "}
                {stats.totalDebit.toLocaleString(undefined, {
                  minimumFractionDigits: 2,
                })}
              </span>
            </div>

            <div className="bg-background rounded-lg p-2.5 border border-border/70 flex flex-col">
              <span className="text-[10.5px] font-medium text-muted-foreground flex items-center gap-1">
                <ArrowUpRight className="size-3 text-blue-600" />
                Total Credits
              </span>
              <span className="text-sm font-semibold text-foreground font-sans tabular-nums mt-0.5">
                {currencySymbol}{" "}
                {stats.totalCredit.toLocaleString(undefined, {
                  minimumFractionDigits: 2,
                })}
              </span>
            </div>

            <div className="bg-background rounded-lg p-2.5 border border-border/70 flex flex-col">
              <span className="text-[10.5px] font-medium text-muted-foreground flex items-center gap-1">
                <Scale className="size-3 text-purple-600" />
                Net Movement
              </span>
              <span className="text-sm font-semibold text-foreground font-sans tabular-nums mt-0.5">
                {currencySymbol}{" "}
                {stats.netActivity.toLocaleString(undefined, {
                  minimumFractionDigits: 2,
                })}
              </span>
            </div>

            <div className="bg-background rounded-lg p-2.5 border border-border/70 flex flex-col">
              <span className="text-[10.5px] font-medium text-muted-foreground flex items-center gap-1">
                <Receipt className="size-3 text-muted-foreground" />
                Entries Count
              </span>
              <span className="text-sm font-semibold text-foreground font-sans tabular-nums mt-0.5">
                {stats.count} {stats.count === 1 ? "Voucher" : "Vouchers"}
              </span>
            </div>
          </div>
        </SheetHeader>

        {/* Toolbar: Search, Filters, and Export */}
        <div className="px-6 py-3 border-b border-border bg-muted/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
            <Input
              placeholder="Search by note, reference, party..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="h-8 text-xs pl-8.5 bg-background border-border"
            />
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 bg-background p-0.5 rounded-lg border border-border/70 text-xs">
              {[
                { id: "all", label: "All" },
                { id: "debit", label: "Debits" },
                { id: "credit", label: "Credits" },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterType(tab.id)}
                  className={cn(
                    "px-2.5 py-1 rounded-md text-[11px] font-medium transition-all cursor-pointer",
                    filterType === tab.id
                      ? "bg-emerald-600 text-white font-semibold shadow-2xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={handleExportCSV}
              className="h-8 text-xs font-medium gap-1.5 bg-background shadow-xs hover:bg-muted cursor-pointer"
              title="Download CSV statement"
            >
              <Download className="size-3.5" />
              <span className="hidden sm:inline">Export CSV</span>
            </Button>
          </div>
        </div>

        {/* Detailed Transactions Table */}
        <div className="flex-1 overflow-y-auto thin-scrollbar">
          <Table>
            <TableHeader className="bg-muted/40 sticky top-0 z-10 backdrop-blur-sm border-b border-border">
              <TableRow className="hover:bg-transparent border-border">
                <TableHead className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground py-2.5 px-6">
                  Date & Time
                </TableHead>
                <TableHead className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground py-2.5 px-4">
                  Reference Voucher
                </TableHead>
                <TableHead className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground py-2.5 px-4">
                  Description / Remarks
                </TableHead>
                <TableHead className="text-right text-[11px] font-semibold uppercase tracking-wider text-muted-foreground py-2.5 px-4">
                  Debit ({currencySymbol})
                </TableHead>
                <TableHead className="text-right text-[11px] font-semibold uppercase tracking-wider text-muted-foreground py-2.5 px-4">
                  Credit ({currencySymbol})
                </TableHead>
                <TableHead className="text-right text-[11px] font-semibold uppercase tracking-wider text-muted-foreground py-2.5 px-6">
                  Running Balance
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-24">
                    <RotateCcw className="size-7 animate-spin mx-auto text-emerald-600 mb-3" />
                    <p className="text-xs font-medium text-muted-foreground">
                      Fetching underlying ledger vouchers...
                    </p>
                  </TableCell>
                </TableRow>
              ) : filteredTransactions.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-24">
                    <History className="size-10 mx-auto text-muted-foreground/30 mb-3" />
                    <p className="text-sm font-semibold text-foreground">
                      No Ledger Entries Found
                    </p>
                    <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
                      {searchTerm || filterType !== "all"
                        ? "No transactions match your active search or type filter."
                        : "There are no posted double-entry journal vouchers for this account yet."}
                    </p>
                  </TableCell>
                </TableRow>
              ) : (
                filteredTransactions.map((row) => {
                  const running = runningBalanceMap.get(row.id) ?? 0;
                  const isDebit = row.type === "debit";
                  const isCredit = row.type === "credit";
                  const amount = parseFloat(row.amount) || 0;

                  return (
                    <TableRow
                      key={row.id}
                      className="hover:bg-muted/40 transition-colors border-border/50 group"
                    >
                      {/* Date & Time */}
                      <TableCell className="py-3 px-6 whitespace-nowrap">
                        <div className="flex flex-col leading-tight">
                          <span className="text-xs font-semibold text-foreground">
                            {format(new Date(row.transaction_date), "dd MMM yyyy")}
                          </span>
                          <span className="text-[10px] text-muted-foreground font-mono">
                            {format(new Date(row.transaction_date), "hh:mm a")}
                          </span>
                        </div>
                      </TableCell>

                      {/* Reference Badge & Copyable ID */}
                      <TableCell className="py-3 px-4">
                        <div className="flex flex-col gap-1 items-start">
                          <Badge
                            variant="outline"
                            className={cn(
                              "text-[10px] font-semibold uppercase px-1.5 py-0 border",
                              getReferenceBadgeClass(row.reference_type)
                            )}
                          >
                            {row.reference_type || "Journal"}
                          </Badge>
                          {row.reference_id && (
                            <button
                              type="button"
                              onClick={() => handleCopy(row.reference_id, row.id)}
                              className="text-[10px] text-muted-foreground hover:text-foreground font-mono flex items-center gap-1 group/btn transition-colors cursor-pointer"
                              title="Click to copy ID"
                            >
                              <span>
                                #{String(row.reference_id).slice(0, 8)}...
                              </span>
                              {copiedId === row.id ? (
                                <Check className="size-2.5 text-emerald-600" />
                              ) : (
                                <Copy className="size-2.5 opacity-0 group-hover/btn:opacity-100 transition-opacity" />
                              )}
                            </button>
                          )}
                        </div>
                      </TableCell>

                      {/* Description & Party */}
                      <TableCell className="py-3 px-4 max-w-xs">
                        <p className="text-xs text-foreground leading-snug break-words">
                          {row.description || "—"}
                        </p>
                        {(row.customer?.name || row.supplier?.name) && (
                          <div className="flex items-center gap-1 text-[10.5px] text-muted-foreground mt-0.5">
                            {row.customer ? (
                              <>
                                <User className="size-3 text-muted-foreground/70" />
                                <span className="font-medium text-foreground/80">
                                  {row.customer.name}
                                </span>
                              </>
                            ) : (
                              <>
                                <Building className="size-3 text-muted-foreground/70" />
                                <span className="font-medium text-foreground/80">
                                  {row.supplier.name}
                                </span>
                              </>
                            )}
                          </div>
                        )}
                      </TableCell>

                      {/* Debit */}
                      <TableCell className="py-3 px-4 text-right font-sans text-xs font-semibold tabular-nums text-foreground whitespace-nowrap">
                        {isDebit
                          ? amount.toLocaleString(undefined, {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })
                          : "—"}
                      </TableCell>

                      {/* Credit */}
                      <TableCell className="py-3 px-4 text-right font-sans text-xs font-semibold tabular-nums text-foreground whitespace-nowrap">
                        {isCredit
                          ? amount.toLocaleString(undefined, {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })
                          : "—"}
                      </TableCell>

                      {/* Running Balance */}
                      <TableCell className="py-3 px-6 text-right font-sans text-xs font-bold tabular-nums whitespace-nowrap">
                        <span
                          className={cn(
                            running >= 0
                              ? "text-foreground"
                              : "text-rose-600 dark:text-rose-400"
                          )}
                        >
                          {currencySymbol}{" "}
                          {Math.abs(running).toLocaleString(undefined, {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </span>
                        <span className="text-[10px] text-muted-foreground ml-1 font-normal font-sans">
                          {running >= 0
                            ? isNormalDebit
                              ? "DR"
                              : "CR"
                            : isNormalDebit
                            ? "CR"
                            : "DR"}
                        </span>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>

        {/* Footer Consolidated Totals */}
        <div className="px-6 py-3.5 border-t border-border bg-muted/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-muted-foreground">
            <span className="font-medium text-foreground">
              Statement Summary:
            </span>
            <span>
              Showing {filteredTransactions.length} of {transactions.length}{" "}
              vouchers
            </span>
          </div>

          <div className="flex items-center gap-6 font-sans font-semibold">
            <div>
              <span className="text-muted-foreground font-normal text-[11px] mr-1.5">
                Total Debits:
              </span>
              <span className="text-foreground tabular-nums">
                {currencySymbol}{" "}
                {stats.totalDebit.toLocaleString(undefined, {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </span>
            </div>

            <div>
              <span className="text-muted-foreground font-normal text-[11px] mr-1.5">
                Total Credits:
              </span>
              <span className="text-foreground tabular-nums">
                {currencySymbol}{" "}
                {stats.totalCredit.toLocaleString(undefined, {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </span>
            </div>

            <div className="pl-3 border-l border-border">
              <span className="text-muted-foreground font-normal text-[11px] mr-1.5">
                Closing:
              </span>
              <span className="text-emerald-600 dark:text-emerald-400 font-bold tabular-nums">
                {currencySymbol}{" "}
                {parseFloat(
                  account?.debit || account?.credit || account?.balance || 0
                ).toLocaleString("en-US", {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </span>
            </div>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

