"use client";

import { toast } from "sonner";
import { db, generateClientSaleId } from "@/lib/indexedDB/db";

const SYNC_LOCK_KEY = "pos_offline_sync_lock_v1";
const STALE_SYNCING_MS = 2 * 60 * 1000;
const TAB_LOCK_TTL_MS = 45 * 1000;

/**
 * Retry-After may be delta-seconds ("90") OR an HTTP-date
 * ("Wed, 21 Oct 2026 07:28:00 GMT"). parseInt() of the latter yields NaN which
 * would silently disable the cool-off, so parse both and always return a
 * finite, non-negative number of seconds.
 */
export function parseRetryAfterSeconds(headerValue, fallbackSeconds = 60) {
  if (typeof headerValue !== "string" || !headerValue.trim()) return fallbackSeconds;

  const asSeconds = Number.parseInt(headerValue, 10);
  if (Number.isFinite(asSeconds) && asSeconds >= 0) return asSeconds;

  const asDateMs = Date.parse(headerValue);
  if (Number.isFinite(asDateMs)) {
    return Math.max(0, Math.round((asDateMs - Date.now()) / 1000));
  }

  return fallbackSeconds;
}

let memorySyncPromise = null;
let coolOffUntil = 0;
let lastAuthWarnAt = 0;
const syncListeners = new Set();

function notifyListeners(state) {
  syncListeners.forEach((cb) => {
    try {
      cb(state);
    } catch {
      // Ignore subscriber errors
    }
  });
}

export function subscribeSyncState(listener) {
  syncListeners.add(listener);
  return () => syncListeners.delete(listener);
}

/**
 * Acquire a cross-tab lock when Web Locks API is unavailable so two open tabs
 * on the same browser never upload the same queued sale concurrently.
 */
async function withCrossTabLock(fn) {
  if (typeof navigator !== "undefined" && navigator.locks?.request) {
    return navigator.locks.request("pos-offline-sales-sync", { ifAvailable: true }, async (lock) => {
      if (!lock) return { skipped: true };
      return await fn();
    });
  }

  if (typeof localStorage !== "undefined") {
    const now = Date.now();
    try {
      const existing = JSON.parse(localStorage.getItem(SYNC_LOCK_KEY) || "null");
      if (existing && now - existing.ts < TAB_LOCK_TTL_MS) {
        return { skipped: true };
      }
      localStorage.setItem(SYNC_LOCK_KEY, JSON.stringify({ ts: now }));
    } catch {
      // Ignore storage failures
    }
    try {
      return await fn();
    } finally {
      try {
        localStorage.removeItem(SYNC_LOCK_KEY);
      } catch {
        // Ignore storage failures
      }
    }
  }

  return await fn();
}

/** Recover rows left in 'syncing' if a tab closed mid-request. */
async function recoverStaleSyncingRows() {
  const cutoff = Date.now() - STALE_SYNCING_MS;
  await db.pendingSales
    .where("status")
    .equals("syncing")
    .modify((row) => {
      const touched = row.updatedAt ? new Date(row.updatedAt).getTime() : 0;
      if (!touched || touched < cutoff) {
        row.status = "pending";
      }
    });
}

/**
 * Drain the IndexedDB pendingSales queue in FIFO order.
 * Safe to invoke from any route, provider, or POS component.
 */
