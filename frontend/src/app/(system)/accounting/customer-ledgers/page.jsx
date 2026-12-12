"use client";

import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { useSession } from "next-auth/react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import axios from "axios";
import { useReactToPrint } from "react-to-print";
import { format } from "@/lib/date-utils";
import { toast } from "sonner";

import { PageHeader } from "@/components/general/page-header";
import { DataActions } from "@/components/general/DataActions";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { ResourceManagementLayout } from "@/components/general/resource-management-layout";
import { CustomerStatementTemplate } from "@/components/Template/accounting/CustomerStatementTemplate";
import { cn } from "@/lib/utils";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
} from "@/components/ui/sheet";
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
  Loader2,
  RotateCcw,
  User,
  Check,
  ChevronsUpDown,
  Wallet,
  Building2,
  CreditCard,
  ShieldCheck,
  Calendar as CalendarIcon,
  Printer,
  ArrowLeft,
  ArrowUpRight,
  Clock,
  AlertTriangle,
  Receipt,
  Users,
  TrendingUp,
  BarChart3,
  Activity,
} from "lucide-react";

import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts";

// Local date helpers to eliminate timezone offset bugs
const formatDateLocal = (d) => {
  if (!d || !(d instanceof Date) || isNaN(d.getTime())) return "";
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const parseLocalDate = (dateStr) => {
  if (!dateStr) return undefined;
  if (dateStr instanceof Date) return dateStr;
  const parts = String(dateStr).split("-");
  if (parts.length === 3) {
    return new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
  }
  return new Date(dateStr);
};

// Custom Recharts Tooltip for Financial Timeline
function CustomTimelineTooltip({ active, payload, currencySymbol }) {
  if (active && payload && payload.length) {
    const data = payload[0].payload;
    return (
      <div className="rounded-lg border border-border bg-card p-3 shadow-xl text-xs space-y-1.5 z-50 min-w-[200px]">
        <div className="flex items-center justify-between gap-3 border-b border-border/60 pb-1.5">
          <span className="font-bold text-foreground">{data.displayDate}</span>
          <Badge
            variant="outline"
            className={cn(
              "text-[9px] px-1.5 py-0 uppercase font-bold",
              data.type === "INV"
                ? "bg-amber-500/10 text-amber-600 border-amber-500/20"
                : data.type === "RCPT"
                ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
                : "bg-muted text-muted-foreground"
            )}
          >
            {data.type}
          </Badge>
        </div>
        <p className="text-[11px] text-muted-foreground truncate max-w-[220px]">
          {data.event}
        </p>
        <div className="flex items-center justify-between gap-4 pt-0.5">
          <span className="text-muted-foreground">Running Balance:</span>
          <span className="font-bold text-foreground tabular-nums">
            {currencySymbol} {Number(data.balance).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        </div>
        {data.debit > 0 && (
          <div className="flex items-center justify-between gap-4 text-amber-600 dark:text-amber-400">
            <span>Invoiced:</span>
            <span className="font-semibold tabular-nums">
              + {currencySymbol} {Number(data.debit).toLocaleString("en-US", { minimumFractionDigits: 2 })}
            </span>
          </div>
        )}
        {data.credit > 0 && (
          <div className="flex items-center justify-between gap-4 text-emerald-600 dark:text-emerald-400">
            <span>Paid:</span>
            <span className="font-semibold tabular-nums">
              - {currencySymbol} {Number(data.credit).toLocaleString("en-US", { minimumFractionDigits: 2 })}
            </span>
          </div>
        )}
      </div>
    );
  }
  return null;
}

export default function CustomerLedgersPage() {
  const { localization, business } = useAppSettings();
  const currencySymbol = localization?.currency || "LKR";
  const { data: session } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Read URL query params on initial load
  const urlTab = searchParams?.get("tab");
  const urlCustomerId = searchParams?.get("customerId") || searchParams?.get("customer_id") || "";
  const urlStartDate = searchParams?.get("startDate") || searchParams?.get("start_date");
  const urlEndDate = searchParams?.get("endDate") || searchParams?.get("end_date");
  const urlPreset = searchParams?.get("preset");
  const urlDirPreset = searchParams?.get("dir_preset");
  const urlSearch = searchParams?.get("search") || searchParams?.get("q") || "";
  const urlStatus = searchParams?.get("status");
  const urlSource = searchParams?.get("source");

  // Primary Workspace View: 'directory' | 'detail'
  const [activeTab, setActiveTab] = useState(
    urlCustomerId || urlTab === "detail" ? "detail" : "directory"
  );

  // Receivables Directory State
  const [arDirectory, setArDirectory] = useState([]);
  const [arMetrics, setArMetrics] = useState({
    totalReceivables: 0,
    customerCount: 0,
    withBalanceCount: 0,
    overLimitCount: 0,
    totalCreditLimit: 0,
  });
  const [directoryLoading, setDirectoryLoading] = useState(false);
  const [directoryPreset, setDirectoryPreset] = useState(urlDirPreset || "all");
  const [activeFilters, setActiveFilters] = useState(() => {
    const init = {};
    if (urlStatus) init.status = urlStatus;
    if (urlSource) init.source = urlSource;
    return init;
  });
  const [searchQuery, setSearchQuery] = useState(urlSearch || "");

  // Single Customer Ledger & Statement State
  const [customerComboOpen, setCustomerComboOpen] = useState(false);
  const [selectedCustomerId, setSelectedCustomerId] = useState(urlCustomerId || "");
  const [ledgerData, setLedgerData] = useState({
    customer: null,
    opening_balance: 0,
    closing_balance: 0,
    current_balance: 0,
    period_debits: 0,
    period_credits: 0,
    aging: { current: 0, days_31_60: 0, days_61_90: 0, days_90_plus: 0, total: 0 },
    ledger: [],
    lifetime_value: 0,
  });
  const [ledgerLoading, setLedgerLoading] = useState(false);

  // Statement Date Filtering (Default: Current Month or URL)
  const [startDate, setStartDate] = useState(
    urlStartDate || formatDateLocal(new Date(new Date().getFullYear(), new Date().getMonth(), 1))
  );
  const [endDate, setEndDate] = useState(urlEndDate || formatDateLocal(new Date()));
  const [activeDatePreset, setActiveDatePreset] = useState(urlPreset || "month");
  const [startCalendarOpen, setStartCalendarOpen] = useState(false);
  const [endCalendarOpen, setEndCalendarOpen] = useState(false);
  const [showCharts, setShowCharts] = useState(true);
  const [hasMounted, setHasMounted] = useState(false);

  useEffect(() => {
    setHasMounted(true);
  }, []);

  // Push URL changes to browser history
  const updateUrl = useCallback(
    (newParams) => {
      const current = new URLSearchParams(searchParams ? searchParams.toString() : "");

      Object.entries(newParams).forEach(([k, v]) => {
        if (v === undefined || v === null || v === "") {
          current.delete(k);
        } else {
          current.set(k, String(v));
        }
      });

      const qs = current.toString();
      const targetUrl = qs ? `${pathname}?${qs}` : pathname;

      if (typeof window !== "undefined") {
        const currentRelative = window.location.pathname + window.location.search;
        if (currentRelative !== targetUrl) {
          router.push(targetUrl, { scroll: false });
        }
      }
    },
    [pathname, searchParams, router]
  );

  // Debounced URL sync for directory search query
  const searchTimeoutRef = useRef(null);
  const handleSearchChange = (val) => {
    setSearchQuery(val);
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }
    searchTimeoutRef.current = setTimeout(() => {
      updateUrl({ search: val.trim() || null });
    }, 450);
  };

  // Payment Drawer State
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [paymentAmount, setPaymentAmount] = useState(0);
  const [chequeDetails, setChequeDetails] = useState({
    bank_name: "",
    cheque_number: "",
    cheque_date: format(new Date(), "yyyy-MM-dd"),
    payee_payor_name: "",
  });

  // Print Ref for Statement of Account (SOA)
  const printStatementRef = useRef(null);
  const handlePrintStatement = useReactToPrint({
    contentRef: printStatementRef,
    documentTitle: `Statement_Of_Account_${
      ledgerData.customer?.name?.replace(/\s+/g, "_") || "Customer"
    }_${format(new Date(), "yyyyMMdd")}`,
  });

  // Load AR Summary & Directory
  const fetchArDirectory = useCallback(async () => {
    if (!session?.accessToken) return;
    try {
      setDirectoryLoading(true);
      const res = await axios.get(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/customers/ar/summary`,
        { headers: { Authorization: `Bearer ${session.accessToken}` } }
      );
      if (res.data?.data) {
        setArDirectory(res.data.data.customers || []);
        if (res.data.data.metrics) {
          setArMetrics(res.data.data.metrics);
        }
      }
    } catch (err) {
      // Graceful fallback to active list if needed
      try {
        const fallback = await axios.get(
          `${process.env.NEXT_PUBLIC_API_BASE_URL}/customers/active/list`,
          { headers: { Authorization: `Bearer ${session.accessToken}` } }
        );
        const list = fallback.data?.data || [];
        setArDirectory(list.map((c) => ({ ...c, total_balance: Number(c.opening_balance || 0) })));
      } catch (e) {
        console.error("Failed to load customers:", e);
      }
    } finally {
      setDirectoryLoading(false);
    }
  }, [session?.accessToken]);

  useEffect(() => {
    fetchArDirectory();
  }, [fetchArDirectory]);

  // Synchronize state when browser Back / Forward buttons or external links change searchParams
  useEffect(() => {
    if (!searchParams) return;

    const qTab = searchParams.get("tab");
    const qCustomerId = searchParams.get("customerId") || searchParams.get("customer_id") || "";
    const qStartDate = searchParams.get("startDate") || searchParams.get("start_date");
    const qEndDate = searchParams.get("endDate") || searchParams.get("end_date");
    const qPreset = searchParams.get("preset");
    const qDirPreset = searchParams.get("dir_preset");
    const qSearch = searchParams.get("search") || searchParams.get("q") || "";
    const qStatus = searchParams.get("status");
    const qSource = searchParams.get("source");

    if (qCustomerId) {
      setSelectedCustomerId((prev) => (prev !== qCustomerId ? qCustomerId : prev));
      setActiveTab((prev) => (prev !== "detail" ? "detail" : prev));
    } else if (qTab === "directory" || (!qCustomerId && qTab !== "detail")) {
      setActiveTab((prev) => (prev !== "directory" ? "directory" : prev));
      setSelectedCustomerId("");
    } else if (qTab === "detail") {
      setActiveTab((prev) => (prev !== "detail" ? "detail" : prev));
    }

    if (qStartDate) {
      setStartDate((prev) => (prev !== qStartDate ? qStartDate : prev));
    }
    if (qEndDate) {
      setEndDate((prev) => (prev !== qEndDate ? qEndDate : prev));
    }
    if (qPreset) {
      setActiveDatePreset((prev) => (prev !== qPreset ? qPreset : prev));
    }
    if (qDirPreset !== null && qDirPreset !== undefined) {
      setDirectoryPreset((prev) => (prev !== (qDirPreset || "all") ? (qDirPreset || "all") : prev));
    }
    if (qSearch !== undefined) {
      setSearchQuery((prev) => (prev !== qSearch ? qSearch : prev));
    }
    if (qStatus !== null || qSource !== null) {
      setActiveFilters((prev) => {
        const next = { ...prev };
        if (qStatus !== null) next.status = qStatus;
        if (qSource !== null) next.source = qSource;
        return next;
      });
    }
  }, [searchParams]);

  // Load Specific Customer Ledger
  const fetchCustomerLedger = useCallback(
    async (customerId) => {
      if (!customerId || !session?.accessToken) return;
      try {
        setLedgerLoading(true);
        const res = await axios.get(
          `${process.env.NEXT_PUBLIC_API_BASE_URL}/customers/${customerId}/ledger`,
          {
            params: { start_date: startDate, end_date: endDate },
            headers: { Authorization: `Bearer ${session.accessToken}` },
          }
        );
        const data = res.data?.data || {};

        setLedgerData({
          customer: data.customer || arDirectory.find((c) => String(c.id) === String(customerId)) || null,
          opening_balance: Number(data.opening_balance ?? data.customer?.opening_balance ?? 0),
          closing_balance: Number(data.closing_balance ?? data.current_balance ?? 0),
          current_balance: Number(data.current_balance ?? 0),
          period_debits: Number(data.period_debits ?? 0),
          period_credits: Number(data.period_credits ?? 0),
          aging: data.aging || {
            current: Number(data.current_balance ?? 0),
            days_31_60: 0,
            days_61_90: 0,
            days_90_plus: 0,
            total: Number(data.current_balance ?? 0),
          },
          ledger: Array.isArray(data.ledger) ? data.ledger : [],
          lifetime_value: Number(data.lifetime_value || 0),
        });
      } catch (err) {
        console.error("Error fetching customer ledger:", err);
        toast.error("Failed to load customer ledger statement");
      } finally {
        setLedgerLoading(false);
      }
    },
    [session?.accessToken, startDate, endDate, arDirectory]
  );

  useEffect(() => {
    if (selectedCustomerId) {
      fetchCustomerLedger(selectedCustomerId);
    }
  }, [selectedCustomerId, fetchCustomerLedger]);

  // Date Presets for Statement View
  const applyDatePreset = (preset) => {
    setActiveDatePreset(preset);
    const now = new Date();
    const currentYear = now.getFullYear();
    let sDate = startDate;
    let eDate = formatDateLocal(now);

    if (preset === "month") {
      sDate = formatDateLocal(new Date(currentYear, now.getMonth(), 1));
    } else if (preset === "last30") {
      const past = new Date();
      past.setDate(past.getDate() - 30);
      sDate = formatDateLocal(past);
    } else if (preset === "quarter") {
      const quarterMonth = Math.floor(now.getMonth() / 3) * 3;
      sDate = formatDateLocal(new Date(currentYear, quarterMonth, 1));
    } else if (preset === "year") {
      sDate = formatDateLocal(new Date(currentYear, 0, 1));
    } else if (preset === "all") {
      sDate = "2020-01-01";
    }

    setStartDate(sDate);
    setEndDate(eDate);

    updateUrl({
      tab: "detail",
      customerId: selectedCustomerId || null,
      customer_id: null,
      startDate: sDate,
      endDate: eDate,
      start_date: null,
      end_date: null,
      preset,
      dir_preset: null,
      search: null,
      q: null,
    });
  };

  const handleSelectCustomer = (customerId) => {
    const cid = String(customerId);
    setSelectedCustomerId(cid);
    setActiveTab("detail");
    updateUrl({
      tab: "detail",
      customerId: cid,
      customer_id: null,
      startDate,
      endDate,
      start_date: null,
      end_date: null,
      preset: activeDatePreset,
      dir_preset: null,
      search: null,
      q: null,
    });
  };

  const switchToDirectory = () => {
    setActiveTab("directory");
    updateUrl({
      tab: "directory",
      customerId: null,
      customer_id: null,
      startDate: null,
      start_date: null,
      endDate: null,
      end_date: null,
      preset: null,
      dir_preset: directoryPreset !== "all" ? directoryPreset : null,
      search: searchQuery || null,
      q: null,
      status: activeFilters.status || null,
      source: activeFilters.source || null,
    });
  };

  const switchToDetail = () => {
    setActiveTab("detail");
    updateUrl({
      tab: "detail",
      customerId: selectedCustomerId || null,
      customer_id: null,
      startDate,
      endDate,
      start_date: null,
      end_date: null,
      preset: activeDatePreset,
      dir_preset: null,
      search: null,
      q: null,
      status: null,
      source: null,
    });
  };

  // Payment Drawer Logic
  useEffect(() => {
    if (paymentOpen) {
      setPaymentAmount(Math.max(0, ledgerData.current_balance));
    }
  }, [paymentOpen, ledgerData.current_balance]);

  const handlePaymentSubmit = async (e) => {
    e.preventDefault();
    const amount = parseFloat(paymentAmount);

    if (isNaN(amount) || amount <= 0) {
      toast.error("Please enter a valid payment amount");
      return;
    }

    const payload = {
      amount,
      payment_method: paymentMethod,
      description: new FormData(e.currentTarget).get("description") || "Customer settlement payment",
      transaction_date: new Date().toISOString(),
      cheque_details: paymentMethod === "cheque" ? chequeDetails : null,
    };

    try {
      setPaymentLoading(true);
      await axios.post(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/customers/${selectedCustomerId}/payments`,
        payload,
        { headers: { Authorization: `Bearer ${session.accessToken}` } }
      );
      toast.success("Payment recorded successfully & ledger updated");
      setPaymentOpen(false);
      fetchCustomerLedger(selectedCustomerId);
      fetchArDirectory();
    } catch (error) {
      console.error("Error recording payment:", error);
      toast.error(error.response?.data?.message || "Failed to record payment");
    } finally {
      setPaymentLoading(false);
    }
  };

  // Filter Presets for ResourceManagementLayout
  const filterPresets = useMemo(() => [
    { id: "all", label: "All Customers", count: arDirectory.length },
    {
      id: "with_balance",
      label: "Outstanding Dues Only",
      count: arDirectory.filter((c) => Number(c.total_balance || 0) > 0).length,
    },
    {
      id: "over_limit",
      label: "Over Credit Limit",
      count: arDirectory.filter(
        (c) => Number(c.credit_limit || 0) > 0 && Number(c.total_balance || 0) > Number(c.credit_limit || 0)
      ).length,
    },
    {
      id: "settled",
      label: "Settled / Nil Balance",
      count: arDirectory.filter((c) => Number(c.total_balance || 0) <= 0).length,
    },
  ], [arDirectory]);

  // Enterprise Filter Definitions for ResourceManagementLayout
  const filterDefinitions = useMemo(() => [
    {
      key: "status",
      label: "Debt Status",
      type: "select",
      options: [
        { value: "all", label: "All Statuses" },
        { value: "due", label: "Outstanding Dues" },
        { value: "settled", label: "Settled / Nil Balance" },
        { value: "over_limit", label: "Exceeded Credit Limit" },
      ],
    },
    {
      key: "source",
      label: "Customer Channel",
      type: "select",
      options: [
        { value: "all", label: "All Channels" },
        { value: "pos", label: "POS (In-Store)" },
        { value: "shopify", label: "Shopify" },
        { value: "woocommerce", label: "WooCommerce" },
        { value: "daraz", label: "Daraz" },
        { value: "post-office", label: "Post Office" },
        { value: "custom-ecommerce", label: "Custom E-Commerce" },
      ],
    },
    {
      key: "balance_range",
      label: "Balance Range",
      type: "range",
    },
    {
      key: "credit_limit_range",
      label: "Credit Limit Range",
      type: "range",
    },
  ], []);

  // Filtered Directory Data based on Preset & Active Filters
  const filteredDirectory = useMemo(() => {
    return arDirectory.filter((c) => {
      const bal = Number(c.total_balance || 0);
      const limit = Number(c.credit_limit || 0);

      // Search Query Filter
      if (searchQuery) {
        const q = searchQuery.toLowerCase().trim();
        const matchesName = c.name?.toLowerCase().includes(q);
        const matchesPhone = c.phone?.toLowerCase().includes(q);
        const matchesEmail = c.email?.toLowerCase().includes(q);
        if (!matchesName && !matchesPhone && !matchesEmail) return false;
      }

      // Preset Filter
      if (directoryPreset === "with_balance" && bal <= 0) return false;
      if (directoryPreset === "over_limit" && !(limit > 0 && bal > limit)) return false;
      if (directoryPreset === "settled" && bal > 0) return false;

      // Enterprise Active Filter Bar
      if (activeFilters.status && activeFilters.status !== "all" && activeFilters.status !== "") {
        if (activeFilters.status === "due" && bal <= 0) return false;
        if (activeFilters.status === "settled" && bal > 0) return false;
        if (activeFilters.status === "over_limit" && !(limit > 0 && bal > limit)) return false;
      }

      if (activeFilters.source && activeFilters.source !== "all" && activeFilters.source !== "") {
        if (Array.isArray(activeFilters.source)) {
          if (activeFilters.source.length > 0 && !activeFilters.source.includes(c.source)) return false;
        } else {
          if (c.source !== activeFilters.source) return false;
        }
      }

      if (activeFilters.balance_range) {
        const { min, max } = activeFilters.balance_range;
        if (min !== "" && min !== undefined && bal < Number(min)) return false;
        if (max !== "" && max !== undefined && bal > Number(max)) return false;
      }

      if (activeFilters.credit_limit_range) {
        const { min, max } = activeFilters.credit_limit_range;
        if (min !== "" && min !== undefined && limit < Number(min)) return false;
        if (max !== "" && max !== undefined && limit > Number(max)) return false;
      }

      return true;
    });
  }, [arDirectory, directoryPreset, activeFilters, searchQuery]);

  // TanStack Columns for ResourceManagementLayout
  const columns = useMemo(() => [
    {
      accessorKey: "name",
      header: "Customer",
      size: 280,
      minSize: 200,
      filterFn: (row, columnId, filterValue) => {
        if (!filterValue) return true;
        const q = String(filterValue).toLowerCase().trim();
        const c = row.original;
        return Boolean(
          c.name?.toLowerCase().includes(q) ||
          c.phone?.toLowerCase().includes(q) ||
          c.email?.toLowerCase().includes(q)
        );
      },
      cell: ({ row }) => {
        const c = row.original;
        return (
          <div className="flex items-center gap-2.5 py-1">
            <Avatar className="size-8 border border-border shrink-0 shadow-2xs">
              <AvatarFallback className="bg-muted text-muted-foreground font-bold text-[10px]">
                {c.name?.slice(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div className="flex flex-col min-w-0">
              <button
                type="button"
                onClick={() => handleSelectCustomer(c.id)}
                className="font-semibold text-xs text-foreground hover:text-emerald-600 hover:underline cursor-pointer text-left truncate transition-colors leading-none"
              >
                {c.name}
              </button>
              <span className="text-[10px] text-muted-foreground uppercase mt-1">
                {c.source || "POS"}
              </span>
            </div>
          </div>
        );
      },
    },
    {
      accessorKey: "phone",
      header: "Contact Details",
      size: 220,
      minSize: 180,
      cell: ({ row }) => (
        <div className="text-xs text-muted-foreground">
          <div>{row.original.phone || "—"}</div>
          {row.original.email && (
            <div className="text-[11px] text-muted-foreground/80 truncate max-w-[200px]">
              {row.original.email}
            </div>
          )}
        </div>
      ),
    },
    {
      accessorKey: "credit_limit",
      header: () => <div className="text-right">Credit Limit</div>,
      size: 150,
      minSize: 130,
      cell: ({ row }) => {
        const limit = Number(row.original.credit_limit || 0);
        return (
          <div className="text-right font-medium text-xs text-muted-foreground tabular-nums">
            {limit > 0 ? `${currencySymbol} ${limit.toLocaleString("en-US", { minimumFractionDigits: 2 })}` : "No Limit"}
          </div>
        );
      },
    },
    {
      accessorKey: "total_balance",
      header: () => <div className="text-right">Outstanding Balance</div>,
      size: 170,
      minSize: 140,
      cell: ({ row }) => {
        const bal = Number(row.original.total_balance || 0);
        return (
          <div className="text-right font-bold text-xs tabular-nums">
            <span className={bal > 0 ? "text-amber-600 dark:text-amber-400 font-bold" : "text-muted-foreground"}>
              {currencySymbol} {bal.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>
        );
      },
    },
    {
      id: "status",
      header: () => <div className="text-center">Status</div>,
      size: 120,
      minSize: 100,
      cell: ({ row }) => {
        const bal = Number(row.original.total_balance || 0);
        const limit = Number(row.original.credit_limit || 0);
        const isOverLimit = limit > 0 && bal > limit;
        return (
          <div className="flex justify-center">
            {isOverLimit ? (
              <Badge variant="destructive" className="text-[10px] font-semibold">Over Limit</Badge>
            ) : bal > 0 ? (
              <Badge variant="outline" className="text-[10px] font-semibold border-amber-500/30 text-amber-600 bg-amber-500/10">Due</Badge>
            ) : (
              <Badge variant="outline" className="text-[10px] font-semibold border-emerald-500/30 text-emerald-600 bg-emerald-500/10">Settled</Badge>
            )}
          </div>
        );
      },
    },
    {
      id: "actions",
      header: () => <div className="text-right pr-2">Actions</div>,
      size: 140,
      minSize: 120,
      cell: ({ row }) => {
        const c = row.original;
        const bal = Number(c.total_balance || 0);
        return (
          <div className="flex items-center justify-end gap-1.5 pr-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => handleSelectCustomer(c.id)}
              className="h-7 px-2.5 text-xs font-semibold cursor-pointer gap-1"
            >
              <span>Ledger</span>
              <ArrowUpRight className="size-3" />
            </Button>
            {bal > 0 && (
              <Button
                size="sm"
                onClick={() => {
                  setSelectedCustomerId(String(c.id));
                  setPaymentOpen(true);
                }}
                className="h-7 px-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
              >
                Pay
              </Button>
            )}
          </div>
        );
      },
    },
  ], [currencySymbol]);

  // Directory Export
  const exportDirectoryData = useMemo(() => {
    return filteredDirectory.map((c) => ({
      Customer: c.name,
      Phone: c.phone || "",
      Email: c.email || "",
      Source: c.source || "POS",
      "Credit Limit": Number(c.credit_limit || 0),
      "Outstanding Balance": Number(c.total_balance || 0),
    }));
  }, [filteredDirectory]);

  // Statement CSV Export
  const exportStatementData = useMemo(() => {
    if (!ledgerData.ledger || ledgerData.ledger.length === 0) return [];
    return [
      {
        Date: startDate,
        Type: "B/F",
        Reference: "OPENING",
        Description: "Opening Balance Brought Forward",
        "Debit (Invoiced)": 0,
        "Credit (Paid)": 0,
        Balance: ledgerData.opening_balance,
      },
      ...ledgerData.ledger.map((item) => ({
        Date: format(new Date(item.transaction_date), "yyyy-MM-dd"),
        Type: item.type === "debit" ? "INV" : "RCPT",
        Reference: item.reference_type || "TXN",
        Description: item.description || "",
        "Debit (Invoiced)": item.type === "debit" ? parseFloat(item.amount) : 0,
        "Credit (Paid)": item.type === "credit" ? parseFloat(item.amount) : 0,
        Balance: parseFloat(item.balance),
      })),
      {
        Date: endDate,
        Type: "C/F",
        Reference: "CLOSING",
        Description: "Closing Balance Carried Forward",
        "Debit (Invoiced)": ledgerData.period_debits,
        "Credit (Paid)": ledgerData.period_credits,
        Balance: ledgerData.closing_balance,
      },
    ];
  }, [ledgerData, startDate, endDate]);

  // Running Balance Timeline Data for Recharts AreaChart
  const timelineChartData = useMemo(() => {
    if (!ledgerData) return [];

    const points = [];
    const sDate = startDate || formatDateLocal(new Date(new Date().getFullYear(), new Date().getMonth(), 1));

    // Point 0: Opening Balance Brought Forward
    points.push({
      date: sDate,
      displayDate: format(parseLocalDate(sDate), "dd MMM"),
      balance: Number(ledgerData.opening_balance || 0),
      debit: 0,
      credit: 0,
      event: "Opening Balance Brought Forward",
      type: "B/F",
    });

    // Itemized Ledger Transactions
    if (Array.isArray(ledgerData.ledger) && ledgerData.ledger.length > 0) {
      ledgerData.ledger.forEach((item) => {
        const amt = parseFloat(item.amount || 0);
        const isDebit = item.type === "debit";
        const dStr = format(new Date(item.transaction_date), "yyyy-MM-dd");
        points.push({
          date: dStr,
          displayDate: format(new Date(item.transaction_date), "dd MMM"),
          balance: parseFloat(item.balance || 0),
          debit: isDebit ? amt : 0,
          credit: !isDebit ? amt : 0,
          event: item.description || item.reference_type || (isDebit ? "Invoiced Due" : "Settlement Paid"),
          type: isDebit ? "INV" : "RCPT",
        });
      });
    }

    // Closing Balance Point to anchor the time span to endDate
    const eDate = endDate || formatDateLocal(new Date());
    if (eDate && (points.length === 1 || points[points.length - 1].date !== eDate)) {
      points.push({
        date: eDate,
        displayDate: format(parseLocalDate(eDate), "dd MMM"),
        balance: Number(ledgerData.closing_balance || ledgerData.opening_balance || 0),
        debit: 0,
        credit: 0,
        event: "Closing Balance Carried Forward",
        type: "C/F",
      });
    }

    return points;
  }, [ledgerData, startDate, endDate]);

  // Financial Exposure & Settlement Metrics
  const peakBalance = useMemo(() => {
    if (!ledgerData) return 0;
    const balances = [
      Number(ledgerData.opening_balance || 0),
      Number(ledgerData.closing_balance || 0),
      ...(ledgerData.ledger || []).map((i) => parseFloat(i.balance || 0)),
    ];
    return Math.max(...balances, 0);
  }, [ledgerData]);

  const collectionRate = useMemo(() => {
    const debits = Number(ledgerData.period_debits || 0);
    const credits = Number(ledgerData.period_credits || 0);
    const opening = Number(ledgerData.opening_balance || 0);
    const totalDue = opening + debits;
    if (totalDue <= 0) return 100;
    return Math.min(100, Math.max(0, (credits / totalDue) * 100));
  }, [ledgerData]);

  const settlementBarData = useMemo(() => {
    return [
      { name: "Invoiced", amount: Number(ledgerData.period_debits || 0), fill: "#f59e0b" },
      { name: "Collected", amount: Number(ledgerData.period_credits || 0), fill: "#10b981" },
      { name: "Outstanding", amount: Math.max(0, Number(ledgerData.current_balance || 0)), fill: "#6366f1" },
    ];
  }, [ledgerData.period_debits, ledgerData.period_credits, ledgerData.current_balance]);

  return (
    <div className="w-full space-y-4 font-sans pb-1">
      {/* 1. Page Header with Action Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-border/70">
        <PageHeader
          title="Customer Ledger & Receivables"
          icon={User}
        />

        <div className="flex items-center gap-2">
          {activeTab === "directory" ? (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={fetchArDirectory}
                disabled={directoryLoading}
                className="h-8 px-2.5 text-xs font-semibold gap-1.5"
              >
                <RotateCcw className={cn("size-3.5", directoryLoading && "animate-spin")} />
                <span>Refresh</span>
              </Button>
              <DataActions data={exportDirectoryData} fileName="Customer_Receivables_Directory" />
            </>
          ) : (
            selectedCustomerId && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowCharts((prev) => !prev)}
                  className="h-8 text-xs font-semibold gap-1.5"
                >
                  <BarChart3 className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>{showCharts ? "Hide Visuals" : "Visual Analytics"}</span>
                </Button>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={handlePrintStatement}
                  disabled={ledgerLoading}
                  className="h-8 text-xs font-semibold gap-1.5"
                >
                  <Printer className="size-3.5" />
                  <span>Print Statement (SOA)</span>
                </Button>

                <Button
                  size="sm"
                  onClick={() => setPaymentOpen(true)}
                  className="h-8 text-xs font-semibold gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs border-none"
                >
                  <Wallet className="size-3.5" />
                  <span>Record Payment</span>
                </Button>

                <Button
                  variant="ghost"
                  size="sm"
                  onClick={switchToDirectory}
                  className="h-8 text-xs font-semibold text-muted-foreground hover:text-foreground gap-1.5"
                >
                  <ArrowLeft className="size-3.5" />
                  <span>Back to Directory</span>
                </Button>
              </>
            )
          )}
        </div>
      </div>

      {/* 2. Top Navigation Switcher */}
      <div className="flex items-center justify-between border-b border-border/70 pb-0">
        <div className="flex items-center gap-6">
          <button
            type="button"
            onClick={switchToDirectory}
            className={cn(
              "flex items-center gap-2 pb-2.5 text-xs font-semibold border-b-2 transition-all cursor-pointer -mb-[1px]",
              activeTab === "directory"
                ? "border-emerald-500 text-emerald-500 font-bold"
                : "border-transparent text-muted-foreground hover:text-foreground hover:border-border"
            )}
          >
            <Users className="size-3.5" />
            <span>Receivables Directory ({arDirectory.length})</span>
          </button>
          <button
            type="button"
            onClick={switchToDetail}
            className={cn(
              "flex items-center gap-2 pb-2.5 text-xs font-semibold border-b-2 transition-all cursor-pointer -mb-[1px]",
              activeTab === "detail"
                ? "border-emerald-500 text-emerald-500 font-bold"
                : "border-transparent text-muted-foreground hover:text-foreground hover:border-border"
            )}
          >
            <CreditCard className="size-3.5" />
            {selectedCustomerId ? (
              <span>
                Statement: {arDirectory.find((c) => String(c.id) === String(selectedCustomerId))?.name || ledgerData.customer?.name || "Customer"}
              </span>
            ) : (
              <span>Individual Statement & Ledger</span>
            )}
          </button>
        </div>
      </div>

      {/* VIEW A: RESOURCE MANAGEMENT LAYOUT FOR DIRECTORY */}
      {activeTab === "directory" && (
        <ResourceManagementLayout
          data={filteredDirectory}
          columns={columns}
          isLoading={directoryLoading}
          containerClassName="w-full p-0 md:p-0 md:px-0 md:py-0 min-h-0 bg-transparent"
          contentClassName="w-full max-w-full"
          onRowClick={(row) => handleSelectCustomer(row.id)}
          rowClassName="cursor-pointer transition-colors hover:bg-muted/40"
          showExport={false}
          filterPresets={filterPresets}
          activePresetId={directoryPreset}
          onSelectPreset={(presetId) => {
            setDirectoryPreset(presetId);
            updateUrl({
              tab: "directory",
              dir_preset: presetId !== "all" ? presetId : null,
            });
          }}
          filterDefinitions={filterDefinitions}
          activeFilters={activeFilters}
          onFilterChange={(key, val) => {
            setActiveFilters((prev) => {
              const next = { ...prev, [key]: val };
              if (typeof val === "string" || typeof val === "number") {
                updateUrl({ [key]: val || null });
              }
              return next;
            });
          }}
          onRemoveFilter={(key) => {
            setActiveFilters((prev) => {
              const next = { ...prev };
              delete next[key];
              updateUrl({ [key]: null });
              return next;
            });
          }}
          onClearAllFilters={() => {
            setActiveFilters({});
            setSearchQuery("");
            setDirectoryPreset("all");
            updateUrl({
              tab: "directory",
              dir_preset: null,
              search: null,
              q: null,
              status: null,
              source: null,
            });
          }}
          searchPlaceholder="Search customer by name, phone, or email..."
          searchValue={searchQuery}
          onSearchChange={handleSearchChange}

        />
      )}

      {/* VIEW B: DETAILED CUSTOMER STATEMENT & LEDGER */}
      {activeTab === "detail" && (
        <div key={selectedCustomerId || "detail"} className="space-y-4">
          {/* Customer Selection & Date Filter Strip */}
          <Card
            className="border-border/80 shadow-2xs animate-in fade-in slide-in-from-bottom-3 duration-500 fill-mode-both"
            style={{ animationDelay: "40ms", animationFillMode: "both" }}
          >
            <CardContent className="p-4 flex flex-col lg:flex-row items-center justify-between gap-4">
              {/* Customer Combobox */}
              <div className="w-full lg:w-72">
                <Label className="text-[11px] font-bold text-foreground/80 mb-1 block">Customer</Label>
                <Popover open={customerComboOpen} onOpenChange={setCustomerComboOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      role="combobox"
                      className="w-full h-8.5 justify-between text-xs bg-background font-medium"
                    >
                      <div className="flex items-center gap-2 truncate">
                        <User className="size-3.5 text-muted-foreground shrink-0" />
                        <span className="truncate">
                          {selectedCustomerId
                            ? arDirectory.find((c) => String(c.id) === String(selectedCustomerId))?.name ||
                              ledgerData.customer?.name ||
                              "Select Customer"
                            : "Select Customer..."}
                        </span>
                      </div>
                      <ChevronsUpDown className="size-3.5 opacity-50 shrink-0" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[320px] p-0 shadow-md" align="start">
                    <Command>
                      <CommandInput placeholder="Search customer..." className="h-8.5 text-xs" />
                      <CommandList className="max-h-[260px]">
                        <CommandEmpty className="py-4 text-center text-xs text-muted-foreground">No customer found.</CommandEmpty>
                        <CommandGroup>
                          {arDirectory.map((c) => (
                            <CommandItem
                              key={c.id}
                              value={`${c.name} ${c.phone}`}
                              onSelect={() => {
                                const cid = String(c.id);
                                setSelectedCustomerId(cid);
                                setCustomerComboOpen(false);
                                updateUrl({
                                  tab: "detail",
                                  customerId: cid,
                                  customer_id: null,
                                  startDate,
                                  endDate,
                                  start_date: null,
                                  end_date: null,
                                  preset: activeDatePreset,
                                  dir_preset: null,
                                  search: null,
                                  q: null,
                                });
                              }}
                              className="py-2 px-3 flex items-center justify-between cursor-pointer text-xs"
                            >
                              <div className="flex flex-col">
                                <span className="font-semibold text-foreground">{c.name}</span>
                                <span className="text-[10px] text-muted-foreground">{c.phone || "No phone recorded"}</span>
                              </div>
                              <Check className={cn("size-3.5 text-emerald-500", selectedCustomerId === String(c.id) ? "opacity-100" : "opacity-0")} />
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
              </div>

              {/* Date Presets & Custom Pickers */}
              <div className="flex-1 w-full flex flex-col sm:flex-row sm:items-end justify-end gap-3">
                <div className="flex items-center gap-1 bg-muted/60 p-0.5 rounded-lg border border-border/60 self-start sm:self-auto">
                  {[
                    { id: "month", label: "This Month" },
                    { id: "last30", label: "30 Days" },
                    { id: "quarter", label: "This Quarter" },
                    { id: "year", label: "This Year" },
                    { id: "all", label: "All Time" },
                  ].map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => applyDatePreset(p.id)}
                      className={cn(
                        "px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all cursor-pointer",
                        activeDatePreset === p.id
                          ? "bg-card text-foreground shadow-2xs"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  {/* From Date Picker (shadcn Popover + Calendar) */}
                  <div className="space-y-1">
                    <Label className="text-[10px] font-bold text-muted-foreground">From</Label>
                    <Popover open={startCalendarOpen} onOpenChange={setStartCalendarOpen}>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          size="sm"
                          className={cn(
                            "h-8 text-xs font-normal justify-start text-left w-[130px] px-2.5 bg-background shadow-2xs hover:bg-accent",
                            !startDate && "text-muted-foreground"
                          )}
                        >
                          <CalendarIcon className="mr-1.5 size-3.5 opacity-70 shrink-0" />
                          <span className="truncate">
                            {startDate
                              ? format(parseLocalDate(startDate), "dd MMM yyyy")
                              : "Pick date"}
                          </span>
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0 shadow-lg" align="start">
                        <Calendar
                          mode="single"
                          selected={parseLocalDate(startDate)}
                          onSelect={(date) => {
                            if (date) {
                              const sDate = formatDateLocal(date);
                              setStartDate(sDate);
                              setActiveDatePreset("custom");
                              setStartCalendarOpen(false);
                              updateUrl({
                                tab: "detail",
                                customerId: selectedCustomerId || null,
                                customer_id: null,
                                startDate: sDate,
                                endDate,
                                start_date: null,
                                end_date: null,
                                preset: "custom",
                                dir_preset: null,
                                search: null,
                                q: null,
                              });
                            }
                          }}
                          initialFocus
                        />
                      </PopoverContent>
                    </Popover>
                  </div>

                  {/* To Date Picker (shadcn Popover + Calendar) */}
                  <div className="space-y-1">
                    <Label className="text-[10px] font-bold text-muted-foreground">To</Label>
                    <Popover open={endCalendarOpen} onOpenChange={setEndCalendarOpen}>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          size="sm"
                          className={cn(
                            "h-8 text-xs font-normal justify-start text-left w-[130px] px-2.5 bg-background shadow-2xs hover:bg-accent",
                            !endDate && "text-muted-foreground"
                          )}
                        >
                          <CalendarIcon className="mr-1.5 size-3.5 opacity-70 shrink-0" />
                          <span className="truncate">
                            {endDate
                              ? format(parseLocalDate(endDate), "dd MMM yyyy")
                              : "Pick date"}
                          </span>
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0 shadow-lg" align="start">
                        <Calendar
                          mode="single"
                          selected={parseLocalDate(endDate)}
                          onSelect={(date) => {
                            if (date) {
                              const eDate = formatDateLocal(date);
                              setEndDate(eDate);
                              setActiveDatePreset("custom");
                              setEndCalendarOpen(false);
                              updateUrl({
                                tab: "detail",
                                customerId: selectedCustomerId || null,
                                customer_id: null,
                                startDate,
                                endDate: eDate,
                                start_date: null,
                                end_date: null,
                                preset: "custom",
                                dir_preset: null,
                                search: null,
                                q: null,
                              });
                            }
                          }}
                          initialFocus
                        />
                      </PopoverContent>
                    </Popover>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Customer Profile Banner */}
          {selectedCustomerId && ledgerData.customer && (
            <Card
              className="border-border/80 shadow-2xs bg-card/60 animate-in fade-in slide-in-from-bottom-4 duration-500 fill-mode-both"
              style={{ animationDelay: "120ms", animationFillMode: "both" }}
            >
              <CardContent className="p-4 sm:p-5">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-border/60">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-base font-bold text-foreground">
                        {ledgerData.customer.name}
                      </span>
                      <Badge variant="outline" className="text-[10px] font-semibold">
                        A/R Sub-Ledger
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Phone: <strong className="text-foreground">{ledgerData.customer.phone || "—"}</strong>
                      {ledgerData.customer.email && (
                        <span> · Email: <strong className="text-foreground">{ledgerData.customer.email}</strong></span>
                      )}
                    </p>
                  </div>

                  <div className="flex items-center gap-4 text-right">
                    <div>
                      <p className="text-[10px] font-bold uppercase text-muted-foreground">Credit Limit</p>
                      <p className="text-xs font-bold text-foreground mt-0.5">
                        {ledgerData.customer.credit_limit > 0
                          ? `${currencySymbol} ${Number(ledgerData.customer.credit_limit).toLocaleString()}`
                          : "No Limit"}
                      </p>
                    </div>
                    <div className="h-8 w-px bg-border/60" />
                    <div>
                      <p className="text-[10px] font-bold uppercase text-muted-foreground">Lifetime Spent</p>
                      <p className="text-xs font-bold text-foreground mt-0.5">
                        {currencySymbol} {ledgerData.lifetime_value.toLocaleString()}
                      </p>
                    </div>
                    <div className="h-8 w-px bg-border/60" />
                    <div>
                      <p className="text-[10px] font-bold uppercase text-amber-600 dark:text-amber-400">Total Outstanding</p>
                      <p className="text-base font-bold text-amber-600 dark:text-amber-400 mt-0.5 tabular-nums">
                        {currencySymbol} {ledgerData.current_balance.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Aging Breakdown Bar */}
                <div className="pt-4 space-y-2">
                  <div className="flex items-center justify-between text-xs font-semibold text-foreground/80">
                    <span>A/R Aging Analysis</span>
                    <span className="text-[11px] text-muted-foreground font-normal">
                      FIFO Invoice Allocation
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div
                      className="p-2.5 rounded-lg bg-muted/40 border border-border/60 animate-in fade-in zoom-in-95 duration-400 fill-mode-both"
                      style={{ animationDelay: "180ms", animationFillMode: "both" }}
                    >
                      <p className="text-[10px] font-semibold text-muted-foreground">Current (0-30 Days)</p>
                      <p className="text-xs font-bold text-foreground mt-0.5 tabular-nums">
                        {currencySymbol} {ledgerData.aging.current.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                      </p>
                    </div>
                    <div
                      className="p-2.5 rounded-lg bg-muted/40 border border-border/60 animate-in fade-in zoom-in-95 duration-400 fill-mode-both"
                      style={{ animationDelay: "230ms", animationFillMode: "both" }}
                    >
                      <p className="text-[10px] font-semibold text-muted-foreground">31-60 Days</p>
                      <p className="text-xs font-bold text-foreground mt-0.5 tabular-nums">
                        {currencySymbol} {ledgerData.aging.days_31_60.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                      </p>
                    </div>
                    <div
                      className="p-2.5 rounded-lg bg-muted/40 border border-border/60 animate-in fade-in zoom-in-95 duration-400 fill-mode-both"
                      style={{ animationDelay: "280ms", animationFillMode: "both" }}
                    >
                      <p className="text-[10px] font-semibold text-muted-foreground">61-90 Days</p>
                      <p className="text-xs font-bold text-foreground mt-0.5 tabular-nums">
                        {currencySymbol} {ledgerData.aging.days_61_90.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                      </p>
                    </div>
                    <div
                      className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-700 dark:text-rose-400 animate-in fade-in zoom-in-95 duration-400 fill-mode-both"
                      style={{ animationDelay: "330ms", animationFillMode: "both" }}
                    >
                      <p className="text-[10px] font-semibold">90+ Days Overdue</p>
                      <p className="text-xs font-bold mt-0.5 tabular-nums">
                        {currencySymbol} {ledgerData.aging.days_90_plus.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                      </p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Visual Financial Analytics Section */}
          {selectedCustomerId && showCharts && hasMounted && (
            <div
              className="grid grid-cols-1 lg:grid-cols-12 gap-4 animate-in fade-in slide-in-from-bottom-4 duration-500 fill-mode-both"
              style={{ animationDelay: "160ms", animationFillMode: "both" }}
            >
              {/* Primary Chart: Balance & Exposure Trend */}
              <Card className="lg:col-span-8 border-border/80 shadow-2xs bg-card/60">
                <CardHeader className="p-4 pb-2 border-b border-border/60 flex flex-row items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <TrendingUp className="size-4 text-emerald-600 dark:text-emerald-400" />
                      <CardTitle className="text-xs sm:text-sm font-bold text-foreground">
                        Running Balance & Exposure Trajectory
                      </CardTitle>
                    </div>
                    <CardDescription className="text-[11px] text-muted-foreground mt-0.5">
                      Continuous statutory balance tracking over the selected billing period.
                    </CardDescription>
                  </div>

                  <div className="flex items-center gap-3 text-right shrink-0">
                    <div>
                      <span className="text-[10px] uppercase font-bold text-muted-foreground block">
                        Peak Balance
                      </span>
                      <span className="text-xs font-bold text-foreground tabular-nums">
                        {currencySymbol} {peakBalance.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                    {Number(ledgerData.customer?.credit_limit || 0) > 0 && (
                      <div className="hidden sm:block pl-3 border-l border-border/60">
                        <span className="text-[10px] uppercase font-bold text-muted-foreground block">
                          Credit Limit
                        </span>
                        <span className="text-xs font-semibold text-muted-foreground tabular-nums">
                          {currencySymbol} {Number(ledgerData.customer.credit_limit).toLocaleString("en-US", { minimumFractionDigits: 2 })}
                        </span>
                      </div>
                    )}
                  </div>
                </CardHeader>

                <CardContent className="p-4 pt-4">
                  <div className="h-[240px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={timelineChartData} margin={{ top: 10, right: 15, left: 0, bottom: 0 }}>
                        <defs>
                          <linearGradient id="balanceGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                            <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="currentColor" className="text-border/40" />
                        <XAxis
                          dataKey="displayDate"
                          axisLine={false}
                          tickLine={false}
                          tick={{ fontSize: 10, fill: "currentColor" }}
                          className="text-muted-foreground"
                          dy={6}
                        />
                        <YAxis
                          axisLine={false}
                          tickLine={false}
                          tick={{ fontSize: 10, fill: "currentColor" }}
                          className="text-muted-foreground"
                          tickFormatter={(val) => {
                            if (Math.abs(val) >= 1000000) return `${(val / 1000000).toFixed(1)}M`;
                            if (Math.abs(val) >= 1000) return `${(val / 1000).toFixed(0)}k`;
                            return val;
                          }}
                        />
                        <RechartsTooltip content={<CustomTimelineTooltip currencySymbol={currencySymbol} />} />
                        {Number(ledgerData.customer?.credit_limit || 0) > 0 && (
                          <ReferenceLine
                            y={Number(ledgerData.customer.credit_limit)}
                            stroke="#ef4444"
                            strokeDasharray="4 4"
                            strokeWidth={1.5}
                            label={{
                              value: "Limit",
                              fill: "#ef4444",
                              fontSize: 10,
                              position: "insideTopRight",
                              offset: 5,
                            }}
                          />
                        )}
                        <Area
                          type="monotone"
                          dataKey="balance"
                          stroke="#10b981"
                          strokeWidth={2.5}
                          fillOpacity={1}
                          fill="url(#balanceGradient)"
                          activeDot={{ r: 5, fill: "#10b981", stroke: "#ffffff", strokeWidth: 2 }}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>

              {/* Secondary Card: Cash Settlement & Recovery */}
              <Card className="lg:col-span-4 border-border/80 shadow-2xs bg-card/60 flex flex-col justify-between">
                <CardHeader className="p-4 pb-2 border-b border-border/60">
                  <div className="flex items-center gap-2">
                    <Activity className="size-4 text-emerald-600 dark:text-emerald-400" />
                    <CardTitle className="text-xs sm:text-sm font-bold text-foreground">
                      Settlement & Recovery
                    </CardTitle>
                  </div>
                  <CardDescription className="text-[11px] text-muted-foreground mt-0.5">
                    Cash collection efficiency & period flow.
                  </CardDescription>
                </CardHeader>

                <CardContent className="p-4 space-y-4 flex-1 flex flex-col justify-center">
                  {/* Recovery Rate Progress Bar */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-muted-foreground">Recovery Rate</span>
                      <span className="font-bold text-foreground">
                        {collectionRate.toFixed(1)}%
                      </span>
                    </div>
                    <div className="h-2 w-full bg-muted rounded-full overflow-hidden flex">
                      <div
                        className="bg-emerald-600 h-full rounded-full transition-all duration-500"
                        style={{ width: `${Math.min(100, Math.max(0, collectionRate))}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-muted-foreground pt-0.5">
                      <span className="text-amber-600 dark:text-amber-400 font-medium">
                        Invoiced: {currencySymbol} {Number(ledgerData.period_debits).toLocaleString("en-US", { minimumFractionDigits: 2 })}
                      </span>
                      <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                        Paid: {currencySymbol} {Number(ledgerData.period_credits).toLocaleString("en-US", { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                  </div>

                  {/* Period Inflow vs Outflow Mini Bars */}
                  <div className="h-[140px] w-full pt-1">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={settlementBarData}
                        margin={{ top: 10, right: 10, left: -15, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="currentColor" className="text-border/40" />
                        <XAxis
                          dataKey="name"
                          axisLine={false}
                          tickLine={false}
                          tick={{ fontSize: 10, fill: "currentColor" }}
                          className="text-muted-foreground"
                        />
                        <YAxis
                          axisLine={false}
                          tickLine={false}
                          tick={{ fontSize: 9, fill: "currentColor" }}
                          className="text-muted-foreground"
                          tickFormatter={(val) => {
                            if (val >= 1000000) return `${(val / 1000000).toFixed(1)}M`;
                            if (val >= 1000) return `${(val / 1000).toFixed(0)}k`;
                            return val;
                          }}
                        />
                        <RechartsTooltip
                          formatter={(val) => [
                            `${currencySymbol} ${Number(val).toLocaleString("en-US", { minimumFractionDigits: 2 })}`,
                            "Amount",
                          ]}
                          contentStyle={{
                            backgroundColor: "var(--card)",
                            borderColor: "var(--border)",
                            borderRadius: "8px",
                            fontSize: "11px",
                          }}
                        />
                        <Bar dataKey="amount" radius={[4, 4, 0, 0]} maxBarSize={36}>
                          {settlementBarData.map((entry, index) => (
                            <Cell key={`settle-cell-${index}`} fill={entry.fill} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Detailed GAAP-Compliant Ledger Statement */}
          {selectedCustomerId ? (
            <Card
              className="border-border/80 shadow-2xs animate-in fade-in slide-in-from-bottom-5 duration-600 fill-mode-both"
              style={{ animationDelay: "200ms", animationFillMode: "both" }}
            >
              <CardHeader className="p-4 pb-3 border-b border-border/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <CardTitle className="text-sm font-bold text-foreground">
                    Statement of Account Ledger
                  </CardTitle>
                  <CardDescription className="text-xs text-muted-foreground">
                    Itemized debits, credits, and continuous running balances for the period.
                  </CardDescription>
                </div>

                <div className="flex items-center gap-2">
                  <DataActions data={exportStatementData} fileName={`Ledger_${ledgerData.customer?.name || "Customer"}`} />
                </div>
              </CardHeader>

              <CardContent className="p-0">
                <Table>
                  <TableHeader className="bg-muted/40">
                    <TableRow className="border-border/60 hover:bg-transparent">
                      <TableHead className="text-xs font-bold text-foreground/80 py-2.5 px-4">Date</TableHead>
                      <TableHead className="text-xs font-bold text-foreground/80 py-2.5 px-3">Type</TableHead>
                      <TableHead className="text-xs font-bold text-foreground/80 py-2.5 px-4">Reference & Description</TableHead>
                      <TableHead className="text-xs font-bold text-foreground/80 py-2.5 px-4 text-right">Debit (Invoiced)</TableHead>
                      <TableHead className="text-xs font-bold text-foreground/80 py-2.5 px-4 text-right">Credit (Paid)</TableHead>
                      <TableHead className="text-xs font-bold text-foreground/80 py-2.5 px-4 text-right">Running Balance</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {ledgerLoading ? (
                      <TableRow>
                        <TableCell colSpan={6} className="py-12 text-center text-muted-foreground text-xs">
                          <Loader2 className="size-6 animate-spin mx-auto mb-2 text-muted-foreground/60" />
                          Auditing customer ledger transactions...
                        </TableCell>
                      </TableRow>
                    ) : (
                      <>
                        {/* Opening Balance b/f Row */}
                        <TableRow
                          className="bg-muted/20 font-semibold border-b border-border/70 animate-in fade-in duration-300 fill-mode-both"
                          style={{ animationDelay: "280ms", animationFillMode: "both" }}
                        >
                          <TableCell className="py-2.5 px-4 text-xs text-muted-foreground tabular-nums">
                            {startDate}
                          </TableCell>
                          <TableCell className="py-2.5 px-3">
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-muted border border-border text-foreground/70">
                              B/F
                            </span>
                          </TableCell>
                          <TableCell className="py-2.5 px-4 text-xs font-semibold text-foreground/90 italic">
                            Opening Balance Brought Forward
                          </TableCell>
                          <TableCell className="text-right py-2.5 px-4 text-xs text-muted-foreground">—</TableCell>
                          <TableCell className="text-right py-2.5 px-4 text-xs text-muted-foreground">—</TableCell>
                          <TableCell className="text-right py-2.5 px-4 text-xs font-bold text-foreground tabular-nums">
                            {currencySymbol} {ledgerData.opening_balance.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </TableCell>
                        </TableRow>

                        {/* Itemized Transactions */}
                        {ledgerData.ledger.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={6} className="py-8 text-center text-xs text-muted-foreground italic">
                              No financial transactions recorded during this specific period.
                            </TableCell>
                          </TableRow>
                        ) : (
                          ledgerData.ledger.map((item, idx) => {
                            const isDebit = item.type === "debit";
                            const amt = parseFloat(item.amount || 0);
                            const bal = parseFloat(item.balance || 0);

                            return (
                              <TableRow
                                key={idx}
                                className="hover:bg-muted/30 transition-colors border-border/50 text-xs animate-in fade-in duration-300 fill-mode-both"
                                style={{ animationDelay: `${Math.min(320 + idx * 30, 650)}ms`, animationFillMode: "both" }}
                              >
                                <TableCell className="py-2.5 px-4 text-muted-foreground tabular-nums">
                                  {format(new Date(item.transaction_date), "dd MMM yyyy")}
                                </TableCell>
                                <TableCell className="py-2.5 px-3">
                                  <Badge
                                    variant="outline"
                                    className={cn(
                                      "text-[10px] font-bold px-1.5 py-0.2",
                                      isDebit
                                        ? "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20"
                                        : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20"
                                    )}
                                  >
                                    {isDebit ? "INV" : "RCPT"}
                                  </Badge>
                                </TableCell>
                                <TableCell className="py-2.5 px-4">
                                  <div className="flex flex-col">
                                    <span className="font-semibold text-foreground">
                                      {item.description || item.reference_type || "Transaction"}
                                    </span>
                                    {item.reference_id && (
                                      <span className="text-[10px] text-muted-foreground">
                                        Ref: {item.reference_id.slice(0, 8)}...
                                      </span>
                                    )}
                                  </div>
                                </TableCell>
                                <TableCell className="text-right py-2.5 px-4 font-semibold text-amber-600 dark:text-amber-400 tabular-nums">
                                  {isDebit ? `${currencySymbol} ${amt.toLocaleString("en-US", { minimumFractionDigits: 2 })}` : "—"}
                                </TableCell>
                                <TableCell className="text-right py-2.5 px-4 font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                                  {!isDebit ? `${currencySymbol} ${amt.toLocaleString("en-US", { minimumFractionDigits: 2 })}` : "—"}
                                </TableCell>
                                <TableCell className="text-right py-2.5 px-4 font-bold text-foreground tabular-nums">
                                  {currencySymbol} {bal.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </TableCell>
                              </TableRow>
                            );
                          })
                        )}

                        {/* Closing Balance c/f Row */}
                        <TableRow
                          className="bg-muted/40 font-bold border-t-2 border-border border-b-2 text-xs animate-in fade-in duration-300 fill-mode-both"
                          style={{ animationDelay: `${Math.min(350 + ledgerData.ledger.length * 30, 700)}ms`, animationFillMode: "both" }}
                        >
                          <TableCell className="py-3 px-4 text-muted-foreground tabular-nums">
                            {endDate}
                          </TableCell>
                          <TableCell className="py-3 px-3">
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-muted border border-border text-foreground">
                              C/F
                            </span>
                          </TableCell>
                          <TableCell className="py-3 px-4 text-xs font-bold text-foreground uppercase tracking-wide">
                            Closing Balance Carried Forward
                          </TableCell>
                          <TableCell className="text-right py-3 px-4 font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                            {currencySymbol} {ledgerData.period_debits.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                          </TableCell>
                          <TableCell className="text-right py-3 px-4 font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                            {currencySymbol} {ledgerData.period_credits.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                          </TableCell>
                          <TableCell className="text-right py-3 px-4 font-bold text-foreground tabular-nums text-sm">
                            {currencySymbol} {ledgerData.closing_balance.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </TableCell>
                        </TableRow>
                      </>
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          ) : (
            <Card
              className="border-border/80 border-dashed p-12 text-center animate-in fade-in slide-in-from-bottom-4 duration-500 fill-mode-both"
              style={{ animationDelay: "150ms", animationFillMode: "both" }}
            >
              <User className="size-10 text-muted-foreground/40 mx-auto mb-3" />
              <h3 className="text-sm font-bold text-foreground">No Customer Selected</h3>
              <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
                Please select a customer from the dropdown above, or choose one from the Receivables Directory.
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={switchToDirectory}
                className="mt-4 text-xs font-semibold cursor-pointer active:scale-95 transition-transform"
              >
                Go to Receivables Directory
              </Button>
            </Card>
          )}
        </div>
      )}

      {/* Hidden Print Statement Template Targeted by useReactToPrint */}
      <div className="hidden">
        <CustomerStatementTemplate
          ref={printStatementRef}
          customer={ledgerData.customer}
          ledger={ledgerData.ledger}
          openingBalance={ledgerData.opening_balance}
          closingBalance={ledgerData.closing_balance}
          periodDebits={ledgerData.period_debits}
          periodCredits={ledgerData.period_credits}
          dateRange={{ startDate, endDate }}
          aging={ledgerData.aging}
        />
      </div>

      {/* Payment Slide-Over Sheet */}
      <Sheet open={paymentOpen} onOpenChange={setPaymentOpen}>
        <SheetContent side="right" className="sm:max-w-md w-full p-0 flex flex-col h-full bg-background border-l shadow-2xl">
          <SheetHeader className="px-6 py-5 border-b border-border bg-background shrink-0">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-lg border border-emerald-500/20">
                <Wallet className="size-5" />
              </div>
              <div>
                <SheetTitle className="text-lg font-bold text-foreground">Record Payment</SheetTitle>
                <SheetDescription className="text-xs text-muted-foreground">
                  Apply payment to {ledgerData.customer?.name || "customer account"}
                </SheetDescription>
              </div>
            </div>
          </SheetHeader>

          <form id="payment-form" onSubmit={handlePaymentSubmit} className="flex-1 flex flex-col min-h-0">
            <div className="p-6 space-y-5 overflow-y-auto flex-1 text-xs">
              {/* Outstanding Reference */}
              <div className="p-3 rounded-lg bg-muted/40 border border-border/60 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-medium text-muted-foreground">Current Balance</p>
                  <p className="text-base font-bold text-foreground mt-0.5">
                    {currencySymbol} {ledgerData.current_balance.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                  </p>
                </div>
                <Badge variant={ledgerData.current_balance > 0 ? "outline" : "secondary"} className="text-[10px]">
                  {ledgerData.current_balance > 0 ? "Outstanding" : "Settled"}
                </Badge>
              </div>

              {/* Amount Input */}
              <div className="space-y-1.5">
                <Label htmlFor="amount" className="text-xs font-bold text-foreground">
                  Payment Amount ({currencySymbol})
                </Label>
                <div className="relative">
                  <Input
                    id="amount"
                    name="amount"
                    type="number"
                    step="0.01"
                    value={paymentAmount}
                    onChange={(e) => setPaymentAmount(parseFloat(e.target.value) || 0)}
                    className="h-10 text-base font-bold"
                    required
                  />
                </div>
                <div className="grid grid-cols-3 gap-2 pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setPaymentAmount(Math.max(0, ledgerData.current_balance))}
                    className="h-7 text-[11px] font-semibold"
                  >
                    Full Balance
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setPaymentAmount(Math.max(0, ledgerData.current_balance / 2))}
                    className="h-7 text-[11px] font-semibold"
                  >
                    50%
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setPaymentAmount(0)}
                    className="h-7 text-[11px] font-semibold"
                  >
                    Clear
                  </Button>
                </div>
              </div>

              {/* Sourcing Channel */}
              <div className="space-y-2">
                <Label className="text-xs font-bold text-foreground">Payment Method</Label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: "cash", icon: Wallet, label: "Cash" },
                    { id: "bank", icon: Building2, label: "Bank" },
                    { id: "cheque", icon: CreditCard, label: "Cheque" },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setPaymentMethod(m.id)}
                      className={cn(
                        "flex flex-col items-center justify-center gap-1.5 p-2.5 rounded-lg border transition-all cursor-pointer",
                        paymentMethod === m.id
                          ? "bg-card border-emerald-500/60 text-foreground font-bold shadow-2xs"
                          : "bg-muted/30 border-border/60 text-muted-foreground hover:text-foreground"
                      )}
                    >
                      <m.icon className="size-4" />
                      <span className="text-[11px]">{m.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Cheque Details if Cheque selected */}
              {paymentMethod === "cheque" && (
                <div className="space-y-3 p-3 bg-muted/40 rounded-lg border border-border/60">
                  <div className="space-y-1">
                    <Label className="text-[11px] font-medium">Bank Name</Label>
                    <Input
                      value={chequeDetails.bank_name}
                      onChange={(e) => setChequeDetails({ ...chequeDetails, bank_name: e.target.value })}
                      placeholder="e.g. Commercial Bank"
                      className="h-8 text-xs"
                      required
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <Label className="text-[11px] font-medium">Cheque Number</Label>
                      <Input
                        value={chequeDetails.cheque_number}
                        onChange={(e) => setChequeDetails({ ...chequeDetails, cheque_number: e.target.value })}
                        placeholder="CX-000000"
                        className="h-8 text-xs"
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[11px] font-medium">Cheque Date</Label>
                      <Input
                        type="date"
                        value={chequeDetails.cheque_date}
                        onChange={(e) => setChequeDetails({ ...chequeDetails, cheque_date: e.target.value })}
                        className="h-8 text-xs"
                        required
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Note / Memo */}
              <div className="space-y-1">
                <Label htmlFor="description" className="text-xs font-medium">Note / Reference</Label>
                <Input
                  id="description"
                  name="description"
                  placeholder="e.g. Settlement for INV-001 or Cheque memo"
                  className="h-8 text-xs"
                />
              </div>
            </div>

            <SheetFooter className="px-6 py-4 border-t border-border bg-background flex flex-row items-center justify-end gap-2 shrink-0">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setPaymentOpen(false)}
                className="text-xs font-semibold"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={paymentLoading}
                className="text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white min-w-[100px]"
              >
                {paymentLoading ? <Loader2 className="size-3.5 animate-spin mr-1.5" /> : <Check className="size-3.5 mr-1.5" />}
                Post Payment
              </Button>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  );
}
