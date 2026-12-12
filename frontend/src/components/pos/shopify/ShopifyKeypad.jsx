"use client";

import { Check, Delete } from "lucide-react";
import { cn } from "@/lib/utils";

const MODES = [
  { id: "qty", short: "Qty", label: "Quantity", apply: "Set Qty" },
  { id: "disc", short: "% Disc", label: "Discount %", apply: "Set %" },
  { id: "price", short: "Price", label: "Unit price", apply: "Set Price" },
];

const KEY_CLASS =
  "flex h-full min-h-10 items-center justify-center border-r border-b border-border bg-card text-base font-semibold text-foreground transition-colors hover:bg-muted active:bg-muted/80 disabled:cursor-not-allowed disabled:opacity-40";

/**
 * Shopify-style 4x4 numpad + mode column.
 *
 * The parent owns the buffer. The header always shows which cart line is
 * being edited and what the Apply button will change, so the keypad is never
 * ambiguous.
 */
export function ShopifyKeypad({
  buffer = "",
  mode = "qty",
  onMode,
  onDigit,
  onBackspace,
  onClear,
  onApply,
  disabled = false,
  lineLabel = "",
}) {
  const activeMode = MODES.find((m) => m.id === mode) || MODES[0];

  return (
    <div className="flex h-full flex-col">
      {/* Entry display */}
      <div className="border-b border-border bg-muted/30 px-3 py-1">
        <div className="flex items-center justify-between gap-1">
          <span className="truncate text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
            {disabled
              ? "Select an item"
              : `Editing: ${lineLabel || "Selected"}`}
          </span>
          <span className="shrink-0 text-[9px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
            {activeMode.label}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="min-w-0 flex-1 truncate font-mono text-base font-bold tabular-nums text-foreground">
            {buffer || "0"}
          </span>
          <div className="flex items-center gap-1">
            {buffer && (
              <button
                type="button"
                onClick={onClear}
                className="px-1 text-[9px] font-semibold uppercase text-muted-foreground hover:bg-muted"
              >
                Clear
              </button>
            )}
            <button
              type="button"
              onClick={onApply}
              disabled={disabled || !buffer}
              className="flex shrink-0 items-center gap-1 bg-emerald-600 px-2 py-0.5 text-[10px] font-bold uppercase text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Check className="h-3 w-3" />
              {activeMode.apply}
            </button>
          </div>
        </div>
      </div>

      {/* Keys 4x4 grid - seamless borders, zero gaps, zero rounded */}
      <div className="grid flex-1 grid-cols-4 grid-rows-4 border-t border-border">
        <button
          type="button"
          disabled={disabled}
          className={KEY_CLASS}
          onClick={() => onDigit("1")}
        >
          1
        </button>
        <button
          type="button"
          disabled={disabled}
          className={KEY_CLASS}
          onClick={() => onDigit("2")}
        >
          2
        </button>
        <button
          type="button"
          disabled={disabled}
          className={KEY_CLASS}
          onClick={() => onDigit("3")}
        >
          3
        </button>
        <button
          type="button"
          disabled={disabled}
          title="Edit quantity"
          onClick={() => onMode("qty")}
          className={cn(
            KEY_CLASS,
            "text-xs font-bold uppercase",
            mode === "qty"
              ? "bg-emerald-600 text-white hover:bg-emerald-700"
              : "bg-muted/60",
          )}
        >
          Qty
        </button>

        <button
          type="button"
          disabled={disabled}
          className={KEY_CLASS}
          onClick={() => onDigit("4")}
        >
          4
        </button>
        <button
          type="button"
          disabled={disabled}
          className={KEY_CLASS}
          onClick={() => onDigit("5")}
        >
          5
        </button>
        <button
          type="button"
          disabled={disabled}
          className={KEY_CLASS}
          onClick={() => onDigit("6")}
        >
          6
        </button>
        <button
          type="button"
          disabled={disabled}
          title="Edit line discount percentage"
          onClick={() => onMode("disc")}
          className={cn(
            KEY_CLASS,
            "text-xs font-bold uppercase",
            mode === "disc"
              ? "bg-emerald-600 text-white hover:bg-emerald-700"
              : "bg-muted/60",
          )}
        >
          % Disc
        </button>

        <button
          type="button"
          disabled={disabled}
          className={KEY_CLASS}
          onClick={() => onDigit("7")}
        >
          7
        </button>
        <button
          type="button"
          disabled={disabled}
          className={KEY_CLASS}
          onClick={() => onDigit("8")}
        >
          8
        </button>
        <button
          type="button"
          disabled={disabled}
          className={KEY_CLASS}
          onClick={() => onDigit("9")}
        >
          9
        </button>
        <button
          type="button"
          disabled={disabled}
          title="Edit unit price"
          onClick={() => onMode("price")}
          className={cn(
            KEY_CLASS,
            "text-xs font-bold uppercase",
            mode === "price"
              ? "bg-emerald-600 text-white hover:bg-emerald-700"
              : "bg-muted/60",
          )}
        >
          Price
        </button>

        <button
          type="button"
          disabled={disabled}
          className={KEY_CLASS}
          onClick={() => onDigit("00")}
          title="Double zero"
        >
          00
        </button>
        <button
          type="button"
          disabled={disabled}
          className={KEY_CLASS}
          onClick={() => onDigit("0")}
        >
          0
        </button>
        <button
          type="button"
          disabled={disabled}
          className={KEY_CLASS}
          onClick={() => onDigit(".")}
        >
          .
        </button>
        <button
          type="button"
          disabled={disabled}
          className={cn(
            KEY_CLASS,
            "text-muted-foreground hover:text-foreground",
          )}
          onClick={onBackspace}
          aria-label="Backspace"
        >
          <Delete className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}
