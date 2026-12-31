"use client";

import { FileText } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { useState } from "react";
import { Textarea } from "@/components/ui/textarea";
import {
  canPlatform,
  formatDay,
  formatLkr,
  PLATFORM,
  usePlatform,
} from "@/lib/platform";
import InvoiceDialog, { InvoiceTag } from "./customers/InvoiceDialog";
import { Choice } from "./customers/shared";
import { Field, SwitchRow, useSave } from "./plans/shared";
import {
  AdminPage,
  Blank,
  EmptyState,
  LoadError,
  Panel,
  primaryButton,
  quietButton,
} from "./ui";

const TABS = [
  { id: "unpaid", label: "Not paid" },
  { id: "paid", label: "Paid" },
  { id: "cancelled", label: "Cancelled" },
  { id: "all", label: "All" },
];

const isBoss = (session) =>
  (session?.user?.roles || []).some((r) => (r?.name || r) === "Super Admin");

function SettingsForm({ saved, onSaved }) {
  const { save, busy } = useSave();
  const [text, setText] = useState(saved.pay_text);
  const [auto, setAuto] = useState(saved.auto_renewal);
  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const body = { pay_text: text, auto_renewal: auto };
        if (
          await save(
            "PUT",
            "/platform/invoices/settings",
            body,
            "Settings saved",
          )
        )
          onSaved();
      }}
    >
      <Field
        label="How to pay"
        htmlFor="pay-text"
        hint="Your bank details. Shown on every invoice that is not paid yet."
      >
        <Textarea
          id="pay-text"
          rows={5}
          maxLength={1000}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </Field>
      <SwitchRow
        id="auto-renewal"
        label="Make renewal invoices for me"
        hint="7 days before a paid plan ends, the customer gets the invoice by email."
        checked={auto}
        onChange={setAuto}
      />
      <button type="submit" disabled={busy} className={primaryButton}>
        Save settings
      </button>
    </form>
  );
}

function Settings() {
  const { data, error, reload } = usePlatform("/platform/invoices/settings", {
    revalidateIfStale: true,
  });
  return (
    <Panel title="Invoice settings">
      {error ? (
        <LoadError error={error} onRetry={reload} />
      ) : data ? (
        <SettingsForm
          key={JSON.stringify(data)}
          saved={data}
          onSaved={reload}
        />
      ) : (
        <Blank className="h-40" />
      )}
    </Panel>
  );
}

export default function AdminInvoices() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { data: session } = useSession();
  const asked = params.get("status");
  const status = TABS.some((t) => t.id === asked) ? asked : "unpaid";
  const page = Math.max(1, Number.parseInt(params.get("page"), 10) || 1);
  const [open, setOpen] = useState(null);
  const { data, error, reload } = usePlatform(
    `/platform/invoices?status=${status}&page=${page}`,
    { revalidateIfStale: true, keepPreviousData: true },
  );
  const go = (next) =>
    router.replace(`${pathname}?${new URLSearchParams(next)}`, {
      scroll: false,
    });
  const late = data?.unpaid.late || 0;

  return (
    <AdminPage
      title="Invoices"
      icon={FileText}
      text={
        data
          ? data.unpaid.count
            ? `${formatLkr(data.unpaid.amount)} to collect from ${data.unpaid.count} ${data.unpaid.count === 1 ? "invoice" : "invoices"}${late ? `, ${late} late` : ""}`
            : "Everything is paid"
          : "What customers have to pay and what they paid"
      }
    >
      <div className="grid items-start gap-3.5 lg:grid-cols-12">
        <div className={isBoss(session) ? "lg:col-span-8" : "lg:col-span-12"}>
          <Panel bodyClassName="p-0">
            <div className="border-b border-border/60 p-3">
              <Choice
                label="Which invoices"
                value={status}
                options={TABS}
                onChange={(id) => go({ status: id })}
              />
            </div>
            {error ? (
              <LoadError error={error} onRetry={reload} />
            ) : !data ? (
              <Blank className="m-4 h-64" />
            ) : data.items.length === 0 ? (
              <EmptyState
                icon={FileText}
                title={
                  status === "unpaid" ? "Nobody owes you" : "No invoices here"
                }
                description="Invoices are made when you set a paid plan, or from a customer's Plan & billing tab."
              />
            ) : (
              <ul className="divide-y divide-border/60">
                {data.items.map((i) => (
                  <li key={i.id}>
                    <button
                      type="button"
                      onClick={() => setOpen(i.id)}
                      className="flex w-full items-center justify-between gap-4 px-4 py-3 text-left text-[13px] transition-colors hover:bg-muted/40"
                    >
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">
                          {i.organization?.name || i.bill_to.name}
                        </span>
                        <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[12px] text-muted-foreground">
                          {i.number}
                          <InvoiceTag invoice={i} />
                          {i.status === "unpaid" && i.due_at
                            ? `Pay by ${formatDay(i.due_at)}`
                            : formatDay(i.paid_at || i.issued_at)}
                        </span>
                      </span>
                      <span className="shrink-0 font-semibold tabular-nums">
                        {formatLkr(i.total)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {data?.pages > 1 && (
              <div className="flex items-center justify-end gap-2 border-t border-border/60 px-4 py-2.5 text-[12px]">
                <span className="text-muted-foreground tabular-nums">
                  Page {page} of {data.pages}
                </span>
                <button
                  type="button"
                  disabled={page <= 1}
                  className={quietButton}
                  onClick={() => go({ status, page: page - 1 })}
                >
                  Back
                </button>
                <button
                  type="button"
                  disabled={page >= data.pages}
                  className={quietButton}
                  onClick={() => go({ status, page: page + 1 })}
                >
                  Next
                </button>
              </div>
            )}
          </Panel>
        </div>
        {isBoss(session) && (
          <div className="lg:col-span-4">
            <Settings />
          </div>
        )}
      </div>
      {open && (
        <InvoiceDialog
          id={open}
          canEdit={canPlatform(session, PLATFORM.CUSTOMERS_EDIT)}
          onClose={() => setOpen(null)}
          onChanged={reload}
        />
      )}
    </AdminPage>
  );
}
