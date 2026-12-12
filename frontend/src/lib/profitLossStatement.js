/**
 * Builds the rows of a standard multi-step income statement from the
 * `/reports/finance/profit-loss` payload.
 *
 * The screen and the printed statement both consume this so the two can never
 * disagree about a number.
 *
 * Row types:
 *  - section  : a heading, no amounts
 *  - line     : a detail line (indented)
 *  - subtotal : a subtotal (Net revenue / Gross profit / Total expenses)
 *  - total    : the bottom line (Net profit)
 */

const asNumber = (value) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};

export const percentChange = (current, previous) => {
  const prev = asNumber(previous);
  const cur = asNumber(current);
  if (prev === 0) return cur === 0 ? 0 : null;
  return ((cur - prev) / Math.abs(prev)) * 100;
};

export const buildStatementRows = (data) => {
  if (!data) return [];

  const previous = data.comparison?.previous || null;
  const previousSource = previous?.sourceBreakdown || null;
  const change = data.comparison?.change || null;
  const source = data.sourceBreakdown || null;
  const revenue = asNumber(data.revenue);
  // `grossRevenue` is provided by the current API; reconstruct it for older
  // API builds so the statement stays correct during a staged deployment.
  const grossRevenue =
    data.grossRevenue !== undefined && data.grossRevenue !== null
      ? asNumber(data.grossRevenue)
      : revenue + asNumber(data.returns);

  const rows = [];

  const share = (value) => (revenue <= 0 ? null : (asNumber(value) / revenue) * 100);

  const detail = (key, label, current, previousValue, changeValue, drilldown = null) => rows.push({
    key,
    type: "line",
    label,
    current: asNumber(current),
    previous: previous ? asNumber(previousValue) : null,
    change: previous ? changeValue : null,
    share: share(current),
    drilldown
  });

  const subtotal = (key, label, current, previousValue, changeValue) => rows.push({
    key,
    type: "subtotal",
    label,
    current: asNumber(current),
    previous: previous ? asNumber(previousValue) : null,
    change: previous ? changeValue : null,
    share: share(current)
  });

  // ── Revenue ─────────────────────────────────────────────────────────────
  rows.push({ key: "revenue-section", type: "section", label: "Revenue" });

  if (source) {
    detail(
      "pos-sales",
      "POS sales",
      source.pos?.grossRevenue,
      previousSource?.pos?.grossRevenue,
      percentChange(source.pos?.grossRevenue, previousSource?.pos?.grossRevenue),
      { line: "sales", source: "pos" }
    );
    detail(
      "online-sales",
      "Online sales",
      source.shopify?.grossRevenue,
      previousSource?.shopify?.grossRevenue,
      percentChange(source.shopify?.grossRevenue, previousSource?.shopify?.grossRevenue),
      { line: "sales", source: "shopify" }
    );
  } else {
    detail(
      "gross-sales",
      "Gross sales",
      grossRevenue,
      previous?.grossRevenue,
      percentChange(grossRevenue, previous?.grossRevenue),
      { line: "sales" }
    );
  }

  detail(
    "sales-returns",
    "Less: sales returns",
    -asNumber(data.returns),
    -asNumber(previous?.returns),
    change?.returns ?? null,
    { line: "returns" }
  );

  subtotal("net-revenue", "Net revenue", data.revenue, previous?.revenue, change?.revenue);

  // ── Cost of sales ───────────────────────────────────────────────────────
  rows.push({ key: "cos-section", type: "section", label: "Cost of sales" });
  detail("cogs", "Cost of goods sold", data.cogs, previous?.cogs, change?.cogs, { line: "cogs" });
  subtotal("gross-profit", "Gross profit", data.grossProfit, previous?.grossProfit, change?.grossProfit);

  // ── Operating expenses ──────────────────────────────────────────────────
  rows.push({ key: "opex-section", type: "section", label: "Operating expenses" });
  (data.expenseBreakdown || []).forEach((expense, index) => {
    detail(
      `expense-${index}`,
      expense.category || "Uncategorized",
      expense.amount,
      expense.previousAmount,
      expense.change,
      { line: "expenses", category_id: expense.category_id || "__none__" }
    );
  });
  subtotal("total-expenses", "Total operating expenses", data.expenses, previous?.expenses, change?.expenses);

  // ── Bottom line ─────────────────────────────────────────────────────────
  rows.push({
    key: "net-profit",
    type: "total",
    label: "Net profit",
    current: asNumber(data.netProfit),
    previous: previous ? asNumber(previous.netProfit) : null,
    change: previous ? change?.netProfit ?? null : null,
    share: share(data.netProfit)
  });

  return rows;
};

export const formatPercent = (value, digits = 1) => {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return "—";
  const n = Number(value);
  return `${n > 0 ? "+" : ""}${n.toFixed(digits)}%`;
};
