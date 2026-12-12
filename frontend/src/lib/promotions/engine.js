/**
 * Promotions / Offers / Combos pricing engine.
 *
 * Pure and deterministic: no database, no clock, no I/O. Callers pass the cart,
 * the promotion definitions and the evaluation context. The same function runs
 * in the POS (instant preview) and on the server (authoritative invoice).
 *
 * Supported reward types
 * ----------------------
 *  percent_off       { value }
 *  amount_off        { value }
 *  tiered_percent    { tiers: [{ min_qty, pct }] }
 *  fixed_pack_price  { pack_qty, pack_price, group_by: 'product'|'scope' }   → "2 for 4000"
 *  buy_x_get_y       { buy_qty, get_qty, get_discount_pct, group_by }        → "buy 2 get 1 free"
 *  bundle_price      { items: [{ product_id|variant_id|category_id, quantity }], price }
 *  price_override    { price }
 *
 * Combination rules
 * -----------------
 *  is_exclusive            → runs alone, suppresses every other promotion
 *  !is_stackable           → only the single best non-stackable promotion applies
 *  is_stackable + group    → best promotion per stack_group applies, groups combine
 *  is_stackable, no group  → applies alongside other stackable promotions
 */

const ENGINE_VERSION = "1.0.0";

const ROUNDING_EPSILON = 1e-9;

// ─── small numeric / shape helpers ───────────────────────────────────────────

