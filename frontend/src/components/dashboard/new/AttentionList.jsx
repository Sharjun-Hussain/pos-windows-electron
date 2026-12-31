"use client";

import {
  CalendarClock,
  Check,
  ChevronRight,
  Package,
  ReceiptText,
} from "lucide-react";
import Link from "next/link";
import { Skeleton } from "@/components/ui/skeleton";
import { useDashboardSummary } from "@/hooks/useDashboardSummary";
import { useTranslation } from "@/hooks/useTranslation";
import { cn } from "@/lib/utils";
import DashboardCard from "./DashboardCard";

const TONES = {
  critical: "bg-rose-500/10 text-rose-700 dark:text-rose-400",
  warning: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
  clear: "bg-muted text-muted-foreground",
};

/** Things the owner has to act on. Colour appears only when a count is above zero. */
export default function AttentionList({
  settings = {},
  className,
  ...preload
}) {
  const { t } = useTranslation();
  const { data, isLoading } = useDashboardSummary(preload);

  const items = [
    {
      id: "stats-expiring",
      settingKey: "showWidgetExpiring",
      name: t("dashboard.expiring_soon"),
      detail: t("dashboard.expiring_detail"),
      count: data?.expiringCount?.value,
      tone: "critical",
      icon: CalendarClock,
      url: "/inventory-insights#expiration-watchlist",
    },
    {
      id: "stats-invoices",
      settingKey: "showWidgetInvoices",
      name: t("dashboard.due_sales"),
      detail: t("dashboard.not_fully_paid"),
      count: data?.dueSales?.value,
      tone: "warning",
      icon: ReceiptText,
      url: "/sales?payment_status=due&source=all&period=all",
    },
    {
      id: "stats-inventory",
      settingKey: "showWidgetLowStock",
      name: t("dashboard.low_stock"),
      detail: t("dashboard.low_stock_detail"),
      count: data?.lowStockCount?.value,
      tone: "warning",
      icon: Package,
      url: "/inventory-insights",
    },
  ].filter((item) => settings[item.settingKey] ?? true);

  if (items.length === 0) return null;

  return (
    <DashboardCard
      title={t("dashboard.needs_attention")}
      description={t("dashboard.needs_attention_desc")}
      className={className}
    >
      <ul className="-mx-2 -mb-2">
        {items.map((item) => {
          const count = Number(item.count || 0);
          const isClear = Boolean(data) && count === 0;
          const Icon = isClear ? Check : item.icon;
          return (
            <li key={item.id}>
              <Link
                id={item.id}
                href={item.url}
                className="group flex items-center gap-3 rounded-lg p-2 outline-none hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-emerald-500"
              >
                <span
                  className={cn(
                    "flex size-9 shrink-0 items-center justify-center rounded-lg",
                    TONES[count > 0 ? item.tone : "clear"],
                  )}
                >
                  <Icon className="size-4.5" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium text-foreground">
                    {item.name}
                  </span>
                  <span className="block text-sm text-muted-foreground">
                    {item.detail}
                  </span>
                </span>
                {!data && isLoading ? (
                  <Skeleton className="h-6 w-8" />
                ) : (
                  <span
                    className={cn(
                      "text-xl font-semibold tabular-nums",
                      count > 0 ? "text-foreground" : "text-muted-foreground",
                    )}
                  >
                    {data ? count.toLocaleString() : "—"}
                  </span>
                )}
                <ChevronRight
                  className="size-4 shrink-0 text-muted-foreground rtl:rotate-180"
                  aria-hidden="true"
                />
              </Link>
            </li>
          );
        })}
      </ul>
    </DashboardCard>
  );
}
