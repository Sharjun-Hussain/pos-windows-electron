import React from "react";
import { cn } from "@/lib/utils";

/**
 * Reusable Page Header Component for ERP
 * Provides consistent title, icon badge, and action strip across all views.
 * 
 * Usage:
 * <PageHeader title="Purchase History Report" icon={ShoppingBag} />
 * or with actions:
 * <PageHeader title="Stock Valuation" icon={BarChart} actions={<DataActions ... />} />
 */
export function PageHeader({
  title,
  icon: Icon,
  badge,
  iconColor = "text-emerald-600 dark:text-emerald-400",
  iconBg = "bg-emerald-500/10 dark:bg-emerald-500/20 border-emerald-500/20",
  actions,
  className,
}) {
  return (
    <div className={cn("flex items-center gap-3", className)}>
      {Icon && (
        <div
          className={cn(
            "size-8 rounded-lg flex items-center justify-center border shrink-0",
            iconBg,
            iconColor
          )}
        >
          <Icon className="size-4" />
        </div>
      )}
      <div className="flex items-center gap-2">
        <h1 className="text-lg font-bold tracking-tight text-foreground leading-tight">
          {title}
        </h1>
        {badge}
      </div>
      {actions && (
        <div className="ml-auto flex items-center gap-2">
          {actions}
        </div>
      )}
    </div>
  );
}

export default PageHeader;
