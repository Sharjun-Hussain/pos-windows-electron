"use client";

import { cn } from "@/lib/utils";
import { Field, MoneyInput } from "../plans/shared";
import { formInputClass } from "./shared";

export const BLANK_PRICE = {
  custom_price_monthly: "",
  custom_price_yearly: "",
  discount_percent: "",
};

const num = (v) =>
  v === null || v === undefined || v === "" ? "" : String(Number(v));

export const savedPrice = (org) => ({
  custom_price_monthly: num(org?.custom_price_monthly),
  custom_price_yearly: num(org?.custom_price_yearly),
  discount_percent: Number(org?.discount_percent)
    ? num(org.discount_percent)
    : "",
});

/** A price agreed with this customer only. */
export default function PriceFields({ value, onChange, plan, disabled }) {
  const normal = (v) => (Number(v) > 0 ? `${num(v)} (normal)` : "");
  return (
    <div className="grid gap-3.5 sm:grid-cols-3">
      <Field label="Plan price / month" htmlFor="pr-month" optional>
        <MoneyInput
          id="pr-month"
          disabled={disabled}
          value={value.custom_price_monthly}
          onChange={(e) => onChange({ custom_price_monthly: e.target.value })}
          placeholder={normal(plan?.price_monthly)}
        />
      </Field>
      <Field label="Plan price / year" htmlFor="pr-year" optional>
        <MoneyInput
          id="pr-year"
          disabled={disabled}
          value={value.custom_price_yearly}
          onChange={(e) => onChange({ custom_price_yearly: e.target.value })}
          placeholder={normal(plan?.price_yearly)}
        />
      </Field>
      <Field label="Discount on everything" htmlFor="pr-off" optional>
        <div className="relative flex items-center">
          <input
            id="pr-off"
            type="number"
            min="0"
            max="100"
            step="any"
            disabled={disabled}
            value={value.discount_percent}
            onChange={(e) => onChange({ discount_percent: e.target.value })}
            placeholder="0"
            className={cn(formInputClass, "pr-11 tabular-nums")}
          />
          <span className="pointer-events-none absolute right-0 top-0 bottom-0 flex w-9 items-center justify-center rounded-r-lg border-l border-border bg-muted/50 text-[12px] font-semibold text-muted-foreground">
            %
          </span>
        </div>
      </Field>
    </div>
  );
}
