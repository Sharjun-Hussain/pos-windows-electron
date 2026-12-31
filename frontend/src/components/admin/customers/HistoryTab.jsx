"use client";

import { CreditCard, History } from "lucide-react";
import { useState } from "react";
import { formatDay, formatLkr, usePlatform } from "@/lib/platform";
import { Tag, useSave } from "../plans/shared";
import { Blank, EmptyState, LoadError, Panel } from "../ui";
import InvoiceDialog from "./InvoiceDialog";

const time = (value) =>
  new Date(value).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

const LABELS = {
  plan_change: "Plan changed",
  module_overrides: "Custom modules changed",
  extend_trial: "Trial days added",
  "tenant_profile.update": "Business settings changed",
  ADMIN_PASSWORD_RESET: "Owner password reset",
};

/** What happened, in words. Older entries only say which record was updated. */
function changeText(c) {
  const known = LABELS[c.metadata?.action] || LABELS[c.action];
  if (known) return known;
  if (c.description && !/^(Updated|Created) Organization/i.test(c.description))
    return c.description;
  const fields = Object.keys(c.new_values || {});
  return fields.length > 0 && fields.length <= 4
    ? `Changed ${fields.map((f) => f.replace(/_enabled$|_/g, " ").trim()).join(", ")}`
    : "Details changed";
}

export default function HistoryTab({ org, canEdit }) {
  const { save, busy } = useSave();
  const [invoice, setInvoice] = useState(null);
  const pay = usePlatform(
    `/organizations/${org.id}/subscription-history?size=50`,
    { revalidateIfStale: true, dedupingInterval: 2000 },
  );
  const log = usePlatform(`/organizations/${org.id}/changes`, {
    revalidateIfStale: true,
    dedupingInterval: 2000,
  });
  const payments = pay.data?.data || pay.data;
  return (
    <div className="space-y-4">
      <Panel title="Plan and payments" icon={CreditCard} bodyClassName="p-0">
        {pay.error ? (
          <LoadError error={pay.error} onRetry={pay.reload} />
        ) : !payments ? (
          <Blank className="m-4 h-28" />
        ) : payments.length === 0 ? (
          <EmptyState title="Nothing yet" />
        ) : (
          <ul className="divide-y divide-border/50">
            {payments.map((h) => (
              <li
                key={h.id}
                className="flex items-start justify-between gap-4 px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-1.5 text-[12.5px] font-medium text-foreground">
                    {h.subscription_tier}, {h.billing_cycle}
                    {Number(h.amount) > 0 && h.payment_status !== "Paid" && (
                      <Tag tone="warn">
                        {h.payment_status === "Pending"
                          ? "Not paid yet"
                          : "Failed"}
                      </Tag>
                    )}
                  </p>
                  <p className="mt-0.5 break-words text-[11.5px] text-muted-foreground">
                    {formatDay(h.purchase_date)}
                    {h.expiry_date && ` to ${formatDay(h.expiry_date)}`}
                    {h.notes && `. ${h.notes}`}
                  </p>
                </div>
                <span className="shrink-0 text-right text-[12.5px] font-semibold text-foreground tabular-nums">
                  {Number(h.amount) > 0 ? formatLkr(h.amount) : "Free"}
                  {canEdit &&
                    Number(h.amount) > 0 &&
                    h.payment_status !== "Failed" && (
                      <button
                        type="button"
                        disabled={busy}
                        className="block w-full text-right font-medium text-emerald-700 hover:underline dark:text-emerald-400"
                        onClick={async () => {
                          // Opens the one it has, or makes it.
                          const made = await save(
                            "POST",
                            "/platform/invoices/payment",
                            { payment_id: h.id },
                            "Invoice ready",
                          );
                          if (made) setInvoice(made.id);
                        }}
                      >
                        Invoice
                      </button>
                    )}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel title="Changes" icon={History} bodyClassName="p-0">
        {log.error ? (
          <LoadError error={log.error} onRetry={log.reload} />
        ) : !log.data ? (
          <Blank className="m-4 h-28" />
        ) : log.data.length === 0 ? (
          <EmptyState title="No changes yet" />
        ) : (
          <ul className="divide-y divide-border/50">
            {log.data.map((c) => (
              <li
                key={c.id}
                className="flex items-start justify-between gap-4 px-4 py-2.5 text-[12.5px]"
              >
                <span className="min-w-0">
                  <span className="block break-words font-medium text-foreground">
                    {changeText(c)}
                  </span>
                  <span className="block text-[11.5px] text-muted-foreground">
                    {c.user?.name || "System"}
                  </span>
                </span>
                <span className="shrink-0 text-[11.5px] text-muted-foreground">
                  {time(c.created_at)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      {invoice && (
        <InvoiceDialog
          id={invoice}
          canEdit={canEdit}
          onClose={() => setInvoice(null)}
          onChanged={pay.reload}
        />
      )}
    </div>
  );
}
