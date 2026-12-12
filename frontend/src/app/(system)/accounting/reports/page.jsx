"use client";
import axios from "axios";
import {
  Activity,
  AlertCircle,
  ArrowUpRight,
  BarChart3,
  Download,
  ExternalLink,
  Eye,
  Info,
  Landmark,
  Printer,
  Scale,
  ScrollText,
  Search,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useReactToPrint } from "react-to-print";
import { toast } from "sonner";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { AccountLedgerSheet } from "@/components/accounting/AccountLedgerSheet";
import { AccessDenied } from "@/components/general/access-denied";
import { PageHeader } from "@/components/general/page-header";
import {
  BalanceSheetTemplate,
  ProfitLossTemplate,
  TrialBalanceTemplate,
} from "@/components/Template/accounting/FinancialReportsTemplates";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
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
import { usePermission } from "@/hooks/use-permission";
import {
  asNumber,
  buildExportRows,
  buildStatementRows,
} from "@/lib/balanceSheetStatement";
import { format } from "@/lib/date-utils";
import { cn } from "@/lib/utils";

export default function FinancialReportsPage() {
  const { data: session } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabFromUrl = searchParams.get("tab");

  const { hasPermission, isLoaded } = usePermission();
  const { business, localization } = useAppSettings();
  const currencySymbol = localization?.currency || "LKR";
  const [activeTab, setActiveTab] = useState(tabFromUrl || "trial-balance");
  const [loading, setLoading] = useState(true);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewType, setPreviewType] = useState(null);

  // Drill-down ledger statement sheet state
  const [selectedAccount, setSelectedAccount] = useState(null);
  const [isDrillDownOpen, setIsDrillDownOpen] = useState(false);
  const [drillDownData, setDrillDownData] = useState([]);
  const [drillDownLoading, setDrillDownLoading] = useState(false);

  // Sync tab with URL if changed
  useEffect(() => {
    if (!tabFromUrl) {
      router.replace("/accounting/reports?tab=trial-balance", {
        scroll: false,
      });
    } else if (
      ["trial-balance", "profit-loss", "balance-sheet"].includes(tabFromUrl)
    ) {
      setActiveTab(tabFromUrl);
    }
  }, [tabFromUrl, router]);

  const handleTabChange = (val) => {
    setActiveTab(val);
    router.replace(`/accounting/reports?tab=${val}`, { scroll: false });
  };

  const handleDrillDown = async (acc) => {
    if (!acc?.id) return;
    try {
      setSelectedAccount(acc);
      setIsDrillDownOpen(true);
      setDrillDownLoading(true);
      const response = await axios.get(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/accounting/reports/ledger/${acc.id}`,
        { headers: { Authorization: `Bearer ${session.accessToken}` } },
      );
      const entries = response.data?.data?.entries || [];
      setDrillDownData(
        entries.map((e, idx) => ({
          id: e.id || `${acc.id}_${idx}`,
          transaction_date: e.entry_date,
          description: e.description || e.entry_number,
          reference_type: e.source_type || "Journal",
          type: Number(e.debit || 0) > 0 ? "debit" : "credit",
          amount:
            Number(e.debit || 0) > 0 ? Number(e.debit) : Number(e.credit || 0),
          balance: Number(e.balance || 0),
        })),
      );
    } catch (error) {
      console.error("Error fetching ledger drill-down:", error);
    } finally {
      setDrillDownLoading(false);
    }
  };

  // Print Refs
  const tbRef = useRef(null);
  const plRef = useRef(null);
  const bsRef = useRef(null);

  // Data states
  const [trialBalance, setTrialBalance] = useState({
    accounts: [],
    summary: { totalDebit: 0, totalCredit: 0 },
  });
  const [pandL, setPandL] = useState({
    revenue: 0,
    cogs: 0,
    grossProfit: 0,
    expenses: 0,
    netProfit: 0,
    margin: 0,
  });
  const [capital, setCapital] = useState({
    summary: { totalAssets: 0, totalLiabilities: 0, netWorth: 0 },
  });

  // Trial Balance Search, Type Filter, & Zero-Balance Toggle
  const [tbSearch, setTbSearch] = useState("");
  const [tbTypeFilter, setTbTypeFilter] = useState("all");
  const [hideZeroBalances, setHideZeroBalances] = useState(false);

  // Balance Sheet Search, Section Filter, & Zero-Balance Toggle
  const [bsSearch, setBsSearch] = useState("");
  const [bsFilterSection, setBsFilterSection] = useState("all"); // 'all' | 'assets' | 'liabilities' | 'equity'
  const [bsHideZeroBalances, setBsHideZeroBalances] = useState(false);

  const isTbBalanced = useMemo(() => {
    const totalDebit = Number(trialBalance?.summary?.totalDebit || 0);
    const totalCredit = Number(trialBalance?.summary?.totalCredit || 0);
    return Math.abs(totalDebit - totalCredit) < 0.01;
  }, [trialBalance?.summary]);

  const tbDifference = useMemo(() => {
    const totalDebit = Number(trialBalance?.summary?.totalDebit || 0);
    const totalCredit = Number(trialBalance?.summary?.totalCredit || 0);
    return Math.abs(totalDebit - totalCredit);
  }, [trialBalance?.summary]);

  const filteredTbAccounts = useMemo(() => {
    return (trialBalance?.accounts || []).filter((acc) => {
      const matchesSearch =
        !tbSearch.trim() ||
        acc.name?.toLowerCase().includes(tbSearch.toLowerCase()) ||
        acc.code?.toLowerCase().includes(tbSearch.toLowerCase());
      const matchesType =
        tbTypeFilter === "all" ||
        acc.type?.toLowerCase() === tbTypeFilter.toLowerCase();
      const matchesZero =
        !hideZeroBalances || Number(acc.debit) > 0 || Number(acc.credit) > 0;
      return matchesSearch && matchesType && matchesZero;
    });
  }, [trialBalance?.accounts, tbSearch, tbTypeFilter, hideZeroBalances]);

  // Account counts per category for the filter pills
  const tbCategoryCounts = useMemo(() => {
    const counts = {
      all: trialBalance?.accounts?.length || 0,
      asset: 0,
      liability: 0,
      equity: 0,
      revenue: 0,
      expense: 0,
    };
    (trialBalance?.accounts || []).forEach((acc) => {
      const t = acc.type?.toLowerCase();
      if (counts[t] !== undefined) counts[t]++;
    });
    return counts;
  }, [trialBalance?.accounts]);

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

  const fetchAllData = useCallback(async () => {
    if (!session?.accessToken) return;

    try {
      setLoading(true);
      const headers = { Authorization: `Bearer ${session.accessToken}` };
      const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL;

      const [tbRes, plRes, bsRes] = await Promise.all([
        axios.get(`${baseUrl}/accounting/reports/trial-balance`, { headers }),
        axios.get(`${baseUrl}/accounting/reports/profit-loss`, { headers }),
        axios.get(`${baseUrl}/accounting/reports/balance-sheet`, { headers }),
      ]);

      const tbRaw = tbRes.data?.data || {};
      const tbAccounts = (tbRaw.rows || []).map((r) => ({
        id: r.account_id,
        code: r.code,
        name: r.name,
        type: r.type,
        opening_balance: Number(r.opening_balance || 0),
        debit: Number(r.debit || 0),
        credit: Number(r.credit || 0),
        closing_balance: Number(r.closing_balance || 0),
      }));
      setTrialBalance({
        accounts: tbAccounts,
        summary: {
          totalDebit: Number(tbRaw.totals?.debit || 0),
          totalCredit: Number(tbRaw.totals?.credit || 0),
        },
      });

      const plRaw = plRes.data?.data || {};
      const plRevenue = Number(plRaw.totals?.revenue || 0);
      const plAllExpenses = Number(plRaw.totals?.expenses || 0);
      const cogsAmount = (plRaw.expenses || [])
        .filter(
          (e) =>
            e.code === "5000" ||
            e.name?.toLowerCase().includes("cost of goods"),
        )
        .reduce((sum, e) => sum + Number(e.amount || 0), 0);
      const operatingExpenses = Math.max(0, plAllExpenses - cogsAmount);
      const grossProfit = plRevenue - cogsAmount;
      const netProfit = Number(
        plRaw.totals?.net_profit ?? plRevenue - plAllExpenses,
      );
      setPandL({
        revenue: plRevenue,
        cogs: cogsAmount,
        grossProfit,
        expenses: operatingExpenses,
        netProfit,
        margin: plRevenue > 0 ? (netProfit / plRevenue) * 100 : 0,
      });

      const bsRaw = bsRes.data?.data || {};
      const mapAccounts = (list, prefix) =>
        (list || []).map((item, idx) => ({
          id: item.account_id || `${prefix}_${item.code || idx}`,
          code: item.code,
          name: item.name,
          balance: Number(item.amount || 0),
        }));
      const assetAccounts = mapAccounts(bsRaw.assets, "asset");
      const liabilityAccounts = mapAccounts(bsRaw.liabilities, "liab");
      const equityAccounts = mapAccounts(bsRaw.equity, "eq");
      const totalAssets = Number(bsRaw.totals?.assets || 0);
      const totalLiabilities = Number(bsRaw.totals?.liabilities || 0);
      const totalEquity = Number(bsRaw.totals?.equity || 0);
      const retainedEarnings = Number(bsRaw.totals?.retained_earnings || 0);

      setCapital({
        sections: {
          assets: assetAccounts.length
            ? [
                {
                  key: "current_assets",
                  label: "Assets",
                  total: totalAssets,
                  accounts: assetAccounts,
                },
              ]
            : [],
          liabilities: liabilityAccounts.length
            ? [
                {
                  key: "current_liabilities",
                  label: "Liabilities",
                  total: totalLiabilities,
                  accounts: liabilityAccounts,
                },
              ]
            : [],
          equity: equityAccounts.length
            ? [
                {
                  key: "equity",
                  label: "Equity",
                  total: totalEquity,
                  accounts: equityAccounts,
                },
              ]
            : [],
        },
        retainedEarnings: {
          revenue: Number(bsRaw.profit_and_loss?.revenue || plRevenue),
          expenses: Number(bsRaw.profit_and_loss?.expenses || plAllExpenses),
          netProfit: retainedEarnings,
        },
        summary: {
          totalAssets,
          totalLiabilities,
          totalEquity,
          netWorth: totalEquity + retainedEarnings,
          totalLiabilitiesAndEquity: Number(
            bsRaw.totals?.liabilities_and_equity ||
              totalLiabilities + totalEquity + retainedEarnings,
          ),
        },
      });
    } catch (error) {
      console.error("Error fetching financial reports:", error);
      toast.error("Failed to load journal-backed financial reports");
    } finally {
      setLoading(false);
    }
  }, [session?.accessToken]);

  // Balance Sheet Computed Metrics & Filtered Rows
  const currentAssets = useMemo(() => {
    return (capital?.sections?.assets || [])
      .filter((s) => s.key !== "non_current_assets")
      .reduce((sum, s) => sum + (Number(s.total) || 0), 0);
  }, [capital]);

  const currentLiabilities = useMemo(() => {
    return (capital?.sections?.liabilities || [])
      .filter((s) => s.key !== "non_current_liabilities")
      .reduce((sum, s) => sum + (Number(s.total) || 0), 0);
  }, [capital]);

  const _workingCapital = useMemo(
    () => currentAssets - currentLiabilities,
    [currentAssets, currentLiabilities],
  );

  const bsStatementRows = useMemo(() => {
    if (!capital || !capital.summary) return [];
    return buildStatementRows(capital);
  }, [capital]);

  const filteredBsRows = useMemo(() => {
    if (!bsStatementRows || bsStatementRows.length === 0) return [];

    let activeSection = "all";
    const result = [];
    const search = bsSearch.toLowerCase().trim();

    for (let i = 0; i < bsStatementRows.length; i++) {
      const row = bsStatementRows[i];

      if (row.type === "section") {
        if (row.key.includes("assets")) activeSection = "assets";
        else if (row.key.includes("liabilities")) activeSection = "liabilities";
        else if (row.key.includes("equity")) activeSection = "equity";
      }

      // Section tab filter
      if (bsFilterSection !== "all") {
        if (bsFilterSection !== activeSection) {
          continue;
        }
      }

      // Hide zero balances for account lines
      if (bsHideZeroBalances && row.type === "line") {
        if (Math.abs(Number(row.value) || 0) < 0.001) {
          continue;
        }
      }

      // Search filter
      if (search) {
        if (row.type === "line") {
          const matches =
            row.label?.toLowerCase().includes(search) ||
            String(row.code || "").includes(search);
          if (!matches) continue;
        } else if (row.type === "item") {
          const matches = row.label?.toLowerCase().includes(search);
          if (!matches) continue;
        } else if (row.type === "subtotal" || row.type === "group") {
          continue;
        }
      }

      result.push({ ...row, sectionContext: activeSection });
    }

    return result;
  }, [bsStatementRows, bsFilterSection, bsHideZeroBalances, bsSearch]);

  const handleExportBSCSV = useCallback(() => {
    if (!capital || !capital.summary) {
      toast.error("No Balance Sheet data to export");
      return;
    }
    const exportRows = buildExportRows(capital);
    const headers = [
      "Section",
      "Account Name",
      "Account Code",
      `Amount (${currencySymbol})`,
    ];
    const rows = exportRows.map((r) => [
      `"${(r.Section || "").replace(/"/g, '""')}"`,
      `"${(r.Account || "").replace(/"/g, '""')}"`,
      `"${(r.Code || "").replace(/"/g, '""')}"`,
      (parseFloat(r.Amount) || 0).toFixed(2),
    ]);
    const csvContent = [
      headers.join(","),
      ...rows.map((r) => r.join(",")),
    ].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute(
      "download",
      `Balance_Sheet_${format(new Date(), "yyyyMMdd")}.csv`,
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("Balance Sheet statement exported to CSV");
  }, [capital, currencySymbol]);

  useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  // react-to-print hooks
  const handlePrintTB = useReactToPrint({
    contentRef: tbRef,
    documentTitle: `Trial_Balance_${format(new Date(), "yyyyMMdd")}`,
  });

  const handlePrintPL = useReactToPrint({
    contentRef: plRef,
    documentTitle: `Profit_And_Loss_${format(new Date(), "yyyyMMdd")}`,
  });

  const handlePrintBS = useReactToPrint({
    contentRef: bsRef,
    documentTitle: `Balance_Sheet_${format(new Date(), "yyyyMMdd")}`,
  });

  const hasAccess =
    hasPermission("finance:view") || hasPermission("finance:manage");

  if (isLoaded && !hasAccess) {
    return <AccessDenied isAccessDenied={true} />;
  }

  if (loading) {
    return (
      <div className="space-y-6 animate-in fade-in duration-300 pb-12 font-sans">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Skeleton className="h-10 w-10 rounded-md" />
            <div className="space-y-2">
              <Skeleton className="h-6 w-48" />
              <Skeleton className="h-4 w-64" />
            </div>
          </div>
          <Skeleton className="h-9 w-24" />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <Card key={i} className="shadow-xs border-border">
              <CardContent className="p-6 flex items-center gap-4">
                <Skeleton className="h-11 w-11 rounded-lg" />
                <div className="space-y-2 flex-1">
                  <Skeleton className="h-3 w-20" />
                  <Skeleton className="h-6 w-32" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="mt-8 space-y-4">
          <Skeleton className="h-10 w-[350px]" />
          <Card className="shadow-xs border-border">
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-border py-5 px-6">
              <div className="space-y-2 mb-4 sm:mb-0">
                <Skeleton className="h-6 w-56" />
                <Skeleton className="h-4 w-72" />
              </div>
              <div className="flex items-center gap-2">
                <Skeleton className="h-8 w-28" />
                <Skeleton className="h-8 w-32" />
              </div>
            </CardHeader>
            <CardContent className="p-6">
              <div className="space-y-3">
                {[...Array(6)].map((_, i) => (
                  <Skeleton key={i} className="h-10 w-full rounded-md" />
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-300 pb-12 font-sans">
      {/* PAGE HEADER: Fluid width, clean CRM layout */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 print:hidden">
        <PageHeader title="Financial Reports" icon={BarChart3} />
      </div>

      {/* KPI METRICS GRID */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 print:hidden">
        <div className="bg-card rounded-xl p-5 border border-border/80 shadow-xs flex items-center gap-4 hover:border-emerald-500/30 transition-all">
          <div className="p-3 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
            <TrendingUp className="w-5 h-5 shadow-sm" />
          </div>
          <div className="flex flex-col min-w-0">
            <p className="text-[12px] font-medium text-muted-foreground">
              Net Revenue
            </p>
            <h3 className="text-2xl font-bold font-sans text-foreground tabular-nums truncate">
              {currencySymbol}{" "}
              {parseFloat(pandL.revenue || 0).toLocaleString(undefined, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </h3>
          </div>
        </div>

        <div className="bg-card rounded-xl p-5 border border-border/80 shadow-xs flex items-center gap-4 hover:border-amber-500/30 transition-all">
          <div className="p-3 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
            <ArrowUpRight className="w-5 h-5 shadow-sm" />
          </div>
          <div className="flex flex-col min-w-0">
            <p className="text-[12px] font-medium text-muted-foreground">
              Total Expenses
            </p>
            <h3 className="text-2xl font-bold font-sans text-foreground tabular-nums truncate">
              {currencySymbol}{" "}
              {parseFloat(pandL.expenses || 0).toLocaleString(undefined, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </h3>
          </div>
        </div>

        <div className="bg-card rounded-xl p-5 border border-border/80 shadow-xs flex items-center gap-4 hover:border-emerald-500/30 transition-all">
          <div
            className={cn(
              "p-3 rounded-xl border",
              (pandL.netProfit || 0) >= 0
                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
                : "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20",
            )}
          >
            <Activity className="w-5 h-5 shadow-sm" />
          </div>
          <div className="flex flex-col min-w-0">
            <p className="text-[12px] font-medium text-muted-foreground">
              Net Profit
            </p>
            <h3
              className={cn(
                "text-2xl font-bold font-sans tabular-nums truncate",
                (pandL.netProfit || 0) >= 0
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-rose-600",
              )}
            >
              {currencySymbol}{" "}
              {parseFloat(pandL.netProfit || 0).toLocaleString(undefined, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </h3>
          </div>
        </div>

        <div className="bg-card rounded-xl p-5 border border-border/80 shadow-xs flex items-center gap-4 hover:border-blue-500/30 transition-all">
          <div className="p-3 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
            <Landmark className="w-5 h-5 shadow-sm" />
          </div>
          <div className="flex flex-col min-w-0">
            <p className="text-[12px] font-medium text-muted-foreground">
              Business Net Worth
            </p>
            <h3 className="text-2xl font-bold font-sans text-foreground tabular-nums truncate">
              {currencySymbol}{" "}
              {parseFloat(capital.summary?.netWorth || 0).toLocaleString(
                undefined,
                { minimumFractionDigits: 2, maximumFractionDigits: 2 },
              )}
            </h3>
          </div>
        </div>
      </div>

      {/* TAB NAVIGATION & CONTENT */}
      <Tabs
        value={activeTab}
        onValueChange={handleTabChange}
        className="w-full print:hidden flex flex-col"
      >
        <div className="border-b border-border mb-6">
          <TabsList className="bg-transparent h-10 w-full justify-start p-0 border-b-0 space-x-1">
            <TabsTrigger
              value="trial-balance"
              className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-emerald-500 data-[state=active]:text-emerald-600 rounded-none font-medium text-[13px] h-full px-4 transition-all"
            >
              Trial Balance
            </TabsTrigger>
            <TabsTrigger
              value="profit-loss"
              className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-emerald-500 data-[state=active]:text-emerald-600 rounded-none font-medium text-[13px] h-full px-4 transition-all"
            >
              Profit & Loss
            </TabsTrigger>
            <TabsTrigger
              value="balance-sheet"
              className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-emerald-500 data-[state=active]:text-emerald-600 rounded-none font-medium text-[13px] h-full px-4 transition-all"
            >
              Balance Sheet
            </TabsTrigger>
          </TabsList>
        </div>

        {/* 1. TRIAL BALANCE TAB */}
        <TabsContent
          value="trial-balance"
          className="mt-0 focus-visible:ring-0"
        >
          <Card className="shadow-xs border-border overflow-hidden">
            <div className="px-6 py-5 border-b border-border bg-background flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <CardTitle className="text-lg font-bold tracking-tight">
                    Statement of Trial Balance
                  </CardTitle>
                  {isTbBalanced ? (
                    <Badge
                      variant="outline"
                      className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20 font-medium text-[11px] flex items-center gap-1.5 py-0.5"
                    >
                      <ShieldCheck className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>Books in Balance (Debit = Credit)</span>
                    </Badge>
                  ) : (
                    <Badge
                      variant="outline"
                      className="bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/20 font-medium text-[11px] flex items-center gap-1.5 py-0.5"
                    >
                      <AlertCircle className="size-3.5 text-rose-600" />
                      <span>
                        Out of Balance by {currencySymbol}{" "}
                        {tbDifference.toLocaleString(undefined, {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </span>
                    </Badge>
                  )}
                </div>
                <CardDescription className="text-xs text-muted-foreground mt-1">
                  Comprehensive ledger balances as of{" "}
                  {format(new Date(), "dd MMM yyyy")}. Click any row to drill
                  down into underlying journal transactions.
                </CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 font-medium shadow-xs w-full sm:w-auto bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20 hover:bg-emerald-500/20 cursor-pointer"
                  onClick={() => {
                    setPreviewType("tb");
                    setPreviewOpen(true);
                  }}
                >
                  <Eye className="mr-2 h-3.5 w-3.5" />
                  Print Preview
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 font-medium shadow-xs w-full sm:w-auto cursor-pointer"
                  onClick={handlePrintTB}
                >
                  <Printer className="mr-2 h-3.5 w-3.5" />
                  Print Statement
                </Button>
              </div>
            </div>

            {/* Search, Filter, and Zero-Balance Toolbar */}
            <div className="px-6 py-3 border-b border-border bg-muted/20 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-sm">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
                <Input
                  placeholder="Search by account name or code..."
                  value={tbSearch}
                  onChange={(e) => setTbSearch(e.target.value)}
                  className="h-8 text-xs pl-8.5 bg-background border-border"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex flex-wrap items-center gap-1">
                  {[
                    "all",
                    "asset",
                    "liability",
                    "equity",
                    "revenue",
                    "expense",
                  ].map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setTbTypeFilter(cat)}
                      className={cn(
                        "px-2.5 py-1 rounded-md text-[11px] font-medium transition-all capitalize cursor-pointer",
                        tbTypeFilter === cat
                          ? "bg-emerald-600 text-white font-semibold shadow-2xs"
                          : "bg-background text-muted-foreground hover:text-foreground border border-border/70",
                      )}
                    >
                      {cat === "all" ? "All" : cat}
                      <span className="ml-1 opacity-75 text-[10px]">
                        ({tbCategoryCounts[cat] || 0})
                      </span>
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setHideZeroBalances(!hideZeroBalances)}
                  className={cn(
                    "h-7 px-2.5 rounded-md text-[11px] font-medium transition-all border cursor-pointer",
                    hideZeroBalances
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 font-semibold"
                      : "bg-background text-muted-foreground hover:text-foreground border-border/70",
                  )}
                >
                  {hideZeroBalances
                    ? "✓ Hiding Zero Balances"
                    : "Hide Zero Balances"}
                </button>
              </div>
            </div>

            <CardContent className="p-0 overflow-x-auto">
              <Table>
                <TableHeader className="bg-muted/30">
                  <TableRow className="hover:bg-transparent border-border">
                    <TableHead className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground h-10 px-6">
                      Account Details
                    </TableHead>
                    <TableHead className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground h-10 px-6">
                      Classification
                    </TableHead>
                    <TableHead className="text-right text-[11px] font-semibold uppercase tracking-wider text-muted-foreground h-10 px-6">
                      Debit ({currencySymbol})
                    </TableHead>
                    <TableHead className="text-right text-[11px] font-semibold uppercase tracking-wider text-muted-foreground h-10 px-6">
                      Credit ({currencySymbol})
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredTbAccounts.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={4}
                        className="text-center py-12 text-muted-foreground text-xs"
                      >
                        No accounts found matching your filter criteria.
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredTbAccounts.map((acc) => (
                      <TableRow
                        key={acc.id}
                        onClick={() => handleDrillDown(acc)}
                        className="transition-colors hover:bg-muted/50 cursor-pointer group"
                        title="Click to drill down into ledger transactions"
                      >
                        <TableCell className="py-3 px-6">
                          <div className="flex items-center gap-2">
                            <div className="flex flex-col">
                              <span className="font-medium text-foreground group-hover:text-emerald-600 transition-colors flex items-center gap-1.5">
                                {acc.name}
                                <ExternalLink className="size-3 opacity-0 group-hover:opacity-100 transition-opacity text-emerald-600" />
                              </span>
                              <span className="text-xs text-muted-foreground font-mono">
                                {acc.code}
                              </span>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="py-3 px-6 border-border">
                          <Badge
                            variant="outline"
                            className={cn(
                              "capitalize text-[11px] font-medium border",
                              getAccountTypeBadge(acc.type),
                            )}
                          >
                            {acc.type}
                          </Badge>
                        </TableCell>
                        <TableCell className="py-3 px-6 text-right font-medium tabular-nums font-sans text-foreground">
                          {acc.debit > 0
                            ? acc.debit.toLocaleString(undefined, {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              })
                            : "-"}
                        </TableCell>
                        <TableCell className="py-3 px-6 text-right font-medium tabular-nums font-sans text-emerald-600">
                          {acc.credit > 0
                            ? acc.credit.toLocaleString(undefined, {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              })
                            : "-"}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                  <TableRow className="bg-muted/40 font-semibold border-t-2 border-border hover:bg-muted/40">
                    <TableCell
                      colSpan={2}
                      className="py-4 px-6 text-foreground"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-sm">
                          Consolidated Statement Totals
                        </span>
                        <span className="text-xs text-muted-foreground font-normal">
                          Showing {filteredTbAccounts.length} of{" "}
                          {trialBalance.accounts?.length || 0} accounts
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="py-4 px-6 text-right tabular-nums font-sans font-bold text-base text-foreground">
                      {trialBalance.summary.totalDebit.toLocaleString(
                        undefined,
                        { minimumFractionDigits: 2, maximumFractionDigits: 2 },
                      )}
                    </TableCell>
                    <TableCell className="py-4 px-6 text-right tabular-nums font-sans font-bold text-base text-emerald-600">
                      {trialBalance.summary.totalCredit.toLocaleString(
                        undefined,
                        { minimumFractionDigits: 2, maximumFractionDigits: 2 },
                      )}
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 2. PROFIT & LOSS TAB */}
        <TabsContent value="profit-loss" className="mt-0 focus-visible:ring-0">
          <Card className="shadow-xs border-border overflow-hidden focus-visible:ring-0">
            <div className="px-6 py-5 border-b border-border bg-background flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <CardTitle className="text-lg font-bold tracking-tight">
                  Income Statement (Profit & Loss)
                </CardTitle>
                <CardDescription className="text-sm">
                  Earnings and efficiency metrics for the current period.
                </CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 font-medium shadow-xs w-full sm:w-auto bg-emerald-50 text-emerald-600 border-emerald-200 hover:bg-emerald-100"
                  onClick={() => {
                    setPreviewType("pl");
                    setPreviewOpen(true);
                  }}
                >
                  <Eye className="mr-2 h-3.5 w-3.5" />
                  Print Preview
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 font-medium shadow-xs w-full sm:w-auto"
                  onClick={handlePrintPL}
                >
                  <Printer className="mr-2 h-3.5 w-3.5" />
                  Print Income Statement
                </Button>
              </div>
            </div>
            <CardContent className="p-0">
              <div className="divide-y divide-border">
                <div className="flex justify-between items-center px-6 py-4">
                  <span className="text-sm font-medium text-muted-foreground">
                    Gross Sales Revenue
                  </span>
                  <span className="text-lg font-bold tabular-nums text-foreground">
                    {pandL.revenue.toLocaleString(undefined, {
                      minimumFractionDigits: 2,
                    })}
                  </span>
                </div>
                {pandL.sourceBreakdown && (
                  <div className="px-6 pb-4 pt-0 flex flex-col gap-1.5 bg-background">
                    <div className="flex justify-between items-center text-[13px]">
                      <span className="text-muted-foreground ml-4">
                        ↳ In-Store (POS) Sales
                      </span>
                      <span className="font-medium text-muted-foreground tabular-nums">
                        {pandL.sourceBreakdown.pos.revenue.toLocaleString(
                          undefined,
                          { minimumFractionDigits: 2 },
                        )}
                      </span>
                    </div>
                    <div className="flex justify-between items-center text-[13px]">
                      <span className="text-muted-foreground ml-4">
                        ↳ Shopify (Online) Sales
                      </span>
                      <span className="font-medium text-indigo-600 dark:text-indigo-400 tabular-nums">
                        {pandL.sourceBreakdown.shopify.revenue.toLocaleString(
                          undefined,
                          { minimumFractionDigits: 2 },
                        )}
                      </span>
                    </div>
                  </div>
                )}
                <div className="flex justify-between items-center px-6 py-4 text-red-600">
                  <span className="text-sm font-medium">
                    (Less) Cost of Goods Sold
                  </span>
                  <span className="text-base font-semibold tabular-nums">
                    (
                    {pandL.cogs.toLocaleString(undefined, {
                      minimumFractionDigits: 2,
                    })}
                    )
                  </span>
                </div>
                <div className="flex justify-between items-center px-6 py-5 bg-muted/20 border-y border-border">
                  <span className="text-sm font-bold text-foreground">
                    Gross Trading Profit
                  </span>
                  <span className="text-lg font-bold tabular-nums text-foreground">
                    {pandL.grossProfit.toLocaleString(undefined, {
                      minimumFractionDigits: 2,
                    })}
                  </span>
                </div>
                {pandL.sourceBreakdown && (
                  <div className="px-6 py-3 flex flex-col gap-1.5 border-b border-border bg-muted/5">
                    <div className="flex justify-between items-center text-[13px]">
                      <span className="text-muted-foreground ml-4">
                        ↳ POS Profit Contribution
                      </span>
                      <span className="font-medium text-muted-foreground tabular-nums">
                        {pandL.sourceBreakdown.pos.grossProfit.toLocaleString(
                          undefined,
                          { minimumFractionDigits: 2 },
                        )}
                      </span>
                    </div>
                    <div className="flex justify-between items-center text-[13px]">
                      <span className="text-muted-foreground ml-4">
                        ↳ Shopify Profit Contribution
                      </span>
                      <span className="font-medium text-indigo-600 dark:text-indigo-400 tabular-nums">
                        {pandL.sourceBreakdown.shopify.grossProfit.toLocaleString(
                          undefined,
                          { minimumFractionDigits: 2 },
                        )}
                      </span>
                    </div>
                  </div>
                )}
                <div className="flex justify-between items-center px-6 py-4 text-red-600">
                  <span className="text-sm font-medium">
                    (Less) Operating Expenses
                  </span>
                  <span className="text-base font-semibold tabular-nums">
                    (
                    {pandL.expenses.toLocaleString(undefined, {
                      minimumFractionDigits: 2,
                    })}
                    )
                  </span>
                </div>
                <div className="flex justify-between items-center px-6 py-6 bg-emerald-50/30 dark:bg-emerald-500/5 border-t border-border">
                  <span className="text-base font-bold text-emerald-800 dark:text-emerald-400">
                    Net Profit / Loss
                  </span>
                  <span className="text-2xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                    <span className="text-sm font-medium opacity-70 mr-1">
                      {currencySymbol}
                    </span>
                    {pandL.netProfit >= 0 ? "" : "-"}
                    {Math.abs(pandL.netProfit).toLocaleString(undefined, {
                      minimumFractionDigits: 2,
                    })}
                  </span>
                </div>
              </div>

              {/* Inner Metrics Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-border border-t border-border">
                <div className="bg-background p-6 flex flex-col items-center justify-center text-center">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground mb-1">
                    Gross Margin
                  </p>
                  <p className="text-lg font-bold text-foreground">
                    {((pandL.grossProfit / pandL.revenue) * 100 || 0).toFixed(
                      1,
                    )}
                    %
                  </p>
                </div>
                <div className="bg-background p-6 flex flex-col items-center justify-center text-center">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground mb-1">
                    Net Margin
                  </p>
                  <p className="text-lg font-bold text-foreground">
                    {pandL.margin.toFixed(1)}%
                  </p>
                </div>
                <div className="bg-background p-6 flex flex-col items-center justify-center text-center">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground mb-1">
                    Efficiency Ratio
                  </p>
                  <p className="text-lg font-bold text-foreground">
                    {((pandL.expenses / pandL.revenue) * 100 || 0).toFixed(1)}%
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 3. BALANCE SHEET TAB */}
        <TabsContent
          value="balance-sheet"
          className="mt-0 focus-visible:ring-0"
        >
          <Card className="shadow-xs border-border overflow-hidden">
            {/* Header: Clean, professional, exactly matching Trial Balance */}
            <div className="px-6 py-5 border-b border-border bg-background flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <CardTitle className="text-lg font-bold tracking-tight">
                    Statement of Financial Position
                  </CardTitle>
                  {(capital?.summary?.isBalanced ??
                  Math.abs(Number(capital?.summary?.difference || 0)) <
                    0.01) ? (
                    <Badge
                      variant="outline"
                      className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20 font-medium text-[11px] flex items-center gap-1.5 py-0.5"
                    >
                      <ShieldCheck className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>
                        Books in Balance (Assets = Liabilities + Equity)
                      </span>
                    </Badge>
                  ) : (
                    <Badge
                      variant="outline"
                      className="bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/20 font-medium text-[11px] flex items-center gap-1.5 py-0.5"
                    >
                      <AlertCircle className="size-3.5 text-rose-600" />
                      <span>
                        Out of Balance by {currencySymbol}{" "}
                        {Math.abs(
                          Number(capital?.summary?.difference || 0),
                        ).toLocaleString(undefined, {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </span>
                    </Badge>
                  )}
                </div>
                <CardDescription className="text-xs text-muted-foreground mt-1">
                  Classified ledger balances as of{" "}
                  {format(new Date(), "dd MMM yyyy")}. Click any row to drill
                  down into underlying journal transactions.
                </CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 font-medium shadow-xs w-full sm:w-auto cursor-pointer"
                  onClick={() => {
                    setPreviewType("bs");
                    setPreviewOpen(true);
                  }}
                >
                  <Eye className="mr-2 h-3.5 w-3.5" />
                  Print Preview
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 font-medium shadow-xs w-full sm:w-auto cursor-pointer"
                  onClick={handlePrintBS}
                >
                  <Printer className="mr-2 h-3.5 w-3.5" />
                  Print Position
                </Button>
              </div>
            </div>

            {/* Search, Filter, and Zero-Balance Toolbar (identical to Trial Balance) */}
            <div className="px-6 py-3 border-b border-border bg-muted/20 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-sm">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
                <Input
                  placeholder="Search by account name or code..."
                  value={bsSearch}
                  onChange={(e) => setBsSearch(e.target.value)}
                  className="h-8 text-xs pl-8.5 bg-background border-border"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1 bg-background p-0.5 rounded-lg border border-border text-xs">
                  {[
                    { id: "all", label: "All" },
                    { id: "assets", label: "Assets" },
                    { id: "liabilities", label: "Liabilities" },
                    { id: "equity", label: "Equity" },
                  ].map((sec) => (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => setBsFilterSection(sec.id)}
                      className={cn(
                        "px-2.5 py-1 rounded-md text-[11px] font-medium transition-all capitalize cursor-pointer",
                        bsFilterSection === sec.id
                          ? "bg-emerald-600 text-white font-semibold shadow-2xs"
                          : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {sec.label}
                    </button>
                  ))}
                </div>

                <Button
                  variant={bsHideZeroBalances ? "secondary" : "outline"}
                  size="sm"
                  onClick={() => setBsHideZeroBalances(!bsHideZeroBalances)}
                  className={cn(
                    "h-8 text-xs font-medium border-border transition-colors cursor-pointer",
                    bsHideZeroBalances &&
                      "bg-muted text-foreground border-border font-semibold",
                  )}
                >
                  Hide Zero Balances
                </Button>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleExportBSCSV}
                  className="h-8 text-xs font-medium gap-1.5 bg-background shadow-xs hover:bg-muted cursor-pointer"
                  title="Download CSV statement"
                >
                  <Download className="size-3.5" />
                  <span>Export CSV</span>
                </Button>
              </div>
            </div>

            {/* Financial Position Table */}
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40 hover:bg-muted/40 border-b border-border">
                    <TableHead className="py-2.5 px-6 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Account Details & Section
                    </TableHead>
                    <TableHead className="py-2.5 px-4 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Code
                    </TableHead>
                    <TableHead className="py-2.5 px-4 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Classification
                    </TableHead>
                    <TableHead className="py-2.5 px-6 text-right text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Amount ({currencySymbol})
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredBsRows.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center py-16">
                        <Scale className="size-8 mx-auto text-muted-foreground/30 mb-2" />
                        <p className="text-sm font-semibold text-foreground">
                          No Balance Sheet Accounts Found
                        </p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {bsSearch
                            ? "No accounts match your search filter."
                            : "There are no posted balance sheet accounts."}
                        </p>
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredBsRows.map((row) => {
                      if (row.type === "section") {
                        const isAssets = row.key.includes("assets");
                        const isLiab = row.key.includes("liabilities");
                        return (
                          <TableRow
                            key={row.key}
                            className="bg-muted/60 hover:bg-muted/60 border-y border-border"
                          >
                            <TableCell
                              colSpan={4}
                              className="py-2.5 px-6 font-bold text-xs tracking-wider uppercase text-foreground"
                            >
                              <div className="flex items-center gap-2">
                                <span
                                  className={cn(
                                    "size-2 rounded-full",
                                    isAssets
                                      ? "bg-blue-500"
                                      : isLiab
                                        ? "bg-amber-500"
                                        : "bg-purple-500",
                                  )}
                                />
                                <span>{row.label}</span>
                              </div>
                            </TableCell>
                          </TableRow>
                        );
                      }

                      if (row.type === "group") {
                        return (
                          <TableRow
                            key={row.key}
                            className="bg-muted/20 hover:bg-muted/20 border-b border-border/40"
                          >
                            <TableCell
                              colSpan={4}
                              className="py-2 px-6 font-semibold text-xs text-muted-foreground pl-8"
                            >
                              ↳ {row.label}
                            </TableCell>
                          </TableRow>
                        );
                      }

                      if (row.type === "line") {
                        const amt = asNumber(row.value);
                        return (
                          <TableRow
                            key={row.key}
                            onClick={() =>
                              row.account && handleDrillDown(row.account)
                            }
                            className="transition-colors hover:bg-muted/50 cursor-pointer group border-border/40"
                            title="Click to drill down into underlying ledger transactions"
                          >
                            <TableCell className="py-2.5 px-6 pl-10">
                              <div className="flex items-center gap-2">
                                <span className="font-medium text-xs text-foreground group-hover:text-emerald-600 transition-colors flex items-center gap-1.5">
                                  {row.label}
                                  <ExternalLink className="size-3 opacity-0 group-hover:opacity-100 transition-opacity text-emerald-600" />
                                </span>
                              </div>
                            </TableCell>
                            <TableCell className="py-2.5 px-4 font-mono text-xs text-muted-foreground">
                              {row.code || "—"}
                            </TableCell>
                            <TableCell className="py-2.5 px-4 border-border">
                              <Badge
                                variant="outline"
                                className={cn(
                                  "capitalize text-[10px] font-medium border",
                                  getAccountTypeBadge(
                                    row.account?.type || row.sectionContext,
                                  ),
                                )}
                              >
                                {row.account?.type || row.sectionContext}
                              </Badge>
                            </TableCell>
                            <TableCell className="py-2.5 px-6 text-right font-sans font-semibold text-xs tabular-nums text-foreground">
                              {amt !== 0 ? (
                                amt.toLocaleString(undefined, {
                                  minimumFractionDigits: 2,
                                  maximumFractionDigits: 2,
                                })
                              ) : (
                                <span className="text-muted-foreground font-normal">
                                  —
                                </span>
                              )}
                            </TableCell>
                          </TableRow>
                        );
                      }

                      if (row.type === "item") {
                        // Retained Earnings item
                        const amt = asNumber(row.value);
                        return (
                          <TableRow
                            key={row.key}
                            onClick={() => handleTabChange("profit-loss")}
                            className="transition-colors hover:bg-emerald-500/5 cursor-pointer group bg-muted/10 border-border/50"
                            title="Click to view the Income Statement (P&L) breakdown"
                          >
                            <TableCell className="py-2.5 px-6 pl-10">
                              <div className="flex items-center gap-2">
                                <div className="flex flex-col">
                                  <span className="font-medium text-xs text-foreground group-hover:text-emerald-600 transition-colors flex items-center gap-1.5">
                                    {row.label}
                                    <ExternalLink className="size-3 opacity-0 group-hover:opacity-100 transition-opacity text-emerald-600" />
                                  </span>
                                  <span className="text-[10px] text-muted-foreground">
                                    {row.hint ||
                                      "Accumulated net profit to date"}
                                  </span>
                                </div>
                              </div>
                            </TableCell>
                            <TableCell className="py-2.5 px-4 font-mono text-[11px] text-muted-foreground italic">
                              Auto-calc
                            </TableCell>
                            <TableCell className="py-2.5 px-4">
                              <Badge
                                variant="outline"
                                className="text-[10px] font-medium border bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20"
                              >
                                Equity Reserve
                              </Badge>
                            </TableCell>
                            <TableCell className="py-2.5 px-6 text-right font-sans font-bold text-xs tabular-nums text-emerald-600 dark:text-emerald-400">
                              {amt.toLocaleString(undefined, {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              })}
                            </TableCell>
                          </TableRow>
                        );
                      }

                      if (row.type === "subtotal") {
                        return (
                          <TableRow
                            key={row.key}
                            className="bg-muted/10 hover:bg-muted/10 border-t border-border font-medium"
                          >
                            <TableCell
                              colSpan={3}
                              className="py-2.5 px-6 text-xs text-muted-foreground italic pl-8"
                            >
                              {row.label}
                            </TableCell>
                            <TableCell className="py-2.5 px-6 text-right font-sans font-semibold text-xs tabular-nums text-foreground">
                              {asNumber(row.value).toLocaleString(undefined, {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              })}
                            </TableCell>
                          </TableRow>
                        );
                      }

                      if (row.type === "total") {
                        const isTotalAssets = row.key === "total-assets";
                        return (
                          <TableRow
                            key={row.key}
                            className={cn(
                              "font-bold border-y-2 border-border transition-colors",
                              isTotalAssets
                                ? "bg-blue-500/5 hover:bg-blue-500/5"
                                : "bg-emerald-500/5 hover:bg-emerald-500/5",
                            )}
                          >
                            <TableCell
                              colSpan={3}
                              className="py-3 px-6 text-sm text-foreground"
                            >
                              <div className="flex items-center justify-between">
                                <span className="font-bold uppercase tracking-wider">
                                  {row.label}
                                </span>
                                <span className="text-[11px] text-muted-foreground font-normal">
                                  {isTotalAssets
                                    ? "Resources & Economic Value"
                                    : "Consolidated Funding & Claims"}
                                </span>
                              </div>
                            </TableCell>
                            <TableCell className="py-3 px-6 text-right font-sans font-bold text-base tabular-nums text-foreground">
                              {currencySymbol}{" "}
                              {asNumber(row.value).toLocaleString(undefined, {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              })}
                            </TableCell>
                          </TableRow>
                        );
                      }

                      return null;
                    })
                  )}
                </TableBody>
              </Table>

              {/* Retained Earnings Reconciliation Explanatory Banner */}
              <div className="p-4 sm:p-5 border-t border-border bg-muted/10">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className="p-2 bg-emerald-500/10 rounded-lg text-emerald-600 border border-emerald-500/20 shrink-0">
                      <Info className="size-4" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                        Retained Earnings Reconciliation
                        <span className="text-[10px] font-normal text-muted-foreground">
                          (Double-Entry Closing Bridge)
                        </span>
                      </p>
                      <p className="text-[11px] text-muted-foreground mt-0.5 leading-relaxed">
                        Net earnings from operations are automatically bridged
                        into Balance Sheet Equity: Gross Revenue (
                        {currencySymbol}{" "}
                        {(
                          capital.retainedEarnings?.revenue || 0
                        ).toLocaleString(undefined, {
                          minimumFractionDigits: 2,
                        })}
                        ) less Expenses ({currencySymbol}{" "}
                        {(
                          capital.retainedEarnings?.expenses || 0
                        ).toLocaleString(undefined, {
                          minimumFractionDigits: 2,
                        })}
                        ) ={" "}
                        <strong className="text-foreground">
                          Net Earnings of {currencySymbol}{" "}
                          {(
                            capital.retainedEarnings?.netProfit || 0
                          ).toLocaleString(undefined, {
                            minimumFractionDigits: 2,
                          })}
                        </strong>
                        .
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleTabChange("profit-loss")}
                    className="h-8 text-xs font-medium gap-1.5 shrink-0 bg-background cursor-pointer"
                  >
                    <span>View Income Statement</span>
                    <ArrowUpRight className="size-3 text-emerald-600" />
                  </Button>
                </div>
              </div>

              {/* Health Benchmarks & Ratios Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-border border-t border-border">
                <div className="bg-background p-5 flex flex-col items-center justify-center text-center">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground mb-1">
                    Debt to Asset Ratio
                  </p>
                  <p className="text-lg font-bold text-foreground font-sans tabular-nums">
                    {(
                      (Number(capital?.summary?.totalLiabilities || 0) /
                        (Number(capital?.summary?.totalAssets || 0) || 1)) *
                      100
                    ).toFixed(1)}
                    %
                  </p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">
                    Financial leverage on assets
                  </p>
                </div>
                <div className="bg-background p-5 flex flex-col items-center justify-center text-center">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground mb-1">
                    Current Ratio
                  </p>
                  <p className="text-lg font-bold text-foreground font-sans tabular-nums">
                    {(currentAssets / (currentLiabilities || 1)).toFixed(2)}x
                  </p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">
                    Short-term liquidity health
                  </p>
                </div>
                <div className="bg-background p-5 flex flex-col items-center justify-center text-center">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground mb-1">
                    Accounting Equation
                  </p>
                  {(capital?.summary?.isBalanced ??
                  Math.abs(Number(capital?.summary?.difference || 0)) <
                    0.01) ? (
                    <div className="flex items-center gap-1.5 text-emerald-600 font-bold text-base">
                      <ShieldCheck className="size-4" />
                      <span>Balanced</span>
                    </div>
                  ) : (
                    <p className="text-base font-bold text-rose-600 font-sans tabular-nums">
                      Out by {currencySymbol}{" "}
                      {Math.abs(
                        Number(capital?.summary?.difference || 0),
                      ).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </p>
                  )}
                  <p className="text-[10px] text-muted-foreground mt-0.5">
                    Assets = Liabilities + Equity
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* DRILL-DOWN LEDGER STATEMENT SHEET */}
      <AccountLedgerSheet
        isOpen={isDrillDownOpen}
        onOpenChange={setIsDrillDownOpen}
        account={selectedAccount}
        transactions={drillDownData}
        isLoading={drillDownLoading}
        currencySymbol={currencySymbol}
      />

      {/* PRINT PREVIEW DIALOG */}
      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto p-0 border-none bg-slate-50/50 backdrop-blur-sm">
          <DialogHeader className="p-6 bg-white border-b sticky top-0 z-10 flex flex-row items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
                <ScrollText className="w-5 h-5 text-emerald-600" />
              </div>
              <div>
                <DialogTitle className="text-xl font-bold tracking-tight">
                  Print Preview
                </DialogTitle>
                <p className="text-sm text-muted-foreground">
                  Review the financial statement before printing
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 mr-6">
              <Button
                className="bg-emerald-600 hover:bg-emerald-700 text-white gap-2 shadow-md"
                onClick={() => {
                  if (previewType === "tb") handlePrintTB();
                  if (previewType === "pl") handlePrintPL();
                  if (previewType === "bs") handlePrintBS();
                }}
              >
                <Printer className="w-4 h-4" />
                Print Now
              </Button>
            </div>
          </DialogHeader>

          <div className="p-8 flex justify-center">
            <div className="w-full max-w-4xl transform scale-[0.98] origin-top transition-transform duration-300">
              {previewType === "tb" && (
                <TrialBalanceTemplate
                  isPreview={true}
                  data={trialBalance}
                  business={business}
                  userName={session?.user?.name}
                />
              )}
              {previewType === "pl" && (
                <ProfitLossTemplate
                  isPreview={true}
                  data={pandL}
                  business={business}
                  userName={session?.user?.name}
                />
              )}
              {previewType === "bs" && (
                <BalanceSheetTemplate
                  isPreview={true}
                  data={capital}
                  business={business}
                  userName={session?.user?.name}
                />
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* HIDDEN PRINT TEMPLATES - Targeted by react-to-print */}
      <div className="hidden">
        <TrialBalanceTemplate
          ref={tbRef}
          data={trialBalance}
          business={business}
          userName={session?.user?.name}
        />
        <ProfitLossTemplate
          ref={plRef}
          data={pandL}
          business={business}
          userName={session?.user?.name}
        />
        <BalanceSheetTemplate
          ref={bsRef}
          data={capital}
          business={business}
          userName={session?.user?.name}
        />
      </div>

      <style jsx global>{`
                @media print {
                    @page {
                        margin: 0;
                        size: A4;
                    }
                    body {
                        background: white !important;
                        color: black !important;
                    }
                    .page-break {
                        page-break-before: always;
                    }
                }
            `}</style>
    </div>
  );
}
