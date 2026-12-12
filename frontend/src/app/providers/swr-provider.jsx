"use client";

import { SWRConfig } from "swr";
import { signOut, useAuthStore } from "@/shims/next-auth";

const fetcher = async (url, options = {}) => {
  const { getBranchIdClient } = await import("@/lib/branch-cookie");
  const headers = {
    "Content-Type": "application/json",
    ...options.headers,
  };
  try {
    const token = useAuthStore.getState().accessToken;
    if (token && !headers["Authorization"]) {
      headers["Authorization"] = `Bearer ${token}`;
    }
    const branchId = getBranchIdClient();
    const apiBase =
      (typeof window !== "undefined" && window.api?.getServerUrl
        ? `${window.api.getServerUrl().replace(/\/+$/, "")}/api/v1`
        : "") ||
      process.env.NEXT_PUBLIC_API_BASE_URL ||
      "http://127.0.0.1:5000/api/v1";
    if (branchId && typeof url === "string" && apiBase && url.startsWith(apiBase)) {
      headers["x-branch-id"] = branchId;
    }
  } catch {
    /* ignore */
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeout || 15000);
  let res;
  try {
    res = await fetch(url, {
      ...options,
      headers,
      signal: options.signal || controller.signal,
    });
  } finally {
    clearTimeout(timeout);
  }

  if (!res.ok) {
    if (res.status === 401) {
      const hash = typeof window !== "undefined" ? window.location.hash : "";
      const publicPaths = ["#/login", "#/register", "#/forgot-password", "#/reset-password", "#/verify-token"];
      if (!publicPaths.some((p) => hash.startsWith(p))) {
        signOut();
      }
    }
    const error = new Error("An error occurred while fetching the data.");
    error.info = await res.json().catch(() => null);
    error.status = res.status;
    // Subscription suspension: backend 403s expired/suspended orgs. The 403
    // body carries the signal — feed the store so SubscriptionGate takes over
    // even when /settings/global itself is blocked.
    if (res.status === 403) {
      try {
        const { isSubscriptionBlockedBody, useSubscriptionStore } = await import(
          "@/store/useSubscriptionStore"
        );
        if (isSubscriptionBlockedBody(error.info)) {
          useSubscriptionStore.getState().setBlocked(error.info);
        }
      } catch {
        /* store must never break fetching */
      }
    }
    throw error;
  }

  return res.json();
};

export function SWRProvider({ children }) {
  return (
    <SWRConfig
      value={{
        fetcher,
        revalidateOnFocus: false,
        revalidateOnReconnect: true,
        refreshInterval: 0,
        errorRetryCount: 3,
        dedupingInterval: 10000,
        focusThrottleInterval: 30000,
        keepPreviousData: true,
        shouldRetryOnError: (err) =>
          err?.status === undefined || (err?.status >= 500 && err?.status < 600),
      }}
    >
      {children}
    </SWRConfig>
  );
}
