// Shared low-stock threshold fallback chain:
// per-variant value -> global org default (Settings > General > Inventory) -> 10.
// Mirrors backend/src/utils/stockThreshold.js — keep the two in sync.

export const DEFAULT_LOW_STOCK_THRESHOLD = 10;

const parseThreshold = (value) => {
  if (value === null || value === undefined || value === "") return null;
  const num = parseFloat(value);
  return Number.isFinite(num) ? num : null;
};

/** Accepts a variant object, a raw value, or nothing. */
export function getLowStockThreshold(variantOrValue, globalDefault) {
  const raw =
    variantOrValue !== null &&
    typeof variantOrValue === "object" &&
    !Array.isArray(variantOrValue)
      ? variantOrValue.low_stock_threshold
      : variantOrValue;
  return (
    parseThreshold(raw) ??
    parseThreshold(globalDefault) ??
    DEFAULT_LOW_STOCK_THRESHOLD
  );
}

export function isLowStock(quantity, variantOrValue, globalDefault) {
  const qty = parseFloat(quantity);
  if (!Number.isFinite(qty)) return false;
  return qty <= getLowStockThreshold(variantOrValue, globalDefault);
}
