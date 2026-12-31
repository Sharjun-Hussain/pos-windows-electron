"use client";

import { MessageSquareText } from "lucide-react";
import Link from "next/link";
import { formatDay, formatLkr, usePlatform } from "@/lib/platform";
import { useSave } from "../plans/shared";
import { LoadError, Panel, primaryButton, quietButton } from "../ui";

const wishText = (r) =>
  [
    `${r.plan_name}, ${r.billing_cycle.toLowerCase()}`,
    ...r.addons.map((a) =>
      a.quantity > 1 ? `${a.name} x ${a.quantity}` : a.name,
    ),
    r.amount === null ? "price to agree" : formatLkr(r.amount),
  ].join(", ");

/** What one customer asked for, on their Plan & billing tab. */
export function CustomerRequest({ org, canEdit, onOpen }) {
  const { data, reload } = usePlatform(
    `/platform/requests?organization_id=${org.id}`,
    { revalidateIfStale: true, dedupingInterval: 2000 },
  );
  const { save, busy } = useSave();
  const request = data?.[0];
  if (!request) return null;
  return (
    <section className="rounded-xl border border-blue-500/30 bg-blue-500/10 p-4 text-[13px]">
      <h3 className="font-semibold">Asked for a plan</h3>
      <p className="mt-1">{wishText(request)}</p>
      {request.note && <p className="mt-1 break-words">"{request.note}"</p>}
      <p className="mt-1 text-[12px] text-muted-foreground">
        {request.user?.name || "Someone"}, {formatDay(request.created_at)}
      </p>
      {canEdit && (
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            className={primaryButton}
            onClick={() => onOpen(request)}
          >
            Set this plan
          </button>
          <button
            type="button"
            className={quietButton}
            disabled={busy}
            onClick={async () => {
              await save(
                "POST",
                `/platform/requests/${request.id}/decline`,
                {},
                "Request closed",
              );
              reload();
            }}
          >
            Close request
          </button>
        </div>
      )}
    </section>
  );
}

/** Everyone waiting for an answer, on the overview. */
export default function PlanRequests() {
  const { data, error, reload } = usePlatform("/platform/requests", {
    revalidateIfStale: true,
  });
  if (error) return <LoadError error={error} onRetry={reload} />;
  if (!data?.length) return null;
  return (
    <Panel
      title={`Plan requests (${data.length})`}
      note="Customers waiting for your call"
      icon={MessageSquareText}
      bodyClassName="p-0"
    >
      <ul className="divide-y divide-border/60">
        {data.map((r) => (
          <li key={r.id}>
            <Link
              href={`/admin/customers?open=${r.organization?.id}&tab=plan`}
              className="flex flex-wrap items-center justify-between gap-x-4 gap-y-0.5 px-4 py-2.5 text-[13px] transition-colors hover:bg-muted/40"
            >
              <span className="min-w-0">
                <span className="block font-semibold">
                  {r.organization?.name}
                </span>
                <span className="block text-[12px] text-muted-foreground">
                  {r.organization?.phone || r.user?.email}, on{" "}
                  {r.organization?.plan || "no plan"} now
                </span>
              </span>
              <span className="text-[12px]">{wishText(r)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
