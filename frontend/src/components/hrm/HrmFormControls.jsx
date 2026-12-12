"use client";

import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/* ── Standard HRM Material-UI Outlined Form Controls ──
   Used across all HRM modules for unified visual consistency.
   Floating outlined badge label over rounded-xl border. ── */

export function FormField({
  label,
  required = false,
  hint,
  children,
  className,
}) {
  return (
    <div className={cn("relative group flex flex-col min-w-0 pt-2", className)}>
      {label && (
        <label className="absolute top-0.5 left-2.5 px-1.5 bg-card text-[11px] font-semibold text-muted-foreground group-focus-within:text-emerald-600 dark:group-focus-within:text-emerald-400 group-hover:text-foreground transition-colors pointer-events-none select-none z-10 flex items-center gap-0.5">
          <span>{label}</span>
          {required && (
            <span className="text-rose-500 font-bold ml-0.5">*</span>
          )}
        </label>
      )}
      <div className="relative">{children}</div>
      {hint && (
        <span className="text-[10px] text-muted-foreground px-1 mt-0.5">
          {hint}
        </span>
      )}
    </div>
  );
}

export const inputBaseClass =
  "w-full h-10 px-3 rounded-lg border border-input bg-background text-[13px] font-medium text-foreground placeholder:text-muted-foreground/60 transition-all outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 hover:border-input/80 shadow-xs";

export function FormInput({
  value,
  placeholder,
  onChange,
  type = "text",
  disabled = false,
  icon: Icon,
  rightElement,
  dir,
  className,
}) {
  return (
    <div className="relative flex items-center">
      {Icon && (
        <span className="absolute left-3 text-muted-foreground pointer-events-none group-focus-within:text-emerald-600 dark:group-focus-within:text-emerald-400 transition-colors">
          <Icon className="size-4" />
        </span>
      )}
      <input
        type={type}
        dir={dir}
        value={value ?? ""}
        placeholder={placeholder || ""}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className={cn(
          "w-full h-10 px-3 rounded-lg border border-input bg-background text-[13px] font-medium text-foreground placeholder:text-muted-foreground/60 transition-all outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 hover:border-input/80 shadow-xs",
          Icon && "pl-9",
          rightElement && "pr-9",
          disabled &&
            "bg-muted/60 cursor-not-allowed opacity-75 border-dashed",
          className,
        )}
      />
      {rightElement && (
        <span className="absolute right-3 text-muted-foreground">{rightElement}</span>
      )}
    </div>
  );
}

export function FormSelect({
  value,
  onChange,
  options = [],
  placeholder = "Select an option",
  disabled = false,
  icon: Icon,
  className,
  children,
}) {
  return (
    <div className="relative flex items-center">
      {Icon && (
        <span className="absolute left-3 text-muted-foreground pointer-events-none group-focus-within:text-emerald-600 dark:group-focus-within:text-emerald-400 transition-colors">
          <Icon className="size-4" />
        </span>
      )}
      <select
        value={value ?? ""}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className={cn(
          "w-full h-10 px-3 rounded-lg border border-input bg-background text-[13px] font-medium text-foreground transition-all outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 hover:border-input/80 shadow-xs appearance-none pr-9 cursor-pointer",
          Icon && "pl-9",
          disabled &&
            "bg-muted/60 cursor-not-allowed opacity-75 border-dashed",
          className,
        )}
      >
        {children ? (
          children
        ) : (
          <>
            {placeholder ? (
              <option value="" className="text-muted-foreground bg-background">
                {placeholder}
              </option>
            ) : null}
            {options.map((o) => (
              <option
                key={o.v ?? o.id ?? o.value}
                value={o.v ?? o.id ?? o.value}
                className="text-foreground bg-card"
              >
                {o.l ?? o.label ?? o.name ?? o.title}
              </option>
            ))}
          </>
        )}
      </select>
      <ChevronDown className="absolute right-3 size-4 text-muted-foreground pointer-events-none group-focus-within:text-emerald-500 group-focus-within:rotate-180 transition-transform duration-200" />
    </div>
  );
}

export function FormTextarea({
  value,
  placeholder,
  onChange,
  rows = 3,
  dir = "ltr",
  className,
}) {
  return (
    <textarea
      value={value ?? ""}
      placeholder={placeholder || ""}
      dir={dir}
      rows={rows}
      onChange={(e) => onChange(e.target.value)}
      className={cn(
        "w-full p-3 rounded-lg border border-input bg-background text-[13px] font-medium text-foreground placeholder:text-muted-foreground/60 transition-all outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 hover:border-input/80 shadow-xs resize-y",
        className,
      )}
    />
  );
}

export function FormCheckbox({ checked, onChange, label, description }) {
  return (
    <label className="flex items-center gap-2.5 cursor-pointer group select-none py-1">
      <input
        type="checkbox"
        checked={!!checked}
        onChange={(e) => onChange(e.target.checked)}
        className="size-4 rounded border-input text-emerald-600 focus:ring-emerald-500/20 cursor-pointer accent-emerald-600 shrink-0"
      />
      <div className="flex flex-col">
        <span className="text-xs font-semibold text-foreground group-hover:text-emerald-600 transition-colors">
          {label}
        </span>
        {description && (
          <span className="text-[10.5px] text-muted-foreground">{description}</span>
        )}
      </div>
    </label>
  );
}

/* ── Standard HRM Filter Dropdown Control ──
   Used across all HRM filter bars for unified, elevated filter selects. ── */

export function FilterSelect({
  value,
  onChange,
  options = [],
  placeholder = "Select filter",
  icon: Icon,
  className,
  selectClassName,
  children,
}) {
  return (
    <div className={cn("relative flex items-center group", className)}>
      {Icon && (
        <span className="absolute left-3 pointer-events-none transition-colors z-10 text-muted-foreground group-hover:text-foreground">
          <Icon className="size-3.5" />
        </span>
      )}

      <select
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value)}
        className={cn(
          "w-full h-9 rounded-lg border border-input bg-background text-foreground text-xs font-medium transition-all outline-none appearance-none cursor-pointer pr-8 shadow-xs hover:bg-muted/50 focus:border-ring focus:ring-1 focus:ring-ring",
          Icon ? "pl-8.5" : "pl-3",
          selectClassName,
        )}
      >
        {children ? (
          children
        ) : (
          <>
            {placeholder ? (
              <option
                value=""
                className="text-muted-foreground bg-background"
              >
                {placeholder}
              </option>
            ) : null}
            {options.map((o) => (
              <option
                key={o.v ?? o.id ?? o.value}
                value={o.v ?? o.id ?? o.value}
                className="text-foreground bg-background"
              >
                {o.l ?? o.label ?? o.name ?? o.title}
              </option>
            ))}
          </>
        )}
      </select>

      <div className="absolute right-2.5 flex items-center pointer-events-none">
        <ChevronDown className="size-3.5 transition-transform duration-200 group-focus-within:rotate-180 text-muted-foreground group-hover:text-foreground" />
      </div>
    </div>
  );
}
