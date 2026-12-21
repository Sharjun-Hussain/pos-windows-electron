"use client";
import { PageHeader } from '@/components/general/page-header';

import React, { useState, useEffect, useMemo, useCallback } from "react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  startOfMonth,
  endOfMonth,
  startOfDay,
  endOfDay,
  startOfYear,
  endOfYear,
  subDays,
} from "date-fns";
import {
  Receipt,
  Store,
  CreditCard,
  Banknote,
  Calendar as CalendarIcon,
  Search,
  Eye,
  CheckCircle2,
  XCircle,
  ShoppingCart,
  TrendingUp,
  ClipboardList,
  Pencil, 
  Trash2,
  Copy,
  AlertCircle,
} from "lucide-react";
import { toast } from "sonner";
import { format as formatDateDateFns } from "date-fns";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

import { useSettings } from "@/app/hooks/swr/useSettings";
import { AVAILABLE_PAYMENTS } from "@/lib/constants";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { format } from "@/lib/date-utils";
import { ResourceManagementLayout } from "@/components/general/resource-management-layout";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { StatusBadge } from "@/components/ui/status-badge";
import { ChevronDown } from "lucide-react";
import SaleDetailSheet from "@/components/pos/SaleDetailSheet";
import { DarazProductEditor } from "./DarazProductEditor";

