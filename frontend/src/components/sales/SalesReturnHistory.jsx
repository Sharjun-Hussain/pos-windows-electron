"use client";

import { useAppSettings } from "@/app/hooks/useAppSettings";
import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { useReactToPrint } from "react-to-print";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { subDays, startOfMonth, endOfMonth, startOfYear, endOfYear, startOfDay, endOfDay } from "date-fns";
import { format } from "@/lib/date-utils";
import {
  Printer,
  Calendar as CalendarIcon,
  RotateCcw,
  Eye,
  TrendingUp,
  Receipt,
  Users,
  Clock,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  MoreHorizontal,
  DollarSign,
  FileText,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AutoFitText } from "@/components/ui/auto-fit-text";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Calendar } from "@/components/ui/calendar";
import { PageHeader } from "@/components/general/page-header";
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import { StatusBadge } from "../ui/status-badge";
import { ResourceManagementLayout } from "@/components/general/resource-management-layout";
import SaleReturnDetailSheet from "@/components/pos/SaleReturnDetailSheet";
import { ExchangeSlipTemplate } from "@/components/pos/ExchangeSlipTemplate";
import { useHardware } from "@/components/pos/hooks/useHardware";
import { useSettingsStore } from "@/store/useSettingsStore";
import { safeMergeSettings } from "@/lib/settings-utils";

