"use client";

import React, { useState, useEffect } from "react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetClose,
} from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Package,
  Copy,
  Check,
  Barcode as BarcodeIcon,
  Calendar,
  Box,
  Tag,
  Activity,
  Info,
  TrendingUp,
  History,
  X,
  Building2,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Layers,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useSession } from "next-auth/react";
import { usePermission } from "@/hooks/use-permission";
import { useSettingsStore } from "@/store/useSettingsStore";
import { getLowStockThreshold } from "@/lib/stock-threshold";
import { ItemThumbnail } from "@/components/common/ItemThumbnail";
import { format as formatDate } from "@/lib/date-utils";

const getExpiryStatus = (expiryDate) => {
  if (!expiryDate) return { label: "Normal", color: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20" };
  const today = new Date();
  const exp = new Date(expiryDate);
  const diffTime = exp - today;
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    return {
      label: "Expired",
      color: "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/30",
      daysText: `${Math.abs(diffDays)}d ago`,
    };
  }
  if (diffDays <= 30) {
    return {
      label: "Critical",
      color: "bg-orange-500/10 text-orange-600 dark:text-orange-400 border-orange-500/30",
      daysText: `in ${diffDays}d`,
    };
  }
  if (diffDays <= 90) {
    return {
      label: "Warning",
      color: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30",
      daysText: `in ${diffDays}d`,
    };
  }
  return {
    label: "Normal",
    color: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
    daysText: `in ${diffDays}d`,
  };
};

