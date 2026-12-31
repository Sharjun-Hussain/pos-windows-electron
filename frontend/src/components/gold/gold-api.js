"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { getBranchIdClient } from "@/lib/branch-cookie";

const API = process.env.NEXT_PUBLIC_API_BASE_URL;

// Per-organization config probe cache (keyed by org id so switching orgs or
// logging out/in never leaks stale enabled state across tenants).
const goldEnabledCache = new Map();
const goldProbeInFlight = new Map();

/**
 * Shared client for the gold-shop backend (`/api/v1/gold-shop/*`).
 * Every response follows the envelope { status, message, data }.
 */
export function useGoldApi() {
  const { data: session, status } = useSession();
  const token = session?.accessToken;
  const orgId =
    session?.user?.organization?.id || session?.user?.organization_id || null;

  // Active branch from the header switcher first — session.user.branch_id is
  // only the user's default and goes stale after a branch switch, which would
  // post gold transactions to the wrong branch.
  const branchId =
    getBranchIdClient() ||
    session?.user?.branch_id ||
    session?.user?.branches?.[0]?.id ||
    null;

  // Hard refreshes render pages before NextAuth finishes restoring the
  // session; requests fired in that window go out WITHOUT a token (401
  // flash). Components must wait for `ready` before calling request().
  const ready = status === "authenticated" && Boolean(token);

  const request = async (path, { method = "GET", body } = {}) => {
    if (!ready) throw new Error("Gold request blocked: session not ready");
    const isFormData = typeof FormData !== "undefined" && body instanceof FormData;
    const res = await fetch(`${API}/gold-shop${path}`, {
      method,
      headers: {
        ...(isFormData ? {} : { "Content-Type": "application/json" }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: isFormData ? body : body ? JSON.stringify(body) : undefined,
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(json.message || "Gold request failed");
    }
    return json.data;
  };

  const fetchBlob = async (path) => {
    if (!ready) throw new Error("Gold request blocked: session not ready");
    const res = await fetch(`${API}/gold-shop${path}`, {
      method: "GET",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) throw new Error("Unable to load file");
    return res.blob();
  };

  return { request, fetchBlob, branchId, token, orgId, ready, status };
}

/**
 * Is the gold module switched on for this org?
 *
 * Mirrors backend `goldAccess`: capability `gold_trading` (v2 profiles) OR the
 * org's `gold_shop` settings flag (per-tenant opt-in). Capability orgs resolve
 * instantly with no request; capability-less orgs probe GET /gold-shop/config
 * once per org (skipped when the user lacks `gold:view`).
 */
export function useGoldAccess(capabilities, { canView = true } = {}) {
  const capEnabled = Boolean(capabilities?.features?.gold_trading);
  const byPlan = Boolean(capabilities?.access);
  const { request, orgId, ready, status } = useGoldApi();
  const hasCache = Boolean(orgId && goldEnabledCache.has(orgId));
  const [settingsEnabled, setSettingsEnabled] = useState(
    hasCache ? goldEnabledCache.get(orgId) === true : false
  );
  const [resolved, setResolved] = useState(capEnabled || !canView || hasCache);

  useEffect(() => {
    if (capEnabled) {
      setSettingsEnabled(true);
      setResolved(true);
      return;
    }
    // A new plan already gave the full answer, so there is nothing to ask.
    if (!canView || byPlan) {
      setSettingsEnabled(false);
      setResolved(true);
      return;
    }
    if (!orgId || !ready) {
      // Wait for session restoration before concluding disabled.
      setResolved(status === "unauthenticated");
      return;
    }
    if (goldEnabledCache.has(orgId)) {
      setSettingsEnabled(goldEnabledCache.get(orgId) === true);
      setResolved(true);
      return;
    }

    let alive = true;
    setResolved(false);
    if (!goldProbeInFlight.has(orgId)) {
      const promise = request("/config")
        .then((data) => {
          const enabled = Boolean(
            data?.settings?.enabled || data?.enabled_via_capability
          );
          goldEnabledCache.set(orgId, enabled);
          return enabled;
        })
        .catch(() => {
          goldEnabledCache.set(orgId, false);
          return false;
        })
        .finally(() => {
          goldProbeInFlight.delete(orgId);
        });
      goldProbeInFlight.set(orgId, promise);
    }

    goldProbeInFlight.get(orgId).then((enabled) => {
      if (alive) {
        setSettingsEnabled(enabled);
        setResolved(true);
      }
    });

    return () => {
      alive = false;
    };
    // `request` is recreated each render; per-org cache/in-flight deduplicates calls.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [capEnabled, canView, byPlan, orgId, ready, status]);

  return {
    enabled: capEnabled || settingsEnabled,
    checking: !resolved,
  };
}

export function useGoldEnabled(capabilities, options) {
  return useGoldAccess(capabilities, options).enabled;
}

export const formatGrams = (g) => `${Number(g || 0).toFixed(3)} g`;

// ── Sri Lankan Gold Standards: 1 Pavan (பவுன் / Sovereign) = 8.000 g ──────────
export const PAVAN_GRAMS = 8;

export const gramsToPavan = (grams) => (Number(grams) || 0) / PAVAN_GRAMS;

export const pavanToGrams = (pavan) => (Number(pavan) || 0) * PAVAN_GRAMS;

export const formatPavan = (grams, dp = 3) =>
  `${gramsToPavan(grams).toFixed(dp)} Pavan`;

export const formatDualWeight = (grams) =>
  `${Number(grams || 0).toFixed(3)} g · ${gramsToPavan(grams).toFixed(3)} Pavan`;

export const SL_PURITY_PRESETS = [
  { purity: 999, label: "24K" },
  { purity: 916, label: "22K" },
  { purity: 875, label: "21K" },
  { purity: 750, label: "18K" },
  { purity: 585, label: "14K" },
];

export const karatLabel = (purity) => {
  const p = Number(purity);
  if (p >= 995) return "24K";
  if (p >= 910 && p <= 925) return "22K";
  if (p >= 870 && p <= 885) return "21K";
  if (p >= 745 && p <= 760) return "18K";
  if (p >= 580 && p <= 590) return "14K";
  return `${p}`;
};

// Bilingual English + Tamil labels for Sri Lankan gold shops
export const GOLD_LABELS = {
  pavan: "Pavan (பவுன்)",
  wastage: "Wastage (சேதாரம்)",
  making: "Making Charge (கூலி)",
  kalivu: "Loss (கழிவு)",
  melt: "Melting (உருக்கு)",
  credit: "Credit / Pawn (அடகு / கடன்)",
  nic: "NIC No (அடையாள அட்டை)",
};

export const today = () => new Date().toISOString().slice(0, 10);

// Pure preview helpers matching backend/src/domain/gold/math.js
const roundDp = (v, dp) => {
  const f = 10 ** dp;
  return Math.round((Number(v) || 0) * f) / f;
};

export const calcFineWeight = (grossWeight, purity) =>
  roundDp(((Number(grossWeight) || 0) * (Number(purity) || 0)) / 1000, 6);

export const calcValueOfFineGram = (ratePerGram, ratePurity) => {
  const rp = Number(ratePurity);
  if (!rp || rp <= 0) return 0;
  return (1000 * (Number(ratePerGram) || 0)) / rp;
};

export const calcGoldValue = (grossWeight, purity, ratePerGram, ratePurity) => {
  const rp = Number(ratePurity);
  if (!rp || rp <= 0) return 0;
  return roundDp(
    ((Number(grossWeight) || 0) *
      (Number(purity) || 0) *
      (Number(ratePerGram) || 0)) /
      rp,
    2
  );
};

export const fetchOrgList = async (token, path) => {
  if (!token) return [];
  try {
    const res = await fetch(`${API}${path}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return [];
    const j = await res.json();
    const rows =
      j?.data?.customers ||
      j?.data?.suppliers ||
      j?.data?.data ||
      j?.data ||
      [];
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
};

export const printDocumentHtml = (title, html) => {
  const win = window.open("", "_blank", "width=780,height=640");
  if (!win) return;
  win.document.write(
    `<!doctype html><html><head><meta charset="utf-8" /><title>${title}</title>
    <style>
      body { font-family: system-ui, -apple-system, sans-serif; padding: 24px; color: #111; }
      h1 { font-size: 18px; margin: 0 0 4px; }
      .meta { color: #555; font-size: 12px; margin-bottom: 16px; }
      table { width: 100%; border-collapse: collapse; margin-top: 12px; font-size: 13px; }
      th, td { border-bottom: 1px solid #ddd; padding: 6px 8px; text-align: left; }
      th.r, td.r { text-align: right; }
      .summary { margin-top: 16px; margin-left: auto; width: 280px; font-size: 13px; }
      .summary div { display: flex; justify-content: space-between; padding: 4px 0; }
      .summary .total { border-top: 2px solid #111; font-weight: 700; margin-top: 4px; padding-top: 6px; }
      @media print { button { display: none; } }
    </style></head><body>${html}<script>window.onload=()=>window.print();</script></body></html>`
  );
  win.document.close();
};
