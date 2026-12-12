"use client";

import { PageHeader } from "@/components/general/page-header";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import { useReactToPrint } from "react-to-print";
import {
  Calendar as CalendarIcon,
  Check,
  ChevronRight,
  ChevronsUpDown,
  Landmark,
  RefreshCw,
  Scale,
  ShieldCheck,
  Store,
  TriangleAlert,
  Wallet,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { format } from "@/lib/date-utils";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DataActions } from "@/components/general/DataActions";
import { BalanceSheetStatement } from "@/components/Template/accounting/BalanceSheetStatement";
import {
  asNumber,
  balanceStatus,
  buildAssetRows,
  buildExportRows,
  buildFundingRows,
} from "@/lib/balanceSheetStatement";

const Money = ({ value, className }) => {
  const { formatCurrency } = useAppSettings();
  const amount = asNumber(value);

  return (
    <span
      className={cn(
        "tabular-nums whitespace-nowrap",
        amount < 0 && "text-rose-600",
        className
      )}
    >
      {amount < 0 ? `(${formatCurrency(Math.abs(amount))})` : formatCurrency(amount)}
    </span>
  );
};

const StatementTable = ({ rows, onOpenAccount, isLoading, showComparison }) => {
  const { formatCurrency } = useAppSettings();
  const columnCount = showComparison ? 5 : 3;

  return (
    <table className="w-full border-collapse text-sm">
      <thead>
        <tr className="border-b border-border text-xs text-muted-foreground">
          <th className="px-4 py-2 text-left font-medium">Account</th>
          <th className="px-4 py-2 text-right font-medium">Code</th>
          <th className="px-4 py-2 text-right font-medium">Amount</th>
          {showComparison && (
            <>
              <th className="px-4 py-2 text-right font-medium">Previous</th>
              <th className="px-4 py-2 text-right font-medium">Change</th>
            </>
          )}
        </tr>
      </thead>
      <tbody>
        {isLoading
          ? Array.from({ length: 6 }).map((_, index) => (
              <tr key={index} className="border-b border-border/60">
                <td className="px-4 py-2.5" colSpan={columnCount}>
                  <Skeleton className="h-4 w-full" />
                </td>
              </tr>
            ))
          : rows.map((row) => {
              if (row.type === "section") {
                return (
                  <tr key={row.key} className="bg-muted/40">
                    <td
                      className="px-4 py-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"
                      colSpan={columnCount}
                    >
                      {row.label}
                    </td>
                  </tr>
                );
              }

              const isLine = row.type === "line";
              const isClickable = isLine && Boolean(row.account);
              const isEmphasis = row.type === "subtotal" || row.type === "total";

              return (
                <tr
                  key={row.key}
                  onClick={isClickable ? () => onOpenAccount(row) : undefined}
                  className={cn(
                    "border-b border-border/60",
                    row.type === "group" && "bg-muted/20",
                    row.type === "subtotal" && "font-semibold",
                    row.type === "total" && "border-b-0 bg-foreground/[0.04] font-semibold",
                    isClickable &&
                      "cursor-pointer hover:bg-muted/50 focus:outline-none focus-visible:bg-muted/60"
                  )}
                  tabIndex={isClickable ? 0 : undefined}
                  onKeyDown={
                    isClickable
                      ? (event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            onOpenAccount(row);
                          }
                        }
                      : undefined
                  }
                >
                  <td
                    className={cn(
                      "px-4 py-2",
                      row.type === "group" &&
                        "text-[11px] font-semibold uppercase tracking-wide text-muted-foreground",
                      isLine && "pl-8 text-muted-foreground",
                      row.type === "item" && "pl-8 text-muted-foreground",
                      row.type === "subtotal" && "text-foreground",
                      row.type === "total" && "text-foreground"
                    )}
                  >
                    <span className={cn(isClickable && "inline-flex items-center gap-1")}>
                      {row.label}
                      {row.hint && (
                        <span className="text-[11px] font-normal text-muted-foreground/70">
                          · {row.hint}
                        </span>
                      )}
                      {isClickable && <ChevronRight className="h-3 w-3 opacity-60" />}
                    </span>
                  </td>
                  <td className="px-4 py-2 text-right font-mono text-[11px] text-muted-foreground">
                    {row.code || ""}
                  </td>
                  <td className="px-4 py-2 text-right">
                    <Money value={row.value} className={cn(isEmphasis && "text-foreground")} />
                  </td>
                  {showComparison && (
                    <>
                      <td className="px-4 py-2 text-right text-muted-foreground">
                        <Money value={row.previous} />
                      </td>
                      <td
                        className={cn(
                          "px-4 py-2 text-right tabular-nums",
                          asNumber(row.change) > 0 && "text-emerald-600",
                          asNumber(row.change) < 0 && "text-rose-600",
                          asNumber(row.change) === 0 && "text-muted-foreground/60"
                        )}
                      >
                        {asNumber(row.change) === 0
                          ? "—"
                          : `${asNumber(row.change) > 0 ? "+" : "−"}${formatCurrency(
                              Math.abs(asNumber(row.change))
                            )}`}
                      </td>
                    </>
                  )}
                </tr>
              );
            })}
      </tbody>
    </table>
  );
};