export async function syncPendingSalesQueue({ accessToken, silent = false } = {}) {
  if (typeof window === "undefined" || !navigator.onLine || !accessToken) {
    return { synced: 0, failed: 0, skipped: true };
  }

  if (coolOffUntil && Date.now() < coolOffUntil) {
    return { synced: 0, failed: 0, skipped: true };
  }

  if (memorySyncPromise) {
    return memorySyncPromise;
  }

  memorySyncPromise = withCrossTabLock(async () => {
    await recoverStaleSyncingRows();

    const pending = await db.pendingSales
      .where("status")
      .equals("pending")
      .sortBy("createdAt");

    if (pending.length === 0) {
      return { synced: 0, failed: 0, skipped: false };
    }

    notifyListeners({ isSyncing: true, remaining: pending.length });

    let syncedCount = 0;
    let failedCount = 0;

    for (const sale of pending) {
      if (!navigator.onLine) break;

      const clientSaleId =
        sale.client_sale_id || sale.saleData?.client_sale_id || generateClientSaleId();
      const saleTimestamp = sale.createdAt
        ? new Date(sale.createdAt).toISOString()
        : new Date().toISOString();

      // Queued tab/hold settlements replay the ORIGINAL settle request
      // (PUT /sales/:id/settle); everything else replays a create (POST /sales).
      const isSettle = sale.type === "settle" && Boolean(sale.settle_sale_id);
      const targetUrl = isSettle
        ? `${process.env.NEXT_PUBLIC_API_BASE_URL}/sales/${encodeURIComponent(sale.settle_sale_id)}/settle`
        : `${process.env.NEXT_PUBLIC_API_BASE_URL}/sales`;
      const httpMethod = isSettle ? "PUT" : "POST";
      const payload = isSettle
        ? { ...(sale.settleData || {}) }
        : {
            ...(sale.saleData || {}),
            client_sale_id: clientSaleId,
            is_offline_sync: true,
            sale_date: sale.saleData?.sale_date || saleTimestamp,
          };

      await db.pendingSales.update(sale.id, {
        status: "syncing",
        client_sale_id: clientSaleId,
        updatedAt: new Date(),
      });

      try {
        const res = await fetch(targetUrl, {
          method: httpMethod,
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify(payload),
        });

        if (res.status === 429) {
          const retryAfter = parseRetryAfterSeconds(res.headers.get("Retry-After"));
          coolOffUntil = Date.now() + retryAfter * 1000;
          await db.pendingSales.update(sale.id, { status: "pending", updatedAt: new Date() });
          break;
        }

        if (res.status === 401) {
          await db.pendingSales.update(sale.id, { status: "pending", updatedAt: new Date() });
          if (!silent && Date.now() - lastAuthWarnAt > 60000) {
            lastAuthWarnAt = Date.now();
            toast.warning("Session expired. Sign in again to sync pending offline sales.");
          }
          break;
        }

        const result = await res.json().catch(() => ({}));

        if (res.ok && result.status === "success") {
          await db.pendingSales.delete(sale.id);
          syncedCount++;
          notifyListeners({ isSyncing: true, remaining: pending.length - syncedCount });
          // Gentle throttle so we don't burst rate limits on large backlogs
          await new Promise((resolve) => setTimeout(resolve, 250));
          continue;
        }

        // Permanent 4xx validation/business rejection (bad serial, credit limit, missing product).
        // Mark as 'error' so the rest of the queue keeps moving.
        if (res.status >= 400 && res.status < 500 && res.status !== 408) {
          failedCount++;
          await db.pendingSales.update(sale.id, {
            status: "error",
            error: result.message || `Rejected by server (HTTP ${res.status})`,
            retryCount: (sale.retryCount || 0) + 1,
            updatedAt: new Date(),
          });
          continue;
        }

        // 5xx transient server failure — keep in queue as 'pending' and stop for now
        await db.pendingSales.update(sale.id, {
          status: "pending",
          retryCount: (sale.retryCount || 0) + 1,
          updatedAt: new Date(),
        });
        break;
      } catch (err) {
        console.error("Network error during offline sale sync:", err);
        await db.pendingSales.update(sale.id, {
          status: "pending",
          updatedAt: new Date(),
        });
        break;
      }
    }

    if (!silent) {
      if (syncedCount > 0) {
        toast.success(`Synced ${syncedCount} offline ${syncedCount === 1 ? "sale" : "sales"}`);
      }
      if (failedCount > 0) {
        toast.error(`${failedCount} offline ${failedCount === 1 ? "sale needs" : "sales need"} review in Offline Sync Monitor`);
      }
    }

    notifyListeners({ isSyncing: false, remaining: 0 });
    return { synced: syncedCount, failed: failedCount, skipped: false };
  }).finally(() => {
    memorySyncPromise = null;
  });

  return memorySyncPromise;
}

