"use client";

import {
  Barcode as BarcodeIcon,
  CheckCheck,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  Printer,
  Ruler,
  ScanLine,
  Search,
  Settings,
  Settings2,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useSession } from "next-auth/react";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useReactToPrint } from "react-to-print";
import { toast } from "sonner";
import { useSettings } from "@/app/hooks/swr/useSettings";
import { BarcodeSticker } from "@/components/barcode/barcode-sticker";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { useCurrency } from "@/hooks/useCurrency";
import { useSettingsStore } from "@/store/useSettingsStore";

// --- COMPONENT: HIDDEN PRINT SHEET ---
const PrintableSheet = React.memo(({ itemsToPrint, settings, refInstance }) => {
  return (
    <div style={{ display: "none" }}>
      <div ref={refInstance}>
        <style type="text/css" media="print">
          {` @page { size: auto; margin: 0mm; } body { margin: 0; padding: 0; } `}
        </style>
        <div
          className="w-full"
          style={{
            paddingTop: `${settings.marginTop || 0}mm`,
            paddingRight: `${settings.marginRight || 0}mm`,
            paddingBottom: `${settings.marginBottom || 0}mm`,
            paddingLeft: `${settings.marginLeft || 0}mm`,
            display: "grid",
            justifyContent: settings.paperType === "roll" ? "center" : "start",
            gridTemplateColumns:
              settings.perRow === "auto"
                ? `repeat(auto-fill, ${settings.labelWidth}mm)`
                : `repeat(${parseInt(settings.perRow) || 1}, ${settings.labelWidth}mm)`,
            columnGap: `${settings.gapX}mm`,
            rowGap: `${settings.gapY}mm`,
          }}
        >
          {itemsToPrint.map((item, idx) => {
            const columns =
              settings.perRow === "auto" ? 1 : parseInt(settings.perRow);
            const isLastInRow = (idx + 1) % columns === 0;
            return (
              <div
                key={idx}
                style={{
                  breakAfter:
                    settings.paperType === "roll" && isLastInRow
                      ? "page"
                      : "auto",
                }}
              >
                <BarcodeSticker
                  product={item}
                  settings={settings}
                  scale={1}
                  showRulers={false}
                />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
});
PrintableSheet.displayName = "PrintableSheet";

// Pure helper: total a stocks array, else coerce the fallback value.
const sumStocks = (stocks, fallback) => {
  if (Array.isArray(stocks)) {
    return stocks.reduce((a, b) => a + (Number(b.quantity) || 0), 0);
  }
  return Number(fallback) || 0;
};

const variantLabelOf = (v) => {
  if (v.name) return v.name;
  if (v.attribute_values) return v.attribute_values.map((av) => av.value).join(" / ");
  return "Default";
};

const flattenVariant = (p, v) => ({
  id: v.id,
  productId: p.id,
  name: p.name,
  variant: variantLabelOf(v),
  sku: v.sku || p.sku,
  barcode: v.barcode || p.barcode,
  stock: sumStocks(v.stocks, v.stock_quantity),
  price: v.price || p.price || 0,
  mrp_price: v.mrp_price || p.mrp_price || 0,
  wholesale_price: v.wholesale_price || p.wholesale_price || 0,
  supplier: p.supplier,
  supplier_code: p.supplier?.code || p.supplier_code,
  unit: p.unit?.short_name || p.unit?.name || null,
  batches: Array.isArray(v.batches) ? v.batches : [],
});

const flattenSimpleProduct = (p) => ({
  id: `p-${p.id}`, // Pseudo-ID for simple product variant
  productId: p.id,
  name: p.name,
  variant: "Standard",
  sku: p.sku,
  barcode: p.barcode,
  stock: sumStocks(p.stocks, p.stock),
  price: p.price || 0,
  mrp_price: p.mrp_price || 0,
  wholesale_price: p.wholesale_price || 0,
  supplier: p.supplier,
  supplier_code: p.supplier?.code || p.supplier_code,
  unit: p.unit?.short_name || p.unit?.name || null,
  batches: Array.isArray(p.variants?.[0]?.batches) ? p.variants[0].batches : [],
});

const PRINTED_STORAGE_KEY = "barcodePrintedHistory";

export default function BarcodePrintingPage() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedVariants, setSelectedVariants] = useState(new Set());
  const [printedIds, setPrintedIds] = useState({}); // { variantId: timestamp }
  const [expandedProducts, setExpandedProducts] = useState(new Set());
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState("");
  // Server-side pagination (backend already supports page/size/name)
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [totalProducts, setTotalProducts] = useState(0);
  // Cross-page variant lookup so printing works for selections on other pages
  const variantCache = useRef(new Map());

  // Column Toggle State
  const [tableColumns, setTableColumns] = useState({
    sku: true,
    price: true,
    sellerName: false,
    sellerSku: false,
    mrpPrice: false,
  });

  // Initialize columns from localStorage
  useEffect(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("barcodeTableColumns");
      if (saved) setTableColumns(JSON.parse(saved));
    }
  }, []);

  const toggleColumn = (key) => {
    setTableColumns((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      localStorage.setItem("barcodeTableColumns", JSON.stringify(next));
      return next;
    });
  };

  // --- Printed history (localStorage): mark variants already printed ---
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const saved = localStorage.getItem(PRINTED_STORAGE_KEY);
      if (saved) setPrintedIds(JSON.parse(saved) || {});
    } catch {}
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      localStorage.setItem(PRINTED_STORAGE_KEY, JSON.stringify(printedIds));
    } catch {}
  }, [printedIds]);

  const markSelectedAsPrinted = useCallback(() => {
    if (selectedVariants.size === 0) return;
    const now = Date.now();
    setPrintedIds((prev) => {
      const next = { ...prev };
      selectedVariants.forEach((id) => {
        next[id] = now;
      });
      return next;
    });
  }, [selectedVariants]);

  const removePrintedId = useCallback((e, id) => {
    e?.stopPropagation?.();
    setPrintedIds((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }, []);

  const removePrintedForProduct = useCallback(
    (e, variantIds) => {
      e?.stopPropagation?.();
      setPrintedIds((prev) => {
        const next = { ...prev };
        variantIds.forEach((id) => delete next[id]);
        return next;
      });
    },
    [],
  );

  const clearPrintedHistory = useCallback((e) => {
    e?.stopPropagation?.();
    setPrintedIds({});
    toast.success("Printed history cleared");
  }, []);

  const printedCount = useMemo(() => Object.keys(printedIds).length, [printedIds]);

  const [zoomLevel, setZoomLevel] = useState([1]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchTerm(searchTerm);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  const scrollRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({
    x: 0,
    y: 0,
    scrollLeft: 0,
    scrollTop: 0,
  });

  const handleMouseDown = (e) => {
    if (!scrollRef.current) return;
    setIsDragging(true);
    setDragStart({
      x: e.pageX - scrollRef.current.offsetLeft,
      y: e.pageY - scrollRef.current.offsetTop,
      scrollLeft: scrollRef.current.scrollLeft,
      scrollTop: scrollRef.current.scrollTop,
    });
  };

  const handleMouseMove = (e) => {
    if (!isDragging || !scrollRef.current) return;
    e.preventDefault();
    const x = e.pageX - scrollRef.current.offsetLeft;
    const y = e.pageY - scrollRef.current.offsetTop;
    const walkX = (x - dragStart.x) * 1.5; // Scroll-fast multiplier
    const walkY = (y - dragStart.y) * 1.5;
    scrollRef.current.scrollLeft = dragStart.scrollLeft - walkX;
    scrollRef.current.scrollTop = dragStart.scrollTop - walkY;
  };

  const handleMouseUpOrLeave = () => {
    setIsDragging(false);
  };

  const PRESET_SIZES = [
    { w: 40, h: 20 },
    { w: 50, h: 30 },
    { w: 38, h: 25 },
    { w: 50, h: 25 },
    { w: 60, h: 40 },
    { w: 100, h: 50 },
  ];

  const [isCustomSize, setIsCustomSize] = useState(false);

  // Print Configuration
  const [settings, setSettings] = useState({
    paperType: "roll",
    labelWidth: 50,
    labelHeight: 30,
    perRow: 1, // Default to 1 column
    marginTop: 0,
    marginRight: 0,
    marginBottom: 0,
    marginLeft: 0,
    gapX: 2,
    gapY: 2,
    customQty: 1,
    barcodeFormat: "CODE128",
    stickerMode: "barcode",
    // New Barcode Styling Props
    barThickness: 1.5,
    barHeight: 30,
    barFontSize: 12,
    showFields: {
      name: true,
      variant: true,
      sku: true,
      barcode: true,
      barcodeImage: true,
      price: true,
      customText: false,
    },
    customTextContent: "",
    layoutMode: "classic",
    expiryDates: { mfd: "", exp: "" },
    // Sri Lanka Standard label fields
    slFields: {
      weight: "",
      mfd: "",
      expire: "",
      batchNo: "",
      mrp: "",
      distributor: "",
      priceType: "price",
    },
  });

  const { data: session } = useSession();
  const { formatCurrency } = useCurrency();
  const { useModularSettings, updateModularSettings } = useSettings();
  const { setGlobalSettings, setBusinessSettings } = useSettingsStore();

  const { data: globalSettingsResponse } = useModularSettings("global");
  const { data: barcodeSettingsResponse } = useModularSettings("barcode");

  useEffect(() => {
    if (barcodeSettingsResponse?.data) {
      setSettings((prev) => ({ ...prev, ...barcodeSettingsResponse.data }));
    }
  }, [barcodeSettingsResponse]);

  useEffect(() => {
    if (globalSettingsResponse?.data) {
      const { business, modules } = globalSettingsResponse.data;
      if (business) {
        setBusinessSettings(business);
        // Explicitly sync business currency to global store if business has it
        if (business.currency) {
          setGlobalSettings({ currency: business.currency });
        }
      }
      // Modules contains category keys like 'global', 'receipt', 'pos'
      if (modules?.global) {
        setGlobalSettings(modules.global);
      }
    }
  }, [globalSettingsResponse, setGlobalSettings, setBusinessSettings]);

  const fetchData = useCallback(
    async (pageNum, size, search) => {
      if (!session?.accessToken) return;
      setLoading(true);
      try {
        const params = new URLSearchParams({
          page: String(pageNum),
          size: String(size),
        });
        if (search?.trim()) params.set("name", search.trim());
        const response = await fetch(
          `${process.env.NEXT_PUBLIC_API_BASE_URL}/products?${params.toString()}`,
          {
            headers: { Authorization: `Bearer ${session.accessToken}` },
          },
        );
        const result = await response.json();

        if (response.ok) {
          const arr = result.data?.data || result.data?.products || [];
          setProducts(arr);
          const total =
            result.data?.pagination?.total ?? result.data?.total ?? arr.length;
          setTotalProducts(Number(total) || 0);
        } else {
          toast.error("Failed to fetch products");
        }
      } catch (error) {
        console.error("Fetch error:", error);
        toast.error("Network error fetching barcode data");
      } finally {
        setLoading(false);
      }
    },
    [session?.accessToken],
  );

  const totalPages = Math.max(1, Math.ceil(totalProducts / pageSize));

  useEffect(() => {
    fetchData(page, pageSize, debouncedSearchTerm);
  }, [fetchData, page, pageSize, debouncedSearchTerm]);

  // Feed the cross-page lookup cache so selections keep printing
  // even after navigating to another page.
  useEffect(() => {
    products.forEach((p) => {
      if (p.variants && p.variants.length > 0) {
        p.variants.forEach((v) => {
          const flat = flattenVariant(p, v);
          variantCache.current.set(flat.id, flat);
        });
      } else {
        const flat = flattenSimpleProduct(p);
        variantCache.current.set(flat.id, flat);
      }
    });
  }, [products]);

  const MAX_LABELS_PER_RUN = 5000;

  const itemsToPrint = useMemo(() => {
    const list = [];
    const useStockQty = settings.qtyMode === "grn";
    const customCount = Math.max(1, parseInt(settings.customQty, 10) || 1);
    for (const id of selectedVariants) {
      const variant = variantCache.current.get(id);
      if (!variant) continue;
      const count = useStockQty
        ? Math.max(0, Math.floor(Number(variant.stock) || 0))
        : customCount;
      for (let i = 0; i < count && list.length < MAX_LABELS_PER_RUN; i++) {
        list.push(variant);
      }
      if (list.length >= MAX_LABELS_PER_RUN) break;
    }
    return list;
  }, [selectedVariants, settings.customQty, settings.qtyMode]);

  const componentRef = useRef(null);
  const handlePrint = useReactToPrint({
    contentRef: componentRef,
    documentTitle: `Barcodes_Export`,
    onAfterPrint: () => markSelectedAsPrinted(),
  });

  const handlePrintWithHistory = useCallback(() => {
    if (itemsToPrint.length === 0) return;
    handlePrint?.();
    // Fallback: mark immediately (covers browsers where onAfterPrint may not fire)
    markSelectedAsPrinted();
  }, [handlePrint, itemsToPrint.length, markSelectedAsPrinted]);

  const updateSetting = (key, value) =>
    setSettings((prev) => ({ ...prev, [key]: value }));

  const toggleField = (field) => {
    setSettings((prev) => ({
      ...prev,
      showFields: { ...prev.showFields, [field]: !prev.showFields[field] },
    }));
  };

  const isExpiryMode =
    settings.stickerMode === "expiry" || settings.layoutMode === "expiry";

  // Server already filters by search — the page holds one page of products.
  const filteredProducts = products;

  const toggleVariantSelection = (id) => {
    setSelectedVariants((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleProductSelection = (productId) => {
    const product = products.find((p) => p.id === productId);
    if (!product) return;

    const variantIds =
      product.variants && product.variants.length > 0
        ? product.variants.map((v) => v.id)
        : [`p-${product.id}`];

    const allSelected = variantIds.every((id) => selectedVariants.has(id));

    setSelectedVariants((prev) => {
      const next = new Set(prev);
      if (allSelected) {
        variantIds.forEach((id) => {
          next.delete(id);
        });
      } else {
        variantIds.forEach((id) => {
          next.add(id);
        });
      }
      return next;
    });
  };

  const toggleAll = () => {
    const allVisibleVariantIds = [];
    filteredProducts.forEach((p) => {
      if (p.variants && p.variants.length > 0) {
        p.variants.forEach((v) => {
          allVisibleVariantIds.push(v.id);
        });
      } else {
        allVisibleVariantIds.push(`p-${p.id}`);
      }
    });

    const allSelected =
      allVisibleVariantIds.length > 0 &&
      allVisibleVariantIds.every((id) => selectedVariants.has(id));
    setSelectedVariants((prev) => {
      const next = new Set(prev);
      if (allSelected) {
        allVisibleVariantIds.forEach((id) => {
          next.delete(id);
        });
      } else {
        allVisibleVariantIds.forEach((id) => {
          next.add(id);
        });
      }
      return next;
    });
  };

  const toggleExpand = (id) => {
    setExpandedProducts((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div className="flex flex-1 w-full bg-background font-sans relative overflow-hidden">
      {/* Background */}
      <div className="fixed inset-0 -z-10 h-full w-full bg-background border-r border-border/40" />

      <PrintableSheet
        itemsToPrint={itemsToPrint}
        settings={settings}
        refInstance={componentRef}
      />

      {/* --- LEFT: MAIN CONTENT --- */}
      <div className="flex-1 flex flex-col h-full overflow-hidden min-w-[600px]">
        <header className="px-8 py-6 z-10 shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4 group">
              <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-100 dark:border-emerald-500/20 shadow-sm transition-transform duration-300">
                <BarcodeIcon className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
              </div>
              <div className="flex flex-col">
                <h1 className="text-xl font-bold text-foreground">
                  Barcode Center
                </h1>
                <p className="text-[11px] text-muted-foreground font-semibold mt-0.5">
                  Attribute & Stock Management
                </p>
              </div>
            </div>
            <div className="flex items-center gap-6">
              <div className="text-right hidden xl:block">
                <p className="text-sm font-bold text-foreground">
                  {itemsToPrint.length} Labels
                </p>
                <p className="text-[10px] text-muted-foreground font-semibold">
                  Total to print
                </p>
              </div>
              <Separator
                orientation="vertical"
                className="h-8 hidden xl:block border-border/40"
              />

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="outline"
                    className="h-10 px-4 gap-2 rounded-md bg-background border-border/60 hover:bg-muted/50 font-semibold text-sm shadow-sm transition-all active:scale-95"
                  >
                    <Settings2 className="h-4 w-4" /> Columns
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  <DropdownMenuLabel>Toggle Columns</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuCheckboxItem
                    checked={tableColumns.sku}
                    onCheckedChange={() => toggleColumn("sku")}
                  >
                    SKU
                  </DropdownMenuCheckboxItem>
                  <DropdownMenuCheckboxItem
                    checked={tableColumns.price}
                    onCheckedChange={() => toggleColumn("price")}
                  >
                    Selling Price
                  </DropdownMenuCheckboxItem>
                  <DropdownMenuCheckboxItem
                    checked={tableColumns.mrpPrice}
                    onCheckedChange={() => toggleColumn("mrpPrice")}
                  >
                    MRP Price
                  </DropdownMenuCheckboxItem>
                  <DropdownMenuCheckboxItem
                    checked={tableColumns.sellerName}
                    onCheckedChange={() => toggleColumn("sellerName")}
                  >
                    Seller Name
                  </DropdownMenuCheckboxItem>
                  <DropdownMenuCheckboxItem
                    checked={tableColumns.sellerSku}
                    onCheckedChange={() => toggleColumn("sellerSku")}
                  >
                    Seller SKU
                  </DropdownMenuCheckboxItem>
                </DropdownMenuContent>
              </DropdownMenu>

              <Button
                onClick={handlePrintWithHistory}
                disabled={itemsToPrint.length === 0}
                className="h-10 px-8 gap-2 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm shadow-sm transition-all active:scale-95"
              >
                <Printer className="h-4 w-4" /> Print Labels
              </Button>
            </div>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-6">
          <div className="flex flex-col gap-6 max-w-7xl mx-auto pb-20">
            {/* Unified Search */}

            {/* Filters & Table (Same as previous) */}
            <div className="flex gap-4 items-center px-4">
              <div className="relative flex-1 group">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/40" />
                <Input
                  placeholder="Search products or variants (Name, SKU, Barcode)..."
                  className="pl-10 bg-background border-border/60 h-11 rounded-xl focus:ring-emerald-500/20 font-semibold text-sm shadow-sm transition-all"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
            </div>

            <Card className="border border-border/60 shadow-sm rounded-xl overflow-hidden bg-card flex flex-col min-h-[400px]">
              <div className="bg-muted/30 px-6 py-3 flex justify-between items-center border-b border-border/40">
                <div className="flex items-center gap-3">
                  <Checkbox
                    id="select-all"
                    checked={
                      filteredProducts.length > 0 &&
                      filteredProducts.every((p) => {
                        const variantIds =
                          p.variants?.length > 0
                            ? p.variants.map((v) => v.id)
                            : [`p-${p.id}`];
                        return variantIds.every((id) =>
                          selectedVariants.has(id),
                        );
                      })
                        ? true
                        : filteredProducts.some((p) => {
                              const variantIds =
                                p.variants?.length > 0
                                  ? p.variants.map((v) => v.id)
                                  : [`p-${p.id}`];
                              return variantIds.some((id) =>
                                selectedVariants.has(id),
                              );
                            })
                          ? "indeterminate"
                          : false
                    }
                    onCheckedChange={toggleAll}
                  />
                  <Label
                    htmlFor="select-all"
                    className="text-[10px] font-bold text-muted-foreground cursor-pointer"
                  >
                    Select All Visible
                  </Label>
                </div>
                <div className="flex items-center gap-2">
                  <Badge
                    variant="secondary"
                    className="bg-muted border border-border/60 text-foreground font-bold px-2.5 py-1 rounded-md shadow-none flex items-center gap-1.5"
                  >
                    <span>{selectedVariants.size} selected</span>
                    {selectedVariants.size > 0 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedVariants(new Set());
                        }}
                        title="Dismiss all selected products"
                        className="inline-flex items-center justify-center rounded-full hover:bg-foreground/15 text-muted-foreground hover:text-foreground p-0.5 transition-colors cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    )}
                  </Badge>
                  {printedCount > 0 && (
                    <Badge
                      variant="success"
                      className="font-bold px-2.5 py-1 rounded-md shadow-none gap-1.5"
                      title="Items already printed (stored locally)"
                    >
                      <CheckCheck className="h-3.5 w-3.5" />
                      {printedCount} printed
                      <button
                        type="button"
                        onClick={clearPrintedHistory}
                        title="Clear printed history"
                        className="ml-1 inline-flex items-center justify-center rounded-full hover:bg-emerald-500/20 p-0.5 transition-colors"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </Badge>
                  )}
                </div>
              </div>
              <div className="overflow-auto max-h-[500px] scrollbar-thin">
                <table className="w-full text-sm text-left border-collapse">
                  <thead className="text-xs text-muted-foreground font-semibold bg-muted sticky top-0 z-10 border-b border-border shadow-sm">
                    <tr>
                      <th className="pl-4 pr-1 text-center py-4 w-10"></th>
                      <th className="px-0 py-4 w-8"></th>
                      <th className="pl-2 pr-6 py-4 w-[300px]">
                        Product / Variant
                      </th>
                      <th className="px-6 py-4">Barcode</th>
                      {tableColumns.sku && <th className="px-6 py-4">SKU</th>}
                      <th className="px-6 py-4 text-right">Stock</th>
                      {tableColumns.price && (
                        <th className="px-6 py-4 text-right">Selling Price</th>
                      )}
                      {tableColumns.mrpPrice && (
                        <th className="px-6 py-4 text-right">MRP Price</th>
                      )}
                      {tableColumns.sellerName && (
                        <th className="px-6 py-4">Seller Name</th>
                      )}
                      {tableColumns.sellerSku && (
                        <th className="px-6 py-4">Seller SKU</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/20">
                    {loading && products.length === 0 ? (
                      Array.from({ length: 6 }).map((_, i) => (
                        <tr key={`skel-${i}`} className="animate-pulse">
                          <td colSpan={12} className="px-6 py-4">
                            <div className="h-4 rounded bg-muted w-3/4" />
                          </td>
                        </tr>
                      ))
                    ) : filteredProducts.length === 0 ? (
                      <tr>
                        <td
                          colSpan={12}
                          className="px-6 py-12 text-center text-sm text-muted-foreground font-medium"
                        >
                          {debouncedSearchTerm
                            ? `No products match “${debouncedSearchTerm}”.`
                            : "No products found."}
                        </td>
                      </tr>
                    ) : (
                      filteredProducts.map((p) => {
                        const hasVariants = p.variants && p.variants.length > 1;
                        const variantIds =
                          p.variants && p.variants.length > 0
                            ? p.variants.map((v) => v.id)
                            : [`p-${p.id}`];
                        const isExpanded = expandedProducts.has(p.id);
                        const isAllSelected = variantIds.every((id) =>
                          selectedVariants.has(id),
                        );
                        const isSomeSelected = variantIds.some((id) =>
                          selectedVariants.has(id),
                        );
                        const defaultVariant = p.variants?.[0] || {};
                        const displayPrice =
                          defaultVariant.price || p.price || 0;
                        const displayMrp =
                          defaultVariant.mrp_price || p.mrp_price || 0;
                        const displaySku = defaultVariant.sku || p.sku;
                        const displayBarcode =
                          defaultVariant.barcode || p.barcode;
                        const defaultStockAgg = Array.isArray(
                          defaultVariant?.stocks,
                        )
                          ? defaultVariant.stocks.reduce(
                              (a, b) => a + (Number(b.quantity) || 0),
                              0,
                            )
                          : defaultVariant?.stock_quantity;
                        const productStockAgg = Array.isArray(p.stocks)
                          ? p.stocks.reduce(
                              (a, b) => a + (Number(b.quantity) || 0),
                              0,
                            )
                          : p.stock;
                        const displayStock =
                          defaultStockAgg || productStockAgg || 0;

                        return (
                          <>
                            {/* Product Row */}
                            <tr
                              key={p.id}
                              className={`group transition-colors ${isAllSelected ? "bg-emerald-500/5" : "hover:bg-muted/50"}`}
                              onClick={() => toggleProductSelection(p.id)}
                            >
                              <td
                                className="pl-4 pr-1 text-center py-4"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <Checkbox
                                  checked={
                                    isAllSelected
                                      ? true
                                      : isSomeSelected
                                        ? "indeterminate"
                                        : false
                                  }
                                  onCheckedChange={() =>
                                    toggleProductSelection(p.id)
                                  }
                                />
                              </td>
                              <td
                                className="px-0 py-4 text-center"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (hasVariants) toggleExpand(p.id);
                                }}
                              >
                                {hasVariants && (
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-6 w-6 text-muted-foreground/40 hover:text-emerald-600 transition-colors"
                                  >
                                    {isExpanded ? (
                                      <ChevronDown className="h-4 w-4" />
                                    ) : (
                                      <ChevronRight className="h-4 w-4" />
                                    )}
                                  </Button>
                                )}
                              </td>
                              <td className="pl-2 pr-6 py-4">
                                <div className="flex flex-col">
                                  <span className="font-medium text-foreground flex items-center gap-2 flex-wrap">
                                    {p.name}
                                    {!hasVariants && printedIds[variantIds[0]] ? (
                                      <Badge
                                        variant="success"
                                        className="text-[10px] px-2 py-0 h-5 font-bold rounded-full gap-1"
                                        title="Already printed (stored locally). Click X to remove."
                                        onClick={(e) => e.stopPropagation()}
                                      >
                                        <CheckCheck className="h-3 w-3" />
                                        Printed
                                        <button
                                          type="button"
                                          onClick={(e) =>
                                            removePrintedId(e, variantIds[0])
                                          }
                                          title="Remove printed mark"
                                          className="ml-0.5 inline-flex items-center justify-center rounded-full hover:bg-emerald-500/20 p-0.5 transition-colors"
                                        >
                                          <X className="h-3 w-3" />
                                        </button>
                                      </Badge>
                                    ) : (
                                      hasVariants &&
                                      variantIds.some(
                                        (id) => printedIds[id],
                                      ) && (
                                        <Badge
                                          variant="success"
                                          className="text-[10px] px-2 py-0 h-5 font-bold rounded-full gap-1"
                                          title={`${variantIds.filter((id) => printedIds[id]).length}/${variantIds.length} variants already printed. Click X to clear.`}
                                          onClick={(e) => e.stopPropagation()}
                                        >
                                          <CheckCheck className="h-3 w-3" />
                                          {
                                            variantIds.filter(
                                              (id) => printedIds[id],
                                            ).length
                                          }
                                          /{variantIds.length} printed
                                          <button
                                            type="button"
                                            onClick={(e) =>
                                              removePrintedForProduct(
                                                e,
                                                variantIds,
                                              )
                                            }
                                            title="Remove printed marks for this product"
                                            className="ml-0.5 inline-flex items-center justify-center rounded-full hover:bg-emerald-500/20 p-0.5 transition-colors"
                                          >
                                            <X className="h-3 w-3" />
                                          </button>
                                        </Badge>
                                      )
                                    )}
                                  </span>
                                  {!hasVariants && (
                                    <span className="text-xs text-muted-foreground mt-0.5">
                                      Simple Product
                                    </span>
                                  )}
                                  {hasVariants && (
                                    <span className="text-xs text-emerald-600 mt-0.5">
                                      {p.variants.length} Variants
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="px-6 py-4 font-mono text-sm text-muted-foreground">
                                {!hasVariants ? displayBarcode : "---"}
                              </td>
                              {tableColumns.sku && (
                                <td className="px-6 py-4 text-sm text-muted-foreground">
                                  {!hasVariants ? displaySku : "---"}
                                </td>
                              )}
                              <td className="px-6 py-4 text-right">
                                {!hasVariants ? (
                                  <Badge
                                    variant="outline"
                                    className="bg-muted/50 border-border/60 text-foreground font-medium rounded-md px-2 py-0.5"
                                  >
                                    {displayStock}
                                  </Badge>
                                ) : (
                                  "---"
                                )}
                              </td>
                              {tableColumns.price && (
                                <td className="px-6 py-4 text-right text-sm text-foreground tabular-nums">
                                  {!hasVariants
                                    ? formatCurrency(displayPrice)
                                    : "---"}
                                </td>
                              )}
                              {tableColumns.mrpPrice && (
                                <td className="px-6 py-4 text-right text-sm text-foreground tabular-nums">
                                  {!hasVariants
                                    ? formatCurrency(displayMrp)
                                    : "---"}
                                </td>
                              )}
                              {tableColumns.sellerName && (
                                <td className="px-6 py-4 text-sm text-muted-foreground">
                                  {!hasVariants
                                    ? p.supplier?.name || "N/A"
                                    : "---"}
                                </td>
                              )}
                              {tableColumns.sellerSku && (
                                <td className="px-6 py-4 text-sm text-muted-foreground">
                                  {!hasVariants
                                    ? p.supplier_code || "N/A"
                                    : "---"}
                                </td>
                              )}
                            </tr>

                            {/* Variant Rows */}
                            {hasVariants &&
                              isExpanded &&
                              p.variants.map((v) => {
                                const vId = v.id;
                                const isVSelected = selectedVariants.has(vId);
                                let variantLabel = v.name;
                                if (!variantLabel && v.attribute_values) {
                                  variantLabel = v.attribute_values
                                    .map((av) => av.value)
                                    .join(" / ");
                                }
                                return (
                                  <tr
                                    key={vId}
                                    className={`group transition-colors ${isVSelected ? "bg-emerald-500/5" : "bg-muted/10 hover:bg-muted/30"}`}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      toggleVariantSelection(vId);
                                    }}
                                  >
                                    <td className="pl-4 pr-1 py-3 border-l-2 border-emerald-500/30"></td>
                                    <td
                                      className="px-0 py-3 text-center"
                                      onClick={(e) => e.stopPropagation()}
                                    >
                                      <Checkbox
                                        checked={isVSelected}
                                        onCheckedChange={() =>
                                          toggleVariantSelection(vId)
                                        }
                                      />
                                    </td>
                                    <td className="pl-2 pr-6 py-3">
                                      <div className="flex items-center gap-2 flex-wrap">
                                        <span className="text-foreground font-medium text-sm">
                                          {variantLabel || "Default"}
                                        </span>
                                        {v.sku && (
                                          <Badge
                                            variant="secondary"
                                            className="text-xs px-2 py-0 h-4 bg-muted border border-border/40 text-muted-foreground font-medium rounded-sm"
                                          >
                                            {v.sku}
                                          </Badge>
                                        )}
                                        {printedIds[vId] && (
                                          <Badge
                                            variant="success"
                                            className="text-[10px] px-2 py-0 h-5 font-bold rounded-full gap-1"
                                            title="Already printed (stored locally). Click X to remove."
                                            onClick={(e) => e.stopPropagation()}
                                          >
                                            <CheckCheck className="h-3 w-3" />
                                            Printed
                                            <button
                                              type="button"
                                              onClick={(e) =>
                                                removePrintedId(e, vId)
                                              }
                                              title="Remove printed mark"
                                              className="ml-0.5 inline-flex items-center justify-center rounded-full hover:bg-emerald-500/20 p-0.5 transition-colors"
                                            >
                                              <X className="h-3 w-3" />
                                            </button>
                                          </Badge>
                                        )}
                                      </div>
                                    </td>
                                    <td className="px-6 py-3 font-mono text-sm text-muted-foreground">
                                      {v.barcode || p.barcode}
                                    </td>
                                    {tableColumns.sku && (
                                      <td className="px-6 py-3 text-sm text-muted-foreground">
                                        {v.sku || p.sku}
                                      </td>
                                    )}
                                    <td className="px-6 py-3 text-right">
                                      <span className="text-sm text-muted-foreground">
                                        {Array.isArray(v.stocks)
                                          ? v.stocks.reduce(
                                              (a, b) =>
                                                a + (Number(b.quantity) || 0),
                                              0,
                                            )
                                          : v.stock_quantity || 0}
                                      </span>
                                    </td>
                                    {tableColumns.price && (
                                      <td className="px-6 py-3 text-right text-sm text-foreground tabular-nums">
                                        {formatCurrency(
                                          v.price || p.price || 0,
                                        )}
                                      </td>
                                    )}
                                    {tableColumns.mrpPrice && (
                                      <td className="px-6 py-3 text-right text-sm text-foreground tabular-nums">
                                        {formatCurrency(
                                          v.mrp_price || p.mrp_price || 0,
                                        )}
                                      </td>
                                    )}
                                    {tableColumns.sellerName && (
                                      <td className="px-6 py-3 text-sm text-muted-foreground">
                                        {p.supplier?.name || "N/A"}
                                      </td>
                                    )}
                                    {tableColumns.sellerSku && (
                                      <td className="px-6 py-3 text-sm text-muted-foreground">
                                        {p.supplier_code || "N/A"}
                                      </td>
                                    )}
                                  </tr>
                                );
                              })}
                          </>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
              {/* Pagination (server-side) */}
              <div className="flex items-center justify-between px-4 py-3 border-t border-border/40 bg-muted/20">
                <p className="text-xs text-muted-foreground font-semibold">
                  Page {page} of {totalPages} · {totalProducts} products
                  {debouncedSearchTerm ? ` · “${debouncedSearchTerm}”` : ""}
                </p>
                <div className="flex items-center gap-2">
                  <Select
                    value={String(pageSize)}
                    onValueChange={(v) => {
                      setPageSize(Number(v));
                      setPage(1);
                    }}
                  >
                    <SelectTrigger className="h-8 w-[70px] text-xs border-border rounded-md">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {[25, 50, 100].map((s) => (
                        <SelectItem key={s} value={String(s)}>
                          {s}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground font-semibold hidden sm:inline">
                    per page
                  </p>
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-8 w-8 border-border rounded-md"
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={page <= 1 || loading}
                    aria-label="Previous page"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-8 w-8 border-border rounded-md"
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    disabled={page >= totalPages || loading}
                    aria-label="Next page"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </Card>

            {/* LIVE PREVIEW WITH RULERS */}
            <Card className="h-[450px] border border-border/60 shadow-sm rounded-xl overflow-hidden bg-white dark:bg-card flex flex-col shrink-0 mb-6 relative">
              {/* Dedicated Header for Zoom to prevent overlap */}
              <div className="bg-slate-50 dark:bg-muted/30 border-b border-border/40 px-4 py-3 flex items-center justify-between shrink-0 z-20">
                <div className="flex items-center gap-2">
                  <Eye className="size-4 text-emerald-600" />
                  <span className="text-xs font-bold text-foreground uppercase tracking-tight">
                    Live Preview
                  </span>
                </div>
                <div className="flex items-center gap-2 bg-background border border-border/60 px-2 py-1 rounded-lg shadow-sm">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6 text-muted-foreground hover:text-emerald-600 transition-colors"
                    onClick={() =>
                      setZoomLevel([Math.max(0.2, zoomLevel[0] - 0.2)])
                    }
                  >
                    <ZoomOut className="h-3.5 w-3.5" />
                  </Button>
                  <Slider
                    value={zoomLevel}
                    onValueChange={setZoomLevel}
                    min={0.2}
                    max={5.0}
                    step={0.1}
                    className="w-24"
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6 text-muted-foreground hover:text-emerald-600 transition-colors"
                    onClick={() =>
                      setZoomLevel([Math.min(5.0, zoomLevel[0] + 0.2)])
                    }
                  >
                    <ZoomIn className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>

              <div
                ref={scrollRef}
                onMouseDown={handleMouseDown}
                onMouseMove={handleMouseMove}
                onMouseUp={handleMouseUpOrLeave}
                onMouseLeave={handleMouseUpOrLeave}
                className={`flex-1 bg-muted/5 overflow-auto p-4 md:p-8 flex justify-center items-start relative scrollbar-thin ${isDragging ? "cursor-grabbing" : "cursor-grab"}`}
              >
                {/* Paper Visual */}
                <div
                  className="bg-white shadow-sm transition-all origin-top box-content border border-border/10"
                  style={{
                    width:
                      settings.paperType === "roll"
                        ? settings.perRow === "auto"
                          ? "100%"
                          : `${settings.labelWidth * (parseInt(settings.perRow) || 1) + settings.gapX * ((parseInt(settings.perRow) || 1) - 1)}mm`
                        : "210mm",
                    minHeight: settings.paperType === "roll" ? "auto" : "297mm",
                    padding: settings.paperType === "roll" ? "0mm" : "0mm",
                    transform: `scale(${zoomLevel[0]})`,
                    display: "grid",
                    justifyContent: "center",
                    alignContent: "start",
                    gridTemplateColumns:
                      settings.perRow === "auto"
                        ? `repeat(auto-fill, ${settings.labelWidth}mm)`
                        : `repeat(${settings.perRow}, ${settings.labelWidth}mm)`,
                    columnGap: `${settings.gapX}mm`,
                    rowGap: `${settings.gapY}mm`,
                  }}
                >
                  {itemsToPrint.length > 0 ? (
                    itemsToPrint.slice(0, 24).map((item, i) => (
                      <div key={i} className="relative group hover:z-10">
                        <BarcodeSticker
                          product={item}
                          settings={settings}
                          scale={1}
                          showRulers={true}
                        />
                      </div>
                    ))
                  ) : (
                    <div className="col-span-full h-96 flex flex-col items-center justify-center text-muted-foreground/20">
                      <ScanLine className="size-16 mb-4 opacity-10" />
                      <p className="text-xs font-bold italic opacity-50">
                        Preview Area
                      </p>
                      <p className="text-[10px] font-bold mt-2">
                        Select items to visualize barcodes
                      </p>
                    </div>
                  )}
                </div>
                {itemsToPrint.length > 24 && (
                  <div className="absolute bottom-2 left-1/2 -translate-x-1/2 bg-slate-900/80 backdrop-blur-md text-white text-[11px] font-bold px-3 py-1 rounded-full shadow-lg border border-slate-700">
                    Showing preview of first 24 of {itemsToPrint.length} labels
                    (All {itemsToPrint.length} will be printed)
                  </div>
                )}
              </div>
            </Card>
          </div>
        </div>
      </div>

      {/* --- RIGHT: SETTINGS --- */}
      <div className="w-[360px] rounded-l-xl bg-card h-full flex flex-col shadow-sm border-l border-border/40 z-20">
        <div className="p-6 border-b border-border/40 shrink-0">
          <h2 className="font-bold text-foreground flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-100 dark:border-emerald-500/20">
              <Settings className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <span className="text-[14px] font-bold">Configuration</span>
          </h2>
        </div>

        <ScrollArea className="flex-1 scrollbar-thin">
          <div className="p-6 space-y-8">
            {/* Label Type */}
            <div className="space-y-3 animate-in fade-in duration-300">
              <div className="px-1">
                <Label className="text-xs font-bold text-foreground">
                  Label Type
                </Label>
              </div>
              <div className="flex bg-muted p-1 rounded-xl border border-border/60">
                <button
                  type="button"
                  onClick={() => {
                    updateSetting("stickerMode", "barcode");
                    if (settings.layoutMode === "expiry")
                      updateSetting("layoutMode", "classic");
                  }}
                  className={`flex-1 py-2 text-[11px] font-bold rounded-lg transition-all ${!isExpiryMode ? "bg-background shadow-sm text-emerald-600 ring-1 ring-border/20" : "text-muted-foreground hover:text-foreground"}`}
                >
                  Barcode
                </button>
                <button
                  type="button"
                  onClick={() => {
                    updateSetting("stickerMode", "expiry");
                    updateSetting("layoutMode", "expiry");
                  }}
                  className={`flex-1 py-2 text-[11px] font-bold rounded-lg transition-all ${isExpiryMode ? "bg-background shadow-sm text-emerald-600 ring-1 ring-border/20" : "text-muted-foreground hover:text-foreground"}`}
                >
                  Expiry Date
                </button>
              </div>
              <p className="text-[10px] text-muted-foreground px-1">
                Barcode prints classic price/barcode labels. Expiry prints MFD &
                EXP date labels.
              </p>
            </div>

            <Separator />

            {!isExpiryMode ? (
              <>
                {/* Sticker Layout */}
                <div className="space-y-3 animate-in fade-in duration-300">
                  <div className="px-1">
                    <Label className="text-xs font-bold text-foreground">
                      Sticker Design Layout
                    </Label>
                  </div>
                  <Select
                    value={settings.layoutMode || "classic"}
                    onValueChange={(v) => updateSetting("layoutMode", v)}
                  >
                    <SelectTrigger className="w-full h-10 bg-background border-border/60 shadow-sm font-semibold focus:ring-blue-500/20 data-[state=open]:border-blue-500 rounded-xl">
                      <SelectValue placeholder="Select Layout Mode" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem
                        value="classic"
                        className="font-bold text-xs py-2.5"
                      >
                        Classic Stack
                      </SelectItem>
                      <SelectItem
                        value="price-tag"
                        className="font-bold text-xs py-2.5"
                      >
                        Retail Price Tag
                      </SelectItem>
                      <SelectItem
                        value="sl-standard"
                        className="font-bold text-xs py-2.5 text-blue-600 focus:text-blue-700"
                      >
                        SL Standard Label
                      </SelectItem>
                    </SelectContent>
                  </Select>

                  {settings.layoutMode === "sl-standard" && (
                    <div className="space-y-4 mt-3 p-5 border border-blue-500/20 bg-blue-500/5 rounded-2xl animate-in fade-in slide-in-from-top-2">
                      <Label className="text-[11px] font-bold text-blue-600 uppercase tracking-wider">
                        SL Standard Metadata
                      </Label>
                      <div className="flex flex-col space-y-3 mt-1">
                        <div className="space-y-1.5">
                          <Label className="text-sm font-bold text-foreground">
                            Weight / Count
                          </Label>
                          <Input
                            placeholder="e.g. 12PCS, 500"
                            value={settings.slFields?.weight || ""}
                            onChange={(e) =>
                              updateSetting("slFields", {
                                ...settings.slFields,
                                weight: e.target.value,
                              })
                            }
                            className="shadow-sm rounded-xl h-10 bg-background/50"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-sm font-bold text-foreground">
                            Custom Footer (If No Supplier)
                          </Label>
                          <textarea
                            placeholder="Distributor Company Ltd. Colombo 03"
                            value={settings.slFields?.distributor || ""}
                            onChange={(e) =>
                              updateSetting("slFields", {
                                ...settings.slFields,
                                distributor: e.target.value,
                              })
                            }
                            className="flex min-h-[70px] w-full rounded-xl border border-input bg-background/50 px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 shadow-sm"
                          />
                        </div>
                        <div className="space-y-1.5 pt-1">
                          <Label className="text-sm font-bold text-foreground">
                            Displayed Price
                          </Label>
                          <Select
                            value={settings.slFields?.priceType || "price"}
                            onValueChange={(val) =>
                              updateSetting("slFields", {
                                ...settings.slFields,
                                priceType: val,
                              })
                            }
                          >
                            <SelectTrigger className="w-full h-10 bg-background/50 border-input shadow-sm font-semibold rounded-xl focus:ring-blue-500/20">
                              <SelectValue placeholder="Select Price Source" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="price" className="font-bold">
                                Selling Price
                              </SelectItem>
                              <SelectItem
                                value="wholesale_price"
                                className="font-bold"
                              >
                                Wholesale Price
                              </SelectItem>
                              <SelectItem
                                value="mrp_price"
                                className="font-bold"
                              >
                                MRP Price
                              </SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-1.5 pt-1">
                          <Label className="text-sm font-bold text-foreground">
                            Custom Price Override
                          </Label>
                          <Input
                            type="number"
                            placeholder="e.g. 1500.00"
                            value={settings.slFields?.customPrice || ""}
                            onChange={(e) =>
                              updateSetting("slFields", {
                                ...settings.slFields,
                                customPrice: e.target.value,
                              })
                            }
                            className="shadow-sm rounded-xl h-10 bg-background/50"
                          />
                          <p className="text-[10px] text-muted-foreground ml-1">
                            Leave empty to use calculated default prices.
                          </p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </>
            ) : (
              /* Expiry Label Dates */
              <div className="space-y-4 animate-in fade-in slide-in-from-top-2">
                <div className="px-1">
                  <Label className="text-xs font-bold text-foreground">
                    Expiry Label Dates
                  </Label>
                </div>
                <div className="p-4 border border-emerald-500/20 bg-emerald-500/5 rounded-2xl space-y-3">
                  <div className="space-y-1.5">
                    <Label className="text-sm font-bold text-foreground">
                      MFD — Manufactured
                    </Label>
                    <Input
                      type="date"
                      value={settings.expiryDates?.mfd || ""}
                      onChange={(e) =>
                        updateSetting("expiryDates", {
                          ...settings.expiryDates,
                          mfd: e.target.value,
                        })
                      }
                      className="shadow-sm rounded-xl h-10 bg-background/50"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-sm font-bold text-foreground">
                      EXP — Expiry
                    </Label>
                    <Input
                      type="date"
                      value={settings.expiryDates?.exp || ""}
                      onChange={(e) =>
                        updateSetting("expiryDates", {
                          ...settings.expiryDates,
                          exp: e.target.value,
                        })
                      }
                      className="shadow-sm rounded-xl h-10 bg-background/50"
                    />
                  </div>
                  <p className="text-[10px] text-muted-foreground ml-1">
                    Dates apply to this print run. If EXP is left empty, the
                    item's earliest active batch expiry is used.
                  </p>
                </div>
              </div>
            )}

            <Separator />

            {/* Label Dimensions */}
            <div className="space-y-4">
              <div className="flex justify-between items-center px-1">
                <Label className="text-xs font-bold text-foreground">
                  Label Size
                </Label>
                <span className="text-[10px] bg-emerald-50 text-emerald-600 border border-emerald-100 font-bold px-2 py-0.5 rounded-md">
                  {settings.labelWidth}x{settings.labelHeight}mm
                </span>
              </div>

              <div className="bg-muted/30 p-4 border border-border/60 rounded-xl space-y-4 shadow-sm">
                <div className="flex items-center justify-between">
                  <Label
                    className="text-[10px] font-bold text-muted-foreground uppercase cursor-pointer"
                    htmlFor="custom-size-switch"
                  >
                    Custom Dimensions
                  </Label>
                  <Switch
                    id="custom-size-switch"
                    checked={isCustomSize}
                    onCheckedChange={setIsCustomSize}
                  />
                </div>

                {!isCustomSize ? (
                  <div className="space-y-2 animate-in fade-in slide-in-from-top-2">
                    <Select
                      value={`${settings.labelWidth}x${settings.labelHeight}`}
                      onValueChange={(val) => {
                        const [w, h] = val.split("x").map(Number);
                        setSettings((p) => ({
                          ...p,
                          labelWidth: w,
                          labelHeight: h,
                        }));
                      }}
                    >
                      <SelectTrigger className="h-10 text-xs font-semibold bg-background border-border/60 shadow-sm focus:ring-emerald-500/20">
                        <SelectValue placeholder="Select a preset size" />
                      </SelectTrigger>
                      <SelectContent>
                        {PRESET_SIZES.map((size, idx) => (
                          <SelectItem
                            key={idx}
                            value={`${size.w}x${size.h}`}
                            className="text-xs font-semibold"
                          >
                            {size.w} x {size.h} mm
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-4 animate-in fade-in slide-in-from-top-2">
                    <div className="space-y-2">
                      <Label className="font-semibold text-foreground">
                        Width (mm)
                      </Label>
                      <Input
                        type="number"
                        value={settings.labelWidth}
                        onChange={(e) =>
                          updateSetting("labelWidth", Number(e.target.value))
                        }
                        className="shadow-sm"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="font-semibold text-foreground">
                        Height (mm)
                      </Label>
                      <Input
                        type="number"
                        value={settings.labelHeight}
                        onChange={(e) =>
                          updateSetting("labelHeight", Number(e.target.value))
                        }
                        className="shadow-sm"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>

            <Separator />

            <Accordion
              type="multiple"
              defaultValue={["layout"]}
              className="w-full"
            >
              {/* LAYOUT & SPACING */}
              <AccordionItem value="layout" className="border-b-0 space-y-2">
                <AccordionTrigger className="py-2 text-[10px] font-bold text-muted-foreground hover:no-underline group">
                  <span className="flex items-center gap-2.5">
                    <Ruler className="h-3.5 w-3.5 text-emerald-600/80" /> Layout
                    & Spacing
                  </span>
                </AccordionTrigger>
                <AccordionContent className="pt-2 space-y-5 px-1">
                  <div className="space-y-3">
                    <Label className="text-xs font-bold text-foreground ml-1">
                      Barcodes per Row
                    </Label>
                    <div className="flex bg-muted p-1 rounded-md border border-border/40">
                      {[1, 2, 3, "auto"].map((val) => (
                        <button
                          key={val}
                          onClick={() => updateSetting("perRow", val)}
                          className={`flex-1 py-1.5 text-[10px] font-bold rounded transition-all ${settings.perRow === val ? "bg-background shadow-sm text-emerald-600 ring-1 ring-border/20" : "text-muted-foreground hover:text-foreground"}`}
                        >
                          {val === "auto" ? "Auto" : `${val} Col`}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label className="font-semibold text-foreground">
                        Top Margin (mm)
                      </Label>
                      <Input
                        type="number"
                        value={settings.marginTop ?? 0}
                        onChange={(e) =>
                          updateSetting("marginTop", Number(e.target.value))
                        }
                        className="shadow-sm"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="font-semibold text-foreground">
                        Right Margin (mm)
                      </Label>
                      <Input
                        type="number"
                        value={settings.marginRight ?? 0}
                        onChange={(e) =>
                          updateSetting("marginRight", Number(e.target.value))
                        }
                        className="shadow-sm"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="font-semibold text-foreground">
                        Bottom Margin (mm)
                      </Label>
                      <Input
                        type="number"
                        value={settings.marginBottom ?? 0}
                        onChange={(e) =>
                          updateSetting("marginBottom", Number(e.target.value))
                        }
                        className="shadow-sm"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="font-semibold text-foreground">
                        Left Margin (mm)
                      </Label>
                      <Input
                        type="number"
                        value={settings.marginLeft ?? 0}
                        onChange={(e) =>
                          updateSetting("marginLeft", Number(e.target.value))
                        }
                        className="shadow-sm"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="font-semibold text-foreground">
                        Horiz. Gap (mm)
                      </Label>
                      <Input
                        type="number"
                        value={settings.gapX ?? 0}
                        onChange={(e) =>
                          updateSetting("gapX", Number(e.target.value))
                        }
                        className="shadow-sm"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="font-semibold text-foreground">
                        Vert. Gap (mm)
                      </Label>
                      <Input
                        type="number"
                        value={settings.gapY ?? 0}
                        onChange={(e) =>
                          updateSetting("gapY", Number(e.target.value))
                        }
                        className="shadow-sm"
                      />
                    </div>
                  </div>
                </AccordionContent>
              </AccordionItem>
            </Accordion>

            <Separator />

            {/* Quantity Logic */}
            <div className="space-y-4">
              <Label className="font-semibold text-foreground">
                Quantity Control
              </Label>
              <RadioGroup
                value={settings.qtyMode}
                onValueChange={(val) => updateSetting("qtyMode", val)}
                className="flex flex-col gap-3"
              >
                <div
                  className={`flex items-center justify-between border p-4 rounded-2xl shadow-sm cursor-pointer transition-all ${settings.qtyMode === "grn" ? "border-emerald-500 bg-emerald-500/5 text-emerald-700" : "bg-background hover:bg-muted/40"}`}
                  onClick={() => updateSetting("qtyMode", "grn")}
                >
                  <div className="flex items-center space-x-3">
                    <RadioGroupItem
                      value="grn"
                      id="q-grn"
                      className={`shadow-none ${settings.qtyMode === "grn" ? "border-emerald-500 text-emerald-600" : ""}`}
                    />
                    <Label
                      htmlFor="q-grn"
                      className="font-semibold cursor-pointer"
                    >
                      Sync with Stock Count
                    </Label>
                  </div>
                </div>
                <div
                  className={`flex items-center justify-between border p-4 rounded-2xl shadow-sm cursor-pointer transition-all ${settings.qtyMode === "custom" ? "border-emerald-500 bg-emerald-500/5 text-emerald-700" : "bg-background hover:bg-muted/40"}`}
                  onClick={() => updateSetting("qtyMode", "custom")}
                >
                  <div className="flex items-center space-x-3">
                    <RadioGroupItem
                      value="custom"
                      id="q-custom"
                      className={`shadow-none ${settings.qtyMode === "custom" ? "border-emerald-500 text-emerald-600" : ""}`}
                    />
                    <Label
                      htmlFor="q-custom"
                      className="font-semibold cursor-pointer"
                    >
                      Manual Fixed Amount
                    </Label>
                  </div>
                  {settings.qtyMode === "custom" && (
                    <Input
                      type="number"
                      value={settings.customQty}
                      onChange={(e) =>
                        updateSetting("customQty", e.target.value)
                      }
                      className="w-20 shadow-sm"
                    />
                  )}
                </div>
              </RadioGroup>
            </div>

            {settings.layoutMode !== "sl-standard" && !isExpiryMode && (
              <>
                <Separator />

                {/* Content Toggles */}
                <div className="space-y-4">
                  <Label className="font-semibold text-foreground">
                    Fields Visibility
                  </Label>
                  <div className="grid grid-cols-2 gap-y-4 gap-x-6 bg-muted/20 p-6 rounded-2xl border border-border/60 shadow-sm">
                    {Object.keys(settings.showFields)
                      .filter((k) => k !== "customTextContent")
                      .map((key) => {
                        const labelMap = {
                          name: "Product Name",
                          variant: "Variant Info",
                          sku: "SKU Number",
                          barcode: "Barcode ID",
                          barcodeImage: "Barcode Graphic",
                          price: "Selling Price",
                          customText: "Custom Footer",
                        };
                        return (
                          <div
                            key={key}
                            className="flex items-center space-x-3"
                          >
                            <Checkbox
                              id={`field-${key}`}
                              checked={settings.showFields[key]}
                              onCheckedChange={() => toggleField(key)}
                              className="h-5 w-5 rounded-full border-2 border-border/80 data-[state=checked]:bg-emerald-600 data-[state=checked]:border-none text-white shadow-none transition-all"
                            />
                            <Label
                              htmlFor={`field-${key}`}
                              className="text-[13px] font-bold cursor-pointer select-none text-foreground/90 hover:text-foreground transition-colors"
                            >
                              {labelMap[key] || key}
                            </Label>
                          </div>
                        );
                      })}
                  </div>
                  {settings.showFields.customText && (
                    <Input
                      placeholder="E.g. 'Non-Refundable'"
                      value={settings.customTextContent}
                      onChange={(e) =>
                        updateSetting("customTextContent", e.target.value)
                      }
                      className="mt-4 shadow-sm"
                    />
                  )}
                </div>
              </>
            )}
          </div>
        </ScrollArea>

        <div className="p-6 shrink-0">
          <Button
            onClick={async () => {
              try {
                const loadingToast = toast.loading("Saving settings...");
                await updateModularSettings("barcode", settings);
                toast.success("Design saved as default!", { id: loadingToast });
              } catch (e) {
                toast.error("Failed to save settings");
              }
            }}
            className="w-full h-12 bg-emerald-600 hover:bg-emerald-700 text-white border-0 rounded-2xl text-sm font-bold shadow-sm transition-all group"
          >
            <Settings className="size-4 mr-2 group-hover:rotate-90 transition-transform duration-500" />
            Save Configuration
          </Button>
        </div>
      </div>
    </div>
  );
}