export default function CapitalBalancePage() {
  const { data: session } = useSession();
  const { formatCurrency } = useAppSettings();

  const [asAt, setAsAt] = useState(new Date());
  const [compareMode, setCompareMode] = useState("none");
  const [data, setData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [branchId, setBranchId] = useState("all");
  const [branches, setBranches] = useState([]);
  const [isBranchOpen, setIsBranchOpen] = useState(false);
  const [drilldown, setDrilldown] = useState(null);

  const printRef = useRef(null);

  const asAtLabel = asAt ? format(asAt, "dd MMM yyyy") : "—";
  const comparing = Boolean(data?.comparison?.as_at);
  const compareLabel = data?.comparison?.as_at
    ? format(new Date(`${data.comparison.as_at}T00:00:00`), "dd MMM yyyy")
    : "";
  const branchName =
    branchId === "all"
      ? "All branches"
      : branches.find((branch) => String(branch.id) === String(branchId))?.name ||
        "Branch";

  const fetchBranches = useCallback(async () => {
    if (!session?.accessToken) return;
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/branches/active/list`,
        { headers: { Authorization: `Bearer ${session.accessToken}` } }
      );
      const result = await response.json();
      if (result.status === "success") setBranches(result.data || []);
    } catch (error) {
      console.error("Failed to fetch branches", error);
    }
  }, [session?.accessToken]);

  useEffect(() => {
    fetchBranches();
  }, [fetchBranches]);

  const fetchData = useCallback(async () => {
    if (!session?.accessToken) return;

    setIsLoading(true);
    try {
      const params = new URLSearchParams({
        as_at: asAt ? format(asAt, "yyyy-MM-dd") : "",
        branch_id: branchId,
        compare: compareMode,
      });

      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/reports/finance/capital-balance?${params}`,
        { headers: { Authorization: `Bearer ${session.accessToken}` } }
      );

      if (!response.ok) throw new Error("Failed to load balance sheet");

      const result = await response.json();
      if (result.status === "success") {
        setData(result.data);
      } else {
        toast.error(result.message || "Failed to load the balance sheet");
      }
    } catch (error) {
      console.error(error);
      toast.error("Failed to load the balance sheet");
    } finally {
      setIsLoading(false);
    }
  }, [session?.accessToken, asAt, branchId, compareMode]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: `Balance_Sheet_${asAt ? format(asAt, "yyyyMMdd") : "current"}`,
  });

  const openDrilldown = useCallback(
    async (row) => {
      if (!row?.account || !session?.accessToken) return;

      setDrilldown({
        open: true,
        account: row.account,
        label: row.label,
        isLoading: true,
        rows: [],
        total: 0,
        truncated: false,
      });

      try {
        const params = new URLSearchParams({
          account_id: row.account.id,
          as_at: asAt ? format(asAt, "yyyy-MM-dd") : "",
          branch_id: branchId,
        });

        const response = await fetch(
          `${process.env.NEXT_PUBLIC_API_BASE_URL}/reports/finance/capital-balance/drilldown?${params}`,
          { headers: { Authorization: `Bearer ${session.accessToken}` } }
        );

        if (!response.ok) throw new Error("Failed to load account movements");

        const result = await response.json();
        if (result.status === "success") {
          setDrilldown((current) =>
            current ? { ...current, ...result.data, open: true, isLoading: false } : current
          );
        }
      } catch (error) {
        console.error(error);
        toast.error("Failed to load the movements behind this account");
        setDrilldown((current) => (current ? { ...current, isLoading: false } : current));
      }
    },
    [session?.accessToken, asAt, branchId]
  );

  const assetRows = useMemo(() => buildAssetRows(data), [data]);
  const fundingRows = useMemo(() => buildFundingRows(data), [data]);
  const exportRows = useMemo(() => buildExportRows(data), [data]);

  const summary = data?.summary || {};
  const previousSummary = data?.comparison?.summary || null;
  const { difference, isBalanced } = balanceStatus(data);

  const kpis = [
    {
      key: "assets",
      label: "Total assets",
      value: summary.totalAssets,
      previous: previousSummary?.totalAssets,
      hint: "What the business owns",
      icon: Wallet,
    },
    {
      key: "liabilities",
      label: "Total liabilities",
      value: summary.totalLiabilities,
      previous: previousSummary?.totalLiabilities,
      hint: "What the business owes",
      icon: Scale,
    },
    {
      key: "equity",
      label: "Total equity",
      value: summary.totalEquity,
      previous: previousSummary?.totalEquity,
      hint: "Capital plus retained earnings",
      icon: Landmark,
    },
    {
      key: "retained",
      label: "Retained earnings",
      value: summary.retainedEarnings,
      previous: previousSummary?.retainedEarnings,
      hint: "Profit kept in the business",
      icon: ShieldCheck,
    },
  ];

  return (
    <div className="min-h-screen bg-background p-4 md:p-6">
      <div className="mx-auto flex max-w-[1400px] flex-col gap-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <PageHeader title="Balance Sheet" icon={Landmark} />
          <DataActions
            data={exportRows}
            fileName={`Balance_Sheet_${asAt ? format(asAt, "yyyyMMdd") : "current"}`}
            showPrint
            onPrint={handlePrint}
          />
        </div>

        {/* Filters */}
        <Card className="border border-border p-3 shadow-none">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className="h-9 w-full justify-start text-left text-sm font-normal sm:w-[240px]"
                  >
                    <CalendarIcon className="mr-2 h-4 w-4 text-muted-foreground" />
                    <span className="truncate">As at {asAtLabel}</span>
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar mode="single" selected={asAt} onSelect={setAsAt} />
                </PopoverContent>
              </Popover>

              <Popover open={isBranchOpen} onOpenChange={setIsBranchOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className="h-9 w-full justify-between text-sm font-normal sm:w-[220px]"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <Store className="h-4 w-4 shrink-0 text-muted-foreground" />
                      <span className="truncate">{branchName}</span>
                    </span>
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-[280px] p-0" align="start">
                  <Command>
                    <CommandInput placeholder="Search branches..." className="h-9" />
                    <CommandList>
                      <CommandEmpty>No branch found.</CommandEmpty>
                      <CommandGroup>
                        <CommandItem
                          onSelect={() => {
                            setBranchId("all");
                            setIsBranchOpen(false);
                          }}
                          className="cursor-pointer"
                        >
                          <Check
                            className={cn(
                              "mr-2 h-4 w-4",
                              branchId === "all" ? "opacity-100" : "opacity-0"
                            )}
                          />
                          All branches
                        </CommandItem>
                        {branches.map((branch) => (
                          <CommandItem
                            key={branch.id}
                            onSelect={() => {
                              setBranchId(branch.id);
                              setIsBranchOpen(false);
                            }}
                            className="cursor-pointer"
                          >
                            <Check
                              className={cn(
                                "mr-2 h-4 w-4",
                                String(branchId) === String(branch.id)
                                  ? "opacity-100"
                                  : "opacity-0"
                              )}
                            />
                            {branch.name}
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>

              <Select value={compareMode} onValueChange={setCompareMode}>
                <SelectTrigger className="h-9 w-full text-sm sm:w-[210px]">
                  <SelectValue placeholder="Compare with" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No comparison</SelectItem>
                  <SelectItem value="previous_month">Previous month</SelectItem>
                  <SelectItem value="previous_quarter">Previous quarter</SelectItem>
                  <SelectItem value="previous_year">Previous fiscal year end</SelectItem>
                  <SelectItem value="same_date_last_year">Same date last year</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center gap-2">
              <Badge variant="outline" className="h-7 font-normal">
                Accrual basis · Unaudited
              </Badge>
              <Button
                variant="outline"
                onClick={() => fetchData()}
                className="h-9 w-9 p-0"
                disabled={isLoading}
                aria-label="Refresh report"
              >
                <RefreshCw className={cn("h-4 w-4", isLoading && "animate-spin")} />
              </Button>
            </div>
          </div>
        </Card>

        {/* Balance check */}
        {!isLoading && data && (
          <div
            className={cn(
              "flex flex-col gap-2 rounded-lg border p-4 sm:flex-row sm:items-center sm:justify-between",
              isBalanced
                ? "border-emerald-500/30 bg-emerald-500/5"
                : "border-amber-500/40 bg-amber-500/5"
            )}
          >
            <div className="flex items-start gap-3">
              {isBalanced ? (
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
              ) : (
                <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
              )}
              <div>
                <p
                  className={cn(
                    "text-sm font-semibold",
                    isBalanced ? "text-emerald-800 dark:text-emerald-400" : "text-amber-800 dark:text-amber-400"
                  )}
                >
                  {isBalanced
                    ? "Balanced — assets equal liabilities plus equity"
                    : `Out of balance by ${formatCurrency(Math.abs(difference))}`}
                </p>
                <p className="text-xs text-muted-foreground">
                  {isBalanced
                    ? "The ledger postings reconcile at this date."
                    : "Some ledger postings do not reconcile. Treat the figures below with caution."}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <span>
                Assets <span className="font-semibold text-foreground"><Money value={summary.totalAssets} /></span>
              </span>
              <span>
                = Liabilities <span className="font-semibold text-foreground"><Money value={summary.totalLiabilities} /></span>
              </span>
              <span>
                + Equity <span className="font-semibold text-foreground"><Money value={summary.totalEquity} /></span>
              </span>
            </div>
          </div>
        )}

        {/* Data completeness notice (never an alarm — just honesty) */}
        {!isLoading && data?.integrity && !data.integrity.isComplete && (
          <div className="flex items-start gap-3 rounded-lg border border-amber-500/40 bg-amber-500/5 p-4">
            <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div>
              <p className="text-sm font-semibold text-amber-800 dark:text-amber-400">
                Old periods may be incomplete
              </p>
              <p className="text-xs text-muted-foreground">{data.integrity.notice}</p>
            </div>
          </div>
        )}

        {/* Key figures */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {kpis.map((kpi) => {
            const Icon = kpi.icon;
            return (
              <Card key={kpi.key} className="border border-border p-4 shadow-none">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-medium text-muted-foreground">{kpi.label}</p>
                  <Icon className="h-4 w-4 text-muted-foreground/60" />
                </div>
                {isLoading ? (
                  <Skeleton className="mt-2 h-7 w-32" />
                ) : (
                  <div
                    className={cn(
                      "mt-1 text-2xl font-semibold tracking-tight",
                      asNumber(kpi.value) < 0 && "text-rose-600"
                    )}
                  >
                    <Money value={kpi.value} />
                  </div>
                )}
                <p className="mt-1 text-[11px] text-muted-foreground">{kpi.hint}</p>
                {comparing && !isLoading && kpi.previous !== undefined && (
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    <span
                      className={cn(
                        "font-medium tabular-nums",
                        asNumber(kpi.value) - asNumber(kpi.previous) > 0 && "text-emerald-600",
                        asNumber(kpi.value) - asNumber(kpi.previous) < 0 && "text-rose-600"
                      )}
                    >
                      {asNumber(kpi.value) - asNumber(kpi.previous) > 0 ? "+" : "−"}
                      {formatCurrency(Math.abs(asNumber(kpi.value) - asNumber(kpi.previous)))}
                    </span>{" "}
                    vs {compareLabel}
                  </p>
                )}
              </Card>
            );
          })}
        </div>

        {/* Statement */}
        <div className={cn("grid grid-cols-1 gap-5", !comparing && "xl:grid-cols-2")}>
          <Card className="overflow-hidden border border-border shadow-none">
            <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
              <div>
                <h2 className="text-sm font-semibold text-foreground">Assets</h2>
                <p className="text-xs text-muted-foreground">
                  As at {asAtLabel}
                  {comparing ? ` · compared with ${compareLabel}` : ""}
                </p>
              </div>
              <Badge variant="outline" className="font-normal">
                {branchName}
              </Badge>
            </div>
            <div className="overflow-x-auto">
              <StatementTable
                rows={assetRows}
                onOpenAccount={openDrilldown}
                isLoading={isLoading}
                showComparison={comparing}
              />
            </div>
          </Card>

          <Card className="overflow-hidden border border-border shadow-none">
            <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
              <div>
                <h2 className="text-sm font-semibold text-foreground">Liabilities and equity</h2>
                <p className="text-xs text-muted-foreground">
                  As at {asAtLabel}
                  {comparing ? ` · compared with ${compareLabel}` : ""} · click an account to see its movements
                </p>
              </div>
              <Badge variant="outline" className="font-normal">
                {branchName}
              </Badge>
            </div>
            <div className="overflow-x-auto">
              <StatementTable
                rows={fundingRows}
                onOpenAccount={openDrilldown}
                isLoading={isLoading}
                showComparison={comparing}
              />
            </div>
          </Card>
        </div>

        <Card className="border border-border p-4 shadow-none">
          <p className="text-xs leading-relaxed text-muted-foreground">
            Figures are taken from the general ledger on the accrual basis, cut off at the date
            shown. Equity includes retained earnings — the revenue less expenses recorded to that
            date. This statement is unaudited and intended for management use; it is not a
            substitute for statutory financial statements.
          </p>
        </Card>

        {/* Hidden print/PDF statement */}
        <div className="hidden">
          <BalanceSheetStatement
            ref={printRef}
            data={data}
            asAtLabel={asAtLabel}
            compareLabel={comparing ? compareLabel : ""}
            branchName={branchName}
            userName={session?.user?.name}
          />
        </div>

        {/* Account drill-down */}
        <Dialog
          open={Boolean(drilldown?.open)}
          onOpenChange={(open) => {
            if (!open) setDrilldown(null);
          }}
        >
          <DialogContent className="max-w-4xl">
            <DialogHeader>
              <DialogTitle>
                {drilldown?.label || "Account movements"}
                {drilldown?.account?.code && (
                  <span className="ml-2 font-mono text-xs font-normal text-muted-foreground">
                    {drilldown.account.code}
                  </span>
                )}
              </DialogTitle>
            </DialogHeader>

            <p className="-mt-2 text-xs text-muted-foreground">
              As at {asAtLabel} · {branchName}
            </p>

            <div className="max-h-[65vh] overflow-auto rounded-md border border-border">
              <table className="w-full min-w-[720px] border-collapse text-sm">
                <thead className="sticky top-0 bg-muted/80 backdrop-blur">
                  <tr className="border-b border-border text-xs text-muted-foreground">
                    <th className="whitespace-nowrap px-3 py-2 text-left font-medium">Date</th>
                    <th className="whitespace-nowrap px-3 py-2 text-left font-medium">Reference</th>
                    <th className="px-3 py-2 text-left font-medium">Description</th>
                    <th className="whitespace-nowrap px-3 py-2 text-right font-medium">Debit</th>
                    <th className="whitespace-nowrap px-3 py-2 text-right font-medium">Credit</th>
                    <th className="whitespace-nowrap px-3 py-2 text-right font-medium">Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {drilldown?.isLoading ? (
                    Array.from({ length: 6 }).map((_, index) => (
                      <tr key={index} className="border-b border-border/60">
                        <td className="px-3 py-2.5" colSpan={6}>
                          <Skeleton className="h-4 w-full" />
                        </td>
                      </tr>
                    ))
                  ) : (drilldown?.rows || []).length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-3 py-10 text-center text-sm text-muted-foreground">
                        No movements in this account up to {asAtLabel}.
                      </td>
                    </tr>
                  ) : (
                    drilldown.rows.map((row, index) => (
                      <tr key={`${row.date}-${index}`} className="border-b border-border/60 last:border-0">
                        <td className="whitespace-nowrap px-3 py-2">
                          {row.date ? format(new Date(row.date), "dd MMM yyyy") : "—"}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2">
                          <Badge variant="outline" className="font-normal">
                            {row.reference_type || "Journal"}
                          </Badge>
                        </td>
                        <td className="max-w-[260px] truncate px-3 py-2 text-muted-foreground" title={row.description}>
                          {row.description || "—"}
                        </td>
                        <td className="px-3 py-2 text-right">
                          {asNumber(row.debit) > 0 ? <Money value={row.debit} /> : "—"}
                        </td>
                        <td className="px-3 py-2 text-right">
                          {asNumber(row.credit) > 0 ? <Money value={row.credit} /> : "—"}
                        </td>
                        <td className="px-3 py-2 text-right font-medium">
                          <Money value={row.running} />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                {!drilldown?.isLoading && (drilldown?.rows || []).length > 0 && (
                  <tfoot>
                    <tr className="border-t border-border bg-muted/40 font-semibold">
                      <td className="px-3 py-2" colSpan={5}>
                        Closing balance
                        <span className="ml-2 text-xs font-normal text-muted-foreground">
                          {asNumber(drilldown?.count).toLocaleString()} movement(s)
                        </span>
                      </td>
                      <td className="px-3 py-2 text-right">
                        <Money value={drilldown?.total} />
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>

            {drilldown?.truncated && (
              <p className="text-xs text-amber-600">
                Showing the first {asNumber(drilldown?.limit).toLocaleString()} movements. Choose an
                earlier date to see the rest.
              </p>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
