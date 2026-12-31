/** Small rules for the customer screens. Prices and access come from the server. */

export const CYCLES = [
  { id: "Monthly", label: "Monthly", per: "a month", months: 1 },
  { id: "6 Months", label: "6 months", per: "for 6 months", months: 6 },
  { id: "Yearly", label: "Yearly", per: "a year", months: 12 },
  { id: "Lifetime", label: "Lifetime", per: "once", months: 1200 },
];
export const cycleOf = (id) => CYCLES.find((c) => c.id === id) || CYCLES[0];

/** One period later, staying in the right month (31 Jan + 1 = 28 Feb). */
export function addPeriod(cycle, from = new Date()) {
  const end = new Date(from);
  const day = end.getDate();
  end.setMonth(end.getMonth() + cycleOf(cycle).months);
  if (end.getDate() !== day) end.setDate(0);
  return end;
}

/** Where a renewal starts: at the current end date, or today if that passed. */
export const renewalStart = (endsAt, now = new Date()) =>
  endsAt && new Date(endsAt) > now ? new Date(endsAt) : now;

/** Date -> "2027-01-31" in local time, for <input type="date">. */
export function dateInput(value) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  const two = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

/** "2027-01-31" -> the last moment of that day, so the day itself still counts. */
export const endOfDay = (text) =>
  text ? new Date(`${text}T23:59:59`).toISOString() : null;

/** Price of one period, the same way the server works it out. */
export function periodPrice(monthly, yearly, cycle) {
  if (cycle === "Yearly")
    return Number(yearly) > 0 ? Number(yearly) : Number(monthly || 0) * 12;
  if (cycle === "6 Months") return Number(monthly || 0) * 6;
  return Number(monthly || 0);
}

const given = (v) => v !== null && v !== undefined && v !== "";

/**
 * Add-ons to show for a plan: the ones it offers, then anything the customer
 * already runs that this plan does not offer. A running add-on keeps the price
 * it was sold at.
 */
export function addonOptions(plan, running = []) {
  const active = new Map(
    running.filter((r) => r.status === "active").map((r) => [r.addon_id, r]),
  );
  const options = (plan?.addon_links || [])
    .filter((l) => l.addon && (l.addon.is_active || active.has(l.addon_id)))
    .map((l) => {
      const row = active.get(l.addon_id);
      active.delete(l.addon_id);
      const price = (field) =>
        Number(
          row ? row[field] : given(l[field]) ? l[field] : l.addon[field],
        ) || 0;
      return {
        addon: l.addon,
        monthly: price("price_monthly"),
        yearly: price("price_yearly"),
        included: Number(l.included_quantity) || 0,
        offered: true,
        running: Boolean(row),
      };
    });
  for (const row of active.values())
    if (row.addon)
      options.push({
        addon: row.addon,
        monthly: Number(row.price_monthly) || 0,
        yearly: Number(row.price_yearly) || 0,
        included: 0,
        offered: false,
        running: true,
      });
  return options;
}

/** Saved add-ons -> what the picker edits: { id: { quantity, ends } }. */
export const pickedAddons = (running = []) =>
  Object.fromEntries(
    running
      .filter((r) => r.status === "active")
      .map((r) => [
        r.addon_id,
        { quantity: String(r.quantity), ends: dateInput(r.ends_at) },
      ]),
  );

/** What the picker edits -> what the server takes. */
export const addonItems = (picked) =>
  Object.entries(picked).map(([addon_id, a]) => ({
    addon_id,
    quantity: Math.max(1, Number.parseInt(a.quantity, 10) || 1),
    ends_at: endOfDay(a.ends),
  }));

/** Drop add-ons the new plan does not offer and the customer does not run. */
export function keepOffered(picked, options) {
  const ids = new Set(options.map((o) => o.addon.id));
  return Object.fromEntries(
    Object.entries(picked).filter(([id]) => ids.has(id)),
  );
}

const SOURCES = {
  company: ["Our company", "muted"],
  plan: ["Plan", "good"],
  addon: ["Add-on", "info"],
  custom: ["Custom", "warn"],
  business: ["Business type", "muted"],
  existing: ["Had before", "muted"],
};

/** The small tag that says why a module is on or off. */
export function sourceTag(access) {
  if (!access) return null;
  if (access.allowed) return SOURCES[access.source] || null;
  if (access.reason === "custom") return ["Taken away", "bad"];
  if (access.reason === "switched_off") return ["Accounting is off", "muted"];
  return null;
}

/**
 * Custom module changes after flipping `key`. Turning a part on needs the
 * modules above it; turning a module off takes its parts with it. Going back
 * to what the plan gives is stored as null, which removes the custom change.
 */
export function flipModule(index, access, standard, changes, key, on) {
  const isOn = (k) =>
    k in changes
      ? (changes[k] ?? standard.has(k))
      : Boolean(access[k]?.allowed);
  const keys = [];
  if (on)
    for (let k = key; k && index.has(k); k = index.get(k).parent) keys.push(k);
  else {
    const down = (k) => {
      keys.push(k);
      for (const child of index.get(k)?.children || []) down(child);
    };
    down(key);
  }
  const next = { ...changes };
  for (const k of keys) {
    if (isOn(k) === on) continue;
    const saved = Boolean(access[k]?.allowed) === on;
    if (saved) delete next[k];
    else next[k] = standard.has(k) === on ? null : on;
  }
  return next;
}

/** A password that is easy to read out on the phone. */
export function makePassword() {
  const letters = "abcdefghjkmnpqrstuvwxyz";
  const digits = "23456789";
  const random = crypto.getRandomValues(new Uint32Array(12));
  const pick = (set, i) => set[random[i] % set.length];
  const part = (from) =>
    [0, 1, 2, 3].map((i) => pick(letters, from + i)).join("");
  const tail = [8, 9, 10, 11].map((i) => pick(digits, i)).join("");
  const first = part(0);
  return `${first[0].toUpperCase()}${first.slice(1)}-${part(4)}-${tail}`;
}
