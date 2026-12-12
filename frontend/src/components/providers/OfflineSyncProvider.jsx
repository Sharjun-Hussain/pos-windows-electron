"use client";

import { useEffect } from "react";
import { useSession } from "next-auth/react";
import { useSettingsStore } from "@/store/useSettingsStore";
import { syncPendingSalesQueue } from "@/lib/offlineSyncService";

/**
 * Global background sync & offline session persistence.
 * Mounted once in root Providers so queued offline sales still auto-push
 * even when the cashier navigates away from /pos.
 */
export function OfflineSyncProvider() {
  const { data: nextAuthSession } = useSession();
  const localSession = useSettingsStore((s) => s.session);
  const setLocalSession = useSettingsStore((s) => s.setSession);

  // Persist active NextAuth session to localStorage across ALL pages (not only classic POS)
  useEffect(() => {
    if (nextAuthSession?.accessToken) {
      setLocalSession(nextAuthSession);
    }
  }, [nextAuthSession, setLocalSession]);

  const accessToken = nextAuthSession?.accessToken || localSession?.accessToken;

  useEffect(() => {
    if (!accessToken) return;

    const runSync = () => {
      if (typeof navigator !== "undefined" && navigator.onLine) {
        syncPendingSalesQueue({ accessToken });
      }
    };

    const handleOnline = () => runSync();
    const handleVisibility = () => {
      if (document.visibilityState === "visible") runSync();
    };

    window.addEventListener("online", handleOnline);
    document.addEventListener("visibilitychange", handleVisibility);

    // Initial check + periodic retry every 20s while online
    runSync();
    const interval = setInterval(runSync, 20000);

    return () => {
      window.removeEventListener("online", handleOnline);
      document.removeEventListener("visibilitychange", handleVisibility);
      clearInterval(interval);
    };
  }, [accessToken]);

  return null;
}

