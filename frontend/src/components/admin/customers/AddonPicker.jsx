"use client";

import { Minus, PackagePlus, Plus } from "lucide-react";
import { useId } from "react";
import { Switch } from "@/components/ui/switch";
import { cycleOf, dateInput, periodPrice } from "@/lib/customers";
import { formatLkr } from "@/lib/platform";
import { cn } from "@/lib/utils";
import { switchClass, Tag } from "../plans/shared";
import { EmptyState, inputClass } from "../ui";

function Quantity({ label, value, max, disabled, onChange }) {
  const n = Math.max(1, Number.parseInt(value, 10) || 1);
  const set = (next) => onChange(String(Math.min(max, Math.max(1, next))));
  const step =
    "flex size-8 cursor-pointer items-center justify-center text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 disabled:cursor-default disabled:opacity-40";
  return (
    <span className="inline-flex items-center rounded-lg border border-border bg-background">
      <button
        type="button"
        aria-label={`Fewer: ${label}`}
        disabled={disabled || n <= 1}
        onClick={() => set(n - 1)}
        className={step}
      >
        <Minus className="size-3.5" />
      </button>
      <input
        type="number"
        min="1"
        max={max}
        step="1"
        required
        aria-label={`How many: ${label}`}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className="h-8 w-11 bg-transparent text-center text-[13px] font-semibold text-foreground tabular-nums [appearance:textfield] focus:outline-none [&::-webkit-inner-spin-button]:appearance-none"
      />
      <button
        type="button"
        aria-label={`More: ${label}`}
        disabled={disabled || n >= max}
        onClick={() => set(n + 1)}
        className={step}
      >
        <Plus className="size-3.5" />
      </button>
    </span>
  );
}

/**
 * Add-ons for one customer. `options` comes from addonOptions(), `value` is
 * { addonId: { quantity, ends } }. `included` is what the plan unlocks, so an
 * add-on that would sell the same thing twice can say so.
 */
export default function AddonPicker({
  options,
  value,
  onChange,
  cycle,
  included = [],
  disabled,
}) {
  const uid = useId();
  if (options.length === 0)
    return (
      <EmptyState
        icon={PackagePlus}
        title="This plan offers no add-ons"
        description="Switch some on in the plan, and they show here."
      />
    );
  const has = new Set(included);
  return (
    <ul className="divide-y divide-border/50">
      {options.map(({ addon, monthly, yearly, included: free, offered }) => {
        const picked = value[addon.id];
        const id = `${uid}-${addon.id}`;
        const counted = addon.kind !== "modules";
        const set = (patch) =>
          onChange({ ...value, [addon.id]: { ...picked, ...patch } });
        const twice =
          addon.kind === "modules" &&
          addon.grants?.length > 0 &&
          addon.grants.every((k) => has.has(k));
        return (
          <li key={addon.id} className="px-4 py-3">
            <div className="flex items-center justify-between gap-4">
              <label htmlFor={id} className="min-w-0 cursor-pointer">
                <span className="flex flex-wrap items-center gap-1.5 text-[13px] font-semibold text-foreground">
                  {addon.name}
                  {free > 0 && <Tag tone="good">{free} free</Tag>}
                  {!offered && <Tag>Not sold on this plan</Tag>}
                  {twice && <Tag tone="warn">Already in the plan</Tag>}
                </span>
                <span className="block text-[11.5px] text-muted-foreground">
                  {cycle === "Lifetime"
                    ? "Part of the agreed amount"
                    : `${formatLkr(periodPrice(monthly, yearly, cycle))} ${cycleOf(cycle).per}${counted ? ` per ${addon.unit_label || "unit"}` : ""}`}
                </span>
              </label>
              <Switch
                id={id}
                checked={Boolean(picked)}
                disabled={disabled}
                onCheckedChange={(on) => {
                  const { [addon.id]: _, ...rest } = value;
                  onChange(
                    on
                      ? { ...rest, [addon.id]: { quantity: "1", ends: "" } }
                      : rest,
                  );
                }}
                className={switchClass}
              />
            </div>
            {picked && (
              <div className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-2">
                {counted && (
                  <Quantity
                    label={addon.name}
                    value={picked.quantity}
                    max={addon.max_quantity || 10000}
                    disabled={disabled}
                    onChange={(quantity) => set({ quantity })}
                  />
                )}
                <label className="flex items-center gap-2 text-[11.5px] text-muted-foreground">
                  Ends on
                  <input
                    type="date"
                    value={picked.ends}
                    min={dateInput(new Date())}
                    disabled={disabled}
                    onChange={(e) => set({ ends: e.target.value })}
                    className={cn(inputClass, "h-8 w-36 text-[12px]")}
                  />
                  {!picked.ends && <span>never</span>}
                </label>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