// --- MEMOIZED STATS COMPONENT ---
const StatsSection = React.memo(({ stats, isLoading }) => {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      {stats.map((card, idx) => (
        <div
          key={idx}
          className="bg-card rounded-xl p-4 sm:p-5 border border-border shadow-xs flex items-center gap-3.5 sm:gap-4 transition-all hover:shadow-md min-w-0"
        >
          <div
            className={`p-2.5 sm:p-3 rounded-xl bg-linear-to-br ${card.gradient} text-white shrink-0 flex items-center justify-center`}
          >
            <card.icon className="w-4 h-4 sm:w-5 sm:h-5 shadow-sm" />
          </div>
          <div className="flex flex-col min-w-0 flex-1 justify-center">
            <p className="text-[12px] font-medium text-muted-foreground uppercase tracking-wider truncate" title={card.label}>
              {card.label}
            </p>
            {isLoading ? (
              <Skeleton className="mt-1 h-6 sm:h-7 w-24" aria-label={`Loading ${card.label}`} />
            ) : (
              <div className="mt-1 w-full min-w-0">
                <AutoFitText maxFontSize={24} minFontSize={12}>
                  {card.value}
                </AutoFitText>
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
});

StatsSection.displayName = "StatsSection";

// --- COLUMN HEADER COMPONENT ---
const SalesColumnHeader = ({ column, title, align = 'left' }) => {
  const sorted = column.getIsSorted();
  return (
    <div className={`flex w-full items-center ${align === 'right' ? 'justify-end' : align === 'center' ? 'justify-center' : 'justify-start'}`}>
      <button
        type="button"
        onClick={() => column.toggleSorting(sorted === 'asc')}
        className={`group/hdr -mx-1 inline-flex cursor-pointer items-center gap-1 rounded-md px-1 py-0.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground transition-colors hover:text-foreground ${align === 'right' ? 'flex-row-reverse' : ''}`}
      >
        <span className="truncate">{title}</span>
        {sorted === 'asc' ? <ArrowUp className="h-3 w-3 shrink-0" /> :
         sorted === 'desc' ? <ArrowDown className="h-3 w-3 shrink-0" /> :
         <ArrowUpDown className="h-3 w-3 shrink-0 opacity-0 transition-opacity group-hover/hdr:opacity-60" />}
      </button>
    </div>
  );
};

export default function SalesReturnHistoryPage() {
  const { data: session } = useSession();
  const { formatCurrency, formatDate, business, pos } = useAppSettings();
  const { business: storeBusiness, receipt: storeReceipt, general } = useSettingsStore();
  const { isReady: isHardwareReady, printReceipt, printRawReceipt } = useHardware();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const slipPrintRef = useRef(null);
  const [printableSlipReturn, setPrintableSlipReturn] = useState(null);

  const receiptSettings = useMemo(
    () => safeMergeSettings(storeReceipt || {}, pos || {}),
    [storeReceipt, pos]
  );
  const businessInfo = Object.keys(business || {}).length > 0 ? business : storeBusiness;
  const currency = general?.localization?.currency || "LKR";

  const handlePrintExchangeSlip = useReactToPrint({
    contentRef: slipPrintRef,
    documentTitle: `ExchangeSlip_${printableSlipReturn?.exchange_slip?.slip_number || "Receipt"}`,
    onAfterPrint: () => setPrintableSlipReturn(null),
  });
  const handlePrintSlipRef = useRef(handlePrintExchangeSlip);
  useEffect(() => {
    handlePrintSlipRef.current = handlePrintExchangeSlip;
  });

  useEffect(() => {
    if (!printableSlipReturn) return;
    if (isHardwareReady && receiptSettings?.invoiceTemplate !== "a4_professional") {
      const printSilently = async () => {
        const isRawEscPos =
          receiptSettings?.invoiceTemplate === "raw_escpos_80" ||
          receiptSettings?.invoiceTemplate === "raw_escpos_58";
        let success = false;
        try {
          if (isRawEscPos) {
            const { generateRawExchangeSlipBuffer } = await import("@/lib/raw-receipt-service");
            const buffer = await generateRawExchangeSlipBuffer(
              printableSlipReturn,
              receiptSettings,
              businessInfo,
              printableSlipReturn.branch || null
            );
            success = await printRawReceipt(buffer);
          } else if (slipPrintRef.current) {
            const html = slipPrintRef.current.innerHTML;
            success = await printReceipt(html);
          }
        } catch (err) {
          console.error("Exchange slip silent print failed:", err);
        }

        if (success) {
          toast.success("Exchange slip sent to printer");
          setPrintableSlipReturn(null);
        } else if (slipPrintRef.current) {
          handlePrintSlipRef.current();
        } else {
          setPrintableSlipReturn(null);
        }
      };
      printSilently();
      return;
    }

    const t = setTimeout(() => {
      if (slipPrintRef.current) handlePrintSlipRef.current();
    }, 150);
    return () => clearTimeout(t);
  }, [printableSlipReturn, isHardwareReady, receiptSettings, businessInfo, printReceipt, printRawReceipt]);

  const handleReprintReturn = useCallback((saleReturn) => {
    if (saleReturn?.type !== "exchange") return;
    setPrintableSlipReturn(saleReturn);
  }, []);

  // --- STATE ---
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [serverStats, setServerStats] = useState({
    totalReturns: 0,
    totalReturnAmount: 0,
    totalRefundAmount: 0,
    uniqueCustomers: 0,
  });

  const [pagination, setPagination] = useState({
    page: 1,
    limit: 15,
    total: 0,
    pages: 1,
  });

  // Date state for API fetch
  const [date, setDate] = useState({
    from: searchParams.get('from') ? new Date(searchParams.get('from')) : startOfMonth(new Date()),
    to: searchParams.get('to') ? new Date(searchParams.get('to')) : new Date(),
  });

  // Internal date for smooth picker UX
  const [internalDate, setInternalDate] = useState({
    from: searchParams.get('from') ? new Date(searchParams.get('from')) : startOfMonth(new Date()),
    to: searchParams.get('to') ? new Date(searchParams.get('to')) : new Date(),
  });

  const [searchQuery, setSearchQuery] = useState(searchParams.get('search') || "");
  const [activeReturnView, setActiveReturnView] = useState("all");
  const [returnFilters, setReturnFilters] = useState({});
  const [addedReturnFilters, setAddedReturnFilters] = useState({});

  const [selectedReturn, setSelectedReturn] = useState(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  // Sync internal date when external date changes
  useEffect(() => {
    if (date) setInternalDate(date);
  }, [date]);

  // Request cancellation ref
  const requestRef = useRef(null);

  // --- FETCH DATA ---
  const fetchReturns = useCallback(async () => {
    if (!session?.accessToken) return;

    if (requestRef.current) {
      requestRef.current.abort();
    }
    const controller = new AbortController();
    requestRef.current = controller;

    setLoading(true);
    try {
      const queryParams = new URLSearchParams({
        page: pagination.page,
        size: pagination.limit,
        start_date: date?.from ? format(date.from, "yyyy-MM-dd") : "",
        end_date: date?.to ? format(date.to, "yyyy-MM-dd") : "",
      });

      if (searchQuery.trim()) {
        queryParams.set("search", searchQuery.trim());
      }

      if (activeReturnView !== "all") {
        queryParams.set("status", activeReturnView);
      } else if (returnFilters.status && returnFilters.status !== "all") {
        queryParams.set("status", returnFilters.status);
      }

      if (returnFilters.refund_method && returnFilters.refund_method !== "all") {
        queryParams.set("refund_method", returnFilters.refund_method);
      }

      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/reports/sales/returns?${queryParams.toString()}`,
        {
          headers: { Authorization: `Bearer ${session.accessToken}` },
          signal: controller.signal,
        }
      );

      const result = await res.json();
      if (controller.signal.aborted) return;

      if (result.status === "success") {
        const rawData = result.data.data || [];
        const flattenedData = rawData.map((item) => ({
          ...item,
          searchText: `${item.return_number} ${item.exchange_slip?.slip_number || ""} ${item.sale?.invoice_number || ""} ${item.customer?.name || ""} ${item.distributor?.name || ""} ${item.status || ""} ${item.refund_method || ""}`.toLowerCase(),
        }));

        setData(flattenedData);

        if (result.data.pagination) {
          const p = result.data.pagination;
          const limit = p.limit || pagination.limit;
          const total = p.total ?? 0;
          const pages = Math.ceil(total / limit) || 1;

          setPagination((prev) => ({
            ...prev,
            page: p.page || 1,
            limit,
            total,
            pages,
          }));

          const statsData = result.data.stats || p.stats;
          if (statsData) {
            setServerStats(statsData);
          }
        }
      } else {
        toast.error(result.message || "Failed to fetch return data");
      }
    } catch (error) {
      if (controller.signal.aborted) return;
      console.error("Error fetching return data:", error);
      toast.error("Failed to load sales return history");
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [
    session?.accessToken,
    date,
    searchQuery,
    activeReturnView,
    returnFilters.status,
    returnFilters.refund_method,
    pagination.page,
    pagination.limit,
  ]);

  useEffect(() => {
    fetchReturns();
    return () => requestRef.current?.abort();
  }, [fetchReturns]);

  // Deep Link Handling (?returnId=...)
  useEffect(() => {
    const returnId = searchParams.get("returnId");
    if (returnId) {
      const item = data.find((s) => String(s.id) === String(returnId));
      if (item) {
        setSelectedReturn(item);
        setIsDetailOpen(true);
      } else {
        const fetchSingle = async () => {
          try {
            const res = await fetch(
              `${process.env.NEXT_PUBLIC_API_BASE_URL}/sales/returns/${returnId}`,
              {
                headers: { Authorization: `Bearer ${session?.accessToken}` },
              }
            );
            const rs = await res.json();
            if (rs.status === "success") {
              setSelectedReturn(rs.data);
              setIsDetailOpen(true);
            }
          } catch (e) {
            console.error("Failed to fetch return details:", e);
          }
        };
        fetchSingle();
      }
    } else {
      setIsDetailOpen(false);
    }
  }, [searchParams, data, session]);

  // --- HANDLERS ---
  const handleViewDetails = (item) => {
    setSelectedReturn(item);
    setIsDetailOpen(true);
    const newUrl = `${pathname}?returnId=${item.id}`;
    window.history.replaceState({ path: newUrl }, '', `#${newUrl}`);
  };

  const handleCloseDetails = (open) => {
    setIsDetailOpen(open);
    if (!open) {
      window.history.replaceState({ path: pathname }, '', `#${pathname}`);
    }
  };

  const exportData = useMemo(() => {
    if (!data || data.length === 0) return [];
    return data.map((item) => ({
      "Return #": item.return_number,
      Date: item.return_date ? format(new Date(item.return_date), "yyyy-MM-dd HH:mm:ss") : "N/A",
      "Invoice #": item.sale?.invoice_number || "N/A",
      Customer: item.customer?.name || item.distributor?.name || "Walk-in Customer",
      "Return Amount": item.total_amount,
      "Refund Amount": item.refund_amount,
      "Refund Method": item.refund_method || "CASH",
      Status: item.status?.toUpperCase() || "COMPLETED",
    }));
  }, [data]);

  const handleClearFilters = () => {
    setSearchQuery("");
    const emptyRange = { from: undefined, to: undefined };
    setDate(emptyRange);
    setInternalDate(emptyRange);
    setActiveReturnView("all");
    setReturnFilters({});
    setAddedReturnFilters({});
    setPagination((prev) => ({ ...prev, page: 1 }));
  };

  const setDateShortcut = useCallback((preset) => {
    const today = new Date();
    let range = { from: today, to: today };
    switch (preset) {
      case 'today':
        range = { from: startOfDay(today), to: endOfDay(today) };
        break;
      case 'yesterday':
        const yesterday = subDays(today, 1);
        range = { from: startOfDay(yesterday), to: endOfDay(yesterday) };
        break;
      case 'last7':
        range = { from: startOfDay(subDays(today, 7)), to: endOfDay(today) };
        break;
      case 'last30':
        range = { from: startOfDay(subDays(today, 30)), to: endOfDay(today) };
        break;
      case 'thisMonth':
        range = { from: startOfMonth(today), to: endOfMonth(today) };
        break;
      case 'thisYear':
        range = { from: startOfYear(today), to: endOfYear(today) };
        break;
      case 'allTime':
        range = { from: undefined, to: undefined };
        break;
    }
    setInternalDate(range);
    setDate(range);
    setPagination((p) => ({ ...p, page: 1 }));
  }, []);

  const handleSearchChange = useCallback((v) => {
    setSearchQuery(v);
    setPagination((p) => ({ ...p, page: 1 }));
  }, []);

  // Filter Presets (tabs)
  const returnViews = [
    { id: "all", label: "All Returns" },
    { id: "completed", label: "Completed" },
    { id: "pending", label: "Pending" },
    { id: "approved", label: "Approved" },
  ];

  // Filter Definitions
  const returnFilterDefinitions = useMemo(() => [
    {
      key: 'date_range',
      label: 'Time Period',
      type: 'custom',
      contentClassName: 'w-auto max-w-[calc(100vw-2rem)]',
      getSummary: (range) => range?.from && range?.to
        ? `${format(range.from, 'MMM dd, yyyy')} – ${format(range.to, 'MMM dd, yyyy')}`
        : 'All Time',
      renderContent: ({ onChange }) => (
        <div className="flex flex-col sm:flex-row">
          <div className="flex flex-row sm:flex-col gap-1 border-b sm:border-b-0 sm:border-r border-border p-2 overflow-x-auto">
            {[
              ['today', 'Today'],
              ['yesterday', 'Yesterday'],
              ['last7', 'Last 7 Days'],
              ['last30', 'Last 30 Days'],
              ['thisMonth', 'This Month'],
              ['thisYear', 'This Year'],
              ['allTime', 'All Time'],
            ].map(([preset, label]) => (
              <Button
                key={preset}
                variant="ghost"
                size="sm"
                className="justify-start text-xs h-8 shrink-0"
                onClick={() => {
                  setDateShortcut(preset);
                  setAddedReturnFilters((prev) => ({ ...prev, date_range: '' }));
                }}
              >
                {label}
              </Button>
            ))}
          </div>
          <Calendar
            mode="range"
            captionLayout="dropdown-buttons"
            fromYear={2015}
            toYear={new Date().getFullYear() + 10}
            selected={internalDate}
            onSelect={(range) => {
              setInternalDate(range);
              if (range?.from && range?.to) onChange(range);
              else if (!range) onChange({ from: undefined, to: undefined });
            }}
            numberOfMonths={2}
            className="p-3"
          />
        </div>
      ),
    },
    {
      key: 'refund_method',
      label: 'Refund Method',
      type: 'select',
      options: [
        { value: 'all', label: 'All Methods' },
        { value: 'CASH', label: 'Cash' },
        { value: 'CARD', label: 'Card' },
        { value: 'BANK', label: 'Bank Transfer' },
        { value: 'STORE_CREDIT', label: 'Store Credit' },
      ],
    },
    {
      key: 'status',
      label: 'Return Status',
      type: 'select',
      options: [
        { value: 'all', label: 'All Statuses' },
        { value: 'completed', label: 'Completed' },
        { value: 'pending', label: 'Pending' },
        { value: 'approved', label: 'Approved' },
        { value: 'cancelled', label: 'Cancelled' },
      ],
    },
  ], [internalDate, setDateShortcut]);

  const activeReturnFilters = useMemo(() => ({
    ...addedReturnFilters,
    ...(date?.from && date?.to ? { date_range: date } : {}),
    ...(returnFilters.status && returnFilters.status !== 'all' ? { status: returnFilters.status } : {}),
    ...(returnFilters.refund_method && returnFilters.refund_method !== 'all' ? { refund_method: returnFilters.refund_method } : {}),
  }), [addedReturnFilters, date, returnFilters]);

  const updateReturnFilter = useCallback((key, value) => {
    if (key === 'date_range') {
      setDate(value);
      setInternalDate(value);
    } else {
      setReturnFilters((prev) => ({ ...prev, [key]: value }));
      setAddedReturnFilters((prev) => ({ ...prev, [key]: value }));
    }
    setPagination((prev) => ({ ...prev, page: 1 }));
  }, []);

  const removeReturnFilter = useCallback((key) => {
    if (key === 'date_range') {
      const empty = { from: undefined, to: undefined };
      setDate(empty);
      setInternalDate(empty);
    } else {
      setReturnFilters((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
      setAddedReturnFilters((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
    setPagination((prev) => ({ ...prev, page: 1 }));
  }, []);

  // Calculate local fallbacks from loaded data if server stats not populated
  const calculatedReturnAmount = useMemo(() => {
    return data.reduce((sum, r) => sum + parseFloat(r.total_amount || 0), 0);
  }, [data]);

  const calculatedRefundAmount = useMemo(() => {
    return data.reduce((sum, r) => sum + parseFloat(r.refund_amount || 0), 0);
  }, [data]);

  // --- STATS CARDS ---
  const stats = useMemo(() => {
    return [
      {
        label: "Total Returns Processed",
        value: serverStats.totalReturns || pagination.total || data.length,
        icon: RotateCcw,
        gradient: "from-orange-500 to-amber-500",
      },
      {
        label: "Total Return Value",
        value: formatCurrency(serverStats.totalReturnAmount || calculatedReturnAmount || 0),
        icon: TrendingUp,
        gradient: "from-red-500 to-rose-600",
      },
      {
        label: "Total Refunded Amount",
        value: formatCurrency(serverStats.totalRefundAmount || calculatedRefundAmount || 0),
        icon: DollarSign,
        gradient: "from-emerald-500 to-teal-400",
      },
      {
        label: "Unique Return Customers",
        value: serverStats.uniqueCustomers || new Set(data.map((r) => r.customer_id).filter(Boolean)).size,
        icon: Users,
        gradient: "from-blue-500 to-indigo-400",
      },
    ];
  }, [serverStats, pagination.total, formatCurrency, data, calculatedReturnAmount, calculatedRefundAmount]);

  const statCards = useMemo(() => (
    <StatsSection stats={stats} isLoading={loading} />
  ), [stats, loading]);

  // --- COLUMNS ---
  const columns = useMemo(() => [
    {
      accessorKey: "return_number",
      header: ({ column }) => (
        <SalesColumnHeader column={column} title="Return #" />
      ),
      cell: ({ row }) => (
        <div className="flex flex-col items-start gap-1">
          <button
            type="button"
            onClick={() => handleViewDetails(row.original)}
            className="font-bold text-xs text-orange-600 hover:text-orange-700 hover:underline cursor-pointer tracking-tight"
          >
            {row.getValue("return_number")}
          </button>
          {/* Goods-in-against-slip rather than money-out. */}
          {row.original.type === "exchange" && (
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-violet-700 dark:text-violet-300 bg-violet-50 dark:bg-violet-950/50 border border-violet-200 dark:border-violet-900/60 px-1.5 py-0.5 rounded">
              Exchange{row.original.exchange_slip?.slip_number ? ` · ${row.original.exchange_slip.slip_number}` : ""}
            </span>
          )}
        </div>
      ),
    },
    {
      accessorKey: "return_date",
      header: ({ column }) => (
        <SalesColumnHeader column={column} title="Date & Time" />
      ),
      cell: ({ row }) => {
        const d = row.getValue("return_date");
        if (!d) return <span className="text-muted-foreground text-xs">N/A</span>;
        return (
          <div className="flex flex-col">
            <span className="text-xs font-medium text-foreground">
              {format(new Date(d), 'MMM dd, yyyy')}
            </span>
            <span className="mt-0.5 text-[11px] text-muted-foreground">
              {format(new Date(d), 'hh:mm a')}
            </span>
          </div>
        );
      },
    },
    {
      accessorKey: "invoice_number",
      header: ({ column }) => (
        <SalesColumnHeader column={column} title="Original Invoice" />
      ),
      cell: ({ row }) => {
        const sale = row.original.sale;
        const saleId = sale?.id || row.original.sale_id;
        const invoiceNum = sale?.invoice_number || "N/A";

        return (
          <div className="flex items-center gap-1.5">
            {saleId ? (
              <a
                href={`/sales?saleId=${saleId}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1"
                title="View original sale"
              >
                <Receipt className="h-3.5 w-3.5" />
                <span>{invoiceNum}</span>
              </a>
            ) : (
              <span className="text-xs text-muted-foreground">{invoiceNum}</span>
            )}
          </div>
        );
      },
    },
    {
      id: "customer",
      accessorFn: (row) => row.customer?.name || row.distributor?.name || "Walk-in Customer",
      header: ({ column }) => (
        <SalesColumnHeader column={column} title="Customer" />
      ),
      cell: ({ row }) => {
        const customer = row.original.customer;
        const distributor = row.original.distributor;

        return (
          <span className="block truncate text-xs text-foreground">
            {customer ? (
              <a
                href={`/customers?customerId=${customer.id}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="hover:text-emerald-600 hover:underline decoration-emerald-500 font-medium transition-colors"
              >
                {customer.name}
              </a>
            ) : distributor ? (
              distributor.name
            ) : (
              "Walk-in Customer"
            )}
          </span>
        );
      },
    },
    {
      accessorKey: "searchText",
      filterFn: () => true,
      enableHiding: false,
      enableSorting: false,
    },
    {
      accessorKey: "total_amount",
      header: ({ column }) => (
        <SalesColumnHeader column={column} title="Return Value" align="right" />
      ),
      cell: ({ row }) => (
        <div className="text-right text-[13px] font-medium tabular-nums text-foreground">
          {formatCurrency(row.getValue("total_amount"))}
        </div>
      ),
    },
    {
      accessorKey: "refund_amount",
      header: ({ column }) => (
        <SalesColumnHeader column={column} title="Refund Amount" align="right" />
      ),
      cell: ({ row }) => (
        <div className="text-right text-[13px] font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
          {formatCurrency(row.getValue("refund_amount"))}
        </div>
      ),
    },
    {
      accessorKey: "refund_method",
      header: "Refund Via",
      cell: ({ row }) => {
        // An exchange hands back goods against a slip — no tender moved.
        if (row.original.type === "exchange") {
          return (
            <StatusBadge
              value="EXCHANGE"
              className="font-medium uppercase bg-violet-50 text-violet-700 border-violet-200"
            />
          );
        }
        return (
          <StatusBadge
            value={row.getValue("refund_method") || "CASH"}
            className="font-medium uppercase"
          />
        );
      },
    },
    {
      accessorKey: "status",
      header: ({ column }) => (
        <SalesColumnHeader column={column} title="Status" align="center" />
      ),
      cell: ({ row }) => (
        <div className="flex justify-center">
          <StatusBadge value={row.getValue("status") || "completed"} className="font-medium" />
        </div>
      ),
    },
    {
      id: "actions",
      size: 80,
      minSize: 80,
      enableResizing: false,
      enableHiding: false,
      header: () => null,
      cell: ({ row }) => (
        <div className="flex justify-end items-center gap-1">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-muted-foreground hover:text-foreground cursor-pointer"
                aria-label={`Actions for return ${row.original.return_number}`}
              >
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44 rounded-xl p-1">
              <DropdownMenuItem
                onClick={() => handleViewDetails(row.original)}
                className="cursor-pointer gap-2 rounded-md"
              >
                <Eye className="h-3.5 w-3.5" /> View details
              </DropdownMenuItem>
              {row.original.sale?.id && (
                <DropdownMenuItem
                  onClick={() => router.push(`/sales?saleId=${row.original.sale.id}`)}
                  className="cursor-pointer gap-2 rounded-md"
                >
                  <Receipt className="h-3.5 w-3.5" /> View original sale
                </DropdownMenuItem>
              )}
              {row.original.type === "exchange" && (
                <DropdownMenuItem
                  onClick={() => handleReprintReturn(row.original)}
                  className="cursor-pointer gap-2 rounded-md"
                >
                  <Printer className="h-3.5 w-3.5" /> Print Exchange Slip
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      ),
    },
  ], [formatCurrency, handleViewDetails, handleReprintReturn, router]);

  return (
    <>
      <ResourceManagementLayout
        data={data}
        columns={columns}
        isLoading={loading}
        keepLayoutOnLoading
        headerTitle={
          <PageHeader
            title="Sales Returns & Refund Audits"
            icon={RotateCcw}
          />
        }
        statCardsComponent={statCards}
        searchPlaceholder="Filter by Return #, Invoice, or Customer..."
        searchColumn="searchText"
        searchValue={searchQuery}
        initialColumnVisibility={{ searchText: false }}
        storageKey="sales-return-columns"
        filterPresets={returnViews}
        activePresetId={activeReturnView}
        onSelectPreset={(view) => {
          setActiveReturnView(view);
          setPagination((prev) => ({ ...prev, page: 1 }));
        }}
        filterDefinitions={returnFilterDefinitions}
        activeFilters={activeReturnFilters}
        onFilterChange={updateReturnFilter}
        onRemoveFilter={removeReturnFilter}
        onClearAllFilters={handleClearFilters}
        onSearchChange={handleSearchChange}
        onExportClick={null}
        exportData={exportData}
        exportFileName={`Sales_Returns_Page_${pagination.page}_${format(new Date(), "yyyyMMdd")}`}
        extraActions={<span className="text-xs text-muted-foreground">Export: current page only</span>}
        isFiltered={
          searchQuery !== "" ||
          activeReturnView !== "all" ||
          returnFilters.status ||
          returnFilters.refund_method ||
          (date?.from && date?.to)
        }
        pageCount={Math.max(1, pagination.pages)}
        totalRows={pagination.total}
        paginationState={{
          pageIndex: pagination.page - 1,
          pageSize: pagination.limit,
        }}
        onPaginationChange={(updater) => {
          if (typeof updater === 'function') {
            const newState = updater({
              pageIndex: pagination.page - 1,
              pageSize: pagination.limit,
            });
            setPagination((prev) => ({
              ...prev,
              page: newState.pageIndex + 1,
              limit: newState.pageSize,
            }));
          }
        }}
      />

      {/* Upgraded Shopify Polaris Detail Sheet */}
      <SaleReturnDetailSheet
        isOpen={isDetailOpen}
        onOpenChange={handleCloseDetails}
        saleReturn={selectedReturn}
        onReprint={handleReprintReturn}
      />

      {printableSlipReturn && (
        <div style={{ position: "fixed", left: "-9999px", top: 0, width: "0", height: "0", overflow: "hidden" }}>
          <ExchangeSlipTemplate
            ref={slipPrintRef}
            exchangeData={printableSlipReturn}
            settings={receiptSettings}
            business={businessInfo}
            branch={printableSlipReturn.branch || null}
            currency={currency}
          />
        </div>
      )}
    </>
  );
}
