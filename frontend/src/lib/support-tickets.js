import api from "@/lib/axios";
import { canPlatform, PLATFORM } from "@/lib/platform";

export const SUPPORT_TICKET_CATEGORIES = [
  { id: "bug", label: "Bug / Something broken" },
  { id: "pos", label: "Sales & POS" },
  { id: "inventory", label: "Inventory" },
  { id: "accounting", label: "Accounting" },
  { id: "users", label: "Users & permissions" },
  { id: "performance", label: "Slow / performance" },
  { id: "feature_request", label: "Feature request" },
  { id: "other", label: "Other" },
];

export const SUPPORT_TICKET_PRIORITIES = [
  { id: "low", label: "Low" },
  { id: "medium", label: "Medium" },
  { id: "high", label: "High" },
  { id: "urgent", label: "Urgent" },
];

export const SUPPORT_TICKET_STATUSES = {
  open: {
    label: "Open",
    className:
      "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20",
  },
  in_progress: {
    label: "In progress",
    className:
      "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20",
  },
  waiting_customer: {
    label: "Waiting on you",
    className:
      "bg-violet-500/10 text-violet-600 dark:text-violet-400 border-violet-500/20",
  },
  resolved: {
    label: "Resolved",
    className:
      "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
  },
  closed: {
    label: "Closed",
    className:
      "bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20",
  },
};

function authHeaders(session) {
  const token = session?.accessToken || session?.user?.accessToken;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

/** Backend serves files at /uploads — strip /api/v1 from the API base URL. */
export function supportFileUrl(path) {
  if (!path) return "";
  if (/^https?:\/\//i.test(path)) return path;
  const base = (
    process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:5000/api/v1"
  ).replace(/\/api\/v1\/?$/, "");
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

export async function listSupportTickets(session) {
  const res = await api.get("/support", { headers: authHeaders(session) });
  return res.data?.data || [];
}

/** Master / Super Admin cross-org inbox. */
export async function listAllSupportTickets(session, { status } = {}) {
  const res = await api.get("/support/all", {
    headers: authHeaders(session),
    params: status && status !== "all" ? { status } : {},
  });
  return res.data?.data || [];
}

export async function updateSupportTicket(session, id, patch) {
  const res = await api.patch(`/support/${id}`, patch, {
    headers: authHeaders(session),
  });
  return res.data?.data;
}

/** Frontend mirror of the backend isSupportStaff check. */
export function isSupportStaffViewer(session) {
  return canPlatform(session, PLATFORM.SUPPORT);
}

/**
 * Who may open the staff-only support console (support.inzeedo.lk):
 * Super Admins, admin team members whose role includes support, and the older
 * "Support Admin" role. They must belong to the master organization.
 */
export function hasSupportConsoleAccess(session) {
  return canPlatform(session, PLATFORM.SUPPORT);
}

export async function getSupportTicket(session, id) {
  const res = await api.get(`/support/${id}`, {
    headers: authHeaders(session),
  });
  return res.data?.data;
}

export async function createSupportTicket(
  session,
  { title, description, category, priority, pageUrl, files },
) {
  const form = new FormData();
  form.append("title", title);
  if (description) form.append("description", description);
  if (category) form.append("category", category);
  if (priority) form.append("priority", priority);
  if (pageUrl) form.append("page_url", pageUrl);
  (files || []).slice(0, 5).forEach((f) => {
    form.append("screenshots", f);
  });
  const res = await api.post("/support", form, {
    headers: { ...authHeaders(session), "Content-Type": "multipart/form-data" },
  });
  return res.data?.data;
}

export async function replySupportTicket(session, id, { message, files }) {
  const form = new FormData();
  if (message) form.append("message", message);
  (files || []).slice(0, 5).forEach((f) => {
    form.append("screenshots", f);
  });
  const res = await api.post(`/support/${id}/messages`, form, {
    headers: { ...authHeaders(session), "Content-Type": "multipart/form-data" },
  });
  return res.data?.data;
}

/** Ask other parts of the app (footer, help page) to open the widget. */
export function openSupportWidget(prefill) {
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent("open-support-chat", { detail: prefill || {} }),
    );
  }
}
