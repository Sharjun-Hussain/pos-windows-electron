"use client";

import { ChevronDown } from "lucide-react";
import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import useSWR from "swr";
import { cycleOf } from "@/lib/customers";
import { formatLkr, platformRequest } from "@/lib/platform";
import { cn } from "@/lib/utils";
import { inputClass } from "../ui";

/** Shared crisp height/surface recipe for customer form inputs. */
export const formInputClass = cn(
  inputClass,
  "h-9.5 rounded-lg border-border bg-background text-[13px] transition-colors hover:border-foreground/25 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15 disabled:bg-muted/50 dark:bg-[#141518]",
);

/** Input with optional leading icon. */
export function IconInput({
  icon: Icon,
  className,
  wrapperClassName,
  ...props
}) {
  return (
    <div className={cn("relative", wrapperClassName)}>
      {Icon && (
        <Icon
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground/80"
          aria-hidden="true"
        />
      )}
      <input
        className={cn(formInputClass, Icon && "pl-9.5", className)}
        {...props}
      />
    </div>
  );
}

/** Native select styled cleanly for both light & dark mode with custom chevron. */
export function StyledSelect({
  icon: Icon,
  className,
  wrapperClassName,
  children,
  ...props
}) {
  return (
    <div className={cn("relative", wrapperClassName)}>
      {Icon && (
        <Icon
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground/80"
          aria-hidden="true"
        />
      )}
      <select
        className={cn(
          formInputClass,
          "cursor-pointer appearance-none pr-9",
          Icon && "pl-9.5",
          className,
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden="true"
      />
    </div>
  );
}

/** Pick one of a few. `options` is [{ id, label }]. */
export function Choice({ label, value, options, onChange, className }) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn(
        "inline-flex min-h-9.5 max-w-full flex-wrap items-center gap-0.5 rounded-lg border border-border bg-muted/50 p-0.5",
        className,
      )}
    >
      {options.map((o) => {
        const on = o.id === value;
        return (
          <label
            key={o.id}
            className={cn(
              "inline-flex h-8 cursor-pointer items-center rounded-md px-3 text-[12.5px] font-medium transition-colors has-focus-visible:ring-2 has-focus-visible:ring-emerald-600",
              on
                ? "bg-card font-semibold text-emerald-700 shadow-xs ring-1 ring-border/70 dark:text-emerald-400"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <input
              type="radio"
              name={label}
              value={o.id}
              checked={on}
              onChange={() => onChange(o.id)}
              className="sr-only"
            />
            {o.label}
          </label>
        );
      })}
    </div>
  );
}

/**
 * Ask the server what a plan with these add-ons costs and unlocks, before
 * saving. Waits for a short pause in typing. `body` null asks nothing.
 */
export function usePreview(body, organizationId) {
  const { data: session } = useSession();
  const token = session?.accessToken;
  const key = body ? JSON.stringify(body) : null;
  const [asked, setAsked] = useState(key);
  useEffect(() => {
    const timer = setTimeout(() => setAsked(key), 250);
    return () => clearTimeout(timer);
  }, [key]);
  const path = `/organizations/${organizationId ? `${organizationId}/` : ""}preview`;
  const { data, error, isLoading } = useSWR(
    token && asked ? ["preview", path, asked] : null,
    () =>
      platformRequest(token, path, {
        method: "POST",
        body: JSON.parse(asked),
      }).then((r) => r.data),
    {
      keepPreviousData: true,
      revalidateOnFocus: false,
      shouldRetryOnError: false,
    },
  );
  return {
    data: key ? data : null,
    error,
    waiting: Boolean(key) && (key !== asked || isLoading),
  };
}

/** Every line of what a customer pays, then the total. */
export function Bill({ pricing, waiting, className }) {
  if (!pricing) return null;
  const { per } = cycleOf(pricing.cycle);
  if (pricing.total === null)
    return (
      <p className={cn("text-[12.5px] text-muted-foreground", className)}>
        Lifetime is one agreed amount. Enter it with the payment.
      </p>
    );
  return (
    <div
      className={cn("transition-opacity", waiting && "opacity-60", className)}
      aria-busy={waiting}
    >
      <ul className="space-y-1.5 text-[12.5px]">
        {pricing.lines.map((l) => (
          <li
            key={`${l.type}-${l.code || l.name}-${l.included ? "free" : "paid"}`}
            className="flex justify-between gap-3"
          >
            <span className="min-w-0 text-muted-foreground">
              {l.name}
              {l.quantity > 1 && ` × ${l.quantity}`}
              {l.custom && " (special price)"}
            </span>
            <span className="shrink-0 font-medium text-foreground tabular-nums">
              {l.included ? "Free" : formatLkr(l.amount)}
            </span>
          </li>
        ))}
        {pricing.discount > 0 && (
          <li className="flex justify-between gap-3 text-emerald-700 dark:text-emerald-400">
            <span>Discount</span>
            <span className="font-medium tabular-nums">
              -{formatLkr(pricing.discount)}
            </span>
          </li>
        )}
      </ul>
      <p
        aria-live="polite"
        className="mt-3 flex items-baseline justify-between gap-3 border-t border-border/60 pt-3"
      >
        <span className="text-[12.5px] font-medium text-foreground">Total</span>
        <span className="text-[20px] font-bold tracking-tight text-foreground tabular-nums">
          {formatLkr(pricing.total)}
          <span className="ml-1 text-[12px] font-medium tracking-normal text-muted-foreground">
            {per}
          </span>
        </span>
      </p>
    </div>
  );
}

/** Two short facts side by side in a list. */
export const Fact = ({ label, children }) => (
  <div className="flex justify-between gap-4 py-1.5">
    <dt className="shrink-0 text-muted-foreground">{label}</dt>
    <dd className="min-w-0 break-words text-right font-medium text-foreground">
      {children}
    </dd>
  </div>
);
