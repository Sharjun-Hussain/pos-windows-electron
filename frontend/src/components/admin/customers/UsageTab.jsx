"use client";

import { Building2, Users } from "lucide-react";
import { formatDay, usePlatform } from "@/lib/platform";
import { cn } from "@/lib/utils";
import { Tag } from "../plans/shared";
import { Blank, cardClass, EmptyState, LoadError, Panel } from "../ui";

export function LimitBar({ label, used, limit }) {
  const none = limit === null || limit === undefined;
  const over = !none && used > limit;
  const full = !none && used >= limit;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-[12.5px]">
        <span className="font-medium text-foreground">{label}</span>
        <span
          className={cn(
            "tabular-nums",
            over
              ? "font-semibold text-rose-600 dark:text-rose-400"
              : "text-muted-foreground",
          )}
        >
          {none ? `${used}, no limit` : `${used} of ${limit}`}
        </span>
      </div>
      {!none && (
        <div
          role="img"
          aria-label={`${used} of ${limit} ${label.toLowerCase()} used`}
          className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted"
        >
          <div
            className={cn(
              "h-full origin-left rounded-full transition-transform duration-500",
              over ? "bg-rose-500" : full ? "bg-amber-500" : "bg-emerald-600",
            )}
            style={{
              transform: `scaleX(${limit > 0 ? Math.min(1, used / limit) : 1})`,
            }}
          />
        </div>
      )}
    </div>
  );
}

export default function UsageTab({ org }) {
  const { data, error, reload } = usePlatform(
    `/organizations/${org.id}/usage`,
    { revalidateIfStale: true, dedupingInterval: 2000 },
  );
  if (error) return <LoadError error={error} onRetry={reload} />;
  if (!data) return <Blank className="h-72" />;
  const { counts } = data;
  return (
    <div className="space-y-4">
      <div className={cn(cardClass, "grid gap-5 p-4 sm:grid-cols-2")}>
        <LimitBar
          label="Users"
          used={data.used.users}
          limit={data.limits.users}
        />
        <LimitBar
          label="Branches"
          used={data.used.branches}
          limit={data.limits.branches}
        />
      </div>

      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border/80 bg-border/60 sm:grid-cols-3">
        {[
          ["Sales this month", counts.sales_this_month],
          ["Sales last month", counts.sales_last_month],
          [
            "Last sale",
            data.last_sale_at ? formatDay(data.last_sale_at) : "None yet",
          ],
          ["Products", counts.products],
          ["Customers", counts.customers],
          ["Suppliers", counts.suppliers],
        ].map(([label, value]) => (
          <div key={label} className="bg-card px-4 py-3">
            <dt className="text-[11.5px] text-muted-foreground">{label}</dt>
            <dd className="mt-0.5 text-[16px] font-bold tracking-tight text-foreground tabular-nums">
              {typeof value === "number"
                ? value.toLocaleString("en-LK")
                : value}
            </dd>
          </div>
        ))}
      </dl>

      <Panel title="People" icon={Users} bodyClassName="p-0">
        {data.people.length === 0 ? (
          <EmptyState title="No users" />
        ) : (
          <ul className="divide-y divide-border/50">
            {data.people.map((u) => (
              <li
                key={u.id}
                className="flex items-center justify-between gap-4 px-4 py-2.5"
              >
                <span className="min-w-0">
                  <span className="flex items-center gap-1.5 text-[12.5px] font-medium text-foreground">
                    <span className="truncate">{u.name}</span>
                    {!u.is_active && <Tag>Off</Tag>}
                  </span>
                  <span className="block truncate text-[11.5px] text-muted-foreground">
                    {u.email}
                  </span>
                </span>
                <span className="shrink-0 text-[11.5px] text-muted-foreground">
                  {u.last_login ? formatDay(u.last_login) : "Never signed in"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel title="Branches" icon={Building2} bodyClassName="p-0">
        {data.branches.length === 0 ? (
          <EmptyState title="No branches" />
        ) : (
          <ul className="divide-y divide-border/50">
            {data.branches.map((b) => (
              <li
                key={b.id}
                className="flex items-center justify-between gap-4 px-4 py-2.5"
              >
                <span className="min-w-0">
                  <span className="block truncate text-[12.5px] font-medium text-foreground">
                    {b.name}
                  </span>
                  <span className="block truncate text-[11.5px] text-muted-foreground">
                    {[b.address, b.phone].filter(Boolean).join(", ") ||
                      "No address"}
                  </span>
                </span>
                {b.is_main ? (
                  <Tag tone="good">Main</Tag>
                ) : (
                  !b.is_active && <Tag>Off</Tag>
                )}
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
