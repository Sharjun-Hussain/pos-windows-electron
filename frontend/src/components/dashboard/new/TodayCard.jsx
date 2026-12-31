"use client";

import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { Skeleton } from "@/components/ui/skeleton";
import { localToday, useDashboardSummary } from "@/hooks/useDashboardSummary";
import { useTranslation } from "@/hooks/useTranslation";
import { cn } from "@/lib/utils";
import DashboardCard from "./DashboardCard";

const CURRENCY_SYMBOLS = {
  LKR: "Rs",
  USD: "$",
  EUR: "€",
  GBP: "£",
  INR: "₹",
  QAR: "QR",
  SAR: "SR",
};

function Trend({ change, trend, up, down }) {
  // The backend sends exactly "100%" when there is no earlier period to compare
  // with (a real 100% change arrives as "100.0%").
  if (!change || change === "0%" || change === "100%") return null;
  const isUp = trend !== "down";
  const Icon = isUp ? ArrowUpRight : ArrowDownRight;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-sm font-medium",
        isUp
          ? "text-emerald-700 dark:text-emerald-400"
          : "text-rose-700 dark:text-rose-400",
      )}
    >
      <Icon className="size-4 shrink-0" aria-hidden="true" />
      {change} {isUp ? up : down}
    </span>
  );
}

export default function TodayCard({ settings = {}, className, ...preload }) {
  const { localization, finance } = useAppSettings();
  const { t } = useTranslation();
  const { data, isLoading } = useDashboardSummary(preload);
  const show = (key) => settings[key] ?? true;

  const symbol = CURRENCY_SYMBOLS[localization?.currency] || "Rs";
  const amount = Number(data?.todayRevenue?.value || 0).toLocaleString(
    undefined,
    { minimumFractionDigits: 2, maximumFractionDigits: 2 },
  );
  const revenue =
    (finance?.currencyPos || "before") === "before"
      ? `${symbol} ${amount}`
      : `${amount} ${symbol}`;

  const today = localToday();
  const salesUrl = `/sales?from=${today}&to=${today}`;
  const value = (stat) =>
    data ? (
      Number(stat?.value || 0).toLocaleString()
    ) : isLoading ? (
      <Skeleton className="h-5 w-8" />
    ) : (
      "—"
    );

  const rows = [
    {
      id: "stats-sales",
      settingKey: "showWidgetTodaySales",
      name: t("dashboard.today_sales"),
      stat: data?.todaySales,
      url: salesUrl,
    },
    {
      id: "stats-shifts",
      settingKey: "showWidgetTodayShifts",
      name: t("dashboard.today_shifts"),
      stat: data?.todayShifts,
      url: "/reports",
    },
    {
      id: "stats-customers",
      settingKey: "showWidgetNewCustomers",
      name: t("dashboard.new_customers_month"),
      stat: data?.newCustomers,
      url: "/customers",
    },
  ].filter((row) => show(row.settingKey));

  return (
    <DashboardCard className={className}>
      {show("showWidgetRevenue") && (
        <Link
          id="stats-revenue"
          href={salesUrl}
          className="group -mx-2 -mt-2 mb-2 rounded-lg p-2 outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
        >
          <span className="block text-sm font-medium text-muted-foreground group-hover:text-foreground">
            {t("dashboard.today_revenue")}
          </span>
          {!data && isLoading ? (
            <Skeleton className="mt-2 h-9 w-48" />
          ) : (
            <span className="mt-1 block text-3xl font-semibold tracking-tight text-foreground tabular-nums wrap-anywhere">
              {data ? revenue : "—"}
            </span>
          )}
          <span className="mt-1 block min-h-5">
            <Trend
              {...data?.todayRevenue}
              up={t("dashboard.above_avg")}
              down={t("dashboard.below_avg")}
            />
          </span>
        </Link>
      )}

      {rows.length > 0 && (
        <ul
          className={cn(
            "divide-y divide-border",
            show("showWidgetRevenue") && "mt-auto border-t border-border pt-1",
          )}
        >
          {rows.map((row) => (
            <li key={row.id}>
              <Link
                id={row.id}
                href={row.url}
                className="flex min-h-11 items-center justify-between gap-3 text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-emerald-500"
              >
                <span>{row.name}</span>
                <span className="text-base font-semibold text-foreground tabular-nums">
                  {value(row.stat)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </DashboardCard>
  );
}
