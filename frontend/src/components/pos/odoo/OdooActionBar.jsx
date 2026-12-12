"use client";

import {
  BarChart3,
  Calculator,
  FileText,
  List,
  Package,
  Printer,
  RotateCcw,
  Search,
  ShoppingCart,
  Trash2,
  Zap,
} from "lucide-react";
import { cn } from "@/lib/utils";

// Mirrors the utility sidebar: same actions, same shortcut keys, same accents.
const ACTIONS = [
  {
    key: "holdSale",
    label: "Hold",
    icon: ShoppingCart,
    shortcut: "F3",
    color: "text-amber-500",
    bg: "bg-amber-500/10",
  },
  {
    key: "holdList",
    label: "Held",
    icon: List,
    shortcut: "F4",
    color: "text-blue-500",
    bg: "bg-blue-500/10",
  },
  {
    key: "saleList",
    label: "Sales",
    icon: FileText,
    shortcut: "F7",
    color: "text-emerald-500",
    bg: "bg-emerald-500/10",
  },
  {
    key: "salesReturn",
    label: "Return",
    icon: RotateCcw,
    shortcut: "F8",
    color: "text-red-500",
    bg: "bg-red-500/10",
  },
  {
    key: "checkStock",
    label: "Stock",
    icon: Search,
    shortcut: "F9",
    color: "text-purple-500",
    bg: "bg-purple-500/10",
  },
  {
    key: "openDrawer",
    label: "Drawer",
    icon: Zap,
    shortcut: "F11",
    color: "text-orange-500",
    bg: "bg-orange-500/10",
  },
  {
    key: "printZRead",
    label: "Z-Read",
    icon: Printer,
    color: "text-teal-500",
    bg: "bg-teal-500/10",
  },
  {
    key: "reports",
    label: "Reports",
    icon: BarChart3,
    color: "text-indigo-500",
    bg: "bg-indigo-500/10",
  },
  {
    key: "inventory",
    label: "Products",
    icon: Package,
    color: "text-sky-500",
    bg: "bg-sky-500/10",
  },
  {
    key: "calculator",
    label: "Calc",
    icon: Calculator,
    color: "text-slate-500",
    bg: "bg-slate-500/10",
  },
  {
    key: "clear",
    label: "Clear",
    icon: Trash2,
    color: "text-rose-500",
    bg: "bg-rose-500/10",
    danger: true,
  },
];

/**
 * Horizontal utility strip with the same actions as the main POS sidebar.
 */
export function OdooActionBar({
  onAction,
  cartEmpty = false,
  hasActiveShift = false,
}) {
  return (
    <div className="flex w-full shrink-0 items-stretch divide-x divide-border border-b border-border bg-card">
      {ACTIONS.map((action) => {
        const Icon = action.icon;
        const disabled =
          (action.key === "clear" && cartEmpty) ||
          (action.key === "holdSale" && cartEmpty) ||
          (action.key === "printZRead" && !hasActiveShift);
        const shortcutTitle = action.shortcut ? ` (${action.shortcut})` : "";

        return (
          <button
            key={action.key}
            type="button"
            disabled={disabled}
            onClick={() => onAction?.(action.key)}
            title={`${action.label}${shortcutTitle}`}
            aria-label={`${action.label}${shortcutTitle}`}
            className={cn(
              "group flex min-w-0 flex-1 flex-col items-center justify-start gap-0.5 py-1.5 transition-colors",
              disabled
                ? "cursor-not-allowed opacity-35"
                : action.danger
                  ? "hover:bg-rose-500/10"
                  : "hover:bg-muted/60",
            )}
          >
            <span
              className={cn(
                "flex h-6 w-6 shrink-0 items-center justify-center rounded-md",
                action.bg,
              )}
            >
              <Icon className={cn("h-3.5 w-3.5", action.color)} />
            </span>
            <span className="text-[9px] font-bold uppercase leading-tight tracking-wide text-muted-foreground group-hover:text-foreground">
              {action.label}
            </span>
            {/* Always reserve the shortcut line so every icon sits on the same baseline */}
            <span className="min-h-[10px] text-[8px] font-bold leading-none text-muted-foreground/50">
              {action.shortcut || "\u00A0"}
            </span>
          </button>
        );
      })}
    </div>
  );
}
