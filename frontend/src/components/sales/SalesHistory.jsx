"use client";

import { useAppSettings } from "@/app/hooks/useAppSettings";
import { useSettingsStore } from "@/store/useSettingsStore";
import React, { useState, useEffect, useMemo, useCallback } from "react";
import { useSearchParams, usePathname } from "next/navigation";
import { subDays, startOfMonth, endOfMonth, startOfYear, endOfYear, startOfDay, endOfDay } from "date-fns";
import { format } from "@/lib/date-utils";
import {
  Printer,
  Eye,
  TrendingUp,
  Receipt,
  Users,
  RotateCcw,
  Trash2,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  MoreHorizontal,
  DollarSign,
} from "lucide-react";
import { useReactToPrint } from "react-to-print";
import { useRef } from "react";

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
import { useSession } from "next-auth/react";

import { toast } from "sonner";
import SaleDetailSheet from "@/components/pos/SaleDetailSheet";
import SalesReturnDialog from "@/components/pos/SalesReturnDialog";
import { StatusBadge } from "../ui/status-badge";
import { ResourceManagementLayout } from "@/components/general/resource-management-layout";
import { ReceiptTemplate } from "../pos/ReceiptTemplate";
import { InvoiceA4Template } from "../pos/InvoiceA4Template";
import { useHardware } from "../pos/hooks/useHardware";
import { useTranslation } from "@/hooks/useTranslation";
import { RecordSettlementDialog } from "../customers/RecordSettlementDialog";
import { Banknote } from "lucide-react";
import { PageHeader } from "@/components/general/page-header";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

const ModalsController = React.forwardRef(({ fetchSales, handleReprint, session }, ref) => {
  const [detailOpen, setDetailOpen] = useState(false);
  const [selectedSale, setSelectedSale] = useState(null);

  const [returnOpen, setReturnOpen] = useState(false);
  const [selectedReturnSale, setSelectedReturnSale] = useState(null);

  const [settlementOpen, setSettlementOpen] = useState(false);
  const [settlementTargetCustomer, setSettlementTargetCustomer] = useState(null);
  const [settlementPreTickedId, setSettlementPreTickedId] = useState(null);

  React.useImperativeHandle(ref, () => ({
    openDetail: (sale) => {
      setSelectedSale(sale);
      setDetailOpen(true);
    },
    openReturn: (sale) => {
      setSelectedReturnSale(sale);
      setReturnOpen(true);
    },
    openSettlement: (customer, id) => {
      setSettlementTargetCustomer(customer);
      setSettlementPreTickedId(id);
      setSettlementOpen(true);
    }
  }));

  return (
    <>
      <SaleDetailSheet
        isOpen={detailOpen}
        onOpenChange={setDetailOpen}
        sale={selectedSale}
        onReprint={handleReprint}
      />
      <SalesReturnDialog
        open={returnOpen}
        onOpenChange={setReturnOpen}
        sale={selectedReturnSale}
        onSuccess={() => fetchSales()}
      />
      {settlementTargetCustomer && (
        <RecordSettlementDialog
          open={settlementOpen}
          onOpenChange={(val) => {
            setSettlementOpen(val);
            if (!val) setSettlementPreTickedId(null);
          }}
          customer={settlementTargetCustomer}
          preTickedInvoiceId={settlementPreTickedId}
          accessToken={session?.accessToken}
          onSuccess={fetchSales}
        />
      )}
    </>
  );
});
ModalsController.displayName = "ModalsController";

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
            <p className="text-[12px] font-medium text-muted-foreground truncate" title={card.label}>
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

