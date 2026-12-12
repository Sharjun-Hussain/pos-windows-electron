'use client';

import { useState, useEffect, useMemo } from 'react';
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { useSession } from 'next-auth/react';
import axios from 'axios';
import { AccountLedgerSheet } from '@/components/accounting/AccountLedgerSheet';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { DataActions } from "@/components/general/DataActions";
import {
  Plus,
  Search,
  Filter,
  RotateCcw,
  Landmark,
  Wallet,
  TrendingDown,
  TrendingUp,
  History,
  Pencil,
  ArrowLeftRight,
  Check,
  ChevronsUpDown,
  Loader2,
  Calendar as CalendarIcon,
  FolderDown,
  HelpCircle,
  ChevronDown,
  ChevronRight,
  Scale,
  Building,
  DollarSign,
  PieChart,
  CheckCircle2,
  Layers,
  ArrowUpRight,
  ShieldCheck,
  CheckCircle
} from 'lucide-react';
import { toast } from 'sonner';
import { parseISO } from "date-fns";
import { format } from "@/lib/date-utils";
import { Label } from "@/components/ui/label";
import { Calendar } from "@/components/ui/calendar";
import { StatusBadge } from "@/components/ui/status-badge";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { usePermission } from "@/hooks/use-permission";
import { AccessDenied } from "@/components/general/access-denied";
import { PageHeader } from "@/components/general/page-header";

// Industry Standard GAAP/IFRS Chart of Accounts Categories
const ACCOUNT_CATEGORIES = [
  {
    key: 'asset',
    title: 'Assets',
    codeRange: '1000 - 1999',
    description: 'Economic resources owned by your business (Cash, Bank, Inventory, Equipment)',
    badgeColor: 'bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/25',
    iconColor: 'text-blue-600 dark:text-blue-400',
    iconBg: 'bg-blue-500/10 border border-blue-500/20',
    headerBg: 'bg-blue-500/[0.02] dark:bg-blue-500/[0.04]',
    subtotalColor: 'text-blue-600 dark:text-blue-400',
    icon: Wallet,
    normalBalance: 'Debit',
  },
  {
    key: 'liability',
    title: 'Liabilities',
    codeRange: '2000 - 2999',
    description: 'Obligations owed to external creditors (Payables, Loans, Taxes Payable)',
    badgeColor: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25',
    iconColor: 'text-amber-600 dark:text-amber-400',
    iconBg: 'bg-amber-500/10 border border-amber-500/20',
    headerBg: 'bg-amber-500/[0.02] dark:bg-amber-500/[0.04]',
    subtotalColor: 'text-amber-600 dark:text-amber-400',
    icon: TrendingDown,
    normalBalance: 'Credit',
  },
  {
    key: 'equity',
    title: 'Equity',
    codeRange: '3000 - 3999',
    description: "Net worth and owner claims (Capital, Retained Earnings, Current Year Profit)",
    badgeColor: 'bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/25',
    iconColor: 'text-purple-600 dark:text-purple-400',
    iconBg: 'bg-purple-500/10 border border-purple-500/20',
    headerBg: 'bg-purple-500/[0.02] dark:bg-purple-500/[0.04]',
    subtotalColor: 'text-purple-600 dark:text-purple-400',
    icon: Landmark,
    normalBalance: 'Credit',
  },
  {
    key: 'revenue',
    title: 'Revenue & Income',
    codeRange: '4000 - 4999',
    description: 'Inflow of economic benefits from sales, services, and interest',
    badgeColor: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25',
    iconColor: 'text-emerald-600 dark:text-emerald-400',
    iconBg: 'bg-emerald-500/10 border border-emerald-500/20',
    headerBg: 'bg-emerald-500/[0.02] dark:bg-emerald-500/[0.04]',
    subtotalColor: 'text-emerald-600 dark:text-emerald-400',
    icon: TrendingUp,
    normalBalance: 'Credit',
  },
  {
    key: 'expense',
    title: 'Operating Expenses',
    codeRange: '5000 - 6999',
    description: 'Outflows incurred in running operations (Rent, Salaries, Utilities, Supplies)',
    badgeColor: 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/25',
    iconColor: 'text-rose-600 dark:text-rose-400',
    iconBg: 'bg-rose-500/10 border border-rose-500/20',
    headerBg: 'bg-rose-500/[0.02] dark:bg-rose-500/[0.04]',
    subtotalColor: 'text-rose-600 dark:text-rose-400',
    icon: Layers,
    normalBalance: 'Debit',
  },
];