export function DarazOrdersOverview() {
  const { data: session } = useSession();
  const { formatCurrency, business, generateDocNumber } = useAppSettings();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const toNumber = useCallback((value) => {
    if (value === null || value === undefined) return 0;
    if (typeof value === "number") return Number.isFinite(value) ? value : 0;
    if (typeof value === "string") {
      const cleaned = value.replaceAll(",", "").trim();
      const parsed = Number(cleaned);
      return Number.isFinite(parsed) ? parsed : 0;
    }
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }, []);

  // ----- STATE -----
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [darazStores, setDarazStores] = useState([]);

  const parseUrlDate = useCallback((val) => {
    if (!val) return null;
    try {
      const parsed = new Date(val);
      return isNaN(parsed.getTime()) ? null : parsed;
    } catch {
      return null;
    }
  }, []);

  // Initialize filter state from searchParams if present, else fallback to current month
  const initialDate = useMemo(() => {
    const fromParam = searchParams.get("from") || searchParams.get("start_date");
    const toParam = searchParams.get("to") || searchParams.get("end_date");
    const parsedFrom = parseUrlDate(fromParam);
    const parsedTo = parseUrlDate(toParam);

    if (fromParam || toParam) {
      if (!parsedFrom && !parsedTo) return null;
      return {
        from: parsedFrom || undefined,
        to: parsedTo || undefined,
      };
    }

    return {
      from: startOfMonth(new Date()),
      to: endOfMonth(new Date()),
    };
  }, [searchParams, parseUrlDate]);

  // Filters State
  const [date, setDate] = useState(initialDate);
  const [internalDate, setInternalDate] = useState(initialDate);

  const activeDatePeriodText = useMemo(() => {
    if (!date || (!date.from && !date.to)) {
      return "All Time";
    }
    if (date.from && date.to) {
      if (formatDateDateFns(date.from, "yyyy-MM-dd") === formatDateDateFns(date.to, "yyyy-MM-dd")) {
        return formatDateDateFns(date.from, "MMM dd, yyyy");
      }
      return `${formatDateDateFns(date.from, "MMM dd, yyyy")} - ${formatDateDateFns(date.to, "MMM dd, yyyy")}`;
    }
    if (date.from) return `From ${formatDateDateFns(date.from, "MMM dd, yyyy")}`;
    if (date.to) return `Until ${formatDateDateFns(date.to, "MMM dd, yyyy")}`;
    return "Custom Period";
  }, [date]);

  // Modal State
  const [settleModalOpen, setSettleModalOpen] = useState(false);
  const [settlingSale, setSettlingSale] = useState(null);
  const [receivedAmount, setReceivedAmount] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState("Bank Transfer");
  const [settling, setSettling] = useState(false);
  const [adjustShortfall, setAdjustShortfall] = useState(false);

  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [selectedSaleDetail, setSelectedSaleDetail] = useState(null);

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingSale, setEditingSale] = useState(null);
  const [editForm, setEditForm] = useState({
    customer_name: "",
    customer_phone: "",
    customer_email: "",
    delivery_fees: 0,
    payment_method: "cash",
    paid_amount: 0,
    parcel_barcode: "",
    order_number: "",
  });
  const [savingEdit, setSavingEdit] = useState(false);
  const [editProductModalOpen, setEditProductModalOpen] = useState(false);
  const [editingProductSale, setEditingProductSale] = useState(null);

  const handleEditProducts = (sale) => {
      setEditingProductSale(sale);
      setEditProductModalOpen(true);
  };


  const { useModularSettings } = useSettings();
  const { data: posSettings } = useModularSettings("pos");
  const activePaymentMethods = posSettings?.data?.activePaymentMethods || [
    "cash",
    "card",
  ];

  const [searchQuery, setSearchQuery] = useState(
    () => searchParams.get("search") || searchParams.get("q") || ""
  );
  const [selectedDarazStore, setSelectedDarazStore] = useState(
    () => searchParams.get("store") || searchParams.get("daraz_store_id") || "all"
  );
  const [selectedPaymentOption, setSelectedPaymentOption] = useState(
    () => searchParams.get("payment") || searchParams.get("payment_method") || "all"
  );
  const [selectedStatus, setSelectedStatus] = useState(
    () => searchParams.get("status") || "all"
  );

  // Helper to sync filter values into the browser URL
  const updateUrlParams = useCallback((updates) => {
    if (typeof window === "undefined") return;
    const currentParams = new URLSearchParams(window.location.search);
    
    // Always preserve current tab
    if (!currentParams.get("tab")) {
      currentParams.set("tab", "orders");
    }

    Object.entries(updates).forEach(([key, val]) => {
      if (val !== undefined && val !== null && String(val).trim() !== "" && String(val) !== "all") {
        currentParams.set(key, String(val));
      } else {
        currentParams.delete(key);
      }
    });

    const newQuery = currentParams.toString();
    const newUrl = newQuery ? `${pathname}?${newQuery}` : pathname;
    window.history.replaceState(null, "", newUrl);
  }, [pathname]);

  const [pagination, setPagination] = useState({
    page: 1,
    limit: 1000,
    total: 0,
    pages: 1,
  });

  // Fetch Daraz Stores
  useEffect(() => {
    if (!session?.accessToken) return;
    fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/daraz-stores`, {
      headers: { Authorization: `Bearer ${session.accessToken}` },
    })
      .then((res) => res.json())
      .then((rs) => {
        if (rs.status === "success") {
          setDarazStores(rs.data);
        }
      })
      .catch(console.error);
  }, [session]);

  // Fetch Orders
  const fetchDarazOrders = useCallback(async () => {
    if (!session?.accessToken) return;
    setLoading(true);
    try {
      const query = new URLSearchParams({
        page: 1,
        size: 10000,
        start_date: date?.from ? format(date.from, "yyyy-MM-dd") : "",
        end_date: date?.to ? format(date.to, "yyyy-MM-dd") : "",
        source: "daraz",
      });

      // Filter by Daraz store if specific one selected (Assuming backend supports daraz_store_id or similar search)
      if (selectedDarazStore !== "all") {
        query.set("daraz_store_id", selectedDarazStore);
      }

      // Filter by payment method
      if (selectedPaymentOption !== "all") {
        query.set("payment_method", selectedPaymentOption);
      }

      // Filter by status
      if (selectedStatus !== "all") {
        if (selectedStatus === "pending") {
          query.set("payment_status", "unpaid,partially_paid");
          query.set("status", "completed,draft"); // exclude cancelled/returned
        } else if (selectedStatus === "completed") {
          query.set("payment_status", "paid");
          query.set("status", "completed,draft"); // allow daraz drafts that are already paid
        } else if (selectedStatus === "cancelled") {
          query.set("status", "cancelled");
        } else {
          query.set("status", selectedStatus);
        }
      }

      query.set("source", "daraz");

      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/sales?${query}`,
        {
          headers: { Authorization: `Bearer ${session.accessToken}` },
        },
      );
      const result = await res.json();

      if (result.status === "success") {
        const rawData = result.data.data || [];

        // Flatten text for instant search
        const flattened = rawData.map((item) => {
          let embedded = {};
          try {
            if (
              item.notes &&
              typeof item.notes === "string" &&
              item.notes.startsWith("{")
            ) {
              embedded = JSON.parse(item.notes);
            }
          } catch (e) {}

          return {
            ...item,
            searchText:
              `${item.invoice_number} ${item.daraz_store?.name || ""} ${item.payment_method} ${embedded.order_number || item.ecommerce_order_id || ""} ${embedded.parcel_barcode || ""}`.toLowerCase(),
            daraz_store_name:
              item.daraz_store?.name ||
              item.platform_store_name ||
              "Unknown Store",
            delivery_fees: embedded.delivery_fees || item.delivery_fees || 0,
            ecommerce_order_id:
              embedded.order_number || item.ecommerce_order_id || null,
            parcel_barcode: embedded.parcel_barcode || null,
          };
        });

        // Safety: apply missing filters client-side as well
        const normalizedStatus = String(selectedStatus || "all").toLowerCase();
        const statusFiltered = flattened.filter((s) => {
          if (selectedDarazStore !== "all") {
            const storeIdStr = String(s.daraz_store_id || s.daraz_store?.id || "");
            if (storeIdStr !== String(selectedDarazStore)) {
              return false;
            }
          }

          if (selectedPaymentOption !== "all") {
            const paymentStr = String(s.payment_method || "").toLowerCase();
            if (paymentStr !== String(selectedPaymentOption).toLowerCase()) {
              return false;
            }
          }

          const saleStatus = String(s.status || "").toLowerCase();
          const paymentStatus = String(s.payment_status || "").toLowerCase();

          if (normalizedStatus === "pending")
            return saleStatus !== "cancelled" && paymentStatus !== "paid";
          if (normalizedStatus === "completed")
            return saleStatus !== "cancelled" && paymentStatus === "paid";
          if (normalizedStatus === "cancelled")
            return saleStatus === "cancelled";
          return true;
        });

        setData(statusFiltered);
        if (result.data.pagination)
          setPagination((prev) => ({ ...prev, ...result.data.pagination }));
      }
    } catch (e) {
      console.error(e);
      toast.error("Failed to load Daraz orders.");
    } finally {
      setLoading(false);
    }
  }, [
    session,
    date,
    selectedDarazStore,
    selectedPaymentOption,
    selectedStatus,
  ]);

  useEffect(() => {
    fetchDarazOrders();
  }, [fetchDarazOrders]);

  const handleClearFilters = () => {
    setSearchQuery("");
    setDate(null);
    setInternalDate(null);
    setSelectedDarazStore("all");
    setSelectedPaymentOption("all");
    setSelectedStatus("all");
    setPagination((p) => ({ ...p, page: 1 }));
    updateUrlParams({
      search: "",
      q: "",
      from: "",
      start_date: "",
      to: "",
      end_date: "",
      store: "",
      daraz_store_id: "",
      payment: "",
      payment_method: "",
      status: "",
    });
  };

  const setDateShortcut = useCallback((preset) => {
    const today = new Date();
    let range = { from: today, to: today };
    switch (preset) {
      case "today":
        range = { from: startOfDay(today), to: endOfDay(today) };
        break;
      case "yesterday":
        range = {
          from: startOfDay(subDays(today, 1)),
          to: endOfDay(subDays(today, 1)),
        };
        break;
      case "last7":
        range = { from: startOfDay(subDays(today, 7)), to: endOfDay(today) };
        break;
      case "last30":
        range = { from: startOfDay(subDays(today, 30)), to: endOfDay(today) };
        break;
      case "thisMonth":
        range = { from: startOfMonth(today), to: endOfMonth(today) };
        break;
      case "thisYear":
        range = { from: startOfYear(today), to: endOfYear(today) };
        break;
      case "all":
        setInternalDate(null);
        setDate(null);
        setPagination((p) => ({ ...p, page: 1 }));
        updateUrlParams({ from: "", to: "", start_date: "", end_date: "" });
        return;
    }
    setInternalDate(range);
    setDate(range);
    setPagination((p) => ({ ...p, page: 1 }));
    updateUrlParams({
      from: range.from ? format(range.from, "yyyy-MM-dd") : "",
      to: range.to ? format(range.to, "yyyy-MM-dd") : "",
    });
  }, [updateUrlParams]);

  const handleSearchChange = useCallback((val) => {
    setSearchQuery(val);
    setPagination((p) => ({ ...p, page: 1 }));
    updateUrlParams({ search: val });
  }, [updateUrlParams]);

  const filterComponents = () => (
    <div className="flex flex-col gap-4 w-full">
      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-4 w-full">
        {/* Date Filter */}
        <div className="space-y-1.5 focus-visible:ring-0">
          <div className="flex items-center gap-2">
            <CalendarIcon className="h-3.5 w-3.5 text-blue-600" />
            <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
              Date
            </label>
          </div>
          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                className="w-full justify-between h-9 text-xs focus:ring-0 focus-visible:ring-0 outline-none hover:shadow-none"
              >
                <span className="truncate">
                  {internalDate?.from
                    ? internalDate.to
                      ? `${format(internalDate.from, "MMM dd")} - ${format(internalDate.to, "MMM dd")}`
                      : format(internalDate.from, "MMM dd")
                    : "All Time"}
                </span>
                <ChevronDown className="ml-2 h-4 w-4 opacity-50 shrink-0" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0 flex flex-col sm:flex-row shadow-lg rounded-xl dark:border-border" align="start">
              <div className="flex flex-row sm:flex-col gap-1 border-b sm:border-b-0 sm:border-r border-border p-3 bg-muted/20 dark:bg-muted/10 overflow-x-auto sm:min-w-[140px]">
                <Button variant="ghost" size="sm" className="justify-start text-xs font-medium h-8" onClick={() => setDateShortcut("today")}>Today</Button>
                <Button variant="ghost" size="sm" className="justify-start text-xs font-medium h-8" onClick={() => setDateShortcut("yesterday")}>Yesterday</Button>
                <Button variant="ghost" size="sm" className="justify-start text-xs font-medium h-8" onClick={() => setDateShortcut("last7")}>Last 7 Days</Button>
                <Button variant="ghost" size="sm" className="justify-start text-xs font-medium h-8" onClick={() => setDateShortcut("last30")}>Last 30 Days</Button>
                <Button variant="ghost" size="sm" className="justify-start text-xs font-medium h-8" onClick={() => setDateShortcut("thisMonth")}>This Month</Button>
                <Button variant="ghost" size="sm" className="justify-start text-xs font-medium h-8" onClick={() => setDateShortcut("all")}>All Time</Button>
              </div>
              <Calendar
                initialFocus
                mode="range"
                selected={internalDate}
                onSelect={(d) => {
                  setInternalDate(d);
                  if (d?.from && d?.to) {
                    setDate(d);
                    setPagination((p) => ({ ...p, page: 1 }));
                    updateUrlParams({
                      from: format(d.from, "yyyy-MM-dd"),
                      to: format(d.to, "yyyy-MM-dd"),
                    });
                  } else if (!d) {
                    setDate(null);
                    setPagination((p) => ({ ...p, page: 1 }));
                    updateUrlParams({ from: "", to: "" });
                  }
                }}
                numberOfMonths={2}
                className="p-4 bg-background rounded-r-xl"
              />
            </PopoverContent>
          </Popover>
        </div>

        {/* Store Filter */}
        <div className="space-y-1.5 focus-visible:ring-0 gap-0">
          <div className="flex items-center gap-2">
            <Store className="h-3.5 w-3.5 text-blue-600" />
            <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
              Daraz Store
            </label>
          </div>
          <Select
            value={selectedDarazStore}
            onValueChange={(val) => {
              setSelectedDarazStore(val);
              setPagination((p) => ({ ...p, page: 1 }));
              updateUrlParams({ store: val });
            }}
          >
            <SelectTrigger className="h-9 text-xs w-full focus:ring-0 focus-visible:ring-0">
              <SelectValue placeholder="All Stores" />
            </SelectTrigger>
            <SelectContent className="dark:border-border">
              <SelectItem value="all">All Stores</SelectItem>
              {darazStores.map((ds) => (
                <SelectItem key={ds.id} value={ds.id.toString()}>
                  {ds.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Payment Filter */}
        <div className="space-y-1.5 focus-visible:ring-0">
          <div className="flex items-center gap-2">
            <Banknote className="h-3.5 w-3.5 text-blue-600" />
            <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
              Payment Option
            </label>
          </div>
          <Select
            value={selectedPaymentOption}
            onValueChange={(val) => {
              setSelectedPaymentOption(val);
              setPagination((p) => ({ ...p, page: 1 }));
              updateUrlParams({ payment: val });
            }}
          >
            <SelectTrigger className="h-9 text-xs w-full focus:ring-0 focus-visible:ring-0">
              <SelectValue placeholder="All Methods" />
            </SelectTrigger>
            <SelectContent className="dark:border-border">
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="credit">Credit / Card</SelectItem>
              <SelectItem value="cash">Cash on Delivery</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Status Filter */}
        <div className="space-y-1.5 focus-visible:ring-0">
          <div className="flex items-center gap-2">
            <ClipboardList className="h-3.5 w-3.5 text-blue-600" />
            <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
              Status
            </label>
          </div>
          <Select
            value={selectedStatus}
            onValueChange={(val) => {
              setSelectedStatus(val);
              setPagination((p) => ({ ...p, page: 1 }));
              updateUrlParams({ status: val });
            }}
          >
            <SelectTrigger className="h-9 text-xs w-full focus:ring-0 focus-visible:ring-0">
              <SelectValue placeholder="All Statuses" />
            </SelectTrigger>
            <SelectContent className="dark:border-border">
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
              <SelectItem value="cancelled">Cancelled</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
    </div>
  );

  const handleViewDetails = async (sale) => {
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/sales/${sale.id}`,
        {
          headers: { Authorization: `Bearer ${session?.accessToken}` },
        },
      );
      const rs = await res.json();
      if (rs.status === "success") {
        setSelectedSaleDetail(rs.data);
        setIsDetailOpen(true);
      }
    } catch (e) {
      console.error("Failed to fetch sale details", e);
    }
  };

  // --- ACTIONS ---
  const round2 = (v) => Math.round((Number(v) + Number.EPSILON) * 100) / 100;

  // What is still owed on an order after cash received and any write-off.
  const getSettlementInfo = (sale) => {
    const payable = round2(parseFloat(sale?.payable_amount || 0));
    const paid = round2(parseFloat(sale?.paid_amount || 0));
    const writeOff = round2(parseFloat(sale?.write_off_amount || 0));
    const outstanding = Math.max(0, round2(payable - paid - writeOff));
    return { payable, paid, writeOff, outstanding };
  };

  const handleMarkPaid = (sale) => {
    if (sale.payment_status === "paid") return;
    const { outstanding } = getSettlementInfo(sale);
    if (outstanding <= 0) {
      toast.info("This order is already settled.");
      return;
    }
    setSettlingSale(sale);
    // Prefill what is actually still owed, not the full invoice value -
    // otherwise every repeat attempt is rejected as an overpayment.
    setReceivedAmount(outstanding.toFixed(2));
    setPaymentMethod("Cash");
    setAdjustShortfall(false);
    setSettleModalOpen(true);
  };

  const handleSettleSubmit = async () => {
    if (!settlingSale) return;

    const { outstanding } = getSettlementInfo(settlingSale);
    const received = round2(parseFloat(receivedAmount));

    if (!Number.isFinite(received) || received < 0) {
      toast.error("Enter a valid received amount.");
      return;
    }
    if (received > outstanding + 0.005) {
      toast.error(
        `Received amount exceeds the outstanding balance of Rs ${outstanding.toFixed(2)}.`,
      );
      return;
    }

    // Shortfall (Daraz deducted commission / returns): only written off when
    // the user explicitly ticks the box, and only when it closes the order.
    const writeOff =
      adjustShortfall && outstanding - received > 0.005
        ? round2(outstanding - received)
        : 0;

    setSettling(true);
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/sales/${settlingSale.id}/payments`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.accessToken}`,
          },
          body: JSON.stringify({
            amount: received,
            payment_method: paymentMethod,
            notes: "Settled via Daraz Orders panel",
            write_off_amount: writeOff,
            write_off_reason:
              writeOff > 0 ? "Daraz settlement shortfall" : undefined,
          }),
        },
      );
      const data = await res.json();
      if (res.ok && data.status === "success") {
        if (writeOff > 0) {
          toast.success(
            `Order settled. Rs ${writeOff.toFixed(2)} written off as shortfall.`,
          );
        } else if (round2(outstanding - received) > 0.005) {
          toast.success(
            `Partial payment recorded. Rs ${round2(outstanding - received).toFixed(2)} still outstanding.`,
          );
        } else {
          toast.success("Daraz order settled successfully!");
        }
        setSettleModalOpen(false);
        fetchDarazOrders(); // Reload list
      } else {
        toast.error(data.message || "Failed to settle order.");
      }
    } catch (e) {
      toast.error("Network error while settling order.");
    } finally {
      setSettling(false);
    }
  };

  const handleCancelOrder = async (saleId) => {
    if (
      !window.confirm(
        "Are you sure you want to cancel this order? This will restock the inventory.",
      )
    )
      return;

    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/sales/${saleId}/cancel`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.accessToken}`,
          },
        },
      );
      const data = await res.json();
      if (res.ok && data.status === "success") {
        toast.success("Daraz order cancelled and stock reverted.");
        fetchDarazOrders(); // Reload list
      } else {
        toast.error(data.message || "Failed to cancel order.");
      }
    } catch (e) {
      toast.error("Network error while cancelling order.");
    }
  };

  const handleEditOrder = (sale) => {
    let notes = {};
    try {
      if (
        sale.notes &&
        typeof sale.notes === "string" &&
        sale.notes.startsWith("{")
      ) {
        notes = JSON.parse(sale.notes);
      }
    } catch (e) {}

    setEditingSale(sale);
    setEditForm({
      customer_name: sale.customer?.name || "",
      customer_phone: sale.customer?.phone || "",
      customer_email: sale.customer?.email || "",
      delivery_fees: notes.delivery_fees || sale.delivery_fees || 0,
      payment_method: sale.payment_method || "cash",
      paid_amount: sale.paid_amount || 0,
      parcel_barcode: notes.parcel_barcode || sale.parcel_barcode || "",
      order_number:
        notes.order_number ||
        sale.ecommerce_order_id ||
        sale.reference_number ||
        "",
    });
    setEditModalOpen(true);
  };

  const handleEditSubmit = async () => {
    if (!editingSale) return;
    setSavingEdit(true);
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/sales/${editingSale.id}/daraz`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.accessToken}`,
          },
          body: JSON.stringify(editForm),
        },
      );
      const data = await res.json();
      if (res.ok && data.status === "success") {
        toast.success("Daraz order updated successfully!");
        setEditModalOpen(false);
        fetchDarazOrders();
      } else {
        toast.error(data.message || "Failed to update order");
      }
    } catch (error) {
      toast.error("Network error while updating order");
    } finally {
      setSavingEdit(false);
    }
  };

  // --- COLUMNS ---
  const columns = useMemo(
    () => [
      {
        accessorKey: "searchText",
        header: "",
        cell: () => null,
        enableSorting: false,
      },
      {
        accessorKey: "invoice_number",
        header: "Invoice No",
        cell: ({ row }) => (
          <div className="flex items-center gap-1.5 h-full">
            <span
              className="text-sm font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
              onClick={(e) => {
                e.stopPropagation();
                handleViewDetails(row.original);
              }}
            >
              {row.getValue("invoice_number")}
            </span>
            <Button
              variant="ghost"
              size="icon"
              title="Copy Invoice Number"
              className="w-6 h-6 opacity-40 hover:opacity-100 hover:bg-muted"
              onClick={(e) => {
                e.stopPropagation();
                navigator.clipboard.writeText(row.getValue("invoice_number"));
                toast.success("Invoice number copied!");
              }}
            >
              <Copy className="w-3 h-3 text-muted-foreground" />
            </Button>
          </div>
        ),
      },
      {
        accessorKey: "order_id", // Fake attribute mapped for Daraz Order NO
        header: "Order No",
        cell: ({ row }) => {
          const val = row.original.ecommerce_order_id;
          return (
            <div className="flex items-center gap-1.5 h-full">
              <span className="text-sm">
                {val || "N/A"}
              </span>
              {val && (
                <Button
                  variant="ghost"
                  size="icon"
                  title="Copy Order Number"
                  className="w-6 h-6 opacity-40 hover:opacity-100 hover:bg-muted"
                  onClick={(e) => {
                    e.stopPropagation();
                    navigator.clipboard.writeText(val);
                    toast.success("Order number copied!");
                  }}
                >
                  <Copy className="w-3 h-3 text-muted-foreground" />
                </Button>
              )}
            </div>
          );
        },
      },
      {
        accessorKey: "parcel_barcode",
        header: "Parcel Barcode",
        cell: ({ row }) => (
          <span className="text-sm font-medium text-slate-600 dark:text-slate-400">
            {row.original.parcel_barcode || "N/A"}
          </span>
        ),
      },
      {
        accessorKey: "daraz_store_name",
        header: "Daraz Store Name",
        cell: ({ row }) => (
          <span className="text-sm text-muted-foreground">
            {row.getValue("daraz_store_name")}
          </span>
        ),
      },
      {
        accessorKey: "payable_amount",
        header: () => <div className="text-right">Product Total</div>,
        cell: ({ row }) => (
          <div className="text-right text-sm tabular-nums text-foreground">
            {formatCurrency(
              row.getValue("payable_amount") -
                (row.original.delivery_fees || 0),
            )}
          </div>
        ),
      },
      {
        accessorKey: "delivery_fees",
        header: () => <div className="text-right">Delivery Fees</div>,
        cell: ({ row }) => (
          <div className="text-right text-sm tabular-nums text-foreground">
            {formatCurrency(row.getValue("delivery_fees"))}
          </div>
        ),
      },
      {
        id: "grand_total",
        header: () => <div className="text-right font-bold">Grand Total</div>,
        cell: ({ row }) => (
          <div className="text-right text-sm font-bold tabular-nums text-emerald-700">
            {formatCurrency(row.getValue("payable_amount"))}
          </div>
        ),
      },
      {
        accessorKey: "received_amount",
        header: () => <div className="text-right">Received Amount</div>,
        cell: ({ row }) => {
          const paid = parseFloat(row.original.paid_amount || 0);
          const payable = parseFloat(row.original.payable_amount || 0);
          const writeOff = parseFloat(row.original.write_off_amount || 0);
          const isCancelled = row.original.status === "cancelled";
          const isDaraz = (row.original.source || "daraz") === "daraz";
          const paymentStatus = String(
            row.original.payment_status || "",
          ).toLowerCase();

          const items = Array.isArray(row.original.items)
            ? row.original.items
            : [];
          const deliveryFees = parseFloat(row.original.delivery_fees || 0);
          const netProductRevenue = Math.max(0, paid - deliveryFees); // use cash received for paid sales
          const totalCost = items.reduce((sum, item) => {
            const qty = parseFloat(item?.quantity || 0);
            const unitCost = parseFloat(
              item?.batch?.cost_price ?? item?.variant?.cost_price ?? 0,
            );
            return sum + qty * unitCost;
          }, 0);

          const profit = netProductRevenue - totalCost;
          const label = profit > 0 ? "Profit" : profit < 0 ? "Loss" : "P/L";
          const plClass =
            profit > 0
              ? "text-emerald-600"
              : profit < 0
                ? "text-red-500"
                : "text-muted-foreground";

          const showProfit =
            isDaraz && !isCancelled && paymentStatus === "paid";

          return (
            <div className="text-right">
              <div className="text-sm font-semibold tabular-nums text-foreground">
                {formatCurrency(paid)}
              </div>
              {writeOff > 0 && (
                <div className="text-xs font-medium tabular-nums mt-0.5 text-amber-600 dark:text-amber-400">
                  Adj: -{formatCurrency(writeOff)}
                </div>
              )}
              {showProfit && payable > 0 && (
                <div
                  className={`text-xs font-semibold tabular-nums mt-1 ${plClass}`}
                >
                  {profit > 0
                    ? `${label}: +${formatCurrency(profit)}`
                    : profit < 0
                      ? `${label}: ${formatCurrency(profit)}`
                      : `${label}: ${formatCurrency(0)}`}
                </div>
              )}
            </div>
          );
        },
      },
      {
        id: "order_status",
        header: () => <div className="text-center">Status</div>,
        cell: ({ row }) => {
          const isCancelled = row.original.status === "cancelled";
          const paymentStatus = String(
            row.original.payment_status || "",
          ).toLowerCase();
          const displayValue = isCancelled
            ? "cancelled"
            : paymentStatus === "paid"
              ? "paid"
              : paymentStatus === "partially_paid"
                ? "partial"
                : "unpaid";

          return (
            <div className="flex justify-center text-xs">
              <StatusBadge value={displayValue} />
            </div>
          );
        },
      },
      {
        accessorKey: "created_at",
        header: "Date",
        cell: ({ row }) => (
          <span className="text-sm whitespace-nowrap">
            {format(new Date(row.getValue("created_at")), "yyyy-MM-dd")}
          </span>
        ),
      },
      {
        id: "action",
        header: "Action",
        cell: ({ row }) => (
          <div className="flex justify-center flex-col md:flex-row gap-1 items-center">
            <Button
              onClick={() => handleViewDetails(row.original)}
              variant="ghost"
              size="icon"
              className="h-7 w-7 rounded-sm bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 transition-colors"
            >
              <Eye className="w-3.5 h-3.5" />
            </Button>
                          <Button
                onClick={() => handleEditProducts(row.original)}
                variant="ghost"
                size="icon"
                title="Edit Products"
                className="h-7 w-7 rounded-sm bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 transition-colors"
              >
                <ShoppingCart className="w-3.5 h-3.5" />
              </Button>
<Button
              onClick={() => handleEditOrder(row.original)}
              variant="ghost"
              size="icon"
              className="h-7 w-7 rounded-sm bg-blue-500/10 hover:bg-blue-500/20 text-blue-600 dark:text-blue-400 transition-colors"
            >
              <Pencil className="w-3.5 h-3.5" />
            </Button>
          </div>
        ),
      },
      {
        id: "confirmation",
        header: "Confirmation",
        cell: ({ row }) => {
          const sale = row.original;
          const paymentStatus = String(sale.payment_status || "").toLowerCase();
          const isPaid = paymentStatus === "paid";
          const isPartial = paymentStatus === "partially_paid";
          const isCancelled = sale.status === "cancelled";
          const { outstanding } = getSettlementInfo(sale);

          // Settled orders (cash in full, or closed with a write-off) have
          // nothing left to confirm - hide the buttons instead of offering an
          // action that can only fail.
          if (isPaid || outstanding <= 0) return null;

          const label = isPartial ? "Settle Balance" : "Mark Paid";

          return (
            <div className="flex flex-col gap-1.5 w-[120px]">
              <Button
                disabled={isCancelled}
                onClick={() => handleMarkPaid(sale)}
                title={
                  isPartial
                    ? `Rs ${outstanding.toFixed(2)} still outstanding`
                    : "Record the payment for this order"
                }
                size="sm"
                className={
                  isCancelled
                    ? "h-7 rounded-md text-[11px] bg-muted/40 text-muted-foreground border border-border/60 cursor-not-allowed"
                    : isPartial
                      ? "h-7 rounded-md text-[11px] font-semibold bg-amber-50 hover:bg-amber-100 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400 dark:hover:bg-amber-500/20 border border-amber-200/60 dark:border-amber-500/20"
                      : "h-7 rounded-md text-[11px] font-semibold bg-emerald-50 hover:bg-emerald-100 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400 dark:hover:bg-emerald-500/20 border border-emerald-200/60 dark:border-emerald-500/20"
                }
              >
                {label}
              </Button>
              <Button
                disabled={isCancelled}
                onClick={() => handleCancelOrder(sale.id)}
                size="sm"
                className={
                  isCancelled
                    ? "h-7 rounded-md text-[11px] bg-muted/40 text-muted-foreground border border-border/60 cursor-not-allowed"
                    : "h-7 rounded-md text-[11px] font-semibold bg-transparent hover:bg-red-50 dark:hover:bg-red-500/10 text-red-600 dark:text-red-400 border border-red-200/70 dark:border-red-500/30"
                }
              >
                {isCancelled ? "Cancelled" : "Cancel Order"}
              </Button>
            </div>
          );
        },
      },
    ],
    [formatCurrency],
  );

  const stats = useMemo(() => {
    // Exclude cancelled orders from financial calculations
    const nonCancelledData = data.filter((s) => s.status !== "cancelled");
    const paidData = nonCancelledData.filter(
      (s) => s.payment_status === "paid",
    );

    // 1. Total Revenue across all non-cancelled orders in current filtered view
    const totalRevenue = nonCancelledData.reduce(
      (sum, s) => sum + parseFloat(s.payable_amount || 0),
      0,
    );

    // 2. Realized Net Profit from paid orders (Revenue - Delivery - Cost)
    let totalProfit = 0;
    paidData.forEach((row) => {
      const paid = parseFloat(row.paid_amount || 0);
      const deliveryFees = parseFloat(row.delivery_fees || 0);
      const netProductRevenue = Math.max(0, paid - deliveryFees);
      const items = Array.isArray(row.items) ? row.items : [];
      const totalCost = items.reduce((sum, item) => {
        const qty = parseFloat(item?.quantity || 0);
        const unitCost = parseFloat(
          item?.cost_price ?? item?.batch?.cost_price ?? item?.variant?.cost_price ?? 0,
        );
        return sum + qty * unitCost;
      }, 0);
      totalProfit += netProductRevenue - totalCost;
    });

    // 3. Cash Received across all filtered orders
    const totalCash = paidData
      .filter((s) => {
        const pm = String(s.payment_method || "").toLowerCase();
        return pm === "cash" || pm === "bank transfer" || pm === "online";
      })
      .reduce((sum, s) => sum + parseFloat(s.paid_amount || 0), 0);

    // 4. Credit sales across all filtered orders
    const totalCredit = nonCancelledData
      .filter((s) => String(s.payment_method || "").toLowerCase() === "credit")
      .reduce((sum, s) => sum + parseFloat(s.payable_amount || 0), 0);

    return [
      {
        label: "Total Orders",
        value: data.length.toLocaleString(),
        icon: ShoppingCart,
        gradient: "from-blue-500 to-indigo-400",
        tooltip: "Includes all orders, including cancelled and returned orders.",
      },
      {
        label: "Net Revenue",
        value: formatCurrency(totalRevenue),
        icon: Receipt,
        gradient: "from-violet-500 to-purple-400",
      },
      {
        label: "Total Profit",
        value: formatCurrency(totalProfit),
        icon: TrendingUp,
        gradient: "from-emerald-500 to-teal-400",
      },
      {
        label: "Gross Cash Received",
        value: formatCurrency(totalCash),
        icon: Banknote,
        gradient: "from-amber-500 to-orange-400",
      },
      {
        label: "Total Credit",
        value: formatCurrency(totalCredit),
        icon: CreditCard,
        gradient: "from-pink-500 to-rose-400",
      },
    ];
  }, [data, formatCurrency]);

  const statCards = useMemo(
    () => (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((card, idx) => (
          <div
            key={idx}
            className="bg-card rounded-xl p-6 border border-border shadow-xs flex items-center gap-4 transition-all hover:shadow-md"
          >
            <div
              className={`p-3 rounded-lg bg-linear-to-br ${card.gradient} text-white shrink-0`}
            >
              <card.icon className="w-5 h-5 shadow-sm" />
            </div>
            <div className="flex flex-col min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <p className="text-[12px] font-medium text-muted-foreground uppercase tracking-wider">
                  {card.label}
                </p>
                {card.tooltip && (
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <span className="inline-flex items-center justify-center cursor-pointer text-amber-500 hover:text-amber-600 transition-colors">
                          <AlertCircle className="w-3.5 h-3.5" />
                        </span>
                      </TooltipTrigger>
                      <TooltipContent side="top" className="text-xs bg-slate-900 text-slate-100 border-slate-800">
                        <p>{card.tooltip}</p>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                )}
              </div>
              <h3 className="text-2xl font-bold text-foreground tracking-tight mt-0.5 truncate">
                {card.value}
              </h3>
            </div>
          </div>
        ))}
      </div>
    ),
    [stats],
  );

  const settleInfo = settlingSale
    ? getSettlementInfo(settlingSale)
    : { payable: 0, paid: 0, writeOff: 0, outstanding: 0 };
  const receivedNumeric = round2(parseFloat(receivedAmount));
  const settleShortfall =
    settleInfo.outstanding - receivedNumeric > 0.005
      ? round2(settleInfo.outstanding - receivedNumeric)
      : 0;
  const receivedInvalid =
    !Number.isFinite(receivedNumeric) ||
    receivedNumeric < 0 ||
    receivedNumeric > settleInfo.outstanding + 0.005;

  return (
    <>
      <ResourceManagementLayout
        data={data}
        columns={columns}
        isLoading={loading}
        onRowClick={(row) => handleViewDetails(row)}
        initialColumnVisibility={{ searchText: false }}
        headerTitle={
          <PageHeader
            title="Daraz Orders Overview"
            icon={ClipboardList}
            badge={activeDatePeriodText}
            iconColor="text-orange-600 dark:text-orange-400"
            iconBg="bg-orange-500/10 border-orange-500/20"
          />
        }
        statCardsComponent={statCards}
        searchPlaceholder="Search by Order No or Invoice..."
        searchColumn="searchText"
        onSearchChange={handleSearchChange}
        exportFileName="Daraz_Orders_Report"
        isFiltered={
          searchQuery !== "" ||
          selectedDarazStore !== "all" ||
          selectedPaymentOption !== "all" ||
          selectedStatus !== "all" ||
          date !== null
        }
        onClearFilters={handleClearFilters}
        defaultPageSize={50}
        filterComponents={filterComponents}
        storageKey="daraz-orders-table-columns"
      />

      {/* Settle Modal */}
      <Dialog open={settleModalOpen} onOpenChange={setSettleModalOpen}>
        <DialogContent className="w-[95vw] sm:max-w-[550px] max-h-[90vh] overflow-y-auto p-4 sm:p-6">
          <DialogHeader className="mb-2">
            <DialogTitle className="text-xl">Settle Daraz Order</DialogTitle>
          </DialogHeader>
          <div className="grid gap-5 py-4">
            <div className="flex flex-col gap-2">
              <Label className="text-muted-foreground text-sm">
                Order Number
              </Label>
              <div className="text-lg font-bold text-foreground">
                {settlingSale?.ecommerce_order_id || "N/A"}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-lg border border-border/60 bg-muted/20 p-3">
                <Label className="text-muted-foreground text-[11px] uppercase tracking-wider">
                  Payable
                </Label>
                <div className="text-base font-bold text-foreground mt-1">
                  {formatCurrency(settleInfo.payable)}
                </div>
              </div>
              <div className="rounded-lg border border-border/60 bg-muted/20 p-3">
                <Label className="text-muted-foreground text-[11px] uppercase tracking-wider">
                  Received
                </Label>
                <div className="text-base font-bold text-foreground mt-1">
                  {formatCurrency(settleInfo.paid)}
                </div>
              </div>
              <div className="rounded-lg border border-orange-500/30 bg-orange-500/10 p-3">
                <Label className="text-orange-600 dark:text-orange-400 text-[11px] uppercase tracking-wider">
                  Outstanding
                </Label>
                <div className="text-base font-bold text-orange-600 dark:text-orange-400 mt-1">
                  {formatCurrency(settleInfo.outstanding)}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-6">
              <div className="flex flex-col gap-2">
                <Label
                  htmlFor="receivedAmount"
                  className="text-muted-foreground"
                >
                  Received Amount (Rs)
                </Label>
                <Input
                  id="receivedAmount"
                  type="number"
                  min="0"
                  step="0.01"
                  value={receivedAmount}
                  onChange={(e) => setReceivedAmount(e.target.value)}
                  className="h-11 text-base font-semibold"
                />
                {receivedInvalid && (
                  <p className="text-xs text-red-500">
                    Must be between 0 and{" "}
                    {formatCurrency(settleInfo.outstanding)}.
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-2">
                <Label className="text-muted-foreground">Payment Method</Label>
                <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                  <SelectTrigger className="h-11 text-base">
                    <SelectValue placeholder="Select method" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Bank Transfer">Bank Transfer</SelectItem>
                    <SelectItem value="Cash">Cash</SelectItem>
                    <SelectItem value="Online">Online / Card</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {settleShortfall > 0 && (
              <div className="flex items-start gap-3 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3">
                <Checkbox
                  id="adjustShortfall"
                  checked={adjustShortfall}
                  onCheckedChange={setAdjustShortfall}
                  className="mt-0.5"
                />
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="adjustShortfall"
                    className="text-sm font-medium leading-none cursor-pointer"
                  >
                    Write off Rs {settleShortfall.toFixed(2)} shortfall & close
                    order
                  </label>
                  <p className="text-xs text-muted-foreground">
                    Use this when Daraz paid less than the order value
                    (commission / returns deducted). The difference is booked as
                    an adjustment, and the order is marked Paid.
                  </p>
                </div>
              </div>
            )}

            {settleShortfall > 0 && !adjustShortfall && (
              <p className="text-xs text-muted-foreground">
                Leave the box unchecked to record a partial payment - Rs{" "}
                {settleShortfall.toFixed(2)} will stay outstanding.
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSettleModalOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleSettleSubmit}
              disabled={
                settling ||
                receivedInvalid ||
                settleInfo.outstanding <= 0 ||
                (receivedNumeric <= 0 && !adjustShortfall)
              }
              className="bg-orange-600 hover:bg-orange-700 text-white"
            >
              {settling
                ? "Processing..."
                : adjustShortfall && settleShortfall > 0
                  ? "Settle & Write Off"
                  : "Settle Order"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Modal */}
      <Dialog open={editModalOpen} onOpenChange={setEditModalOpen}>
        <DialogContent className="w-[95vw] sm:max-w-[650px] max-h-[90vh] overflow-y-auto p-4 sm:p-6">
          <DialogHeader className="mb-2">
            <DialogTitle className="text-xl">Edit Daraz Order Info</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-4">
            <div className="flex flex-col gap-2">
              <Label className="text-muted-foreground text-sm">
                Order Number
              </Label>
              <Input
                value={editForm.order_number}
                onChange={(e) =>
                  setEditForm((prev) => ({
                    ...prev,
                    order_number: e.target.value,
                  }))
                }
                className="h-10 text-sm font-semibold"
                placeholder="e.g. 12938120412"
              />
            </div>

            <div className="flex flex-col gap-2">
              <Label className="text-muted-foreground text-sm">
                Parcel Barcode
              </Label>
              <Input
                value={editForm.parcel_barcode}
                onChange={(e) =>
                  setEditForm((prev) => ({
                    ...prev,
                    parcel_barcode: e.target.value,
                  }))
                }
                className="h-10 text-sm font-semibold"
                placeholder="e.g. DEX1234567"
              />
            </div>

            <div className="flex flex-col gap-2 sm:col-span-2">
              <div className="border-b pb-2 mt-2 mb-1">
                <span className="text-sm font-semibold">Customer Context</span>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <Label className="text-muted-foreground">Full Name</Label>
              <Input
                value={editForm.customer_name}
                onChange={(e) =>
                  setEditForm((prev) => ({
                    ...prev,
                    customer_name: e.target.value,
                  }))
                }
                className="h-10 text-sm"
                placeholder="e.g. John Daraz"
              />
            </div>

            <div className="flex flex-col gap-2">
              <Label className="text-muted-foreground">Phone Number</Label>
              <Input
                value={editForm.customer_phone}
                onChange={(e) =>
                  setEditForm((prev) => ({
                    ...prev,
                    customer_phone: e.target.value,
                  }))
                }
                className="h-10 text-sm"
                placeholder="e.g. 0770000000"
              />
            </div>

            <div className="flex flex-col gap-2">
              <Label className="text-muted-foreground">Email</Label>
              <Input
                type="email"
                value={editForm.customer_email}
                onChange={(e) =>
                  setEditForm((prev) => ({
                    ...prev,
                    customer_email: e.target.value,
                  }))
                }
                className="h-10 text-sm"
                placeholder="e.g. email@example.com"
              />
            </div>

            <div className="flex flex-col gap-2 sm:col-span-2">
              <div className="border-b pb-2 mt-2 mb-1">
                <span className="text-sm font-semibold">
                  Financial & Delivery
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <Label className="text-muted-foreground">
                Delivery Fees (Rs)
              </Label>
              <Input
                type="number"
                value={editForm.delivery_fees}
                onChange={(e) =>
                  setEditForm((prev) => ({
                    ...prev,
                    delivery_fees: Number(e.target.value),
                  }))
                }
                className="h-10 text-sm font-semibold"
                min="0"
                step="0.01"
              />
            </div>

            <div className="flex flex-col gap-2">
              <Label className="text-muted-foreground">
                Received Amount (Rs)
              </Label>
              <Input
                type="number"
                value={editForm.paid_amount}
                onChange={(e) =>
                  setEditForm((prev) => ({
                    ...prev,
                    paid_amount: Number(e.target.value),
                  }))
                }
                className="h-10 text-sm font-semibold"
                min="0"
                step="0.01"
              />
            </div>

            <div className="flex flex-col gap-2">
              <Label className="text-muted-foreground">Payment Method</Label>
              <Select
                value={editForm.payment_method}
                onValueChange={(val) =>
                  setEditForm((prev) => ({ ...prev, payment_method: val }))
                }
              >
                <SelectTrigger className="h-10 text-sm font-semibold">
                  <SelectValue placeholder="Select payment method" />
                </SelectTrigger>
                <SelectContent>
                  {AVAILABLE_PAYMENTS.filter((p) =>
                    activePaymentMethods.includes(p.id),
                  ).map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.label}
                    </SelectItem>
                  ))}
                  {/* Fallback if current method is not in active list */}
                  {!activePaymentMethods.includes(editForm.payment_method) && (
                    <SelectItem value={editForm.payment_method}>
                      {AVAILABLE_PAYMENTS.find(
                        (a) => a.id === editForm.payment_method,
                      )?.label || editForm.payment_method}
                    </SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditModalOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleEditSubmit}
              disabled={savingEdit}
              className="bg-blue-600 hover:bg-blue-700 text-white"
            >
              {savingEdit ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <SaleDetailSheet
        isOpen={isDetailOpen}
        onOpenChange={setIsDetailOpen}
        sale={selectedSaleDetail}
      />
        <DarazProductEditor
          isOpen={editProductModalOpen}
          onOpenChange={setEditProductModalOpen}
          sale={editingProductSale}
          onSaveSuccess={() => {
              fetchDarazOrders();
              setEditProductModalOpen(false);
          }}
          activePaymentMethods={activePaymentMethods}
        />

    </>
  );
}
