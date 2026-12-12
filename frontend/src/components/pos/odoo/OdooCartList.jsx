"use client";

import { Minus, Plus, ShoppingCart, X } from "lucide-react";
import { useMemo } from "react";
import { cn } from "@/lib/utils";

/** Format a weighted quantity the same way the main cart does. */
function formatWeight(qty, unit) {
  if (!qty || !unit) return "";
  const lower = unit.toLowerCase();
  if (lower === "kg") {
    if (qty > 0 && qty < 1) return `${(qty * 1000).toFixed(0)} g`;
    return `${qty.toFixed(3)} kg`;
  }
  if (lower === "l") {
    if (qty > 0 && qty < 1) return `${(qty * 1000).toFixed(0)} ml`;
    return `${qty.toFixed(3)} l`;
  }
  if (lower === "g" || lower === "m" || lower === "ml") {
    return `${qty.toFixed(0)} ${unit}`;
  }
  return `${qty} ${unit}`;
}

const FIELD_CLASS =
  "h-7 w-full rounded-md border border-border bg-card px-1.5 text-center text-[12px] font-semibold tabular-nums text-foreground outline-none transition-colors focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15";

const LABEL_CLASS =
  "mb-0.5 block text-[9px] font-bold uppercase tracking-wider text-muted-foreground/70";

/**
 * Odoo-style cart lines.
 *
 * Shows the full line detail the rest of the POS exposes: barcode, variant,
 * batch, stock, MRP, weight and modifiers, plus inline Price / Qty / Disc %
 * / Disc amount editors. Selection is controlled by the parent so the numpad
 * can edit the active line.
 */
