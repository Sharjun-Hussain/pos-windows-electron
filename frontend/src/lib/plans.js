/**
 * Plan and add-on helpers for the admin screens. The module list itself comes
 * from the server (GET /plans/catalog).
 */

export const EVERYTHING = "all_features";
export const NEW_PLAN = 2; // catalog_version of plans made on these screens

export const isOldPlan = (plan) => Number(plan?.catalog_version) < NEW_PLAN;

/** Flat map of every module: key -> { label, parent, children, suite }. */
export function indexCatalog(catalog = []) {
  const map = new Map();
  const walk = (node, suite, parent) => {
    map.set(node.key, {
      key: node.key,
      label: node.label,
      suite: suite.id,
      suiteLabel: suite.label,
      parent,
      children: node.children.map((c) => c.key),
    });
    for (const child of node.children) walk(child, suite, node.key);
  };
  for (const suite of catalog)
    for (const node of suite.modules) walk(node, suite, null);
  return map;
}

export const keysOfSuite = (index, suiteId) =>
  [...index.values()].filter((n) => n.suite === suiteId).map((n) => n.key);

/** Turning a part on needs its module; turning a module off drops its parts. */
export function setKeys(index, selected, keys, on) {
  const next = new Set(selected);
  const drop = (key) => {
    next.delete(key);
    for (const child of index.get(key)?.children || []) drop(child);
  };
  for (const key of keys) {
    if (on) {
      for (let k = key; k && index.has(k); k = index.get(k).parent) next.add(k);
    } else drop(key);
  }
  return next;
}

/** Included modules per group, for the plan cards and the editor summary. */
export function suiteCounts(catalog, features) {
  const all = (features || []).includes(EVERYTHING);
  const index = indexCatalog(catalog);
  const has = new Set(features);
  return (catalog || [])
    .map((suite) => {
      const keys = keysOfSuite(index, suite.id);
      return {
        id: suite.id,
        label: suite.label,
        total: keys.length,
        on: all ? keys.length : keys.filter((k) => has.has(k)).length,
      };
    })
    .filter((s) => s.on > 0);
}

/** How much a yearly price saves against 12 monthly payments, in percent. */
export function yearlySaving(monthly, yearly) {
  const full = Number(monthly) * 12;
  if (!(full > 0) || !(Number(yearly) > 0) || Number(yearly) >= full) return 0;
  return Math.round((1 - Number(yearly) / full) * 100);
}

export const yearlyFor = (monthly, percentOff) =>
  Math.round(Number(monthly || 0) * 12 * (1 - percentOff / 100));

export const limitText = (n, one, many) =>
  Number(n) < 0
    ? `Unlimited ${many}`
    : `${Number(n)} ${Number(n) === 1 ? one : many}`;

export const ADDON_KINDS = {
  modules: { label: "Unlocks modules", hint: "One price, no quantity" },
  users: { label: "Extra users", hint: "Each one adds 1 to the user limit" },
  branches: {
    label: "Extra branches",
    hint: "Each one adds 1 to the branch limit",
  },
  quantity: {
    label: "Sold by quantity",
    hint: "Unlocks modules and is charged per unit",
  },
};
