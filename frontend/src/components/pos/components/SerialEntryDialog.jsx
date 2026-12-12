import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Dialog,
  DialogContent,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { AlertTriangle, CheckCircle2, Loader2, Package, ScanLine } from "lucide-react";
import { cn } from "@/lib/utils";

const fmtMoney = (value, currency) =>
  `${currency ? `${currency} ` : ""}${Number(value || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

/**
 * POS IMEI picker. A tracked product cannot enter the cart without the exact
 * physical unit, so this shows every available unit at the branch together
 * with its variant, price and stock — the cashier reads the IMEI printed on
 * the box and picks the matching row (or just scans it).
 */
const SerialEntryDialog = ({
  isOpen,
  onOpenChange,
  productName,
  productId,
  variantId,
  branchId,
  currency,
  accessToken,
  onSerialAccepted,
}) => {
  const [units, setUnits] = useState([]);
  const [variants, setVariants] = useState([]);
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState("");
  const [variantFilter, setVariantFilter] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const [sellAsVariantId, setSellAsVariantId] = useState("");
  const [checking, setChecking] = useState(false);
  const inputRef = useRef(null);

  const reset = useCallback(() => {
    setSearch("");
    setVariantFilter(variantId || "");
    setSelectedId(null);
    setSellAsVariantId("");
    setError(null);
  }, [variantId]);

  useEffect(() => {
    if (!isOpen) return;
    reset();
    // Autofocus so a hardware scanner fires straight into the search field
    setTimeout(() => inputRef.current?.focus(), 80);
  }, [isOpen, reset]);

  // Load the branch's sellable units for this product
  useEffect(() => {
    if (!isOpen || !productId || !accessToken) return;
    let cancelled = false;
    setLoading(true);
    setError(null);

    const params = new URLSearchParams({ product_id: productId });
    if (branchId) params.set("branch_id", branchId);

    fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/serials/available?${params.toString()}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    })
      .then((res) => res.json())
      .then((body) => {
        if (cancelled) return;
        if (body.status !== "success") throw new Error(body.message || "Could not load serial units");
        setUnits(body.data.units || []);
        setVariants(
          (body.data.variants || []).map((variant) => ({
            ...variant,
            label: variant.label || variant.name || variant.sku || "Variant",
          }))
        );
        setProduct(body.data.product || null);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || "Could not load serial units");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, productId, branchId, accessToken]);

  const variantById = useMemo(() => {
    const map = new Map();
    variants.forEach((v) => map.set(v.id, v));
    return map;
  }, [variants]);

  const searchValue = search.trim().toLowerCase();

  const filteredUnits = useMemo(() => {
    return units.filter((unit) => {
      // Units registered without a variant stay sellable — they appear in every
      // view and adopt the variant the cashier sells them as.
      if (variantFilter && unit.product_variant_id) {
        if (unit.product_variant_id !== variantFilter) return false;
      }
      if (!searchValue) return true;
      const haystack = [unit.imei_1, unit.imei_2, unit.serial_number]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(searchValue);
    });
  }, [units, variantFilter, searchValue]);

  const selectedUnit = useMemo(
    () => filteredUnits.find((unit) => unit.id === selectedId) || null,
    [filteredUnits, selectedId]
  );

  /** Variant used to show price/stock for a row (unassigned units included). */
  const displayVariantFor = useCallback(
    (unit) => {
      if (unit?.product_variant_id) return variantById.get(unit.product_variant_id) || null;
      if (variants.length === 1) return variants[0];
      if (sellAsVariantId) return variantById.get(sellAsVariantId) || null;
      if (variantFilter) return variantById.get(variantFilter) || null;
      return null;
    },
    [variantById, variants, sellAsVariantId, variantFilter]
  );

  /** Resolve which variant the unit will be sold as. */
  const resolveVariantFor = useCallback(
    (unit) => {
      if (!unit) return null;
      if (unit.product_variant_id) return variantById.get(unit.product_variant_id) || null;
      if (sellAsVariantId) return variantById.get(sellAsVariantId) || null;
      if (variantFilter) return variantById.get(variantFilter) || null;
      if (variants.length === 1) return variants[0];
      return null;
    },
    [variantById, sellAsVariantId, variantFilter, variants]
  );

  const buildScan = useCallback(
    (unit) => {
      const variant = resolveVariantFor(unit);
      return {
        serial_id: unit.id,
        imei_1: unit.imei_1,
        imei_2: unit.imei_2,
        serial_number: unit.serial_number,
        product_id: unit.product_id || product?.id || productId || null,
        product_variant_id: variant ? variant.id : null,
        product: product
          ? { id: product.id, name: product.name, image: product.image }
          : null,
        variant: variant
          ? {
              id: variant.id,
              name: variant.label || variant.name,
              price: variant.price,
              mrp_price: variant.mrp_price,
              wholesale_price: variant.wholesale_price,
            }
          : null,
        warranty_period_months: unit.warranty_period_months,
        warranty_type_label: unit.warranty_type_label,
      };
    },
    [product, productId, resolveVariantFor]
  );

  /** Manual code that is not in the loaded list — verify against the API. */
  const verifyUnknownCode = useCallback(async () => {
    const code = search.trim();
    if (!code || checking) return;
    setChecking(true);
    setError(null);
    try {
      const params = new URLSearchParams({ code });
      const requestedVariant = sellAsVariantId || variantFilter || variantId;
      if (requestedVariant) params.set("variant_id", requestedVariant);
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/serials/scan?${params.toString()}`,
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      const result = await res.json();
      if (result.status !== "success" || !result.data) {
        setError(result.message || `No unit found for "${code}"`);
        return;
      }
      const scan = result.data;
      if (scan.status !== "available") {
        setError(`Unit ${code} is "${scan.status}" — it cannot be sold.`);
        return;
      }
      if (productId && scan.product_id && String(scan.product_id) !== String(productId)) {
        setError(`Unit ${code} belongs to a different product.`);
        return;
      }
      onSerialAccepted(scan.imei_1 || code, scan);
      onOpenChange(false);
    } catch (err) {
      console.error("Serial verification failed", err);
      setError("Could not verify this unit. Check your connection and try again.");
    } finally {
      setChecking(false);
    }
  }, [search, checking, sellAsVariantId, variantFilter, variantId, accessToken, productId, onSerialAccepted, onOpenChange]);

  const confirmSelection = useCallback(
    (unit) => {
      if (!unit) return;
      const variant = resolveVariantFor(unit);
      if (!variant && variants.length > 1 && !unit.product_variant_id) {
        setError("Choose the variant this unit is being sold as.");
        return;
      }
      onSerialAccepted(unit.imei_1 || unit.serial_number, buildScan(unit));
      onOpenChange(false);
    },
    [resolveVariantFor, variants.length, buildScan, onSerialAccepted, onOpenChange]
  );

  const handleSearchKeyDown = (event) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    const exact = filteredUnits.find(
      (unit) =>
        unit.imei_1 === search.trim() ||
        unit.imei_2 === search.trim() ||
        unit.serial_number === search.trim()
    );
    if (exact) {
      confirmSelection(exact);
      return;
    }
    if (filteredUnits.length === 1) {
      confirmSelection(filteredUnits[0]);
      return;
    }
    verifyUnknownCode();
  };

  const totalUnits = units.length;
  const needsVariantChoice = variants.length > 1;

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl gap-0 overflow-hidden p-0">
        {/* Header */}
        <div className="flex items-start gap-3 border-b border-border px-5 py-4">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-emerald-500/20 bg-emerald-500/10">
            <Package className="size-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-[15px] font-semibold leading-tight">
              {product?.name || productName || "Serial-tracked item"}
            </h3>
            <p className="mt-0.5 text-[12.5px] text-muted-foreground">
              Pick the unit printed on the box — {totalUnits} available
              {branchId ? " at this branch" : ""}
            </p>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-col gap-2.5 border-b border-border px-5 py-3 sm:flex-row sm:items-center">
          <div className="relative min-w-0 flex-1">
            <ScanLine className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground/60" />
            <Input
              ref={inputRef}
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setSelectedId(null);
                setError(null);
              }}
              onKeyDown={handleSearchKeyDown}
              placeholder="Scan or type IMEI / serial"
              className="h-9 pl-9 font-mono text-[13px]"
              autoComplete="off"
              spellCheck={false}
            />
          </div>

          {needsVariantChoice && (
            <Select
              value={variantFilter || "all"}
              onValueChange={(value) => {
                setVariantFilter(value === "all" ? "" : value);
                setSelectedId(null);
                setError(null);
              }}
            >
              <SelectTrigger className="h-9 w-full text-[13px] sm:w-[240px]">
                <SelectValue placeholder="All variants" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all" className="text-[13px]">
                  All variants ({totalUnits} units)
                </SelectItem>
                {variants.map((variant) => (
                  <SelectItem key={variant.id} value={variant.id} className="text-[13px]">
                    <span className="flex w-full items-center justify-between gap-3">
                      <span className="truncate">{variant.label}</span>
                      <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                        {fmtMoney(variant.price, currency)} · {variant.available_units} unit
                        {variant.available_units === 1 ? "" : "s"}
                      </span>
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>

        {/* Unit list */}
        <div className="max-h-[46vh] min-h-[160px] overflow-y-auto">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-12 text-[13px] text-muted-foreground">
              <Loader2 className="size-4 animate-spin" /> Loading units...
            </div>
          ) : filteredUnits.length === 0 ? (
            <div className="flex flex-col items-center gap-1.5 px-6 py-12 text-center">
              <Package className="size-6 text-muted-foreground/40" />
              <p className="text-[13px] font-medium">
                {totalUnits === 0 ? "No units registered for this product" : "No unit matches"}
              </p>
              <p className="max-w-sm text-[12.5px] text-muted-foreground">
                {totalUnits === 0
                  ? `Receive the stock with its IMEIs (GRN) or register the units you already have from Serials → Register Existing Stock.${branchId ? " Units held at another branch must be transferred first." : ""}`
                  : "Check the number on the box, or clear the search to see every available unit."}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-border/70">
              {filteredUnits.map((unit) => {
                const variant = unit.product_variant_id ? variantById.get(unit.product_variant_id) : null;
                const displayVariant = displayVariantFor(unit);
                const isSelected = unit.id === selectedId;
                const price = displayVariant ? displayVariant.price : null;
                return (
                  <li key={unit.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedId(unit.id);
                        setError(null);
                        if (!unit.product_variant_id && variants.length === 1) {
                          setSellAsVariantId(variants[0].id);
                        }
                      }}
                      onDoubleClick={() => confirmSelection(unit)}
                      className={cn(
                        "flex w-full items-center gap-3 px-5 py-2.5 text-left transition-colors hover:bg-muted/50",
                        isSelected && "bg-emerald-500/5"
                      )}
                    >
                      <span
                        className={cn(
                          "flex size-4 shrink-0 items-center justify-center rounded-full border",
                          isSelected
                            ? "border-emerald-600 bg-emerald-600 text-white"
                            : "border-muted-foreground/40"
                        )}
                      >
                        {isSelected && <CheckCircle2 className="size-3" />}
                      </span>

                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate font-mono text-[13px] font-semibold">
                          {unit.imei_1 || unit.serial_number || "—"}
                        </span>
                        <span className="mt-0.5 flex min-w-0 items-center gap-1.5 text-[11px] text-muted-foreground">
                          {variant ? (
                            <Badge
                              variant="secondary"
                              className="h-4 shrink-0 rounded-md border border-emerald-500/10 bg-emerald-500/5 px-1.5 py-0 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400"
                            >
                              {variant.label}
                            </Badge>
                          ) : (
                            <Badge
                              variant="outline"
                              className="h-4 shrink-0 px-1.5 py-0 text-[10px] font-medium text-muted-foreground"
                            >
                              No variant
                            </Badge>
                          )}
                          {unit.imei_2 && <span className="truncate font-mono">IMEI 2 {unit.imei_2}</span>}
                          {!unit.imei_2 && unit.serial_number && unit.imei_1 && (
                            <span className="truncate font-mono">SN {unit.serial_number}</span>
                          )}
                          {unit.warranty_period_months > 0 && (
                            <span className="shrink-0">· {unit.warranty_period_months} mo warranty</span>
                          )}
                        </span>
                      </span>

                      {price != null && (
                        <span className="shrink-0 text-right">
                          <span className="block text-[13px] font-semibold tabular-nums">
                            {fmtMoney(price, currency)}
                          </span>
                          {displayVariant?.stock_quantity != null && (
                            <span className="mt-0.5 block text-[11px] text-muted-foreground tabular-nums">
                              {displayVariant.stock_quantity} in stock
                            </span>
                          )}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Sell-as variant for units registered without one */}
        {needsVariantChoice && selectedUnit && !selectedUnit.product_variant_id && (
          <div className="flex items-center gap-2 border-t border-border bg-muted/20 px-5 py-2.5">
            <span className="text-[12.5px] font-medium">Sell as</span>
            <Select value={sellAsVariantId} onValueChange={setSellAsVariantId}>
              <SelectTrigger className="h-8 w-[220px] text-[13px]">
                <SelectValue placeholder="Choose variant" />
              </SelectTrigger>
              <SelectContent>
                {variants.map((variant) => (
                  <SelectItem key={variant.id} value={variant.id} className="text-[13px]">
                    {variant.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <span className="text-[11.5px] text-muted-foreground">
              This unit was registered without a variant.
            </span>
          </div>
        )}

        {error && (
          <div className="flex items-start gap-1.5 border-t border-border px-5 py-2.5 text-[12.5px] font-medium text-rose-600 dark:text-rose-400">
            <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-border bg-muted/20 px-5 py-3">
          <span className="hidden text-[12px] text-muted-foreground sm:block">
            {selectedUnit
              ? `Selected ${selectedUnit.imei_1 || selectedUnit.serial_number}`
              : "Scan the box or click a row to select the unit."}
          </span>
          <div className="flex w-full items-center gap-2 sm:w-auto">
            <Button
              variant="outline"
              className="flex-1 text-[13px] sm:flex-none"
              onClick={() => onOpenChange(false)}
              disabled={checking}
            >
              Cancel
            </Button>
            <Button
              className="flex-1 bg-emerald-600 text-[13px] text-white hover:bg-emerald-700 sm:flex-none"
              disabled={!selectedUnit || checking}
              onClick={() => confirmSelection(selectedUnit)}
            >
              {checking ? <Loader2 className="mr-1.5 size-3.5 animate-spin" /> : null}
              Add unit
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default SerialEntryDialog;
