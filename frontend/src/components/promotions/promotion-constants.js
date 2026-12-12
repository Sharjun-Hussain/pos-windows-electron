export const PROMOTION_TYPES = [
  { value: "percent", label: "Percentage discount" },
  { value: "amount", label: "Fixed amount off" },
  { value: "tiered", label: "Tiered / volume discount" },
  { value: "fixed_pack", label: "Multi-buy pack price" },
  { value: "buy_x_get_y", label: "Buy X get Y" },
  { value: "bundle", label: "Bundle / combo" },
  { value: "price_override", label: "Special price" },
];

export const REWARD_TYPES = [
  { value: "percent_off", label: "Percentage off", type: "percent" },
  { value: "amount_off", label: "Amount off", type: "amount" },
  { value: "tiered_percent", label: "Tiered percentage", type: "tiered" },
  {
    value: "fixed_pack_price",
    label: "Pack price (2 for 4000)",
    type: "fixed_pack",
  },
  { value: "buy_x_get_y", label: "Buy X get Y", type: "buy_x_get_y" },
  { value: "bundle_price", label: "Bundle price", type: "bundle" },
  { value: "price_override", label: "Price override", type: "price_override" },
];

export const SCOPE_TYPES = [
  { value: "all", label: "Entire catalogue" },
  { value: "product", label: "Products" },
  { value: "variant", label: "Product variants" },
  { value: "category", label: "Main categories" },
  { value: "sub_category", label: "Sub categories" },
  { value: "brand", label: "Brands" },
];

export const STATUS_META = {
  draft: { label: "Draft", variant: "slate" },
  scheduled: { label: "Scheduled", variant: "info" },
  active: { label: "Active", variant: "success" },
  paused: { label: "Paused", variant: "warning" },
  expired: { label: "Expired", variant: "slate" },
  archived: { label: "Archived", variant: "outline" },
};

export const DAYS_OF_WEEK = [
  { value: 1, label: "Mon" },
  { value: 2, label: "Tue" },
  { value: 3, label: "Wed" },
  { value: 4, label: "Thu" },
  { value: 5, label: "Fri" },
  { value: 6, label: "Sat" },
  { value: 7, label: "Sun" },
];

export const CHANNELS = [
  { value: "pos", label: "POS / Retail" },
  { value: "b2b", label: "B2B / Invoices" },
  { value: "online", label: "Online store" },
];

export const RULE_TYPES = [
  { value: "min_qty_in_scope", label: "Minimum quantity in scope" },
  { value: "min_amount_in_scope", label: "Minimum value in scope" },
  { value: "payment_method", label: "Payment method" },
  { value: "first_order", label: "First order only" },
  { value: "wholesale", label: "Wholesale orders only" },
];

let rowKeyCounter = 0;

/** Stable-enough client-side key for editable builder rows. */
export function makeRowKey(prefix = "row") {
  rowKeyCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${rowKeyCounter}`;
}

export const CURRENCY = "LKR";

export function formatMoney(value) {
  const amount = Number(value) || 0;
  return `${CURRENCY} ${amount.toLocaleString("en-LK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatNumber(value, digits = 0) {
  return (Number(value) || 0).toLocaleString("en-LK", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function formatDateTime(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-LK", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function toDatetimeLocal(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;
}

export function toIsoOrNull(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function normalizeTime(value) {
  if (!value) return null;
  // Backend accepts HH:mm / HH:mm:ss. Trim seconds so the input round-trips.
  return String(value).slice(0, 5);
}

export function getRewardSummary(reward) {
  if (!reward) return "";
  const params = reward.params || {};
  switch (reward.reward_type) {
    case "percent_off":
      return `${Number(params.value) || 0}% off`;
    case "amount_off":
      return `${formatMoney(params.value)} off`;
    case "tiered_percent":
      return (params.tiers || [])
        .map((tier) => `${tier.min_qty}+ → ${tier.pct}%`)
        .join(", ");
    case "fixed_pack_price":
      return `${params.pack_qty} for ${formatMoney(params.pack_price)}`;
    case "buy_x_get_y":
      return params.get_discount_pct && Number(params.get_discount_pct) < 100
        ? `Buy ${params.buy_qty} get ${params.get_qty} at ${params.get_discount_pct}% off`
        : `Buy ${params.buy_qty} get ${params.get_qty} free`;
    case "bundle_price":
      return `Bundle for ${formatMoney(params.price)}`;
    case "price_override":
      return `Special price ${formatMoney(params.price)}`;
    default:
      return reward.reward_type;
  }
}

export function getScopeSummary(scopes = []) {
  if (!Array.isArray(scopes) || scopes.length === 0) return "Entire catalogue";
  const cleaned = scopes.filter(Boolean);
  if (!cleaned.length || cleaned.some((s) => s.scope_type === "all")) {
    return "Entire catalogue";
  }
  const included = cleaned.filter((s) => s.mode !== "exclude");
  const excluded = cleaned.filter((s) => s.mode === "exclude");
  const parts = included.map((scope) => {
    const meta = SCOPE_TYPES.find((type) => type.value === scope.scope_type);
    return `${meta?.label || scope.scope_type}${scope.scope_name ? `: ${scope.scope_name}` : ""}`;
  });
  const text = parts.join(", ") || "Entire catalogue";
  return excluded.length ? `${text} (excluding ${excluded.length})` : text;
}

export function getPromotionTypeLabel(type) {
  return (
    PROMOTION_TYPES.find((entry) => entry.value === type)?.label ||
    type ||
    "Offer"
  );
}

export function getRewardTypeLabel(type) {
  return (
    REWARD_TYPES.find((entry) => entry.value === type)?.label ||
    type ||
    "Reward"
  );
}
