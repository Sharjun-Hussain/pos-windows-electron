"use client";

import {
  BarChart3,
  Calculator,
  FileText,
  LayoutGrid,
  ListOrdered,
  Package,
  Pause,
  Printer,
  RotateCcw,
  Search,
  Trash2,
  Zap,
} from "lucide-react";
import { cn } from "@/lib/utils";

const ACTIONS = [
  { key: "products", label: "Products", icon: LayoutGrid, active: true },
  { key: "saleList", label: "Orders", icon: FileText },
  { key: "holdList", label: "Held", icon: ListOrdered },
  { key: "holdSale", label: "Hold", icon: Pause },
  { key: "salesReturn", label: "Returns", icon: RotateCcw },
  { key: "checkStock", label: "Stock", icon: Search },
  { key: "inventory", label: "Inventory", icon: Package },
  { key: "openDrawer", label: "Drawer", icon: Zap },
  { key: "printZRead", label: "Z-Read", icon: Printer },
  { key: "reports", label: "Reports", icon: BarChart3 },
  { key: "calculator", label: "Calc", icon: Calculator },
  { key: "clear", label: "Clear", icon: Trash2, danger: true },
];

/**
 * Shopify-style left navigation rail.
 */
export function ShopifyNavRail({
  onAction,
  cartEmpty = false,
  hasActiveShift = false,
}) {
  return (
    <nav className="flex w-[76px] shrink-0 flex-col items-stretch gap-0.5 overflow-y-auto border-r border-border bg-card px-1.5 py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {ACTIONS.map((action) => {
        const Icon = action.icon;
        const disabled =
          (action.key === "clear" && cartEmpty) ||
          (action.key === "holdSale" && cartEmpty) ||
          (action.key === "printZRead" && !hasActiveShift);

        return (
          <button
            key={action.key}
            type="button"
            disabled={disabled}
            onClick={() => onAction?.(action.key)}
            title={action.label}
            aria-label={action.label}
            className={cn(
              "group flex flex-col items-center justify-center gap-1 rounded-xl px-1 py-2.5 transition-colors",
              disabled
                ? "cursor-not-allowed opacity-35"
                : action.active
                  ? "bg-emerald-600/10 text-emerald-700 dark:text-emerald-400"
                  : action.danger
                    ? "text-muted-foreground hover:bg-rose-500/10 hover:text-rose-500"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <Icon className="h-[18px] w-[18px]" />
            <span className="text-[9px] font-bold uppercase leading-none tracking-wide">
              {action.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
