/**
 * Custom modules of one customer: true = given, false = taken away,
 * undefined = no custom change, so the plan decides.
 *
 * Shapes in use: ["key"], { modules: ["key"] }, { key: true | false } and
 * { key: { allow, until } }.
 */
export function customModule(raw, key, now = new Date()) {
  if (!raw || typeof raw !== "object") return undefined;
  const list = Array.isArray(raw) ? raw : raw.modules;
  if (Array.isArray(list))
    return list.includes(key) || list.includes("all_features")
      ? true
      : undefined;
  const value = raw[key];
  if (value && typeof value === "object") {
    if (value.until && new Date(value.until) <= now) return undefined;
    return typeof value.allow === "boolean" ? value.allow : undefined;
  }
  return value === undefined || value === null ? undefined : Boolean(value);
}
