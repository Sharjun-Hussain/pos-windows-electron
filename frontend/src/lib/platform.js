import { useSession } from "next-auth/react";
import useSWR from "swr";
import { getAdminBaseDomain } from "@/lib/suiteUrls";

/**
 * Admin dashboard helpers. These only decide what to SHOW; the backend checks
 * every request again (middleware/platformAccess.js).
 */
export const PLATFORM = {
  ACCESS: "platform:access",
  CUSTOMERS: "org:view",
  CUSTOMERS_CREATE: "org:create",
  CUSTOMERS_EDIT: "org:edit",
  PLANS: "plan:view",
  SUPPORT: "platform:support",
  AUDIT: "platform:audit",
  CRM: "crm:view",
};

const roleNames = (session) =>
  (session?.user?.roles || []).map((r) =>
    typeof r === "string" ? r : r?.name,
  );

export const isSuperAdmin = (session) =>
  roleNames(session).includes("Super Admin");

export function canPlatform(session, permission) {
  if (isSuperAdmin(session)) return true;
  if (session?.user?.organization?.is_master !== true) return false;
  if (
    permission === PLATFORM.SUPPORT &&
    roleNames(session).includes("Support Admin")
  )
    return true;
  const held = session?.user?.permissions || [];
  return held.includes(PLATFORM.ACCESS) && held.includes(permission);
}

export const canOpenAdmin = (session) => canPlatform(session, PLATFORM.ACCESS);

export async function platformRequest(
  token,
  path,
  { method = "GET", body } = {},
) {
  const isForm = body instanceof FormData;
  let res;
  try {
    res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        // The browser sets the type itself for a form with files.
        ...(body && !isForm ? { "Content-Type": "application/json" } : {}),
      },
      body: isForm ? body : body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error("Couldn't reach the server. Check your connection.");
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(json.message || "Something went wrong");
    error.status = res.status;
    throw error;
  }
  return json;
}

/** Load a platform endpoint. Pass null as `path` to skip the request. */
export function usePlatform(path, options) {
  const { data: session } = useSession();
  const token = session?.accessToken;
  const { data, error, isLoading, isValidating, mutate } = useSWR(
    token && path ? ["platform", path, session.user?.id] : null,
    () => platformRequest(token, path).then((r) => r.data),
    { revalidateOnFocus: false, shouldRetryOnError: false, ...options },
  );
  return {
    data,
    error,
    loading: isLoading || !token,
    refreshing: isValidating,
    reload: mutate,
  };
}

/** Link from the admin area to one of our own apps, for the current address. */
export function appLink(app, path, host = "", protocol = "https:") {
  const base = getAdminBaseDomain(host);
  if (!base) return path; // same address, e.g. app.codesk.lk/admin
  if (base.startsWith("localhost"))
    return `${protocol}//${app === "erp" ? "" : `${app}.`}${base}${path}`;
  const erpPrefix = base === "codesk.lk" ? "app" : "pos";
  return `https://${app === "erp" ? erpPrefix : app}.${base}${path}`;
}

export const CUSTOMER_STATES = {
  active: { label: "Active", tone: "good" },
  trial: { label: "Trial", tone: "info" },
  expired: { label: "Expired", tone: "bad" },
  suspended: { label: "Suspended", tone: "muted" },
};

export const formatLkr = (n) =>
  `Rs ${Number(n || 0).toLocaleString("en-LK", { maximumFractionDigits: 0 })}`;

export const formatDay = (value) =>
  value
    ? new Date(value).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "No date";

export function daysText(days) {
  if (days === null || days === undefined) return "No end date";
  if (days < 0) return `Ended ${-days} ${days === -1 ? "day" : "days"} ago`;
  if (days === 0) return "Ends today";
  if (days > 3650) return "Lifetime";
  return `${days} ${days === 1 ? "day" : "days"} left`;
}
