"use client";

import { useSession } from "next-auth/react";
import { useState } from "react";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { platformRequest } from "@/lib/platform";
import { cn } from "@/lib/utils";
import { inputClass } from "../ui";

export function Field({
  label,
  htmlFor,
  hint,
  required,
  optional,
  className,
  children,
}) {
  return (
    <div className={className}>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <label
          htmlFor={htmlFor}
          className="block text-[12px] font-semibold text-foreground"
        >
          {label}
          {required && (
            <span className="ml-0.5 text-rose-500" aria-hidden="true">
              *
            </span>
          )}
        </label>
        {optional && (
          <span className="text-[10.5px] font-medium text-muted-foreground/80">
            Optional
          </span>
        )}
      </div>
      {children}
      {hint && (
        <p className="mt-1 text-[11.5px] leading-snug text-muted-foreground">
          {hint}
        </p>
      )}
    </div>
  );
}

export const switchClass = "data-[state=checked]:bg-emerald-600";

export function SwitchRow({ id, label, hint, checked, onChange, disabled }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <label htmlFor={id} className="cursor-pointer">
        <span className="block text-[12.5px] font-semibold text-foreground">
          {label}
        </span>
        <span className="block text-[11.5px] text-muted-foreground">
          {hint}
        </span>
      </label>
      <Switch
        id={id}
        checked={checked}
        disabled={disabled}
        onCheckedChange={onChange}
        className={switchClass}
      />
    </div>
  );
}

export function MoneyInput({ className, ...props }) {
  return (
    <div className="relative flex items-center">
      <span className="pointer-events-none absolute left-0 top-0 bottom-0 flex w-10 items-center justify-center rounded-l-lg border-r border-border bg-muted/50 text-[12px] font-semibold text-muted-foreground">
        Rs
      </span>
      <input
        type="number"
        min="0"
        step="any"
        inputMode="decimal"
        className={cn(
          inputClass,
          "h-9.5 pl-12 tabular-nums transition-colors hover:border-foreground/25 dark:bg-[#141518]",
          className,
        )}
        {...props}
      />
    </div>
  );
}

const TAGS = {
  good: "border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  warn: "border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-400",
  info: "border-blue-500/20 bg-blue-500/10 text-blue-700 dark:text-blue-400",
  bad: "border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-400",
  muted: "border-border bg-muted text-muted-foreground",
};

export const Tag = ({ tone = "muted", children }) => (
  <span
    className={cn(
      "inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border px-1.5 py-0.5 text-[10.5px] font-semibold",
      TAGS[tone],
    )}
  >
    {children}
  </span>
);

/** Send a change, show the result, and return the saved record (or null). */
export function useSave() {
  const { data: session } = useSession();
  const [busy, setBusy] = useState(false);
  const save = async (method, path, body, message) => {
    setBusy(true);
    try {
      const res = await platformRequest(session?.accessToken, path, {
        method,
        body,
      });
      toast.success(message || res.message || "Saved");
      return res.data || true;
    } catch (err) {
      toast.error(err.message);
      return null;
    } finally {
      setBusy(false);
    }
  };
  return { save, busy };
}