export function OdooCartList({
  cart = [],
  selectedId,
  onSelect,
  onUpdate,
  onRemove,
  formatCurrency,
  flattenedVariants = [],
}) {
  const variantMap = useMemo(
    () => new Map((flattenedVariants || []).map((v) => [v.id, v])),
    [flattenedVariants],
  );

  const resolveVariantLabel = (item) => {
    const v = variantMap.get(item.variantId);
    const avs = v?.attribute_values;
    if (avs && avs.length > 0) {
      return avs
        .map(
          (av) =>
            (av.attribute?.name ? `${av.attribute.name}: ` : "") +
            (av.value || ""),
        )
        .join(" / ");
    }
    if (v?.variantName && v.variantName !== "Default") return v.variantName;
    if (item.size && item.size !== "Default") return item.size;
    return null;
  };

  if (!cart.length) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 text-muted-foreground/40">
        <ShoppingCart className="h-12 w-12" strokeWidth={1.2} />
        <p className="text-xs font-medium uppercase tracking-wider">
          Cart is empty
        </p>
        <p className="text-[11px]">Scan a barcode or tap a product</p>
      </div>
    );
  }

  return (
    <div className="divide-y divide-border">
      {cart.map((item, index) => {
        const active = selectedId === item.id;
        const gross = (item.price || 0) * (item.quantity || 0);
        const lineDiscount =
          gross * ((parseFloat(item.discount) || 0) / 100) +
          (parseFloat(item.discount_amt) || 0) * (item.quantity || 0);
        const lineTotal = Math.max(0, gross - lineDiscount);
        const variantLabel = resolveVariantLabel(item);
        const isWeighted = ["kg", "g", "l", "m", "ml"].includes(
          (item.unit || "").toLowerCase(),
        );
        const hasStock = item.stock !== undefined && item.stock !== null;
        const mrp = parseFloat(item.mrp || item.basePrice || 0);

        const money = (value) =>
          formatCurrency ? formatCurrency(value) : Number(value).toFixed(2);

        const patch = (values) => onUpdate?.(item, values);

        return (
          <div
            key={item.id}
            className={cn(
              "px-4 py-2.5 transition-colors",
              active
                ? "bg-emerald-500/10 ring-1 ring-inset ring-emerald-500/30"
                : "hover:bg-muted/40",
            )}
          >
            {/* Line header */}
            <div className="grid grid-cols-[26px_1fr_auto] items-start gap-3">
              <button
                type="button"
                onClick={() => onSelect?.(item.id)}
                className="mt-0.5 text-left text-[11px] font-semibold tabular-nums text-muted-foreground"
                aria-label={`Select line ${index + 1}`}
              >
                {index + 1}
              </button>

              <button
                type="button"
                onClick={() => onSelect?.(item.id)}
                aria-pressed={active}
                className="min-w-0 text-left"
              >
                <p className="truncate text-[13px] font-semibold leading-tight">
                  {item.name}
                </p>

                <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[10px] text-muted-foreground">
                  {item.barcode && (
                    <span className="font-mono">{item.barcode}</span>
                  )}
                  {variantLabel && (
                    <span className="rounded border border-indigo-500/20 bg-indigo-500/10 px-1 py-0.5 font-semibold text-indigo-600 dark:text-indigo-400">
                      {variantLabel}
                    </span>
                  )}
                  {item.batch_number && (
                    <span className="rounded bg-muted px-1 py-0.5 font-medium">
                      Batch {item.batch_number}
                    </span>
                  )}
                  {hasStock && (
                    <span
                      className={cn(
                        "rounded px-1 py-0.5 font-bold",
                        item.stock > 0
                          ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                          : "bg-rose-500/10 text-rose-600 dark:text-rose-400",
                      )}
                    >
                      {item.stock > 0
                        ? `${item.stock} in stock`
                        : "Out of stock"}
                    </span>
                  )}
                  {isWeighted && (
                    <span className="rounded bg-emerald-500/10 px-1 py-0.5 font-semibold text-emerald-600 dark:text-emerald-400">
                      {formatWeight(item.quantity, item.unit)}
                    </span>
                  )}
                  {!!item.discount && (
                    <span className="font-semibold text-rose-500">
                      -{item.discount}%
                    </span>
                  )}
                  {!!item.discount_amt && (
                    <span className="font-semibold text-rose-500">
                      -{money(item.discount_amt)} / unit
                    </span>
                  )}
                </div>

                {item.modifiers?.length > 0 && (
                  <div className="mt-1 flex flex-wrap gap-x-1.5 gap-y-1">
                    {item.modifiers.map((mod) => (
                      <span
                        key={mod.id || mod.name}
                        className="rounded border border-emerald-500/20 bg-emerald-500/10 px-1 py-0.5 text-[10px] font-semibold leading-none text-emerald-700 dark:text-emerald-400"
                      >
                        + {mod.name}
                        {parseFloat(mod.price) > 0
                          ? ` (${money(parseFloat(mod.price))})`
                          : ""}
                      </span>
                    ))}
                  </div>
                )}
              </button>

              <div className="flex items-start gap-2">
                <div className="text-right">
                  {mrp > (item.price || 0) && (
                    <p className="text-[10px] leading-none text-muted-foreground/60 line-through">
                      {money(mrp)}
                    </p>
                  )}
                  <p className="mt-0.5 text-[13px] font-bold tabular-nums">
                    {money(lineTotal)}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onRemove?.(item.id)}
                  className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-rose-500/10 hover:text-rose-500"
                  aria-label="Remove line"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Inline editors — same fields as the main POS cart */}
            <div className="mt-2 grid grid-cols-4 gap-2 pl-[38px]">
              <label>
                <span className={LABEL_CLASS}>Price</span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={item.price === 0 ? "" : item.price}
                  onChange={(e) => {
                    const value =
                      e.target.value === "" ? 0 : parseFloat(e.target.value);
                    if (!Number.isNaN(value)) {
                      patch({
                        price: Math.max(0, value),
                        hasCustomPrice: true,
                      });
                    }
                  }}
                  onFocus={(e) => e.target.select()}
                  onWheel={(e) => e.target.blur()}
                  aria-label={`Unit price for ${item.name}`}
                  className={FIELD_CLASS}
                />
              </label>

              <label>
                <span className={LABEL_CLASS}>Qty</span>
                <div className="flex items-center overflow-hidden rounded-md border border-border bg-card">
                  <button
                    type="button"
                    onClick={() =>
                      patch({
                        quantity: Math.max(0, (item.quantity || 0) - 1),
                      })
                    }
                    className="flex h-7 w-6 shrink-0 items-center justify-center text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                    aria-label="Decrease quantity"
                  >
                    <Minus className="h-3 w-3" />
                  </button>
                  <input
                    type="number"
                    step="0.001"
                    min="0"
                    value={item.quantity}
                    onChange={(e) => {
                      const value = parseFloat(e.target.value);
                      if (!Number.isNaN(value) && value >= 0) {
                        patch({ quantity: value });
                      }
                    }}
                    onFocus={(e) => e.target.select()}
                    onWheel={(e) => e.target.blur()}
                    aria-label={`Quantity for ${item.name}`}
                    className="h-7 w-full min-w-0 border-0 bg-transparent text-center text-[12px] font-bold tabular-nums outline-none"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      patch({ quantity: (item.quantity || 0) + 1 })
                    }
                    className="flex h-7 w-6 shrink-0 items-center justify-center text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                    aria-label="Increase quantity"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                </div>
              </label>

              <label>
                <span className={LABEL_CLASS}>Disc %</span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max="100"
                  value={item.discount || ""}
                  onChange={(e) => {
                    const value = parseFloat(e.target.value) || 0;
                    patch({ discount: Math.min(100, Math.max(0, value)) });
                  }}
                  onFocus={(e) => e.target.select()}
                  onWheel={(e) => e.target.blur()}
                  placeholder="0"
                  aria-label={`Discount percent for ${item.name}`}
                  className={FIELD_CLASS}
                />
              </label>

              <label>
                <span className={LABEL_CLASS}>Disc amt</span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={item.discount_amt || ""}
                  onChange={(e) => {
                    const value = parseFloat(e.target.value) || 0;
                    patch({ discount_amt: Math.max(0, value) });
                  }}
                  onFocus={(e) => e.target.select()}
                  onWheel={(e) => e.target.blur()}
                  placeholder="0"
                  aria-label={`Discount amount for ${item.name}`}
                  className={FIELD_CLASS}
                />
              </label>
            </div>
          </div>
        );
      })}
    </div>
  );
}