export default function ProductStockDetailSheet({
  isOpen,
  onClose,
  selectedItem,
  formatCurrency,
}) {
  const { data: session } = useSession();
  const { canViewCost } = usePermission();
  const hasCostPermission = canViewCost();
  const [batches, setBatches] = useState([]);
  const [copiedBarcode, setCopiedBarcode] = useState(false);
  const [copiedSku, setCopiedSku] = useState(false);
  const globalThreshold = useSettingsStore(
    (s) => s.general?.inventory?.default_low_stock_threshold,
  );

  useEffect(() => {
    if (isOpen && selectedItem) {
      if (
        selectedItem.batches &&
        Array.isArray(selectedItem.batches) &&
        selectedItem.batches.length > 0
      ) {
        setBatches(selectedItem.batches);
      } else if (selectedItem.batch_number) {
        setBatches([selectedItem]);
      } else {
        setBatches([]);
      }
    }
  }, [isOpen, selectedItem]);

  if (!selectedItem) return null;

  const product = selectedItem.product || {};
  const variant = selectedItem.variant || {};

  const isVariantProduct = variant.name && variant.name !== "Default";
  const mainName = isVariantProduct
    ? variant.name
    : product.name || "Unknown Product";
  const subName = isVariantProduct
    ? product.name
    : variant.name || "Standard";

  const barcodeVal = variant.barcode || product.barcode;
  const skuVal = variant.sku || product.code || product.sku;
  const branchName = selectedItem.branch?.name;

  const totalQty =
    batches.reduce((sum, b) => sum + parseFloat(b.quantity || 0), 0) ||
    parseFloat(selectedItem.quantity || 0);
  const stockThreshold = getLowStockThreshold(
    variant.low_stock_threshold,
    globalThreshold,
  );

  const globalStatus =
    totalQty <= 0
      ? {
          label: "Out of Stock",
          style: "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/30",
          dotColor: "bg-red-500",
        }
      : totalQty <= stockThreshold
        ? {
            label: "Low Stock",
            style: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30",
            dotColor: "bg-amber-500",
          }
        : {
            label: "Healthy",
            style: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
            dotColor: "bg-emerald-500",
          };

  const costPrice = parseFloat(variant.cost_price || 0);
  const sellingPrice = parseFloat(variant.price || 0);

  const totalValue = totalQty * costPrice;
  const totalRevenue = totalQty * sellingPrice;
  const marginStr =
    costPrice > 0
      ? (((sellingPrice - costPrice) / costPrice) * 100).toFixed(1)
      : "100.0";

  const handleCopyBarcode = () => {
    if (copiedBarcode || !barcodeVal) return;
    try {
      navigator.clipboard.writeText(barcodeVal);
    } catch {}
    setCopiedBarcode(true);
    setTimeout(() => setCopiedBarcode(false), 1800);
  };

  const handleCopySku = () => {
    if (copiedSku || !skuVal) return;
    try {
      navigator.clipboard.writeText(skuVal);
    } catch {}
    setCopiedSku(true);
    setTimeout(() => setCopiedSku(false), 1800);
  };

  return (
    <Sheet open={isOpen} onOpenChange={onClose}>
      <SheetContent className="w-full sm:max-w-4xl xl:max-w-5xl overflow-y-auto bg-background p-0 border-l border-border transition-all">
        {/* Sticky Header */}
        <div className="sticky top-0 z-20 bg-background/95 backdrop-blur-md border-b border-border px-6 py-4 shadow-2xs">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <ItemThumbnail
                image={variant.image || product.image}
                name={mainName}
                className="h-14 w-14 rounded-xl border border-border shadow-xs shrink-0"
                iconClassName="h-7 w-7 text-muted-foreground/50"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-semibold tracking-tight text-foreground truncate">
                    {mainName}
                  </h2>
                </div>
                <p className="text-xs text-muted-foreground mt-0.5 truncate">
                  {subName}
                  {product.main_category?.name && (
                    <span className="text-muted-foreground/70">
                      {" "}• {product.main_category.name}
                    </span>
                  )}
                </p>

                <div className="flex flex-wrap items-center gap-2 mt-2">
                  <Badge
                    variant="outline"
                    className={cn(
                      "px-2 py-0.5 text-xs font-medium border shadow-none",
                      globalStatus.style,
                    )}
                  >
                    {globalStatus.label}
                  </Badge>

                  {branchName && (
                    <span className="inline-flex items-center gap-1 text-[11px] bg-muted/60 text-muted-foreground px-2 py-0.5 rounded-md font-medium border border-border/60">
                      <Building2 className="h-3 w-3" />
                      {branchName}
                    </span>
                  )}

                  {skuVal && (
                    <button
                      type="button"
                      onClick={handleCopySku}
                      className={cn(
                        "group relative h-6 px-2 rounded-md text-[11px] font-mono font-medium inline-flex items-center gap-1.5 cursor-pointer border select-none transition-all duration-200 will-change-transform active:scale-95",
                        copiedSku
                          ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 ring-1 ring-emerald-500/30"
                          : "bg-muted/60 text-foreground border-border/60 hover:bg-muted"
                      )}
                      title={copiedSku ? "Copied!" : "Click to copy SKU"}
                    >
                      <span>SKU: {skuVal}</span>
                      <div className="relative size-3 shrink-0">
                        <Copy
                          className={cn(
                            "absolute inset-0 size-3 transition-all duration-200 ease-out will-change-transform",
                            copiedSku
                              ? "opacity-0 scale-50 rotate-12"
                              : "opacity-60 scale-100 rotate-0 group-hover:opacity-100"
                          )}
                        />
                        <Check
                          className={cn(
                            "absolute inset-0 size-3 stroke-[2.5] text-emerald-600 dark:text-emerald-400 transition-all duration-200 ease-out will-change-transform",
                            copiedSku
                              ? "opacity-100 scale-100 rotate-0"
                              : "opacity-0 scale-50 -rotate-12"
                          )}
                        />
                      </div>
                      <span
                        className={cn(
                          "overflow-hidden text-[10px] font-bold text-emerald-700 dark:text-emerald-400 whitespace-nowrap transition-all duration-200 ease-out",
                          copiedSku ? "max-w-[48px] opacity-100 ml-0.5" : "max-w-0 opacity-0"
                        )}
                      >
                        Copied
                      </span>
                    </button>
                  )}

                  {barcodeVal && (
                    <button
                      type="button"
                      onClick={handleCopyBarcode}
                      className={cn(
                        "group relative h-6 px-2 rounded-md text-[11px] font-mono font-medium inline-flex items-center gap-1.5 cursor-pointer border select-none transition-all duration-200 will-change-transform active:scale-95",
                        copiedBarcode
                          ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 ring-1 ring-emerald-500/30"
                          : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20 hover:bg-emerald-500/20"
                      )}
                      title={copiedBarcode ? "Copied to clipboard!" : "Click to copy barcode"}
                    >
                      <BarcodeIcon className="h-3 w-3 shrink-0" />
                      <span>{barcodeVal}</span>
                      <div className="relative size-3 shrink-0">
                        <Copy
                          className={cn(
                            "absolute inset-0 size-3 transition-all duration-200 ease-out will-change-transform",
                            copiedBarcode
                              ? "opacity-0 scale-50 rotate-12"
                              : "opacity-60 scale-100 rotate-0 group-hover:opacity-100"
                          )}
                        />
                        <Check
                          className={cn(
                            "absolute inset-0 size-3 stroke-[2.5] text-emerald-600 dark:text-emerald-400 transition-all duration-200 ease-out will-change-transform",
                            copiedBarcode
                              ? "opacity-100 scale-100 rotate-0"
                              : "opacity-0 scale-50 -rotate-12"
                          )}
                        />
                      </div>
                      <span
                        className={cn(
                          "overflow-hidden text-[10px] font-bold text-emerald-700 dark:text-emerald-400 whitespace-nowrap transition-all duration-200 ease-out",
                          copiedBarcode ? "max-w-[48px] opacity-100 ml-0.5" : "max-w-0 opacity-0"
                        )}
                      >
                        Copied
                      </span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            <SheetClose className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors shrink-0">
              <X className="h-4 w-4" />
              <span className="sr-only">Close</span>
            </SheetClose>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {/* High-Level Metrics */}
          <div className={cn(
            "grid gap-3",
            hasCostPermission ? "grid-cols-2 md:grid-cols-4" : "grid-cols-1 sm:grid-cols-3"
          )}>
            <div className="bg-card border border-border rounded-xl p-4 shadow-2xs flex flex-col justify-between">
              <div className="flex items-center gap-2 text-muted-foreground mb-2">
                <Box className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <span className="text-xs font-medium">Total On-Hand</span>
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground tabular-nums tracking-tight">
                  {Number.isInteger(totalQty) ? totalQty : totalQty.toFixed(2)}
                </p>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  {product.unit?.short_name || "Units"} currently stored
                </p>
              </div>
            </div>

            <div className="bg-card border border-border rounded-xl p-4 shadow-2xs flex flex-col justify-between">
              <div className="flex items-center gap-2 text-muted-foreground mb-2">
                <Activity className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                <span className="text-xs font-medium">Reorder Threshold</span>
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground tabular-nums tracking-tight">
                  {stockThreshold}
                </p>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  Trigger level for replenishment
                </p>
              </div>
            </div>

            {hasCostPermission && (
              <div className="bg-card border border-border rounded-xl p-4 shadow-2xs flex flex-col justify-between">
                <div className="flex items-center gap-2 text-muted-foreground mb-2">
                  <Tag className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                  <span className="text-xs font-medium">Total Cost Value</span>
                </div>
                <div>
                  <p className="text-2xl font-bold text-foreground tabular-nums tracking-tight">
                    {formatCurrency(totalValue)}
                  </p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    Invested working capital
                  </p>
                </div>
              </div>
            )}

            <div className="bg-card border border-border rounded-xl p-4 shadow-2xs flex flex-col justify-between bg-gradient-to-br from-emerald-500/5 via-teal-500/5 to-transparent">
              <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400 mb-2">
                <TrendingUp className="h-4 w-4" />
                <span className="text-xs font-semibold">Est. Sales Revenue</span>
              </div>
              <div>
                <p className="text-2xl font-bold text-emerald-700 dark:text-emerald-400 tabular-nums tracking-tight">
                  {formatCurrency(totalRevenue)}
                </p>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  Potential retail value
                </p>
              </div>
            </div>
          </div>

          {/* Pricing Profile */}
          <div className="bg-card border border-border rounded-xl overflow-hidden shadow-2xs">
            <div className="bg-muted/30 px-4 py-3 border-b border-border flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Info className="h-4 w-4 text-muted-foreground" />
                <h3 className="text-sm font-semibold tracking-tight text-foreground">
                  Master Pricing Profile
                </h3>
              </div>
              {hasCostPermission && (
                <Badge
                  variant="outline"
                  className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20 text-xs font-medium"
                >
                  Profit Margin: {marginStr}%
                </Badge>
              )}
            </div>
            <div className={cn(
              "grid divide-y sm:divide-y-0 sm:divide-x divide-border",
              hasCostPermission ? "grid-cols-1 sm:grid-cols-3" : "grid-cols-1"
            )}>
              {hasCostPermission && (
                <div className="p-4 text-center">
                  <p className="text-xs text-muted-foreground font-medium mb-1">
                    Base Cost Price
                  </p>
                  <p className="text-base font-semibold text-foreground tabular-nums">
                    {formatCurrency(costPrice)}
                  </p>
                </div>
              )}
              <div className="p-4 text-center">
                <p className="text-xs text-muted-foreground font-medium mb-1">
                  Default Retail Price
                </p>
                <p className="text-base font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {formatCurrency(sellingPrice)}
                </p>
              </div>
              {hasCostPermission && (
                <div className="p-4 text-center">
                  <p className="text-xs text-muted-foreground font-medium mb-1">
                    Estimated Unit Markup
                  </p>
                  <p className="text-base font-semibold text-foreground tabular-nums">
                    {formatCurrency(Math.max(0, sellingPrice - costPrice))}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Batch Ledger */}
          <div className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-2">
                <History className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                <h3 className="text-sm font-semibold tracking-tight text-foreground">
                  Batch Ledger ({batches.length})
                </h3>
              </div>
              <span className="text-xs text-muted-foreground">
                FIFO / Expiry track
              </span>
            </div>

            <div className="bg-card border border-border shadow-2xs rounded-xl overflow-hidden">
              <Table>
                <TableHeader className="bg-muted/40">
                  <TableRow className="border-border">
                    <TableHead className="font-semibold text-xs text-muted-foreground py-2.5 pl-4">
                      Batch ID
                    </TableHead>
                    <TableHead className="font-semibold text-xs text-muted-foreground">
                      Expiry Date
                    </TableHead>
                    <TableHead className="font-semibold text-xs text-muted-foreground">
                      Supplier
                    </TableHead>
                    <TableHead className="text-right font-semibold text-xs text-muted-foreground">
                      Quantity
                    </TableHead>
                    {hasCostPermission && (
                      <TableHead className="text-right font-semibold text-xs text-muted-foreground">
                        Cost
                      </TableHead>
                    )}
                    <TableHead className="text-right font-semibold text-xs text-muted-foreground pr-4">
                      Selling / MRP
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {batches.length > 0 ? (
                    batches.map((batch, idx) => {
                      const rawQty = parseFloat(batch.quantity || 0);
                      const expiryStatus = getExpiryStatus(batch.expiry_date);

                      let badge = expiryStatus;
                      if (rawQty <= 0) {
                        badge = {
                          label: "Depleted",
                          color: "bg-muted text-muted-foreground border-border",
                        };
                      }

                      return (
                        <TableRow
                          key={batch.id || idx}
                          className="hover:bg-muted/40 transition-colors border-border/60"
                        >
                          <TableCell className="pl-4 py-3">
                            <span className="bg-muted text-foreground font-mono text-xs px-2 py-0.5 rounded border border-border font-medium">
                              {batch.batch_number || "B-Standard"}
                            </span>
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-col gap-1 items-start">
                              {batch.expiry_date ? (
                                <span className="text-xs font-medium text-foreground flex items-center gap-1.5">
                                  <Calendar className="h-3 w-3 text-muted-foreground" />
                                  {formatDate(batch.expiry_date, "MMM dd, yyyy")}
                                </span>
                              ) : (
                                <span className="text-xs text-muted-foreground/60 italic">
                                  No Expiry
                                </span>
                              )}
                              {badge && (
                                <Badge
                                  variant="outline"
                                  className={cn(
                                    "text-[10px] px-1.5 py-0 font-medium rounded shadow-none",
                                    badge.color,
                                  )}
                                >
                                  {badge.label}
                                  {badge.daysText ? ` (${badge.daysText})` : ""}
                                </Badge>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="text-xs font-medium text-muted-foreground">
                            {batch.Supplier?.name ||
                              batch.supplier?.name ||
                              batch.grn_items?.[0]?.grn?.supplier?.name ||
                              selectedItem?.supplier?.name || (
                                <span className="text-muted-foreground/50 italic">
                                  Direct Stock
                                </span>
                              )}
                          </TableCell>
                          <TableCell className="text-right">
                            <span
                              className={cn(
                                "text-xs font-semibold tabular-nums",
                                rawQty <= 0
                                  ? "text-muted-foreground line-through"
                                  : "text-foreground",
                              )}
                            >
                              {Number.isInteger(rawQty)
                                ? rawQty
                                : rawQty.toFixed(2)}{" "}
                              <span className="text-[10px] text-muted-foreground font-normal">
                                {product.unit?.short_name || "Units"}
                              </span>
                            </span>
                          </TableCell>
                          {hasCostPermission && (
                            <TableCell className="text-right text-xs font-medium text-muted-foreground tabular-nums">
                              {formatCurrency(batch.cost_price || 0)}
                            </TableCell>
                          )}
                          <TableCell className="text-right text-xs font-semibold text-foreground tabular-nums pr-4">
                            {formatCurrency(
                              batch.mrp_price ||
                                batch.selling_price ||
                                batch.price ||
                                sellingPrice,
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })
                  ) : (
                    <TableRow>
                      <TableCell
                        colSpan={6}
                        className="h-28 text-center text-muted-foreground text-xs italic"
                      >
                        No active batches tracked for this item.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
