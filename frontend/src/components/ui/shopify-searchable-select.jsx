"use client";

import { useState, useMemo } from "react";
import { cn } from "@/lib/utils";
import {
  Popover, PopoverContent, PopoverTrigger,
} from "@/components/ui/popover";
import { Search, X, Check, ChevronsUpDown } from "lucide-react";

// ── Authentic Shopify Polaris Searchable Select ───────────────
// Shared Polaris-style searchable dropdown used across product forms.
// options: [{ id, name?, short_name? }]
export function ShopifySearchableSelect({
  value,
  onChange,
  options = [],
  placeholder = "Select...",
  searchPlaceholder = "Search...",
  clearable = true,
  disabled = false,
  action = null,
  className = "",
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  const selectedItem = useMemo(() => {
    return options.find((opt) => String(opt.id) === String(value));
  }, [options, value]);

  const filteredOptions = useMemo(() => {
    if (!search.trim()) return options;
    const q = search.toLowerCase();
    return options.filter((opt) => {
      const name = String(opt.name || opt.short_name || "").toLowerCase();
      return name.includes(q);
    });
  }, [options, search]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          disabled={disabled}
          className={cn(
            "w-full h-9 px-3 rounded-lg border text-[13px] text-left transition-all flex items-center justify-between gap-2 outline-none",
            "bg-white dark:bg-[#222428] border-[#c9cccf] dark:border-[#383a40]",
            "hover:border-[#8c9196] dark:hover:border-[#6b7280]",
            "focus:border-[#005bd3] dark:focus:border-[#4790fd] focus:ring-1 focus:ring-[#005bd3]",
            disabled && "opacity-60 cursor-not-allowed",
            className
          )}
        >
          <span className={cn("truncate", !selectedItem && "text-[#8c9196] dark:text-[#9ca3af]")}>
            {selectedItem ? (selectedItem.name || selectedItem.short_name) : placeholder}
          </span>
          <ChevronsUpDown className="size-4 shrink-0 text-[#616161] dark:text-[#9ca3af]" />
        </button>
      </PopoverTrigger>

      <PopoverContent
        align="start"
        className="w-[280px] sm:w-[320px] p-0 rounded-xl border border-[#dcdfe3] dark:border-[#2e3035] bg-white dark:bg-[#1a1b1e] shadow-xl overflow-hidden font-sans z-50"
      >
        {/* Search header */}
        <div className="p-2 border-b border-[#f1f2f4] dark:border-[#2e3035]">
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 size-3.5 text-[#8c9196] dark:text-[#9ca3af]" />
            <input
              type="text"
              autoFocus
              placeholder={searchPlaceholder}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full h-8 pl-8 pr-7 text-[12.5px] rounded-md bg-[#f7f7f8] dark:bg-[#222428] text-[#1a1a1a] dark:text-[#f3f4f6] placeholder-[#8c9196] outline-none border border-transparent focus:border-[#005bd3] dark:focus:border-[#4790fd] transition-colors"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute right-2 top-2 p-0.5 text-[#8c9196] hover:text-[#1a1a1a] dark:hover:text-[#f3f4f6]"
              >
                <X className="size-3" />
              </button>
            )}
          </div>
        </div>

        {/* Options list */}
        <div className="max-h-[220px] overflow-y-auto p-1 space-y-0.5">
          {clearable && value && (
            <button
              type="button"
              onClick={() => {
                onChange("");
                setOpen(false);
                setSearch("");
              }}
              className="w-full px-2.5 py-1.5 rounded-md text-[12px] font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center gap-2 transition-colors text-left"
            >
              <X className="size-3.5" />
              <span>Clear selection</span>
            </button>
          )}

          {filteredOptions.length > 0 ? (
            filteredOptions.map((opt) => {
              const isSelected = String(opt.id) === String(value);
              const label = opt.name || opt.short_name;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    onChange(opt.id);
                    setOpen(false);
                    setSearch("");
                  }}
                  className={cn(
                    "w-full px-2.5 py-2 rounded-md text-[13px] text-left transition-colors flex items-center justify-between gap-2",
                    isSelected
                      ? "bg-blue-50 dark:bg-blue-950/50 text-[#005bd3] dark:text-[#4790fd] font-medium"
                      : "text-[#303030] dark:text-[#f3f4f6] hover:bg-[#f7f7f8] dark:hover:bg-[#25272c]"
                  )}
                >
                  <span className="truncate">{label}</span>
                  {isSelected && <Check className="size-4 shrink-0 text-[#005bd3] dark:text-[#4790fd]" />}
                </button>
              );
            })
          ) : (
            <div className="py-6 text-center text-[12px] text-[#8c9196] dark:text-[#9ca3af]">
              {search ? `No results for "${search}"` : "No options available"}
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
