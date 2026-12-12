"use client";

import React, { useState, useEffect } from "react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from "sonner";
import {
  Package,
  Layers,
  Calendar,
  Barcode as BarcodeIcon,
  Warehouse,
  History,
  TrendingUp,
  AlertCircle,
  Loader2,
  Edit2,
  Copy,
  Check,
  Hash,
  X,
  AlertTriangle,
  Clock,
} from "lucide-react";
import { format } from "@/lib/date-utils";
import { useSession } from "next-auth/react";
import { cn } from "@/lib/utils";
import { ItemThumbnail } from "@/components/common/ItemThumbnail";
import { useAppSettings } from "@/app/hooks/useAppSettings";

export const StockBatchSheet = ({ isOpen, onClose, stock }) => {
  const { data: session } = useSession();
  const { formatCurrency } = useAppSettings();
  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(false);
  const [editingBatch, setEditingBatch] = useState(null);
  const [newExpiryStr, setNewExpiryStr] = useState("");
  const [isUpdating, setIsUpdating] = useState(false);

  // Micro-copy interactions
  const [copiedSku, setCopiedSku] = useState(false);
  const [copiedBarcode, setCopiedBarcode] = useState(false);

  useEffect(() => {
    const fetchBatches = async () => {
      if (!stock || !isOpen || !session?.accessToken) return;

      setLoading(true);
      try {
        const params = new URLSearchParams({
          branch_id: stock.branch_id,
        });

        const res = await fetch(
          `${process.env.NEXT_PUBLIC_API_BASE_URL}/products/variants/${stock.product_variant_id}/batches?${params.toString()}`,
          {
            headers: { Authorization: `Bearer ${session.accessToken}` },
          }
        );

        const data = await res.json();
        if (data.status === "success") {
          setBatches(data.data || []);
        }
      } catch (error) {
        console.error("Error fetching batches:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchBatches();
  }, [stock, isOpen, session]);

  const handleUpdateExpiry = async (batchId) => {
    if (!session?.accessToken) return;
    setIsUpdating(true);
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/stocks/batches/${batchId}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.accessToken}`,
          },
          body: JSON.stringify({ expiry_date: newExpiryStr || null }),
        }
      );
      const data = await res.json();
      if (res.ok && data.status === "success") {
        toast.success("Batch expiry date updated");
        setBatches((prev) =>
          prev.map((b) =>
            b.id === batchId ? { ...b, expiry_date: newExpiryStr || null } : b
          )
        );
        setEditingBatch(null);
      } else {
        toast.error(data.message || "Failed to update batch");
      }
    } catch {
      toast.error("Network error updating batch");
    } finally {
      setIsUpdating(false);
    }
  };

  const copyToClipboard = (text, type) => {
    if (!text) return;
    try {
      navigator.clipboard.writeText(text);
      if (type === "sku") {
        setCopiedSku(true);
        setTimeout(() => setCopiedSku(false), 1600);
      } else if (type === "barcode") {
        setCopiedBarcode(true);
        setTimeout(() => setCopiedBarcode(false), 1600);
      }
    } catch {
      // fallback
    }
  };

  if (!stock) return null;

  const skuVal = stock.variant?.sku || stock.product?.code;
  const barcodeVal = stock.variant?.barcode || stock.product?.barcode;
  const onHandQty = parseFloat(stock.quantity || 0);
  const activeBatchesCount = batches.filter((b) => parseFloat(b.quantity || 0) > 0).length;

  return (
    <Sheet open={isOpen} onOpenChange={onClose}>
      <SheetContent
        side="right"
        className="w-full! sm:max-w-xl! md:max-w-2xl! lg:max-w-3xl! p-0 overflow-hidden flex flex-col border-l border-border/80 bg-background shadow-2xl [&>button]:hidden"
      >
        {/* ── HEADER ── */}
        <SheetHeader className="px-5 py-4 border-b border-border/80 bg-card/60 shrink-0">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              <ItemThumbnail
                item={stock}
                image={stock.variant?.image || stock.product?.image}
                name={stock.product?.name}
                className="size-11 rounded-xl shrink-0"
              />
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <SheetTitle className="text-sm font-semibold text-foreground tracking-tight truncate leading-snug">
                    {stock.product?.name || "Product Stock"}
                  </SheetTitle>
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground bg-muted/60 border border-border/60 px-2 py-0.5 rounded-md">
                    <Warehouse className="size-3 text-emerald-600 dark:text-emerald-400" />
                    <span>{stock.branch?.name || "Branch"}</span>
                  </span>
                </div>

                {/* Variant, SKU and Barcode Tags */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {stock.variant?.name &&
                    stock.variant.name.toLowerCase() !== "default" && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-700 dark:text-indigo-300 px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200/80 dark:border-indigo-800/80">
                        <span className="size-1.5 rounded-full bg-indigo-500" />
                        {stock.variant.name}
                      </span>
                    )}

                  {skuVal && (
                    <button
                      type="button"
                      onClick={() => copyToClipboard(skuVal, "sku")}
                      className={cn(
                        "inline-flex items-center gap-1 text-[11px] font-mono px-2 py-0.5 rounded-md border transition-colors cursor-pointer select-none",
                        copiedSku
                          ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                          : "bg-sky-50 dark:bg-sky-950/60 text-sky-800 dark:text-sky-300 border-sky-200/80 dark:border-sky-800/80 hover:bg-sky-100 dark:hover:bg-sky-900/40"
                      )}
                      title="Click to copy SKU"
                    >
                      {copiedSku ? (
                        <>
                          <Check className="size-3 text-emerald-600 dark:text-emerald-400" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Hash className="size-3 text-sky-600 dark:text-sky-400 shrink-0" />
                          <span>SKU: {skuVal}</span>
                        </>
                      )}
                    </button>
                  )}

                  {barcodeVal && (
                    <button
                      type="button"
                      onClick={() => copyToClipboard(barcodeVal, "barcode")}
                      className={cn(
                        "inline-flex items-center gap-1 text-[11px] font-mono px-2 py-0.5 rounded-md border transition-colors cursor-pointer select-none",
                        copiedBarcode
                          ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                          : "bg-purple-50 dark:bg-purple-950/60 text-purple-800 dark:text-purple-300 border-purple-200/80 dark:border-purple-800/80 hover:bg-purple-100 dark:hover:bg-purple-900/40"
                      )}
                      title="Click to copy barcode"
                    >
                      {copiedBarcode ? (
                        <>
                          <Check className="size-3 text-emerald-600 dark:text-emerald-400" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <BarcodeIcon className="size-3 text-purple-600 dark:text-purple-400 shrink-0" />
                          <span>Bar: {barcodeVal}</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Close Button */}
            <Button
              variant="ghost"
              size="icon"
              onClick={onClose}
              className="size-8 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/60 shrink-0 cursor-pointer"
            >
              <X className="size-4" />
            </Button>
          </div>
        </SheetHeader>

        {/* ── SHEET BODY ── */}
        <div className="flex-1 overflow-hidden flex flex-col bg-muted/20">
          {loading ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-2.5 opacity-60">
              <Loader2 className="size-6 animate-spin text-emerald-600 dark:text-emerald-400" />
              <p className="text-xs font-medium text-muted-foreground">Loading batch data...</p>
            </div>
          ) : (
            <ScrollArea className="flex-1 px-5 py-4">
              <div className="space-y-4">
                {/* ── SHOPIFY BATCH TABLE CARD ── */}
                <div className="rounded-xl border border-border/80 bg-card overflow-hidden shadow-2xs">
                  <div className="px-4 py-3 border-b border-border/80 bg-muted/30 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <History className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                      <h4 className="text-xs font-semibold text-foreground">
                        Batch Allocations ({batches.length})
                      </h4>
                    </div>

                    <div className="flex items-center gap-3 text-xs">
                      <span className="text-muted-foreground font-normal">
                        Active Batches: <span className="font-semibold text-foreground/90 tabular-nums">{activeBatchesCount}</span>
                      </span>
                      <span className="text-border">•</span>
                      <span className="text-muted-foreground font-normal">
                        Total Stock: <span className="font-semibold text-foreground/90 tabular-nums">{onHandQty.toFixed(0)} {stock.product?.unit?.short_name || "units"}</span>
                      </span>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader className="bg-muted/30 border-b border-border/60">
                        <TableRow className="border-none hover:bg-transparent">
                          <TableHead className="h-8 py-1.5 px-4 text-[11px] font-semibold tracking-normal text-muted-foreground min-w-[150px]">
                            Batch Number
                          </TableHead>
                          <TableHead className="h-8 py-1.5 px-3 text-[11px] font-semibold tracking-normal text-muted-foreground text-center w-32">
                            Expiry Date
                          </TableHead>
                          <TableHead className="h-8 py-1.5 px-3 text-[11px] font-semibold tracking-normal text-muted-foreground text-right w-28">
                            Selling Price
                          </TableHead>
                          <TableHead className="h-8 py-1.5 px-3 text-[11px] font-semibold tracking-normal text-muted-foreground text-right w-28">
                            Cost Price
                          </TableHead>
                          <TableHead className="h-8 py-1.5 px-4 text-[11px] font-semibold tracking-normal text-muted-foreground text-right w-24">
                            Remaining
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody className="divide-y divide-border/40">
                        {batches.length > 0 ? (
                          batches.map((batch, idx) => {
                            const batchQty = parseFloat(batch.quantity || 0);
                            const isExpired =
                              batch.expiry_date && new Date(batch.expiry_date) < new Date();
                            const isDepleted = batchQty <= 0;

                            return (
                              <TableRow
                                key={batch.id || idx}
                                className="border-border/40 hover:bg-muted/20 transition-colors group"
                              >
                                {/* Batch Number & Status */}
                                <TableCell className="py-2 px-4 align-middle">
                                  <div className="flex items-center gap-2">
                                    <span className="font-mono text-xs font-medium text-foreground/90 tracking-tight">
                                      #{batch.batch_number || "DEF-BATCH"}
                                    </span>
                                    {isExpired && (
                                      <span className="inline-flex items-center px-1.5 py-0.2 rounded text-[10px] font-medium bg-rose-500/10 text-rose-500 border border-rose-500/20">
                                        Expired
                                      </span>
                                    )}
                                    {isDepleted && !isExpired && (
                                      <span className="inline-flex items-center px-1.5 py-0.2 rounded text-[10px] font-medium bg-muted/60 text-muted-foreground border border-border/40">
                                        Depleted
                                      </span>
                                    )}
                                  </div>
                                </TableCell>

                                {/* Expiry Date with Edit Trigger */}
                                <TableCell className="py-2 px-3 text-center align-middle">
                                  <div className="inline-flex items-center justify-center gap-1.5 text-xs">
                                    <span className={cn(isExpired ? "text-rose-500 font-medium" : "text-muted-foreground font-normal")}>
                                      {batch.expiry_date
                                        ? format(new Date(batch.expiry_date), "dd MMM yyyy")
                                        : "No Expiry"}
                                    </span>
                                    <Popover
                                      open={editingBatch === batch.id}
                                      onOpenChange={(op) => {
                                        if (op) {
                                          setEditingBatch(batch.id);
                                          setNewExpiryStr(
                                            batch.expiry_date
                                              ? new Date(batch.expiry_date)
                                                  .toISOString()
                                                  .split("T")[0]
                                              : ""
                                          );
                                        } else {
                                          setEditingBatch(null);
                                        }
                                      }}
                                    >
                                      <PopoverTrigger asChild>
                                        <button
                                          type="button"
                                          className="p-1 rounded opacity-0 group-hover:opacity-100 hover:bg-muted text-muted-foreground hover:text-foreground cursor-pointer transition-all"
                                          title="Edit Expiry Date"
                                        >
                                          <Edit2 className="size-3" />
                                        </button>
                                      </PopoverTrigger>
                                      <PopoverContent className="w-56 p-3" align="center">
                                        <div className="space-y-2.5">
                                          <h5 className="text-xs font-semibold text-foreground">
                                            Update Expiry Date
                                          </h5>
                                          <Input
                                            type="date"
                                            value={newExpiryStr}
                                            onChange={(e) => setNewExpiryStr(e.target.value)}
                                            className="h-8 text-xs"
                                          />
                                          <div className="flex gap-2 justify-end pt-1">
                                            <Button
                                              variant="outline"
                                              size="sm"
                                              className="h-7 text-xs px-2"
                                              onClick={() => setEditingBatch(null)}
                                            >
                                              Cancel
                                            </Button>
                                            <Button
                                              size="sm"
                                              className="h-7 text-xs px-2.5 bg-primary text-primary-foreground hover:bg-primary/90"
                                              onClick={() => handleUpdateExpiry(batch.id)}
                                              disabled={isUpdating}
                                            >
                                              {isUpdating ? "Saving..." : "Save"}
                                            </Button>
                                          </div>
                                        </div>
                                      </PopoverContent>
                                    </Popover>
                                  </div>
                                </TableCell>

                                {/* Selling Price */}
                                <TableCell className="py-2 px-3 text-right align-middle">
                                  <span className="text-xs font-medium text-foreground/90 tabular-nums">
                                    {parseFloat(batch.selling_price || 0) > 0
                                      ? formatCurrency(batch.selling_price)
                                      : "—"}
                                  </span>
                                </TableCell>

                                {/* Cost Price */}
                                <TableCell className="py-2 px-3 text-right align-middle">
                                  <span className="text-xs font-normal text-muted-foreground tabular-nums">
                                    {parseFloat(batch.cost_price || 0) > 0
                                      ? formatCurrency(batch.cost_price)
                                      : "—"}
                                  </span>
                                </TableCell>

                                {/* Remaining Quantity Badge */}
                                <TableCell className="py-2 px-4 text-right align-middle">
                                  <span
                                    className={cn(
                                      "inline-flex items-center justify-center min-w-[28px] px-2 py-0.5 rounded text-xs font-medium tabular-nums border",
                                      batchQty > 0
                                        ? "bg-muted/40 text-foreground/90 border-border/60"
                                        : "bg-muted/20 text-muted-foreground border-transparent"
                                    )}
                                  >
                                    {batchQty.toFixed(0)}
                                  </span>
                                </TableCell>
                              </TableRow>
                            );
                          })
                        ) : (
                          <TableRow>
                            <TableCell colSpan={5} className="py-8 text-center text-xs text-muted-foreground">
                              <Package className="size-5 mx-auto opacity-30 mb-1.5" />
                              No batch allocations recorded for this branch.
                            </TableCell>
                          </TableRow>
                        )}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              </div>
            </ScrollArea>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
};
