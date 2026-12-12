"use client";

import {
  Keyboard,
  Minus,
  Pause,
  Plus,
  ShoppingBag,
  Trash2,
  X,
} from "lucide-react";
import { useMemo } from "react";
import { cn } from "@/lib/utils";
import { CustomerSelector } from "../components/CustomerSelector";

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
  "h-7 w-full rounded-md border border-border bg-background px-1.5 text-center text-[12px] font-semibold tabular-nums text-foreground outline-none transition-colors focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15";

const LABEL_CLASS =
  "mb-0.5 block text-[9px] font-bold uppercase tracking-wider text-muted-foreground/70";

function CartLine({
  item,
  index,
  active,
  onSelect,
  onUpdate,
  onRemove,
  formatCurrency,
  variantLabel,
}) {
  const money = (value) =>
    formatCurrency ? formatCurrency(value) : Number(value).toFixed(2);

  const gross = (item.price || 0) * (item.quantity || 0);
  const lineDiscount =
    gross * ((parseFloat(item.discount) || 0) / 100) +
    (parseFloat(item.discount_amt) || 0) * (item.quantity || 0);
  const lineTotal = Math.max(0, gross - lineDiscount);
  const isWeighted = ["kg", "g", "l", "m", "ml"].includes(
    (item.unit || "").toLowerCase(),
  );
  const hasStock = item.stock !== undefined && item.stock !== null;
  const mrp = parseFloat(item.mrp || item.basePrice || 0);

  const patch = (values) => onUpdate?.(item, values);

  return (
    <div
      className={cn(
        "border-b border-border px-4 py-3 transition-colors",
        active ? "bg-emerald-500/5" : "hover:bg-muted/40",
      )}
    >
      <div className="flex items-start gap-3">
        <button
          type="button"
          onClick={() => onSelect?.(item.id)}
          className={cn(
            "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold tabular-nums transition-colors",
            active
              ? "bg-emerald-600 text-white"
              : "bg-muted text-muted-foreground hover:bg-muted/80",
          )}
          aria-label={`Select line ${index + 1}`}
        >
          {index + 1}
        </button>

        <button
          type="button"
          onClick={() => onSelect?.(item.id)}
          className="min-w-0 flex-1 text-left"
        >
          <p className="truncate text-[13px] font-semibold leading-tight">
            {item.name}
          </p>

          <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px] text-muted-foreground">
            {variantLabel && <span className="truncate">{variantLabel}</span>}
            {item.batch_number && <span>Batch {item.batch_number}</span>}
            {hasStock && (
              <span
                className={cn(
                  "font-semibold",
                  item.stock > 0 ? "text-emerald-600" : "text-rose-500",
                )}
              >
                {item.stock > 0 ? `${item.stock} left` : "Out of stock"}
              </span>
            )}
            {isWeighted && (
              <span className="font-semibold text-emerald-600">
                {formatWeight(item.quantity, item.unit)}
              </span>
            )}
          </div>

          {item.modifiers?.length > 0 && (
            <div className="mt-1 flex flex-wrap gap-1">
              {item.modifiers.map((mod) => (
                <span
                  key={mod.id || mod.name}
                  className="rounded-full bg-emerald-500/10 px-1.5 py-0.5 text-[9px] font-semibold leading-none text-emerald-700 dark:text-emerald-400"
                >
                  + {mod.name}
                </span>
              ))}
            </div>
          )}
        </button>

        <button
          type="button"
          onClick={() => onRemove?.(item.id)}
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-rose-500/10 hover:text-rose-500"
          aria-label="Remove line"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="mt-2 flex items-center justify-between gap-3 pl-10">
        <div className="flex h-7 items-center overflow-hidden rounded-full border border-border bg-background">
          <button
            type="button"
            onClick={() =>
              patch({ quantity: Math.max(0, (item.quantity || 0) - 1) })
            }
            className="flex h-7 w-7 items-center justify-center text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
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
              if (!Number.isNaN(value) && value >= 0)
                patch({ quantity: value });
            }}
            onFocus={(e) => e.target.select()}
            onWheel={(e) => e.target.blur()}
            aria-label={`Quantity for ${item.name}`}
            className="h-7 w-11 border-0 bg-transparent text-center text-[12px] font-bold tabular-nums outline-none"
          />
          <button
            type="button"
            onClick={() => patch({ quantity: (item.quantity || 0) + 1 })}
            className="flex h-7 w-7 items-center justify-center text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            aria-label="Increase quantity"
          >
            <Plus className="h-3 w-3" />
          </button>
        </div>

        <div className="text-right">
          {mrp > (item.price || 0) && (
            <p className="text-[10px] leading-none text-muted-foreground/60 line-through">
              {money(mrp)}
            </p>
          )}
          <p className="text-[13px] font-bold tabular-nums">
            {money(lineTotal)}
          </p>
        </div>
      </div>

      {active && (
        <div className="mt-2 grid grid-cols-3 gap-2 pl-10">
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
                  patch({ price: Math.max(0, value), hasCustomPrice: true });
                }
              }}
              onFocus={(e) => e.target.select()}
              onWheel={(e) => e.target.blur()}
              aria-label={`Unit price for ${item.name}`}
              className={FIELD_CLASS}
            />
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
      )}
    </div>
  );
}