export default function ChartOfAccountsPage() {
  const { localization } = useAppSettings();
  const currencySymbol = localization?.currency || "Rs";
  const { data: session } = useSession();
  const { hasPermission, isLoaded } = usePermission();

  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');

  // Accordion state for hierarchical categories
  const [expandedCategories, setExpandedCategories] = useState({
    asset: true,
    liability: true,
    equity: true,
    revenue: true,
    expense: true,
  });

  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isLedgerDialogOpen, setIsLedgerDialogOpen] = useState(false);
  const [isTransferDialogOpen, setIsTransferDialogOpen] = useState(false);
  const [selectedAccount, setSelectedAccount] = useState(null);
  const [ledgerData, setLedgerData] = useState([]);
  const [ledgerLoading, setLedgerLoading] = useState(false);

  const [transferData, setTransferData] = useState({
    from_account_id: '',
    to_account_id: '',
    amount: '',
    date: format(new Date(), 'yyyy-MM-dd'),
    description: '',
  });

  const [formData, setFormData] = useState({
    name: '',
    code: '',
    type: 'asset',
    balance: 0,
  });

  const [isTransferring, setIsTransferring] = useState(false);

  useEffect(() => {
    if (session) {
      fetchAccounts();
    }
  }, [session]);

  const fetchAccounts = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${process.env.NEXT_PUBLIC_API_BASE_URL}/accounts`, {
        headers: { Authorization: `Bearer ${session.accessToken}` },
      });
      setAccounts(response.data.data || []);
    } catch (error) {
      console.error('Error fetching accounts:', error);
      toast.error('Failed to fetch chart of accounts');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateAccount = async () => {
    if (!formData.name.trim() || !formData.code.trim()) {
      toast.error('Account name and code are required');
      return;
    }
    try {
      await axios.post(`${process.env.NEXT_PUBLIC_API_BASE_URL}/accounts`, formData, {
        headers: { Authorization: `Bearer ${session.accessToken}` },
      });
      toast.success('Account created successfully');
      setIsAddDialogOpen(false);
      fetchAccounts();
      setFormData({ name: '', code: '', type: 'asset', balance: 0 });
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to create account');
    }
  };

  const handleUpdateAccount = async () => {
    try {
      await axios.put(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/accounts/${selectedAccount.id}`,
        formData,
        { headers: { Authorization: `Bearer ${session.accessToken}` } }
      );
      toast.success('Account updated successfully');
      setIsEditDialogOpen(false);
      fetchAccounts();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to update account');
    }
  };

  const fetchAccountLedger = async (account) => {
    try {
      setSelectedAccount(account);
      setIsLedgerDialogOpen(true);
      setLedgerLoading(true);
      const response = await axios.get(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/accounts/${account.id}/ledger?size=500`,
        { headers: { Authorization: `Bearer ${session.accessToken}` } }
      );
      setLedgerData(response.data.data?.data || response.data.data || []);
    } catch (error) {
      console.error('Error fetching account ledger:', error);
      toast.error('Failed to fetch account ledger');
    } finally {
      setLedgerLoading(false);
    }
  };

  const handleTransfer = async () => {
    if (transferData.from_account_id === transferData.to_account_id) {
      toast.error('Source and destination accounts must be different');
      return;
    }

    try {
      setIsTransferring(true);
      await axios.post(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/accounts/transfer`,
        transferData,
        { headers: { Authorization: `Bearer ${session.accessToken}` } }
      );
      toast.success('Funds transferred successfully');
      setIsTransferDialogOpen(false);
      fetchAccounts();
      setTransferData({
        from_account_id: '',
        to_account_id: '',
        amount: '',
        date: format(new Date(), 'yyyy-MM-dd'),
        description: '',
      });
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to transfer funds');
    } finally {
      setIsTransferring(false);
    }
  };

  const toggleCategory = (key) => {
    setExpandedCategories((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleAll = (expand) => {
    setExpandedCategories({
      asset: expand,
      liability: expand,
      equity: expand,
      revenue: expand,
      expense: expand,
    });
  };

  // Filter accounts by search query and type filter
  const filteredAccounts = useMemo(() => {
    return accounts.filter((a) => {
      const matchesSearch =
        searchQuery === '' ||
        a.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        a.code?.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesType = typeFilter === 'all' || a.type === typeFilter;
      return matchesSearch && matchesType;
    });
  }, [accounts, searchQuery, typeFilter]);

  // Group accounts by category and calculate total balances
  const categoryGroups = useMemo(() => {
    return ACCOUNT_CATEGORIES.map((cat) => {
      const items = filteredAccounts
        .filter((a) => a.type === cat.key)
        .sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }));

      const totalBalance = items.reduce(
        (sum, item) => sum + parseFloat(item.balance || 0),
        0
      );

      return {
        ...cat,
        items,
        totalBalance,
      };
    });
  }, [filteredAccounts]);

  // Overall Ledger Balance Check (Accounting Equation: Assets = Liabilities + Equity)
  const equationMetrics = useMemo(() => {
    const totalAssets = accounts
      .filter((a) => a.type === 'asset')
      .reduce((sum, a) => sum + parseFloat(a.balance || 0), 0);
    const totalLiabilities = accounts
      .filter((a) => a.type === 'liability')
      .reduce((sum, a) => sum + parseFloat(a.balance || 0), 0);
    const totalEquity = accounts
      .filter((a) => a.type === 'equity')
      .reduce((sum, a) => sum + parseFloat(a.balance || 0), 0);

    const netWorth = totalAssets - totalLiabilities;
    const diff = Math.abs(totalAssets - (totalLiabilities + totalEquity));
    const isBalanced = diff < 0.01;

    return {
      totalAssets,
      totalLiabilities,
      totalEquity,
      netWorth,
      isBalanced,
      difference: diff,
    };
  }, [accounts]);

  const hasAccess = hasPermission('finance:view') || hasPermission('finance:manage');

  if (isLoaded && !hasAccess) {
    return <AccessDenied isAccessDenied={true} />;
  }

  return (
    <div className="space-y-5 sm:space-y-6 animate-in fade-in duration-300 pb-6 font-sans">
      {/* 1. Page Header with Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 pb-3 border-b border-border/70">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            <div className="size-9 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center justify-center font-bold shadow-2xs shrink-0">
              <Scale className="size-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight text-foreground truncate">
                Chart of Accounts
              </h1>
              <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1 sm:line-clamp-none">
                Complete double-entry accounting hierarchy structured by standard code ranges.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto justify-start sm:justify-end">
          <DataActions
            data={accounts.map((a) => ({
              'Account Code': a.code,
              'Account Name': a.name,
              Type: a.type,
              [`Balance (${currencySymbol})`]: parseFloat(a.balance).toFixed(2),
              Status: a.is_active ? 'Active' : 'Inactive',
            }))}
            fileName="Chart_of_Accounts"
          />

          <Button
            variant="outline"
            size="sm"
            className="h-8.5 px-3 text-xs font-medium gap-1.5 hover:border-emerald-500/40 hover:text-emerald-600 transition-colors"
            onClick={() => setIsTransferDialogOpen(true)}
          >
            <ArrowLeftRight className="size-3.5" />
            <span>Transfer Funds</span>
          </Button>

          <Button
            size="sm"
            className="h-8.5 px-3.5 bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-xs gap-1.5 shadow-2xs border-none cursor-pointer"
            onClick={() => setIsAddDialogOpen(true)}
          >
            <Plus className="size-3.5" />
            <span>Add Account</span>
          </Button>
        </div>
      </div>

      {/* 2. Top Accounting Summary Cards (Assets, Liabilities, Net Equity, Equation Balance) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        {/* Total Assets */}
        <Card className="border-border/80 shadow-2xs bg-card overflow-hidden">
          <div className="p-3.5 sm:p-4 flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-muted-foreground truncate">Total Assets (1000s)</p>
              <p
                className="text-lg sm:text-xl font-bold font-sans text-foreground mt-1 tabular-nums truncate"
                title={`${currencySymbol} ${equationMetrics.totalAssets.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
              >
                {currencySymbol} {equationMetrics.totalAssets.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
              <p className="text-[11px] text-muted-foreground/80 mt-0.5 truncate">Resources owned by business</p>
            </div>
            <div className="size-9 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 flex items-center justify-center shadow-2xs shrink-0">
              <Wallet className="size-4.5" />
            </div>
          </div>
        </Card>

        {/* Total Liabilities */}
        <Card className="border-border/80 shadow-2xs bg-card overflow-hidden">
          <div className="p-3.5 sm:p-4 flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-muted-foreground truncate">Total Liabilities (2000s)</p>
              <p
                className="text-lg sm:text-xl font-bold font-sans text-foreground mt-1 tabular-nums truncate"
                title={`${currencySymbol} ${equationMetrics.totalLiabilities.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
              >
                {currencySymbol} {equationMetrics.totalLiabilities.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
              <p className="text-[11px] text-muted-foreground/80 mt-0.5 truncate">Payables & debt obligations</p>
            </div>
            <div className="size-9 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 flex items-center justify-center shadow-2xs shrink-0">
              <TrendingDown className="size-4.5" />
            </div>
          </div>
        </Card>

        {/* Business Net Worth */}
        <Card className="border-border/80 shadow-2xs bg-card overflow-hidden">
          <div className="p-3.5 sm:p-4 flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-muted-foreground truncate">Business Net Worth (Equity)</p>
              <p
                className="text-lg sm:text-xl font-bold font-sans text-foreground mt-1 tabular-nums truncate"
                title={`${currencySymbol} ${equationMetrics.netWorth.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
              >
                {currencySymbol} {equationMetrics.netWorth.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
              <p className="text-[11px] text-muted-foreground/80 mt-0.5 truncate">Assets minus liabilities</p>
            </div>
            <div className="size-9 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20 flex items-center justify-center shadow-2xs shrink-0">
              <Landmark className="size-4.5" />
            </div>
          </div>
        </Card>

        {/* Accounting Equation Check */}
        <Card className="border-border/80 shadow-2xs bg-card overflow-hidden">
          <div className="p-3.5 sm:p-4 flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-muted-foreground truncate">Accounting Equation</p>
              <div className="flex items-center gap-1.5 mt-1 min-w-0">
                {equationMetrics.isBalanced ? (
                  <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-bold text-base truncate">
                    <ShieldCheck className="size-4 shrink-0" />
                    <span className="truncate">Balanced</span>
                  </div>
                ) : (
                  <p
                    className="text-sm sm:text-base font-bold text-rose-600 dark:text-rose-400 tabular-nums font-sans truncate"
                    title={`Out by ${currencySymbol} ${equationMetrics.difference.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                  >
                    Out by {currencySymbol} {equationMetrics.difference.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </p>
                )}
              </div>
              <p className="text-[11px] text-muted-foreground/80 mt-0.5 truncate">Assets = Liabilities + Equity</p>
            </div>
            <div className={cn(
              "size-9 rounded-xl flex items-center justify-center shadow-2xs border shrink-0",
              equationMetrics.isBalanced
                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
                : "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20"
            )}>
              <Scale className="size-4.5" />
            </div>
          </div>
        </Card>
      </div>

      {/* 3. Search, Filter & Quick Toggle Controls */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 bg-card p-3 rounded-xl border border-border/70 shadow-2xs">
        <div className="relative flex-1 max-w-full lg:max-w-sm">
          <Search className="size-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by account name or code..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="h-8.5 pl-8.5 text-xs bg-background border-border/80 w-full"
          />
        </div>

        {/* Category Segment Filter Pills */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 bg-background p-0.5 rounded-lg border border-border/70 text-xs overflow-x-auto max-w-full thin-scrollbar">
            {[
              { key: 'all', label: 'All', activeClass: 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900' },
              { key: 'asset', label: 'Assets', activeClass: 'bg-blue-600 text-white' },
              { key: 'liability', label: 'Liabilities', activeClass: 'bg-amber-600 text-white' },
              { key: 'equity', label: 'Equity', activeClass: 'bg-purple-600 text-white' },
              { key: 'revenue', label: 'Revenue', activeClass: 'bg-emerald-600 text-white' },
              { key: 'expense', label: 'Expenses', activeClass: 'bg-rose-600 text-white' },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setTypeFilter(tab.key)}
                className={cn(
                  "px-2.5 py-1 rounded-md text-[11px] font-medium transition-all cursor-pointer",
                  typeFilter === tab.key
                    ? cn("font-semibold shadow-2xs", tab.activeClass)
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 ml-auto">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => toggleAll(true)}
              className="h-7.5 px-2 text-[11px] font-medium text-muted-foreground hover:text-foreground cursor-pointer"
            >
              Expand All
            </Button>
            <span className="text-border">|</span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => toggleAll(false)}
              className="h-7.5 px-2 text-[11px] font-medium text-muted-foreground hover:text-foreground cursor-pointer"
            >
              Collapse All
            </Button>
          </div>
        </div>
      </div>

      {/* 4. Hierarchical Categorized Tree View */}
      {loading ? (
        <Card className="border-border/80 p-12 flex flex-col items-center justify-center text-center">
          <RotateCcw className="size-7 animate-spin text-muted-foreground/40 mb-3" />
          <p className="text-xs font-medium text-muted-foreground">Loading chart of accounts...</p>
        </Card>
      ) : (
        <div className="space-y-4">
          {categoryGroups.map((group) => {
            const GroupIcon = group.icon;
            const isExpanded = expandedCategories[group.key] ?? true;

            if (typeFilter !== 'all' && typeFilter !== group.key) {
              return null;
            }

            return (
              <div
                key={group.key}
                className="rounded-xl border border-border/80 bg-card overflow-hidden shadow-2xs"
              >
                {/* Group Category Header Accordion Button */}
                <button
                  type="button"
                  onClick={() => toggleCategory(group.key)}
                  className={cn(
                    "w-full flex items-center justify-between p-3.5 transition-colors text-left cursor-pointer border-b border-border/60",
                    group.headerBg,
                    "hover:bg-muted/40"
                  )}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex items-center justify-center size-7 rounded-lg bg-background border border-border/70 text-foreground shrink-0 shadow-2xs">
                      <ChevronDown
                        className={cn(
                          "size-4 text-muted-foreground transition-transform duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]",
                          !isExpanded && "-rotate-90"
                        )}
                      />
                    </div>
                    <div className="flex items-center gap-2 min-w-0">
                      <div className={cn("p-1.5 rounded-lg shrink-0", group.iconBg)}>
                        <GroupIcon className={cn("size-3.5", group.iconColor)} />
                      </div>
                      <span className="text-sm font-bold text-foreground">
                        {group.title}
                      </span>
                      <Badge
                        variant="outline"
                        className={cn("text-[10px] font-sans font-medium px-2 py-0.2", group.badgeColor)}
                      >
                        {group.codeRange}
                      </Badge>
                      <span className="text-xs text-muted-foreground hidden xl:inline truncate">
                        • {group.description}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 shrink-0 pl-2">
                    <span className="text-xs text-muted-foreground hidden sm:inline">
                      {group.items.length} {group.items.length === 1 ? 'account' : 'accounts'}
                    </span>
                    <div className="text-right">
                      <span className="text-[11px] text-muted-foreground block font-medium">Subtotal</span>
                      <span className={cn("text-sm font-bold font-sans tabular-nums", group.subtotalColor)}>
                        {currencySymbol} {group.totalBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                    </div>
                  </div>
                </button>

                {/* Sub Accounts Table inside the Group with smooth Grid accordion transition */}
                <div
                  className={cn(
                    "grid transition-all duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]",
                    isExpanded ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0 pointer-events-none"
                  )}
                >
                  <div className="overflow-hidden">
                    <div className="overflow-x-auto">
                      {group.items.length === 0 ? (
                        <div className="p-6 text-center text-xs text-muted-foreground">
                          No accounts registered under {group.title}.
                        </div>
                      ) : (
                        <Table>
                          <TableHeader className="bg-muted/15 border-b border-border/50">
                            <TableRow className="hover:bg-transparent">
                              <TableHead className="text-[11px] font-medium text-muted-foreground py-2.5 px-6 w-[140px]">
                                Account Code
                              </TableHead>
                              <TableHead className="text-[11px] font-medium text-muted-foreground py-2.5 px-4">
                                Account Name
                              </TableHead>
                              <TableHead className="text-[11px] font-medium text-muted-foreground py-2.5 px-4 text-right">
                                Current Balance
                              </TableHead>
                              <TableHead className="text-[11px] font-medium text-muted-foreground py-2.5 px-4 w-[110px]">
                                Status
                              </TableHead>
                              <TableHead className="text-[11px] font-medium text-muted-foreground py-2.5 px-6 text-right w-[110px]">
                                Actions
                              </TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {group.items.map((account) => (
                              <TableRow
                                key={account.id}
                                className="group hover:bg-muted/30 transition-colors border-border/40"
                              >
                                <TableCell className="py-3 px-6">
                                  <span className="font-mono text-xs font-semibold text-foreground/90 tracking-tight">
                                    {account.code}
                                  </span>
                                </TableCell>
                                <TableCell className="py-3 px-4">
                                  <div className="flex items-center justify-between">
                                    <div>
                                      <p className="text-[13px] font-medium text-foreground">
                                        {account.name}
                                      </p>
                                      <span className="text-[10px] text-muted-foreground">
                                        Normal: {group.normalBalance}
                                      </span>
                                    </div>
                                  </div>
                                </TableCell>
                                <TableCell className="py-3 px-4 text-right">
                                  <span className="font-sans font-semibold text-[13px] text-foreground tabular-nums">
                                    {currencySymbol}{" "}
                                    {parseFloat(account.balance).toLocaleString('en-US', {
                                      minimumFractionDigits: 2,
                                      maximumFractionDigits: 2,
                                    })}
                                  </span>
                                </TableCell>
                                <TableCell className="py-3 px-4">
                                  <StatusBadge value={account.is_active} />
                                </TableCell>
                                <TableCell className="py-3 px-6 text-right">
                                  <div className="flex items-center justify-end gap-1.5">
                                    <Button
                                      size="icon"
                                      variant="ghost"
                                      title="Edit Account"
                                      className="h-7.5 w-7.5 rounded-lg hover:bg-blue-500/10 text-muted-foreground hover:text-blue-600 transition-colors cursor-pointer"
                                      onClick={() => {
                                        setSelectedAccount(account);
                                        setFormData({
                                          name: account.name,
                                          code: account.code,
                                          type: account.type,
                                          balance: account.balance,
                                        });
                                        setIsEditDialogOpen(true);
                                      }}
                                    >
                                      <Pencil className="size-3.5" />
                                    </Button>
                                    <Button
                                      size="icon"
                                      variant="ghost"
                                      title="View Ledger Statement"
                                      className="h-7.5 w-7.5 rounded-lg hover:bg-emerald-500/10 text-muted-foreground hover:text-emerald-600 transition-colors cursor-pointer"
                                      onClick={() => fetchAccountLedger(account)}
                                    >
                                      <History className="size-3.5" />
                                    </Button>
                                  </div>
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 5. Add Account Sheet */}
      <Sheet open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
        <SheetContent className="flex flex-col w-full sm:max-w-md p-0 overflow-hidden bg-background">
          <SheetHeader className="px-6 py-5 border-b border-border bg-card/10">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-emerald-500/10 rounded-xl text-emerald-600 dark:text-emerald-400">
                <Landmark className="size-5" />
              </div>
              <div className="text-left">
                <SheetTitle className="text-lg font-bold">Add Account</SheetTitle>
                <SheetDescription className="text-xs text-muted-foreground">
                  Create a new ledger account in your double-entry hierarchy.
                </SheetDescription>
              </div>
            </div>
          </SheetHeader>
          <div className="flex-1 overflow-y-auto px-6 py-6 custom-scrollbar space-y-5">
            <div className="space-y-1.5 text-left">
              <Label className="text-xs font-medium text-muted-foreground">Account Type</Label>
              <Select
                value={formData.type}
                onValueChange={(v) => {
                  // Recommend next standard code based on category range
                  let defaultPrefix = '1010';
                  if (v === 'liability') defaultPrefix = '2010';
                  if (v === 'equity') defaultPrefix = '3010';
                  if (v === 'revenue') defaultPrefix = '4010';
                  if (v === 'expense') defaultPrefix = '5010';
                  setFormData({ ...formData, type: v, code: formData.code || defaultPrefix });
                }}
              >
                <SelectTrigger className="h-9 text-xs w-full bg-background border-border">
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="asset" className="text-xs">Asset (1000 - 1999)</SelectItem>
                  <SelectItem value="liability" className="text-xs">Liability (2000 - 2999)</SelectItem>
                  <SelectItem value="equity" className="text-xs">Equity (3000 - 3999)</SelectItem>
                  <SelectItem value="revenue" className="text-xs">Revenue (4000 - 4999)</SelectItem>
                  <SelectItem value="expense" className="text-xs">Expense (5000 - 6999)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5 text-left">
                <Label className="text-xs font-medium text-muted-foreground">Account Code</Label>
                <Input
                  placeholder="e.g. 1020"
                  className="h-9 text-xs font-mono bg-background border-border"
                  value={formData.code}
                  onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                />
              </div>
              <div className="space-y-1.5 text-left">
                <Label className="text-xs font-medium text-muted-foreground">Opening Balance</Label>
                <Input
                  type="number"
                  placeholder="0.00"
                  className="h-9 text-xs font-mono bg-background border-border"
                  value={formData.balance}
                  onChange={(e) => setFormData({ ...formData, balance: e.target.value })}
                />
              </div>
            </div>

            <div className="space-y-1.5 text-left">
              <Label className="text-xs font-medium text-muted-foreground">Account Name</Label>
              <Input
                placeholder="e.g. Petty Cash, Office Rent, Sales Account"
                className="h-9 text-xs bg-background border-border"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              />
            </div>
          </div>
          <div className="p-4 border-t border-border bg-card/10 flex justify-end mt-auto shrink-0">
            <Button
              className="h-9 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-xs rounded-xl shadow-xs w-full cursor-pointer"
              onClick={handleCreateAccount}
            >
              <FolderDown className="size-4 mr-1.5" />
              Save Account
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      {/* 6. Edit Account Sheet */}
      <Sheet open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <SheetContent className="flex flex-col w-full sm:max-w-md p-0 overflow-hidden bg-background">
          <SheetHeader className="px-6 py-5 border-b border-border bg-card/10">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-muted rounded-xl text-foreground">
                <Pencil className="size-4.5" />
              </div>
              <div className="text-left">
                <SheetTitle className="text-lg font-bold">Edit Account</SheetTitle>
                <SheetDescription className="text-xs text-muted-foreground">
                  Update account title and category mapping.
                </SheetDescription>
              </div>
            </div>
          </SheetHeader>
          <div className="flex-1 overflow-y-auto px-6 py-6 custom-scrollbar space-y-5">
            <div className="space-y-1.5 text-left">
              <Label className="text-xs font-medium text-muted-foreground">Account Code</Label>
              <Input
                disabled
                className="h-9 text-xs font-mono bg-muted/60 border-border"
                value={formData.code}
              />
              <span className="text-[10px] text-muted-foreground">
                Account codes cannot be changed after creation to maintain journal integrity.
              </span>
            </div>

            <div className="space-y-1.5 text-left">
              <Label className="text-xs font-medium text-muted-foreground">Account Type</Label>
              <Select
                value={formData.type}
                onValueChange={(v) => setFormData({ ...formData, type: v })}
              >
                <SelectTrigger className="h-9 text-xs w-full bg-background border-border">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="asset" className="text-xs">Asset</SelectItem>
                  <SelectItem value="liability" className="text-xs">Liability</SelectItem>
                  <SelectItem value="equity" className="text-xs">Equity</SelectItem>
                  <SelectItem value="revenue" className="text-xs">Revenue</SelectItem>
                  <SelectItem value="expense" className="text-xs">Expense</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5 text-left">
              <Label className="text-xs font-medium text-muted-foreground">Account Name</Label>
              <Input
                className="h-9 text-xs bg-background border-border"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              />
            </div>
          </div>
          <div className="p-4 border-t border-border bg-card/10 flex justify-end mt-auto shrink-0">
            <Button
              className="h-9 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-xs rounded-xl shadow-xs w-full cursor-pointer"
              onClick={handleUpdateAccount}
            >
              <FolderDown className="size-4 mr-1.5" />
              Update Account
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      {/* 7. Ledger Statement Sheet */}
      <AccountLedgerSheet
        isOpen={isLedgerDialogOpen}
        onOpenChange={setIsLedgerDialogOpen}
        account={selectedAccount}
        transactions={ledgerData}
        isLoading={ledgerLoading}
        currencySymbol={currencySymbol}
      />

      {/* 8. Transfer Funds Sheet */}
      <Sheet open={isTransferDialogOpen} onOpenChange={setIsTransferDialogOpen}>
        <SheetContent className="flex flex-col sm:max-w-md w-full p-0 border-l border-border bg-background overflow-hidden">
          <SheetHeader className="px-6 py-5 border-b border-border bg-card/10 shrink-0">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-emerald-500/10 rounded-xl text-emerald-600 dark:text-emerald-400">
                <ArrowLeftRight className="size-5" />
              </div>
              <div className="text-left">
                <SheetTitle className="text-lg font-bold">Transfer Funds</SheetTitle>
                <SheetDescription className="text-xs text-muted-foreground">
                  Move balance directly between accounts (e.g. Bank to Cash).
                </SheetDescription>
              </div>
            </div>
          </SheetHeader>
          <div className="flex-1 overflow-y-auto px-6 py-6 custom-scrollbar space-y-4">
            <div className="space-y-1.5 text-left">
              <Label className="text-xs font-medium text-muted-foreground">From Account (Source)</Label>
              <Select
                value={transferData.from_account_id}
                onValueChange={(val) => setTransferData({ ...transferData, from_account_id: val })}
              >
                <SelectTrigger className="h-9 text-xs w-full bg-background border-border">
                  <SelectValue placeholder="Select Source Account" />
                </SelectTrigger>
                <SelectContent>
                  {accounts.map((a) => (
                    <SelectItem key={a.id} value={a.id} className="text-xs">
                      {a.code} - {a.name} ({currencySymbol} {parseFloat(a.balance).toFixed(2)})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5 text-left">
              <Label className="text-xs font-medium text-muted-foreground">To Account (Destination)</Label>
              <Select
                value={transferData.to_account_id}
                onValueChange={(val) => setTransferData({ ...transferData, to_account_id: val })}
              >
                <SelectTrigger className="h-9 text-xs w-full bg-background border-border">
                  <SelectValue placeholder="Select Destination Account" />
                </SelectTrigger>
                <SelectContent>
                  {accounts.map((a) => (
                    <SelectItem key={a.id} value={a.id} className="text-xs">
                      {a.code} - {a.name} ({currencySymbol} {parseFloat(a.balance).toFixed(2)})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5 text-left">
                <Label className="text-xs font-medium text-muted-foreground">Amount ({currencySymbol})</Label>
                <Input
                  type="number"
                  placeholder="0.00"
                  className="h-9 text-xs font-mono bg-background border-border"
                  value={transferData.amount}
                  onChange={(e) => setTransferData({ ...transferData, amount: e.target.value })}
                />
              </div>
              <div className="space-y-1.5 text-left">
                <Label className="text-xs font-medium text-muted-foreground">Date</Label>
                <Input
                  type="date"
                  className="h-9 text-xs bg-background border-border"
                  value={transferData.date}
                  onChange={(e) => setTransferData({ ...transferData, date: e.target.value })}
                />
              </div>
            </div>

            <div className="space-y-1.5 text-left">
              <Label className="text-xs font-medium text-muted-foreground">Description / Notes</Label>
              <Input
                placeholder="Purpose of transfer..."
                className="h-9 text-xs bg-background border-border"
                value={transferData.description}
                onChange={(e) => setTransferData({ ...transferData, description: e.target.value })}
              />
            </div>
          </div>
          <div className="p-4 border-t border-border bg-card/10 flex justify-end mt-auto shrink-0">
            <Button
              className="h-9 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-xs rounded-xl shadow-xs w-full cursor-pointer"
              onClick={handleTransfer}
              disabled={!transferData.from_account_id || !transferData.to_account_id || !transferData.amount || isTransferring}
            >
              {isTransferring ? (
                <>
                  <Loader2 className="size-3.5 mr-2 animate-spin" />
                  Processing Transfer...
                </>
              ) : (
                "Complete Transfer"
              )}
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
