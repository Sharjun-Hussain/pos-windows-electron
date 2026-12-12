const DEFAULT_DAYS = 365;

export const SETUP_CHECKLIST_DISMISSED_COOKIE = "store_setup_checklist_dismissed";
export const SETUP_CHECKLIST_MANUAL_COOKIE = "store_setup_checklist_manual";
export const SETUP_CHECKLIST_CELEBRATED_COOKIE = "store_setup_celebrated";

/** Read a preference from cookie or localStorage (required for file:// Electron builds). */
export function getCookie(name) {
  if (typeof window === "undefined") return "";
  try {
    if (typeof document !== "undefined" && document.cookie) {
      const row = document.cookie
        .split("; ")
        .find((item) => item.startsWith(`${name}=`));
      if (row) return decodeURIComponent(row.slice(name.length + 1));
    }
    return window.localStorage.getItem(name) || "";
  } catch {
    return "";
  }
}

/** Save a preference to both localStorage and document.cookie. */
export function setCookie(name, value, opts = {}) {
  if (typeof window === "undefined") return;
  try {
    if (value) {
      window.localStorage.setItem(name, String(value));
    } else {
      window.localStorage.removeItem(name);
    }
  } catch {
    /* ignore */
  }
  try {
    if (typeof document !== "undefined") {
      const days = opts.days ?? DEFAULT_DAYS;
      const encoded = value ? encodeURIComponent(value) : "";
      document.cookie = `${name}=${encoded}; path=/; SameSite=Lax; Max-Age=${
        value ? days * 86400 : 0
      }`;
    }
  } catch {
    /* ignore */
  }
}