/**
 * Shopify-style right-hand cart panel.
 *
 * Mirrors the main POS cart: inline qty/price/discount editing, customer,
 * promotion breakdown and a single green Charge action.
 */
export function ShopifyCartPanel({
  cart = [],
  selectedId,
  onSelect,
  onUpdate,
  onRemove,
  formatCurrency,
  flattenedVariants = [],
  customers = [],
  distributors = [],
  selectedCustomer,
  selectedDistributor,
  isWholesale = false,
  onSelectCustomer,
  onSelectDistributor,
  onCustomerCreated,
  onDistributorCreated,
  isManufacturing = false,
  totals = {},
  itemCount = 0,
  onCharge,
  onClear,
  onHold,
  onKeypad,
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

  const money = (value) =>
    formatCurrency ? formatCurrency(value) : Number(value || 0).toFixed(2);

  const {
    subtotal = 0,
    totalDiscount = 0,
    taxAmount = 0,
    netTotal = 0,
    appliedPromotions = [],
    nearMissOffer = null,
  } = totals;

  return (
    <aside className="flex w-[380px] shrink-0 flex-col overflow-hidden border-r border-border bg-card">
      {/* Header */}
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-border px-4">
        <div className="min-w-0">
          <p className="truncate text-sm font-bold">Current order</p>
          <p className="text-[11px] text-muted-foreground">
            {itemCount} {itemCount === 1 ? "item" : "items"}
          </p>
        </div>
        <button
          type="button"
          onClick={onClear}
          disabled={cart.length === 0}
          title="Clear order"
          aria-label="Clear order"
          className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-rose-500/10 hover:text-rose-500 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>

      {/* Customer */}
      <div className="shrink-0 border-b border-border p-3">
        <CustomerSelector
          customers={customers}
          distributors={distributors}
          selectedCustomer={selectedCustomer}
          selectedDistributor={selectedDistributor}
          isWholesale={isWholesale}
          onSelectCustomer={onSelectCustomer}
          onSelectDistributor={onSelectDistributor}
          onCustomerCreated={onCustomerCreated}
          onDistributorCreated={onDistributorCreated}
          isManufacturing={isManufacturing}
        />
      </div>

      {/* Lines */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        {cart.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center text-muted-foreground/40">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-muted/60">
              <ShoppingBag className="h-7 w-7" strokeWidth={1.2} />
            </div>
            <p className="text-sm font-semibold text-muted-foreground/70">
              Your cart is empty
            </p>
            <p className="text-[11px]">
              Scan a barcode or tap a product to add it.
            </p>
          </div>
        ) : (
          cart.map((item, index) => (
            <CartLine
              key={item.id}
              item={item}
              index={index}
              active={selectedId === item.id}
              onSelect={onSelect}
              onUpdate={onUpdate}
              onRemove={onRemove}
              formatCurrency={formatCurrency}
              variantLabel={resolveVariantLabel(item)}
            />
          ))
        )}
      </div>

      {/* Totals + actions */}
      <div className="shrink-0 border-t border-border p-4">
        <div className="flex flex-col gap-1 text-[12px]">
          <div className="flex items-center justify-between gap-3">
            <span className="text-muted-foreground">Subtotal</span>
            <span className="font-semibold tabular-nums">
              {money(subtotal)}
            </span>
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="text-muted-foreground">Discounts</span>
            <span className="font-semibold tabular-nums text-rose-500">
              -{money(totalDiscount)}
            </span>
          </div>

          {appliedPromotions.map((promo) => (
            <div
              key={promo.id}
              className="flex items-center justify-between gap-3 pl-3 text-[11px]"
            >
              <span className="truncate text-emerald-600 dark:text-emerald-400">
                {promo.name}
              </span>
              <span className="shrink-0 font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                -{money(promo.discount_amount)}
              </span>
            </div>
          ))}

          <div className="flex items-center justify-between gap-3">
            <span className="text-muted-foreground">Taxes</span>
            <span className="font-semibold tabular-nums">
              {money(taxAmount)}
            </span>
          </div>
        </div>

        {appliedPromotions.length === 0 && nearMissOffer && (
          <p className="mt-1.5 text-[10px] font-medium text-amber-600 dark:text-amber-400">
            {nearMissOffer.name}: add {nearMissOffer.details?.missing} more
            item(s) to unlock.
          </p>
        )}

        <div className="mt-3 flex items-center justify-between border-t border-border pt-3">
          <span className="text-sm font-bold">Total</span>
          <span className="text-xl font-bold tabular-nums">
            {money(netTotal)}
          </span>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onHold}
            disabled={cart.length === 0}
            className="flex h-9 items-center justify-center gap-1.5 rounded-lg border border-border text-[11px] font-bold text-foreground transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Pause className="h-3.5 w-3.5" />
            Hold
          </button>
          <button
            type="button"
            onClick={onKeypad}
            disabled={cart.length === 0}
            className="flex h-9 items-center justify-center gap-1.5 rounded-lg border border-border text-[11px] font-bold text-foreground transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Keyboard className="h-3.5 w-3.5" />
            Keypad
          </button>
        </div>

        <button
          type="button"
          onClick={onCharge}
          disabled={cart.length === 0}
          className="mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 text-sm font-bold text-white shadow-sm transition-all hover:bg-emerald-700 active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-emerald-600/50"
        >
          Checkout
          <span className="tabular-nums">{money(netTotal)}</span>
        </button>
      </div>
    </aside>
  );
}
