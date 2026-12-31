"use client";

import axios from "axios";
import { AlertCircle, RefreshCw } from "lucide-react";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

const API = process.env.NEXT_PUBLIC_API_BASE_URL;

export const messageOf = (
  error,
  fallback = "That did not work. Please try again.",
) => error?.response?.data?.message || fallback;

/** Calls the server as the signed-in person. `ready` once there is a token. */
export function useApi() {
  const { data: session } = useSession();
  const held = useRef(session);
  held.current = session;
  const call = useCallback(async (method, path, data, params) => {
    const { accessToken, refreshToken } = held.current || {};
    const res = await axios({
      method,
      url: `${API}${path}`,
      data,
      params,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        // Lets the server tell which of the devices is this one.
        ...(refreshToken ? { "X-Session-Token": refreshToken } : {}),
      },
    });
    return res.data.data;
  }, []);
  return { call, ready: Boolean(session?.accessToken) };
}

/** Loads one part of the page. A part that fails never touches the others. */
export function usePart(path, stamp = 0) {
  const { call, ready } = useApi();
  const [part, setPart] = useState({ data: null, failed: false });
  const load = useCallback(async () => {
    try {
      const data = await call("get", path);
      setPart({ data, failed: false });
    } catch {
      setPart((old) => ({ ...old, failed: !old.data }));
    }
  }, [call, path]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new stamp means "load again"
  useEffect(() => {
    if (ready) load();
  }, [ready, load, stamp]);
  return { ...part, load };
}

const SECTION_TINTS = {
  emerald:
    "bg-emerald-500/10 text-emerald-600 border-emerald-500/20 dark:text-emerald-400",
  blue: "bg-blue-500/10 text-blue-600 border-blue-500/20 dark:text-blue-400",
  amber:
    "bg-amber-500/10 text-amber-600 border-amber-500/20 dark:text-amber-400",
  rose: "bg-rose-500/10 text-rose-600 border-rose-500/20 dark:text-rose-400",
  neutral:
    "bg-gray-100 text-gray-600 border-gray-200 dark:bg-white/[0.05] dark:text-gray-300 dark:border-white/[0.08]",
};

export function Section({
  title,
  note,
  icon: Icon,
  tint = "emerald",
  action,
  footer,
  className,
  bodyClassName,
  children,
}) {
  return (
    <section
      className={cn(
        "overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-white/[0.08] dark:bg-[#1a1b1e]",
        className,
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-gray-100 px-5 py-4 sm:px-6 dark:border-white/[0.06]">
        <div className="flex min-w-0 items-start gap-3">
          {Icon && (
            <span
              className={cn(
                "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border",
                SECTION_TINTS[tint] ?? SECTION_TINTS.emerald,
              )}
            >
              <Icon className="h-4 w-4" />
            </span>
          )}
          <div className="min-w-0">
            <h2 className="text-[14.5px] font-semibold leading-snug tracking-tight text-gray-900 dark:text-gray-100">
              {title}
            </h2>
            {note && (
              <p className="mt-0.5 text-[12px] leading-relaxed text-gray-500 dark:text-gray-400">
                {note}
              </p>
            )}
          </div>
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      <div className={cn("p-5 sm:p-6", bodyClassName)}>{children}</div>
      {footer && (
        <div className="border-t border-gray-100 bg-gray-50/60 px-5 py-3.5 sm:px-6 dark:border-white/[0.06] dark:bg-[#151619]">
          {footer}
        </div>
      )}
    </section>
  );
}

/** A titled block of settings: no box, only a heading and thin lines. */
export function Group({ title, note, action, children }) {
  return (
    <section className="min-w-0">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 border-b border-border pb-4">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold tracking-tight text-foreground">
            {title}
          </h2>
          {note && <p className="mt-1 text-sm text-muted-foreground">{note}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Groups under each other, or side by side on a big screen. */
export const Groups = ({ children }) => (
  <div className="grid items-start gap-x-14 gap-y-12 2xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
    {children}
  </div>
);

/** One setting: what it is on the left, the control on the right. */
export function Row({ label, hint, htmlFor, children }) {
  const Name = htmlFor ? "label" : "p";
  return (
    <div className="grid gap-x-10 gap-y-3 border-b border-border/60 py-5 last:border-b-0 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <div className="min-w-0 sm:pt-2">
        <Name htmlFor={htmlFor} className="text-sm font-medium text-foreground">
          {label}
        </Name>
        {hint && (
          <p
            id={htmlFor && `${htmlFor}-hint`}
            className="mt-1 max-w-[38ch] text-[13px] leading-5 text-muted-foreground"
          >
            {hint}
          </p>
        )}
      </div>
      <div className="flex min-h-10 min-w-0 flex-col justify-center">
        {children}
      </div>
    </div>
  );
}

export const Waiting = ({ rows = 2 }) => (
  <div aria-busy="true" className="space-y-3">
    {Array.from({ length: rows }, (_, i) => (
      <div
        // biome-ignore lint/suspicious/noArrayIndexKey: placeholders never move
        key={i}
        className="h-11 animate-pulse rounded-lg bg-gray-100 dark:bg-white/[0.05]"
      />
    ))}
  </div>
);

export const Failed = ({ onRetry }) => (
  <div
    role="alert"
    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-rose-500/20 bg-rose-500/5 px-4 py-3 text-[13px] text-gray-700 dark:text-gray-300"
  >
    <span className="flex items-center gap-2">
      <AlertCircle className="h-4 w-4 shrink-0 text-rose-500" />
      Could not load this section.
    </span>
    <button
      type="button"
      onClick={onRetry}
      className="inline-flex items-center gap-1.5 rounded-md border border-gray-200 bg-white px-2.5 py-1 text-[12px] font-medium text-gray-700 transition-colors hover:bg-gray-50 dark:border-white/[0.1] dark:bg-white/[0.04] dark:text-gray-200 dark:hover:bg-white/[0.08]"
    >
      <RefreshCw className="h-3 w-3" />
      Try again
    </button>
  </div>
);

export const dateOf = (iso) =>
  new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

export const timeOf = (iso) =>
  new Date(iso).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });

export const agoOf = (iso) => {
  const minutes = Math.floor((Date.now() - new Date(iso)) / 60000);
  if (minutes < 2) return "just now";
  if (minutes < 60) return `${minutes} minutes ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return hours === 1 ? "1 hour ago" : `${hours} hours ago`;
  return dateOf(iso);
};

/** ", from 112.134.0.1", or the plain words when it was this very computer. */
export const fromOf = (ip) => {
  if (!ip) return "";
  return /^(::1|127\.|::ffff:127\.)/.test(ip)
    ? ", from this computer"
    : `, from ${ip}`;
};
