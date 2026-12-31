"use client";

import { FileText } from "lucide-react";
import { useState } from "react";
import { formatDay, formatLkr, usePlatform } from "@/lib/platform";
import { useSave } from "../plans/shared";
import { Blank, LoadError, Panel, quietButton } from "../ui";
import InvoiceDialog, { InvoiceTag } from "./InvoiceDialog";

/** A customer's invoices, and the button that makes one for the next period. */
export default function CustomerInvoices({ org, canEdit, onSaved }) {
  const { data, error, reload } = usePlatform(
    `/platform/invoices?organization_id=${org.id}`,
    { revalidateIfStale: true, dedupingInterval: 2000 },
  );
  const { save, busy } = useSave();
  const [open, setOpen] = useState(null);
  const canRenew =
    canEdit &&
    org.subscription_status !== "Trial" &&
    org.billing_cycle !== "Lifetime" &&
    org.subscription_expiry_date &&
    !data?.items.some((i) => i.kind === "renewal" && i.status === "unpaid");
  return (
    <Panel
      title="Invoices"
      icon={FileText}
      bodyClassName="p-0"
      action={
        data &&
        canRenew && (
          <button
            type="button"
            disabled={busy}
            className={quietButton}
            onClick={async () => {
              const made = await save(
                "POST",
                "/platform/invoices/renewal",
                { organization_id: org.id },
                "Invoice made",
              );
              if (made) {
                reload();
                setOpen(made.id);
              }
            }}
          >
            Make renewal invoice
          </button>
        )
      }
    >
      {error ? (
        <LoadError error={error} onRetry={reload} />
      ) : !data ? (
        <Blank className="m-4 h-16" />
      ) : data.items.length === 0 ? (
        <p className="px-4 py-3 text-[12.5px] text-muted-foreground">
          No invoices yet.
        </p>
      ) : (
        <ul className="divide-y divide-border/50">
          {data.items.map((i) => (
            <li key={i.id}>
              <button
                type="button"
                onClick={() => setOpen(i.id)}
                className="flex w-full items-center justify-between gap-4 px-4 py-2.5 text-left text-[12.5px] transition-colors hover:bg-muted/40"
              >
                <span>
                  <span className="flex items-center gap-1.5 font-medium">
                    {i.number} <InvoiceTag invoice={i} />
                  </span>
                  <span className="block text-[11.5px] text-muted-foreground">
                    {formatDay(i.issued_at)}
                  </span>
                </span>
                <span className="font-semibold tabular-nums">
                  {formatLkr(i.total)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {open && (
        <InvoiceDialog
          id={open}
          canEdit={canEdit}
          onClose={() => setOpen(null)}
          onChanged={() => {
            reload();
            onSaved();
          }}
        />
      )}
    </Panel>
  );
}
