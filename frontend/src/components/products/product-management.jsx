"use client";

// Icons
import {
  Barcode,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  DollarSign,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  Hash,
  Info,
  Layers,
  Loader2,
  Maximize2,
  MoreHorizontal,
  Package,
  PackagePlus,
  PlusCircle,
  Printer,
  RefreshCw,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Tag,
  Trash2,
  Truck,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
// ----------------------------------------------------------------------
// 1. Imports
// ----------------------------------------------------------------------
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import ProductSkeleton from "@/app/skeletons/products/product-listing-skeleton";
import { ResourceManagementLayout } from "@/components/general/resource-management-layout";
import { PageHeader } from "@/components/general/page-header";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
// UI Components
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { usePermission } from "@/hooks/use-permission";
import { useCurrency } from "@/hooks/useCurrency";
import { useDebounce } from "@/hooks/useDebounce";
import { PERMISSIONS } from "@/lib/permissions";
import { getLowStockThreshold } from "@/lib/stock-threshold";
import { cn, getImageUrl } from "@/lib/utils";
import { useSettingsStore } from "@/store/useSettingsStore";
import { BarcodeGenerator } from "./barcode-generator";
import { OpeningStockImportDialog } from "./import/OpeningStockImportDialog";
import { OpeningStockSheet } from "./OpeningStockSheet";
import { getProductColumns, getProductStock } from "./product-column";

// Builds the flat export dataset used by the CSV/Excel actions. The page already
// holds the full catalog in memory, so this needs no extra API request.
const buildProductExportRows = (productList, businessType) => {
  const bType = (businessType || "").toLowerCase();
  if (!["retail", "restaurant", "wholesale"].includes(bType)) {
    return productList;
  }

  const rows = [];
  productList.forEach((product) => {
    const baseRow = {
      Name: product.name || "",
      Code: product.code || "",
      SKU: product.sku || "",
      Barcode: product.barcode || "",
      "Main Category": product.main_category?.name || "",
      "Sub Category": product.sub_category?.name || "",
      Brand: product.brand?.name || "",
      Unit: product.unit?.name || "",
      "Cost Price": product.cost_price || 0,
      "Selling Price": product.selling_price || 0,
      "MRP Price": product.mrp_price || 0,
      "Wholesale Price": product.wholesale_price || 0,
      "Stock Qty": product.stock_quantity || 0,
      "Batch Number": product.batches?.[0]?.batch_number || "",
      "Expiry Date": product.batches?.[0]?.expiry_date
        ? new Date(product.batches[0].expiry_date).toLocaleDateString()
        : "",
      "Low Stock Threshold": product.low_stock_threshold || "",
      Description: product.description || "",
      "Attribute 1 Name": "",
      "Attribute 1 Value": "",
      "Attribute 2 Name": "",
      "Attribute 2 Value": "",
      "Attribute 3 Name": "",
      "Attribute 3 Value": "",
    };

    if (product.variants && product.variants.length > 0) {
      product.variants.forEach((variant) => {
        const variantRow = { ...baseRow };
        variantRow["SKU"] = variant.sku || baseRow["SKU"];
        variantRow["Barcode"] = variant.barcode || baseRow["Barcode"];
        variantRow["Cost Price"] = variant.cost_price || baseRow["Cost Price"];
        variantRow["Selling Price"] =
          variant.price || variant.selling_price || baseRow["Selling Price"];
        variantRow["MRP Price"] = variant.mrp_price || baseRow["MRP Price"];
        variantRow["Wholesale Price"] =
          variant.wholesale_price || baseRow["Wholesale Price"];
        variantRow["Stock Qty"] =
          variant.stock_quantity || baseRow["Stock Qty"];
        variantRow["Batch Number"] =
          variant.batches?.[0]?.batch_number || baseRow["Batch Number"];
        variantRow["Expiry Date"] = variant.batches?.[0]?.expiry_date
          ? new Date(variant.batches[0].expiry_date).toLocaleDateString()
          : baseRow["Expiry Date"];

        if (variant.attribute_values) {
          variant.attribute_values.forEach((attr, idx) => {
            if (idx < 3) {
              variantRow[`Attribute ${idx + 1} Name`] =
                attr.attribute?.name || "";
              variantRow[`Attribute ${idx + 1} Value`] = attr.value || "";
            }
          });
        }
        rows.push(variantRow);
      });
    } else {
      rows.push(baseRow);
    }
  });

  return rows;
};

// ----------------------------------------------------------------------
// 2. Helper Components
// ----------------------------------------------------------------------

const ProductDetailSheet = ({
  product,
  isOpen,
  onClose,
  onEditVariant,
  onEditProduct,
  onPrintBarcode,
  onOpenOpeningStock,
}) => {
  const { formatCurrency } = useCurrency();
  const { canViewCost } = usePermission();
  const hasCostPermission = canViewCost ? canViewCost() : false;
  const [activeTab, setActiveTab] = React.useState("overview"); // "overview" | "inventory" | "description"
  const [previewImageIndex, setPreviewImageIndex] = React.useState(null);

  if (!product) return null;

  let totalProductStock = 0;
  let minPrice = Infinity;
  let maxPrice = -Infinity;
  let minCost = Infinity;
  let maxCost = -Infinity;
  let totalBatches = 0;

  (product.variants || []).forEach((v) => {
    const vStock =
      v.stocks && v.stocks.length > 0
        ? v.stocks.reduce((sum, s) => sum + parseFloat(s.quantity || 0), 0)
        : v.batches && v.batches.length > 0
          ? v.batches.reduce((sum, b) => sum + parseFloat(b.quantity || 0), 0)
          : parseFloat(v.stock_quantity || 0);
    totalProductStock += vStock;

    if (v.batches && v.batches.length > 0) {
      totalBatches += v.batches.length;
    }

    const p = parseFloat(v.price || 0);
    if (p < minPrice) minPrice = p;
    if (p > maxPrice) maxPrice = p;

    const c = parseFloat(v.cost_price || 0);
    if (c < minCost) minCost = c;
    if (c > maxCost) maxCost = c;
  });

  const copyToClipboard = (text, label) => {
    if (!text || text === "-") return;
    navigator.clipboard.writeText(text);
    toast.success(`${label} copied to clipboard!`);
  };

  const productImg = getImageUrl(product.image || product.variants?.[0]?.image);

  let productImages = [];
  if (product.image) {
    try {
      const parsed = JSON.parse(product.image);
      if (Array.isArray(parsed)) {
        productImages = parsed
          .map((p) => getImageUrl(p))
          .filter(Boolean)
          .map((src) => ({ src, badge: null }));
      }
    } catch (e) {
      const single = getImageUrl(product.image);
      if (single) productImages = [{ src: single, badge: null }];
    }
  }

  // Merge variant images into the gallery (Shopify variant images can be
  // stored only on the variant, not on the product) and badge them.
  if (Array.isArray(product.variants)) {
    for (const v of product.variants) {
      const src = getImageUrl(v.image);
      if (!src) continue;
      const existing = productImages.find((i) => i.src === src);
      if (existing) {
        if (v.is_default) existing.badge = "Default";
        else if (!existing.badge) existing.badge = "Variant";
      } else {
        productImages.push({
          src,
          badge: v.is_default ? "Default" : "Variant",
        });
      }
    }
  }

  const handleDownloadImage = async (url, filename) => {
    try {
      const res = await fetch(url);
      const blob = await res.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = filename || `product-${product.code || product.id || "image"}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(blobUrl);
      toast.success("Image downloaded successfully");
    } catch {
      window.open(url, "_blank");
    }
  };

  const primaryVariant = product.variants?.[0];
  const displaySku = product.sku || primaryVariant?.sku || "-";
  const displayBarcode = product.barcode || primaryVariant?.barcode || "-";
  const priceDisplay =
    minPrice === Infinity
      ? "-"
      : minPrice === maxPrice
        ? formatCurrency(minPrice)
        : `${formatCurrency(minPrice)} – ${formatCurrency(maxPrice)}`;
  const costDisplay =
    minCost === Infinity
      ? "-"
      : minCost === maxCost
        ? formatCurrency(minCost)
        : `${formatCurrency(minCost)} – ${formatCurrency(maxCost)}`;

  return (
    <Sheet open={isOpen} onOpenChange={onClose}>
      <SheetContent className="w-full sm:max-w-2xl md:max-w-3xl lg:max-w-4xl flex flex-col h-full p-0 overflow-hidden bg-[#fafafa] dark:bg-[#111214] border-l border-[#e1e3e5] dark:border-[#2e3035] shadow-2xl [&>button]:hidden">
        {/* Compact Hero Header */}
        <SheetHeader className="px-4 py-3 border-b border-[#e1e3e5] dark:border-[#2e3035] bg-white dark:bg-[#1a1b1e] shrink-0">
          <div className="flex items-center justify-between gap-3">
            {/* Left: Thumbnail & Identifiers */}
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div
                onClick={() => productImg && setPreviewImageIndex(0)}
                className={cn(
                  "relative rounded-lg border border-[#dcdfe3] dark:border-[#2e3035] overflow-hidden bg-[#f7f7f8] dark:bg-[#222428] shrink-0 h-11 w-11 flex items-center justify-center group",
                  productImg && "cursor-pointer hover:border-indigo-500 hover:ring-2 hover:ring-indigo-500/20 transition-all"
                )}
              >
                {productImg ? (
                  <>
                    <img
                      src={productImg}
                      alt={product.name}
                      className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-110"
                    />
                    <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <Maximize2 className="size-3 text-white drop-shadow-xs" />
                    </div>
                  </>
                ) : (
                  <Package className="h-5 w-5 text-[#8c9196] dark:text-[#9ca3af]" />
                )}
                {productImages.length > 1 && (
                  <span className="absolute bottom-0.5 right-0.5 bg-black/75 text-[9px] text-white px-1 rounded font-mono leading-tight">
                    +{productImages.length - 1}
                  </span>
                )}
              </div>

              <div className="flex flex-col min-w-0 flex-1">
                <div className="flex items-center gap-2 min-w-0">
                  <SheetTitle className="text-sm font-medium text-[#1a1a1a] dark:text-[#f3f4f6] truncate leading-tight">
                    {product.name}
                  </SheetTitle>
                  <Badge
                    variant={product.is_active ? "success" : "slate"}
                    className="h-5 shrink-0 px-2 py-0 text-[10px] font-semibold uppercase tracking-wider shadow-none"
                  >
                    {product.is_active ? "Active" : "Draft"}
                  </Badge>
                </div>

                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#616161] dark:text-[#9ca3af] font-normal mt-0.5">
                  <span className="flex items-center gap-1 font-mono">
                    SKU:
                    <span className="text-[#1a1a1a] dark:text-[#f3f4f6]">
                      {displaySku}
                    </span>
                    {displaySku !== "-" && (
                      <button
                        onClick={() => copyToClipboard(displaySku, "SKU")}
                        className="hover:text-[#005bd3] dark:hover:text-[#4790fd] transition-colors"
                        title="Copy SKU"
                      >
                        <Copy className="size-2.5" />
                      </button>
                    )}
                  </span>
                  <span>•</span>
                  <span>
                    {product.variants?.length || 1}{" "}
                    {(product.variants?.length || 1) === 1
                      ? "variant"
                      : "variants"}
                  </span>
                  <span>•</span>
                  <span>{product.main_category?.name || "Uncategorized"}</span>
                </div>
              </div>
            </div>

            {/* Right: Quick Action Buttons & Close */}
            <div className="flex items-center gap-1.5 shrink-0">
              {onPrintBarcode && (
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs font-normal px-2.5 gap-1.5 border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#1a1b1e] text-[#303030] dark:text-[#f3f4f6] hover:bg-[#f1f2f4] dark:hover:bg-[#25272c] rounded-md"
                  onClick={() => onPrintBarcode(product)}
                  title="Print Barcode Labels"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Barcode</span>
                </Button>
              )}

              {onEditProduct && (
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs font-normal px-2.5 gap-1.5 border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#1a1b1e] text-[#303030] dark:text-[#f3f4f6] hover:bg-[#f1f2f4] dark:hover:bg-[#25272c] rounded-md"
                  onClick={() => onEditProduct(product)}
                  title="Edit Product"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Edit</span>
                </Button>
              )}

              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 rounded-md hover:bg-[#f1f2f4] dark:hover:bg-[#25272c] text-[#616161] dark:text-[#9ca3af] hover:text-[#1a1a1a] dark:hover:text-[#f3f4f6]"
                onClick={() => onClose()}
                title="Close sheet"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Navigation Sub-Tabs to conserve space */}
          <div className="flex items-center gap-4 mt-2.5 border-t border-[#f1f2f4] dark:border-[#26282d] pt-2">
            <button
              onClick={() => setActiveTab("overview")}
              className={cn(
                "text-xs font-normal pb-1 border-b-2 transition-all cursor-pointer",
                activeTab === "overview"
                  ? "border-[#005bd3] dark:border-[#4790fd] text-[#005bd3] dark:text-[#4790fd]"
                  : "border-transparent text-[#616161] dark:text-[#9ca3af] hover:text-[#1a1a1a] dark:hover:text-[#f3f4f6]",
              )}
            >
              Overview &amp; Variants
            </button>
            <button
              onClick={() => setActiveTab("inventory")}
              className={cn(
                "text-xs font-normal pb-1 border-b-2 transition-all cursor-pointer flex items-center gap-1.5",
                activeTab === "inventory"
                  ? "border-[#005bd3] dark:border-[#4790fd] text-[#005bd3] dark:text-[#4790fd]"
                  : "border-transparent text-[#616161] dark:text-[#9ca3af] hover:text-[#1a1a1a] dark:hover:text-[#f3f4f6]",
              )}
            >
              <span>Stock &amp; Batches</span>
              {totalBatches > 0 && (
                <span className="bg-[#f1f2f4] dark:bg-[#25272c] text-[#616161] dark:text-[#9ca3af] px-1.5 py-0.2 rounded-full text-[10px]">
                  {totalBatches}
                </span>
              )}
            </button>
            {product.description && (
              <button
                onClick={() => setActiveTab("description")}
                className={cn(
                  "text-xs font-normal pb-1 border-b-2 transition-all cursor-pointer",
                  activeTab === "description"
                    ? "border-[#005bd3] dark:border-[#4790fd] text-[#005bd3] dark:text-[#4790fd]"
                    : "border-transparent text-[#616161] dark:text-[#9ca3af] hover:text-[#1a1a1a] dark:hover:text-[#f3f4f6]",
                )}
              >
                Description
              </button>
            )}
          </div>
        </SheetHeader>

        <ScrollArea className="flex-1 bg-[#f7f7f8] dark:bg-[#0f0f11] min-h-0">
          <div className="p-3.5 sm:p-4 space-y-3 min-w-0 max-w-full">
            {activeTab === "overview" && (
              <>
                {/* 1. Professional High-Contrast KPI Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {/* Stock Card */}
                  <div className="bg-white dark:bg-[#1a1b1e] p-3 rounded-lg border border-[#e1e3e5] dark:border-[#2e3035] flex flex-col justify-between shadow-2xs hover:border-[#c9cccf] dark:hover:border-[#3e4249] transition-all">
                    <span className="text-xs font-medium text-[#616161] dark:text-[#9ca3af]">
                      On Hand
                    </span>
                    <div className="flex items-baseline gap-1 mt-1.5">
                      <span
                        className={cn(
                          "text-base font-bold tabular-nums",
                          totalProductStock > 0
                            ? "text-[#166534] dark:text-[#4ade80]"
                            : "text-[#991b1b] dark:text-[#f87171]",
                        )}
                      >
                        {totalProductStock.toLocaleString()}
                      </span>
                      <span className="text-[11px] font-medium text-[#616161] dark:text-[#9ca3af]">
                        {product.unit?.name || "Units"}
                      </span>
                    </div>
                  </div>

                  {/* Selling Price Card */}
                  <div className="bg-white dark:bg-[#1a1b1e] p-3 rounded-lg border border-[#e1e3e5] dark:border-[#2e3035] flex flex-col justify-between shadow-2xs hover:border-[#c9cccf] dark:hover:border-[#3e4249] transition-all">
                    <span className="text-xs font-medium text-[#616161] dark:text-[#9ca3af]">
                      Selling Price
                    </span>
                    <span className="text-base font-bold text-[#0f172a] dark:text-[#f8fafc] mt-1.5 truncate tabular-nums">
                      {priceDisplay}
                    </span>
                  </div>

                  {/* Cost Price Card */}
                  <div className="bg-white dark:bg-[#1a1b1e] p-3 rounded-lg border border-[#e1e3e5] dark:border-[#2e3035] flex flex-col justify-between shadow-2xs hover:border-[#c9cccf] dark:hover:border-[#3e4249] transition-all">
                    <span className="text-xs font-medium text-[#616161] dark:text-[#9ca3af]">
                      Cost Price
                    </span>
                    <span className="text-base font-bold text-[#0f172a] dark:text-[#f8fafc] mt-1.5 truncate tabular-nums">
                      {costDisplay}
                    </span>
                  </div>

                  {/* Classification Card */}
                  <div className="bg-white dark:bg-[#1a1b1e] p-3 rounded-lg border border-[#e1e3e5] dark:border-[#2e3035] flex flex-col justify-between shadow-2xs hover:border-[#c9cccf] dark:hover:border-[#3e4249] transition-all">
                    <span className="text-xs font-medium text-[#616161] dark:text-[#9ca3af]">
                      Classification
                    </span>
                    <span className="text-sm font-semibold text-[#1e293b] dark:text-[#f1f5f9] mt-1.5 truncate">
                      {product.brand?.name ? `${product.brand.name} • ` : ""}
                      {product.main_category?.name || "General"}
                    </span>
                  </div>
                </div>

                {/* 2. Compact 2-Column Info Matrix (Clean & Dense with Color Accents) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 bg-white dark:bg-[#1a1b1e] rounded-lg border border-[#e1e3e5] dark:border-[#2e3035] p-4 text-xs">
                  {/* Left Column */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between py-2 border-b border-[#f1f2f4] dark:border-[#26282d]">
                      <span className="text-[#616161] dark:text-[#9ca3af]">
                        SKU
                      </span>
                      <div className="flex items-center gap-1.5 font-mono text-[#1a1a1a] dark:text-[#f3f4f6]">
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#25272c] text-indigo-600 dark:text-indigo-400 border border-slate-200 dark:border-slate-700/60 font-mono text-[11px]">
                          {displaySku}
                        </span>
                        {displaySku !== "-" && (
                          <button
                            onClick={() => copyToClipboard(displaySku, "SKU")}
                            className="text-[#8c9196] hover:text-[#005bd3] dark:hover:text-[#4790fd] transition-colors"
                          >
                            <Copy className="size-3" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between py-2 border-b border-[#f1f2f4] dark:border-[#26282d]">
                      <span className="text-[#616161] dark:text-[#9ca3af]">
                        Barcode
                      </span>
                      <div className="flex items-center gap-1.5 font-mono text-[#1a1a1a] dark:text-[#f3f4f6]">
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#25272c] text-emerald-600 dark:text-emerald-400 border border-slate-200 dark:border-slate-700/60 font-mono text-[11px]">
                          {displayBarcode}
                        </span>
                        {displayBarcode !== "-" && (
                          <button
                            onClick={() =>
                              copyToClipboard(displayBarcode, "Barcode")
                            }
                            className="text-[#8c9196] hover:text-[#005bd3] dark:hover:text-[#4790fd] transition-colors"
                          >
                            <Copy className="size-3" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between py-2">
                      <span className="text-[#616161] dark:text-[#9ca3af]">
                        Primary Unit
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/40 text-[11px]">
                        {product.unit?.name || "Standard (Units)"}
                      </span>
                    </div>
                  </div>

                  {/* Right Column */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between py-2 border-b border-[#f1f2f4] dark:border-[#26282d]">
                      <span className="text-[#616161] dark:text-[#9ca3af]">
                        Sub-Category
                      </span>
                      <span className="text-[#1a1a1a] dark:text-[#f3f4f6] truncate max-w-[160px]">
                        {product.sub_category?.name ? (
                          <span className="px-2 py-0.5 rounded-full bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800/40 text-[11px]">
                            {product.sub_category.name}
                          </span>
                        ) : (
                          <span className="text-[#8c9196]">None</span>
                        )}
                      </span>
                    </div>

                    <div className="flex items-center justify-between py-2 border-b border-[#f1f2f4] dark:border-[#26282d]">
                      <span className="text-[#616161] dark:text-[#9ca3af]">
                        Tax Rate
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/40 text-[11px] font-medium tabular-nums">
                        {product.tax_rate
                          ? `${parseFloat(product.tax_rate)}%`
                          : "0%"}
                      </span>
                    </div>

                    {/* Warranty Details — Only shown if warranty/serial tracking is enabled and not explicitly no_warranty */}
                    {Boolean(
                      product.track_serials &&
                        product.default_warranty_type !== "no_warranty" &&
                        (product.default_warranty_months > 0 || product.warranty_period)
                    ) && (
                      <div className="flex items-center justify-between py-2 border-b border-[#f1f2f4] dark:border-[#26282d]">
                        <span className="text-[#616161] dark:text-[#9ca3af] flex items-center gap-1.5">
                          <Shield className="size-3.5 text-blue-600 dark:text-blue-400" />
                          Warranty
                        </span>
                        <div className="flex items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/40 text-[11px] font-semibold tabular-nums">
                            {product.default_warranty_months
                              ? `${product.default_warranty_months} Months`
                              : product.warranty_period}
                          </span>
                          {product.default_warranty_type && (
                            <span className="text-[11px] text-[#64748b] dark:text-[#94a3b8] capitalize">
                              ({product.default_warranty_type.replace(/_/g, " ")})
                            </span>
                          )}
                        </div>
                      </div>
                    )}

                    <div className="flex items-center justify-between py-2">
                      <span className="text-[#616161] dark:text-[#9ca3af]">
                        Channel Sync
                      </span>
                      <div className="flex items-center gap-1.5 text-[#1a1a1a] dark:text-[#f3f4f6]">
                        <span
                          className={cn(
                            "px-2 py-0.5 rounded-full text-[11px] font-normal border flex items-center gap-1.5",
                            product.shopify_sync_enabled
                              ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/40"
                              : "bg-slate-100 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700/50",
                          )}
                        >
                          <span
                            className={cn(
                              "size-1.5 rounded-full",
                              product.shopify_sync_enabled
                                ? "bg-emerald-500"
                                : "bg-slate-400",
                            )}
                          />
                          {product.shopify_sync_enabled
                            ? "Shopify Active"
                            : "Local Only"}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Media Strip */}
                {productImages.length > 1 && (
                  <div className="bg-white dark:bg-[#1a1b1e] rounded-lg border border-[#e1e3e5] dark:border-[#2e3035] p-2.5 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] uppercase tracking-wider font-semibold text-indigo-600 dark:text-indigo-400 block">
                        Product Images ({productImages.length})
                      </span>
                      <span className="text-[10px] text-muted-foreground">Click to view full screen</span>
                    </div>
                    <div className="flex items-center gap-2 overflow-x-auto pb-1">
                      {productImages.map((img, imgIdx) => (
                        <div
                          key={imgIdx}
                          onClick={() => setPreviewImageIndex(imgIdx)}
                          title="Click to view full screen"
                          className={cn(
                            "group relative h-14 w-14 rounded-lg border-2 overflow-hidden bg-[#f7f7f8] dark:bg-[#222428] shrink-0 transition-all shadow-xs cursor-pointer hover:scale-105 active:scale-95",
                            img.badge === "Default"
                              ? "border-[#005bd3] dark:border-[#4790fd]"
                              : img.badge === "Variant"
                                ? "border-purple-300 dark:border-purple-700"
                                : "border-indigo-200 dark:border-indigo-800/60 hover:border-indigo-500",
                          )}
                        >
                          <img
                            src={img.src}
                            alt={`${product.name} ${imgIdx + 1}`}
                            className="h-full w-full object-contain p-0.5 transition-transform duration-200 group-hover:scale-110"
                          />
                          <div className="absolute inset-0 bg-black/25 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                            <Maximize2 className="size-3 text-white drop-shadow-xs" />
                          </div>
                          {img.badge ? (
                            <span
                              className={cn(
                                "absolute bottom-0 left-0 right-0 text-[8px] leading-tight text-center text-white font-semibold py-0.5 backdrop-blur-xs",
                                img.badge === "Default"
                                  ? "bg-[#005bd3]/85"
                                  : "bg-purple-600/85",
                              )}
                            >
                              {img.badge}
                            </span>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 3. Compact Variants Table */}
                <div className="bg-white dark:bg-[#1a1b1e] rounded-lg border border-[#e1e3e5] dark:border-[#2e3035] overflow-hidden shadow-xs">
                  <div className="px-3.5 py-2.5 border-b border-[#e1e3e5] dark:border-[#2e3035] bg-[#fafafa] dark:bg-[#1f2024] flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#1a1a1a] dark:text-[#f3f4f6]">
                      Variants &amp; Pricing Matrix
                    </span>
                    <span className="text-xs text-[#475569] dark:text-[#94a3b8] font-medium bg-[#f1f5f9] dark:bg-[#252830] px-2.5 py-0.5 rounded-md border border-[#e2e8f0] dark:border-[#334155] tabular-nums">
                      {product.variants?.length || 0} variant
                      {(product.variants?.length || 0) === 1 ? "" : "s"}
                    </span>
                  </div>

                  <div className="w-full overflow-x-auto">
                    <Table className="min-w-[620px]">
                      <TableHeader className="bg-[#f7f7f8] dark:bg-[#1a1b1e] border-b border-[#e1e3e5] dark:border-[#2e3035]">
                        <TableRow className="hover:bg-transparent border-b border-[#e1e3e5] dark:border-[#2e3035]">
                          <TableHead className="h-8 py-1.5 px-3.5 text-xs font-medium text-[#616161] dark:text-[#9ca3af]">
                            Variant
                          </TableHead>
                          <TableHead className="h-8 py-1.5 px-3 text-xs font-medium text-[#616161] dark:text-[#9ca3af] text-center">
                            SKU / Barcode
                          </TableHead>
                          <TableHead className="h-8 py-1.5 px-3 text-xs font-medium text-[#616161] dark:text-[#9ca3af] text-center">
                            Stock
                          </TableHead>
                          <TableHead className="h-8 py-1.5 px-3.5 text-xs font-medium text-[#616161] dark:text-[#9ca3af] text-right">
                            Cost
                          </TableHead>
                          <TableHead className="h-8 py-1.5 px-3.5 text-xs font-medium text-[#616161] dark:text-[#9ca3af] text-right">
                            Price
                          </TableHead>
                          <TableHead className="h-8 py-1.5 px-2 text-xs font-medium text-[#616161] dark:text-[#9ca3af] text-right w-10"></TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {(product.variants || []).map((v, idx) => {
                          const variantTitle =
                            v.name ||
                            (v.attribute_values?.length > 0
                              ? v.attribute_values
                                  .map((a) => a.value)
                                  .join(" / ")
                              : `Variant ${idx + 1}`);
                          const variantImg = getImageUrl(
                            v.image || product.image,
                          );

                          const variantStock =
                            v.stocks && v.stocks.length > 0
                              ? v.stocks.reduce(
                                  (sum, s) => sum + parseFloat(s.quantity || 0),
                                  0,
                                )
                              : v.batches && v.batches.length > 0
                                ? v.batches.reduce(
                                    (sum, b) =>
                                      sum + parseFloat(b.quantity || 0),
                                    0,
                                  )
                                : parseFloat(v.stock_quantity || 0);

                          const retailPrice = parseFloat(v.price || 0);
                          const costPrice = parseFloat(v.cost_price || 0);

                          return (
                            <TableRow
                              key={v.id || idx}
                              className="border-b border-[#f1f2f4] dark:border-[#26282d] hover:bg-[#f8fafc] dark:hover:bg-[#202227] transition-colors"
                            >
                              <TableCell className="py-2 px-3.5">
                                <div className="flex items-center gap-2.5">
                                  <div
                                    onClick={() => {
                                      if (!variantImg) return;
                                      const idx = productImages.findIndex((pi) => pi.src === variantImg);
                                      if (idx >= 0) setPreviewImageIndex(idx);
                                      else {
                                        productImages.push({ src: variantImg, badge: "Variant" });
                                        setPreviewImageIndex(productImages.length - 1);
                                      }
                                    }}
                                    className={cn(
                                      "relative h-8 w-8 rounded-md border border-[#e1e3e5] dark:border-[#2e3035] overflow-hidden bg-[#f7f7f8] dark:bg-[#222428] shrink-0 flex items-center justify-center group",
                                      variantImg && "cursor-pointer hover:border-slate-400 dark:hover:border-slate-500 hover:ring-2 hover:ring-slate-400/20 transition-all"
                                    )}
                                  >
                                    {variantImg ? (
                                      <>
                                        <img
                                          src={variantImg}
                                          alt={variantTitle}
                                          className="h-full w-full object-cover transition-transform duration-150 group-hover:scale-110"
                                        />
                                        <div className="absolute inset-0 bg-black/25 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                          <Eye className="size-2.5 text-white" />
                                        </div>
                                      </>
                                    ) : (
                                      <Package className="h-4 w-4 text-[#8c9196] dark:text-[#6b7280]" />
                                    )}
                                  </div>
                                  <div className="flex flex-col min-w-0">
                                    <span className="text-xs font-medium text-[#0f172a] dark:text-[#f8fafc] truncate max-w-[180px]">
                                      {variantTitle}
                                    </span>
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      {v.is_default && (
                                        <span className="text-[10px] text-[#166534] dark:text-[#4ade80] font-medium">
                                          Default
                                        </span>
                                      )}
                                      {Boolean(
                                        product.track_serials &&
                                          (v.warranty_type
                                            ? v.warranty_type !== "no_warranty"
                                            : product.default_warranty_type !== "no_warranty") &&
                                          (v.warranty_period_months > 0 ||
                                            v.warranty_period ||
                                            product.default_warranty_months > 0)
                                      ) && (
                                        <span className="inline-flex items-center gap-0.5 text-[10px] text-[#2563eb] dark:text-[#60a5fa] font-medium tabular-nums">
                                          <Shield className="size-2.5" />
                                          {v.warranty_period_months
                                            ? `${v.warranty_period_months}M`
                                            : v.warranty_period
                                              ? v.warranty_period
                                              : `${product.default_warranty_months}M`}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              </TableCell>

                              <TableCell className="py-2 px-3 text-center">
                                <div className="flex flex-col items-center">
                                  <span className="text-xs font-mono font-medium text-[#2563eb] dark:text-[#60a5fa] tabular-nums">
                                    {v.sku || "-"}
                                  </span>
                                  {v.barcode && (
                                    <span className="text-[11px] font-mono text-[#64748b] dark:text-[#94a3b8] tabular-nums">
                                      {v.barcode}
                                    </span>
                                  )}
                                </div>
                              </TableCell>

                              <TableCell className="py-2 px-3 text-center">
                                <span
                                  className={cn(
                                    "inline-flex items-center justify-center min-w-[28px] px-2 py-0.5 rounded text-xs font-semibold tabular-nums",
                                    variantStock > 0
                                      ? "text-[#166534] dark:text-[#4ade80] bg-[#f0fdf4] dark:bg-[#14532d]/25 border border-[#bbf7d0] dark:border-[#166534]"
                                      : "text-[#991b1b] dark:text-[#f87171] bg-[#fef2f2] dark:bg-[#7f1d1d]/25 border border-[#fecaca] dark:border-[#991b1b]",
                                  )}
                                >
                                  {variantStock}
                                </span>
                              </TableCell>

                              <TableCell className="py-2 px-3.5 text-right">
                                <span className="text-xs font-semibold text-[#92400e] dark:text-[#fbbf24] tabular-nums">
                                  {formatCurrency(costPrice)}
                                </span>
                              </TableCell>

                              <TableCell className="py-2 px-3.5 text-right">
                                <span className="text-xs font-semibold text-[#166534] dark:text-[#4ade80] tabular-nums">
                                  {formatCurrency(retailPrice)}
                                </span>
                              </TableCell>

                              <TableCell className="py-2 px-2 text-right">
                                {onEditVariant && (
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-6 w-6 text-[#64748b] dark:text-[#94a3b8] hover:text-[#0f172a] dark:hover:text-[#f8fafc] hover:bg-[#f1f5f9] dark:hover:bg-[#252830] rounded cursor-pointer"
                                    title="Edit Variant"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onEditVariant(v);
                                    }}
                                  >
                                    <Edit3 className="h-3.5 w-3.5" />
                                  </Button>
                                )}
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              </>
            )}

            {/* Tab: Stock & Batches */}
            {activeTab === "inventory" && (
              <div className="space-y-4">
                {(product.variants || []).map((v, vIdx) => {
                  const vTitle =
                    v.name ||
                    (v.attribute_values?.length > 0
                      ? v.attribute_values.map((a) => a.value).join(" / ")
                      : (product.variants?.length > 1 ? `Variant ${vIdx + 1}` : null));
                  const hasBatches = v.batches && v.batches.length > 0;
                  const hasStocks = v.stocks && v.stocks.length > 0;
                  const isMultiVariant = (product.variants || []).length > 1;

                  return (
                    <div
                      key={v.id || vIdx}
                      className="bg-card rounded-lg border border-border overflow-hidden shadow-xs"
                    >
                      {/* Variant header only if product has multiple variants */}
                      {isMultiVariant && (
                        <div className="px-4 py-2.5 border-b border-border bg-muted/30 flex items-center justify-between">
                          <span className="font-semibold text-xs text-foreground">
                            {vTitle}
                          </span>
                          <span className="text-[11px] font-mono text-muted-foreground bg-muted px-2 py-0.5 rounded border border-border/50">
                            SKU: {v.sku || "-"}
                          </span>
                        </div>
                      )}

                      {/* Batches Table directly in card */}
                      {hasBatches ? (
                        <div className="overflow-x-auto">
                          <table className="w-full text-xs">
                            <thead>
                              <tr className="border-b border-border bg-muted/40 text-muted-foreground text-[11px] font-medium">
                                <th className="py-2.5 px-4 text-left font-medium">Batch</th>
                                <th className="py-2.5 px-3 text-left font-medium">Supplier / Source</th>
                                <th className="py-2.5 px-3 text-left font-medium">Expiry</th>
                                {hasCostPermission && (
                                  <th className="py-2.5 px-3 text-right font-medium">Cost Price</th>
                                )}
                                <th className="py-2.5 pr-4 pl-3 text-right font-medium">Available</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-border/60">
                              {v.batches.map((batch) => {
                                const supplierName =
                                  batch.Supplier?.name ||
                                  batch.supplier?.name ||
                                  batch.grn_items?.[0]?.grn?.supplier?.name ||
                                  product.supplier?.name ||
                                  (product.suppliers?.length > 0 ? product.suppliers[0]?.name : null);

                                const isOpeningStock = !supplierName && (batch.opening_stock_id || batch.opening);
                                const batchCost = batch.cost_price !== undefined && batch.cost_price !== null && batch.cost_price !== ""
                                  ? parseFloat(batch.cost_price)
                                  : (v.cost_price ? parseFloat(v.cost_price) : null);
                                const rawQty = parseFloat(batch.quantity || 0);

                                return (
                                  <tr key={batch.id} className="hover:bg-muted/20 transition-colors">
                                    <td className="py-3 px-4">
                                      <span className="font-mono text-xs font-semibold text-foreground">
                                        #{batch.batch_number || "BATCH"}
                                      </span>
                                    </td>
                                    <td className="py-3 px-3">
                                      <div className="flex items-center gap-1.5 text-xs text-foreground">
                                        <Truck className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                                        {supplierName ? (
                                          <span className="font-medium truncate max-w-[160px]" title={supplierName}>
                                            {supplierName}
                                          </span>
                                        ) : isOpeningStock ? (
                                          <span className="font-medium text-emerald-600 dark:text-emerald-400">
                                            Opening Stock
                                          </span>
                                        ) : (
                                          <span className="text-muted-foreground/60 italic">
                                            Direct Stock
                                          </span>
                                        )}
                                      </div>
                                    </td>
                                    <td className="py-3 px-3 text-xs text-muted-foreground">
                                      {batch.expiry_date ? (
                                        new Date(batch.expiry_date).toLocaleDateString("en-US", {
                                          year: "numeric",
                                          month: "short",
                                          day: "numeric",
                                        })
                                      ) : (
                                        <span className="text-muted-foreground/40">—</span>
                                      )}
                                    </td>
                                    {hasCostPermission && (
                                      <td className="py-3 px-3 text-right text-xs font-medium tabular-nums text-foreground">
                                        {batchCost !== null ? formatCurrency(batchCost) : "—"}
                                      </td>
                                    )}
                                    <td className="py-3 pr-4 pl-3 text-right">
                                      <span className="inline-flex items-center justify-end font-semibold tabular-nums text-xs text-foreground">
                                        {Number.isInteger(rawQty) ? rawQty : rawQty.toFixed(2)}
                                        <span className="text-[11px] font-normal text-muted-foreground ml-1">
                                          {product.unit?.short_name || "units"}
                                        </span>
                                      </span>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      ) : hasStocks ? (
                        <div className="p-4 flex items-center justify-between text-xs text-muted-foreground">
                          <span>Branch Stock</span>
                          <span className="font-semibold text-foreground bg-muted px-2.5 py-1 rounded border border-border/50">
                            {v.stocks.reduce(
                              (sum, s) => sum + parseFloat(s.quantity || 0),
                              0,
                            )}{" "}
                            {product.unit?.short_name || "units"}
                          </span>
                        </div>
                      ) : (
                        <div className="p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                          <div className="flex items-start gap-3">
                            <div className="h-8 w-8 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
                              <Layers className="h-4 w-4" />
                            </div>
                            <div className="space-y-0.5">
                              <p className="text-xs font-semibold text-foreground">
                                No stock received yet
                              </p>
                              <p className="text-[11px] text-muted-foreground">
                                Batches will appear here once inventory is received via GRN or Opening Stock.
                              </p>
                            </div>
                          </div>
                          {onOpenOpeningStock && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={onOpenOpeningStock}
                              className="h-8 px-3 text-xs font-medium gap-1.5 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/60 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 shrink-0 self-end sm:self-center"
                            >
                              <PlusCircle className="h-3.5 w-3.5" />
                              Add Opening Stock
                            </Button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Tab: Description */}
            {activeTab === "description" && product.description && (
              <div className="bg-white dark:bg-[#1a1b1e] rounded-lg border border-[#e1e3e5] dark:border-[#2e3035] p-3.5 space-y-2 shadow-xs">
                <span className="text-[10px] uppercase tracking-wider font-semibold text-indigo-600 dark:text-indigo-400 block">
                  Product Description
                </span>
                <div
                  className="text-xs font-normal text-[#303030] dark:text-[#e4e5e7] leading-relaxed max-w-full break-words [&_p]:mb-2 last:[&_p]:mb-0 [&_ul]:list-disc [&_ul]:pl-4"
                  dangerouslySetInnerHTML={{ __html: product.description }}
                />
              </div>
            )}
          </div>
        </ScrollArea>

        {/* Ultra-Compact Footer */}
        <div className="px-4 py-2.5 border-t border-[#e1e3e5] dark:border-[#2e3035] bg-white dark:bg-[#1a1b1e] flex items-center justify-between shrink-0">
          <div className="text-[11px] text-[#616161] dark:text-[#9ca3af]">
            Product ID:{" "}
            <span className="font-mono text-[#1a1a1a] dark:text-[#f3f4f6]">
              {product.id?.slice(0, 8)}...
            </span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="text-xs font-normal h-7 px-3 border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#1a1b1e] hover:bg-[#f7f7f8] dark:hover:bg-[#25272c] text-[#303030] dark:text-[#f3f4f6] rounded-md cursor-pointer"
            onClick={() => onClose()}
          >
            Close
          </Button>
        </div>
      </SheetContent>

      {/* Full-screen Image Preview & Download Dialog */}
      <Dialog
        open={previewImageIndex !== null}
        onOpenChange={(open) => !open && setPreviewImageIndex(null)}
      >
        <DialogContent
          showCloseButton={false}
          className="max-w-[92vw] sm:max-w-2xl md:max-w-3xl lg:max-w-4xl p-0 overflow-hidden bg-black/95 text-white border-white/10 shadow-2xl backdrop-blur-md rounded-2xl gap-0"
        >
          {previewImageIndex !== null && productImages[previewImageIndex] && (
            <div className="relative flex flex-col items-center justify-center min-h-[60vh] max-h-[85vh]">
              {/* Header Bar */}
              <div className="absolute top-0 inset-x-0 p-4 flex items-center justify-between z-20 bg-gradient-to-b from-black/80 via-black/40 to-transparent">
                <div className="flex items-center gap-2 text-xs font-medium text-white/90">
                  <DialogTitle className="text-sm font-semibold text-white truncate max-w-[280px] sm:max-w-md">
                    {product.name}
                  </DialogTitle>
                  <span className="text-white/60 font-mono text-[11px]">
                    ({previewImageIndex + 1} of {productImages.length})
                  </span>
                  {productImages[previewImageIndex].badge && (
                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-white/20 text-white">
                      {productImages[previewImageIndex].badge}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-8 px-2.5 rounded-lg text-white hover:bg-white/20 hover:text-white text-xs gap-1.5 transition-colors"
                    onClick={() =>
                      handleDownloadImage(
                        productImages[previewImageIndex].src,
                        `${product.name.toLowerCase().replace(/[^a-z0-9]/g, "-")}-${previewImageIndex + 1}.png`
                      )
                    }
                    title="Download Image"
                  >
                    <Download className="size-3.5" />
                    <span className="hidden sm:inline">Download</span>
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 rounded-lg text-white hover:bg-white/20 hover:text-white"
                    onClick={() => window.open(productImages[previewImageIndex].src, "_blank")}
                    title="Open in new tab"
                  >
                    <ExternalLink className="size-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 rounded-lg text-white/80 hover:bg-white/20 hover:text-white"
                    onClick={() => setPreviewImageIndex(null)}
                    title="Close preview"
                  >
                    <X className="size-4" />
                  </Button>
                </div>
              </div>

              {/* Main Image Container */}
              <div className="w-full flex-1 flex items-center justify-center p-6 pt-16 pb-16 overflow-hidden">
                <img
                  src={productImages[previewImageIndex].src}
                  alt={product.name}
                  className="max-h-[68vh] w-auto max-w-full object-contain rounded-lg drop-shadow-2xl select-none"
                />
              </div>

              {/* Previous / Next Navigation Arrows */}
              {productImages.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setPreviewImageIndex((prev) =>
                        prev === 0 ? productImages.length - 1 : prev - 1
                      );
                    }}
                    className="absolute left-3 top-1/2 -translate-y-1/2 size-10 rounded-full bg-white/10 hover:bg-white/25 text-white flex items-center justify-center backdrop-blur-xs transition-all hover:scale-110 active:scale-95 z-20"
                    title="Previous image"
                  >
                    <ChevronLeft className="size-5" />
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setPreviewImageIndex((prev) =>
                        prev === productImages.length - 1 ? 0 : prev + 1
                      );
                    }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 size-10 rounded-full bg-white/10 hover:bg-white/25 text-white flex items-center justify-center backdrop-blur-xs transition-all hover:scale-110 active:scale-95 z-20"
                    title="Next image"
                  >
                    <ChevronRight className="size-5" />
                  </button>
                </>
              )}

              {/* Bottom Thumbnail Strip */}
              {productImages.length > 1 && (
                <div className="absolute bottom-3 inset-x-0 flex items-center justify-center gap-2 z-20 px-4 overflow-x-auto">
                  <div className="flex items-center gap-2 p-1.5 rounded-xl bg-black/60 backdrop-blur-md border border-white/10">
                    {productImages.map((img, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setPreviewImageIndex(i)}
                        className={cn(
                          "size-10 rounded-lg overflow-hidden border-2 transition-all shrink-0 bg-white/5",
                          i === previewImageIndex
                            ? "border-white ring-2 ring-white/30 scale-105"
                            : "border-transparent opacity-60 hover:opacity-100"
                        )}
                      >
                        <img src={img.src} alt="" className="size-full object-contain p-0.5" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </Sheet>
  );
};

/**
 * Renders the Title and Icon for the page header.
 */
const HeaderContent = React.memo(() => (
  <PageHeader
    title="Products"
    icon={Package}
  />
));

const ProductBulkActions = React.memo(
  ({ table, onDelete, onDeactivate, onActivate, onPrint }) => {
    if (!table) return null;

    const selectedRows = table.getFilteredSelectedRowModel().rows;
    const numSelected = selectedRows.length;
    const selectedIds = selectedRows.map((row) => row.original.id);

    return (
      <div className="py-0.5 space-y-0.5">
        <DropdownMenuItem
          className="text-xs font-normal rounded-lg px-2.5 py-1.5 cursor-pointer flex items-center gap-2"
          disabled={numSelected === 0}
          onClick={() => {
            onActivate(selectedIds);
            table.resetRowSelection();
          }}
        >
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
          <span>Activate Selection</span>
        </DropdownMenuItem>

        <DropdownMenuItem
          className="text-xs font-normal rounded-lg px-2.5 py-1.5 cursor-pointer flex items-center gap-2"
          disabled={numSelected === 0}
          onClick={() => {
            onDeactivate(selectedIds);
            table.resetRowSelection();
          }}
        >
          <ShieldAlert className="h-3.5 w-3.5 text-amber-500" />
          <span>Suspend Selection</span>
        </DropdownMenuItem>

        <DropdownMenuSeparator className="my-1" />

        <DropdownMenuItem
          variant="destructive"
          className="text-xs font-normal rounded-lg px-2.5 py-1.5 cursor-pointer flex items-center gap-2"
          disabled={numSelected === 0}
          onClick={() => {
            onDelete(selectedIds);
            table.resetRowSelection();
          }}
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span>Delete Permanently</span>
        </DropdownMenuItem>
      </div>
    );
  },
);

/**
 * Helper to get initials from name
 */
const getInitials = (name) => {
  if (!name) return "P";
  const words = name.trim().split(/\s+/);
  return words.length > 1
    ? (words[0][0] + words[words.length - 1][0]).toUpperCase()
    : name.substring(0, 2).toUpperCase();
};

/**
 * Renders a single product card for the Grid View
 */
const ProductGridCard = ({
  row,
  onEdit,
  onDuplicate,
  onDelete,
  onToggleStatus,
  onPrintBarcode,
  onViewVariants,
  canEdit,
  canDelete,
  canToggleStatus,
  showImages,
}) => {
  const [isImageOpen, setIsImageOpen] = useState(false);
  const { formatCurrency } = useCurrency();
  const product = row.original;
  const isSelected = row.getIsSelected();

  let imagePath = null;
  if (product.image) {
    try {
      const images = JSON.parse(product.image);
      if (Array.isArray(images) && images.length > 0) imagePath = images[0];
    } catch (e) {
      imagePath = product.image;
    }
  }

  if (!imagePath && product.variants && product.variants.length > 0) {
    const vImage = product.variants[0].image;
    if (vImage) {
      try {
        const images = JSON.parse(vImage);
        if (Array.isArray(images) && images.length > 0) imagePath = images[0];
      } catch (e) {
        imagePath = vImage;
      }
    }
  }

  const apiBaseUrl =
    process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:5000/api/v1";
  const baseUrl = apiBaseUrl.replace(/\/api\/v[0-9]+/, "");

  const cleanPath = imagePath
    ? imagePath.replace(/^['"[\]]+|['"[\]]+$/g, "").trim()
    : null;
  const imageUrl = cleanPath
    ? cleanPath.startsWith("http") || cleanPath.startsWith("//")
      ? cleanPath
      : `${baseUrl}/${cleanPath}`
    : null;
  const initials = getInitials(product.name);

  // --- Industrial scan info: price range + total stock across variants ---
  let totalStock = 0;
  let minPrice = Infinity;
  let maxPrice = -Infinity;
  (product.variants || []).forEach((v) => {
    const vStock =
      v.stocks && v.stocks.length > 0
        ? v.stocks.reduce((sum, s) => sum + parseFloat(s.quantity || 0), 0)
        : v.batches && v.batches.length > 0
          ? v.batches.reduce((sum, b) => sum + parseFloat(b.quantity || 0), 0)
          : parseFloat(v.stock_quantity || 0);
    totalStock += vStock;
    const p = parseFloat(v.price || 0);
    if (p < minPrice) minPrice = p;
    if (p > maxPrice) maxPrice = p;
  });
  const hasPrice = minPrice !== Infinity;
  const priceLabel = !hasPrice
    ? "—"
    : minPrice === maxPrice
      ? formatCurrency(minPrice)
      : `${formatCurrency(minPrice)} – ${formatCurrency(maxPrice)}`;
  const skuLabel =
    product.sku ||
    (product.variants?.length > 1
      ? "Multi-Variant"
      : product.variants?.[0]?.sku || "—");
  const inStock = totalStock > 0;
  const unitLabel = product.unit?.name || "";

  return (
    <>
      <div
        onClick={() => onViewVariants(product)}
        className={cn(
          "group relative flex flex-col gap-3 p-4 rounded-xl border transition-colors cursor-pointer",
          isSelected
            ? "bg-emerald-500/5 border-emerald-500/40"
            : "bg-card border-border hover:border-emerald-500/30 hover:shadow-sm",
        )}
      >
        {/* Top Action Bar */}
        <div
          className="flex items-center justify-between"
          onClick={(e) => e.stopPropagation()}
        >
          <Checkbox
            checked={isSelected}
            onCheckedChange={(val) => row.toggleSelected(!!val)}
            className="h-4 w-4 rounded border-border data-[state=checked]:bg-emerald-600 data-[state=checked]:border-emerald-600"
          />

          <div className="flex items-center gap-1.5">
            <StatusBadge
              value={product.is_active}
              showIcon={false}
              className="text-[11px] font-bold h-5 px-2 border-none shadow-none rounded"
            />

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  className="h-7 w-7 p-0 rounded-md hover:bg-muted"
                >
                  <MoreHorizontal className="h-4 w-4 text-muted-foreground" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className="w-48 rounded-md border-border shadow-2xl p-2 animate-in zoom-in-95"
              >
                <DropdownMenuItem
                  onClick={() => onEdit(product)}
                  className="rounded-md px-3 py-2 focus:bg-slate-50 dark:focus:bg-slate-900 cursor-pointer flex items-center gap-3"
                >
                  <Edit3 className="h-3.5 w-3.5 text-slate-400" />
                  <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    Edit Details
                  </span>
                </DropdownMenuItem>
                {onDuplicate && (
                  <DropdownMenuItem
                    onClick={() => onDuplicate(product)}
                    className="rounded-md px-3 py-2 focus:bg-slate-50 dark:focus:bg-slate-900 cursor-pointer flex items-center gap-3"
                  >
                    <Copy className="h-3.5 w-3.5 text-slate-400" />
                    <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                      Duplicate
                    </span>
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem
                  onClick={() => onPrintBarcode(product)}
                  disabled={!product.variants || product.variants.length === 0}
                  className="rounded-md px-3 py-2 cursor-pointer flex items-center gap-3 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Printer className="h-3.5 w-3.5 text-emerald-600" />
                  <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    Print Label
                  </span>
                </DropdownMenuItem>
                <DropdownMenuSeparator className="my-1 opacity-50" />
                <DropdownMenuItem
                  onClick={() => onToggleStatus(product)}
                  className="rounded-md px-3 py-2 cursor-pointer flex items-center gap-3 text-emerald-600"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span className="text-sm font-medium">
                    {product.is_active ? "Suspend" : "Activate"}
                  </span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => onDelete(product.id)}
                  className="rounded-md px-3 py-2 cursor-pointer flex items-center gap-3 text-red-500"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span className="text-sm font-medium">Delete</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {/* Identity: thumb + name + SKU */}
        <div className="flex items-center gap-3">
          {showImages && (
            <div
              className="h-12 w-12 shrink-0 rounded-lg overflow-hidden bg-muted flex items-center justify-center cursor-pointer"
              onClick={(e) => {
                e.stopPropagation(); // prevent opening the variant view
                if (imageUrl) setIsImageOpen(true);
              }}
            >
              {imageUrl ? (
                <img
                  src={imageUrl}
                  alt={product.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-muted-foreground font-bold text-sm">
                  {initials}
                </span>
              )}
            </div>
          )}

          <div className="flex flex-col gap-0.5 min-w-0">
            <h3 className="font-semibold text-foreground text-sm leading-snug line-clamp-2 text-left">
              {product.name}
            </h3>
            <p className="font-mono text-xs text-muted-foreground truncate">
              {skuLabel}
            </p>
          </div>
        </div>

        {/* Price + stock strip */}
        <div className="flex items-end justify-between gap-2 rounded-lg bg-muted/50 px-3 py-2">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Price
            </p>
            <p className="text-sm font-bold text-foreground truncate">
              {priceLabel}
            </p>
          </div>
          <div className="text-right shrink-0">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Stock
            </p>
            <p
              className={cn(
                "flex items-center justify-end gap-1.5 text-sm font-bold",
                inStock
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-rose-600 dark:text-rose-400",
              )}
            >
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  inStock ? "bg-emerald-500" : "bg-rose-500",
                )}
              />
              {inStock
                ? `${Number(totalStock).toLocaleString()}${unitLabel ? ` ${unitLabel}` : ""}`
                : "Out"}
            </p>
          </div>
        </div>

        {/* Metadata Badges */}
        <div className="flex flex-wrap gap-1.5">
          {product.main_category?.name ? (
            <Badge
              variant="secondary"
              className="text-[11px] px-2 py-0 h-5 font-semibold border-none"
            >
              {product.main_category.name}
            </Badge>
          ) : (
            <Badge
              variant="outline"
              className="text-[11px] px-2 py-0 h-5 font-semibold border-dashed text-muted-foreground"
            >
              Uncategorised
            </Badge>
          )}
          {product.variants?.length > 0 && (
            <Badge
              variant="outline"
              className="text-[11px] px-2 py-0 h-5 font-semibold"
            >
              {product.variants.length} Variant
              {product.variants.length !== 1 ? "s" : ""}
            </Badge>
          )}
        </div>
      </div>

      {/* Full Screen Image Overlay */}
      {isImageOpen && imageUrl && (
        <div
          className="fixed inset-0 z-[9999] bg-black/80 flex items-center justify-center p-4 sm:p-8 backdrop-blur-sm animate-in fade-in duration-200"
          onClick={(e) => {
            e.stopPropagation();
            setIsImageOpen(false);
          }}
        >
          <div className="relative max-w-4xl max-h-full w-full h-full flex items-center justify-center">
            <button
              className="absolute top-4 right-4 sm:-right-12 sm:top-0 bg-white/10 hover:bg-white/20 text-white rounded-full p-2 transition-colors cursor-pointer"
              onClick={(e) => {
                e.stopPropagation();
                setIsImageOpen(false);
              }}
            >
              <X className="h-6 w-6" />
            </button>
            <img
              src={imageUrl}
              alt={product.name}
              className="max-w-full max-h-full object-contain rounded-xl shadow-2xl ring-1 ring-white/10"
              onClick={(e) => e.stopPropagation()} // prevent click bubbling up to close background
            />
          </div>
        </div>
      )}
    </>
  );
};

// ----------------------------------------------------------------------
// 3. Main Page Component
// ----------------------------------------------------------------------

export default function ProductsPage() {
  const { business } = useAppSettings();
  const { formatCurrency } = useCurrency();

  const searchParams = useSearchParams();
  const pathname = usePathname();

  // --- State (initialized from URL params) ---
  const [isNavigating, setIsNavigating] = useState(false);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [openingStockOpen, setOpeningStockOpen] = useState(false);
  const [openingStockInitialProduct, setOpeningStockInitialProduct] = useState(null);
  const [importDialogOpen, setImportDialogOpen] = useState(false);

  // Barcode State
  const [barcodeOpen, setBarcodeOpen] = useState(false);
  const [barcodeData, setBarcodeData] = useState(null);

  // Pagination State — read initial values from URL
  const [pagination, setPagination] = useState(() => {
    const parsedPage = parseInt(searchParams.get("page") || "1", 10);
    const parsedSize = parseInt(searchParams.get("size") || "15", 10);
    return {
      pageIndex: Math.max(0, (Number.isFinite(parsedPage) ? parsedPage : 1) - 1),
      pageSize: Number.isFinite(parsedSize) && parsedSize > 0 ? parsedSize : 15,
    };
  });
  const totalProducts = products.length;

  // Search State — read initial value from URL
  const [search, setSearch] = useState(() => searchParams.get("q") || "");
  const debouncedSearch = useDebounce(search, 100);

  // Delete confirm state
  const [deleteIds, setDeleteIds] = useState(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  // Detail Sheet State
  const [isDetailSheetOpen, setIsDetailSheetOpen] = useState(false);
  const [productForDetail, setProductForDetail] = useState(null);

  const [viewMode, setViewMode] = useState("list");
  const [sortValue, setSortValue] = useState(
    () => searchParams.get("sort") || "newest",
  );
  const [showImages, setShowImages] = useState(true);

  // Enterprise Filter State
  const [activePresetId, setActivePresetId] = useState("all");
  const [activeFilters, setActiveFilters] = useState({});
  const [advancedRules, setAdvancedRules] = useState([]);
  const [matchType, setMatchType] = useState("all");
  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);

  const { data: session, status } = useSession();
  const router = useRouter();
  const { hasPermission } = usePermission();

  // --- Authentication Guard ---
  const canCreate = hasPermission(PERMISSIONS.PRODUCT_CREATE);
  const canEdit = hasPermission(PERMISSIONS.PRODUCT_EDIT);
  const canDelete = hasPermission(PERMISSIONS.PRODUCT_DELETE);
  const canToggleStatus = hasPermission(PERMISSIONS.PRODUCT_EDIT);
  const { canViewCost } = usePermission();
  const hasCostPermission = canViewCost();

  // --- Sync state → URL (state changes → push/replace) ---
  const prevPageIndexRef = useRef(pagination.pageIndex);
  const pendingUrlRef = useRef(null);

  useEffect(() => {
    const params = new URLSearchParams();

    // page: 1-based in URL; omit if default
    if (pagination.pageIndex + 1 !== 1)
      params.set("page", String(pagination.pageIndex + 1));
    if (pagination.pageSize !== 15)
      params.set("size", String(pagination.pageSize));
    if (debouncedSearch) params.set("q", debouncedSearch);
    if (sortValue !== "newest") params.set("sort", sortValue);

    const newUrl = params.toString()
      ? `${pathname}?${params.toString()}`
      : pathname;
    const currentUrl =
      typeof window !== "undefined"
        ? window.location.pathname + (window.location.search || "")
        : pathname;

    if (newUrl === currentUrl) {
      pendingUrlRef.current = null;
      return; // already in sync, skip
    }

    const pageChanged = prevPageIndexRef.current !== pagination.pageIndex;
    prevPageIndexRef.current = pagination.pageIndex;
    pendingUrlRef.current = newUrl;

    if (pageChanged) {
      // push → creates a browser history entry so Back button works page-by-page
      router.push(newUrl, { scroll: false });
    } else {
      // replace → search/sort/size changes don’t pollute history
      router.replace(newUrl, { scroll: false });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    pagination.pageIndex,
    pagination.pageSize,
    debouncedSearch,
    sortValue,
    pathname,
  ]);

  // Clear pendingUrlRef on browser back/forward so URL → State sync always runs
  useEffect(() => {
    if (typeof window === "undefined") return;
    const handlePopState = () => {
      pendingUrlRef.current = null;
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  // --- Sync URL → State (browser back/forward) ---
  // When the user presses Back, Next.js updates searchParams; we mirror that back into state.
  useEffect(() => {
    const searchStr = searchParams.toString();
    const urlFromSearchParams = searchStr ? `${pathname}?${searchStr}` : pathname;

    // Ignore stale searchParams updates while an internal router.push/replace is in flight
    if (pendingUrlRef.current !== null) {
      if (urlFromSearchParams === pendingUrlRef.current) {
        pendingUrlRef.current = null;
      }
      return;
    }

    const parsedPage = parseInt(searchParams.get("page") || "1", 10);
    const parsedSize = parseInt(searchParams.get("size") || "15", 10);
    const pageFromUrl = Math.max(
      0,
      (Number.isFinite(parsedPage) ? parsedPage : 1) - 1,
    );
    const sizeFromUrl =
      Number.isFinite(parsedSize) && parsedSize > 0 ? parsedSize : 15;
    const qFromUrl = searchParams.get("q") || "";
    const sortFromUrl = searchParams.get("sort") || "newest";

    setPagination((prev) => {
      if (prev.pageIndex !== pageFromUrl || prev.pageSize !== sizeFromUrl) {
        prevPageIndexRef.current = pageFromUrl; // keep ref in sync so next effect doesn’t re-push
        return { pageIndex: pageFromUrl, pageSize: sizeFromUrl };
      }
      return prev;
    });

    if (qFromUrl !== search) {
      setSearch(qFromUrl);
    }
    if (sortFromUrl !== sortValue) {
      setSortValue(sortFromUrl);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, pathname]);

  // --- Hooks ---
  useEffect(() => {
    const saved = localStorage.getItem("erp_products_show_image");
    if (saved !== null) {
      setShowImages(saved !== "false");
    }
  }, []);

  const handleToggleImages = useCallback((val) => {
    setShowImages(val);
    localStorage.setItem("erp_products_show_image", val.toString());
  }, []);

  // Load categories and brands for filter options
  useEffect(() => {
    if (!session?.accessToken) return;
    const loadFilterData = async () => {
      try {
        const [catRes, brandRes] = await Promise.all([
          fetch(
            `${process.env.NEXT_PUBLIC_API_BASE_URL}/main-categories?size=200`,
            {
              cache: "no-store",
              headers: { Authorization: `Bearer ${session.accessToken}` },
            },
          ),
          fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/brands?size=200`, {
            cache: "no-store",
            headers: { Authorization: `Bearer ${session.accessToken}` },
          }),
        ]);
        if (catRes.ok) {
          const catData = await catRes.json();
          if (catData.data?.data) {
            setCategories(
              catData.data.data.map((c) => ({ label: c.name, value: c.id })),
            );
          }
        }
        if (brandRes.ok) {
          const brandData = await brandRes.json();
          if (brandData.data?.data) {
            setBrands(
              brandData.data.data.map((b) => ({ label: b.name, value: b.id })),
            );
          }
        }
      } catch (e) {
        console.error("Failed to load filter metadata:", e);
      }
    };
    loadFilterData();
  }, [session?.accessToken]);

  // --- Authentication Guard ---
  useEffect(() => {
    if (status === "unauthenticated") {
      const returnUrl = window.location.pathname + window.location.search;
      router.push(`/login?return_url=${encodeURIComponent(returnUrl)}`);
    }
  }, [router, status]);

  // --- Data Fetching ---
  // The whole catalog is loaded once and filtered/sorted/paginated on the client.
  // This keeps preset counts, filters, and search accurate across every product
  // instead of only the current server page.
  const catalogRequestInFlightRef = useRef(false);

  const fetchProducts = useCallback(async () => {
    if (!session?.accessToken) return;
    if (catalogRequestInFlightRef.current) return;
    catalogRequestInFlightRef.current = true;
    try {
      setLoading(true);
      setError(null);

      const params = new URLSearchParams({
        page: "1",
        size: "10000",
        sort_by: "created_at",
        order: "DESC",
      });

      const productUrl = `${process.env.NEXT_PUBLIC_API_BASE_URL}/products?${params.toString()}`;
      const requestInit = {
        cache: "no-store",
        headers: { Authorization: `Bearer ${session.accessToken}` },
      };

      let response = await fetch(productUrl, requestInit);

      if (response.status === 304) {
        // A proxy or CDN can still answer with 304 even for no-store requests.
        // Retry once with a cache-buster before giving up on the response body.
        const retryParams = new URLSearchParams(params);
        retryParams.append("_ts", Date.now().toString());
        response = await fetch(
          `${process.env.NEXT_PUBLIC_API_BASE_URL}/products?${retryParams.toString()}`,
          requestInit,
        );
      }

      if (response.status === 304) {
        // Nothing changed on the server; keep the current rows instead of erroring.
        return;
      }
      if (response.status === 401) {
        throw new Error(
          "Your session has expired. Please sign in again to load the catalog.",
        );
      }
      if (response.status === 429) {
        throw new Error(
          "The catalog is receiving too many requests. Please wait a few seconds and try again.",
        );
      }
      // Not in this customer's plan: the page shows the locked screen instead.
      if (response.status === 403) {
        const refused = await response.clone().json().catch(() => null);
        if (refused?.code === "MODULE_NOT_ENABLED") return;
      }
      if (!response.ok) {
        throw new Error(
          `Unable to load the product catalog (HTTP ${response.status}). Please try again.`,
        );
      }
      const data = await response.json();

      if (data.status === "success") {
        const productList = data.data.data || [];
        const productsWithSearch = productList.map((p) => ({
          ...p,
          searchText: [
            p.name,
            p.sku,
            p.code,
            p.barcode,
            ...(p.variants || []).flatMap((variant) => [
              variant.sku,
              variant.barcode,
            ]),
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase(),
        }));
        setProducts(productsWithSearch);
      } else {
        throw new Error(data.message || "Failed to parse structural index");
      }
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      catalogRequestInFlightRef.current = false;
      setLoading(false);
    }
  }, [session?.accessToken]);

  useEffect(() => {
    if (status === "authenticated") {
      fetchProducts();
    }
  }, [status, fetchProducts]);

  // Handle Search Change — reset to page 1 on new search
  const handleSearchChange = useCallback((value) => {
    setSearch(value);
    setPagination((prev) => ({ ...prev, pageIndex: 0 }));
  }, []);

  // --- API Actions ---
  const performApiAction = async (
    ids,
    urlFn,
    method,
    loadingMsg,
    successMsg,
  ) => {
    const idArray = Array.isArray(ids) ? ids : [ids];

    toast.promise(
      Promise.all(
        idArray.map(async (id) => {
          const res = await fetch(urlFn(id), {
            method,
            headers: { Authorization: `Bearer ${session?.accessToken}` },
          });
          const data = await res.json();
          if (!res.ok || data.status === "error") {
            throw new Error(data.message || "Action failed");
          }
          return data;
        }),
      ),
      {
        loading: loadingMsg,
        success: () => {
          fetchProducts();
          return successMsg;
        },
        error: (err) => err.message || "Action aborted",
      },
    );
  };

  const handleDelete = useCallback((ids) => {
    setDeleteIds(Array.isArray(ids) ? ids : [ids]);
    setShowDeleteConfirm(true);
  }, []);

  const confirmDelete = async () => {
    if (!deleteIds) return;

    performApiAction(
      deleteIds,
      (id) => `${process.env.NEXT_PUBLIC_API_BASE_URL}/products/${id}`,
      "DELETE",
      "De-allocating assets...",
      "Logical assets removed successfully",
    );

    setShowDeleteConfirm(false);
    setDeleteIds(null);
  };

  const handleBulkDeactivate = useCallback(
    (ids) => {
      performApiAction(
        ids,
        (id) =>
          `${process.env.NEXT_PUBLIC_API_BASE_URL}/products/${id}/deactivate`,
        "PATCH",
        "Suspending assets...",
        "Structural batch deactivated",
      );
    },
    [session, fetchProducts],
  );

  const handleBulkActivate = useCallback(
    (ids) => {
      performApiAction(
        ids,
        (id) =>
          `${process.env.NEXT_PUBLIC_API_BASE_URL}/products/${id}/activate`,
        "PATCH",
        "Activating assets...",
        "Structural batch synchronized online",
      );
    },
    [session, fetchProducts],
  );

  const handleToggleStatus = useCallback(
    async (product) => {
      const action = product.is_active ? "deactivate" : "activate";
      performApiAction(
        product.id,
        (id) =>
          `${process.env.NEXT_PUBLIC_API_BASE_URL}/products/${id}/${action}`,
        "PATCH",
        `${action === "activate" ? "Connecting" : "Suspending"}...`,
        `Asset ${product.name} protocol updated`,
      );
    },
    [session, fetchProducts],
  );

  // --- Navigation Handlers ---

  const handleAddClick = useCallback(() => {
    setIsNavigating(true);
    router.push("/products/new");
  }, [router]);

  const handleEditClick = useCallback(
    (product) => {
      setIsNavigating(true);
      router.push(`/products/${product.id}/edit`);
    },
    [router],
  );

  const handleDuplicate = useCallback(
    async (product) => {
      const toastId = toast.loading(`Duplicating ${product.name}...`);
      try {
        const res = await fetch(
          `${process.env.NEXT_PUBLIC_API_BASE_URL}/products/${product.id}/duplicate`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${session?.accessToken}`,
              "Content-Type": "application/json",
            },
          },
        );
        const data = await res.json();
        toast.dismiss(toastId);
        if (res.ok && data.status === "success") {
          const count = data.data?.variants?.length ?? 0;
          toast.success(
            `Duplicated with ${count} variant(s). Barcodes blank, SKUs suffixed -COPY.`,
          );
          fetchProducts();
          // Open the copy for fixing name/SKU/barcode
          if (data.data?.id) router.push(`/products/${data.data.id}/edit`);
        } else {
          toast.error(data.message || "Duplicate failed");
        }
      } catch (err) {
        toast.dismiss(toastId);
        toast.error("Duplicate failed");
      }
    },
    [session?.accessToken, fetchProducts, router],
  );

  const handlePrintBarcode = useCallback(
    async (productOrItems) => {
      const items = Array.isArray(productOrItems)
        ? productOrItems
        : [productOrItems];
      if (items.length === 0) return;

      const base = items[0];

      // Fetch product variants
      let variants = [];
      try {
        const toastId = toast.loading("Fetching product variants...");
        const res = await fetch(
          `${process.env.NEXT_PUBLIC_API_BASE_URL}/products/${base.id}`,
          {
            headers: { Authorization: `Bearer ${session?.accessToken}` },
          },
        );
        const resData = await res.json();
        toast.dismiss(toastId);

        if (
          resData.status === "success" &&
          resData.data &&
          resData.data.variants
        ) {
          variants = resData.data.variants;
        }
      } catch (err) {
        toast.dismiss();
        toast.error("Failed to load variants");
      }

      const barcodeItems =
        variants.length > 0
          ? variants.map((v) => {
              // Create a composite name if the variant has attributes
              let variantName = base.name;
              if (v.attribute_values && v.attribute_values.length > 0) {
                variantName +=
                  " - " + v.attribute_values.map((av) => av.value).join(", ");
              }
              return {
                id: v.id,
                title: variantName,
                barcodeValue:
                  v.sku ||
                  v.barcode ||
                  base.sku ||
                  base.code ||
                  v.id.substring(0, 8),
                price:
                  v.selling_price || base.selling_price
                    ? `${Number(v.selling_price || base.selling_price).toFixed(2)}`
                    : "",
                size: base.unit?.name || "",
              };
            })
          : [
              {
                id: base.id,
                title: base.name,
                barcodeValue: base.sku || base.code || base.id.substring(0, 8),
                price: base.selling_price
                  ? `${Number(base.selling_price).toFixed(2)}`
                  : "",
                size: base.unit?.name || "",
              },
            ];

      setBarcodeData({
        id: barcodeItems[0].id,
        title: barcodeItems[0].title,
        barcodeValue: barcodeItems[0].barcodeValue,
        price: barcodeItems[0].price,
        size: barcodeItems[0].size,
        isPreset: true,
        items: barcodeItems,
      });
      setBarcodeOpen(true);
    },
    [session?.accessToken],
  );

  const handleViewVariants = useCallback(
    async (product) => {
      try {
        const res = await fetch(
          `${process.env.NEXT_PUBLIC_API_BASE_URL}/products/${product.id}`,
          {
            headers: { Authorization: `Bearer ${session?.accessToken}` },
          },
        );
        const data = await res.json();
        if (res.ok && data.status === "success" && data.data) {
          setProductForDetail(data.data);
        } else {
          setProductForDetail(product);
        }
      } catch (err) {
        setProductForDetail(product);
      }
      setIsDetailSheetOpen(true);
    },
    [session?.accessToken],
  );

  // --- Memoized Table Config ---
  const columns = useMemo(
    () =>
      getProductColumns({
        onDelete: handleDelete,
        onToggleStatus: handleToggleStatus,
        onEdit: handleEditClick,
        onDuplicate: handleDuplicate,
        onPrintBarcode: handlePrintBarcode,
        onViewVariants: handleViewVariants,
        canEdit,
        canDelete,
        canToggleStatus,
        canViewCost: hasCostPermission,
        showImages,
        formatCurrency,
      }),
    [
      handleDelete,
      handleToggleStatus,
      handleEditClick,
      handleDuplicate,
      handlePrintBarcode,
      handleViewVariants,
      canEdit,
      canDelete,
      canToggleStatus,
      hasCostPermission,
      showImages,
      formatCurrency,
    ],
  );

  const viewOptionsCustomToggles = useMemo(
    () => (
      <DropdownMenuCheckboxItem
        className="capitalize text-sm font-medium rounded-lg m-1"
        checked={showImages}
        onCheckedChange={handleToggleImages}
        onSelect={(e) => e.preventDefault()}
      >
        Product Image
      </DropdownMenuCheckboxItem>
    ),
    [showImages, handleToggleImages],
  );

  // Lean default view: identity, category, stock, price and status.
  // Everything else stays available from "View Options".
  const initialColumnVisibility = useMemo(
    () => ({
      searchText: false,
      sku: false,
      barcode: false,
      brand: false,
      unit: false,
      cost_price: false,
      mrp_price: false,
      wholesale_price: false,
      batch_number: false,
      expiry_date: false,
      stock: true,
      status: true,
    }),
    [],
  );

  const bulkActionsComponent = useMemo(
    () => (
      <ProductBulkActions
        onDelete={handleDelete}
        onDeactivate={handleBulkDeactivate}
        onActivate={handleBulkActivate}
        onPrint={handlePrintBarcode}
        table={null} // Table instance will be injected by the Layout
      />
    ),
    [
      handleDelete,
      handleBulkDeactivate,
      handleBulkActivate,
      handlePrintBarcode,
    ],
  );

  const sortOptions = [
    { label: "Newest first", value: "newest" },
    { label: "Oldest first", value: "oldest" },
    { label: "Name (A-Z)", value: "name_asc" },
    { label: "Name (Z-A)", value: "name_desc" },
  ];

  // --- Enterprise Filter System Configurations ---
  const filterPresets = useMemo(() => {
    let inStockCount = 0;
    let lowStockCount = 0;
    let outOfStockCount = 0;
    let activeCount = 0;
    let draftCount = 0;

    for (const p of products) {
      const stock = getProductStock(p);
      const threshold = parseFloat(p.low_stock_threshold || 10);
      if (stock <= 0) outOfStockCount++;
      else if (stock <= threshold) lowStockCount++;
      else inStockCount++;

      if (p.is_active) activeCount++;
      else draftCount++;
    }

    return [
      {
        id: "all",
        label: "All Items",
        count: products.length,
      },
      { id: "in_stock", label: "In Stock", count: inStockCount },
      { id: "low_stock", label: "Low Stock", count: lowStockCount },
      { id: "out_of_stock", label: "Out of Stock", count: outOfStockCount },
      { id: "active", label: "Active", count: activeCount },
      { id: "draft", label: "Drafts", count: draftCount },
    ];
  }, [products]);

  const filterDefinitions = useMemo(
    () => [
      {
        key: "category",
        label: "Category",
        type: "multi-select",
        options: categories,
      },
      {
        key: "brand",
        label: "Brand",
        type: "multi-select",
        options: brands,
      },
      {
        key: "stock_status",
        label: "Stock Status",
        type: "select",
        options: [
          { label: "In Stock (> threshold)", value: "in_stock" },
          { label: "Low Stock (≤ threshold)", value: "low_stock" },
          { label: "Out of Stock (0)", value: "out_of_stock" },
        ],
      },
      {
        key: "status",
        label: "Status",
        type: "select",
        options: [
          { label: "Active", value: "active" },
          { label: "Draft", value: "draft" },
        ],
      },
      {
        key: "price_range",
        label: "Selling Price",
        type: "range",
      },
    ],
    [categories, brands],
  );

  // Client-side instant filter evaluation across the full catalog, so presets,
  // chips, search, and advanced rules never depend on the current page.
  const filteredProducts = useMemo(() => {
    const query = debouncedSearch.trim().toLowerCase();
    const filtered = products.filter((p) => {
      // 0. Search across name, SKU, code, and barcode
      if (query && !p.searchText?.includes(query)) return false;

      const stock = getProductStock(p);
      const threshold = parseFloat(p.low_stock_threshold || 10);
      const price = parseFloat(p.variants?.[0]?.price || p.price || 0);

      // 1. Preset Tab Check
      if (activePresetId === "in_stock" && stock <= threshold) return false;
      if (activePresetId === "low_stock" && (stock <= 0 || stock > threshold))
        return false;
      if (activePresetId === "out_of_stock" && stock > 0) return false;
      if (activePresetId === "active" && !p.is_active) return false;
      if (activePresetId === "draft" && p.is_active) return false;

      // 2. Faceted Filter Chips Check
      if (
        activeFilters.category &&
        Array.isArray(activeFilters.category) &&
        activeFilters.category.length > 0
      ) {
        if (
          !activeFilters.category
            .map(String)
            .includes(String(p.main_category_id || p.main_category?.id))
        )
          return false;
      }
      if (
        activeFilters.brand &&
        Array.isArray(activeFilters.brand) &&
        activeFilters.brand.length > 0
      ) {
        if (
          !activeFilters.brand
            .map(String)
            .includes(String(p.brand_id || p.brand?.id))
        )
          return false;
      }
      if (activeFilters.status) {
        if (activeFilters.status === "active" && !p.is_active) return false;
        if (activeFilters.status === "draft" && p.is_active) return false;
      }
      if (activeFilters.stock_status) {
        if (activeFilters.stock_status === "in_stock" && stock <= threshold)
          return false;
        if (
          activeFilters.stock_status === "low_stock" &&
          (stock <= 0 || stock > threshold)
        )
          return false;
        if (activeFilters.stock_status === "out_of_stock" && stock > 0)
          return false;
      }
      if (
        activeFilters.price_range &&
        typeof activeFilters.price_range === "object"
      ) {
        const min = parseFloat(activeFilters.price_range.min);
        const max = parseFloat(activeFilters.price_range.max);
        if (!isNaN(min) && price < min) return false;
        if (!isNaN(max) && price > max) return false;
      }

      // 3. Advanced Rule Builder (Zoho Criteria)
      if (advancedRules && advancedRules.length > 0) {
        const ruleResults = advancedRules.map((r) => {
          let fieldVal = "";
          if (r.field === "category")
            fieldVal = p.main_category_id || p.main_category?.id;
          else if (r.field === "brand") fieldVal = p.brand_id || p.brand?.id;
          else if (r.field === "status")
            fieldVal = p.is_active ? "active" : "draft";
          else if (r.field === "price_range") fieldVal = price;
          else if (r.field === "stock_status") {
            fieldVal = ["in_stock", "low_stock", "out_of_stock"].includes(
              String(r.value),
            )
              ? stock <= 0
                ? "out_of_stock"
                : stock <= threshold
                  ? "low_stock"
                  : "in_stock"
              : stock;
          }

          if (r.operator === "equals")
            return String(fieldVal) === String(r.value);
          if (r.operator === "not_equals")
            return String(fieldVal) !== String(r.value);
          if (r.operator === "greater_than")
            return parseFloat(fieldVal) > parseFloat(r.value);
          if (r.operator === "less_than")
            return parseFloat(fieldVal) < parseFloat(r.value);
          if (r.operator === "is_empty") return !fieldVal;
          if (r.operator === "is_not_empty") return !!fieldVal;
          return true;
        });

        if (matchType === "any") {
          if (!ruleResults.some(Boolean)) return false;
        } else {
          if (!ruleResults.every(Boolean)) return false;
        }
      }

      return true;
    });

    return filtered.sort((a, b) => {
      if (sortValue === "name_asc")
        return (a.name || "").localeCompare(b.name || "");
      if (sortValue === "name_desc")
        return (b.name || "").localeCompare(a.name || "");

      const aCreated = new Date(a.created_at || 0).getTime();
      const bCreated = new Date(b.created_at || 0).getTime();
      return sortValue === "oldest" ? aCreated - bCreated : bCreated - aCreated;
    });
  }, [
    products,
    debouncedSearch,
    activePresetId,
    activeFilters,
    advancedRules,
    matchType,
    sortValue,
  ]);

  const pageCount = Math.max(
    1,
    Math.ceil(filteredProducts.length / pagination.pageSize),
  );

  const paginatedProducts = useMemo(() => {
    const start = pagination.pageIndex * pagination.pageSize;
    return filteredProducts.slice(start, start + pagination.pageSize);
  }, [filteredProducts, pagination.pageIndex, pagination.pageSize]);

  const allProductsForExport = useMemo(
    () => buildProductExportRows(products, business?.business_type),
    [products, business?.business_type],
  );

  // If a filter reduces the number of pages, move back to the last valid page.
  useEffect(() => {
    setPagination((prev) => {
      const lastPageIndex = Math.max(0, pageCount - 1);
      return prev.pageIndex > lastPageIndex
        ? { ...prev, pageIndex: lastPageIndex }
        : prev;
    });
  }, [pageCount]);

  // --- Render ---
  return (
    <div id="inventory-grid" className="animate-in fade-in duration-700">
      <ResourceManagementLayout
        // Data & Status
        data={paginatedProducts}
        exportData={
          allProductsForExport.length > 0 ? allProductsForExport : undefined
        }
        exportFileName="Product_Catalog_Archive"
        storageKey="products_table_settings_v3"
        isLoading={loading || status === "loading"}
        loadingSkeleton={<ProductSkeleton />}
        isError={!!error}
        errorMessage={error}
        onRetry={fetchProducts}
        // Enterprise Filter System (Option C)
        filterPresets={filterPresets}
        activePresetId={activePresetId}
        onSelectPreset={(presetId) => {
          setActivePresetId(presetId);
          setPagination((prev) => ({ ...prev, pageIndex: 0 }));
        }}
        filterDefinitions={filterDefinitions}
        activeFilters={activeFilters}
        onFilterChange={(key, val) => {
          setActiveFilters((prev) => ({ ...prev, [key]: val }));
          setPagination((prev) => ({ ...prev, pageIndex: 0 }));
        }}
        onRemoveFilter={(key) => {
          setActiveFilters((prev) => {
            const next = { ...prev };
            delete next[key];
            return next;
          });
          setPagination((prev) => ({ ...prev, pageIndex: 0 }));
        }}
        onClearAllFilters={() => {
          setActivePresetId("all");
          setActiveFilters({});
          setAdvancedRules([]);
          setPagination((prev) => ({ ...prev, pageIndex: 0 }));
        }}
        advancedRules={advancedRules}
        matchType={matchType}
        onApplyAdvancedRules={(rules, match) => {
          setAdvancedRules(rules);
          setMatchType(match);
          setPagination((prev) => ({ ...prev, pageIndex: 0 }));
        }}
        // Header
        headerTitle={<HeaderContent />}
        // Actions
        onAddClick={null}
        bulkActionsComponent={bulkActionsComponent}
        extraActions={
          <div className="flex items-center shrink-0">
            {canCreate && (
              <Button
                onClick={handleAddClick}
                disabled={isNavigating}
                className="gap-2 rounded-r-none bg-emerald-600 text-white hover:bg-emerald-700"
              >
                {isNavigating ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <PlusCircle className="h-4 w-4" />
                )}{" "}
                New Product
              </Button>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  aria-label="More product actions"
                  className={cn(
                    "px-2.5 bg-emerald-600 text-white hover:bg-emerald-700 border-l border-white/20",
                    canCreate ? "rounded-l-none" : "rounded-md",
                  )}
                >
                  <ChevronDown className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className="w-60 rounded-md border-border shadow-2xl p-2 animate-in zoom-in-95"
              >
                <DropdownMenuItem
                  onClick={() => setImportDialogOpen(true)}
                  className="rounded-md px-3 py-2 cursor-pointer flex items-center gap-3"
                >
                  <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
                  <span className="flex flex-col">
                    <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                      Import Catalog
                    </span>
                    <span className="text-xs text-muted-foreground">
                      Bulk add products from file
                    </span>
                  </span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => setOpeningStockOpen(true)}
                  className="rounded-md px-3 py-2 cursor-pointer flex items-center gap-3"
                >
                  <PackagePlus className="h-4 w-4 text-emerald-600" />
                  <span className="flex flex-col">
                    <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                      Initialize Opening Stock
                    </span>
                    <span className="text-xs text-muted-foreground">
                      Set starting quantities
                    </span>
                  </span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        }
        // Table Config
        columns={columns}
        initialColumnVisibility={initialColumnVisibility}
        searchColumn="searchText"
        searchPlaceholder="Search products by name, SKU or barcode..."
        onSearchChange={handleSearchChange}
        // Controlled pagination of the fully filtered catalog
        pageCount={pageCount}
        totalRows={filteredProducts.length}
        paginationState={pagination}
        onPaginationChange={setPagination}
        onRowClick={handleViewVariants}
        // Sort & View
        sortOptions={sortOptions}
        sortValue={sortValue}
        onSortChange={(val) => {
          setSortValue(val);
          setPagination((prev) => ({ ...prev, pageIndex: 0 })); // reset to page 1 on sort change
        }}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        autoFocusSearch={true}
        viewOptionsCustomToggles={viewOptionsCustomToggles}
        renderGridItem={(row) => (
          <ProductGridCard
            row={row}
            onEdit={handleEditClick}
            onDuplicate={handleDuplicate}
            onDelete={handleDelete}
            onToggleStatus={handleToggleStatus}
            onPrintBarcode={handlePrintBarcode}
            onViewVariants={handleViewVariants}
            canEdit={canEdit}
            canDelete={canDelete}
            canToggleStatus={canToggleStatus}
            showImages={showImages}
          />
        )}
      >
        <OpeningStockSheet
          open={openingStockOpen}
          onOpenChange={(isOpen) => {
            setOpeningStockOpen(isOpen);
            if (!isOpen) setOpeningStockInitialProduct(null);
          }}
          accessToken={session?.accessToken}
          initialProduct={openingStockInitialProduct}
        />

        <OpeningStockImportDialog
          open={importDialogOpen}
          onOpenChange={setImportDialogOpen}
          accessToken={session?.accessToken}
          onSuccess={fetchProducts}
        />

        <Sheet open={barcodeOpen} onOpenChange={setBarcodeOpen}>
          <SheetContent className="sm:max-w-[1240px] p-0 border-none bg-slate-50 dark:bg-slate-950 overflow-y-auto">
            <div className="flex flex-col h-full">
              {/* Workspace Header */}
              <div className="px-4 py-3 border-b bg-white dark:bg-slate-900 sticky top-0 z-20 flex flex-col md:flex-row md:items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-1.5 bg-emerald-500/10 rounded-lg">
                    <Printer className="h-4 w-4 text-emerald-600" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-slate-900 dark:text-white  leading-none">
                      Barcode generator
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-1">
                      Configure and print labels for batch inventory
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-800 p-1 rounded-lg border border-slate-100 dark:border-slate-700">
                  <span className="px-2 text-xs font-bold text-slate-400 dark:text-slate-500 ">
                    Roll & A4 Support
                  </span>
                </div>
              </div>

              <div className="p-4 flex-1 overflow-y-auto">
                <BarcodeGenerator
                  data={barcodeData}
                  onDataChange={setBarcodeData}
                />
              </div>
            </div>
          </SheetContent>
        </Sheet>

        <AlertDialog
          open={showDeleteConfirm}
          onOpenChange={(open) => {
            setShowDeleteConfirm(open);
            if (!open) setDeleteIds(null);
          }}
        >
          <AlertDialogContent className="gap-0 bg-white dark:bg-[#1c1d21] text-foreground border border-[#d6d9de] dark:border-[#2d3036] rounded-md p-0 max-w-[440px] w-[92vw] shadow-2xl overflow-hidden animate-in fade-in-0 zoom-in-95 duration-150">
            {/* Zoho CRM Dialog Body */}
            <div className="p-6">
              <div className="flex items-start gap-3.5">
                {/* Zoho Amber/Red Warning Badge */}
                <div className="h-9 w-9 rounded-full bg-[#fef2f2] dark:bg-rose-950/40 text-[#dc2626] dark:text-rose-400 flex items-center justify-center shrink-0 mt-0.5 border border-[#fee2e2] dark:border-rose-900/50">
                  <Trash2 className="h-4.5 w-4.5" />
                </div>

                <div className="min-w-0 flex-1">
                  <AlertDialogTitle className="text-sm font-bold text-[#1f2937] dark:text-[#f3f4f6] tracking-normal">
                    {deleteIds?.length > 1
                      ? `Delete ${deleteIds.length} Products`
                      : "Delete Product"}
                  </AlertDialogTitle>

                  <AlertDialogDescription className="text-[13px] text-[#4b5563] dark:text-[#9ca3af] mt-1.5 leading-relaxed">
                    Are you sure you want to delete{" "}
                    <span className="font-semibold text-[#111827] dark:text-[#f3f4f6]">
                      {deleteIds?.length === 1
                        ? products.find((p) => p.id === deleteIds[0])?.name || "this product"
                        : `these ${deleteIds?.length} products`}
                    </span>
                    ? Once deleted, this record cannot be recovered.
                  </AlertDialogDescription>
                </div>
              </div>
            </div>

            {/* Footer Action Strip */}
            <AlertDialogFooter className="px-6 pb-6 pt-2 flex-row justify-end gap-2.5 sm:justify-end sm:space-x-0">
              <AlertDialogCancel
                onClick={() => setDeleteIds(null)}
                className={cn(buttonVariants({ variant: "outline", size: "sm" }), "cursor-pointer")}
              >
                Cancel
              </AlertDialogCancel>
              <AlertDialogAction
                onClick={confirmDelete}
                className={cn(buttonVariants({ variant: "destructive", size: "sm" }), "cursor-pointer")}
              >
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <ProductDetailSheet
          product={productForDetail}
          isOpen={isDetailSheetOpen}
          onClose={() => setIsDetailSheetOpen(false)}
          onOpenOpeningStock={() => {
            setOpeningStockInitialProduct(productForDetail);
            setIsDetailSheetOpen(false);
            setOpeningStockOpen(true);
          }}
          onEditProduct={(p) => {
            setIsDetailSheetOpen(false);
            setIsNavigating(true);
            router.push(`/products/${p.id}/edit`);
          }}
          onPrintBarcode={(p) => {
            handlePrintBarcode(p);
          }}
          onEditVariant={(variant) => {
            setIsDetailSheetOpen(false);
            setIsNavigating(true);
            router.push(
              `/products/${variant.product_id || productForDetail?.id}/edit`,
            );
          }}
        />
      </ResourceManagementLayout>
    </div>
  );
}
