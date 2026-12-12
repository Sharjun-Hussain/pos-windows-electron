"use client";

import { Check, X } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";

export function Toggle({ on, onChange, ariaLabel }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!on)}
      aria-pressed={on}
      aria-label={ariaLabel}
      className={cn(
        "relative w-10 h-5 rounded-full shrink-0 transition-colors",
        on ? "bg-[#248259]" : "bg-slate-200 dark:bg-slate-700",
      )}
    >
      <span
        className={cn(
          "absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform",
          on && "translate-x-5",
        )}
      />
    </button>
  );
}

export function Block({ title, desc, children, action }) {
  return (
    <section className="bg-white dark:bg-[#1a1b1e] border border-slate-200 dark:border-slate-800 rounded-xl mb-5 overflow-hidden">
      <div className="px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3">
        <div>
          <h3 className="text-[13.5px] font-bold text-slate-900 dark:text-white tracking-tight">
            {title}
          </h3>
          {desc && (
            <p className="text-[12px] text-slate-400 dark:text-slate-500 mt-0.5">
              {desc}
            </p>
          )}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Row({ title, desc, children, last }) {
  return (
    <div
      className={cn(
        "px-4 py-3.5 flex items-center gap-4",
        !last && "border-b border-slate-100 dark:border-slate-800/60",
      )}
    >
      <div className="flex-1 min-w-0">
        <p className="text-[13px] font-semibold text-slate-800 dark:text-slate-200">
          {title}
        </p>
        {desc && (
          <p className="text-[11.5px] text-slate-400 dark:text-slate-500 mt-0.5">
            {desc}
          </p>
        )}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

export function Chip({ label, color, onRemove }) {
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11.5px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
      {color && (
        <span
          className="w-2 h-2 rounded-full shrink-0"
          style={{ backgroundColor: color }}
        />
      )}
      {label}
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          className="text-slate-400 hover:text-rose-500 transition-colors"
        >
          <X className="w-3 h-3" />
        </button>
      )}
    </span>
  );
}

export function Btn({
  children,
  onClick,
  variant = "primary",
  className,
  disabled,
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "px-4 py-2 rounded-lg text-[12.5px] font-[650] transition-colors inline-flex items-center gap-1.5",
        variant === "primary" &&
          "bg-[#248259] hover:bg-[#1e6f4a] text-white disabled:opacity-40",
        variant === "ghost" &&
          "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800",
        variant === "danger" && "bg-rose-600 hover:bg-rose-700 text-white",
        variant === "outline" &&
          "border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800",
        className,
      )}
    >
      {children}
    </button>
  );
}

export function Modal({ open, onClose, title, desc, children, footer, wide }) {
  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v && onClose) onClose(); }}>
      <DialogContent className={cn("bg-white dark:bg-[#1a1b1e] border border-slate-200 dark:border-slate-800", wide ? "sm:max-w-2xl" : "sm:max-w-md")}>
        <DialogHeader>
          <DialogTitle className="text-base font-semibold text-slate-900 dark:text-white">{title}</DialogTitle>
          {desc && <DialogDescription className="text-xs text-slate-500 dark:text-slate-400">{desc}</DialogDescription>}
        </DialogHeader>
        <div className="py-2 text-xs font-medium text-slate-800 dark:text-slate-200">{children}</div>
        {footer && <DialogFooter className="gap-2 sm:gap-0">{footer}</DialogFooter>}
      </DialogContent>
    </Dialog>
  );
}

export function TextField({
  value,
  onChange,
  placeholder,
  type = "text",
  className,
  id,
}) {
  return (
    <Input
      id={id}
      type={type}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className={cn(
        "bg-white dark:bg-[#0f0f11] border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-200 focus-visible:ring-emerald-500",
        className,
      )}
    />
  );
}

export function SelectField({ value, onChange, options, className, id }) {
  const normVal = typeof value === "object" ? value?.value : value;
  const list = (options || []).map((o) =>
    typeof o === "object" ? o : { value: String(o), label: String(o) }
  );

  return (
    <Select value={String(normVal || "")} onValueChange={(val) => onChange(val)}>
      <SelectTrigger
        id={id}
        className={cn(
          "bg-white dark:bg-[#0f0f11] border border-slate-200 dark:border-slate-700 text-[12.5px] font-medium h-9 text-slate-800 dark:text-slate-200",
          className
        )}
      >
        <SelectValue placeholder="Select..." />
      </SelectTrigger>
      <SelectContent>
        {list.map((o) => (
          <SelectItem key={o.value} value={o.value} className="text-[12.5px]">
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function CheckRow({ on, onChange, label }) {
  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        onClick={() => onChange(!on)}
        aria-pressed={on}
        className={cn(
          "w-4.5 h-4.5 w-[18px] h-[18px] rounded border flex items-center justify-center shrink-0 transition-colors",
          on
            ? "bg-[#248259] border-[#248259] text-white"
            : "border-slate-300 dark:border-slate-600",
        )}
      >
        {on && <Check className="w-3 h-3" strokeWidth={3} />}
      </button>
      <span className="text-[12.5px] text-slate-600 dark:text-slate-400">
        {label}
      </span>
    </span>
  );
}

export function useModal() {
  const [open, setOpen] = useState(false);
  return {
    open,
    openModal: () => setOpen(true),
    closeModal: () => setOpen(false),
  };
}
