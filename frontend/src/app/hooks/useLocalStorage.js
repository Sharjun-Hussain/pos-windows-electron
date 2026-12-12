"use client";

import { useEffect, useState } from "react";

// Lightweight persisted state for frontend-only pages.
// Falls back to `initial` and stores on `key` in localStorage.
export function useLocalStorage(key, initial) {
  const [value, setValue] = useState(() => {
    if (typeof window === "undefined") return initial;
    try {
      const raw = window.localStorage.getItem(key);
      if (raw != null) return JSON.parse(raw);
    } catch (_e) {
      /* ignore corrupted storage */
    }
    return initial;
  });

  useEffect(() => {
    try {
      if (value === undefined) window.localStorage.removeItem(key);
      else window.localStorage.setItem(key, JSON.stringify(value));
    } catch (_e) {
      /* storage full / unavailable — ignore */
    }
  }, [key, value]);

  return [value, setValue];
}