export default function SalesHistory() {
  const { data: session } = useSession();
  const { formatCurrency, business, pos } = useAppSettings();
  const { receipt: receiptSettings, business: localBusiness, setReceiptSettings } = useSettingsStore();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { isReady: isHardwareReady, printReceipt, printRawReceipt } = useHardware();
  const { t } = useTranslation();

  // Sync settings when loaded
  useEffect(() => {
    if (pos && Object.keys(pos).length > 0) {
      setReceiptSettings(pos);
    }
  }, [pos, setReceiptSettings]);

  // --- STATE ---
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [serverStats, setServerStats] = useState({
    totalSales: 0,
    totalRevenue: 0,
    totalPaid: 0,
    uniqueCustomers: 0,
  });
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 15,
    total: 0,
    pages: 1
  });

  // The 'date' state drives the API fetch
  const [date, setDate] = useState({
    from: searchParams.get('from') ? new Date(searchParams.get('from')) : startOfMonth(new Date()),
    to: searchParams.get('to') ? new Date(searchParams.get('to')) : new Date(),
  });

  // The 'internalDate' is local to the Calendar UI to avoid jumping to loaders
  const [internalDate, setInternalDate] = useState({
    from: searchParams.get('from') ? new Date(searchParams.get('from')) : startOfMonth(new Date()),
    to: searchParams.get('to') ? new Date(searchParams.get('to')) : new Date(),
  });

  const [searchQuery, setSearchQuery] = useState(searchParams.get('search') || "");

  // --- FILTER METADATA ---
  const [suppliers, setSuppliers] = useState([]);
  const [categories, setCategories] = useState([]);
  const [subCategories, setSubCategories] = useState([]);
  const [brands, setBrands] = useState([]);
  const [products, setProducts] = useState([]);

  const [selectedSupplier, setSelectedSupplier] = useState(searchParams.get('supplier') || "all");
  const [selectedCategory, setSelectedCategory] = useState(searchParams.get('category') || "all");
  const [selectedSubCategory, setSelectedSubCategory] = useState(searchParams.get('subCategory') || "all");
  const [selectedBrand, setSelectedBrand] = useState(searchParams.get('brand') || "all");
  const [selectedProduct, setSelectedProduct] = useState(searchParams.get('product') || "all");
  const [selectedSource, setSelectedSource] = useState(searchParams.get('source') || "pos");
  const [activeSalesView, setActiveSalesView] = useState(() => {
    const view = searchParams.get('view');
    return ['all', 'completed', 'returned', 'cancelled'].includes(view) ? view : 'all';
  });
  const [salesFilters, setSalesFilters] = useState(() => {
    const paymentStatus = searchParams.get('payment_status');
    return ['paid', 'unpaid', 'partially_paid'].includes(paymentStatus)
      ? { payment_status: paymentStatus }
      : {};
  });
  const [addedSalesFilters, setAddedSalesFilters] = useState({});

  const salesViews = useMemo(() => [
    { id: 'all', label: 'All Sales' },
    { id: 'completed', label: 'Completed' },
    { id: 'returned', label: 'Fully Returned' },
    { id: 'cancelled', label: 'Cancelled' },
  ], []);

  useEffect(() => {
    const params = new URLSearchParams(searchParams.toString());
    let changed = false;

    const setOrDelete = (key, val, defaultVal) => {
        if (val !== defaultVal && val) {
            if (params.get(key) !== val) {
                params.set(key, val);
                changed = true;
            }
        } else {
            if (params.has(key)) {
                params.delete(key);
                changed = true;
            }
        }
    };

    setOrDelete('supplier', selectedSupplier, "all");
    setOrDelete('category', selectedCategory, "all");
    setOrDelete('subCategory', selectedSubCategory, "all");
    setOrDelete('brand', selectedBrand, "all");
    setOrDelete('product', selectedProduct, "all");
    setOrDelete('source', selectedSource, "pos");
    setOrDelete('search', searchQuery, "");
    setOrDelete('view', activeSalesView, 'all');
    setOrDelete('payment_status', salesFilters.payment_status, '');

    if (date?.from && date?.to) {
        setOrDelete('from', format(date.from, 'yyyy-MM-dd'), "");
        setOrDelete('to', format(date.to, 'yyyy-MM-dd'), "");
    } else {
        setOrDelete('from', "", "");
        setOrDelete('to', "", "");
    }

    if (changed) {
        // Sync the URL without wiping the HashRouter base path in Electron/Vite.
        const q = params.toString();
        window.history.replaceState(null, '', q ? `#${pathname}?${q}` : `#${pathname}`);
    }
  }, [selectedSupplier, selectedCategory, selectedSubCategory, selectedBrand, selectedProduct, selectedSource, activeSalesView, salesFilters.payment_status, searchQuery, date, pathname, searchParams]);

  const fetchMetadata = useCallback(async () => {
    if (!session?.accessToken) return;
    try {
      const [supRes, catRes, subCatRes, brandRes, prodRes] = await Promise.all([
        fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/suppliers/active/list`, {
          headers: { Authorization: `Bearer ${session.accessToken}` }
        }),
        fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/main-categories/active/list`, {
          headers: { Authorization: `Bearer ${session.accessToken}` }
        }),
        fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/sub-categories/active/list`, {
          headers: { Authorization: `Bearer ${session.accessToken}` }
        }),
        fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/brands/active/list`, {
          headers: { Authorization: `Bearer ${session.accessToken}` }
        }),
        fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/products/active/list`, {
          headers: { Authorization: `Bearer ${session.accessToken}` }
        })
      ]);

      const [supData, catData, subCatData, brandData, prodData] = await Promise.all([
        supRes.json(), catRes.json(), subCatRes.json(), brandRes.json(), prodRes.json()
      ]);

      if (supData.status === 'success') setSuppliers(supData.data);
      if (catData.status === 'success') setCategories(catData.data);
      if (subCatData.status === 'success') setSubCategories(subCatData.data);
      if (brandData.status === 'success') setBrands(brandData.data);
      if (prodData.status === 'success') setProducts(prodData.data);
    } catch (err) { console.error("Metadata fetch error", err); }
  }, [session?.accessToken]);

  useEffect(() => {
    fetchMetadata();
  }, [fetchMetadata]);

  // --- HELPERS ---
  const createQueryString = useCallback(
    (name, value) => {
      const params = new URLSearchParams(searchParams);
      params.set(name, value);
      return params.toString();
    },
    [searchParams]
  );

  const salesRequestRef = useRef(null);
  const fetchSales = useCallback(async () => {
    if (!session?.accessToken) return;
    salesRequestRef.current?.abort();
    const controller = new AbortController();
    salesRequestRef.current = controller;
    setLoading(true);
    try {
      const queryParams = new URLSearchParams({
        page: String(pagination.page),
        size: String(pagination.limit),
        start_date: date?.from ? format(date.from, 'yyyy-MM-dd') : '',
        end_date: date?.to ? format(date.to, 'yyyy-MM-dd') : '',
        supplier_id: selectedSupplier,
        main_category_id: selectedCategory,
        sub_category_id: selectedSubCategory,
        brand_id: selectedBrand,
        product_id: selectedProduct,
        source: selectedSource,
        status: activeSalesView === 'all' ? 'completed,returned' : activeSalesView
      });
      if (salesFilters.payment_status) {
        queryParams.set('payment_status', salesFilters.payment_status);
      }
      if (searchQuery.trim()) queryParams.set('search', searchQuery.trim());
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/sales?${queryParams}`, {
        headers: { Authorization: `Bearer ${session.accessToken}` },
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(`Sales request failed (${res.status})`);
      const result = await res.json();
      if (result.status !== 'success') throw new Error(result.message || 'Failed to fetch sales');
      const pageRows = result.data?.data || [];
      const serverPagination = result.data?.pagination;
      if (!serverPagination) throw new Error('Sales pagination is unavailable');
      if (controller.signal.aborted) return;
      setData(pageRows);
      setPagination(prev => ({ ...prev, total: serverPagination.total, pages: serverPagination.pages }));
      const receivedStats = result.data?.stats || serverPagination?.stats;
      if (receivedStats) {
        setServerStats(receivedStats);
      }
    } catch (error) {
      if (controller.signal.aborted) return;
      console.error("Error fetching sales:", error);
      toast.error("Failed to load sales history");
      setData([]);
      setPagination(prev => ({ ...prev, total: 0, pages: 0 }));
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [session?.accessToken, date, selectedSupplier, selectedCategory, selectedSubCategory, selectedBrand, selectedProduct, selectedSource, activeSalesView, salesFilters.payment_status, searchQuery, pagination.page, pagination.limit]);

  useEffect(() => {
    fetchSales();
    return () => salesRequestRef.current?.abort();
  }, [fetchSales]);

  // Sync internal date when external date changes (e.g. on clear filters)
  useEffect(() => {
    if (date) setInternalDate(date);
  }, [date]);

  // Deep Link Handling
  useEffect(() => {
    const saleId = searchParams.get('saleId');
    if (saleId) {
      const sale = data.find(s => s.id == saleId);
      if (sale) {
        modalsRef.current?.openDetail(sale);
      } else {
        // Fallback: Fetch single if not in list
        const fetchSingle = async () => {
          try {
            const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/sales/${saleId}`, {
              headers: { Authorization: `Bearer ${session.accessToken}` }
            });
            const rs = await res.json();
            if (rs.status === 'success') {
              modalsRef.current?.openDetail(rs.data);
            }
          } catch (e) { }
        };
        fetchSingle();
      }
    }
  }, [searchParams, data, session]);

  // --- HANDLERS ---
  const handleViewDetails = useCallback((sale) => {
    modalsRef.current?.openDetail(sale);
  }, []);

  const handleOpenReturn = useCallback((sale) => {
    modalsRef.current?.openReturn(sale);
  }, []);

  const [voidTarget, setVoidTarget] = useState(null);
  const [voidReason, setVoidReason] = useState("");
  const [voidConfirmed, setVoidConfirmed] = useState(false);
  const [voidSubmitting, setVoidSubmitting] = useState(false);
  const handleVoidSale = async (event) => {
    event.preventDefault();
    if (!voidTarget || !voidReason.trim() || !voidConfirmed || voidSubmitting) return;
    setVoidSubmitting(true);
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/sales/${voidTarget.id}/cancel`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session?.accessToken}`,
        },
        body: JSON.stringify({ reason: voidReason.trim(), no_external_payment_or_refund: true }),
      });
      const result = await response.json();
      if (!response.ok || result.status !== "success") throw new Error(result.message || "Could not delete sale");
      toast.success(`Sale ${voidTarget.invoice_number} has been deleted`);
      setVoidTarget(null);
      setVoidReason("");
      setVoidConfirmed(false);
      fetchSales();
    } catch (error) {
      toast.error(error.message);
    } finally {
      setVoidSubmitting(false);
    }
  };

  // --- REPRINT LOGIC ---
  const [printableSale, setPrintableSale] = useState(null);
  const printRef = useRef(null);
  const modalsRef = useRef(null);
  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: `Receipt_${printableSale?.invoice_number || "Draft"}`,
    onAfterPrint: () => setPrintableSale(null),
  });

  const handlePrintRef = useRef(handlePrint);
  useEffect(() => { handlePrintRef.current = handlePrint; });

  const isPrintingRef = useRef(false);

  useEffect(() => {
    if (printableSale) {
      if (isPrintingRef.current) return;
      isPrintingRef.current = true;

      // Handle A4 generation from backend if it's a saved sale
      if (receiptSettings?.invoiceTemplate === 'a4_professional' && printableSale.id && printableSale.status !== 'preview') {
          const fetchA4Pdf = async () => {
            try {
              toast.loading("Generating PDF...", { id: "pdf-gen" });
              const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/sales/invoice/${printableSale.id}/pdf`, {
                headers: { Authorization: `Bearer ${session?.accessToken}` }
              });
              
              if (!res.ok) throw new Error("Failed to generate PDF");
              
              const blob = await res.blob();
              const url = window.URL.createObjectURL(blob);
              window.open(url, "_blank");
              toast.success("PDF opened in new tab", { id: "pdf-gen" });
            } catch (error) {
              console.error(error);
              toast.error("Error generating PDF, falling back to local print", { id: "pdf-gen" });
              if (printRef.current) handlePrintRef.current();
            } finally {
              setPrintableSale(null);
            }
          };
          fetchA4Pdf();
          return;
      }

      // Hardware silent printing
      if (isHardwareReady && receiptSettings?.invoiceTemplate !== 'a4_professional') {
        const printSilently = async () => {
          const isRawEscPos = receiptSettings?.invoiceTemplate === 'raw_escpos_80' || receiptSettings?.invoiceTemplate === 'raw_escpos_58';
          let success = false;
          if (isRawEscPos) {
              const isRestaurant = business?.business_type?.toLowerCase() === "restaurant";
              
              if (isRestaurant) {
                const { generateRawRestaurantReceiptBuffer } = await import('@/lib/raw-receipt-service');
                const buffer = await generateRawRestaurantReceiptBuffer(printableSale, receiptSettings, business, null, null);
                success = await printRawReceipt(buffer);
              } else {
                const { generateRawReceiptBuffer } = await import('@/lib/raw-receipt-service');
                const buffer = await generateRawReceiptBuffer(printableSale, receiptSettings, business, null, null);
                success = await printRawReceipt(buffer);
              }
          } else if (printRef.current) {
              const html = printRef.current.innerHTML;
              success = await printReceipt(html);
          }
          
          if (success) {
            setPrintableSale(null);
          } else {
            handlePrintRef.current();
          }
        };
        printSilently();
        return;
      }

      const t = setTimeout(() => {
        if (printRef.current) handlePrintRef.current();
      }, 500); // wait briefly for rendering
      return () => clearTimeout(t);
    } else {
      isPrintingRef.current = false;
    }
  }, [printableSale, receiptSettings, session, isHardwareReady, printReceipt, printRawReceipt, business, handlePrintRef]);

  const handleReprint = async (sale) => {
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/sales/${sale.id}`, {
        headers: { Authorization: `Bearer ${session?.accessToken}` }
      });
      const rs = await res.json();
      if (rs.status === 'success') {
        setPrintableSale(rs.data);
      } else {
        setPrintableSale(sale);
      }
    } catch (e) {
      setPrintableSale(sale);
    }
  };

  const exportData = useMemo(() => {
    return data.map((s) => ({
      Invoice: s.invoice_number,
      Date: format(new Date(s.created_at), "yyyy-MM-dd HH:mm:ss"),
      Customer: s.customer?.name || s.distributor?.name || "Walk-in Customer",
      Branch: s.branch?.name || "Main Hub",
      Method: s.payment_method,
      Total: s.payable_amount,
      Status: s.payment_status?.toUpperCase(),
    }));
  }, [data]);

  useEffect(() => {
    setPagination(prev => prev.page > Math.max(1, prev.pages) ? { ...prev, page: Math.max(1, prev.pages) } : prev);
  }, [pagination.pages]);

  const handleClearFilters = () => {
    setSearchQuery("");
    const emptyRange = { from: undefined, to: undefined };
    setDate(emptyRange);
    setInternalDate(emptyRange);
    setSelectedSupplier("all");
    setSelectedCategory("all");
    setSelectedSubCategory("all");
    setSelectedBrand("all");
    setSelectedProduct("all");
    setSelectedSource("pos");
    setActiveSalesView('all');
    setSalesFilters({});
    setAddedSalesFilters({});
    setPagination(prev => ({ ...prev, page: 1 }));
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
    setPagination(p => ({ ...p, page: 1 }));
  }, []);

  const handleSearchChange = useCallback((v) => {
    setSearchQuery(v);
    setPagination(p => ({ ...p, page: 1 }));
  }, []);

  const salesFilterDefinitions = useMemo(() => [
    {
      key: 'date_range', label: 'Time Period', type: 'custom',
      contentClassName: 'w-auto max-w-[calc(100vw-2rem)]',
      getSummary: (range) => range?.from && range?.to
        ? `${format(range.from, 'MMM dd, yyyy')} – ${format(range.to, 'MMM dd, yyyy')}`
        : 'All Time',
      renderContent: ({ onChange }) => (
        <div className="flex flex-col sm:flex-row">
          <div className="flex flex-row sm:flex-col gap-1 border-b sm:border-b-0 sm:border-r border-border p-2 overflow-x-auto">
            {[
              ['today', 'Today'], ['yesterday', 'Yesterday'],
              ['last7', 'Last 7 Days'], ['last30', 'Last 30 Days'],
              ['thisMonth', 'This Month'], ['thisYear', 'This Year'],
              ['allTime', 'All Time'],
            ].map(([preset, label]) => (
              <Button key={preset} variant="ghost" size="sm" className="justify-start text-xs h-8 shrink-0" onClick={() => {
                setDateShortcut(preset);
                setAddedSalesFilters(prev => ({ ...prev, date_range: '' }));
              }}>{label}</Button>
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
    { key: 'supplier', label: 'Supplier', type: 'select', options: suppliers.map(s => ({ value: String(s.id), label: s.name })) },
    { key: 'category', label: 'Main Category', type: 'select', options: categories.map(c => ({ value: String(c.id), label: c.name })) },
    { key: 'subCategory', label: 'Sub Category', type: 'select', options: subCategories.filter(sc => selectedCategory === 'all' || String(sc.main_category_id) === String(selectedCategory)).map(s => ({ value: String(s.id), label: s.name })) },
    { key: 'brand', label: 'Brand', type: 'select', options: brands.map(b => ({ value: String(b.id), label: b.name })) },
    { key: 'product', label: 'Specific Item', type: 'select', options: products.map(p => ({ value: String(p.id), label: p.name })) },
    { key: 'source', label: 'Source', type: 'select', options: [
      { value: 'all', label: 'All Sources' }, { value: 'pos', label: 'POS' },
      ...(business?.daraz_enabled ? [{ value: 'daraz', label: 'Daraz' }] : []),
      ...(business?.post_office_enabled ? [{ value: 'post-office', label: 'Post Office' }] : []),
      ...(business?.shopify_enabled ? [{ value: 'shopify', label: 'Shopify' }] : []),
    ] },
    { key: 'payment_status', label: 'Payment Status', type: 'select', options: [
      { value: 'paid', label: 'Paid' }, { value: 'unpaid', label: 'Unpaid' },
      { value: 'partially_paid', label: 'Partially paid' },
    ] },
  ], [suppliers, categories, subCategories, selectedCategory, brands, products, business?.daraz_enabled, business?.post_office_enabled, business?.shopify_enabled, internalDate, setDateShortcut]);

  const activeSalesFilters = useMemo(() => ({
    ...addedSalesFilters,
    ...(date?.from && date?.to ? { date_range: date } : {}),
    ...(selectedSupplier !== 'all' ? { supplier: String(selectedSupplier) } : {}),
    ...(selectedCategory !== 'all' ? { category: String(selectedCategory) } : {}),
    ...(selectedSubCategory !== 'all' ? { subCategory: String(selectedSubCategory) } : {}),
    ...(selectedBrand !== 'all' ? { brand: String(selectedBrand) } : {}),
    ...(selectedProduct !== 'all' ? { product: String(selectedProduct) } : {}),
    ...(selectedSource !== 'all' || 'source' in addedSalesFilters ? { source: selectedSource } : {}),
    ...(salesFilters.payment_status ? { payment_status: salesFilters.payment_status } : {}),
  }), [addedSalesFilters, date, selectedSupplier, selectedCategory, selectedSubCategory, selectedBrand, selectedProduct, selectedSource, salesFilters.payment_status]);

  const updateSalesFilter = (key, value) => {
    // Adding an empty chip must not change the current server request.
    if (!(key in activeSalesFilters) && value === '') {
      setAddedSalesFilters(prev => ({ ...prev, [key]: '' }));
      return;
    }
    setAddedSalesFilters(prev => ({ ...prev, [key]: '' }));
    switch (key) {
      case 'date_range': {
        const range = value || { from: undefined, to: undefined };
        setDate(range);
        setInternalDate(range);
        break;
      }
      case 'supplier': setSelectedSupplier(value || 'all'); break;
      case 'category': setSelectedCategory(value || 'all'); break;
      case 'subCategory': setSelectedSubCategory(value || 'all'); break;
      case 'brand': setSelectedBrand(value || 'all'); break;
      case 'product': setSelectedProduct(value || 'all'); break;
      case 'source': setSelectedSource(value || 'all'); break;
      case 'payment_status': setSalesFilters(value ? { payment_status: value } : {}); break;
    }
    setPagination(prev => ({ ...prev, page: 1 }));
  };

  const removeSalesFilter = (key) => {
    setAddedSalesFilters(prev => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
    if (key === 'date_range') {
      setDate({ from: undefined, to: undefined });
      setInternalDate({ from: undefined, to: undefined });
    } else {
      switch (key) {
        case 'supplier': setSelectedSupplier('all'); break;
        case 'category': setSelectedCategory('all'); break;
        case 'subCategory': setSelectedSubCategory('all'); break;
        case 'brand': setSelectedBrand('all'); break;
        case 'product': setSelectedProduct('all'); break;
        case 'source': setSelectedSource('all'); break;
        case 'payment_status': setSalesFilters({}); break;
      }
    }
    setPagination(prev => ({ ...prev, page: 1 }));
  };

  // --- COLUMNS ---
  const columns = useMemo(() => [
    {
      accessorKey: "invoice_number",
      header: ({ column }) => (
        <SalesColumnHeader column={column} title={t("sales.invoice") || "Invoice"} />
      ),
      cell: ({ row }) => (
        <div className="flex min-w-0 flex-col py-0.5">
          <button
            type="button"
            onClick={() => handleViewDetails(row.original)}
            title={row.getValue("invoice_number")}
            className="block max-w-full truncate text-left text-[13px] font-medium text-foreground transition-colors hover:text-emerald-600 dark:hover:text-emerald-400 cursor-pointer"
          >
            {row.getValue("invoice_number")}
          </button>
          {(business?.branches?.length > 1 || row.original.source === 'ecommerce' || row.original.source === 'shopify') && (
            <div className="mt-0.5 flex min-w-0 items-center gap-1.5 text-[11px] text-muted-foreground">
              {business?.branches?.length > 1 && <span className="truncate">{row.original.branch?.name || 'Main Hub'}</span>}
              {(row.original.source === 'ecommerce' || row.original.source === 'shopify') && (
                <span className="shrink-0">{row.original.source === 'shopify' ? 'Shopify' : 'E-Commerce'}</span>
              )}
            </div>
          )}
        </div>
      )
    },
    {
      accessorKey: "created_at",
      header: ({ column }) => (
        <SalesColumnHeader column={column} title={t("sales.timestamp") || "Timestamp"} />
      ),
      cell: ({ row }) => (
        <div className="flex min-w-0 flex-col py-0.5">
          <span className="truncate text-[13px] font-medium text-foreground">
            {format(new Date(row.getValue("created_at")), 'MMM dd, yyyy')}
          </span>
          <span className="mt-0.5 text-[11px] text-muted-foreground">{format(new Date(row.getValue("created_at")), 'hh:mm a')}</span>
        </div>
      )
    },
    {
      id: "customer",
      accessorFn: (row) => row.customer?.name || row.distributor?.name || "Walk-in Customer",
      header: ({ column }) => (
        <SalesColumnHeader column={column} title={t("sales.customer") || "Customer"} />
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
      }
    },
    ...(business?.daraz_enabled || business?.shopify_enabled || business?.post_office_enabled ? [{
      accessorKey: "source",
      header: t("sales.source") || "Source",
      cell: ({ row }) => {
        const sourceVal = (row.getValue("source") || "pos").toLowerCase();
        
        let colorClasses = "bg-emerald-500/10 text-emerald-600 border-emerald-500/20 dark:bg-emerald-500/20 dark:text-emerald-400"; // default POS
        let label = "POS";
        
        if (sourceVal === "daraz") {
          colorClasses = "bg-orange-500/10 text-orange-600 border-orange-500/20 dark:bg-orange-500/20 dark:text-orange-400";
          label = "Daraz";
        } else if (sourceVal === "post-office") {
          colorClasses = "bg-red-500/10 text-red-600 border-red-500/20 dark:bg-red-500/20 dark:text-red-400";
          label = "Post Office";
        } else if (sourceVal === "ecommerce" || sourceVal === "shopify") {
          colorClasses = "bg-indigo-500/10 text-indigo-600 border-indigo-500/20 dark:bg-indigo-500/20 dark:text-indigo-400";
          label = "Online";
        }
        
        return (
          <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium ${colorClasses}`}>
            {label}
          </span>
        );
      }
    }] : []),
    {
      accessorKey: "searchText",
      filterFn: () => true, // search runs across all loaded sales before pagination
      enableHiding: false,
      enableSorting: false,
    },
    {
      accessorKey: "payment_method",
      header: t("sales.method") || "Method",
      cell: ({ row }) => (
        <div className="flex flex-wrap gap-1">
          {row.getValue("payment_method") === "split" && row.original.payments?.length > 0 ? (
            row.original.payments.map((p, idx) => (
              <StatusBadge
                key={idx}
                value={p.payment_method}
                className="font-medium"
              />
            ))
          ) : (
            <StatusBadge
              value={row.getValue("payment_method")}
              className="font-medium"
            />
          )}
        </div>
      )
    },
    {
      id: "profit",
      accessorFn: (row) => {
        // A voided sale keeps its history row but earns nothing.
        if (row.status === 'cancelled') return 0;
        // Per-item approach: use stored total_amount (= actual line revenue after discounts/tax)
        // and cost_price × activeQty (unreturned units).
        // returned_quantity is injected by the backend for each line item.
        let netRevenue = 0;
        let netCost = 0;

        for (const item of (row.items || [])) {
            const soldQty   = parseFloat(item.quantity || 0);
            const retQty    = parseFloat(item.returned_quantity || 0);
            const activeQty = Math.max(0, soldQty - retQty);

            if (soldQty === 0) continue;

            // Revenue: proportion of total_amount for active (un-returned) units
            const lineRevenue = parseFloat(item.total_amount || 0);
            netRevenue += (activeQty / soldQty) * lineRevenue;

            // Cost: cost_price per active unit
            const itemCost = parseFloat(item.cost_price || item.batch?.cost_price || item.variant?.cost_price || 0);
            netCost += itemCost * activeQty;
        }

        let profit;
        if (['daraz', 'ecommerce', 'shopify', 'post-office', 'post_office'].includes(row.source)) {
            const isCancelled = row.status === 'cancelled';
            if (isCancelled || row.payment_status !== 'paid') {
                 profit = 0;
            } else {
                 const paid = parseFloat(row.paid_amount || 0);
                 let deliveryFees = parseFloat(row.delivery_fees || 0);
                 if (deliveryFees === 0 && row.notes && row.notes.startsWith('{')) {
                      try {
                          const nb = JSON.parse(row.notes);
                          deliveryFees = parseFloat(nb.delivery_fees || nb.ecommerce_shipping_fee || 0);
                      }catch(e){}
                 }
                 const netProductRevenue = Math.max(0, paid - deliveryFees);
                 profit = netProductRevenue - netCost;
            }
        } else {
            profit = netRevenue - netCost;
        }

        // Clamp floating-point noise
        if (Math.abs(profit) < 0.01) return 0;
        return profit;
      },
      header: ({ column }) => (
        <SalesColumnHeader column={column} title={t("sales.profit") || "Profit"} align="right" />
      ),
      cell: ({ row }) => {
        const finalProfit = parseFloat(row.getValue("profit"));
        return (
          <div className="text-right text-[13px] font-medium tabular-nums text-emerald-600 dark:text-emerald-400">
            {formatCurrency(finalProfit)}
          </div>
        );
      }
    },
    {
      accessorKey: "payable_amount",
      header: () => <div className="w-full text-right text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{t("sales.total") || "Total"}</div>,
      cell: ({ row }) => (
        <div className="text-right text-[13px] font-medium tabular-nums text-foreground">
          {formatCurrency(row.getValue("payable_amount"))}
        </div>
      )
    },
    {
      accessorKey: "payment_status",
      header: ({ column }) => (
        <SalesColumnHeader column={column} title={t("sales.status") || "Status"} align="center" />
      ),
      cell: ({ row }) => (
        <div className="flex justify-center gap-2">
          <StatusBadge value={row.getValue("payment_status")} className="font-medium" />
          {(row.original.return_status && row.original.return_status !== 'none' || row.original.returns?.length > 0) && (
            <StatusBadge
              value={row.original.return_status === 'full' ? 'returned' : 'partial return'}
              className="bg-orange-500/10 text-orange-600 border-orange-500/20 font-medium"
            />
          )}
        </div>
      )
    },
    {
      id: "actions",
      size: 132,
      minSize: 112,
      enableResizing: false,
      enableHiding: false,
      header: () => null,
      cell: ({ row }) => {
        const isUnpaid = row.original.payment_status !== 'paid' && row.original.payment_status !== 'refunded';
        
        return (
          <div className="flex justify-end items-center gap-1 flex-nowrap shrink-0">
            {isUnpaid && row.original.customer && (
              <Button
                variant="ghost"
                size="sm"
                className="h-7 px-2 gap-1.5 bg-emerald-600 text-white hover:bg-emerald-700 hover:text-white dark:bg-emerald-600 dark:hover:bg-emerald-700 dark:text-white transition-colors text-xs font-semibold"
                onClick={() => {
                  modalsRef.current?.openSettlement(row.original.customer, row.original.id);
                }}
              >
                <Banknote className="h-3.5 w-3.5" />
                PAY
              </Button>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-foreground" aria-label={`Actions for ${row.original.invoice_number}`}>
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44 rounded-xl p-1">
                <DropdownMenuItem onClick={() => handleViewDetails(row.original)} className="cursor-pointer gap-2 rounded-md">
                  <Eye className="h-3.5 w-3.5" /> View sale
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleOpenReturn(row.original)} className="cursor-pointer gap-2 rounded-md">
                  <RotateCcw className="h-3.5 w-3.5" /> Return items
                </DropdownMenuItem>
                {row.original.status === 'completed' && row.original.source === 'pos' &&
                  (!row.original.return_status || row.original.return_status === 'none') &&
                  !row.original.sales_order_id && !row.original.delivery_note_id && (
                    <DropdownMenuItem onClick={() => setVoidTarget(row.original)} className="cursor-pointer gap-2 rounded-md text-destructive">
                      <Trash2 className="h-3.5 w-3.5" /> Delete sale
                    </DropdownMenuItem>
                  )}
                <DropdownMenuItem onClick={() => handleReprint(row.original)} className="cursor-pointer gap-2 rounded-md">
                  <Printer className="h-3.5 w-3.5" /> Print receipt
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        );
      }
    }
  ], [formatCurrency, business?.daraz_enabled, business?.shopify_enabled, business?.post_office_enabled, business?.branches?.length, t]);

  // --- STATS ---
  const stats = useMemo(() => {
    let totalNetRev = 0;
    let totalNetProfit = 0;

    data.forEach((s) => {
        // Voided sales are shown for audit only; they must not add revenue or profit.
        if (s.status === 'cancelled') return;
        let netRevenue = 0;
        let netCost = 0;

        for (const item of (s.items || [])) {
            const soldQty   = parseFloat(item.quantity || 0);
            const retQty    = parseFloat(item.returned_quantity || 0);
            const activeQty = Math.max(0, soldQty - retQty);

            if (soldQty === 0) continue;

            const lineRevenue = parseFloat(item.total_amount || 0);
            netRevenue += (activeQty / soldQty) * lineRevenue;

            const itemCost = parseFloat(item.cost_price || item.batch?.cost_price || item.variant?.cost_price || 0);
            netCost += itemCost * activeQty;
        }

        let profit;
        if (['daraz', 'ecommerce', 'shopify', 'post-office', 'post_office'].includes(s.source)) {
            const isCancelled = s.status === 'cancelled';
            if (isCancelled || s.payment_status !== 'paid') {
                 profit = 0;
            } else {
                 const paid = parseFloat(s.paid_amount || 0);
                 let deliveryFees = parseFloat(s.delivery_fees || 0);
                 if (deliveryFees === 0 && s.notes && s.notes.startsWith('{')) {
                      try {
                          const nb = JSON.parse(s.notes);
                          deliveryFees = parseFloat(nb.delivery_fees || nb.ecommerce_shipping_fee || 0);
                      }catch(e){}
                 }
                 const netProductRevenue = Math.max(0, paid - deliveryFees);
                 profit = netProductRevenue - netCost;
            }
            netRevenue = s.payment_status === 'paid' ? Math.max(0, parseFloat(s.paid_amount || 0) - parseFloat(s.delivery_fees || 0)) : 0;
        } else {
            profit = netRevenue - netCost;
        }
        
        if (Math.abs(profit) > 0.01) {
            totalNetProfit += profit;
        }
        totalNetRev += netRevenue;
    });

    return [
      {
        label: "Total Revenue",
        value: formatCurrency(serverStats.totalRevenue || totalNetRev || 0),
        icon: TrendingUp,
        gradient: "from-emerald-500 to-teal-500",
      },
      {
        label: "Total Invoices",
        value: serverStats.totalSales || pagination.total,
        icon: Receipt,
        gradient: "from-blue-500 to-indigo-500",
      },
      {
        label: t("sales.net_page_profit") || "Net Profit",
        value: formatCurrency(totalNetProfit),
        icon: TrendingUp,
        gradient: "from-green-500 to-emerald-600",
      },
      {
        label: "Unique Customers",
        value: serverStats.uniqueCustomers || new Set(data.map(s => s.customer_id || s.distributor_id).filter(Boolean)).size,
        icon: Users,
        gradient: "from-amber-500 to-orange-500",
      },
    ];
  }, [serverStats, pagination.total, data, formatCurrency, t]);

  const statCards = useMemo(() => (
    <StatsSection stats={stats} isLoading={loading} />
  ), [stats, loading]);

  return (
    <>
      <ResourceManagementLayout
        data={data}
        columns={columns}
        isLoading={loading}
        keepLayoutOnLoading
        headerTitle={
          <PageHeader
            title={t("sales.history") || "Sales History"}
            icon={Receipt}
          />
        }
        statCardsComponent={statCards}
        searchPlaceholder={t("sales.search_placeholder") || "Filter by Invoice, Customer, or Branch..."}
        searchColumn="searchText"
        searchValue={searchQuery}
        initialColumnVisibility={{ searchText: false }}
        storageKey="sales-history-columns"
        filterPresets={salesViews}
        activePresetId={activeSalesView}
        onSelectPreset={(view) => {
          setActiveSalesView(view);
          setPagination(prev => ({ ...prev, page: 1 }));
        }}
        filterDefinitions={salesFilterDefinitions}
        activeFilters={activeSalesFilters}
        onFilterChange={updateSalesFilter}
        onRemoveFilter={removeSalesFilter}
        onClearAllFilters={handleClearFilters}
        onSearchChange={handleSearchChange}
        onExportClick={null}
        exportData={exportData}
        exportFileName={`Sales_History_Page_${pagination.page}_${format(new Date(), "yyyyMMdd")}`}
        extraActions={<span className="text-xs text-muted-foreground">Export: current page only</span>}
        isFiltered={searchQuery !== "" || activeSalesView !== 'all' || salesFilters.payment_status || selectedSupplier !== 'all' || selectedCategory !== 'all' || selectedSubCategory !== 'all' || selectedBrand !== 'all' || selectedProduct !== 'all' || selectedSource !== 'pos'}
        pageCount={Math.max(1, pagination.pages)}
        totalRows={pagination.total}
        paginationState={{
          pageIndex: pagination.page - 1,
          pageSize: pagination.limit
        }}
        onPaginationChange={(updater) => {
          if (typeof updater === 'function') {
            const newState = updater({
              pageIndex: pagination.page - 1,
              pageSize: pagination.limit
            });
            setPagination(prev => ({
              ...prev,
              page: newState.pageIndex + 1,
              limit: newState.pageSize
            }));
          }
        }}
      />

      <ModalsController 
        ref={modalsRef} 
        fetchSales={fetchSales} 
        handleReprint={handleReprint} 
        session={session} 
      />

      <AlertDialog open={Boolean(voidTarget)} onOpenChange={(open) => {
        if (!open && !voidSubmitting) {
          setVoidTarget(null);
          setVoidReason("");
          setVoidConfirmed(false);
        }
      }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Sale {voidTarget?.invoice_number}?</AlertDialogTitle>
            <AlertDialogDescription>
              This will cancel the sale and return all sold items back into your inventory. 
              The invoice will not be permanently lost — it will remain in your records as cancelled for audit history.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-3 py-2">
            <div>
              <label htmlFor="void-reason" className="text-sm font-medium">Reason for deletion</label>
              <Input 
                id="void-reason" 
                maxLength={500} 
                value={voidReason} 
                onChange={(event) => setVoidReason(event.target.value)} 
                placeholder="e.g. Customer cancelled order, entered by mistake" 
                className="mt-1"
              />
            </div>
            <div className="flex items-center gap-2 text-sm pt-1">
              <Checkbox 
                id="void-no-external-payment" 
                checked={voidConfirmed} 
                onCheckedChange={(checked) => setVoidConfirmed(checked === true)} 
              />
              <label htmlFor="void-no-external-payment" className="cursor-pointer text-muted-foreground">
                I confirm I want to cancel and delete this sale record.
              </label>
            </div>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={voidSubmitting}>Keep Sale</AlertDialogCancel>
            <AlertDialogAction 
              disabled={voidSubmitting || !voidReason.trim() || !voidConfirmed} 
              onClick={handleVoidSale} 
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {voidSubmitting ? "Deleting…" : "Delete Sale"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Hidden Reprint Template */}
      <div style={{ position: "absolute", left: "-9999px", top: 0, opacity: 0, pointerEvents: "none", direction: "ltr", textAlign: "left" }}>
        <div className="block print:block" style={{ direction: "ltr", textAlign: "left" }}>
          {receiptSettings?.invoiceTemplate === 'a4_professional' ? (
            <InvoiceA4Template 
              ref={printRef} 
              sale={printableSale} 
              settings={receiptSettings} 
              business={localBusiness} 
              branch={printableSale?.branch} 
              terminalName={printableSale?.terminal_name || "REPRINT"} 
            />
          ) : (
            <ReceiptTemplate
              ref={printRef}
              sale={printableSale}
              business={localBusiness}
              settings={receiptSettings}
              branch={printableSale?.branch}
              terminalName={printableSale?.terminal_name || "REPRINT"}
            />
          )}
        </div>
      </div>
    </>
  );
}
