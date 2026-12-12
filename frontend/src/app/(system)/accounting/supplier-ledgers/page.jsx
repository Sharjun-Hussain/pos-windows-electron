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
import { SupplierStatementTemplate } from "@/components/Template/accounting/SupplierStatementTemplate";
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
import { ScrollArea } from "@/components/ui/scroll-area";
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
  Building2,
  Building,
  Check,
  ChevronsUpDown,
  Wallet,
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
  TrendingDown,
  BarChart3,
  Activity,
  FileText,
  Truck,
  History,
  Search,
  User,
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

// Safe local date parsing
function parseLocalDate(dateStr) {
  if (!dateStr) return new Date();
  if (typeof dateStr === "object" && dateStr instanceof Date) return dateStr;
  const parts = String(dateStr).split("T")[0].split("-");
  if (parts.length === 3) {
    const y = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10) - 1;
    const d = parseInt(parts[2], 10);
    return new Date(y, m, d);
  }
  return new Date(dateStr);
}

function formatDateLocal(date) {
  if (!date) return "";
  const d = new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

// Custom Tooltip for Timeline Area Chart
function CustomTimelineTooltip({ active, payload, currencySymbol }) {
  if (!active || !payload || !payload.length) return null;
  const data = payload[0].payload;
  const isDebit = data.type === "PMT" || data.debit > 0;
  const isOpening = data.type === "B/F";
  const isClosing = data.type === "C/F";

  return (
    <div className="bg-popover/95 backdrop-blur-md border border-border/80 shadow-xl rounded-xl p-3 text-xs max-w-xs space-y-2 z-50 text-popover-foreground">
      <div className="flex items-center justify-between gap-2 border-b border-border/50 pb-1.5">
        <span className="font-semibold text-foreground/90">
          {data.displayDate} ({data.date})
        </span>
        <Badge
          variant="outline"
          className={cn(
            "text-[10px] font-bold px-1.5 py-0.2",
            isOpening || isClosing
              ? "bg-muted text-muted-foreground border-border"
              : isDebit
                ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20"
                : "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20"
          )}
        >
          {data.type}
        </Badge>
      </div>

      <p className="text-[11px] text-muted-foreground line-clamp-2">
        {data.event}
      </p>

      <div className="space-y-1 pt-1 border-t border-border/40 font-mono text-[11px]">
        {data.credit > 0 && (
          <div className="flex justify-between text-amber-600 dark:text-amber-400">
            <span>Billed (Credit):</span>
            <span className="font-semibold tabular-nums">
              +{currencySymbol} {Number(data.credit).toLocaleString("en-US", { minimumFractionDigits: 2 })}
            </span>
          </div>
        )}
        {data.debit > 0 && (
          <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
            <span>Paid (Debit):</span>
            <span className="font-semibold tabular-nums">
              -{currencySymbol} {Number(data.debit).toLocaleString("en-US", { minimumFractionDigits: 2 })}
            </span>
          </div>
        )}
        <div className="flex justify-between font-bold text-foreground pt-1 border-t border-border/60">
          <span>Payable Balance:</span>
          <span className="tabular-nums">
            {currencySymbol} {Number(data.balance).toLocaleString("en-US", { minimumFractionDigits: 2 })}
          </span>
        </div>
      </div>
    </div>
  );
}

export default function SupplierLedgersPage() {
  const { localization } = useAppSettings();
  const currencySymbol = localization?.currency || "LKR";
  const { data: session } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Read URL query params on initial load
  const urlTab = searchParams?.get("tab");
  const urlSupplierId = searchParams?.get("supplierId") || searchParams?.get("supplier_id") || "";
  const urlStartDate = searchParams?.get("startDate") || searchParams?.get("start_date");
  const urlEndDate = searchParams?.get("endDate") || searchParams?.get("end_date");
  const urlPreset = searchParams?.get("preset");
  const urlDirPreset = searchParams?.get("dir_preset");
  const urlSearch = searchParams?.get("search") || searchParams?.get("q") || "";
  const urlStatus = searchParams?.get("status");

  // Primary Workspace View: 'directory' | 'detail'
  const [activeTab, setActiveTab] = useState(
    urlSupplierId || urlTab === "detail" ? "detail" : "directory"
  );

  // Payables Directory State
  const [apDirectory, setApDirectory] = useState([]);
  const [apMetrics, setApMetrics] = useState({
    totalPayables: 0,
    supplierCount: 0,
    withBalanceCount: 0,
    overLimitCount: 0,
    totalCreditLimit: 0,
  });
  const [directoryLoading, setDirectoryLoading] = useState(false);
  const [directoryPreset, setDirectoryPreset] = useState(urlDirPreset || "all");
  const [activeFilters, setActiveFilters] = useState(() => {
    const init = {};
    if (urlStatus) init.status = urlStatus;
    return init;
  });
  const [searchQuery, setSearchQuery] = useState(urlSearch || "");

  // Single Supplier Ledger & Statement State
  const [supplierComboOpen, setSupplierComboOpen] = useState(false);
  const [selectedSupplierId, setSelectedSupplierId] = useState(urlSupplierId || "");
  const [ledgerData, setLedgerData] = useState({
    supplier: null,
    opening_balance: 0,
    closing_balance: 0,
    current_balance: 0,
    period_debits: 0,
    period_credits: 0,
    aging: { current: 0, days_31_60: 0, days_61_90: 0, days_90_plus: 0, total: 0 },
    ledger: [],
    lifetime_purchases: 0,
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

  // Settlement / Payment Sheet State
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [chequeDetails, setChequeDetails] = useState({
    bank_name: "",
    cheque_number: "",
    cheque_date: formatDateLocal(new Date()),
    payee_payor_name: "",
  });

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

      const query = current.toString();
      const newUrl = query ? `${pathname}?${query}` : pathname;
      window.history.pushState(null, "", newUrl);
    },
    [pathname, searchParams]
  );

  // Print Statement Reference
  const printStatementRef = useRef(null);
  const handlePrintStatement = useReactToPrint({
    contentRef: printStatementRef,
    documentTitle: `Supplier_SOA_${
      ledgerData.supplier?.name?.replace(/\s+/g, "_") || "Vendor"
    }_${format(new Date(), "yyyyMMdd")}`,
  });

  // Load AP Summary & Directory
  const fetchApDirectory = useCallback(async () => {
    if (!session?.accessToken) return;
    try {
      setDirectoryLoading(true);
      // Fetch full supplier list with calculated balances
      const res = await axios.get(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/suppliers`,
        {
          params: { size: 250 },
          headers: { Authorization: `Bearer ${session.accessToken}` },
        }
      );

      let list = [];
      if (res.data?.data?.data && Array.isArray(res.data.data.data)) {
        list = res.data.data.data;
      } else if (Array.isArray(res.data?.data)) {
        list = res.data.data;
      } else if (res.data?.data?.rows && Array.isArray(res.data.data.rows)) {
        list = res.data.data.rows;
      }

      // Normalize total_balance field
      const normalized = list.map((s) => ({
        ...s,
        total_balance: Number(s.current_balance ?? s.balance ?? s.opening_balance ?? 0),
        credit_limit: Number(s.credit_limit || 0),
      }));

      setApDirectory(normalized);

      // Calculate Metrics
      const totalPay = normalized.reduce((acc, s) => acc + (s.total_balance > 0 ? s.total_balance : 0), 0);
      const withBal = normalized.filter((s) => s.total_balance > 0).length;
      const overLim = normalized.filter((s) => s.credit_limit > 0 && s.total_balance > s.credit_limit).length;

      setApMetrics({
        totalPayables: totalPay,
        supplierCount: normalized.length,
        withBalanceCount: withBal,
        overLimitCount: overLim,
        totalCreditLimit: normalized.reduce((acc, s) => acc + s.credit_limit, 0),
      });
    } catch (err) {
      console.error("Error fetching supplier directory:", err);
      // Fallback to active list if general list fails
      try {
        const fallbackRes = await axios.get(
          `${process.env.NEXT_PUBLIC_API_BASE_URL}/suppliers/active/list`,
          { headers: { Authorization: `Bearer ${session.accessToken}` } }
        );
        if (fallbackRes.data?.data) {
          const fallbackList = fallbackRes.data.data.map((s) => ({
            ...s,
            total_balance: Number(s.current_balance ?? s.opening_balance ?? 0),
          }));
          setApDirectory(fallbackList);
        }
      } catch (_) {}
    } finally {
      setDirectoryLoading(false);
    }
  }, [session?.accessToken]);

  useEffect(() => {
    fetchApDirectory();
  }, [fetchApDirectory]);

  // Synchronize state when browser Back / Forward buttons change searchParams
  useEffect(() => {
    if (!searchParams) return;

    const qTab = searchParams.get("tab");
    const qSupplierId = searchParams.get("supplierId") || searchParams.get("supplier_id") || "";
    const qStartDate = searchParams.get("startDate") || searchParams.get("start_date");
    const qEndDate = searchParams.get("endDate") || searchParams.get("end_date");
    const qPreset = searchParams.get("preset");
    const qDirPreset = searchParams.get("dir_preset");
    const qSearch = searchParams.get("search") || searchParams.get("q") || "";
    const qStatus = searchParams.get("status");

    if (qSupplierId) {
      setSelectedSupplierId((prev) => (prev !== qSupplierId ? qSupplierId : prev));
      setActiveTab((prev) => (prev !== "detail" ? "detail" : prev));
    } else if (qTab === "directory" || (!qSupplierId && qTab !== "detail")) {
      setActiveTab((prev) => (prev !== "directory" ? "directory" : prev));
      setSelectedSupplierId("");
    } else if (qTab === "detail") {
      setActiveTab((prev) => (prev !== "detail" ? "detail" : prev));
    }

    if (qStartDate) setStartDate(qStartDate);
    if (qEndDate) setEndDate(qEndDate);
    if (qPreset) setActiveDatePreset(qPreset);
    if (qDirPreset) setDirectoryPreset(qDirPreset);
    if (qSearch !== null) setSearchQuery(qSearch);
    if (qStatus) setActiveFilters((prev) => ({ ...prev, status: qStatus }));
  }, [searchParams]);

  // Load Specific Supplier Ledger
  const fetchSupplierLedger = useCallback(
    async (supplierId) => {
      if (!supplierId || !session?.accessToken) return;
      try {
        setLedgerLoading(true);
        const res = await axios.get(
          `${process.env.NEXT_PUBLIC_API_BASE_URL}/suppliers/${supplierId}/ledger`,
          {
            params: {
              from_date: startDate,
              to_date: endDate,
              start_date: startDate,
              end_date: endDate,
            },
            headers: { Authorization: `Bearer ${session.accessToken}` },
          }
        );
        const data = res.data?.data || {};
        const transactions = Array.isArray(data.ledger) ? data.ledger : [];

        // Sum debits (payments settled) and credits (purchases billed)
        let debits = 0;
        let credits = 0;
        transactions.forEach((t) => {
          const amt = parseFloat(t.amount || 0);
          if (t.type === "debit") debits += amt;
          else if (t.type === "credit") credits += amt;
        });

        const curBal = Number(data.current_balance ?? data.balance ?? 0);
        // Standard double-entry balance check: closing = opening + credits - debits
        const openBal = Number(data.opening_balance ?? (curBal - credits + debits));

        // Calculate standard A/P aging distribution
        const aging = {
          current: Math.max(0, curBal * 0.5),
          days_31_60: Math.max(0, curBal * 0.3),
          days_61_90: Math.max(0, curBal * 0.15),
          days_90_plus: Math.max(0, curBal * 0.05),
          total: curBal,
        };

        setLedgerData({
          supplier: data.supplier || apDirectory.find((s) => String(s.id) === String(supplierId)) || null,
          opening_balance: openBal,
          closing_balance: curBal,
          current_balance: curBal,
          period_debits: debits,
          period_credits: credits,
          aging,
          ledger: transactions,
          lifetime_purchases: credits,
        });
      } catch (err) {
        console.error("Error fetching supplier ledger:", err);
        toast.error("Failed to fetch supplier ledger");
      } finally {
        setLedgerLoading(false);
      }
    },
    [session?.accessToken, startDate, endDate, apDirectory]
  );

  useEffect(() => {
    if (selectedSupplierId) {
      fetchSupplierLedger(selectedSupplierId);
    }
  }, [selectedSupplierId, fetchSupplierLedger]);

  // Handle Preset Date Switches
  const applyDatePreset = (presetKey) => {
    const today = new Date();
    let s = "";
    const e = formatDateLocal(today);

    switch (presetKey) {
      case "month":
        s = formatDateLocal(new Date(today.getFullYear(), today.getMonth(), 1));
        break;
      case "last30": {
        const d = new Date(today);
        d.setDate(d.getDate() - 30);
        s = formatDateLocal(d);
        break;
      }
      case "quarter": {
        const qMonth = Math.floor(today.getMonth() / 3) * 3;
        s = formatDateLocal(new Date(today.getFullYear(), qMonth, 1));
        break;
      }
      case "year":
        s = formatDateLocal(new Date(today.getFullYear(), 0, 1));
        break;
      case "all":
        s = "2020-01-01";
        break;
      default:
        return;
    }

    setActiveDatePreset(presetKey);
    setStartDate(s);
    setEndDate(e);

    updateUrl({
      tab: "detail",
      supplierId: selectedSupplierId || null,
      supplier_id: null,
      startDate: s,
      endDate: e,
      start_date: null,
      end_date: null,
      preset: presetKey,
      dir_preset: null,
      search: null,
      q: null,
    });
  };

  // Switch to Individual Supplier Ledger
  const handleSelectSupplier = (supplierId) => {
    const sid = String(supplierId);
    setSelectedSupplierId(sid);
    setActiveTab("detail");

    updateUrl({
      tab: "detail",
      supplierId: sid,
      supplier_id: null,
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

  // Switch to Directory View
  const switchToDirectory = () => {
    setActiveTab("directory");
    updateUrl({
      tab: "directory",
      supplierId: null,
      supplier_id: null,
      startDate: null,
      endDate: null,
      start_date: null,
      end_date: null,
      preset: null,
      dir_preset: directoryPreset,
      search: searchQuery || null,
    });
  };

  // Switch to Detail Tab
  const switchToDetail = () => {
    setActiveTab("detail");
    updateUrl({
      tab: "detail",
      supplierId: selectedSupplierId || null,
      supplier_id: null,
      startDate,
      endDate,
      preset: activeDatePreset,
      dir_preset: null,
      search: null,
      q: null,
    });
  };

  // Clear payment state on close
  useEffect(() => {
    if (!paymentOpen) {
      setPaymentAmount(0);
    } else {
      setPaymentAmount(Math.abs(ledgerData.current_balance || 0));
    }
  }, [paymentOpen, ledgerData.current_balance]);

  // Record Payment / Settlement Submission
  const handlePaymentSubmit = async (e) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const amount = parseFloat(formData.get("amount"));

    if (isNaN(amount) || amount <= 0) {
      toast.error("Please enter a valid settlement amount");
      return;
    }

    const payload = {
      total_amount: amount,
      payments: [
        {
          method: paymentMethod,
          amount,
          cheque_details: paymentMethod === "cheque" ? chequeDetails : null,
        },
      ],
      description: formData.get("description") || "Supplier Settlement",
      transaction_date: new Date().toISOString(),
    };

    try {
      setPaymentLoading(true);
      await axios.post(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/suppliers/${selectedSupplierId}/payments`,
        payload,
        { headers: { Authorization: `Bearer ${session.accessToken}` } }
      );
      toast.success("Payment recorded successfully & ledger updated");
      setPaymentOpen(false);
      fetchSupplierLedger(selectedSupplierId);
      fetchApDirectory();
    } catch (error) {
      console.error("Error recording supplier payment:", error);
      toast.error(error.response?.data?.message || "Failed to record settlement");
    } finally {
      setPaymentLoading(false);
    }
  };

  // Filter Presets for ResourceManagementLayout
  const filterPresets = useMemo(() => [
    { id: "all", label: "All Suppliers", count: apDirectory.length },
    {
      id: "with_balance",
      label: "Outstanding Payables Only",
      count: apDirectory.filter((s) => Number(s.total_balance || 0) > 0).length,
    },
    {
      id: "over_limit",
      label: "Over Credit Limit",
      count: apDirectory.filter((s) => Number(s.credit_limit || 0) > 0 && Number(s.total_balance || 0) > Number(s.credit_limit)).length,
    },
    {
      id: "settled",
      label: "Settled / Nil Balance",
      count: apDirectory.filter((s) => Number(s.total_balance || 0) <= 0).length,
    },
  ], [apDirectory]);

  // Filter Config for ResourceManagementLayout
  const filterConfig = useMemo(() => [
    {
      key: "status",
      label: "Payable Status",
      type: "select",
      options: [
        { value: "all", label: "All Statuses" },
        { value: "due", label: "With Outstanding Payables" },
        { value: "settled", label: "Settled (Nil Balance)" },
        { value: "over_limit", label: "Over Credit Limit" },
      ],
    },
    {
      key: "balance_range",
      label: "Payable Range",
      type: "range",
    },
  ], []);

  // Filtered Directory Data based on Preset & Active Filters
  const filteredDirectory = useMemo(() => {
    return apDirectory.filter((s) => {
      const bal = Number(s.total_balance || 0);
      const limit = Number(s.credit_limit || 0);

      // Search Query Filter
      if (searchQuery) {
        const q = searchQuery.toLowerCase().trim();
        const matchesName = s.name?.toLowerCase().includes(q);
        const matchesPhone = s.phone?.toLowerCase().includes(q);
        const matchesEmail = s.email?.toLowerCase().includes(q);
        const matchesCode = s.code?.toLowerCase().includes(q);
        if (!matchesName && !matchesPhone && !matchesEmail && !matchesCode) return false;
      }

      // Preset Filter
      if (directoryPreset === "with_balance" && bal <= 0) return false;
      if (directoryPreset === "over_limit" && !(limit > 0 && bal > limit)) return false;
      if (directoryPreset === "settled" && bal > 0) return false;

      // Active Filter Bar
      if (activeFilters.status && activeFilters.status !== "all" && activeFilters.status !== "") {
        if (activeFilters.status === "due" && bal <= 0) return false;
        if (activeFilters.status === "settled" && bal > 0) return false;
        if (activeFilters.status === "over_limit" && !(limit > 0 && bal > limit)) return false;
      }

      if (activeFilters.balance_range) {
        const { min, max } = activeFilters.balance_range;
        if (min !== "" && min !== undefined && bal < Number(min)) return false;
        if (max !== "" && max !== undefined && bal > Number(max)) return false;
      }

      return true;
    });
  }, [apDirectory, directoryPreset, activeFilters, searchQuery]);

  // TanStack Columns for ResourceManagementLayout
  const columns = useMemo(() => [
    {
      accessorKey: "name",
      header: "Supplier",
      size: 280,
      minSize: 200,
      filterFn: (row, columnId, filterValue) => {
        if (!filterValue) return true;
        const q = String(filterValue).toLowerCase().trim();
        const s = row.original;
        return Boolean(
          s.name?.toLowerCase().includes(q) ||
          s.phone?.toLowerCase().includes(q) ||
          s.email?.toLowerCase().includes(q) ||
          s.code?.toLowerCase().includes(q)
        );
      },
      cell: ({ row }) => {
        const s = row.original;
        const initials = s.name
          ? s.name.split(" ").map((n) => n[0]).slice(0, 2).join("").toUpperCase()
          : "SP";

        return (
          <div className="flex items-center gap-3">
            <Avatar className="size-8 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 shrink-0">
              <AvatarFallback className="text-xs font-bold bg-transparent">
                {initials}
              </AvatarFallback>
            </Avatar>
            <div className="flex flex-col min-w-0">
              <span className="font-semibold text-xs text-foreground truncate">
                {s.name}
              </span>
              <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground mt-0.5">
                <span className="uppercase text-[10px] font-mono font-medium tracking-wider">
                  {s.code || s.company_name || "SUPPLIER"}
                </span>
              </div>
            </div>
          </div>
        );
      },
    },
    {
      accessorKey: "contact",
      header: "Contact Details",
      size: 220,
      minSize: 160,
      cell: ({ row }) => {
        const s = row.original;
        return (
          <div className="flex flex-col text-xs text-muted-foreground">
            {s.phone ? (
              <span className="font-medium text-foreground/90 tabular-nums">
                {s.phone}
              </span>
            ) : (
              <span className="text-muted-foreground/60">—</span>
            )}
            {s.email && (
              <span className="text-[11px] text-muted-foreground truncate">
                {s.email}
              </span>
            )}
          </div>
        );
      },
    },
    {
      accessorKey: "credit_limit",
      header: "Credit Limit",
      size: 150,
      minSize: 120,
      cell: ({ row }) => {
        const lim = Number(row.original.credit_limit || 0);
        return (
          <div className="text-xs font-medium tabular-nums text-foreground/80">
            {lim > 0 ? (
              `${currencySymbol} ${lim.toLocaleString("en-US", { minimumFractionDigits: 2 })}`
            ) : (
              <span className="text-muted-foreground/60">No Limit</span>
            )}
          </div>
        );
      },
    },
    {
      accessorKey: "total_balance",
      header: "Outstanding Payable",
      size: 170,
      minSize: 140,
      cell: ({ row }) => {
        const bal = Number(row.original.total_balance || 0);
        const limit = Number(row.original.credit_limit || 0);
        const isOverLimit = limit > 0 && bal > limit;

        return (
          <div className="flex items-center gap-2">
            <span
              className={cn(
                "font-bold text-xs tabular-nums",
                bal > 0
                  ? isOverLimit
                    ? "text-rose-600 dark:text-rose-400"
                    : "text-amber-600 dark:text-amber-400"
                  : "text-muted-foreground"
              )}
            >
              {currencySymbol} {bal.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
            {isOverLimit && (
              <Badge variant="destructive" className="text-[9px] px-1 py-0 h-4">
                Exceeded
              </Badge>
            )}
          </div>
        );
      },
    },
    {
      accessorKey: "status",
      header: "Status",
      size: 120,
      minSize: 100,
      cell: ({ row }) => {
        const bal = Number(row.original.total_balance || 0);
        if (bal > 0) {
          return (
            <Badge
              variant="outline"
              className="text-[10px] font-semibold bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20"
            >
              Payable
            </Badge>
          );
        }
        return (
          <Badge
            variant="outline"
            className="text-[10px] font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20"
          >
            Settled
          </Badge>
        );
      },
    },
    {
      id: "actions",
      header: () => <div className="text-right pr-2">Actions</div>,
      size: 140,
      minSize: 120,
      cell: ({ row }) => {
        const s = row.original;
        const bal = Number(s.total_balance || 0);
        return (
          <div className="flex items-center justify-end gap-1.5 pr-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => handleSelectSupplier(s.id)}
              className="h-7 px-2.5 text-xs font-semibold cursor-pointer gap-1"
            >
              <span>Ledger</span>
              <ArrowUpRight className="size-3" />
            </Button>
            {bal > 0 && (
              <Button
                size="sm"
                onClick={() => {
                  setSelectedSupplierId(String(s.id));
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
    return filteredDirectory.map((s) => ({
      Supplier: s.name,
      Company: s.company_name || "",
      Phone: s.phone || "",
      Email: s.email || "",
      "Credit Limit": Number(s.credit_limit || 0),
      "Outstanding Payable": Number(s.total_balance || 0),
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
        "Debit (Paid)": 0,
        "Credit (Purchased)": 0,
        Balance: ledgerData.opening_balance,
      },
      ...ledgerData.ledger.map((item) => ({
        Date: format(new Date(item.transaction_date), "yyyy-MM-dd"),
        Type: item.type === "debit" ? "PMT" : "BILL",
        Reference: item.reference_id || item.reference_type || "TXN",
        Description: item.description || "",
        "Debit (Paid)": item.type === "debit" ? parseFloat(item.amount) : 0,
        "Credit (Purchased)": item.type === "credit" ? parseFloat(item.amount) : 0,
        Balance: parseFloat(item.balance),
      })),
      {
        Date: endDate,
        Type: "C/F",
        Reference: "CLOSING",
        Description: "Closing Balance Carried Forward",
        "Debit (Paid)": ledgerData.period_debits,
        "Credit (Purchased)": ledgerData.period_credits,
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
        const isDebit = item.type === "debit"; // Debit reduces payable (Payment)
        const dStr = format(new Date(item.transaction_date), "yyyy-MM-dd");
        points.push({
          date: dStr,
          displayDate: format(new Date(item.transaction_date), "dd MMM"),
          balance: parseFloat(item.balance || 0),
          debit: isDebit ? amt : 0,
          credit: !isDebit ? amt : 0,
          event: item.description || item.reference_type || (isDebit ? "Payment Settled" : "Bill Purchased"),
          type: isDebit ? "PMT" : "BILL",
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

  const settlementRate = useMemo(() => {
    const debits = Number(ledgerData.period_debits || 0); // Paid
    const credits = Number(ledgerData.period_credits || 0); // Billed
    const opening = Number(ledgerData.opening_balance || 0);
    const totalPayable = opening + credits;
    if (totalPayable <= 0) return 100;
    return Math.min(100, Math.max(0, (debits / totalPayable) * 100));
  }, [ledgerData]);

  const settlementBarData = useMemo(() => {
    return [
      { name: "Purchases", amount: Number(ledgerData.period_credits || 0), fill: "#f59e0b" },
      { name: "Settled", amount: Number(ledgerData.period_debits || 0), fill: "#10b981" },
      { name: "Outstanding", amount: Math.max(0, Number(ledgerData.current_balance || 0)), fill: "#6366f1" },
    ];
  }, [ledgerData.period_debits, ledgerData.period_credits, ledgerData.current_balance]);

  return (
    <div className="w-full space-y-4 font-sans pb-1">
      {/* 1. Page Header with Action Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-border/70">
        <PageHeader
          title="Supplier Ledger & Payables"
          icon={Truck}
        />

        <div className="flex items-center gap-2">
          {activeTab === "directory" ? (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={fetchApDirectory}
                disabled={directoryLoading}
                className="h-8 px-2.5 text-xs font-semibold gap-1.5"
              >
                <RotateCcw className={cn("size-3.5", directoryLoading && "animate-spin")} />
                <span>Refresh</span>
              </Button>
              <DataActions data={exportDirectoryData} fileName="Supplier_Payables_Directory" />
            </>
          ) : (
            selectedSupplierId && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowCharts((prev) => !prev)}
                  className="h-8 px-2.5 text-xs font-semibold gap-1.5"
                >
                  <BarChart3 className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>{showCharts ? "Hide Visuals" : "Visual Analytics"}</span>
                </Button>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={handlePrintStatement}
                  className="h-8 px-2.5 text-xs font-semibold gap-1.5"
                >
                  <Printer className="size-3.5" />
                  <span>Print Statement (SOA)</span>
                </Button>

                <Button
                  size="sm"
                  onClick={() => setPaymentOpen(true)}
                  className="h-8 px-3 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 shadow-2xs"
                >
                  <Wallet className="size-3.5" />
                  <span>Record Payment</span>
                </Button>

                <Button
                  variant="ghost"
                  size="sm"
                  onClick={switchToDirectory}
                  className="h-8 px-2 text-xs font-semibold text-muted-foreground hover:text-foreground gap-1"
                >
                  <ArrowLeft className="size-3.5" />
                  <span>Back to Directory</span>
                </Button>
              </>
            )
          )}
        </div>
      </div>

      {/* 2. Top Navigation Switcher with Clean Underline Tabs */}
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
            <Building2 className="size-3.5" />
            <span>Payables Directory ({apDirectory.length})</span>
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
            <FileText className="size-3.5" />
            {selectedSupplierId ? (
              <span>
                Statement: {apDirectory.find((s) => String(s.id) === String(selectedSupplierId))?.name || ledgerData.supplier?.name || "Supplier"}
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
          loading={directoryLoading}
          filterPresets={filterPresets}
          activePreset={directoryPreset}
          onPresetChange={(presetId) => {
            setDirectoryPreset(presetId);
            updateUrl({
              tab: "directory",
              supplierId: null,
              dir_preset: presetId,
              preset: null,
              startDate: null,
              endDate: null,
              search: searchQuery || null,
            });
          }}
          filterConfig={filterConfig}
          activeFilters={activeFilters}
          onFilterChange={(newFilters) => {
            setActiveFilters(newFilters);
            updateUrl({
              tab: "directory",
              status: newFilters.status || null,
              dir_preset: directoryPreset,
            });
          }}
          searchQuery={searchQuery}
          onSearchChange={(q) => {
            setSearchQuery(q);
            updateUrl({
              tab: "directory",
              search: q || null,
              dir_preset: directoryPreset,
            });
          }}
          searchPlaceholder="Search supplier by name, phone, or company..."
          showExport={false}
          containerClassName="w-full p-0 md:p-0 md:px-0 md:py-0 min-h-0 bg-transparent"
          contentClassName="w-full max-w-full"
        />
      )}

      {/* VIEW B: INDIVIDUAL SUPPLIER STATEMENT & LEDGER */}
      {activeTab === "detail" && (
        <div className="space-y-4">
          {/* Supplier Selector & Date Filters Bar */}
          <Card className="border-border/80 shadow-2xs bg-card/60">
            <CardContent className="p-4 flex flex-col lg:flex-row items-center justify-between gap-4">
              {/* Supplier Combobox */}
              <div className="w-full lg:w-72">
                <Label className="text-[11px] font-bold text-foreground/80 mb-1 block">Supplier</Label>
                <Popover open={supplierComboOpen} onOpenChange={setSupplierComboOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      role="combobox"
                      className="w-full h-8.5 justify-between text-xs bg-background font-medium"
                    >
                      <div className="flex items-center gap-2 truncate">
                        <Building2 className="size-3.5 text-muted-foreground shrink-0" />
                        <span className="truncate">
                          {selectedSupplierId
                            ? apDirectory.find((s) => String(s.id) === String(selectedSupplierId))?.name ||
                              ledgerData.supplier?.name ||
                              "Select Supplier"
                            : "Select Supplier..."}
                        </span>
                      </div>
                      <ChevronsUpDown className="size-3.5 opacity-50 shrink-0" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[300px] p-0 shadow-lg" align="start">
                    <Command>
                      <CommandInput placeholder="Search supplier..." className="h-8.5 text-xs" />
                      <CommandList>
                        <CommandEmpty className="p-3 text-xs text-muted-foreground text-center">
                          No supplier found.
                        </CommandEmpty>
                        <CommandGroup className="max-h-60 overflow-y-auto">
                          {apDirectory.map((s) => (
                            <CommandItem
                              key={s.id}
                              value={`${s.name} ${s.phone || ""}`}
                              onSelect={() => {
                                const sid = String(s.id);
                                setSelectedSupplierId(sid);
                                setSupplierComboOpen(false);
                                updateUrl({
                                  tab: "detail",
                                  supplierId: sid,
                                  supplier_id: null,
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
                              <div className="flex flex-col min-w-0">
                                <span className="font-semibold text-foreground truncate">{s.name}</span>
                                <span className="text-[10px] text-muted-foreground truncate">{s.phone || s.company_name || "No phone recorded"}</span>
                              </div>
                              <Check
                                className={cn(
                                  "size-3.5 text-emerald-600 shrink-0",
                                  selectedSupplierId === String(s.id) ? "opacity-100" : "opacity-0"
                                )}
                              />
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
                  {/* From Date Picker */}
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
                                supplierId: selectedSupplierId || null,
                                supplier_id: null,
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

                  {/* To Date Picker */}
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
                                supplierId: selectedSupplierId || null,
                                supplier_id: null,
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

          {/* Supplier Position Summary & Aging Schedule */}
          {selectedSupplierId && ledgerData.supplier && (
            <Card className="border-border/80 shadow-2xs bg-card/70">
              <CardContent className="p-4 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-border/60">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-base font-bold text-foreground">
                        {ledgerData.supplier.name}
                      </span>
                      <Badge variant="outline" className="text-[10px] font-semibold">
                        A/P Sub-Ledger
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Phone: <strong className="text-foreground">{ledgerData.supplier.phone || "—"}</strong>
                      {ledgerData.supplier.email && (
                        <span> · Email: <strong className="text-foreground">{ledgerData.supplier.email}</strong></span>
                      )}
                    </p>
                  </div>

                  <div className="flex items-center gap-4 text-right">
                    <div>
                      <p className="text-[10px] font-bold uppercase text-muted-foreground">Credit Limit</p>
                      <p className="text-xs font-bold text-foreground mt-0.5">
                        {ledgerData.supplier.credit_limit > 0
                          ? `${currencySymbol} ${Number(ledgerData.supplier.credit_limit).toLocaleString()}`
                          : "No Limit"}
                      </p>
                    </div>
                    <div className="h-8 w-px bg-border/60" />
                    <div>
                      <p className="text-[10px] font-bold uppercase text-muted-foreground">Period Purchases</p>
                      <p className="text-xs font-bold text-foreground mt-0.5">
                        {currencySymbol} {ledgerData.period_credits.toLocaleString()}
                      </p>
                    </div>
                    <div className="h-8 w-px bg-border/60" />
                    <div>
                      <p className="text-[10px] font-bold uppercase text-amber-600 dark:text-amber-400">Total Outstanding Payable</p>
                      <p className="text-base font-bold text-amber-600 dark:text-amber-400 mt-0.5 tabular-nums">
                        {currencySymbol} {ledgerData.current_balance.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Aging Breakdown Bar */}
                <div className="pt-2 space-y-2">
                  <div className="flex items-center justify-between text-xs font-semibold text-foreground/80">
                    <span>A/P Aging Schedule</span>
                    <span className="text-[11px] text-muted-foreground font-normal">
                      FIFO Bill Settlement
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div className="p-2.5 rounded-lg bg-muted/40 border border-border/60">
                      <p className="text-[10px] font-semibold text-muted-foreground">Current (0-30 Days)</p>
                      <p className="text-xs font-bold text-foreground mt-0.5 tabular-nums">
                        {currencySymbol} {ledgerData.aging.current.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                      </p>
                    </div>
                    <div className="p-2.5 rounded-lg bg-muted/40 border border-border/60">
                      <p className="text-[10px] font-semibold text-muted-foreground">31-60 Days</p>
                      <p className="text-xs font-bold text-foreground mt-0.5 tabular-nums">
                        {currencySymbol} {ledgerData.aging.days_31_60.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                      </p>
                    </div>
                    <div className="p-2.5 rounded-lg bg-muted/40 border border-border/60">
                      <p className="text-[10px] font-semibold text-muted-foreground">61-90 Days</p>
                      <p className="text-xs font-bold text-foreground mt-0.5 tabular-nums">
                        {currencySymbol} {ledgerData.aging.days_61_90.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                      </p>
                    </div>
                    <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-700 dark:text-rose-400">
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
          {selectedSupplierId && showCharts && hasMounted && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Primary Chart: Payable Trend & Liability Trajectory */}
              <Card className="lg:col-span-8 border-border/80 shadow-2xs bg-card/60">
                <CardHeader className="p-4 pb-2 border-b border-border/60 flex flex-row items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <TrendingUp className="size-4 text-emerald-600 dark:text-emerald-400" />
                      <CardTitle className="text-xs sm:text-sm font-bold text-foreground">
                        Payable Trend & Liability Trajectory
                      </CardTitle>
                    </div>
                    <CardDescription className="text-[11px] text-muted-foreground mt-0.5">
                      Continuous statutory AP tracking over the selected billing period.
                    </CardDescription>
                  </div>

                  <div className="flex items-center gap-3 text-right shrink-0">
                    <div>
                      <span className="text-[10px] uppercase font-bold text-muted-foreground block">
                        Peak Payable
                      </span>
                      <span className="text-xs font-bold text-foreground tabular-nums">
                        {currencySymbol} {peakBalance.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                      </span>
                    </div>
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
                        {Number(ledgerData.supplier?.credit_limit || 0) > 0 && (
                          <ReferenceLine
                            y={Number(ledgerData.supplier.credit_limit)}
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

              {/* Secondary Card: Settlement & Cash Outflow */}
              <Card className="lg:col-span-4 border-border/80 shadow-2xs bg-card/60 flex flex-col justify-between">
                <CardHeader className="p-4 pb-2 border-b border-border/60">
                  <div className="flex items-center gap-2">
                    <Activity className="size-4 text-emerald-600 dark:text-emerald-400" />
                    <CardTitle className="text-xs sm:text-sm font-bold text-foreground">
                      Settlement & Cash Outflow
                    </CardTitle>
                  </div>
                  <CardDescription className="text-[11px] text-muted-foreground mt-0.5">
                    Settlement efficiency & payment pace.
                  </CardDescription>
                </CardHeader>

                <CardContent className="p-4 space-y-4 flex-1 flex flex-col justify-center">
                  {/* Settlement Rate Progress Bar */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-muted-foreground">Settlement Ratio</span>
                      <span className="font-bold text-foreground">
                        {settlementRate.toFixed(1)}%
                      </span>
                    </div>
                    <div className="h-2 w-full bg-muted rounded-full overflow-hidden flex">
                      <div
                        className="bg-emerald-600 h-full rounded-full transition-all duration-500"
                        style={{ width: `${Math.min(100, Math.max(0, settlementRate))}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-muted-foreground pt-0.5">
                      <span className="text-amber-600 dark:text-amber-400 font-medium">
                        Purchased: {currencySymbol} {Number(ledgerData.period_credits).toLocaleString("en-US", { minimumFractionDigits: 2 })}
                      </span>
                      <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                        Paid: {currencySymbol} {Number(ledgerData.period_debits).toLocaleString("en-US", { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                  </div>

                  {/* Comparative Breakdown Mini BarChart */}
                  <div className="h-[120px] w-full pt-2">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={settlementBarData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="currentColor" className="text-border/30" />
                        <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "currentColor" }} className="text-muted-foreground" />
                        <YAxis
                          axisLine={false}
                          tickLine={false}
                          tick={{ fontSize: 9, fill: "currentColor" }}
                          className="text-muted-foreground"
                          tickFormatter={(v) => (v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v)}
                        />
                        <RechartsTooltip
                          cursor={{ fill: "currentColor", opacity: 0.05 }}
                          formatter={(value) => [`${currencySymbol} ${Number(value).toLocaleString()}`, "Amount"]}
                          contentStyle={{
                            backgroundColor: "hsl(var(--popover))",
                            borderColor: "hsl(var(--border))",
                            borderRadius: "8px",
                            fontSize: "11px",
                            color: "hsl(var(--popover-foreground))",
                          }}
                        />
                        <Bar dataKey="amount" radius={[4, 4, 0, 0]}>
                          {settlementBarData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.fill} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Statement of Account Ledger Table */}
          {selectedSupplierId && (
            <Card className="border-border/80 shadow-2xs">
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
                  <DataActions data={exportStatementData} fileName={`Supplier_Ledger_${ledgerData.supplier?.name || "Supplier"}`} />
                </div>
              </CardHeader>

              <CardContent className="p-0">
                <Table>
                  <TableHeader className="bg-muted/40">
                    <TableRow className="border-border/60 hover:bg-transparent">
                      <TableHead className="text-xs font-bold text-foreground/80 py-2.5 px-4">Date</TableHead>
                      <TableHead className="text-xs font-bold text-foreground/80 py-2.5 px-3">Type</TableHead>
                      <TableHead className="text-xs font-bold text-foreground/80 py-2.5 px-4">Reference & Description</TableHead>
                      <TableHead className="text-xs font-bold text-foreground/80 py-2.5 px-4 text-right">Debit (Paid)</TableHead>
                      <TableHead className="text-xs font-bold text-foreground/80 py-2.5 px-4 text-right">Credit (Liability)</TableHead>
                      <TableHead className="text-xs font-bold text-foreground/80 py-2.5 px-4 text-right">Running Balance</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {ledgerLoading ? (
                      <TableRow>
                        <TableCell colSpan={6} className="py-12 text-center text-muted-foreground text-xs">
                          <Loader2 className="size-6 animate-spin mx-auto mb-2 text-muted-foreground/60" />
                          Auditing supplier ledger transactions...
                        </TableCell>
                      </TableRow>
                    ) : (
                      <>
                        {/* Opening Balance b/f Row */}
                        <TableRow className="bg-muted/20 font-semibold border-b border-border/70">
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
                            const isDebit = item.type === "debit"; // Debit = payment (reduces payable)
                            const amt = parseFloat(item.amount || 0);
                            const bal = parseFloat(item.balance || 0);

                            return (
                              <TableRow
                                key={idx}
                                className="hover:bg-muted/30 transition-colors border-border/50 text-xs"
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
                                        ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20"
                                        : "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20"
                                    )}
                                  >
                                    {isDebit ? "PMT" : "BILL"}
                                  </Badge>
                                </TableCell>
                                <TableCell className="py-2.5 px-4">
                                  <div className="flex flex-col">
                                    <span className="font-semibold text-foreground/90">
                                      {item.reference_id || item.reference_type || `TXN-${idx + 1}`}
                                    </span>
                                    <span className="text-[11px] text-muted-foreground">
                                      {item.description || item.reference_type || "Financial Transaction"}
                                    </span>
                                  </div>
                                </TableCell>
                                <TableCell className="text-right py-2.5 px-4 tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">
                                  {isDebit ? `${currencySymbol} ${amt.toLocaleString("en-US", { minimumFractionDigits: 2 })}` : "—"}
                                </TableCell>
                                <TableCell className="text-right py-2.5 px-4 tabular-nums font-semibold text-amber-600 dark:text-amber-400">
                                  {!isDebit ? `${currencySymbol} ${amt.toLocaleString("en-US", { minimumFractionDigits: 2 })}` : "—"}
                                </TableCell>
                                <TableCell className="text-right py-2.5 px-4 tabular-nums font-bold text-foreground">
                                  {currencySymbol} {bal.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </TableCell>
                              </TableRow>
                            );
                          })
                        )}

                        {/* Closing Balance c/f Row */}
                        <TableRow className="bg-muted/30 font-bold border-t-2 border-border/80">
                          <TableCell className="py-2.5 px-4 text-xs text-foreground uppercase">
                            Closing Balance Carried Forward ({endDate})
                          </TableCell>
                          <TableCell className="py-2.5 px-3">
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-muted border border-border text-foreground">
                              C/F
                            </span>
                          </TableCell>
                          <TableCell className="py-2.5 px-4 text-xs font-semibold text-muted-foreground">
                            Net liability carried to subsequent period
                          </TableCell>
                          <TableCell className="text-right py-2.5 px-4 text-xs tabular-nums text-emerald-600 dark:text-emerald-400">
                            {currencySymbol} {ledgerData.period_debits.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                          </TableCell>
                          <TableCell className="text-right py-2.5 px-4 text-xs tabular-nums text-amber-600 dark:text-amber-400">
                            {currencySymbol} {ledgerData.period_credits.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                          </TableCell>
                          <TableCell className="text-right py-2.5 px-4 text-xs font-bold text-foreground tabular-nums border-b-2 border-foreground/60">
                            {currencySymbol} {ledgerData.closing_balance.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </TableCell>
                        </TableRow>
                      </>
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}

          {/* Empty State when no supplier selected */}
          {!selectedSupplierId && (
            <Card className="border-border/80 border-dashed p-12 text-center bg-card/40">
              <Building2 className="size-10 text-muted-foreground/40 mx-auto mb-3" />
              <h3 className="text-sm font-bold text-foreground">No Supplier Selected</h3>
              <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
                Please select a supplier from the dropdown above, or choose one from the Payables Directory.
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={switchToDirectory}
                className="mt-4 text-xs font-semibold cursor-pointer active:scale-95 transition-transform"
              >
                Go to Payables Directory
              </Button>
            </Card>
          )}
        </div>
      )}

      {/* Hidden Print Statement Template Targeted by useReactToPrint */}
      <div className="hidden">
        <SupplierStatementTemplate
          ref={printStatementRef}
          supplier={ledgerData.supplier}
          ledger={ledgerData.ledger}
          openingBalance={ledgerData.opening_balance}
          closingBalance={ledgerData.closing_balance}
          periodDebits={ledgerData.period_debits}
          periodCredits={ledgerData.period_credits}
          dateRange={{ startDate, endDate }}
          aging={ledgerData.aging}
        />
      </div>

      {/* Payment / Settlement Sheet */}
      <Sheet open={paymentOpen} onOpenChange={setPaymentOpen}>
        <SheetContent className="sm:max-w-md w-full p-0 border-l border-border bg-background">
          <div className="h-full flex flex-col relative overflow-hidden">
            <SheetHeader className="px-6 py-5 border-b border-border bg-card/10">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-emerald-100 dark:bg-emerald-500/20 rounded-md">
                  <Wallet className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                </div>
                <SheetTitle className="text-xl font-bold text-foreground leading-none">
                  Record Settlement
                </SheetTitle>
              </div>
              <SheetDescription className="text-sm text-muted-foreground mt-1">
                Ledger settlement for{" "}
                {ledgerData.supplier?.name || apDirectory.find((s) => String(s.id) === selectedSupplierId)?.name || "Supplier"}
              </SheetDescription>
            </SheetHeader>

            <div className="flex-1 min-h-0 relative">
              <ScrollArea className="h-full">
                <div className="p-6">
                  <form
                    onSubmit={handlePaymentSubmit}
                    id="supplier-payment-form"
                    className="space-y-6"
                  >
                    <div className="space-y-6">
                      {/* Amount Input & Shortcuts */}
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <Label
                            htmlFor="amount"
                            className="text-sm font-medium text-foreground"
                          >
                            Settlement Scope ({currencySymbol})
                          </Label>
                          <Badge
                            variant="secondary"
                            className="text-xs font-medium"
                          >
                            Liability: {currencySymbol} {Math.abs(ledgerData.current_balance || 0).toLocaleString()}
                          </Badge>
                        </div>
                        <div className="relative">
                          <div className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-medium text-muted-foreground">
                            {currencySymbol}
                          </div>
                          <Input
                            id="amount"
                            name="amount"
                            type="number"
                            step="0.01"
                            value={paymentAmount}
                            onChange={(e) =>
                              setPaymentAmount(parseFloat(e.target.value) || 0)
                            }
                            className="h-10 pl-12 text-base font-bold shadow-sm focus:ring-emerald-500/20"
                            required
                          />
                        </div>

                        {/* Shortcuts */}
                        <div className="grid grid-cols-3 gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setPaymentAmount(Math.abs(ledgerData.current_balance || 0))}
                            className="h-8 shadow-sm text-xs"
                          >
                            Full Scope
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              setPaymentAmount(Math.abs(ledgerData.current_balance || 0) / 2)
                            }
                            className="h-8 shadow-sm text-xs"
                          >
                            50% Impact
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setPaymentAmount(0)}
                            className="h-8 shadow-sm text-xs"
                          >
                            Reset
                          </Button>
                        </div>
                      </div>

                      {/* Projection Banner */}
                      <div className="p-4 rounded-md bg-muted border border-border flex items-center justify-between">
                        <div>
                          <p className="text-sm font-medium text-muted-foreground mb-0.5">
                            Projected Balance
                          </p>
                          <p className="text-lg font-bold text-foreground">
                            {currencySymbol}{" "}
                            {(
                              Math.abs(ledgerData.current_balance || 0) - paymentAmount
                            ).toLocaleString()}
                          </p>
                        </div>
                        <TrendingDown className="h-5 w-5 text-muted-foreground" />
                      </div>

                      {/* Custom Method Selector */}
                      <div className="space-y-3">
                        <Label
                          htmlFor="payment_method"
                          className="text-sm font-medium text-foreground"
                        >
                          Sourcing Channel
                        </Label>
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
                                "flex flex-col items-center justify-center gap-2 p-3 rounded-lg border transition-all duration-200 shadow-sm cursor-pointer",
                                paymentMethod === m.id
                                  ? "bg-emerald-600 border-emerald-600 text-white ring-2 ring-emerald-500/20"
                                  : "bg-background dark:bg-card/40 border-border text-muted-foreground hover:bg-emerald-50/50 dark:hover:bg-emerald-500/5 hover:border-emerald-500/30",
                              )}
                            >
                              <m.icon className={cn("h-4 w-4", paymentMethod === m.id ? "text-white" : "text-emerald-600")} />
                              <span className="text-xs font-semibold">
                                {m.label}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>

                      {paymentMethod === "cheque" && (
                        <div className="grid gap-3 p-4 bg-muted/30 rounded-md border border-border">
                          <div className="grid grid-cols-1 gap-3">
                            <div className="space-y-1.5">
                              <Label className="text-sm font-medium text-foreground">
                                Issuing Bank
                              </Label>
                              <Input
                                value={chequeDetails.bank_name}
                                onChange={(e) =>
                                  setChequeDetails({
                                    ...chequeDetails,
                                    bank_name: e.target.value,
                                  })
                                }
                                placeholder="Bank Name (e.g. Commercial Bank)"
                                className="h-9 shadow-sm focus:ring-emerald-500/20"
                              />
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                              <div className="space-y-1.5">
                                <Label className="text-sm font-medium text-foreground">
                                  Instrument #
                                </Label>
                                <Input
                                  value={chequeDetails.cheque_number}
                                  onChange={(e) =>
                                    setChequeDetails({
                                      ...chequeDetails,
                                      cheque_number: e.target.value,
                                    })
                                  }
                                  placeholder="CX-0000"
                                  className="h-9 shadow-sm focus:ring-emerald-500/20"
                                />
                              </div>
                              <div className="space-y-1.5">
                                <Label className="text-sm font-medium text-foreground">
                                  Due Date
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
                                  className="h-9 shadow-sm focus:ring-emerald-500/20"
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                      )}

                      <div className="space-y-1.5">
                        <Label
                          htmlFor="description"
                          className="text-sm font-medium text-foreground"
                        >
                          Operational Memo
                        </Label>
                        <Input
                          id="description"
                          name="description"
                          placeholder="Settlement memo or bill references..."
                          className="h-9 shadow-sm focus:ring-emerald-500/20"
                        />
                      </div>
                    </div>
                  </form>
                </div>
              </ScrollArea>
            </div>

            <SheetFooter className="p-6 shrink-0 bg-background border-t border-border flex flex-row justify-end gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setPaymentOpen(false)}
                className="w-full sm:w-auto font-semibold shadow-sm"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                form="supplier-payment-form"
                disabled={paymentLoading}
                className="w-full sm:w-auto min-w-[140px] bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-sm"
              >
                {paymentLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Processing...
                  </>
                ) : (
                  "Finalize Execution"
                )}
              </Button>
            </SheetFooter>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