const toNumber = (value, fallback = 0) => {
  if (value === null || value === undefined || value === "") return fallback;
  const parsed = typeof value === "number" ? value : parseFloat(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const round2 = (value) => {
  const rounded = Math.round((value + Number.EPSILON) * 100) / 100;
  // avoid returning -0
  return Object.is(rounded, -0) ? 0 : rounded;
};

const round4 = (value) => Math.round((value + Number.EPSILON) * 10000) / 10000;

const toPlain = (value) => {
  if (value && typeof value.get === "function") {
    try {
      return value.get({ plain: true });
    } catch (error) {
      return value;
    }
  }
  return value;
};

const toArray = (value) => {
  const plain = toPlain(value);
  if (Array.isArray(plain)) return plain;
  if (typeof plain === "string") {
    try {
      const parsed = JSON.parse(plain);
      return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
      return [];
    }
  }
  return [];
};

const toObject = (value) => {
  const plain = toPlain(value);
  if (plain && typeof plain === "object" && !Array.isArray(plain)) return plain;
  if (typeof plain === "string") {
    try {
      const parsed = JSON.parse(plain);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch (error) {
      return {};
    }
  }
  return {};
};

const sameId = (left, right) =>
  left !== null &&
  left !== undefined &&
  right !== null &&
  right !== undefined &&
  String(left) === String(right);

const sum = (list, pick) =>
  list.reduce((total, item) => total + toNumber(pick(item)), 0);

const parseClockMinutes = (value) => {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "number") return value;
  const match = String(value).match(/^(\d{1,2}):(\d{2})/);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
};

const resolveTimeContext = (context = {}) => {
  const now = context.now ? new Date(context.now) : new Date();
  const validNow = Number.isNaN(now.getTime()) ? new Date() : now;
  const jsDay = validNow.getDay();
  const dayOfWeek =
    context.dayOfWeek !== undefined && context.dayOfWeek !== null
      ? Number(context.dayOfWeek)
      : jsDay === 0
        ? 7
        : jsDay; // 1 = Monday … 7 = Sunday
  const minutesOfDay =
    context.minutesOfDay !== undefined && context.minutesOfDay !== null
      ? Number(context.minutesOfDay)
      : validNow.getHours() * 60 + validNow.getMinutes();

  return { now: validNow, dayOfWeek, minutesOfDay };
};

// ─── cart normalisation ──────────────────────────────────────────────────────

const normalizeCart = (cart = []) => {
  const lines = [];
  const units = [];

  (Array.isArray(cart) ? cart : []).forEach((rawLine, index) => {
    const line = toPlain(rawLine) || {};
    const quantity = toNumber(
      line.quantity !== undefined
        ? line.quantity
        : line.qty !== undefined
          ? line.qty
          : line.qnt,
    );
    if (!(quantity > 0)) return;

    let unitPrice = toNumber(
      line.unitPrice !== undefined
        ? line.unitPrice
        : line.price !== undefined
          ? line.price
          : line.selling_price,
    );

    // Weighted lines may send an authoritative subtotal (qty × rate drift).
    const explicitAmount = toNumber(
      line.amount !== undefined
        ? line.amount
        : line.subtotal !== undefined
          ? line.subtotal
          : NaN,
      NaN,
    );
    if (
      Number.isFinite(explicitAmount) &&
      explicitAmount >= 0 &&
      quantity > 0
    ) {
      unitPrice = explicitAmount / quantity;
    }

    if (!(unitPrice >= 0)) return;

    const lineId =
      line.lineId !== undefined && line.lineId !== null
        ? String(line.lineId)
        : line.id !== undefined && line.id !== null
          ? String(line.id)
          : `line-${index}`;

    const base = {
      lineId,
      productId:
        line.productId !== undefined ? line.productId : line.product_id,
      variantId:
        line.variantId !== undefined ? line.variantId : line.variant_id,
      categoryId:
        line.categoryId !== undefined
          ? line.categoryId
          : line.category_id !== undefined
            ? line.category_id
            : line.main_category_id,
      subCategoryId:
        line.subCategoryId !== undefined
          ? line.subCategoryId
          : line.sub_category_id,
      brandId: line.brandId !== undefined ? line.brandId : line.brand_id,
      price: round4(unitPrice),
      cost: toNumber(
        line.costPrice !== undefined ? line.costPrice : line.cost_price,
      ),
      isWholesale: line.isWholesale === true || line.is_wholesale === true,
    };

    const whole = Math.floor(quantity + ROUNDING_EPSILON);
    const fraction = round4(quantity - whole);

    for (let unitIndex = 0; unitIndex < whole; unitIndex += 1) {
      units.push({
        ...base,
        key: `${lineId}::${unitIndex}`,
        qty: 1,
        amount: round4(base.price),
        isPartial: false,
      });
    }
    if (fraction > ROUNDING_EPSILON) {
      units.push({
        ...base,
        key: `${lineId}::f`,
        qty: fraction,
        amount: round4(base.price * fraction),
        isPartial: true,
      });
    }

    lines.push({
      lineId,
      quantity,
      unitPrice: round4(unitPrice),
      costPrice: base.cost,
      gross: round4(unitPrice * quantity),
      productId: base.productId,
      variantId: base.variantId,
      categoryId: base.categoryId,
      subCategoryId: base.subCategoryId,
      brandId: base.brandId,
    });
  });

  return { lines, units };
};

// ─── scope matching ──────────────────────────────────────────────────────────

const scopeRuleMatches = (unit, scope) => {
  switch (scope.scope_type) {
    case "all":
      return true;
    case "product":
      return sameId(unit.productId, scope.scope_id);
    case "variant":
      return (
        sameId(unit.variantId, scope.scope_id) ||
        sameId(unit.productId, scope.scope_id)
      );
    case "category":
      return sameId(unit.categoryId, scope.scope_id);
    case "sub_category":
      return sameId(unit.subCategoryId, scope.scope_id);
    case "brand":
      return sameId(unit.brandId, scope.scope_id);
    default:
      return false;
  }
};

const scopeMatchesUnit = (unit, scopes = []) => {
  const list = toArray(scopes);
  if (!list.length) return true;

  for (const scope of list) {
    if (scope.mode === "exclude" && scopeRuleMatches(unit, scope)) return false;
  }

  const includes = list.filter((scope) => scope.mode !== "exclude");
  if (!includes.length) return true;
  if (includes.some((scope) => scope.scope_type === "all")) return true;
  return includes.some((scope) => scopeRuleMatches(unit, scope));
};

// ─── distribution helpers ────────────────────────────────────────────────────

/**
 * Split `total` across refs proportionally to weightFn, rounded to cents.
 * The last ref absorbs the rounding remainder so the sum always matches.
 */
const distribute = (total, refs, weightFn) => {
  const result = {};
  const amountTotal = round2(total);
  if (!(amountTotal > 0) || !refs.length) return result;

  const weights = refs.map((ref) => Math.max(0, round4(weightFn(ref))));
  const weightSum = weights.reduce((acc, weight) => acc + weight, 0);
  if (!(weightSum > 0)) return result;

  let allocated = 0;
  refs.forEach((ref, index) => {
    let amount;
    if (index === refs.length - 1) {
      amount = round2(amountTotal - allocated);
    } else {
      amount = round2((amountTotal * weights[index]) / weightSum);
    }
    amount = Math.min(amount, round2(amountTotal - allocated));
    if (amount > 0) {
      result[ref.key] = amount;
      allocated = round2(allocated + amount);
    }
  });

  return result;
};

const scaleAllocations = (allocations, targetTotal) => {
  const entries = Object.entries(allocations || {}).filter(
    ([, amount]) => toNumber(amount) > 0,
  );
  if (!entries.length) return {};
  const currentTotal = entries.reduce(
    (acc, [, amount]) => acc + toNumber(amount),
    0,
  );
  if (!(currentTotal > 0) || targetTotal <= 0) return {};

  const refs = entries.map(([key]) => ({ key }));
  const weights = Object.fromEntries(entries);
  return distribute(round2(targetTotal), refs, (ref) => weights[ref.key]);
};

const allocationsTotal = (allocations) =>
  round2(
    Object.values(allocations || {}).reduce(
      (acc, amount) => acc + toNumber(amount),
      0,
    ),
  );

// ─── eligibility ─────────────────────────────────────────────────────────────

const evaluateEligibility = (promotion, ctx, totals) => {
  const reasons = [];
  const details = {};

  if (promotion.is_active === false || promotion.is_active === 0)
    reasons.push("inactive");
  if (promotion.status === "paused" || promotion.status === "archived")
    reasons.push("inactive");
  if (promotion.status === "draft") reasons.push("draft");

  const startAt = promotion.start_at ? new Date(promotion.start_at) : null;
  const endAt = promotion.end_at ? new Date(promotion.end_at) : null;
  if (startAt && !Number.isNaN(startAt.getTime()) && ctx.now < startAt)
    reasons.push("not_started");
  if (endAt && !Number.isNaN(endAt.getTime()) && ctx.now > endAt)
    reasons.push("expired");

  const days = toArray(promotion.days_of_week)
    .map(Number)
    .filter((day) => day >= 1 && day <= 7);
  if (days.length && !days.includes(ctx.dayOfWeek))
    reasons.push("day_not_allowed");

  const startMinutes = parseClockMinutes(promotion.start_time);
  const endMinutes = parseClockMinutes(promotion.end_time);
  if (startMinutes !== null && endMinutes !== null) {
    const inWindow =
      startMinutes <= endMinutes
        ? ctx.minutesOfDay >= startMinutes && ctx.minutesOfDay < endMinutes
        : ctx.minutesOfDay >= startMinutes || ctx.minutesOfDay < endMinutes; // overnight
    if (!inWindow) reasons.push("outside_time_window");
  }

  const channels = toArray(promotion.channels).map((channel) =>
    String(channel).toLowerCase(),
  );
  if (
    channels.length &&
    ctx.channel &&
    !channels.includes(String(ctx.channel).toLowerCase())
  ) {
    reasons.push("channel_not_allowed");
  }

  if (
    promotion.branch_id &&
    ctx.branchId &&
    !sameId(promotion.branch_id, ctx.branchId)
  ) {
    reasons.push("branch_mismatch");
  }

  const customerScope = String(promotion.customer_scope || "all");
  if (customerScope === "walk_in" && ctx.customerId)
    reasons.push("walk_in_only");
  if (customerScope === "registered" && !ctx.customerId)
    reasons.push("registered_customers_only");
  if (customerScope.startsWith("group:")) {
    const groupId = customerScope.slice("group:".length);
    const groups = (ctx.customerGroupIds || []).map(String);
    if (!groups.includes(String(groupId)))
      reasons.push("customer_group_mismatch");
  }

  // Coupon gating
  if (promotion.requires_coupon) {
    const provided = String(ctx.couponCode || "")
      .trim()
      .toUpperCase();
    const promoCode = promotion.coupon_code
      ? String(promotion.coupon_code).toUpperCase()
      : "";
    const acceptedCodes = toArray(promotion.coupon_codes)
      .map((coupon) => String(coupon?.code || coupon || "").toUpperCase())
      .filter(Boolean);
    const matches =
      provided &&
      ((promoCode && provided === promoCode) ||
        acceptedCodes.includes(provided));
    if (!matches) reasons.push("coupon_required");
  }

  // Minimum cart spend (whole cart, not just in-scope items)
  const minCart = toNumber(promotion.min_cart_amount);
  if (minCart > 0 && totals.cartGross < minCart) {
    reasons.push("min_cart_amount_not_met");
    details.min_cart_amount = {
      required: round2(minCart),
      current: round2(totals.cartGross),
      missing: round2(minCart - totals.cartGross),
    };
  }

  // Usage limits
  if (
    promotion.usage_limit_total !== null &&
    promotion.usage_limit_total !== undefined
  ) {
    const used = toNumber(ctx.usage?.total?.[promotion.id]);
    if (used >= toNumber(promotion.usage_limit_total))
      reasons.push("usage_limit_reached");
  }
  if (
    ctx.customerId &&
    promotion.usage_limit_per_customer !== null &&
    promotion.usage_limit_per_customer !== undefined
  ) {
    const used = toNumber(ctx.usage?.customer?.[promotion.id]);
    if (used >= toNumber(promotion.usage_limit_per_customer)) {
      reasons.push("usage_limit_reached");
    }
  }

  // Additional rules (AND-combined)
  for (const rule of toArray(promotion.rules)) {
    const params = toObject(rule.params);
    switch (rule.rule_type) {
      case "min_qty_in_scope": {
        const required = toNumber(
          params.qty !== undefined ? params.qty : params.value,
        );
        if (totals.scopedQty + ROUNDING_EPSILON < required) {
          reasons.push("min_qty_not_met");
          details.min_qty_in_scope = {
            required,
            current: round4(totals.scopedQty),
            missing: round4(required - totals.scopedQty),
          };
        }
        break;
      }
      case "min_amount_in_scope": {
        const required = toNumber(
          params.amount !== undefined ? params.amount : params.value,
        );
        if (totals.scopedGross + ROUNDING_EPSILON < required) {
          reasons.push("min_amount_not_met");
          details.min_amount_in_scope = {
            required: round2(required),
            current: round2(totals.scopedGross),
            missing: round2(required - totals.scopedGross),
          };
        }
        break;
      }
      case "customer_group": {
        const groupId =
          params.group_id !== undefined ? params.group_id : params.value;
        const groups = (ctx.customerGroupIds || []).map(String);
        if (!groupId || !groups.includes(String(groupId)))
          reasons.push("customer_group_mismatch");
        break;
      }
      case "payment_method": {
        const methods = toArray(
          params.methods !== undefined ? params.methods : params.value,
        ).map((method) => String(method).toLowerCase());
        if (
          methods.length &&
          !methods.includes(String(ctx.paymentMethod || "").toLowerCase())
        ) {
          reasons.push("payment_method_mismatch");
        }
        break;
      }
      case "first_order": {
        if (ctx.isFirstOrder !== true) reasons.push("first_order_only");
        break;
      }
      case "wholesale": {
        const requireWholesale =
          params.value === true || params.value === "true";
        if (Boolean(ctx.isWholesale) !== requireWholesale)
          reasons.push("wholesale_mismatch");
        break;
      }
      default:
        break;
    }
  }

  return {
    eligible: reasons.length === 0,
    reasons,
    details,
  };
};

// ─── reward evaluators ───────────────────────────────────────────────────────

/**
 * How much room a unit has to absorb a discount. The engine only guarantees it
 * never goes below zero — intentionally discounting below cost is governed by
 * the promotion authorisation flag (`allow_below_cost`) at save/approval time,
 * not by silently shrinking a customer-facing reward at checkout.
 */
const availableDiscount = (unit) => Math.max(0, round2(unit.amount));

const groupUnits = (units, groupBy, scopeKey = "__scope__") => {
  const groups = new Map();
  for (const unit of units) {
    const key =
      groupBy === "scope"
        ? scopeKey
        : String(unit.productId || unit.variantId || unit.key);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(unit);
  }
  return groups;
};

const byPriceAscending = (left, right) => {
  if (left.price !== right.price) return left.price - right.price;
  return left.key < right.key ? -1 : left.key > right.key ? 1 : 0;
};

const buildPercentOff = (promotion, scopedUnits, params) => {
  const pct = toNumber(
    params.value !== undefined ? params.value : params.percent,
  );
  if (!(pct > 0)) return null;

  const eligible = scopedUnits.filter((unit) => availableDiscount(unit) > 0);
  if (!eligible.length) return null;

  const gross = sum(eligible, (unit) => unit.amount);
  const availableTotal = sum(eligible, (unit) => availableDiscount(unit));
  const discount = Math.min(
    round2((gross * pct) / 100),
    round2(availableTotal),
  );
  if (!(discount > 0)) return null;

  return {
    discount,
    allocations: distribute(discount, eligible, (unit) =>
      availableDiscount(unit),
    ),
    freeQtyByLine: {},
    grossEligible: gross,
  };
};

const buildAmountOff = (promotion, scopedUnits, params) => {
  const value = toNumber(
    params.value !== undefined ? params.value : params.amount,
  );
  if (!(value > 0)) return null;

  const eligible = scopedUnits.filter((unit) => availableDiscount(unit) > 0);
  if (!eligible.length) return null;

  const availableTotal = sum(eligible, (unit) => availableDiscount(unit));
  const discount = Math.min(round2(value), round2(availableTotal));
  if (!(discount > 0)) return null;

  return {
    discount,
    allocations: distribute(discount, eligible, (unit) =>
      availableDiscount(unit),
    ),
    freeQtyByLine: {},
    grossEligible: sum(eligible, (unit) => unit.amount),
  };
};

const buildTieredPercent = (promotion, scopedUnits, params) => {
  const tiers = toArray(params.tiers)
    .map((tier) => ({
      minQty: toNumber(tier.min_qty !== undefined ? tier.min_qty : tier.minQty),
      pct: toNumber(tier.pct !== undefined ? tier.pct : tier.percent),
    }))
    .filter((tier) => tier.minQty >= 0 && tier.pct > 0)
    .sort((left, right) => left.minQty - right.minQty);

  if (!tiers.length) return null;

  const qty = sum(scopedUnits, (unit) => unit.qty);
  const applicable = [...tiers]
    .reverse()
    .find((tier) => qty + ROUNDING_EPSILON >= tier.minQty);
  if (!applicable) {
    const nearest = tiers[0];
    return {
      discount: 0,
      allocations: {},
      freeQtyByLine: {},
      grossEligible: sum(scopedUnits, (unit) => unit.amount),
      hint: {
        reason: "min_qty_not_met",
        required: nearest.minQty,
        current: round4(qty),
        missing: round4(nearest.minQty - qty),
      },
    };
  }

  return buildPercentOff(promotion, scopedUnits, { value: applicable.pct });
};

const buildFixedPackPrice = (promotion, scopedUnits, params) => {
  const packQty = Math.max(
    1,
    Math.floor(
      toNumber(params.pack_qty !== undefined ? params.pack_qty : params.qty),
    ),
  );
  const packPrice = toNumber(
    params.pack_price !== undefined ? params.pack_price : params.price,
  );
  if (!(packQty > 0) || !(packPrice >= 0)) return null;

  const wholeUnits = scopedUnits.filter(
    (unit) => !unit.isPartial && unit.qty === 1,
  );
  if (!wholeUnits.length) return null;

  const groupBy = params.group_by === "scope" ? "scope" : "product";
  const groups = groupUnits(wholeUnits, groupBy);

  const allocations = {};
  let totalDiscount = 0;
  let packsApplied = 0;
  let missingHint = null;

  for (const tokens of groups.values()) {
    const sorted = [...tokens].sort(byPriceAscending);
    let index = 0;

    while (sorted.length - index >= packQty) {
      const pack = sorted.slice(index, index + packQty);
      index += packQty;

      const packGross = sum(pack, (unit) => unit.price);
      const gap = round2(packGross - packPrice);
      if (!(gap > 0)) continue;

      const availableTotal = sum(pack, (unit) => availableDiscount(unit));
      const discount = Math.min(gap, round2(availableTotal));
      if (!(discount > 0)) continue;

      const packAllocations = distribute(discount, pack, (unit) =>
        availableDiscount(unit),
      );
      for (const [key, amount] of Object.entries(packAllocations)) {
        allocations[key] = round2(toNumber(allocations[key]) + amount);
      }
      totalDiscount = round2(totalDiscount + discount);
      packsApplied += 1;
    }

    const remainder = sorted.length - index;
    if (remainder > 0 && packsApplied === 0 && !missingHint) {
      missingHint = {
        reason: "min_qty_not_met",
        required: packQty,
        current: remainder,
        missing: packQty - remainder,
      };
    }
  }

  if (!(totalDiscount > 0)) {
    if (!missingHint) return null;
    return {
      discount: 0,
      allocations: {},
      freeQtyByLine: {},
      grossEligible: sum(wholeUnits, (unit) => unit.amount),
      hint: missingHint,
    };
  }

  return {
    discount: totalDiscount,
    allocations,
    freeQtyByLine: {},
    grossEligible: sum(wholeUnits, (unit) => unit.amount),
    meta: { packsApplied },
  };
};

const buildBuyXGetY = (promotion, scopedUnits, params) => {
  const buyQty = Math.max(
    1,
    Math.floor(
      toNumber(params.buy_qty !== undefined ? params.buy_qty : params.buy, 2),
    ),
  );
  const getQty = Math.max(
    1,
    Math.floor(
      toNumber(params.get_qty !== undefined ? params.get_qty : params.get, 1),
    ),
  );
  const getPct =
    params.get_discount_pct === undefined || params.get_discount_pct === null
      ? 100
      : Math.max(0, Math.min(100, toNumber(params.get_discount_pct)));
  if (!(buyQty > 0) || !(getQty > 0) || !(getPct > 0)) return null;

  const wholeUnits = scopedUnits.filter(
    (unit) => !unit.isPartial && unit.qty === 1,
  );
  if (!wholeUnits.length) return null;

  const groupBy = params.group_by === "scope" ? "scope" : "product";
  const groups = groupUnits(wholeUnits, groupBy);
  const blockSize = buyQty + getQty;

  const allocations = {};
  const freeQtyByLine = {};
  let totalDiscount = 0;
  let blocksApplied = 0;
  let missingHint = null;

  for (const tokens of groups.values()) {
    const sorted = [...tokens].sort(byPriceAscending);
    let index = 0;

    while (sorted.length - index >= blockSize) {
      const block = sorted.slice(index, index + blockSize);
      index += blockSize;
      const freeUnits = block.slice(0, getQty); // cheapest units are free

      for (const unit of freeUnits) {
        const rawDiscount = round2(((unit.price * getPct) / 100) * unit.qty);
        const discount = Math.min(rawDiscount, availableDiscount(unit));
        if (!(discount > 0)) continue;

        allocations[unit.key] = round2(
          toNumber(allocations[unit.key]) + discount,
        );
        totalDiscount = round2(totalDiscount + discount);
        if (getPct >= 100) {
          freeQtyByLine[unit.lineId] = round4(
            toNumber(freeQtyByLine[unit.lineId]) + unit.qty,
          );
        }
      }
      blocksApplied += 1;
    }

    const remainder = sorted.length - index;
    if (remainder > 0 && blocksApplied === 0 && !missingHint) {
      missingHint = {
        reason: "min_qty_not_met",
        required: blockSize,
        current: remainder,
        missing: blockSize - remainder,
      };
    }
  }

  if (!(totalDiscount > 0)) {
    if (!missingHint) return null;
    return {
      discount: 0,
      allocations: {},
      freeQtyByLine: {},
      grossEligible: sum(wholeUnits, (unit) => unit.amount),
      hint: missingHint,
    };
  }

  return {
    discount: totalDiscount,
    allocations,
    freeQtyByLine,
    grossEligible: sum(wholeUnits, (unit) => unit.amount),
    meta: { blocksApplied },
  };
};

const bundleItemMatches = (unit, definition) => {
  const variantId =
    definition.variant_id !== undefined
      ? definition.variant_id
      : definition.variantId;
  const productId =
    definition.product_id !== undefined
      ? definition.product_id
      : definition.productId;
  const categoryId =
    definition.category_id !== undefined
      ? definition.category_id
      : definition.categoryId;

  if (variantId) return sameId(unit.variantId, variantId);
  if (productId) return sameId(unit.productId, productId);
  if (categoryId) return sameId(unit.categoryId, categoryId);
  return false;
};

const buildBundlePrice = (promotion, scopedUnits, params) => {
  const definitions = toArray(params.items);
  const bundlePrice = toNumber(
    params.price !== undefined ? params.price : params.bundle_price,
  );
  if (!definitions.length || !(bundlePrice >= 0)) return null;

  const wholeUnits = scopedUnits.filter(
    (unit) => !unit.isPartial && unit.qty === 1,
  );
  if (!wholeUnits.length) return null;

  const used = new Set();
  const allocations = {};
  let totalDiscount = 0;
  let bundlesApplied = 0;
  let missingHint = null;

  // Safety bound: no more bundles than units in the cart.
  for (let guard = 0; guard < wholeUnits.length; guard += 1) {
    const picked = [];
    let complete = true;

    for (const definition of definitions) {
      const needQty = Math.max(1, Math.floor(toNumber(definition.quantity, 1)));
      const candidates = wholeUnits
        .filter(
          (unit) => !used.has(unit.key) && bundleItemMatches(unit, definition),
        )
        .sort(byPriceAscending);

      if (candidates.length < needQty) {
        complete = false;
        if (!missingHint) {
          const available = candidates.length;
          missingHint = {
            reason: "min_qty_not_met",
            required: needQty,
            current: available,
            missing: needQty - available,
          };
        }
        break;
      }
      picked.push(...candidates.slice(0, needQty));
    }

    if (!complete || !picked.length) break;

    const gross = sum(picked, (unit) => unit.price);
    const gap = round2(gross - bundlePrice);
    if (!(gap > 0)) break;

    const availableTotal = sum(picked, (unit) => availableDiscount(unit));
    const discount = Math.min(gap, round2(availableTotal));
    if (!(discount > 0)) break;

    const bundleAllocations = distribute(discount, picked, (unit) =>
      availableDiscount(unit),
    );
    for (const [key, amount] of Object.entries(bundleAllocations)) {
      allocations[key] = round2(toNumber(allocations[key]) + amount);
    }
    picked.forEach((unit) => {
      used.add(unit.key);
    });
    totalDiscount = round2(totalDiscount + discount);
    bundlesApplied += 1;
  }

  if (!(totalDiscount > 0)) {
    if (!missingHint) return null;
    return {
      discount: 0,
      allocations: {},
      freeQtyByLine: {},
      grossEligible: sum(wholeUnits, (unit) => unit.amount),
      hint: missingHint,
    };
  }

  return {
    discount: totalDiscount,
    allocations,
    freeQtyByLine: {},
    grossEligible: sum(wholeUnits, (unit) => unit.amount),
    meta: { bundlesApplied },
  };
};

const buildPriceOverride = (promotion, scopedUnits, params) => {
  const overridePrice = toNumber(
    params.price !== undefined ? params.price : params.value,
  );
  if (!(overridePrice >= 0)) return null;

  const allocations = {};
  let totalDiscount = 0;

  for (const unit of scopedUnits) {
    const rawGap = round2((unit.price - overridePrice) * unit.qty);
    if (!(rawGap > 0)) continue;
    const discount = Math.min(rawGap, availableDiscount(unit));
    if (!(discount > 0)) continue;
    allocations[unit.key] = round2(toNumber(allocations[unit.key]) + discount);
    totalDiscount = round2(totalDiscount + discount);
  }

  if (!(totalDiscount > 0)) return null;

  return {
    discount: totalDiscount,
    allocations,
    freeQtyByLine: {},
    grossEligible: sum(scopedUnits, (unit) => unit.amount),
  };
};

const REWARD_BUILDERS = {
  percent_off: buildPercentOff,
  amount_off: buildAmountOff,
  tiered_percent: buildTieredPercent,
  fixed_pack_price: buildFixedPackPrice,
  buy_x_get_y: buildBuyXGetY,
  bundle_price: buildBundlePrice,
  price_override: buildPriceOverride,
};

// ─── conflict resolution ─────────────────────────────────────────────────────

const bucketOf = (promotion) => {
  if (promotion.is_exclusive) return "__exclusive__";
  if (!promotion.is_stackable) return "__single__";
  if (promotion.stack_group) return `group:${promotion.stack_group}`;
  return `promo:${promotion.id}`;
};

const isBetterCandidate = (candidate, current) => {
  if (!current) return true;
  if (candidate.discount !== current.discount)
    return candidate.discount > current.discount;
  const leftPriority = toNumber(candidate.promotion.priority, 100);
  const rightPriority = toNumber(current.promotion.priority, 100);
  if (leftPriority !== rightPriority) return leftPriority < rightPriority;
  return String(candidate.promotion.id) < String(current.promotion.id);
};

const selectWinners = (candidates) => {
  const exclusive = candidates.filter(
    (candidate) => bucketOf(candidate.promotion) === "__exclusive__",
  );
  if (exclusive.length) {
    return [
      exclusive.reduce(
        (best, candidate) =>
          isBetterCandidate(candidate, best) ? candidate : best,
        null,
      ),
    ];
  }

  const perBucket = new Map();
  for (const candidate of candidates) {
    const bucket = bucketOf(candidate.promotion);
    const current = perBucket.get(bucket);
    if (isBetterCandidate(candidate, current)) perBucket.set(bucket, candidate);
  }
  return [...perBucket.values()];
};

// ─── main entry point ────────────────────────────────────────────────────────

/**
 * @param {Array} cart                 Cart lines (camelCase or snake_case)
 * @param {Array} promotions           Promotion definitions with scopes/rules/rewards
 * @param {Object} context             { now, branchId, channel, customerId, customerGroupIds,
 *                                       couponCode, paymentMethod, isFirstOrder, isWholesale,
 *                                       usage: { total: {promoId: n}, customer: {promoId: n} } }
 * @returns {Object} PricingResult
 */
const calculatePromotions = (cart = [], promotions = [], context = {}) => {
  const time = resolveTimeContext(context);
  const { lines, units } = normalizeCart(cart);
  const cartGross = round2(sum(units, (unit) => unit.amount));

  const ctx = {
    now: time.now,
    dayOfWeek: time.dayOfWeek,
    minutesOfDay: time.minutesOfDay,
    branchId: context.branchId || null,
    channel: context.channel || null,
    customerId: context.customerId || null,
    customerGroupIds: context.customerGroupIds || [],
    couponCode: context.couponCode || null,
    paymentMethod: context.paymentMethod || null,
    isFirstOrder: context.isFirstOrder,
    isWholesale: context.isWholesale === true,
    usage: context.usage || {},
  };

  const candidates = [];
  const rejected = [];
  let matchedCouponPromotionId = null;

  for (const rawPromotion of Array.isArray(promotions) ? promotions : []) {
    const promotion = toPlain(rawPromotion) || {};
    if (!promotion || !promotion.id) continue;

    const scopes = toArray(promotion.scopes);
    const scopedUnits = units.filter((unit) => scopeMatchesUnit(unit, scopes));

    const totals = {
      cartGross,
      scopedQty: round4(sum(scopedUnits, (unit) => unit.qty)),
      scopedGross: round2(sum(scopedUnits, (unit) => unit.amount)),
    };

    const eligibility = evaluateEligibility(promotion, ctx, totals);
    if (!eligibility.eligible) {
      rejected.push({
        id: promotion.id,
        name: promotion.name,
        reasons: eligibility.reasons,
        details: eligibility.details,
      });
      continue;
    }

    if (promotion.requires_coupon) {
      matchedCouponPromotionId = matchedCouponPromotionId || promotion.id;
    }

    if (!scopedUnits.length) {
      rejected.push({
        id: promotion.id,
        name: promotion.name,
        reasons: ["no_matching_items"],
      });
      continue;
    }

    const rewardList = toArray(promotion.rewards);
    let produced = false;

    for (const reward of rewardList) {
      const builder = REWARD_BUILDERS[reward.reward_type];
      if (!builder) continue;

      const params = toObject(reward.params);
      const result = builder(promotion, scopedUnits, params);
      if (!result) continue;

      if (!(result.discount > 0)) {
        if (result.hint) {
          rejected.push({
            id: promotion.id,
            name: promotion.name,
            reasons: [result.hint.reason],
            details: { ...result.hint },
          });
        }
        continue;
      }

      // Apply per-promotion caps
      let discount = result.discount;
      let allocations = result.allocations;

      if (
        promotion.max_discount_amount !== null &&
        promotion.max_discount_amount !== undefined
      ) {
        const cap = toNumber(promotion.max_discount_amount);
        if (discount > cap) {
          discount = round2(cap);
          allocations = scaleAllocations(allocations, discount);
        }
      }
      if (
        promotion.max_discount_pct !== null &&
        promotion.max_discount_pct !== undefined
      ) {
        const grossEligible = toNumber(result.grossEligible);
        const cap = round2(
          (grossEligible * toNumber(promotion.max_discount_pct)) / 100,
        );
        if (discount > cap) {
          discount = cap;
          allocations = scaleAllocations(allocations, discount);
        }
      }

      if (!(discount > 0)) continue;

      candidates.push({
        promotion,
        discount: round2(discount),
        allocations,
        freeQtyByLine: result.freeQtyByLine || {},
        meta: result.meta || {},
      });
      produced = true;
    }

    if (!produced) {
      // Eligible but nothing triggered (e.g. pack price already lower).
      rejected.push({
        id: promotion.id,
        name: promotion.name,
        reasons: ["no_benefit"],
      });
    }
  }

  const winners = selectWinners(candidates);
  const winnerIds = new Set(
    winners.map((winner) => String(winner.promotion.id)),
  );

  for (const candidate of candidates) {
    if (!winnerIds.has(String(candidate.promotion.id))) {
      rejected.push({
        id: candidate.promotion.id,
        name: candidate.promotion.name,
        reasons: ["superseded_by_better_offer"],
        details: { discount: candidate.discount },
      });
    }
  }

  // Per-unit cap: never let stacked promotions push a unit below zero.
  const unitByKey = new Map(units.map((unit) => [unit.key, unit]));

  const allocationsByPromotion = new Map();
  winners.forEach((winner) => {
    allocationsByPromotion.set(String(winner.promotion.id), {});
  });

  for (const unit of units) {
    const perWinner = winners
      .map((winner) => ({
        promotionId: String(winner.promotion.id),
        amount: toNumber(winner.allocations[unit.key]),
      }))
      .filter((entry) => entry.amount > 0);

    if (!perWinner.length) continue;

    const cap = Math.max(0, round2(unit.amount));
    const requested = round2(sum(perWinner, (entry) => entry.amount));
    if (!(requested > 0)) continue;

    const ratio = requested > cap ? cap / requested : 1;

    for (const entry of perWinner) {
      const adjusted = round2(entry.amount * ratio);
      if (!(adjusted > 0)) continue;
      const bucket = allocationsByPromotion.get(entry.promotionId);
      bucket[unit.key] = round2(toNumber(bucket[unit.key]) + adjusted);
    }
  }

  // Recompute authoritative per-promotion totals from the capped allocations.
  const appliedPromotions = [];
  const finalAllocationsByPromotion = new Map();

  for (const winner of winners) {
    const promotionId = String(winner.promotion.id);
    const allocations = allocationsByPromotion.get(promotionId) || {};
    const discount = allocationsTotal(allocations);
    if (!(discount > 0)) continue;

    finalAllocationsByPromotion.set(promotionId, allocations);
    appliedPromotions.push({
      id: winner.promotion.id,
      name: winner.promotion.name,
      type: winner.promotion.type,
      code: winner.promotion.code || null,
      priority: toNumber(winner.promotion.priority, 100),
      discount_amount: discount,
      free_qty: round4(
        sum(Object.values(winner.freeQtyByLine || {}), (value) => value),
      ),
      meta: winner.meta || {},
    });
  }

  // Aggregate per line
  const items = lines.map((line) => {
    const base = {
      lineId: line.lineId,
      productId: line.productId,
      variantId: line.variantId,
      quantity: line.quantity,
      unitPrice: line.unitPrice,
      gross: round2(line.gross),
      promotionDiscount: 0,
      freeQty: 0,
      net: round2(line.gross),
      promotions: [],
    };
    return base;
  });
  const itemByLineId = new Map(items.map((item) => [item.lineId, item]));

  for (const [
    promotionId,
    allocations,
  ] of finalAllocationsByPromotion.entries()) {
    const promotion = appliedPromotions.find(
      (entry) => String(entry.id) === promotionId,
    );
    for (const [unitKey, amount] of Object.entries(allocations)) {
      const unit = unitByKey.get(unitKey);
      if (!unit) continue;
      const item = itemByLineId.get(unit.lineId);
      if (!item) continue;
      item.promotionDiscount = round2(item.promotionDiscount + amount);

      const existing = item.promotions.find(
        (entry) => String(entry.id) === promotionId,
      );
      if (existing) {
        existing.amount = round2(existing.amount + amount);
      } else {
        item.promotions.push({
          id: promotion ? promotion.id : promotionId,
          name: promotion ? promotion.name : null,
          amount: round2(amount),
          freeQty: 0,
        });
      }
    }
  }

  for (const winner of winners) {
    const promotionId = String(winner.promotion.id);
    if (!finalAllocationsByPromotion.has(promotionId)) continue;
    for (const [lineId, qty] of Object.entries(winner.freeQtyByLine || {})) {
      const item = itemByLineId.get(String(lineId));
      if (!item) continue;
      item.freeQty = round4(item.freeQty + toNumber(qty));

      const existing = item.promotions.find(
        (entry) => String(entry.id) === promotionId,
      );
      if (existing) {
        existing.freeQty = round4(toNumber(existing.freeQty) + toNumber(qty));
      } else {
        item.promotions.push({
          id: winner.promotion.id,
          name: winner.promotion.name,
          amount: 0,
          freeQty: round4(toNumber(qty)),
        });
      }
    }
  }

  for (const item of items) {
    item.promotionDiscount = round2(
      Math.min(item.promotionDiscount, item.gross),
    );
    item.net = round2(item.gross - item.promotionDiscount);
    item.freeQty = round4(Math.min(item.freeQty, item.quantity));
  }

  const orderPromotionDiscount = round2(
    items.reduce((total, item) => total + item.promotionDiscount, 0),
  );

  // De-duplicate rejected entries by promotion id (a promotion can fail on
  // several rewards); keep the first/most specific reason set.
  const seenRejected = new Set();
  const rejectedUnique = [];
  for (const entry of rejected) {
    const key = `${entry.id}:${(entry.reasons || []).join(",")}`;
    if (seenRejected.has(key)) continue;
    seenRejected.add(key);
    rejectedUnique.push(entry);
  }

  return {
    engineVersion: ENGINE_VERSION,
    cartGross,
    orderPromotionDiscount,
    netBeforeTax: round2(cartGross - orderPromotionDiscount),
    items,
    appliedPromotions,
    rejected: rejectedUnique,
    coupon: ctx.couponCode
      ? {
          code: String(ctx.couponCode).toUpperCase(),
          promotionId: matchedCouponPromotionId,
        }
      : null,
    context: {
      branchId: ctx.branchId,
      channel: ctx.channel,
      customerId: ctx.customerId,
      dayOfWeek: ctx.dayOfWeek,
      minutesOfDay: ctx.minutesOfDay,
    },
  };
};

export {
  calculatePromotions,
  ENGINE_VERSION,
  // exported for tests / admin simulator
  normalizeCart,
  scopeMatchesUnit,
  evaluateEligibility,
  selectWinners,
  bucketOf,
  distribute,
  round2,
  round4,
  toNumber,
};

export const _internals = {
  normalizeCart,
  scopeMatchesUnit,
  evaluateEligibility,
  selectWinners,
  bucketOf,
  distribute,
  round2,
  round4,
  toNumber,
};
