"use client";

import { Check } from "lucide-react";
import Link from "next/link";
import { cycleOf, periodPrice } from "@/lib/customers";
import { isOldPlan, limitText } from "@/lib/plans";
import { formatLkr } from "@/lib/platform";
import { cn } from "@/lib/utils";
import { Tag } from "../plans/shared";
import { EmptyState, primaryButton } from "../ui";

/** Plans a customer can be put on: new ones first, never archived ones. */
export const plansToOffer = (plans = [], currentId) =>
  plans
    .filter((p) => (p.is_active && !p.archived_at) || p.id === currentId)
    .sort((a, b) => isOldPlan(a) - isOldPlan(b));

export default function PlanPicker({
  plans,
  value,
  onChange,
  cycle,
  currentId,
}) {
  if (plans.length === 0)
    return (
      <EmptyState
        title="No plans yet"
        description="Make a plan first, then put customers on it."
        action={
          <Link href="/admin/plans/new" className={primaryButton}>
            New plan
          </Link>
        }
      />
    );
  return (
    <div
      role="radiogroup"
      aria-label="Plan"
      className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3"
    >
      {plans.map((p) => {
        const on = p.id === value;
        return (
          <label
            key={p.id}
            className={cn(
              "relative flex cursor-pointer flex-col gap-2 rounded-xl border p-4 transition-all has-focus-visible:ring-2 has-focus-visible:ring-emerald-600",
              on
                ? "border-emerald-500 bg-emerald-500/5 ring-1 ring-emerald-500/20"
                : "border-border bg-background/50 hover:border-foreground/25 hover:bg-card",
            )}
          >
            <input
              type="radio"
              name="plan"
              value={p.id}
              checked={on}
              onChange={() => onChange(p.id)}
              className="sr-only"
            />
            <span className="flex items-start justify-between gap-2">
              <span className="min-w-0 break-words text-[13.5px] font-semibold text-foreground">
                {p.name}
              </span>
              <span className="flex shrink-0 items-center gap-1.5">
                {p.id === currentId && <Tag tone="good">Now</Tag>}
                {isOldPlan(p) && <Tag tone="warn">Old plan</Tag>}
                <span
                  className={cn(
                    "flex size-4.5 items-center justify-center rounded-full border transition-colors",
                    on
                      ? "border-emerald-600 bg-emerald-600 text-white"
                      : "border-border",
                  )}
                >
                  {on && <Check className="size-3 stroke-[3]" />}
                </span>
              </span>
            </span>
            <span className="text-[17px] font-bold leading-none tracking-tight text-foreground tabular-nums">
              {cycle === "Lifetime"
                ? "Agreed amount"
                : formatLkr(
                    periodPrice(p.price_monthly, p.price_yearly, cycle),
                  )}
              {cycle !== "Lifetime" && (
                <span className="ml-1 text-[11.5px] font-medium tracking-normal text-muted-foreground">
                  {cycleOf(cycle).per}
                </span>
              )}
            </span>
            <span className="text-[11.5px] text-muted-foreground">
              {limitText(p.max_users, "user", "users")},{" "}
              {limitText(p.max_branches, "branch", "branches")}
            </span>
          </label>
        );
      })}
    </div>
  );
}
