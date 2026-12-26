"use client";

import { useState } from "react";
import { format, parse } from "date-fns";
import { CalendarDays, Clock, X } from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export const TIME_SLOTS = (() => {
  const out = [];
  for (let h = 0; h < 24; h++) {
    for (const m of [0, 30]) {
      out.push(`${String(h).padStart(2, "0")}:${m === 0 ? "00" : "30"}`);
    }
  }
  return out;
})();

export const formatTime12 = (t) => {
  if (!t) return "";
  const parts = String(t).split(":");
  const h = Number(parts[0]);
  const m = Number(parts[1]);
  if (Number.isNaN(h)) return t;
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(Number.isNaN(m) ? 0 : m).padStart(2, "0")} ${suffix}`;
};

const isIsoDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v || "");

export function DatePickerField({ value, onChange, placeholder = "Pick a date" }) {
  const [open, setOpen] = useState(false);
  const valid = isIsoDate(value);
  const selected = valid ? parse(value, "yyyy-MM-dd", new Date()) : undefined;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="flex h-10 w-full items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#121316] px-3 text-sm text-slate-700 dark:text-slate-200 transition-colors hover:border-slate-300 dark:hover:border-slate-600 focus:outline-none focus:border-emerald-500"
        >
          <CalendarDays className="w-4 h-4 shrink-0 text-slate-400" />
          <span
            className={`flex-1 truncate text-left ${value ? "" : "text-slate-400"}`}
          >
            {valid ? format(selected, "MMM d, yyyy") : placeholder}
          </span>
          {valid && (
            <span
              role="button"
              tabIndex={0}
              aria-label="Clear date"
              onClick={(e) => {
                e.stopPropagation();
                onChange("");
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.stopPropagation();
                  onChange("");
                }
              }}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X className="w-3.5 h-3.5" />
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0 z-[300]" align="start">
        <Calendar
          mode="single"
          selected={selected}
          onSelect={(d) => {
            onChange(d ? format(d, "yyyy-MM-dd") : "");
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}

export function TimePickerField({ value, onChange, placeholder = "Select time" }) {
  return (
    <Select
      value={value || "__none"}
      onValueChange={(v) => onChange(v === "__none" ? "" : v)}
    >
      <SelectTrigger className="h-10 w-full rounded-xl border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#121316] text-sm focus:border-emerald-500 [&>svg]:shrink-0">
        <Clock className="w-4 h-4 shrink-0 text-slate-400" />
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent position="popper" className="max-h-56 z-[300]">
        <SelectItem value="__none">No time</SelectItem>
        {TIME_SLOTS.map((t) => (
          <SelectItem key={t} value={t}>
            {formatTime12(t)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
