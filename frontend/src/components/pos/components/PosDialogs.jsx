"use client";
import { format } from "@/lib/date-utils";
import { startOfMonth, startOfDay, endOfDay, startOfWeek, endOfWeek, endOfMonth, startOfYear, endOfYear, subYears } from "date-fns";

import { memo, useState, useMemo, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogClose,
} from "@/components/ui/dialog";
import {
  Table, TableBody, TableCell, TableHead,
  TableHeader, TableRow,
} from "@/components/ui/table";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import {
  History, AlertTriangle, UserPlus, FileText, ChevronRight, Calculator as CalcIcon,
  XCircle, RotateCcw, PackageSearch, PenLine, CreditCard,
  Package, Archive, List, Loader2, Trash2, Printer, Search, Plus, Truck, X, XIcon,
  CalendarDays, Calendar as CalendarIcon, ChevronDown, Check, Ticket, CheckCircle2, Building2, UserCheck
} from "lucide-react";
import clsx from "clsx";
import { getImageUrl } from "@/lib/utils";
import { ItemThumbnail } from "@/components/common/ItemThumbnail";
import { db } from "@/lib/indexedDB/db";
import { getLowStockThreshold } from "@/lib/stock-threshold";
import { useTranslation } from "@/hooks/useTranslation";
import { useSettingsStore } from "@/store/useSettingsStore";
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import SalesReturnDialog from "../SalesReturnDialog";
import SaleDetailSheet from "../SaleDetailSheet";
import { AnimatedCounter } from "@/components/ui/animated-counter";

// Helper: read currency from org settings, fallback to LKR
const getCurrency = () => {
  const state = useSettingsStore.getState();
  return state.general?.localization?.currency || 'LKR';
};

const getCurrencySymbol = () => {
  const currencyCode = getCurrency();
  const _currencies = [
      { code: "LKR", symbol: "Rs" }, { code: "USD", symbol: "$" },
      { code: "EUR", symbol: "€" }, { code: "GBP", symbol: "£" },
      { code: "INR", symbol: "₹" }, { code: "QAR", symbol: "QR" },
      { code: "SAR", symbol: "SR" },
  ];
  return _currencies.find(c => c.code === currencyCode)?.symbol || currencyCode;
};


