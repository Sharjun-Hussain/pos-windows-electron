import { create } from "zustand";

// Tracks backend subscription suspension. The API itself 403s expired /
// suspended orgs (reason ORGANIZATION_SUSPENDED + subscription_status in the
// body), which also blocks /settings/global — so the gate cannot rely on the
// business payload alone. Interceptors feed this store; SubscriptionGate reads it.
const TERMINAL_STATUSES = ["Expired", "Suspended"];

export function isSubscriptionBlockedBody(data) {
  if (!data || typeof data !== "object") return false;
  if (data.reason === "ORGANIZATION_SUSPENDED") return true;
  if (TERMINAL_STATUSES.includes(data.subscription_status)) return true;
  return false;
}

export const useSubscriptionStore = create((set, get) => ({
  blocked: null, // { status, expiryDate, message } | null

  // Idempotent: identical repeat 403s (polling, retries) must not re-render.
  // NOTE: backend envelopes errors as { status: 'error', ... }, so the real
  // state must come from `subscription_status` — never the envelope `status`.
  setBlocked: (info) => {
    const raw = info?.subscription_status || info?.status;
    const next = {
      status: TERMINAL_STATUSES.includes(raw) ? raw : "Expired",
      expiryDate: info?.expiryDate || info?.expiry_date || null,
      message: info?.message || null,
    };
    const prev = get().blocked;
    if (prev && prev.status === next.status && prev.expiryDate === next.expiryDate) return;
    set({ blocked: next });
  },

  clearBlocked: () => set({ blocked: null }),
}));
