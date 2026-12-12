"use client";

import React, { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetFooter,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import {
  PlusCircle,
  MinusCircle,
  Equal,
  CheckCircle2,
  Loader2,
  History,
  Barcode as BarcodeIcon,
  Warehouse,
  X,
  Hash,
  Check,
  Package,
  Layers,
  ArrowRight,
  Sparkles,
} from "lucide-react";
import { format } from "@/lib/date-utils";
import { ItemThumbnail } from "@/components/common/ItemThumbnail";
import { cn } from "@/lib/utils";

export const StockAdjustmentSheet = ({ open, onOpenChange, stock, onSuccess }) => {
  const { data: session } = useSession();
  const [submitting, setSubmitting] = useState(false);
  const [batches, setBatches] = useState([]);
  const [fetchingBatches, setFetchingBatches] = useState(false);
  const [copiedSku, setCopiedSku] = useState(false);
  const [copiedBarcode, setCopiedBarcode] = useState(false);
  const [formData, setFormData] = useState({
    type: "addition",
    quantity: "",
    reason: "",
    batchId: "all",
  });

  useEffect(() => {
    const fetchBatches = async () => {
      if (!stock || !open || !session?.accessToken) return;

      setFetchingBatches(true);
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
        console.error("Error fetching batches for adjustment:", error);
      } finally {
        setFetchingBatches(false);
      }
    };

    fetchBatches();
  }, [stock, open, session]);

  if (!stock) return null;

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

  const handleSubmit = async (e) => {
    e.preventDefault();
    const qtyNum = parseFloat(formData.quantity);
    if (!formData.quantity || isNaN(qtyNum) || qtyNum < 0) {
      toast.error("Please enter a valid non-negative quantity");
      return;
    }

    if (formData.type === "subtraction" && qtyNum > parseFloat(stock.quantity)) {
      toast.error("Cannot subtract more than the current available stock");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        branch_id: stock.branch_id,
        product_id: stock.product_id,
        product_variant_id: stock.product_variant_id,
        // NOTE: POST /stocks/adjust expects `type` + `product_batch_id`
        // (backend stockController.createStockAdjustment). Sending
        // `adjustment_type` / `batch_id` makes the API return
        // "Missing required fields" (400) and silently ignores the batch.
        type: formData.type,
        quantity: qtyNum,
        reason: formData.reason,
        product_batch_id: formData.batchId === "all" ? null : formData.batchId,
      };

      const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/stocks/adjust`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.accessToken}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (res.ok && data.status === "success") {
        toast.success("Stock adjusted successfully");
        onOpenChange(false);
        if (onSuccess) onSuccess();
      } else {
        toast.error(data.message || "Failed to adjust stock");
      }
    } catch {
      toast.error("Network error submitting adjustment");
    } finally {
      setSubmitting(false);
    }
  };

  const skuVal = stock.variant?.sku || stock.product?.code;
  const barcodeVal = stock.variant?.barcode || stock.product?.barcode;
  const currentBalance = parseFloat(stock.quantity || 0);
  const unitName = stock.product?.unit?.short_name || "pcs";
  const adjustQty = parseFloat(formData.quantity || 0);

  // Projected stock balance
  let projectedStock = currentBalance;
  if (!isNaN(adjustQty) && adjustQty >= 0) {
    if (formData.type === "addition") projectedStock = currentBalance + adjustQty;
    else if (formData.type === "subtraction") projectedStock = Math.max(0, currentBalance - adjustQty);
    else if (formData.type === "set_to") projectedStock = adjustQty;
  }

  const selectedBatch = batches.find((b) => String(b.id) === String(formData.batchId));

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="w-full! sm:max-w-xl! md:max-w-xl! p-0 overflow-hidden flex flex-col border-l border-border/80 bg-background shadow-2xl [&>button]:hidden"
      >
        {/* ── SHOPIFY-STYLE COMPACT HEADER ── */}
        <SheetHeader className="px-5 py-3.5 border-b border-border/80 bg-card/60 shrink-0">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <ItemThumbnail
                item={stock}
                image={stock.variant?.image || stock.product?.image}
                name={stock.product?.name}
                className="size-11 rounded-xl shrink-0"
              />
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <SheetTitle className="text-sm font-semibold text-foreground tracking-tight truncate leading-snug">
                    {stock.product?.name || "Adjust Stock Level"}
                  </SheetTitle>
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground bg-muted/60 border border-border/60 px-2 py-0.5 rounded-md">
                    <Warehouse className="size-3 text-emerald-600 dark:text-emerald-400" />
                    <span>{stock.branch?.name || "Branch"}</span>
                  </span>
                </div>

                {/* Variant, SKU and Barcode Badges */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {stock.variant?.name &&
                    stock.variant.name.toLowerCase() !== "default" && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground px-2 py-0.5 rounded-md bg-muted/50 border border-border/60">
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
                          ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/30"
                          : "bg-muted/40 text-muted-foreground border-border/60 hover:text-foreground hover:bg-muted"
                      )}
                      title="Click to copy SKU"
                    >
                      {copiedSku ? (
                        <>
                          <Check className="size-3 text-emerald-500" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Hash className="size-3 text-muted-foreground/70 shrink-0" />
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
                          ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/30"
                          : "bg-muted/40 text-muted-foreground border-border/60 hover:text-foreground hover:bg-muted"
                      )}
                      title="Click to copy Barcode"
                    >
                      {copiedBarcode ? (
                        <>
                          <Check className="size-3 text-emerald-500" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <BarcodeIcon className="size-3 text-muted-foreground/70 shrink-0" />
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
              onClick={() => onOpenChange(false)}
              className="size-8 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/60 shrink-0 cursor-pointer"
            >
              <X className="size-4" />
            </Button>
          </div>
        </SheetHeader>

        {/* ── SHEET BODY ── */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-muted/20">
          {/* Stock Metrics Card */}
          <div className="grid grid-cols-2 gap-3">
            {/* Current Stock */}
            <div className="p-3.5 rounded-xl bg-card border border-border/80 shadow-2xs">
              <span className="text-[11px] font-medium text-muted-foreground">Current Stock</span>
              <div className="flex items-baseline gap-1.5 mt-1">
                <span className="text-xl font-semibold text-foreground tabular-nums">
                  {currentBalance.toFixed(0)}
                </span>
                <span className="text-xs font-normal text-muted-foreground">
                  {unitName}
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground/70 mt-1">
                On-hand at {stock.branch?.name || "branch"}
              </p>
            </div>

            {/* Projected Stock Balance */}
            <div className="p-3.5 rounded-xl bg-card border border-border/80 shadow-2xs">
              <span className="text-[11px] font-medium text-muted-foreground">Projected Balance</span>
              <div className="flex items-baseline gap-1.5 mt-1">
                <span className="text-xl font-semibold text-foreground/90 tabular-nums">
                  {projectedStock.toFixed(0)}
                </span>
                <span className="text-xs font-normal text-muted-foreground">
                  {unitName}
                </span>
                {formData.quantity && (
                  <span
                    className={cn(
                      "text-[10px] font-medium ml-auto px-1.5 py-0.5 rounded",
                      projectedStock > currentBalance
                        ? "text-emerald-500 bg-emerald-500/10"
                        : projectedStock < currentBalance
                        ? "text-rose-500 bg-rose-500/10"
                        : "text-muted-foreground bg-muted"
                    )}
                  >
                    {projectedStock > currentBalance
                      ? `+${(projectedStock - currentBalance).toFixed(0)}`
                      : (projectedStock - currentBalance).toFixed(0)}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-muted-foreground/70 mt-1">
                After adjustment applied
              </p>
            </div>
          </div>

          <form id="stock-adjust-form" onSubmit={handleSubmit} className="space-y-4">
            {/* Adjustment Type Segmented Selection */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-foreground">Adjustment Action</Label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, type: "addition" })}
                  className={cn(
                    "flex flex-col items-center justify-center p-2.5 rounded-lg border text-xs font-medium transition-all cursor-pointer text-center gap-1",
                    formData.type === "addition"
                      ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-500 font-medium"
                      : "border-border/60 bg-card hover:bg-muted/30 text-muted-foreground hover:text-foreground"
                  )}
                >
                  <PlusCircle className="size-3.5" />
                  <span>Addition</span>
                </button>

                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, type: "subtraction" })}
                  className={cn(
                    "flex flex-col items-center justify-center p-2.5 rounded-lg border text-xs font-medium transition-all cursor-pointer text-center gap-1",
                    formData.type === "subtraction"
                      ? "border-rose-500/40 bg-rose-500/10 text-rose-500 font-medium"
                      : "border-border/60 bg-card hover:bg-muted/30 text-muted-foreground hover:text-foreground"
                  )}
                >
                  <MinusCircle className="size-3.5" />
                  <span>Subtraction</span>
                </button>

                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, type: "set_to" })}
                  className={cn(
                    "flex flex-col items-center justify-center p-2.5 rounded-lg border text-xs font-medium transition-all cursor-pointer text-center gap-1",
                    formData.type === "set_to"
                      ? "border-primary/40 bg-primary/10 text-primary font-medium"
                      : "border-border/60 bg-card hover:bg-muted/30 text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Equal className="size-3.5" />
                  <span>Reset / Count</span>
                </button>
              </div>
            </div>

            {/* Target Batch */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-semibold text-foreground">Target Batch (Optional)</Label>
                {selectedBatch && (
                  <span className="text-[11px] text-muted-foreground font-medium tabular-nums">
                    Batch Stock: {parseFloat(selectedBatch.quantity || 0).toFixed(0)} {unitName}
                  </span>
                )}
              </div>
              <Select
                value={formData.batchId}
                onValueChange={(val) => setFormData({ ...formData, batchId: val })}
                disabled={fetchingBatches}
              >
                <SelectTrigger className="h-9 bg-card border-border/80 rounded-lg text-xs font-medium">
                  <SelectValue placeholder="Select batch" />
                </SelectTrigger>
                <SelectContent className="text-xs">
                  <SelectItem value="all" className="cursor-pointer">
                    <div className="flex items-center gap-2">
                      <History className="size-3.5 text-muted-foreground" />
                      <span>General Inventory (FIFO Deduction)</span>
                    </div>
                  </SelectItem>
                  {batches.map((batch) => (
                    <SelectItem key={batch.id} value={batch.id} className="cursor-pointer">
                      <div className="flex items-center gap-2">
                        <BarcodeIcon className="size-3.5 text-muted-foreground/70" />
                        <span className="font-mono text-xs text-foreground/90">#{batch.batch_number}</span>
                        <span className="text-muted-foreground text-[11px] tabular-nums">
                          ({parseFloat(batch.quantity || 0).toFixed(0)} {unitName}
                          {batch.expiry_date && ` • Exp: ${format(new Date(batch.expiry_date), "MMM yyyy")}`})
                        </span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Quantity */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-foreground">
                {formData.type === "set_to" ? "New Total Count" : "Quantity to Adjust"}
              </Label>
              <div className="relative">
                <Input
                  type="number"
                  step="any"
                  min="0"
                  placeholder="0"
                  className="h-9 bg-card border-border/80 rounded-lg text-xs font-semibold tabular-nums pr-12"
                  value={formData.quantity}
                  onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
                  required
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-normal text-muted-foreground pointer-events-none">
                  {unitName}
                </span>
              </div>
            </div>

            {/* Reason / Notes */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-foreground">Reason / Notes</Label>
              <Textarea
                placeholder="e.g. Annual stock audit, damaged goods disposal, supplier discrepancy..."
                className="min-h-20 bg-card border-border/80 rounded-lg text-xs leading-relaxed resize-none"
                value={formData.reason}
                onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
              />
            </div>
          </form>
        </div>

        {/* ── FOOTER ── */}
        <div className="px-5 py-3 bg-card border-t border-border/80 flex flex-row items-center justify-between gap-3 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
            className="h-8 text-xs border-border/80 hover:bg-muted/50 cursor-pointer"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="stock-adjust-form"
            size="sm"
            disabled={submitting}
            className="h-8 text-xs bg-primary text-primary-foreground hover:bg-primary/90 font-medium gap-1.5 cursor-pointer shadow-xs"
          >
            {submitting ? (
              <>
                <Loader2 className="size-3.5 animate-spin" />
                <span>Applying...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="size-3.5" />
                <span>Confirm Adjustment</span>
              </>
            )}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
};
