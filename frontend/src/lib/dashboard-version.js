// Which dashboard a browser opens at `/`. The classic one is the default;
// the new one is opt-in and remembered in a cookie so the server can read it.
import { setCookie } from "@/lib/cookie-prefs";

export const DASHBOARD_VERSION_COOKIE = "dashboard_version";
export const NEW_DASHBOARD_PATH = "/new-dashboard";

/**
 * Switch dashboards with a full page load: a client navigation could replay a
 * cached copy of `/` from before the cookie changed.
 */
export function switchDashboard(version) {
  const isNew = version === "new";
  setCookie(DASHBOARD_VERSION_COOKIE, isNew ? "new" : "");
  const target = isNew ? NEW_DASHBOARD_PATH : "/";
  if (typeof window !== "undefined") {
    const search = window.location.hash.includes("?")
      ? window.location.hash.slice(window.location.hash.indexOf("?"))
      : window.location.search;
    window.location.hash = `#${target}${search || ""}`;
  }
}