// ─── Reusable Sale Item HoverCard ────────────────────────────────────────────
const SaleItemsHoverCard = memo(({ sale, accentClass }) => {
  const { t } = useTranslation();
  return (
    <HoverCard openDelay={100} closeDelay={100}>
      <HoverCardTrigger asChild>
        <div className="flex flex-col gap-0.5 cursor-pointer group/items">
          <Badge variant="secondary" className={`w-fit text-[10px] h-5 px-1.5 mb-1 border-none group-hover/items:text-white transition-colors ${accentClass}`}>
            {sale.items?.length || 0} {t("pos.items")}
          </Badge>
          <div className="max-w-[400px]">
            <p className="text-[11px] text-muted-foreground truncate">
              {sale.items?.map((item) => `${item.product?.name} (${parseFloat(item.quantity).toFixed(0)})`).join(", ")}
            </p>
          </div>
        </div>
      </HoverCardTrigger>
      <HoverCardContent className="w-96 p-0 overflow-hidden border-border/50 shadow-2xl animate-in zoom-in-95 duration-200" side="right" align="start">
        <div className="bg-muted/80 backdrop-blur-sm p-4 text-foreground border-b border-border/50">
          <div className="flex justify-between items-center mb-1">
            <h4 className="text-sm font-bold opacity-70">{t("pos.sale_items")}</h4>
            <Badge>{sale.items?.length || 0} {t("pos.products")}</Badge>
          </div>
          <p className="text-[10px] opacity-50 font-mono">{sale.invoice_number}</p>
        </div>
        <div className="p-2 bg-card max-h-[400px] overflow-y-auto">
          <Table>
            <TableHeader className="bg-muted/30">
              <TableRow className="hover:bg-transparent border-none">
                <TableHead className="h-8 w-12" />
                <TableHead className="h-8 text-[10px] font-bold text-muted-foreground">{t("pos.product_col")}</TableHead>
                <TableHead className="h-8 text-[10px] font-bold text-muted-foreground text-center">{t("pos.qty_col")}</TableHead>
                <TableHead className="h-8 text-[10px] font-bold text-muted-foreground text-right">{t("pos.price_col")}</TableHead>
                <TableHead className="h-8 text-[10px] font-bold text-muted-foreground text-right">{t("pos.total_col")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sale.items?.map((item, idx) => (
                <TableRow key={idx} className="border-border/30 hover:bg-muted/30 transition-colors group/item">
                  <TableCell className="py-2 px-2">
                    <ItemThumbnail item={item} className="h-10 w-10 rounded-md" />
                  </TableCell>
                  <TableCell className="py-2 text-xs font-medium text-foreground">
                    <div className="flex flex-col">
                      <span>{item.product?.name}</span>
                      {item.variant?.name && <span className="text-[9px] text-muted-foreground">{item.variant.name}</span>}
                    </div>
                  </TableCell>
                  <TableCell className="py-2 text-xs text-center text-muted-foreground">{parseFloat(item.quantity || 0).toFixed(0)}</TableCell>
                  <TableCell className="py-2 text-xs text-right text-muted-foreground">{parseFloat(item.unit_price || item.price || 0).toLocaleString()}</TableCell>
                  <TableCell className="py-2 text-xs text-right font-bold text-foreground">
                    {(parseFloat(item.unit_price || item.price || 0) * parseFloat(item.quantity || 0)).toLocaleString()}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        <div className="p-4 bg-muted/30 border-t border-border/30 flex justify-between items-center">
          <span className="text-xs font-bold text-muted-foreground">{t("pos.payable_amount_col")}</span>
          <span className="text-lg font-black text-emerald-500">
            LKR {parseFloat(sale.payable_amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}
          </span>
        </div>
      </HoverCardContent>
    </HoverCard>
  );
});
SaleItemsHoverCard.displayName = "SaleItemsHoverCard";

// Helper to parse terminal from notes string "[Held Sale] [Terminal: Name]"
const parseTerminal = (notes) => {
  if (!notes) return "N/A";
  const match = notes.match(/\[Terminal: (.*?)\]/);
  return match ? match[1] : "N/A";
};

// ─── Hold List Dialog ────────────────────────────────────────────────────────
export const HoldListDialog = memo(({ isOpen, onOpenChange, salesData, isLoadingSales, onResume, onDelete }) => {
  const { t } = useTranslation();
  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent showCloseButton={false} className="max-w-none! w-screen h-screen max-h-screen m-0 border-none rounded-none flex flex-col p-0 overflow-hidden shadow-none bg-[#f1f2f4] dark:bg-[#0f0f11] translate-y-[-50%]! translate-x-[-50%]!">
        <div className="px-6 py-4 flex items-center justify-between border-b border-[#e1e3e5] dark:border-[#2a2b2e] bg-white dark:bg-[#1a1b1e]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-950/70 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-800/80 flex items-center justify-center shrink-0">
              <Archive className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-gray-900 dark:text-slate-100 leading-tight">
                  {t("pos.held_sales_title")}
                </h2>
                <Badge variant="outline" className="h-5 px-2 bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300 border-amber-200 dark:border-amber-800 text-[10px] font-semibold">
                  {salesData?.length || 0} held
                </Badge>
              </div>
              <p className="text-xs text-gray-500 dark:text-slate-400 mt-0.5">{t("pos.held_sales_desc")}</p>
            </div>
          </div>

          {/* Maximized Close Button without hover scale/rotate */}
          <DialogClose asChild>
            <button
              type="button"
              className="h-10 w-10 rounded-xl bg-gray-100 dark:bg-[#2e3035] border border-gray-300 dark:border-[#2e3035] hover:bg-rose-100 dark:hover:bg-rose-950 hover:border-rose-300 dark:hover:border-rose-800 text-gray-700 dark:text-slate-200 hover:text-rose-600 dark:hover:text-rose-400 flex items-center justify-center transition-colors cursor-pointer"
              title="Close (Esc)"
            >
              <X className="h-5 w-5" />
              <span className="sr-only">Close</span>
            </button>
          </DialogClose>
        </div>
        <div className="flex-1 overflow-y-auto custom-scrollbar bg-[#f1f2f4] dark:bg-[#0f0f11]">
          {isLoadingSales ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="h-10 w-10 animate-spin text-emerald-500" />
            </div>
          ) : salesData.length > 0 ? (
            <Table>
              <TableHeader className="bg-muted/30 sticky top-0 z-10">
                <TableRow className="hover:bg-transparent border-none">
                  <TableHead className="w-[140px] px-4 py-2 font-bold text-[10px] text-foreground">{t("pos.invoice_no_col")}</TableHead>
                  <TableHead className="w-[150px] px-4 py-2 font-bold text-[10px] text-foreground">{t("pos.date_time_col")}</TableHead>
                  <TableHead className="px-4 py-2 font-bold text-[10px] text-foreground">{t("pos.customer_col")}</TableHead>
                  <TableHead className="px-4 py-2 font-bold text-[10px] text-foreground">{t("pos.terminal_col")}</TableHead>
                  <TableHead className="px-4 py-2 font-bold text-[10px] text-foreground">{t("pos.held_by_col")}</TableHead>
                  <TableHead className="px-4 py-2 font-bold text-[10px] text-foreground">{t("pos.items_col")}</TableHead>
                  <TableHead className="px-4 py-2 text-right font-bold text-[10px] text-foreground">{t("pos.total_col")}</TableHead>
                  <TableHead className="px-4 py-2 text-center font-bold text-[10px] text-foreground">{t("pos.actions_col")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {salesData.map((sale) => (
                  <TableRow key={sale.id} className="group hover:bg-emerald-500/5 transition-colors border-border/30">
                    <TableCell className="px-4 py-2 font-mono font-bold text-[11px] text-emerald-500">{sale.invoice_number}</TableCell>
                    <TableCell className="px-4 py-2 text-muted-foreground text-[10px]">{format(new Date(sale.created_at), 'MMM dd, yyyy hh:mm a')}</TableCell>
                    <TableCell className="px-4 py-2">
                      <div className="flex flex-col">
                        <span className="font-bold text-[11px] text-foreground">{sale.customer?.name || sale.distributor?.name || t("pos.walk_in")}</span>
                        <span className="text-[9px] text-muted-foreground leading-none">{sale.customer?.phone || sale.distributor?.phone || t("pos.no_phone")}</span>
                      </div>
                    </TableCell>
                    <TableCell className="px-4 py-2">
                      <Badge variant="outline" className="h-4 px-1 bg-slate-50 text-slate-600 border-slate-200 text-[9px] font-bold">
                        {parseTerminal(sale.notes)}
                      </Badge>
                    </TableCell>
                    <TableCell className="px-4 py-2">
                      <span className="text-[10px] font-medium text-muted-foreground">
                        {sale.cashier?.name || (sale.sellers && sale.sellers[0]?.name) || t("pos.system")}
                      </span>
                    </TableCell>
                    <TableCell className="px-4 py-2">
                      <SaleItemsHoverCard sale={sale} accentClass="bg-emerald-500/10 text-emerald-500 group-hover/items:bg-emerald-600" />
                    </TableCell>
                    <TableCell className="px-4 py-2 text-right">
                      <span className="font-bold text-[11px] text-foreground">{getCurrency()} {parseFloat(sale.payable_amount).toFixed(2)}</span>
                    </TableCell>
                    <TableCell className="px-4 py-2 text-center">
                      <div className="flex justify-center gap-1.5">
                        <Button size="sm" variant="ghost"
                          className="h-7 w-7 p-0 text-red-500 hover:text-red-600 hover:bg-red-50 opacity-0 group-hover:opacity-100 transition-opacity"
                          onClick={() => onDelete(sale.id)} title={t("pos.delete_draft")}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                        <Button size="sm" className="h-7 bg-emerald-600 hover:bg-emerald-700 font-bold px-3 text-[10px]"
                          onClick={() => onResume(sale)}>
                          {t("pos.resume")}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <div className="flex flex-col items-center justify-center py-24 text-muted-foreground">
              <Archive className="h-20 w-20 mb-4 opacity-10" />
              <p className="text-xl font-medium">{t("pos.no_held_sales")}</p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
});
HoldListDialog.displayName = "HoldListDialog";

// ─── Sale List Dialog ────────────────────────────────────────────────────────
export const SaleListDialog = memo(({
  isOpen, onOpenChange, salesData, isLoadingSales,
  setPrintableSale, setSelectedReturnSale, setIsReturnDialogOpen,
  searchSales, onSelectSaleDetail
}) => {
  const { t } = useTranslation();
  const [filterState, setFilterState] = useState({
    search: "",
    sortKey: "created_at",
    sortDir: "desc",
    date: "all",
    isFilteredByProduct: false
  });
  const [dateRange, setDateRange] = useState({ from: null, to: null });
  const [dateOpen, setDateOpen] = useState(false);
  const [localSales, setLocalSales] = useState([]);
  const [pendingLocalSales, setPendingLocalSales] = useState([]);

  const handleDatePresetClick = (preset) => {
    let from, to;
    const now = new Date();

    switch (preset) {
      case "today":
        from = startOfDay(now);
        to = endOfDay(now);
        break;
      case "yesterday": {
        const y = new Date(now.getTime() - 86400000);
        from = startOfDay(y);
        to = endOfDay(y);
        break;
      }
      case "week":
        from = startOfWeek(now, { weekStartsOn: 1 });
        to = endOfWeek(now, { weekStartsOn: 1 });
        break;
      case "month":
        from = startOfMonth(now);
        to = endOfMonth(now);
        break;
      case "year":
        from = startOfYear(now);
        to = endOfYear(now);
        break;
      case "lastYear":
        from = startOfYear(subYears(now, 1));
        to = endOfYear(subYears(now, 1));
        break;
      case "all":
        from = null;
        to = null;
        break;
      default:
        return;
    }

    setDateRange({ from, to });
    setFilterState(prev => ({ ...prev, date: preset }));
    setDateOpen(false);
  };

  // Fetch real offline pending sales from IndexedDB
  useEffect(() => {
    if (!isOpen) return;
    const fetchPending = async () => {
      try {
        const pending = await db.pendingSales.toArray();
        console.log(`[F7 List] Found ${pending.length} offline sales in DB:`, pending);

        // Format them to look like regular sales for the UI
        const formatted = pending.map(s => {
          const data = s.saleData || {};
          return {
            ...data,
            id: `pending-${s.id}`,
            created_at: s.createdAt || new Date().toISOString(),
            invoice_number: s.invoice_no || "LOCAL-PENDING",
            isOffline: true,
            syncStatus: s.status === 'failed' ? 'error' : s.status,
            syncError: s.error,
            payment_status: (s.status === 'error' || s.status === 'failed') ? "Sync Error" : "Pending Sync",
            // Ensure nested objects exist for the UI to render without crashing
            customer: data.customer_id ? { name: "Customer #" + data.customer_id } : { name: t("pos.walk_in") },
            items: data.items || []
          };
        });
        setPendingLocalSales(formatted);
      } catch (e) {
        console.error("Failed to load offline sales for list", e);
      }
    };
    fetchPending();
  }, [isOpen, t]);

  useEffect(() => {
    if (salesData) setLocalSales(salesData);
  }, [salesData]);

  const filteredAndSortedSales = useMemo(() => {
    let result = [...(pendingLocalSales || []), ...(localSales || [])];

    // Filter by Date (Custom Range or Preset)
    if (dateRange?.from || dateRange?.to) {
      result = result.filter(s => {
        if (s.isOffline) return true;
        const sTime = new Date(s.created_at).getTime();
        const fromTime = dateRange.from ? startOfDay(new Date(dateRange.from)).getTime() : null;
        const toTime = dateRange.to ? endOfDay(new Date(dateRange.to)).getTime() : null;

        if (fromTime && sTime < fromTime) return false;
        if (toTime && sTime > toTime) return false;
        return true;
      });
    } else if (filterState.date !== "all") {
      const now = new Date();
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
      const yesterday = today - 86400000;
      const sevenDays = today - 86400000 * 7;

      result = result.filter(s => {
        if (s.isOffline) return true;
        const sTime = new Date(s.created_at).getTime();
        if (filterState.date === "today") return sTime >= today;
        if (filterState.date === "yesterday") return sTime >= yesterday && sTime < today;
        if (filterState.date === "7days" || filterState.date === "week") return sTime >= sevenDays;
        return true;
      });
    }

    // Filter by Search Text
    if (filterState.search) {
      const q = filterState.search.toLowerCase();
      result = result.filter(s =>
        s.invoice_number?.toLowerCase().includes(q) ||
        s.customer?.name?.toLowerCase().includes(q) ||
        s.customer?.phone?.toLowerCase().includes(q) ||
        s.distributor?.name?.toLowerCase().includes(q) ||
        s.distributor?.phone?.toLowerCase().includes(q)
      );
    }

    // Sort
    result.sort((a, b) => {
      let aVal = a[filterState.sortKey];
      let bVal = b[filterState.sortKey];
      if (filterState.sortKey === "total") {
        aVal = parseFloat(a.payable_amount);
        bVal = parseFloat(b.payable_amount);
      }
      if (aVal < bVal) return filterState.sortDir === "asc" ? -1 : 1;
      if (aVal > bVal) return filterState.sortDir === "asc" ? 1 : -1;
      return 0;
    });

    return result;
  }, [localSales, pendingLocalSales, filterState, dateRange]);

  const toggleSort = (key) => {
    setFilterState(prev => ({
      ...prev,
      sortKey: key,
      sortDir: prev.sortKey === key && prev.sortDir === "desc" ? "asc" : "desc"
    }));
  };

  // -- Barcode Scanning logic within the Dialog --
  const barcodeBuffer = useRef("");
  const lastKeyTime = useRef(0);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = async (e) => {
      const now = Date.now();
      const diff = now - lastKeyTime.current;
      lastKeyTime.current = now;

      // Handle Enter (end of scan)
      if (e.key === "Enter") {
        const code = barcodeBuffer.current;
        barcodeBuffer.current = "";

        if (code.startsWith("INV") || code.length >= 10 && code.includes("-")) {
          // It's likely an invoice number
          const sales = await searchSales(code);
          if (sales.length > 0) {
            setSelectedReturnSale(sales[0]);
            setIsReturnDialogOpen(true);
            onOpenChange(false);
          }
        } else if (code.length >= 4) {
          // It's likely a product barcode - search for sales containing this product
          const sales = await searchSales(code);
          if (sales.length > 0) {
            setLocalSales(sales);
            setFilterState(prev => ({ ...prev, isFilteredByProduct: true }));
          } else {
            setLocalSales([]);
            setFilterState(prev => ({ ...prev, isFilteredByProduct: true }));
          }
        }
        return;
      }

      // Buffer fast keystrokes (scanners)
      if (diff < 50 && e.key.length === 1) {
        barcodeBuffer.current += e.key;
      } else {
        barcodeBuffer.current = e.key.length === 1 ? e.key : "";
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, searchSales, setSelectedReturnSale, setIsReturnDialogOpen, onOpenChange]);

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent showCloseButton={false} className="max-w-none! w-screen h-screen max-h-screen m-0 border-none rounded-none flex flex-col p-0 overflow-hidden shadow-none bg-[#f1f2f4] dark:bg-[#0f0f11] translate-y-[-50%]! translate-x-[-50%]!">
        {/* Top Header */}
        <div className="px-6 py-4 flex items-center justify-between border-b border-[#e1e3e5] dark:border-[#2a2b2e] bg-white dark:bg-[#1a1b1e]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950/70 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/80 flex items-center justify-center shrink-0">
              <List className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-gray-900 dark:text-slate-100 leading-tight">
                  {t("pos.recent_completed_sales_title")}
                </h2>
                <Badge variant="outline" className="h-5 px-2 bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800 text-[10px] font-semibold">
                  {filteredAndSortedSales.length} {filteredAndSortedSales.length === 1 ? 'sale' : 'sales'}
                </Badge>
              </div>
              <p className="text-xs text-gray-500 dark:text-slate-400 mt-0.5">
                {t("pos.recent_completed_sales_desc")} — Scan receipt barcode to initiate return instantly.
              </p>
            </div>
          </div>

          {/* Maximized Close Button without hover scale/rotate */}
          <DialogClose asChild>
            <button
              type="button"
              className="h-10 w-10 rounded-xl bg-gray-100 dark:bg-[#2e3035] border border-gray-300 dark:border-[#2e3035] hover:bg-rose-100 dark:hover:bg-rose-950 hover:border-rose-300 dark:hover:border-rose-800 text-gray-700 dark:text-slate-200 hover:text-rose-600 dark:hover:text-rose-400 flex items-center justify-center transition-colors cursor-pointer"
              title="Close (Esc)"
            >
              <X className="h-5 w-5" />
              <span className="sr-only">Close</span>
            </button>
          </DialogClose>
        </div>

        {/* Filter Bar */}
        <div className="px-6 py-3 bg-white dark:bg-[#1a1b1e] border-b border-[#e1e3e5] dark:border-[#2a2b2e] flex items-center gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 dark:text-[#9ca3af]" />
            <input
              type="text"
              placeholder="Search invoice number, customer name, phone..."
              className="w-full pl-10 pr-4 h-9.5 text-xs bg-gray-50 dark:bg-[#0f0f11] border border-gray-200 dark:border-[#2a2b2e] rounded-xl text-gray-900 dark:text-[#f3f4f6] placeholder:text-gray-400 dark:placeholder:text-[#6b7280] focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-colors"
              value={filterState.search}
              onChange={(e) => setFilterState(prev => ({ ...prev, search: e.target.value }))}
            />
          </div>

          {/* Advanced Date Range Selector (same as Sales by Product Report) */}
          <Popover open={dateOpen} onOpenChange={setDateOpen}>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                className="h-9.5 px-3 rounded-xl border border-gray-300 dark:border-[#2e3035] bg-gray-50 dark:bg-[#0f0f11] hover:bg-emerald-50/60 dark:hover:bg-emerald-950/40 hover:border-emerald-300 dark:hover:border-emerald-700 text-xs font-semibold text-gray-800 dark:text-slate-200 flex items-center gap-2 cursor-pointer transition-colors shadow-2xs"
              >
                <CalendarDays className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span className="truncate max-w-[200px]">
                  {filterState.date === "all" && !dateRange?.from ? (
                    "All Time"
                  ) : dateRange?.from ? (
                    dateRange.to ? (
                      `${format(dateRange.from, "LLL dd, yyyy")} - ${format(dateRange.to, "LLL dd, yyyy")}`
                    ) : (
                      format(dateRange.from, "LLL dd, yyyy")
                    )
                  ) : filterState.date === "today" ? (
                    "Today"
                  ) : filterState.date === "yesterday" ? (
                    "Yesterday"
                  ) : filterState.date === "week" || filterState.date === "7days" ? (
                    "This Week"
                  ) : filterState.date === "month" ? (
                    "This Month"
                  ) : filterState.date === "year" ? (
                    "This Year"
                  ) : (
                    "All Time"
                  )}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-gray-400 shrink-0 ml-0.5" />
              </Button>
            </PopoverTrigger>
            <PopoverContent
              className="w-auto p-0 flex flex-col md:flex-row rounded-xl border border-gray-200 dark:border-[#2e3035] bg-white dark:bg-[#1a1b1e] shadow-2xl z-50 overflow-hidden"
              align="end"
            >
              <div className="flex flex-col border-b md:border-b-0 md:border-r border-gray-200 dark:border-[#2a2b2e] p-3 space-y-1 shrink-0 w-full md:w-36 bg-gray-50/60 dark:bg-[#0f0f11]">
                <p className="text-[10px] font-bold text-gray-400 dark:text-[#9ca3af] uppercase tracking-wider px-2 py-1">
                  Shortcuts
                </p>
                {[
                  { id: "today", label: "Today" },
                  { id: "yesterday", label: "Yesterday" },
                  { id: "week", label: "This Week" },
                  { id: "month", label: "This Month" },
                  { id: "year", label: "This Year" },
                  { id: "lastYear", label: "Last Year" },
                  { id: "all", label: "All Time" },
                ].map((preset) => (
                  <Button
                    key={preset.id}
                    variant="ghost"
                    size="sm"
                    className={clsx(
                      "justify-start text-xs font-semibold h-7.5 px-2.5 rounded-lg w-full transition-colors cursor-pointer",
                      filterState.date === preset.id && !dateRange?.from
                        ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 font-bold"
                        : "hover:bg-gray-100 dark:hover:bg-[#25272c] text-gray-700 dark:text-[#d1d5db]"
                    )}
                    onClick={() => handleDatePresetClick(preset.id)}
                  >
                    {preset.label}
                  </Button>
                ))}
              </div>
              <div className="p-2 bg-white dark:bg-[#1a1b1e]">
                <Calendar
                  mode="range"
                  selected={dateRange}
                  onSelect={(val) => {
                    setDateRange(val || { from: null, to: null });
                    setFilterState(prev => ({ ...prev, date: "custom" }));
                  }}
                  numberOfMonths={2}
                />
              </div>
            </PopoverContent>
          </Popover>

          {filterState.isFilteredByProduct && (
            <button
              type="button"
              className="h-9.5 px-3 rounded-xl text-xs font-semibold border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900 flex items-center gap-1.5 transition-colors cursor-pointer"
              onClick={() => {
                setLocalSales(salesData);
                setDateRange({ from: null, to: null });
                setFilterState(prev => ({ ...prev, isFilteredByProduct: false, date: "all", search: "" }));
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" /> Clear Filter
            </button>
          )}
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto custom-scrollbar bg-[#f1f2f4] dark:bg-[#0f0f11]">
          {isLoadingSales ? (
            <div className="flex flex-col items-center justify-center py-24 text-gray-500">
              <Loader2 className="h-8 w-8 animate-spin text-emerald-600 mb-2" />
              <p className="text-xs font-medium">Loading sales history...</p>
            </div>
          ) : filteredAndSortedSales.length > 0 ? (
            <Table>
              <TableHeader className="bg-gray-100/80 dark:bg-[#2e3035]/90 sticky top-0 z-10 border-b border-gray-200 dark:border-[#2e3035]">
                <TableRow className="hover:bg-transparent border-none">
                  <TableHead className="w-44 px-5 py-3 font-bold text-xs text-gray-900 dark:text-slate-100 cursor-pointer select-none" onClick={() => toggleSort("invoice_number")}>
                    <div className="flex items-center gap-1">
                      {t("pos.invoice_no_col")} {filterState.sortKey === "invoice_number" && (filterState.sortDir === "asc" ? "↑" : "↓")}
                    </div>
                  </TableHead>
                  <TableHead className="w-48 px-5 py-3 font-bold text-xs text-gray-900 dark:text-slate-100 cursor-pointer select-none" onClick={() => toggleSort("created_at")}>
                    <div className="flex items-center gap-1">
                      {t("pos.date_time_col")} {filterState.sortKey === "created_at" && (filterState.sortDir === "asc" ? "↑" : "↓")}
                    </div>
                  </TableHead>
                  <TableHead className="px-5 py-3 font-bold text-xs text-gray-900 dark:text-slate-100">{t("pos.customer_col")}</TableHead>
                  <TableHead className="px-5 py-3 font-bold text-xs text-gray-900 dark:text-slate-100 text-center">{t("pos.items_col")}</TableHead>
                  <TableHead className="px-5 py-3 text-right font-bold text-xs text-gray-900 dark:text-slate-100 cursor-pointer select-none" onClick={() => toggleSort("total")}>
                    <div className="flex items-center justify-end gap-1">
                      {t("pos.total_col")} {filterState.sortKey === "total" && (filterState.sortDir === "asc" ? "↑" : "↓")}
                    </div>
                  </TableHead>
                  <TableHead className="px-5 py-3 text-center font-bold text-xs text-gray-900 dark:text-slate-100">{t("pos.status_col")}</TableHead>
                  <TableHead className="px-5 py-3 text-right font-bold text-xs text-gray-900 dark:text-slate-100">{t("pos.actions_col")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="divide-y divide-gray-100 dark:divide-slate-800">
                {filteredAndSortedSales.map((sale) => (
                  <TableRow 
                    key={sale.id} 
                    className="group hover:bg-gray-100/70 dark:hover:bg-[#25272c]/50 transition-colors cursor-pointer"
                    onClick={() => onSelectSaleDetail?.(sale)}
                  >
                    <TableCell className="px-5 py-3 font-mono font-bold text-emerald-600 dark:text-emerald-400 text-xs">{sale.invoice_number}</TableCell>
                    <TableCell className="px-5 py-3 text-gray-500 dark:text-slate-400 text-xs">{format(new Date(sale.created_at), 'MMM dd, yyyy · hh:mm a')}</TableCell>
                    <TableCell className="px-5 py-3">
                      <div className="flex flex-col">
                        <span className="font-semibold text-gray-900 dark:text-slate-100 text-xs">{sale.customer?.name || sale.distributor?.name || t("pos.walk_in")}</span>
                        <span className="text-[11px] text-gray-400 dark:text-slate-500">{sale.customer?.phone || sale.distributor?.phone || t("pos.no_phone")}</span>
                      </div>
                    </TableCell>
                    <TableCell className="px-5 py-3 text-center">
                      <SaleItemsHoverCard sale={sale} accentClass="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 group-hover/items:bg-emerald-600 group-hover/items:text-white text-xs px-2.5 py-1" />
                    </TableCell>
                    <TableCell className="px-5 py-3 text-right">
                      <span className="font-bold text-gray-900 dark:text-slate-100 text-sm">{getCurrency()} {parseFloat(sale.payable_amount).toFixed(2)}</span>
                    </TableCell>
                    <TableCell className="px-5 py-3 text-center">
                      {sale.isOffline ? (
                        <Badge
                          variant="outline"
                          className={clsx(
                            "px-2.5 py-0.5 border-none text-[10px] font-bold animate-pulse cursor-help rounded-md",
                            sale.syncStatus === 'failed' ? "bg-red-500 text-white" : "bg-amber-500 text-white"
                          )}
                          title={sale.syncError ? `Sync Failed: ${sale.syncError}` : "Waiting for internet to sync..."}
                        >
                          {sale.syncStatus === 'failed' ? "ERROR" : "LOCAL"}
                        </Badge>
                      ) : sale.status === 'draft' ? (
                        <Badge variant="outline" className="px-2.5 py-0.5 bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800 text-[10px] font-bold rounded-md">
                          HELD
                        </Badge>
                      ) : (
                        <div className="flex flex-col items-center gap-1">
                          {sale.returns?.length > 0 && (
                            <Badge variant="outline" className="px-2 py-0.5 bg-orange-50 dark:bg-orange-950 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-800 text-[10px] font-bold rounded-md">
                              RETURNED
                            </Badge>
                          )}
                          <Badge variant="outline" className="px-2.5 py-0.5 bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800 text-[10px] font-semibold uppercase rounded-md">
                            {sale.payment_status}
                          </Badge>
                          {sale.payment_method && (
                            <span className="text-[10px] text-gray-400 dark:text-slate-500 uppercase font-medium">
                              {sale.payment_method}
                            </span>
                          )}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="px-5 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="flex justify-end gap-1.5">
                        {sale.isOffline && (
                          <button
                            type="button"
                            className="h-8 w-8 rounded-lg text-rose-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/60 border border-transparent hover:border-rose-200 dark:hover:border-rose-800 flex items-center justify-center transition-all cursor-pointer"
                            onClick={async () => {
                              if (confirm("Delete this offline sale? It will not be synced to the cloud.")) {
                                await db.pendingSales.delete(parseInt(sale.id.replace('pending-', '')));
                                window.location.reload();
                              }
                            }}
                            title="Delete Offline Sale"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          className="h-8 px-2.5 rounded-lg text-gray-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-gray-100 dark:hover:bg-[#25272c] border border-gray-200 dark:border-[#2a2b2e] flex items-center gap-1 text-xs font-semibold transition-all cursor-pointer shadow-2xs"
                          onClick={() => onSelectSaleDetail?.(sale)}
                          title="View Details"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          Details
                        </button>
                        <button
                          type="button"
                          className="h-8 px-2.5 rounded-lg text-gray-600 dark:text-slate-300 hover:text-orange-600 dark:hover:text-orange-400 hover:bg-orange-50 dark:hover:bg-orange-950/60 border border-gray-200 dark:border-[#2a2b2e] hover:border-orange-200 dark:hover:border-orange-800 flex items-center gap-1 text-xs font-semibold transition-all cursor-pointer shadow-2xs"
                          onClick={() => { setSelectedReturnSale(sale); setIsReturnDialogOpen(true); }}
                          title={t("pos.sales_return")}
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Return
                        </button>
                        <button
                          type="button"
                          className="h-8 px-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900 border border-emerald-200 dark:border-emerald-800 flex items-center gap-1 text-xs font-semibold transition-all cursor-pointer shadow-2xs"
                          onClick={() => setPrintableSale(sale)}
                          title={t("pos.reprint_invoice")}
                        >
                          <Printer className="h-3.5 w-3.5" />
                          Print
                        </button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <div className="flex flex-col items-center justify-center py-24 text-gray-400">
              <List className="h-14 w-14 mb-3 opacity-20" />
              <p className="text-base font-semibold text-gray-700 dark:text-slate-300">{t("pos.no_completed_sales")}</p>
              <p className="text-xs text-gray-400 dark:text-slate-500 mt-1">No completed transactions match your current search or date filter.</p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
});
SaleListDialog.displayName = "SaleListDialog";

export const StockCheckDialog = memo(({
  isOpen, onOpenChange, stockData, isLoadingStock,
  stockSearch, setStockSearch, selectedBranch, onAddToCart,
}) => {
  const { t } = useTranslation();
  // Global fallback (Settings > General > Inventory) for variants without a threshold
  const globalThreshold = useSettingsStore((s) => s.general?.inventory?.default_low_stock_threshold);

  const groupedData = useMemo(() => {
    const groups = {};
    stockData.forEach(item => {
      // Use productId if available, otherwise fallback to id (for simple products)
      const pId = item.productId || item.id;
      const baseName = item.name.includes(" - ") ? item.name.split(" - ")[0] : item.name;

      if (!groups[pId]) {
        groups[pId] = {
          id: pId,
          name: baseName,
          variants: []
        };
      }
      groups[pId].variants.push(item);
    });
    return Object.values(groups);
  }, [stockData]);

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-none! w-screen h-dvh max-h-screen m-0 border-none rounded-none flex flex-col p-0 overflow-hidden translate-y-[-50%]! translate-x-[-50%]!">
        <DialogHeader className="p-5 pb-4 border-b border-border/50 bg-muted/10">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-md bg-emerald-600/10 flex items-center justify-center border border-emerald-600/20">
              <PackageSearch className="h-5 w-5 text-emerald-600" />
            </div>
            <div>
              <DialogTitle className="text-lg font-bold text-foreground uppercase tracking-tight">
                {t("pos.check_stock_title")}
              </DialogTitle>
              <DialogDescription className="text-xs font-medium text-muted-foreground mt-0.5">
                {t("pos.check_stock_desc")}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="px-5 py-3 border-b border-border/50 bg-background shrink-0">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder={t("pos.search_placeholder")}
              className="pl-9 h-10 text-sm font-medium bg-background border-border/60 rounded-md focus:ring-1 focus:ring-emerald-500/50 shadow-sm"
              autoFocus
              value={stockSearch}
              onChange={(e) => setStockSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar p-5 bg-muted/5">
          {isLoadingStock ? (
            <div className="flex flex-col items-center justify-center py-20 gap-4">
              <Loader2 className="h-8 w-8 animate-spin text-emerald-600" />
              <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest">{t("common.loading")}</p>
            </div>
          ) : groupedData.length > 0 ? (
            <div className="space-y-4">
              {groupedData.map((product) => (
                <div key={product.id} className="bg-card rounded-md border border-border shadow-xs overflow-hidden">
                  {/* Product Header */}
                  <div className="px-4 py-2 bg-slate-100 dark:bg-[#1a1b1e] border-b border-border flex items-center gap-2">
                    <Package className="h-4 w-4 text-slate-500" />
                    <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 uppercase tracking-tight">{product.name}</h3>
                  </div>

                  {/* Variants List (Table-like structure) */}
                  <div className="divide-y divide-border">
                    {product.variants.map((v) => {
                      const variantLabel = v.name.includes(" - ") ? v.name.split(" - ")[1] : "Standard";
                      const isDefault = variantLabel.toLowerCase() === "default" || variantLabel.toLowerCase() === "standard";

                      return (
                        <div key={v.id} className="flex flex-col md:flex-row md:items-center px-4 py-3 hover:bg-muted/30 transition-colors gap-4">
                          {/* Variant & SKU */}
                          <div className="flex flex-col min-w-[200px] shrink-0">
                            <span className="text-sm font-bold text-foreground uppercase">
                              {isDefault ? "Standard" : variantLabel}
                            </span>
                            <span className="text-[11px] font-mono font-medium text-slate-500 mt-0.5">
                              {v.barcode || v.sku || "NO BARCODE"}
                            </span>
                          </div>

                          {/* Stock Levels */}
                          <div className="flex-1 flex flex-wrap items-center gap-2">
                            {v.stocks && v.stocks.length > 0 ? v.stocks.map((s, idx) => {
                              const qty = parseFloat(s.quantity);
                              const threshold = getLowStockThreshold(v.low_stock_threshold, globalThreshold);
                              const isLow = qty <= threshold && qty > 0;
                              const isOut = qty <= 0;

                              return (
                                <div key={idx} className={clsx(
                                  "flex items-center border rounded-lg px-2 py-1 gap-2",
                                  !isOut && !isLow ? "bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/20"
                                    : isLow ? "bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/20"
                                      : "bg-red-50 dark:bg-red-500/10 border-red-200 dark:border-red-500/20"
                                )}>
                                  <span className={clsx(
                                    "text-[10px] font-bold uppercase tracking-tight truncate max-w-[90px]",
                                    !isOut && !isLow ? "text-emerald-700 dark:text-emerald-400"
                                      : isLow ? "text-amber-700 dark:text-amber-400"
                                        : "text-red-700 dark:text-red-400"
                                  )} title={s.branch}>
                                    {s.branch}
                                  </span>
                                  <div className={clsx("w-px h-3",
                                    !isOut && !isLow ? "bg-emerald-200 dark:bg-emerald-500/30"
                                      : isLow ? "bg-amber-200 dark:bg-amber-500/30"
                                        : "bg-red-200 dark:bg-red-500/30"
                                  )} />
                                  <span className={clsx(
                                    "text-xs font-black font-mono",
                                    !isOut && !isLow ? "text-emerald-700 dark:text-emerald-400"
                                      : isLow ? "text-amber-700 dark:text-amber-400"
                                        : "text-red-700 dark:text-red-400"
                                  )}>
                                    {(qty || 0).toFixed(0)}
                                  </span>
                                </div>
                              );
                            }) : (
                              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">{t("pos.no_stock_records")}</span>
                            )}
                          </div>

                          {/* Price & Action */}
                          <div className="flex items-center justify-between md:justify-end gap-6 shrink-0 md:min-w-[200px]">
                            <span className="text-sm font-black text-foreground font-mono">
                              {getCurrency()} {(v.retailPrice || 0).toFixed(2)}
                            </span>
                            <Button
                              onClick={() => { onAddToCart(v); onOpenChange(false); }}
                              size="sm"
                              className="h-8 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs"
                            >
                              <Plus className="h-3.5 w-3.5 mr-1.5" /> Add
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          ) : stockSearch.length >= 2 ? (
            <div className="flex flex-col items-center justify-center py-12 text-muted-foreground bg-muted/5 rounded-2xl border border-dashed border-border/30 mt-2">
              <p className="text-[10px] font-medium uppercase opacity-40">{t("pos.no_results_for")} &ldquo;{stockSearch}&rdquo;</p>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
              <PackageSearch className="h-16 w-16 opacity-5 mb-4" />
              <p className="text-xs font-medium text-foreground uppercase mb-1">{t("pos.search_availability_title")}</p>
              <p className="text-[10px] font-medium opacity-50 max-w-[200px] text-center leading-relaxed">
                {t("pos.search_availability_desc")}
              </p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
});
StockCheckDialog.displayName = "StockCheckDialog";



// ─── Return + SaleDetail + VariantSelector (thin wrappers) ───────────────────
export const ReturnDialogWrapper = memo(({ isOpen, onOpenChange, sale, onSuccess }) => {
  if (!sale) return null;
  return <SalesReturnDialog open={isOpen} onOpenChange={onOpenChange} sale={sale} onSuccess={onSuccess} />;
});
ReturnDialogWrapper.displayName = "ReturnDialogWrapper";

export const SaleDetailWrapper = memo(({ isOpen, onOpenChange, sale, onReprint }) => (
  <SaleDetailSheet isOpen={isOpen} onOpenChange={onOpenChange} sale={sale} onReprint={onReprint} />
));
SaleDetailWrapper.displayName = "SaleDetailWrapper";

// ─── VariantSelectorDialog ────────────────────────────────────────────────────
export const VariantSelectorDialog = memo(({ isOpen, onOpenChange, product, onSelect }) => {
  const { t } = useTranslation();
  if (!product) return null;
  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl p-0 overflow-hidden bg-card border-border shadow-2xl rounded-3xl">
        <DialogHeader className="p-4 pb-2">
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 rounded-xl bg-emerald-500/10 flex items-center justify-center overflow-hidden border border-emerald-500/20">
              {getImageUrl(product.image) ? <img src={getImageUrl(product.image)} alt={product.name} className="h-full w-full object-cover" /> : <PackageSearch className="h-6 w-6 text-emerald-500" />}
            </div>
            <div>
              <DialogTitle className="text-lg font-medium">{product.name}</DialogTitle>
              <DialogDescription className="text-[10px] mt-0.5">{t("pos.select_variant")}</DialogDescription>
            </div>
          </div>
        </DialogHeader>
        <Separator className="bg-border/50" />
        <ScrollArea className="max-h-[50vh]">
          <div className="p-4 space-y-2">
            {product.variants?.map((v) => (
              <div key={v.id}
                className="group flex items-center justify-between p-3 rounded-xl bg-muted/20 border border-transparent hover:border-emerald-500/30 hover:bg-emerald-500/5 transition-all cursor-pointer"
                onClick={() => {
                  onOpenChange(false); // Close first to prevent overriding activeDialog set by handleAddToCart
                  onSelect({
                    variantId: v.id, productId: v.productId, barcode: v.barcode,
                    name: v.fullName, size: v.variantName, unit: v.unit,
                    retailPrice: v.retailPrice, mrpPrice: v.mrpPrice, wholesalePrice: v.wholesalePrice,
                    price: v.retailPrice, stock: v.stock, batches: v.batches
                  });
                }}>
                <div className="flex flex-col">
                  <span className="text-sm font-medium group-hover:text-emerald-700 transition-colors uppercase tracking-tight">{v.variantName}</span>
                  <span className="text-[9px] text-muted-foreground font-mono mt-0.5">{v.barcode || "N/A"}</span>
                </div>
                <div className="flex items-center gap-3 text-right">
                  <div className="flex flex-col">
                    <p className="text-base font-black text-emerald-600">{getCurrency()} {v.retailPrice.toFixed(2)}</p>
                    {v.mrpPrice > v.retailPrice && (
                      <p className="text-[9px] text-muted-foreground line-through decoration-red-500/50">MRP: {v.mrpPrice.toFixed(2)}</p>
                    )}
                  </div>
                  <div className="h-8 w-8 rounded-full bg-emerald-500/10 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all scale-75 group-hover:scale-100">
                    <Plus className="h-4 w-4 text-emerald-600" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </ScrollArea>
        <div className="p-4 bg-muted/10 border-t border-border/40 text-center">
          <Button variant="ghost" onClick={() => onOpenChange(false)} className="text-xs font-bold text-muted-foreground hover:text-foreground">{t("common.cancel")}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
});
VariantSelectorDialog.displayName = "VariantSelectorDialog";
import { CustomerSelector } from "./CustomerSelector";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const formatPaymentMethodLabel = (method) => {
  if (method === "exchange_slip") return "Exchange Slip";
  if (method === "koko") return "KoKo / Other";
  if (method === "qr") return "QR";
  return String(method || "")
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
};

const SLIP_STATUS_META = {
  open: {
    label: "Open",
    badgeClass: "bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/80 dark:text-emerald-200 dark:border-emerald-700",
    spendable: true,
  },
  partially_redeemed: {
    label: "Partially used",
    badgeClass: "bg-sky-100 text-sky-800 border-sky-300 dark:bg-sky-950/80 dark:text-sky-200 dark:border-sky-700",
    spendable: true,
  },
  redeemed: {
    label: "Fully used",
    badgeClass: "bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-950/80 dark:text-rose-200 dark:border-rose-700",
    spendable: false,
  },
  expired: {
    label: "Expired",
    badgeClass: "bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-950/80 dark:text-rose-200 dark:border-rose-700",
    spendable: false,
  },
  cancelled: {
    label: "Cancelled",
    badgeClass: "bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-950/80 dark:text-rose-200 dark:border-rose-700",
    spendable: false,
  },
};

const ExchangeSlipPanel = memo(({
  exchangePayments,
  slipLookups,
  slipLookupState,
  slipLookupErrors,
  slipInputRefs,
  onUpdatePayment,
  onLookupSlip,
  allCustomers,
  selectedCustomer,
  onSelectCustomer,
  currencySymbol,
  netAmountToPay,
  payments,
}) => {
  return (
    <div className="space-y-4">
      {exchangePayments.map((p, idx) => {
        const slip = slipLookups[p.id];
        const lookupStatus = slipLookupState[p.id];
        const lookupError = slipLookupErrors[p.id];
        const slipBalance = slip ? parseFloat(slip.balance || 0) : 0;
        const appliedAmount = parseFloat(p.amount) || 0;
        const statusMeta = slip ? (SLIP_STATUS_META[slip.status] || SLIP_STATUS_META.open) : null;
        const isSpendable = Boolean(slip && statusMeta?.spendable && slipBalance > 0);
        const isOverLimit = Boolean(slip && appliedAmount > slipBalance + 0.001);
        const leftOnSlip = Math.max(0, slipBalance - appliedAmount);

        const otherPaid = payments
          .filter((row) => row.id !== p.id)
          .reduce((sum, row) => sum + (parseFloat(row.amount) || 0), 0);
        const maxNeeded = Math.max(0, netAmountToPay - otherPaid);
        const maxApplicable = Math.min(slipBalance, maxNeeded > 0 ? maxNeeded : slipBalance);

        const matchedCustomer = slip?.customer
          ? (allCustomers?.find((c) => c.id === slip.customer.id) || slip.customer)
          : null;
        const canAttachCustomer = Boolean(
          matchedCustomer && onSelectCustomer && selectedCustomer?.id !== matchedCustomer.id
        );

        return (
          <div
            key={p.id}
            className="rounded-lg border border-emerald-300 dark:border-emerald-700/70 bg-emerald-50/70 dark:bg-zinc-900 p-4 space-y-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="size-8 rounded-md bg-emerald-600/15 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 flex items-center justify-center shrink-0">
                  <Ticket className="size-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-zinc-50">
                    Exchange slip {exchangePayments.length > 1 ? `#${idx + 1}` : "verification"}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-zinc-300">
                    Scan barcode or type slip number
                  </p>
                </div>
              </div>
              {statusMeta && (
                <span className={clsx("text-xs font-medium px-2.5 py-0.5 rounded-md border", statusMeta.badgeClass)}>
                  {statusMeta.label}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Input
                  ref={(el) => {
                    if (el) slipInputRefs.current[p.id] = el;
                    else delete slipInputRefs.current[p.id];
                  }}
                  id={`slip-number-${p.id}`}
                  placeholder="EX-YYYYMMDD-0001"
                  value={p.slip_number || ""}
                  onChange={(e) => onUpdatePayment(p.id, "slip_number", e.target.value)}
                  onBlur={(e) => {
                    const val = e.target.value.trim();
                    if (val && slip?.slip_number?.toUpperCase() !== val.toUpperCase()) {
                      onLookupSlip(p.id, val);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      onLookupSlip(p.id, e.currentTarget.value);
                    }
                  }}
                  className="h-10 rounded-md text-sm font-mono font-medium bg-white dark:bg-zinc-950 border-slate-300 dark:border-zinc-700 text-slate-900 dark:text-zinc-50 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus-visible:ring-1 focus-visible:ring-emerald-500"
                />
              </div>
              <Button
                type="button"
                variant="secondary"
                disabled={!String(p.slip_number || "").trim() || lookupStatus === "loading"}
                onClick={() => onLookupSlip(p.id, p.slip_number)}
                className="h-10 px-3.5 rounded-md bg-white dark:bg-zinc-950 hover:bg-slate-100 dark:hover:bg-zinc-800 border border-slate-300 dark:border-zinc-700 text-slate-800 dark:text-zinc-100 font-medium text-xs shrink-0"
              >
                {lookupStatus === "loading" ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <>
                    <Search className="size-3.5 mr-1.5" />
                    Verify
                  </>
                )}
              </Button>
            </div>

            {lookupStatus === "loading" && (
              <div className="rounded-md bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 p-3 flex items-center gap-2.5 text-xs text-slate-700 dark:text-zinc-200">
                <Loader2 className="size-4 animate-spin text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>Checking slip balance and status...</span>
              </div>
            )}

            {lookupStatus === "error" && (
              <div className="rounded-md bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-700 p-3 flex items-start gap-2.5 text-xs text-rose-800 dark:text-rose-200">
                <AlertTriangle className="size-4 shrink-0 mt-0.5" />
                <span className="font-medium">{lookupError || "Exchange slip not found or cannot be redeemed."}</span>
              </div>
            )}

            {slip && lookupStatus !== "loading" && (
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-md bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 p-2.5">
                    <span className="text-xs font-medium text-slate-600 dark:text-zinc-300 block mb-0.5">Available</span>
                    <span className="text-sm font-semibold text-emerald-700 dark:text-emerald-300 tabular-nums">
                      {currencySymbol} {slipBalance.toFixed(2)}
                    </span>
                  </div>
                  <div className={clsx(
                    "rounded-md bg-white dark:bg-zinc-950 border p-2.5",
                    isOverLimit ? "border-rose-400 dark:border-rose-700 bg-rose-50 dark:bg-rose-950/40" : "border-slate-200 dark:border-zinc-800"
                  )}>
                    <span className="text-xs font-medium text-slate-600 dark:text-zinc-300 block mb-0.5">Using now</span>
                    <span className={clsx(
                      "text-sm font-semibold tabular-nums",
                      isOverLimit ? "text-rose-700 dark:text-rose-300" : "text-slate-900 dark:text-zinc-50"
                    )}>
                      {currencySymbol} {appliedAmount.toFixed(2)}
                    </span>
                  </div>
                  <div className="rounded-md bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 p-2.5">
                    <span className="text-xs font-medium text-slate-600 dark:text-zinc-300 block mb-0.5">Left on slip</span>
                    <span className="text-sm font-semibold text-slate-800 dark:text-zinc-100 tabular-nums">
                      {currencySymbol} {leftOnSlip.toFixed(2)}
                    </span>
                  </div>
                </div>

                {!isSpendable && (
                  <div className="rounded-md bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-700 p-2.5 flex items-center gap-2 text-xs text-rose-800 dark:text-rose-200 font-medium">
                    <XCircle className="size-4 shrink-0" />
                    <span>This slip is {statusMeta?.label?.toLowerCase()} and has no spendable balance.</span>
                  </div>
                )}

                {isSpendable && isOverLimit && (
                  <div className="rounded-md bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-700 p-2.5 flex items-center justify-between gap-2 text-xs text-rose-800 dark:text-rose-200">
                    <span className="font-medium">
                      Amount exceeds slip balance ({currencySymbol} {slipBalance.toFixed(2)}).
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => onUpdatePayment(p.id, "amount", maxApplicable.toFixed(2))}
                      className="h-7 px-2.5 rounded-md text-xs font-medium border-rose-400 dark:border-rose-600 bg-white dark:bg-zinc-950 text-rose-700 dark:text-rose-200 hover:bg-rose-100 dark:hover:bg-rose-900/50 shrink-0"
                    >
                      Use max
                    </Button>
                  </div>
                )}

                <div className="rounded-md bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 p-3 space-y-2 text-xs">
                  {slip.customer && (
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0 text-slate-800 dark:text-zinc-100">
                        <UserCheck className="size-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span className="font-medium truncate">{slip.customer.name}</span>
                        {slip.customer.phone && (
                          <span className="text-slate-500 dark:text-zinc-400 text-xs shrink-0">({slip.customer.phone})</span>
                        )}
                      </div>
                      {canAttachCustomer && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => onSelectCustomer(matchedCustomer)}
                          className="h-6 px-2 text-xs font-medium text-violet-700 dark:text-violet-300 hover:bg-violet-500/15 shrink-0"
                        >
                          Attach
                        </Button>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-zinc-300">
                    {slip.branch?.name && (
                      <span className="inline-flex items-center gap-1">
                        <Building2 className="size-3 shrink-0" />
                        Issued: {slip.branch.name}
                      </span>
                    )}
                    {slip.sale_return?.return_number && (
                      <span className="font-mono">Return #{slip.sale_return.return_number}</span>
                    )}
                    <span>
                      {slip.expiry_date
                        ? `Expires ${new Date(slip.expiry_date).toLocaleDateString()}`
                        : "No expiry"}
                    </span>
                  </div>

                  {Array.isArray(slip.redemptions) && slip.redemptions.length > 0 && (
                    <div className="pt-2 border-t border-slate-200 dark:border-zinc-800 space-y-1">
                      <p className="text-xs font-medium text-slate-600 dark:text-zinc-300 flex items-center gap-1">
                        <History className="size-3" /> Previous redemptions ({slip.redemptions.length})
                      </p>
                      <div className="space-y-1 max-h-20 overflow-y-auto pr-1">
                        {slip.redemptions.map((r) => (
                          <div key={r.id} className="flex items-center justify-between text-xs text-slate-600 dark:text-zinc-300">
                            <span className="truncate">
                              {r.sale?.invoice_number || "Sale"}
                              {r.branch?.name ? ` · ${r.branch.name}` : ""}
                            </span>
                            <span className="font-mono font-medium text-slate-900 dark:text-zinc-100 shrink-0">
                              -{currencySymbol} {parseFloat(r.amount || 0).toFixed(2)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {!slip && lookupStatus !== "loading" && lookupStatus !== "error" && (
              <div className="rounded-md bg-white dark:bg-zinc-950 border border-dashed border-emerald-400 dark:border-emerald-700 p-3 flex items-center gap-2 text-xs text-slate-600 dark:text-zinc-300">
                <CheckCircle2 className="size-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>Enter the slip number and press Enter to verify balance and auto-fill amount.</span>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
});
ExchangeSlipPanel.displayName = "ExchangeSlipPanel";

// ─── Payment Dialog ────────────────────────────────────────────────────────
export const PaymentDialog = memo(({
  isOpen,
  onOpenChange,
  netTotal,
  onConfirm,
  paymentMethods = ["cash", "card", "online", "qr", "web"],
  allCustomers = [],
  selectedCustomer = null,
  onSelectCustomer,
  enableMultiplePayments = false,
  settings = {},
  isRestaurant = false,
  entityLabel = "Customer",
}) => {
  const { t } = useTranslation();
  const { data: nextAuthSession } = useSession();
  const { session: localSession } = useSettingsStore();
  const authSession = nextAuthSession || localSession;
  const [payments, setPayments] = useState([{ id: 1, method: settings?.defaultPaymentMethod || "cash", amount: "" }]);
  const [lastDiscount, setLastDiscount] = useState(0);
  const [discountType, setDiscountType] = useState(settings?.defaultExtraDiscountType || "amount");
  const [sendToKitchen, setSendToKitchen] = useState(true);
  const [chequeDetails, setChequeDetails] = useState({ cheque_number: "", bank_name: "", cheque_date: "" });
  // Exchange slip lookup — slip number -> server-confirmed balance, so the
  // cashier can never key in more than the customer actually holds.
  const [slipLookups, setSlipLookups] = useState({});
  const [slipLookupState, setSlipLookupState] = useState({});
  const [slipLookupErrors, setSlipLookupErrors] = useState({});
  const slipInputRefs = useRef({});

  const totalReceived = useMemo(() => {
    return payments.reduce((sum, p) => sum + (parseFloat(p.amount) || 0), 0);
  }, [payments]);

  const calculatedDiscountAmt = useMemo(() => {
    if (discountType === "percentage") {
      return netTotal * (lastDiscount / 100);
    }
    return lastDiscount;
  }, [netTotal, lastDiscount, discountType]);

  const netAmountToPay = useMemo(() => Math.max(0, netTotal - calculatedDiscountAmt), [netTotal, calculatedDiscountAmt]);

  const balance = useMemo(() => {
    return totalReceived > netAmountToPay ? totalReceived - netAmountToPay : 0;
  }, [totalReceived, netAmountToPay]);

  const remaining = useMemo(() => {
    return netAmountToPay > totalReceived ? netAmountToPay - totalReceived : 0;
  }, [totalReceived, netAmountToPay]);

  useEffect(() => {
    if (isOpen) {
      setPayments([{ id: Date.now(), method: settings?.defaultPaymentMethod || "cash", amount: "" }]);
      setLastDiscount(0);
      setDiscountType(settings?.defaultExtraDiscountType || "amount");
      setChequeDetails({ cheque_number: "", bank_name: "", cheque_date: "" });
      setSlipLookups({});
      setSlipLookupState({});
      setSlipLookupErrors({});
    }
  }, [isOpen, settings]);

  const exchangePayments = useMemo(
    () => payments.filter((p) => p.method === "exchange_slip"),
    [payments]
  );
  const hasExchangeSlip = exchangePayments.length > 0;

  const quickSplitMethods = useMemo(() => {
    return Array.from(new Set(paymentMethods))
      .filter((m) => m !== "exchange_slip" && m !== "cheque")
      .slice(0, 3);
  }, [paymentMethods]);

  const handleConfirm = async (shouldPrint = true) => {
    // Kept in source order so each line's slip number stays with its own amount.
    const validPayments = payments
      .map(p => ({
        id: p.id,
        method: p.method,
        received: parseFloat(p.amount) || 0,
        slip_number: p.method === "exchange_slip" ? (p.slip_number || null) : undefined,
      }))
      .filter(p => p.received > 0);

    // If a single exchange_slip row has an empty amount, verify its slip number instead of silently bypassing.
    if (validPayments.length === 0 && payments.length === 1 && payments[0].method === "exchange_slip") {
      if (!String(payments[0].slip_number || "").trim()) {
        toast.error(t("pos.slip_number_required", "Enter the exchange slip number"));
        slipInputRefs.current[payments[0].id]?.focus();
        return;
      }
      validPayments.push({
        id: payments[0].id,
        method: "exchange_slip",
        received: netAmountToPay,
        slip_number: payments[0].slip_number,
      });
    }

    // An exchange-slip tender is meaningless without the slip number: it is the
    // only way to know WHICH voucher to draw down.
    for (const p of validPayments) {
      if (p.method === "exchange_slip") {
        const slipNum = String(p.slip_number || "").trim();
        if (!slipNum) {
          toast.error(t("pos.slip_number_required", "Enter the exchange slip number"));
          slipInputRefs.current[p.id]?.focus();
          return;
        }

        let slip = slipLookups[p.id];
        if (!slip || slip.slip_number?.toUpperCase() !== slipNum.toUpperCase()) {
          slip = await lookupSlip(p.id, slipNum);
          if (!slip) return;
        }

        const slipBalance = parseFloat(slip.balance || 0);
        const statusMeta = SLIP_STATUS_META[slip.status] || SLIP_STATUS_META.open;
        if (!statusMeta.spendable || slipBalance <= 0) {
          toast.error(`Exchange slip ${slip.slip_number} is ${statusMeta.label.toLowerCase()} and cannot be redeemed.`);
          return;
        }
        if (p.received > slipBalance + 0.001) {
          toast.error(`Slip ${slip.slip_number} only has ${getCurrencySymbol()} ${slipBalance.toFixed(2)} remaining.`);
          return;
        }
      }
    }

    if (validPayments.length === 0) {
      if (selectedCustomer) {
        // For registered customers, empty or zero means a full credit sale
        validPayments.push({ method: payments[0].method, received: 0 });
      } else {
        // Walk-in customers must pay the full amount
        validPayments.push({ method: payments[0].method, received: netAmountToPay });
      }
    }

    onConfirm({
      payments: validPayments.map(({ id, ...rest }) => rest),
      generalDiscountAmt: discountType === "amount" ? lastDiscount : 0,
      generalDiscount: discountType === "percentage" ? lastDiscount : 0,
      received: totalReceived, // Removed buggy `|| netAmountToPay` so 0 is passed correctly
      balance,
      sendToKitchen,
      chequeDetails,
      shouldPrint
    });
  };

  const addPaymentMethod = (preferredMethod = null) => {
    if (remaining > 0) {
      const nextMethod = preferredMethod || paymentMethods.find(m => !payments.some(p => p.method === m)) || paymentMethods[0];
      const newId = Date.now();
      setPayments(prev => [
        ...prev,
        { id: newId, method: nextMethod, amount: remaining.toFixed(2) }
      ]);
      if (nextMethod === "exchange_slip") {
        requestAnimationFrame(() => slipInputRefs.current[newId]?.focus());
      }
    }
  };

  const clearSlipState = (id) => {
    setSlipLookups(prev => {
      if (!(id in prev)) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setSlipLookupState(prev => {
      if (!(id in prev)) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setSlipLookupErrors(prev => {
      if (!(id in prev)) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const updatePayment = (id, field, value) => {
    if (field === "method") {
      if (value !== "exchange_slip") {
        clearSlipState(id);
      } else {
        requestAnimationFrame(() => slipInputRefs.current[id]?.focus());
      }
      setPayments(prev => prev.map(p => (
        p.id === id
          ? { ...p, method: value, slip_number: value === "exchange_slip" ? (p.slip_number || "") : undefined }
          : p
      )));
      return;
    }

    if (field === "slip_number") {
      const trimmed = String(value || "").trim();
      if (!trimmed) {
        clearSlipState(id);
      } else if (slipLookups[id]?.slip_number && slipLookups[id].slip_number.toUpperCase() !== trimmed.toUpperCase()) {
        clearSlipState(id);
      }
    }

    setPayments(prev => prev.map(p => p.id === id ? { ...p, [field]: value } : p));
  };

  const removePayment = (id) => {
    clearSlipState(id);
    setPayments(prev => prev.filter(p => p.id !== id));
  };

  // ── Exchange slip lookup ─────────────────────────────────────────────────
  // Confirms the slip exists, is still spendable, and what balance it holds.
  const lookupSlip = async (paymentId, slipNumber) => {
    const number = String(slipNumber || "").trim();
    if (!number) return null;

    setSlipLookupState(prev => ({ ...prev, [paymentId]: "loading" }));
    setSlipLookupErrors(prev => ({ ...prev, [paymentId]: null }));
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/sales/exchange-slips/lookup?number=${encodeURIComponent(number)}`,
        { headers: { Authorization: `Bearer ${authSession?.user?.accessToken || authSession?.accessToken}` } }
      );
      const result = await res.json();
      if (result.status !== "success" || !result.data) {
        throw new Error(result.message || `Exchange slip ${number} not found`);
      }
      const slipData = result.data;
      setSlipLookups(prev => ({ ...prev, [paymentId]: slipData }));
      setSlipLookupState(prev => ({ ...prev, [paymentId]: "ok" }));

      const slipBalance = parseFloat(slipData.balance || 0);
      const statusMeta = SLIP_STATUS_META[slipData.status] || SLIP_STATUS_META.open;
      if (statusMeta.spendable && slipBalance > 0) {
        setPayments(prev => {
          const targetRow = prev.find(row => row.id === paymentId);
          const currentAmt = parseFloat(targetRow?.amount);
          const shouldAutoFill = !targetRow?.amount || Number.isNaN(currentAmt) || currentAmt <= 0 || currentAmt > slipBalance;
          if (!shouldAutoFill) return prev;

          const otherPaid = prev
            .filter(row => row.id !== paymentId)
            .reduce((sum, row) => sum + (parseFloat(row.amount) || 0), 0);
          const stillNeeded = Math.max(0, netAmountToPay - otherPaid);
          const autoAmount = Math.min(slipBalance, stillNeeded > 0 ? stillNeeded : slipBalance);
          return prev.map(row => row.id === paymentId ? { ...row, amount: autoAmount.toFixed(2) } : row);
        });
      }

      return slipData;
    } catch (error) {
      setSlipLookups(prev => ({ ...prev, [paymentId]: null }));
      setSlipLookupState(prev => ({ ...prev, [paymentId]: "error" }));
      setSlipLookupErrors(prev => ({ ...prev, [paymentId]: error.message }));
      toast.error(error.message);
      return null;
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className={clsx(
          "p-0 overflow-hidden border-none dark:ring-1 dark:ring-zinc-800 shadow-2xl rounded-xl bg-white dark:bg-zinc-950 text-slate-900 dark:text-zinc-50 flex flex-col gap-0 max-h-[94vh] transition-[max-width] duration-200",
          hasExchangeSlip ? "sm:max-w-[860px]" : "sm:max-w-[480px]"
        )}
      >
        <div className="bg-violet-600 px-6 py-4 flex items-center justify-between relative shrink-0 border-b border-violet-500/40">
          <div className="flex flex-col gap-0.5 min-w-0">
            <div className="flex items-center gap-2">
              <DialogTitle className="text-violet-100 font-medium text-xs">Finalize sale</DialogTitle>
              {hasExchangeSlip && (
                <span className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-md bg-white/15 text-white border border-white/25">
                  <Ticket className="size-3" /> Exchange slip
                </span>
              )}
            </div>
            <DialogDescription className="sr-only">Choose a payment method and confirm the amount received.</DialogDescription>
            <span className="text-white font-semibold text-3xl tabular-nums">
              {getCurrencySymbol()} {netAmountToPay.toFixed(2)}
            </span>
          </div>

          {/* Big, sleek close button */}
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="size-9 rounded-full bg-white/15 hover:bg-white/25 active:bg-white/35 text-white flex items-center justify-center transition-all cursor-pointer shrink-0 border border-white/25 active:scale-90"
            title="Close"
          >
            <X className="size-5 text-white" strokeWidth={2.2} />
            <span className="sr-only">Close</span>
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-6">
          <div className={clsx(hasExchangeSlip ? "grid grid-cols-1 md:grid-cols-[1.05fr_0.95fr] gap-6 items-start" : "space-y-5")}>
            <div className="space-y-5">
              <div className="space-y-1.5">
                <span className="text-xs font-medium text-slate-700 dark:text-zinc-200 ml-0.5 block">
                  Customer (Default: Walk-in)
                </span>
                <CustomerSelector
                  customers={allCustomers}
                  selectedCustomer={selectedCustomer}
                  onSelectCustomer={onSelectCustomer}
                  isCompact={true}
                  className="[&>button]:rounded-md [&>button]:bg-slate-50 dark:[&>button]:bg-zinc-900 [&>button]:border-slate-300 dark:[&>button]:border-zinc-700 [&>button]:hover:bg-slate-100 dark:[&>button]:hover:bg-zinc-800"
                />
              </div>

              {(settings?.enableExtraDiscount !== false) && (
                <div className="space-y-1.5">
                  <label htmlFor="pos-extra-discount" className="text-xs font-medium text-slate-700 dark:text-zinc-200 ml-0.5 block">
                    Extra discount
                  </label>
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <Input
                        id="pos-extra-discount"
                        type="number"
                        value={lastDiscount || ""}
                        onChange={(e) => setLastDiscount(parseFloat(e.target.value) || 0)}
                        onFocus={(e) => e.target.select()}
                        onWheel={(e) => e.target.blur()}
                        className="w-full h-10 px-3 rounded-md border border-slate-300 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 text-sm font-medium text-slate-900 dark:text-zinc-50 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus-visible:ring-1 focus-visible:ring-violet-500"
                        placeholder="0.00"
                      />
                    </div>
                    <Select value={discountType} onValueChange={setDiscountType}>
                      <SelectTrigger className="w-20 h-10 rounded-md border border-slate-300 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 text-sm font-medium text-slate-900 dark:text-zinc-50">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="amount">{getCurrencySymbol()}</SelectItem>
                        <SelectItem value="percentage">%</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  {discountType === "percentage" && lastDiscount > 0 && (
                    <p className="text-xs text-slate-600 dark:text-zinc-300 ml-0.5">
                      Amount: {getCurrencySymbol()} {calculatedDiscountAmt.toFixed(2)}
                    </p>
                  )}
                </div>
              )}

              <div className="space-y-3">
                {payments.map((p, index) => {
                  const slip = p.method === "exchange_slip" ? slipLookups[p.id] : null;
                  const slipOver = Boolean(slip && (parseFloat(p.amount) || 0) > parseFloat(slip.balance || 0) + 0.001);

                  return (
                    <div key={p.id} className={clsx("grid gap-2.5 items-end", payments.length > 1 ? "grid-cols-[1fr_1.45fr_auto]" : "grid-cols-[1fr_1.45fr]")}>
                      <div className="space-y-1.5">
                        {index === 0 && (
                          <label htmlFor={`pos-payment-method-${p.id}`} className="text-xs font-medium text-slate-700 dark:text-zinc-200 ml-0.5 block">
                            Payment method
                          </label>
                        )}
                        <select
                          id={`pos-payment-method-${p.id}`}
                          value={p.method}
                          onChange={(e) => updatePayment(p.id, "method", e.target.value)}
                          className="w-full h-10 px-3 pr-8 rounded-md border border-slate-300 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 text-sm font-medium text-slate-900 dark:text-zinc-50 focus:outline-none focus:ring-1 focus:ring-violet-500 appearance-none cursor-pointer"
                          style={{
                            backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='currentColor'%3E%3Cpath stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M19 9l-7 7-7-7' /%3E%3C/svg%3E")`,
                            backgroundRepeat: 'no-repeat',
                            backgroundPosition: 'right 0.75rem center',
                            backgroundSize: '1rem'
                          }}
                        >
                          {Array.from(new Set([
                            ...paymentMethods,
                            "web",
                            // The slip tender is a returns feature, not a premium
                            // tender type — offered whenever exchanges are on.
                            ...(settings?.exchangeEnabled !== false ? ["exchange_slip"] : []),
                          ])).map((m) => (
                            <option key={m} value={m} className="bg-white dark:bg-zinc-900 text-slate-900 dark:text-zinc-50">
                              {formatPaymentMethodLabel(m)}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1.5 relative">
                        {index === 0 && (
                          <label htmlFor={`pos-payment-amount-${p.id}`} className="text-xs font-medium text-slate-700 dark:text-zinc-200 ml-0.5 block">
                            Amount received
                          </label>
                        )}
                        <div className="relative">
                          <Input
                            id={`pos-payment-amount-${p.id}`}
                            type="number"
                            placeholder="0.00"
                            value={p.amount}
                            onChange={(e) => updatePayment(p.id, "amount", e.target.value)}
                            autoFocus={index === 0 && !hasExchangeSlip}
                            onWheel={(e) => e.target.blur()}
                            className={clsx(
                              "h-10 text-base font-semibold bg-slate-50 dark:bg-zinc-900 rounded-md focus:ring-1 pr-16 tabular-nums placeholder:text-slate-400 dark:placeholder:text-zinc-500",
                              slipOver
                                ? "border-rose-500 dark:border-rose-600 focus:ring-rose-500 text-rose-700 dark:text-rose-300"
                                : "border-slate-300 dark:border-zinc-700 text-slate-900 dark:text-zinc-50 focus:ring-violet-500"
                            )}
                            onKeyDown={(e) => e.key === "Enter" && handleConfirm()}
                          />
                          {index === 0 && payments.length === 1 && (
                            <Button
                              type="button"
                              variant="ghost"
                              className="absolute right-1.5 top-1/2 -translate-y-1/2 h-7 px-2.5 text-xs font-medium rounded-md bg-violet-600/10 dark:bg-violet-500/20 text-violet-700 dark:text-violet-300 hover:bg-violet-600/20 dark:hover:bg-violet-500/30 border border-violet-500/30"
                              onClick={() => {
                                const exactAmt = slip
                                  ? Math.min(netAmountToPay, parseFloat(slip.balance || 0))
                                  : netAmountToPay;
                                updatePayment(p.id, "amount", exactAmt.toFixed(2));
                              }}
                            >
                              Exact
                            </Button>
                          )}
                        </div>
                      </div>

                      {payments.length > 1 && (
                        <Button
                          type="button"
                          variant="ghost"
                          className="h-10 w-10 p-0 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 border border-transparent hover:border-rose-300 dark:hover:border-rose-800 rounded-md"
                          onClick={() => removePayment(p.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}

                      {p.method === 'cheque' && (
                        <div className="col-span-full bg-slate-50 dark:bg-zinc-900 p-3.5 rounded-lg border border-slate-300 dark:border-zinc-700 mt-1 space-y-3">
                          <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                            Cheque details
                          </p>
                          <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                              <label htmlFor={`cheque-number-${p.id}`} className="text-xs font-medium text-slate-700 dark:text-zinc-200 ml-0.5 block">Cheque number</label>
                              <Input
                                id={`cheque-number-${p.id}`}
                                placeholder="e.g. 000123"
                                value={chequeDetails.cheque_number}
                                onChange={(e) => setChequeDetails(prev => ({ ...prev, cheque_number: e.target.value }))}
                                className="h-9 rounded-md text-sm font-medium bg-white dark:bg-zinc-950 border-slate-300 dark:border-zinc-700 text-slate-900 dark:text-zinc-50 focus:ring-1 focus:ring-emerald-500"
                              />
                            </div>
                            <div className="space-y-1.5">
                              <label htmlFor={`cheque-bank-${p.id}`} className="text-xs font-medium text-slate-700 dark:text-zinc-200 ml-0.5 block">Bank name</label>
                              <Input
                                id={`cheque-bank-${p.id}`}
                                placeholder="e.g. BOC"
                                value={chequeDetails.bank_name}
                                onChange={(e) => setChequeDetails(prev => ({ ...prev, bank_name: e.target.value }))}
                                className="h-9 rounded-md text-sm font-medium bg-white dark:bg-zinc-950 border-slate-300 dark:border-zinc-700 text-slate-900 dark:text-zinc-50 focus:ring-1 focus:ring-emerald-500"
                              />
                            </div>
                            <div className="col-span-2 space-y-1.5 relative">
                              <label htmlFor={`cheque-date-${p.id}`} className="text-xs font-medium text-slate-700 dark:text-zinc-200 ml-0.5 block">Cheque date</label>
                              <Input
                                id={`cheque-date-${p.id}`}
                                type="date"
                                value={chequeDetails.cheque_date}
                                onChange={(e) => setChequeDetails(prev => ({ ...prev, cheque_date: e.target.value }))}
                                className="h-9 rounded-md text-sm font-medium bg-white dark:bg-zinc-950 border-slate-300 dark:border-zinc-700 text-slate-900 dark:text-zinc-50 focus:ring-1 focus:ring-emerald-500"
                              />
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}

                {enableMultiplePayments && (
                  <div
                    className={clsx(
                      "grid transition-all duration-200 ease-out",
                      remaining > 0
                        ? "grid-rows-[1fr] opacity-100 pt-1"
                        : "grid-rows-[0fr] opacity-0 pointer-events-none"
                    )}
                    aria-hidden={remaining <= 0}
                  >
                    <div className="overflow-hidden space-y-2">
                      {hasExchangeSlip && quickSplitMethods.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 rounded-md bg-slate-100 dark:bg-zinc-900 border border-slate-300 dark:border-zinc-700 px-3 py-2">
                          <span className="text-xs font-medium text-slate-700 dark:text-zinc-200 mr-1">
                            Pay remaining {getCurrencySymbol()} {remaining.toFixed(2)} via:
                          </span>
                          {quickSplitMethods.map((m) => (
                            <Button
                              key={m}
                              type="button"
                              size="sm"
                              variant="outline"
                              tabIndex={remaining > 0 ? 0 : -1}
                              onClick={() => addPaymentMethod(m)}
                              className="h-7 px-2.5 text-xs font-medium rounded-md bg-white dark:bg-zinc-950 border-emerald-400 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/60"
                            >
                              + {formatPaymentMethodLabel(m)}
                            </Button>
                          ))}
                        </div>
                      )}
                      <Button
                        type="button"
                        variant="outline"
                        tabIndex={remaining > 0 ? 0 : -1}
                        className="w-full h-10 rounded-md border-dashed border-slate-300 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 text-xs font-medium text-slate-700 dark:text-zinc-200 hover:text-emerald-700 dark:hover:text-emerald-300 hover:border-emerald-500 hover:bg-emerald-50/70 dark:hover:bg-emerald-950/40"
                        onClick={() => addPaymentMethod()}
                      >
                        <Plus className="h-3.5 w-3.5 mr-1.5" /> Add payment method (Remaining: {remaining.toFixed(2)})
                      </Button>
                    </div>
                  </div>
                )}
              </div>

              {isRestaurant && (
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="checkbox"
                    id="sendToKitchen"
                    checked={sendToKitchen}
                    onChange={(e) => setSendToKitchen(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 dark:border-zinc-700 text-violet-600 focus:ring-violet-500"
                  />
                  <label htmlFor="sendToKitchen" className="text-xs font-medium text-slate-800 dark:text-zinc-200 cursor-pointer">
                    Print kitchen slip
                  </label>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className={clsx(
                  "p-3.5 rounded-lg border transition-all",
                  balance > 0
                    ? "bg-emerald-50 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-200"
                    : "bg-slate-100 dark:bg-zinc-900 border-slate-300 dark:border-zinc-700 text-slate-700 dark:text-zinc-300"
                )}>
                  <span className="text-xs font-medium block mb-1">Balance</span>
                  <AnimatedCounter
                    value={balance}
                    decimals={2}
                    className={clsx(
                      "text-2xl font-semibold font-mono tabular-nums",
                      balance > 0 ? "text-emerald-700 dark:text-emerald-300" : "text-slate-500 dark:text-zinc-400"
                    )}
                  />
                </div>

                <div className={clsx(
                  "p-3.5 rounded-lg border transition-all",
                  remaining > 0
                    ? "bg-rose-50 dark:bg-rose-950/60 border-rose-300 dark:border-rose-700 text-rose-800 dark:text-rose-200"
                    : "bg-slate-100 dark:bg-zinc-900 border-slate-300 dark:border-zinc-700 text-slate-700 dark:text-zinc-300"
                )}>
                  <span className="text-xs font-medium block mb-1">Remaining</span>
                  <AnimatedCounter
                    value={remaining}
                    decimals={2}
                    className={clsx(
                      "text-2xl font-semibold font-mono tabular-nums",
                      remaining > 0 ? "text-rose-700 dark:text-rose-300" : "text-slate-500 dark:text-zinc-400"
                    )}
                  />
                </div>
              </div>
            </div>

            {hasExchangeSlip && (
              <ExchangeSlipPanel
                exchangePayments={exchangePayments}
                slipLookups={slipLookups}
                slipLookupState={slipLookupState}
                slipLookupErrors={slipLookupErrors}
                slipInputRefs={slipInputRefs}
                onUpdatePayment={updatePayment}
                onLookupSlip={lookupSlip}
                allCustomers={allCustomers}
                selectedCustomer={selectedCustomer}
                onSelectCustomer={onSelectCustomer}
                currencySymbol={getCurrencySymbol()}
                netAmountToPay={netAmountToPay}
                payments={payments}
              />
            )}
          </div>
        </div>

        <div className="flex border-t border-slate-200 dark:border-zinc-800 overflow-hidden shrink-0">
          <button
            type="button"
            className="w-1/3 py-4 bg-amber-500 hover:bg-amber-600 active:bg-amber-700 text-white font-semibold text-sm transition-colors cursor-pointer border-r border-amber-600/30 flex items-center justify-center gap-2"
            onClick={() => handleConfirm(false)}
          >
            <Check className="size-4 shrink-0 stroke-[2.2]" />
            <span>Confirm</span>
          </button>
          <button
            type="button"
            className="w-2/3 py-4 bg-violet-600 hover:bg-violet-700 active:bg-violet-800 text-white font-semibold text-sm transition-colors cursor-pointer flex items-center justify-center gap-2"
            onClick={() => handleConfirm(true)}
          >
            <Printer className="size-4 shrink-0" />
            <span>Confirm & Print</span>
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
});
PaymentDialog.displayName = "PaymentDialog";

// ─── Quantity Input Dialog ───────────────────────────────────────────────────
export const QuantityInputDialog = memo(({ isOpen, onOpenChange, product, onConfirm }) => {
  const [qty, setQty] = useState("");
  const inputRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setQty("");
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [isOpen]);

  const handleSubmit = (e) => {
    e?.preventDefault();
    const parsed = parseFloat(qty);
    if (parsed > 0) {
      onOpenChange(false);
      onConfirm(parsed);
    }
  };

  if (!product) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm p-6 bg-card border-border shadow-2xl rounded-3xl" onOpenAutoFocus={(e) => e.preventDefault()}>
        <DialogHeader className="mb-4 text-center">
          <DialogTitle className="text-xl font-black text-foreground">Enter Quantity</DialogTitle>
          <DialogDescription className="text-sm text-emerald-600 mt-1">
            {product.name} {product.size ? `- ${product.size}` : ''}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <Input
            ref={inputRef}
            type="number"
            inputMode="decimal"
            onWheel={(e) => e.target.blur()}
            step="any"
            min="0.001"
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            placeholder="Qty"
            className="h-16 text-center text-3xl font-black bg-muted/30 border-2 focus-visible:ring-emerald-500/50"
          />
          <div className="flex gap-2">
            <Button type="button" variant="ghost" className="flex-1 h-12 font-bold" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" className="flex-1 h-12 bg-emerald-600 hover:bg-emerald-700 text-white font-bold" disabled={!qty || parseFloat(qty) <= 0}>Add Item</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
});
QuantityInputDialog.displayName = "QuantityInputDialog";

// ─── Out of Stock Warning Dialog ───────────────────────────────────────────────────
export const OutOfStockWarningDialog = memo(({ isOpen, onOpenChange, product, availableBatches, onConfirm, onBatchSelect }) => {
  const { t } = useTranslation();

  if (!product) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md p-0 overflow-hidden bg-white dark:bg-[#0f0f11] border-0 shadow-[0_20px_50px_-12px_rgba(0,0,0,0.3)] rounded-3xl" onOpenAutoFocus={(e) => e.preventDefault()}>
        <div className="relative overflow-hidden bg-linear-to-b from-red-50 to-white dark:from-red-950/40 dark:to-slate-950 p-8 pb-6 flex flex-col items-center justify-center border-b border-slate-100 dark:border-[#2a2b2e]/50 text-center">
          {/* Abstract subtle background shapes */}
          <div className="absolute -top-10 -right-10 w-32 h-32 bg-red-500/10 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -bottom-10 -left-10 w-32 h-32 bg-red-500/10 rounded-full blur-3xl pointer-events-none" />
          
          <div className="relative mb-5">
            <div className="absolute inset-0 bg-red-500 rounded-full animate-ping opacity-20 duration-1000"></div>
            <div className="relative h-16 w-16 rounded-full bg-linear-to-br from-red-100 to-red-50 dark:from-red-500/20 dark:to-red-500/5 flex items-center justify-center text-red-600 dark:text-red-400 shadow-inner ring-4 ring-white dark:ring-slate-950">
              <AlertTriangle className="h-8 w-8" strokeWidth={2.5} />
            </div>
          </div>
          <DialogTitle className="text-2xl font-black text-slate-800 dark:text-slate-100 mb-2 tracking-tight">
            Insufficient Stock
          </DialogTitle>
          <DialogDescription className="text-sm font-medium text-slate-500 dark:text-slate-400 max-w-[320px] leading-relaxed">
            <strong className="text-slate-800 dark:text-slate-200 font-bold">{product.name} {product.size ? `- ${product.size}` : ''}</strong> is currently at <Badge variant="outline" className="bg-red-50 dark:bg-red-500/20 text-red-600 dark:text-red-400 font-bold border-red-200 dark:border-red-500/30 px-1.5 py-0 mx-1">{(product.stock || 0).toFixed(0)}</Badge> units total stock.
          </DialogDescription>
        </div>

        <div className="p-6 bg-white dark:bg-[#0f0f11]">
          {availableBatches && availableBatches.length > 0 ? (
            <div className="mb-6 relative">
              <div className="flex items-center justify-between mb-4">
                <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Available Alternatives</p>
                <div className="h-px flex-1 bg-linear-to-r from-transparent via-slate-200 dark:via-slate-800 to-transparent ml-4" />
              </div>
              <div className="space-y-2.5 max-h-[220px] overflow-y-auto custom-scrollbar pr-1 -mr-1">
                {availableBatches.map(batch => (
                  <div 
                    key={batch.id} 
                    className="group relative bg-white dark:bg-[#1a1b1e] border border-slate-200/60 dark:border-[#2a2b2e] rounded-xl p-3.5 flex items-center justify-between hover:border-emerald-500/40 hover:shadow-[0_4px_20px_-4px_rgba(16,185,129,0.1)] cursor-pointer transition-all duration-300 overflow-hidden"
                    onClick={() => {
                        onBatchSelect(batch);
                        onOpenChange(false);
                    }}
                  >
                    <div className="absolute inset-0 bg-linear-to-r from-emerald-500/0 via-emerald-500/5 to-emerald-500/0 -translate-x-full group-hover:translate-x-full transition-transform duration-700" />
                    <div className="flex items-center gap-3 relative z-10">
                       <div className="h-10 w-10 shrink-0 rounded-lg bg-slate-100 dark:bg-[#2e3035] flex flex-col items-center justify-center group-hover:bg-emerald-50 dark:group-hover:bg-emerald-900/30 transition-colors">
                          <Package className="h-5 w-5 text-slate-400 group-hover:text-emerald-500" strokeWidth={1.5} />
                       </div>
                       <div>
                         <div className="flex items-center gap-2">
                           <p className="text-sm font-bold text-slate-700 dark:text-slate-200 group-hover:text-emerald-700 dark:group-hover:text-emerald-400 transition-colors">Batch {batch.batch_number || "N/A"}</p>
                         </div>
                         <p className="text-[11px] font-medium text-slate-400 dark:text-slate-500 mt-0.5">Expires {batch.expiry_date ? format(new Date(batch.expiry_date), 'MMM dd, yyyy') : "N/A"}</p>
                       </div>
                    </div>
                    <div className="text-right relative z-10">
                      <div className="flex items-center justify-end gap-1.5 mb-0.5">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                        <p className="text-base font-black text-emerald-600 dark:text-emerald-400">{parseFloat(batch.quantity).toFixed(0)} <span className="text-[10px] font-bold text-emerald-600/60 uppercase tracking-wide">Qty</span></p>
                      </div>
                      <p className="text-[11px] font-bold text-slate-500">LKR {(batch.selling_price || batch.retailPrice || product.retailPrice || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-10 px-4 text-center mb-6 bg-slate-50/50 dark:bg-[#1a1b1e]/30 rounded-2xl border border-dashed border-slate-200 dark:border-[#2a2b2e] relative overflow-hidden group">
              <div className="absolute inset-0 bg-linear-to-br from-transparent via-slate-100/50 to-transparent dark:via-slate-800/10 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none" />
              <div className="h-12 w-12 rounded-full bg-slate-100 dark:bg-[#2e3035] flex items-center justify-center mb-3">
                <PackageSearch className="h-6 w-6 text-slate-400" />
              </div>
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">No Alternative Batches</p>
              <p className="text-xs text-slate-500 mt-1 max-w-[200px]">There are no other batches with positive stock available for this product.</p>
            </div>
          )}

          <div className="flex gap-3 relative z-10 mt-2">
            <Button type="button" variant="outline" className="flex-1 h-12 font-semibold bg-white dark:bg-[#1a1b1e] border-slate-200 dark:border-[#2a2b2e] shadow-sm text-slate-700 dark:text-slate-300 hover:bg-slate-50 hover:text-slate-900 transition-all rounded-xl" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="button" className="flex-[1.5] h-12 bg-red-600 hover:bg-red-700 text-white font-bold shadow-[0_4px_14px_0_rgba(220,38,38,0.39)] hover:shadow-[0_6px_20px_rgba(220,38,38,0.23)] hover:-translate-y-0.5 transition-all duration-200 rounded-xl" onClick={() => { onConfirm(); onOpenChange(false); }}>
              Proceed Anyway
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
});
OutOfStockWarningDialog.displayName = "OutOfStockWarningDialog";
