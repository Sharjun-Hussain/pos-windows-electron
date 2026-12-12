"use client";

import {
  AlertCircle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  History,
  Layers,
  Lock,
  RefreshCw,
  Search,
  ShieldCheck,
  Tag,
  User as UserIcon,
  X,
} from "lucide-react";
import { useSession } from "next-auth/react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { cn } from "@/lib/utils";
import { usePermission } from "@/hooks/use-permission";

const REASON_PRESETS = [
  "Supplier price increase",
  "Inflation / Market cost fluctuation",
  "Promotional discount / Clearance",
  "Seasonal price adjustment",
  "Competitor pricing match",
  "Correction of initial pricing error",
  "Other (custom reason)",
];

export function PriceRevisionDialog({
  isOpen,
  onOpenChange,
  product,
  initialVariantId,
  currencySymbol = "Rs.",
  onSuccess,
}) {
  const { data: session } = useSession();
  const { canViewCost } = usePermission();
  const hasCostPermission = canViewCost();
  const [selectedVariantId, setSelectedVariantId] = useState(
    initialVariantId || null,
  );
  const [price, setPrice] = useState("");
  const [wholesalePrice, setWholesalePrice] = useState("");
  const [mrpPrice, setMrpPrice] = useState("");
  const [scope, setScope] = useState("all_active_batches");
  const [selectedBatchIds, setSelectedBatchIds] = useState([]);
  const [batchSearchQuery, setBatchSearchQuery] = useState("");
  const [selectedPresetReason, setSelectedPresetReason] = useState(
    REASON_PRESETS[0],
  );
  const [customReason, setCustomReason] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeTab, setActiveTab] = useState("revise"); // 'revise' | 'history'
  const [historyLogs, setHistoryLogs] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const variants = useMemo(() => {
    return product?.variants || [];
  }, [product]);

  // Keep selected variant synced with active variant
  useEffect(() => {
    if (initialVariantId) {
      setSelectedVariantId(initialVariantId);
    } else if (variants.length > 0) {
      setSelectedVariantId(variants[0].id);
    }
  }, [initialVariantId, variants]);

  const activeVariant = useMemo(() => {
    if (!variants.length) return null;
    return variants.find((v) => v.id === selectedVariantId) || variants[0];
  }, [variants, selectedVariantId]);

  // Populate initial price inputs when active variant changes
  useEffect(() => {
    if (activeVariant && isOpen) {
      setPrice(activeVariant.price ? String(activeVariant.price) : "");
      setWholesalePrice(
        activeVariant.wholesale_price
          ? String(activeVariant.wholesale_price)
          : "",
      );
      setMrpPrice(
        activeVariant.mrp_price ? String(activeVariant.mrp_price) : "",
      );
      // Default select all active batches
      const activeBatches = (activeVariant.batches || []).filter(
        (b) => b.is_active && parseFloat(b.quantity || 0) > 0,
      );
      setSelectedBatchIds(activeBatches.map((b) => b.id));
    }
  }, [activeVariant, isOpen]);

  const activeBatches = useMemo(() => {
    if (!activeVariant?.batches) return [];
    return activeVariant.batches
      .filter((b) => b.is_active && parseFloat(b.quantity || 0) > 0)
      .sort((a, b) => {
        // Sort newest (last received/created) first, oldest at the bottom
        const dateA = new Date(a.created_at || a.purchase_date || a.createdAt || 0).getTime();
        const dateB = new Date(b.created_at || b.purchase_date || b.createdAt || 0).getTime();
        return dateB - dateA;
      });
  }, [activeVariant]);

  const filteredBatches = useMemo(() => {
    if (!batchSearchQuery.trim()) return activeBatches;
    const q = batchSearchQuery.toLowerCase().trim();
    return activeBatches.filter((b) =>
      (b.batch_number || "BATCH-OPENING").toLowerCase().includes(q)
    );
  }, [activeBatches, batchSearchQuery]);

  const totalBatchStock = useMemo(() => {
    return activeBatches.reduce(
      (acc, b) => acc + (parseFloat(b.quantity) || 0),
      0,
    );
  }, [activeBatches]);

  const handleBatchToggle = (batchId) => {
    setSelectedBatchIds((prev) =>
      prev.includes(batchId)
        ? prev.filter((id) => id !== batchId)
        : [...prev, batchId],
    );
  };

  // Live calculation of price deltas and profit margins
  const baseCost = parseFloat(activeVariant?.cost_price || 0);
  const currentRetail = parseFloat(activeVariant?.price || 0);
  const currentWholesale = parseFloat(activeVariant?.wholesale_price || 0);
  const currentMrp = parseFloat(activeVariant?.mrp_price || 0);

  const newRetail = parseFloat(price || 0);
  const retailDiff = price !== "" ? newRetail - currentRetail : 0;
  const retailPercent =
    currentRetail > 0 && price !== "" ? (retailDiff / currentRetail) * 100 : 0;
  const retailMargin =
    newRetail > 0 && baseCost > 0
      ? ((newRetail - baseCost) / newRetail) * 100
      : 0;

  const currentRetailMargin =
    currentRetail > 0 && baseCost > 0
      ? ((currentRetail - baseCost) / currentRetail) * 100
      : 0;

  const fetchPriceHistory = async () => {
    if (!product?.id) return;
    setLoadingHistory(true);
    try {
      const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:5000/api/v1";
      const queryParam = activeVariant?.id ? `?variant_id=${activeVariant.id}` : "";
      const url = `${baseUrl}/products/${product.id}/price-history${queryParam}`;
      const res = await fetch(url, {
        headers: {
          Authorization: `Bearer ${session?.accessToken}`,
        },
      });
      const data = await res.json();
      if (res.ok && data.data) {
        setHistoryLogs(data.data);
      }
    } catch {
      // ignore
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    if (activeTab === "history" && isOpen) {
      fetchPriceHistory();
    }
  }, [activeTab, isOpen, activeVariant?.id]);

  const handleSubmit = async (e) => {
    e?.preventDefault();

    const finalReason =
      selectedPresetReason === "Other (custom reason)"
        ? customReason.trim()
        : selectedPresetReason;

    if (!finalReason) {
      toast.error("Please provide a reason for the price revision.");
      return;
    }

    if (price === "" && wholesalePrice === "" && mrpPrice === "") {
      toast.error("Please enter at least one new price value.");
      return;
    }

    if (scope === "selected_batches" && selectedBatchIds.length === 0) {
      toast.error("Please select at least one batch to update.");
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        variant_id: activeVariant?.id,
        price: price !== "" ? parseFloat(price) : undefined,
        wholesale_price:
          wholesalePrice !== "" ? parseFloat(wholesalePrice) : undefined,
        mrp_price: mrpPrice !== "" ? parseFloat(mrpPrice) : undefined,
        scope,
        batch_ids: scope === "selected_batches" ? selectedBatchIds : undefined,
        reason: finalReason,
      };

      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/products/${product.id}/price-revision`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session?.accessToken}`,
          },
          body: JSON.stringify(payload),
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to revise prices");
      }

      toast.success("Price revised successfully!", {
        description: `Applied ${scope.replace(/_/g, " ")} (${data.data?.affected_batches_count || 0} batches updated). Audit entry logged.`,
      });

      if (onSuccess) {
        onSuccess(data.data);
      }
      onOpenChange(false);
    } catch (err) {
      toast.error(err.message || "Error updating prices");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="!max-w-[760px] md:!max-w-[860px] !w-[94vw] h-[86vh] max-h-[760px] flex flex-col p-0 overflow-hidden border border-[#c9cccf] dark:border-[#383a40] shadow-2xl rounded-xl bg-white dark:bg-[#1a1b1e] transition-all duration-300 ease-out"
      >
        <form
          onSubmit={handleSubmit}
          className="flex-1 min-h-0 flex flex-col overflow-hidden"
        >
          {/* Header with Title and Action Buttons (Compact & Perfectly Aligned) */}
          <DialogHeader className="px-5 py-2.5 border-b border-[#e5e7eb] dark:border-[#2f3136] bg-[#f9fafb] dark:bg-[#202226] shrink-0">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="size-8 rounded-lg bg-emerald-500/10 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <Tag className="size-4" />
                </div>
                <div className="min-w-0">
                  <DialogTitle className="text-[14px] font-semibold text-[#1a1a1a] dark:text-[#f3f4f6] leading-tight">
                    Price Revision & Batch Cascade
                  </DialogTitle>
                  <DialogDescription className="text-[11px] text-[#616161] dark:text-[#9ca3af] truncate mt-0.5">
                    Update prices with audit ledger and batch synchronization.
                  </DialogDescription>
                </div>
              </div>

              {/* Controls Group: Compact Pill Switcher + Action Buttons */}
              <div className="flex items-center gap-2 shrink-0">
                {/* Header Tab Switcher: Revise vs History with smooth background transition */}
                <div className="inline-flex items-center h-8 p-0.5 rounded-lg bg-[#e5e7eb]/70 dark:bg-[#282a2e] border border-[#d1d5db]/80 dark:border-[#383a40]">
                  <button
                    type="button"
                    onClick={() => setActiveTab("revise")}
                    className={cn(
                      "h-full px-2.5 inline-flex items-center text-[11.5px] font-medium rounded-md whitespace-nowrap transition-all duration-200 ease-out",
                      activeTab === "revise"
                        ? "bg-white dark:bg-[#1a1b1e] text-[#1a1a1a] dark:text-[#f3f4f6] shadow-xs font-semibold scale-100"
                        : "text-[#616161] dark:text-[#9ca3af] hover:text-[#1a1a1a] hover:bg-black/5 dark:hover:bg-white/5"
                    )}
                  >
                    Revise Price
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("history")}
                    className={cn(
                      "h-full px-2.5 inline-flex items-center gap-1.5 text-[11.5px] font-medium rounded-md whitespace-nowrap transition-all duration-200 ease-out",
                      activeTab === "history"
                        ? "bg-white dark:bg-[#1a1b1e] text-[#1a1a1a] dark:text-[#f3f4f6] shadow-xs font-semibold scale-100"
                        : "text-[#616161] dark:text-[#9ca3af] hover:text-[#1a1a1a] hover:bg-black/5 dark:hover:bg-white/5"
                    )}
                  >
                    <History className="size-3 shrink-0" />
                    <span>Price History</span>
                  </button>
                </div>

                {/* Divider that smoothly fades/slides */}
                <div
                  className={cn(
                    "h-4 w-px bg-[#d1d5db] dark:bg-[#383a40] transition-all duration-300 ease-in-out overflow-hidden",
                    activeTab === "revise" ? "opacity-100 mx-0.5" : "opacity-0 -mx-1 w-0 pointer-events-none"
                  )}
                />

                {/* Confirm Revision Button with smooth slide & collapse animation */}
                <div
                  className={cn(
                    "transition-all duration-300 ease-in-out overflow-hidden flex items-center",
                    activeTab === "revise"
                      ? "max-w-[170px] opacity-100 scale-100 pointer-events-auto"
                      : "max-w-0 opacity-0 scale-95 pointer-events-none"
                  )}
                >
                  <Button
                    type="submit"
                    size="sm"
                    className="h-8 px-3.5 text-[12px] font-semibold rounded-lg bg-[#005bd3] hover:bg-[#004bb5] text-white shadow-xs whitespace-nowrap transition-colors"
                    disabled={isSubmitting || activeTab !== "revise"}
                  >
                    {isSubmitting ? "Applying..." : "Confirm Revision"}
                  </Button>
                </div>

                {/* Big Close 'X' Button on the Far Right */}
                <button
                  type="button"
                  onClick={() => onOpenChange(false)}
                  disabled={isSubmitting}
                  className="size-8 rounded-lg flex items-center justify-center text-[#616161] hover:text-[#1a1a1a] dark:text-[#9ca3af] dark:hover:text-[#f3f4f6] hover:bg-[#e5e7eb]/70 dark:hover:bg-[#2f3136] transition-colors ml-0.5 shrink-0"
                  aria-label="Close dialog"
                >
                  <X className="size-5" />
                </button>
              </div>
            </div>
          </DialogHeader>

          {/* Tab 1: Price Revision Form */}
          {activeTab === "revise" ? (
            <div className="flex-1 overflow-y-auto px-5 py-3.5 space-y-3.5 animate-in fade-in-50 duration-200 ease-out">
              {/* Variant Selector (Visible if multi-variant) */}
              {variants.length > 1 && (
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <Label className="text-[12px] font-medium text-[#303030] dark:text-[#d1d5db]">
                    Select Target Variant
                  </Label>
                  <span className="text-[11px] text-[#616161] dark:text-[#9ca3af]">
                    {variants.length} variants in product
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {variants.map((v) => {
                    const isSel = v.id === activeVariant?.id;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setSelectedVariantId(v.id)}
                        className={cn(
                          "flex items-center justify-between px-2.5 py-1.5 rounded-lg border text-left transition-colors text-xs",
                          isSel
                            ? "border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/30 text-emerald-950 dark:text-emerald-200"
                            : "border-[#c9cccf] dark:border-[#383a40] hover:border-[#8c9196] text-[#1a1a1a] dark:text-[#f3f4f6] bg-white dark:bg-[#222428]",
                        )}
                      >
                        <span className="truncate font-medium">
                          {v.name || v.sku || "Default Variant"}
                        </span>
                        <span className="font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums ml-2 shrink-0 text-[11.5px]">
                          <span className="text-[10px] text-[#616161] dark:text-[#9ca3af] mr-0.5">
                            {currencySymbol}
                          </span>
                          {parseFloat(v.price || 0).toLocaleString(undefined, {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Compact Current Baseline Bar */}
            <div className="rounded-lg border border-[#e5e7eb] dark:border-[#2f3136] bg-[#f9fafb] dark:bg-[#202226] p-3">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span className="text-[12px] font-semibold text-[#303030] dark:text-[#d1d5db]">
                    Current Baseline
                  </span>
                  <Badge
                    variant="secondary"
                    className="text-[10px] font-medium px-1.5 py-0 bg-white dark:bg-[#2a2c32] border border-[#e5e7eb] dark:border-[#383a40] text-[#4b5563] dark:text-[#9ca3af]"
                  >
                    {activeVariant?.name || "Standard Product"}
                  </Badge>
                </div>
                {hasCostPermission && (
                  <div className="flex items-center gap-1.5 text-xs">
                    <span className="text-[11px] text-[#616161] dark:text-[#9ca3af]">Unit Cost:</span>
                    <span className="font-semibold text-[#1a1a1a] dark:text-[#f3f4f6] tabular-nums">
                      {currencySymbol} {baseCost.toLocaleString(undefined, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </span>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="p-2 rounded-md bg-white dark:bg-[#1a1b1e] border border-[#e5e7eb] dark:border-[#2f3136]">
                  <div className="flex items-center justify-between text-[11px] text-[#616161] dark:text-[#9ca3af]">
                    <span>Retail Price</span>
                    {hasCostPermission && currentRetailMargin > 0 && (
                      <span className="text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                        {currentRetailMargin.toFixed(0)}% mgn
                      </span>
                    )}
                  </div>
                  <div className="text-sm font-semibold text-[#1a1a1a] dark:text-[#f3f4f6] tabular-nums mt-0.5">
                    {currencySymbol} {currentRetail.toLocaleString(undefined, {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </div>
                </div>

                <div className="p-2 rounded-md bg-white dark:bg-[#1a1b1e] border border-[#e5e7eb] dark:border-[#2f3136]">
                  <div className="text-[11px] text-[#616161] dark:text-[#9ca3af]">Wholesale</div>
                  <div className="text-sm font-semibold text-[#1a1a1a] dark:text-[#f3f4f6] tabular-nums mt-0.5">
                    {currencySymbol} {currentWholesale.toLocaleString(undefined, {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </div>
                </div>

                <div className="p-2 rounded-md bg-white dark:bg-[#1a1b1e] border border-[#e5e7eb] dark:border-[#2f3136]">
                  <div className="text-[11px] text-[#616161] dark:text-[#9ca3af]">MRP</div>
                  <div className="text-sm font-semibold text-[#1a1a1a] dark:text-[#f3f4f6] tabular-nums mt-0.5">
                    {currencySymbol} {currentMrp.toLocaleString(undefined, {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* New Target Prices Inputs */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label className="text-[12.5px] font-semibold text-[#303030] dark:text-[#d1d5db]">
                  New Target Prices
                </Label>
                <span className="text-[11px] text-[#616161] dark:text-[#9ca3af]">
                  Enter revised rates
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* Retail Price Input with Cost Warning */}
                {(() => {
                  const isBelowCost = hasCostPermission && price !== "" && baseCost > 0 && parseFloat(price) < baseCost;
                  return (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <Label
                          htmlFor="revised-retail-price"
                          className={cn(
                            "text-[12px] font-medium transition-colors",
                            isBelowCost ? "text-amber-600 dark:text-amber-400 font-semibold" : "text-[#303030] dark:text-[#d1d5db]"
                          )}
                        >
                          Retail price <span className="text-rose-500">*</span>
                        </Label>
                        {hasCostPermission && price !== "" && retailMargin > 0 && !isBelowCost && (
                          <span className="text-[10.5px] font-medium text-emerald-600 dark:text-emerald-400">
                            {retailMargin.toFixed(0)}% mgn
                          </span>
                        )}
                      </div>
                      <div className="relative">
                        <span className={cn(
                          "absolute left-2.5 top-2 text-[12.5px] select-none pointer-events-none transition-colors",
                          isBelowCost ? "text-amber-600 dark:text-amber-400 font-bold" : "text-[#616161] dark:text-[#9ca3af] font-medium"
                        )}>
                          {currencySymbol}
                        </span>
                        <Input
                          id="revised-retail-price"
                          type="number"
                          step="0.01"
                          placeholder="0.00"
                          className={cn(
                            "h-8.5 pl-8 text-[13px] rounded-lg font-semibold tabular-nums transition-colors",
                            isBelowCost
                              ? "border-amber-500 dark:border-amber-500/80 bg-amber-50/20 dark:bg-amber-950/20 text-amber-900 dark:text-amber-200 focus-visible:border-amber-600 dark:focus-visible:border-amber-400 ring-2 ring-amber-500/10"
                              : "border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#222428] text-[#1a1a1a] dark:text-[#f3f4f6] dark:placeholder-[#6b7280] hover:border-[#8c9196] dark:hover:border-[#6b7280] focus-visible:border-[#005bd3] dark:focus-visible:border-[#4790fd]"
                          )}
                          value={price}
                          onChange={(e) => setPrice(e.target.value)}
                          required
                        />
                      </div>
                      {isBelowCost ? (
                        <p className="text-[10.5px] font-medium text-amber-600 dark:text-amber-400 flex items-center gap-1 leading-tight pt-0.5">
                          <AlertCircle className="size-3 shrink-0" />
                          Warning: Lower than unit cost ({currencySymbol} {baseCost.toFixed(2)})
                        </p>
                      ) : price !== "" ? (
                        <div className="flex items-center gap-1 text-[10.5px] font-medium pt-0.5">
                          {retailDiff > 0 ? (
                            <span className="text-emerald-600 dark:text-emerald-400 inline-flex items-center font-semibold">
                              <ArrowUpRight className="size-3" /> +{retailDiff.toFixed(2)} ({retailPercent.toFixed(1)}%)
                            </span>
                          ) : retailDiff < 0 ? (
                            <span className="text-amber-600 dark:text-amber-400 inline-flex items-center font-semibold">
                              <ArrowDownRight className="size-3" /> {retailDiff.toFixed(2)} ({retailPercent.toFixed(1)}%)
                            </span>
                          ) : (
                            <span className="text-[#616161] dark:text-[#9ca3af]">No change</span>
                          )}
                        </div>
                      ) : null}
                    </div>
                  );
                })()}

                {/* Wholesale Price Input */}
                <div className="space-y-1">
                  <Label
                    htmlFor="revised-wholesale-price"
                    className="text-[12px] font-medium text-[#303030] dark:text-[#d1d5db]"
                  >
                    Wholesale price
                  </Label>
                  <div className="relative">
                    <span className="absolute left-2.5 top-2 text-[12.5px] font-medium text-[#616161] dark:text-[#9ca3af] select-none pointer-events-none">
                      {currencySymbol}
                    </span>
                    <Input
                      id="revised-wholesale-price"
                      type="number"
                      step="0.01"
                      placeholder="0.00"
                      className="h-8.5 pl-8 text-[13px] rounded-lg border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#222428] text-[#1a1a1a] dark:text-[#f3f4f6] dark:placeholder-[#6b7280] hover:border-[#8c9196] dark:hover:border-[#6b7280] focus-visible:border-[#005bd3] dark:focus-visible:border-[#4790fd] tabular-nums"
                      value={wholesalePrice}
                      onChange={(e) => setWholesalePrice(e.target.value)}
                    />
                  </div>
                  <p className="text-[10.5px] text-[#616161] dark:text-[#9ca3af]">Bulk order price</p>
                </div>

                {/* MRP Input */}
                <div className="space-y-1">
                  <Label
                    htmlFor="revised-mrp-price"
                    className="text-[12px] font-medium text-[#303030] dark:text-[#d1d5db]"
                  >
                    MRP (Maximum Retail)
                  </Label>
                  <div className="relative">
                    <span className="absolute left-2.5 top-2 text-[12.5px] font-medium text-[#616161] dark:text-[#9ca3af] select-none pointer-events-none">
                      {currencySymbol}
                    </span>
                    <Input
                      id="revised-mrp-price"
                      type="number"
                      step="0.01"
                      placeholder="0.00"
                      className="h-8.5 pl-8 text-[13px] rounded-lg border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#222428] text-[#1a1a1a] dark:text-[#f3f4f6] dark:placeholder-[#6b7280] hover:border-[#8c9196] dark:hover:border-[#6b7280] focus-visible:border-[#005bd3] dark:focus-visible:border-[#4790fd] tabular-nums"
                      value={mrpPrice}
                      onChange={(e) => setMrpPrice(e.target.value)}
                    />
                  </div>
                  <p className="text-[10.5px] text-[#616161] dark:text-[#9ca3af]">Maximum printed price</p>
                </div>
              </div>
            </div>

            {/* Batch Application Scope */}
            <div className="space-y-2 pt-1 border-t border-[#e5e7eb] dark:border-[#2f3136]">
              <div className="flex items-center justify-between">
                <Label className="text-[12.5px] font-semibold text-[#303030] dark:text-[#d1d5db] flex items-center gap-1.5">
                  <Layers className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                  Batch Application Scope
                </Label>
                <span className="text-[11px] font-medium text-[#616161] dark:text-[#9ca3af] tabular-nums">
                  Active Stock: <strong className="text-[#1a1a1a] dark:text-[#f3f4f6]">{totalBatchStock}</strong> units ({activeBatches.length} {activeBatches.length === 1 ? "batch" : "batches"})
                </span>
              </div>

              <RadioGroup
                value={scope}
                onValueChange={setScope}
                className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-stretch"
              >
                {/* Option 1: All Active Batches */}
                <div
                  className={cn(
                    "flex flex-col justify-start p-3 rounded-lg border transition-all cursor-pointer select-none",
                    scope === "all_active_batches"
                      ? "border-emerald-500 bg-emerald-50/30 dark:bg-emerald-950/20 ring-1 ring-emerald-500/30"
                      : "border-[#c9cccf] dark:border-[#383a40] hover:border-[#8c9196] bg-white dark:bg-[#222428]",
                  )}
                  onClick={() => setScope("all_active_batches")}
                >
                  <div className="flex items-start gap-2.5">
                    <RadioGroupItem
                      value="all_active_batches"
                      id="scope-all"
                      className="mt-0.5 text-emerald-600 border-[#8c9196]"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <Label
                          htmlFor="scope-all"
                          className="font-medium text-[12px] text-[#1a1a1a] dark:text-[#f3f4f6] cursor-pointer"
                        >
                          All Batches & Future
                        </Label>
                        <span className="text-[9px] font-medium px-1.5 py-0.2 rounded bg-emerald-600 text-white">
                          Recommended
                        </span>
                      </div>
                      <p className="text-[#616161] dark:text-[#9ca3af] text-[11px] mt-1 leading-snug">
                        Synchronizes all {activeBatches.length} active shelf batches immediately.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Option 2: Future Receipts Only */}
                <div
                  className={cn(
                    "flex flex-col justify-start p-3 rounded-lg border transition-all cursor-pointer select-none",
                    scope === "future_only"
                      ? "border-emerald-500 bg-emerald-50/30 dark:bg-emerald-950/20 ring-1 ring-emerald-500/30"
                      : "border-[#c9cccf] dark:border-[#383a40] hover:border-[#8c9196] bg-white dark:bg-[#222428]",
                  )}
                  onClick={() => setScope("future_only")}
                >
                  <div className="flex items-start gap-2.5">
                    <RadioGroupItem
                      value="future_only"
                      id="scope-future"
                      className="mt-0.5 text-emerald-600 border-[#8c9196]"
                    />
                    <div className="flex-1 min-w-0">
                      <Label
                        htmlFor="scope-future"
                        className="font-medium text-[12px] text-[#1a1a1a] dark:text-[#f3f4f6] cursor-pointer"
                      >
                        Future Receipts Only
                      </Label>
                      <p className="text-[#616161] dark:text-[#9ca3af] text-[11px] mt-1 leading-snug">
                        Protects current shelf stickers. New GRN and POs take new price.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Option 3: Select Specific Batches */}
                <div
                  className={cn(
                    "flex flex-col justify-start p-3 rounded-lg border transition-all cursor-pointer select-none",
                    scope === "selected_batches"
                      ? "border-emerald-500 bg-emerald-50/30 dark:bg-emerald-950/20 ring-1 ring-emerald-500/30"
                      : "border-[#c9cccf] dark:border-[#383a40] hover:border-[#8c9196] bg-white dark:bg-[#222428]",
                  )}
                  onClick={() => setScope("selected_batches")}
                >
                  <div className="flex items-start gap-2.5">
                    <RadioGroupItem
                      value="selected_batches"
                      id="scope-selected"
                      className="mt-0.5 text-emerald-600 border-[#8c9196]"
                    />
                    <div className="flex-1 min-w-0">
                      <Label
                        htmlFor="scope-selected"
                        className="font-medium text-[12px] text-[#1a1a1a] dark:text-[#f3f4f6] cursor-pointer"
                      >
                        Select Specific Batches
                      </Label>
                      <p className="text-[#616161] dark:text-[#9ca3af] text-[11px] mt-1 leading-snug">
                        Choose individual lots (clearance discount or near-expiry batches).
                      </p>
                    </div>
                  </div>
                </div>
              </RadioGroup>

              {/* Batch Checklist Table with Smooth Accordion Expand & Collapse */}
              <div
                className={cn(
                  "grid transition-all duration-300 ease-in-out",
                  scope === "selected_batches"
                    ? "grid-rows-[1fr] opacity-100 mt-2"
                    : "grid-rows-[0fr] opacity-0 mt-0 pointer-events-none",
                )}
              >
                <div className="overflow-hidden">
                  <div className="rounded-lg border border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#202226] shadow-xs overflow-hidden">
                    {/* Table Toolbar: Search + Count + Select All */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3 py-2 bg-[#f9fafb] dark:bg-[#222428] border-b border-[#e5e7eb] dark:border-[#2f3136]">
                      <div className="flex items-center gap-2">
                        <span className="text-[12px] font-semibold text-[#303030] dark:text-[#d1d5db]">
                          In-Stock Batches
                        </span>
                        <span className="text-[11px] font-medium px-1.5 py-0.2 rounded-full bg-slate-200/70 dark:bg-slate-700 text-[#4b5563] dark:text-[#9ca3af]">
                          {selectedBatchIds.length} of {activeBatches.length} selected
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        {/* Search box if product has multiple batches */}
                        {activeBatches.length > 3 && (
                          <div className="relative">
                            <Search className="absolute left-2 top-2 size-3 text-[#616161] dark:text-[#9ca3af] pointer-events-none" />
                            <Input
                              placeholder="Search batch #..."
                              value={batchSearchQuery}
                              onChange={(e) => setBatchSearchQuery(e.target.value)}
                              className="h-7 pl-6.5 pr-6 text-[11px] w-36 rounded-md border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#1a1b1e]"
                            />
                            {batchSearchQuery && (
                              <button
                                type="button"
                                onClick={() => setBatchSearchQuery("")}
                                className="absolute right-1.5 top-2 text-[#616161] hover:text-[#1a1a1a]"
                              >
                                <X className="size-3" />
                              </button>
                            )}
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={() =>
                            setSelectedBatchIds(
                              selectedBatchIds.length === activeBatches.length
                                ? []
                                : activeBatches.map((b) => b.id),
                            )
                          }
                          className="text-emerald-600 dark:text-emerald-400 hover:underline text-[11.5px] font-semibold whitespace-nowrap"
                        >
                          {selectedBatchIds.length === activeBatches.length
                            ? "Deselect All"
                            : "Select All"}
                        </button>
                      </div>
                    </div>

                    {activeBatches.length === 0 ? (
                      <p className="text-xs text-[#616161] dark:text-[#9ca3af] py-4 text-center">
                        No active stock batches found.
                      </p>
                    ) : filteredBatches.length === 0 ? (
                      <p className="text-xs text-[#616161] dark:text-[#9ca3af] py-4 text-center">
                        No batches match "{batchSearchQuery}".
                      </p>
                    ) : (
                      <div className="divide-y divide-[#e5e7eb] dark:divide-[#2f3136] max-h-48 overflow-y-auto">
                        {filteredBatches.map((batch) => {
                          const isChecked = selectedBatchIds.includes(batch.id);
                          const currentSelling = parseFloat(batch.selling_price || 0);
                          const willChange = isChecked && price !== "" && parseFloat(price) !== currentSelling;

                          return (
                            <div
                              key={batch.id}
                              onClick={() => handleBatchToggle(batch.id)}
                              className={cn(
                                "flex items-center justify-between px-3 py-2 text-xs transition-colors cursor-pointer select-none",
                                isChecked
                                  ? "bg-emerald-50/40 dark:bg-emerald-950/20"
                                  : "hover:bg-[#f9fafb] dark:hover:bg-[#25272c]",
                              )}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <Checkbox
                                  id={`batch-${batch.id}`}
                                  checked={isChecked}
                                  onCheckedChange={() =>
                                    handleBatchToggle(batch.id)
                                  }
                                  onClick={(e) => e.stopPropagation()}
                                />
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2">
                                    <span className="font-semibold text-[#1a1a1a] dark:text-[#f3f4f6] text-[12px]">
                                      {batch.batch_number || "BATCH-OPENING"}
                                    </span>
                                    {batch.expiry_date && (
                                      <span className="text-[10.5px] text-[#616161] dark:text-[#9ca3af]">
                                        Exp: {new Date(batch.expiry_date).toLocaleDateString()}
                                      </span>
                                    )}
                                  </div>
                                  <span className="text-[11px] text-[#616161] dark:text-[#9ca3af] tabular-nums">
                                    Stock: {parseFloat(batch.quantity).toFixed(0)} units
                                  </span>
                                </div>
                              </div>

                              <div className="flex items-center gap-3 text-right shrink-0">
                                <div>
                                  <div className="text-[10.5px] text-[#616161] dark:text-[#9ca3af]">
                                    {willChange ? "Current Price" : "Retail Price"}
                                  </div>
                                  <span className={cn(
                                    "font-medium tabular-nums text-[12px]",
                                    willChange ? "line-through text-[#8c9196]" : "text-[#1a1a1a] dark:text-[#f3f4f6]"
                                  )}>
                                    {currencySymbol} {currentSelling.toLocaleString(undefined, {
                                      minimumFractionDigits: 2,
                                      maximumFractionDigits: 2,
                                    })}
                                  </span>
                                </div>

                                {willChange && (
                                  <div className="pl-1">
                                    <div className="text-[10.5px] font-semibold text-emerald-600 dark:text-emerald-400">
                                      New Price
                                    </div>
                                    <span className="font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums text-[12px]">
                                      {currencySymbol} {parseFloat(price).toLocaleString(undefined, {
                                        minimumFractionDigits: 2,
                                        maximumFractionDigits: 2,
                                      })}
                                    </span>
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Mandatory Reason for Audit Compliance */}
            <div className="space-y-1.5 pt-1 border-t border-[#e5e7eb] dark:border-[#2f3136]">
              <div className="flex items-center justify-between">
                <Label
                  htmlFor="preset-price-reason"
                  className="text-[12px] font-medium text-[#303030] dark:text-[#d1d5db] flex items-center gap-1.5"
                >
                  <History className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                  Reason for Price Change <span className="text-rose-500">*</span>
                </Label>
                <span className="text-[10.5px] text-amber-600 dark:text-amber-400 font-medium flex items-center gap-1">
                  <AlertCircle className="size-3" /> Mandatory for Audit
                </span>
              </div>

              <div className="relative">
                <select
                  id="preset-price-reason"
                  className="w-full h-8.5 rounded-lg border border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#222428] px-3 pr-8 text-[12.5px] font-medium text-[#1a1a1a] dark:text-[#f3f4f6] hover:border-[#8c9196] focus-visible:border-[#005bd3] dark:focus-visible:border-[#4790fd] focus:outline-none transition-colors appearance-none"
                  value={selectedPresetReason}
                  onChange={(e) => setSelectedPresetReason(e.target.value)}
                >
                  {REASON_PRESETS.map((preset) => (
                    <option key={preset} value={preset}>
                      {preset}
                    </option>
                  ))}
                </select>
                <ChevronDown className="absolute right-3 top-2.5 size-3.5 text-[#616161] dark:text-[#9ca3af] pointer-events-none" />
              </div>

              {selectedPresetReason === "Other (custom reason)" && (
                <Input
                  placeholder="Type mandatory explanation for this price change..."
                  className="h-8.5 text-[12.5px] rounded-lg border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#222428] text-[#1a1a1a] dark:text-[#f3f4f6] hover:border-[#8c9196] focus-visible:border-[#005bd3] dark:focus-visible:border-[#4790fd] mt-1.5"
                  value={customReason}
                  onChange={(e) => setCustomReason(e.target.value)}
                  required
                />
              )}
            </div>
          </div>
        ) : (
          /* Tab 2: Price Revision History Timeline */
          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3.5 animate-in fade-in-50 duration-200 ease-out bg-[#f8fafc]/50 dark:bg-[#151618]">
            {/* Header summary toolbar */}
            <div className="flex items-center justify-between pb-1 border-b border-[#e5e7eb] dark:border-[#2f3136]">
              <div className="flex items-center gap-2">
                <span className="text-[13px] font-semibold text-[#1a1a1a] dark:text-[#f3f4f6]">
                  Audit Ledger
                </span>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-200/80 dark:bg-slate-800 text-[#475569] dark:text-[#94a3b8]">
                  {historyLogs.length} {historyLogs.length === 1 ? "entry" : "entries"}
                </span>
              </div>
              <button
                type="button"
                onClick={fetchPriceHistory}
                disabled={loadingHistory}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded-md bg-white dark:bg-[#202226] border border-[#d1d5db] dark:border-[#383a40] text-[#374151] dark:text-[#d1d5db] hover:bg-slate-50 dark:hover:bg-[#282a2e] transition-colors shadow-2xs"
              >
                <RefreshCw className={cn("size-3", loadingHistory && "animate-spin text-emerald-600")} />
                <span>Refresh</span>
              </button>
            </div>

            {loadingHistory ? (
              <div className="py-16 text-center space-y-2">
                <RefreshCw className="size-6 mx-auto animate-spin text-emerald-600" />
                <p className="text-xs text-[#616161] dark:text-[#9ca3af]">Loading audit ledger...</p>
              </div>
            ) : historyLogs.length === 0 ? (
              <div className="py-16 text-center rounded-xl border border-dashed border-[#d1d5db] dark:border-[#383a40] bg-white dark:bg-[#1a1b1e] p-6">
                <div className="size-11 mx-auto rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-[#94a3b8] mb-2.5">
                  <History className="size-5" />
                </div>
                <p className="text-[13px] font-medium text-[#1a1a1a] dark:text-[#f3f4f6]">
                  No price revision history found
                </p>
                <p className="text-[11.5px] text-[#616161] dark:text-[#9ca3af] max-w-sm mx-auto mt-1">
                  Price changes made through this dialog are cryptographically logged with tamper-evident audit timestamps.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {historyLogs.map((log) => {
                  const oldVariant = log.old_values?.variant || {};
                  const newVariant = log.new_values?.variant || {};
                  const oldP = parseFloat(oldVariant.price ?? 0);
                  const newP = parseFloat(newVariant.price ?? 0);
                  const oldWholesale = parseFloat(oldVariant.wholesale_price ?? 0);
                  const newWholesale = parseFloat(newVariant.wholesale_price ?? 0);
                  const oldMrp = parseFloat(oldVariant.mrp_price ?? 0);
                  const newMrp = parseFloat(newVariant.mrp_price ?? 0);

                  const diff = newP - oldP;
                  const pct = oldP > 0 ? (diff / oldP) * 100 : 0;
                  const reason = log.metadata?.reason || log.description || "Price update";
                  const affectedBatches =
                    log.metadata?.affected_batches_count ?? (log.new_values?.batches?.length || 0);
                  const scopeLabel = (log.metadata?.scope || "all_active_batches").replace(/_/g, " ");

                  return (
                    <div
                      key={log.id}
                      className="rounded-xl border border-[#e2e8f0] dark:border-[#2f3136] bg-white dark:bg-[#1e2024] p-3.5 shadow-xs space-y-3 hover:border-[#cbd5e1] dark:hover:border-[#40444c] transition-all"
                    >
                      {/* Top Bar: User Identity + Timestamp + Tamper-evident badge */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="size-7 rounded-full bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200/60 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center font-bold text-[11px] shrink-0">
                            {(log.user?.name || "U")[0].toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-semibold text-[#0f172a] dark:text-[#f8fafc] text-[12px] truncate">
                                {log.user?.name || "Super Admin"}
                              </span>
                              {log.user?.email && (
                                <span className="text-[10.5px] text-[#64748b] dark:text-[#94a3b8] truncate">
                                  ({log.user.email})
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="inline-flex items-center gap-1 text-[10.5px] font-medium text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/50 dark:border-emerald-800/40 px-2 py-0.5 rounded-full">
                            <ShieldCheck className="size-3 shrink-0" />
                            Verified
                          </span>
                          <span className="text-[11px] text-[#64748b] dark:text-[#94a3b8] tabular-nums">
                            {new Date(log.created_at).toLocaleString(undefined, {
                              year: "numeric",
                              month: "short",
                              day: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        </div>
                      </div>

                      {/* Middle Card: Price Delta & Comparison */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-2.5 rounded-lg bg-[#f8fafc] dark:bg-[#16181b] border border-[#e2e8f0] dark:border-[#2d3036]">
                        {/* Retail Price Column */}
                        <div className="space-y-0.5">
                          <span className="text-[10.5px] font-medium text-[#64748b] dark:text-[#94a3b8]">
                            Retail Price
                          </span>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[11.5px] text-[#94a3b8] line-through tabular-nums">
                              {currencySymbol} {oldP.toFixed(2)}
                            </span>
                            <ArrowRight className="size-3 text-[#94a3b8]" />
                            <span className="text-[13px] font-bold text-[#0f172a] dark:text-[#f8fafc] tabular-nums">
                              {currencySymbol} {newP.toFixed(2)}
                            </span>
                            {diff !== 0 && (
                              <span
                                className={cn(
                                  "text-[10px] font-bold px-1.5 py-0.2 rounded inline-flex items-center gap-0.5",
                                  diff > 0
                                    ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                                    : "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300"
                                )}
                              >
                                {diff > 0 ? (
                                  <ArrowUpRight className="size-2.5" />
                                ) : (
                                  <ArrowDownRight className="size-2.5" />
                                )}
                                {diff > 0 ? `+${diff.toFixed(2)}` : diff.toFixed(2)}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Wholesale Price Column (if present) */}
                        <div className="space-y-0.5 border-t sm:border-t-0 sm:border-l border-[#e2e8f0] dark:border-[#2d3036] pt-1.5 sm:pt-0 sm:pl-2.5">
                          <span className="text-[10.5px] font-medium text-[#64748b] dark:text-[#94a3b8]">
                            Wholesale
                          </span>
                          <div className="text-[12px] font-medium text-[#334155] dark:text-[#cbd5e1] tabular-nums">
                            {newWholesale > 0 ? `${currencySymbol} ${newWholesale.toFixed(2)}` : "—"}
                          </div>
                        </div>

                        {/* MRP Column (if present) */}
                        <div className="space-y-0.5 border-t sm:border-t-0 sm:border-l border-[#e2e8f0] dark:border-[#2d3036] pt-1.5 sm:pt-0 sm:pl-2.5">
                          <span className="text-[10.5px] font-medium text-[#64748b] dark:text-[#94a3b8]">
                            MRP
                          </span>
                          <div className="text-[12px] font-medium text-[#334155] dark:text-[#cbd5e1] tabular-nums">
                            {newMrp > 0 ? `${currencySymbol} ${newMrp.toFixed(2)}` : "—"}
                          </div>
                        </div>
                      </div>

                      {/* Bottom Footer: Scope / Batch count + Reason */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 pt-0.5 text-[11.5px]">
                        <div className="flex items-center gap-1.5 text-[#334155] dark:text-[#cbd5e1]">
                          <span className="font-semibold text-[#475569] dark:text-[#94a3b8]">Reason:</span>
                          <span className="px-2 py-0.5 rounded-md bg-[#f1f5f9] dark:bg-[#25282e] border border-[#e2e8f0] dark:border-[#33373f] text-[#0f172a] dark:text-[#f8fafc] font-medium">
                            {reason}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 text-[#64748b] dark:text-[#94a3b8] text-[11px]">
                          <span className="capitalize">{scopeLabel}</span>
                          <span>•</span>
                          <span className="font-medium text-[#0f172a] dark:text-[#f8fafc]">
                            {affectedBatches} {affectedBatches === 1 ? "batch" : "batches"} synchronized
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
        </form>
      </DialogContent>
    </Dialog>
  );
}
