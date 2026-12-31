"use client";

import { Check } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import {
  dateOf,
  Failed,
  Group,
  messageOf,
  useApi,
  usePart,
  Waiting,
} from "@/components/profile/parts";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { CONTACT, ENTER, PriceLines, perOf, rs } from "./money";

const DAY = 86400000;

/** One plain sentence on where the subscription stands. */
const statusOf = ({
  state,
  was_trial,
  ends_at,
  locks_at,
  billing_cycle,
  is_master,
}) => {
  const day = ends_at && dateOf(ends_at);
  const left = ends_at && Math.ceil((new Date(ends_at) - Date.now()) / DAY);
  const soon = left === 1 ? "1 day left" : `${left} days left`;
  if (is_master) return { text: "This is our own company account." };
  if (state === "ended")
    return {
      tone: "bad",
      text: `${was_trial ? "Your free trial" : "Your plan"} ended${day ? ` on ${day}` : ""}. Your data is safe. Renew to open your shop again.`,
    };
  if (state === "trial")
    return {
      tone: left <= 5 ? "warn" : "good",
      text: day ? `Free trial, ${soon}. It ends on ${day}.` : "Free trial",
    };
  if (locks_at)
    return {
      tone: "warn",
      text: `Your plan ended on ${day}. Your shop stays open until ${dateOf(locks_at)}. Please renew before then.`,
    };
  if (!day)
    return {
      tone: "good",
      text:
        billing_cycle === "Lifetime"
          ? "Yours for life, nothing to renew."
          : "Active, with no end date.",
    };
  return left <= 7
    ? { tone: "warn", text: `Ends on ${day}, ${soon}.` }
    : { tone: "good", text: `Active until ${day}.` };
};

const TONES = {
  good: "text-emerald-700 dark:text-emerald-400",
  warn: "text-amber-700 dark:text-amber-400",
  bad: "text-destructive",
};

function Meter({ label, used, limit }) {
  const over = limit !== null && used > limit;
  const full = limit !== null && used >= limit;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="font-medium">{label}</span>
        <span className="tabular-nums">
          <strong className="font-semibold">{used}</strong>{" "}
          {limit === null ? "used, no limit" : `of ${limit}`}
        </span>
      </div>
      {limit !== null && (
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
          <div
            className={cn(
              "h-full rounded-full transition-[width] duration-700 ease-out starting:w-0! motion-reduce:transition-none",
              over
                ? "bg-destructive"
                : full
                  ? "bg-amber-500"
                  : "bg-emerald-600",
            )}
            style={{
              width: `${Math.min(100, limit ? (used / limit) * 100 : 100)}%`,
            }}
          />
        </div>
      )}
      {full && (
        <p className="mt-1.5 text-sm text-muted-foreground">
          {over ? "Over your limit." : "You've used them all."}
        </p>
      )}
    </div>
  );
}

function RequestSent({ request, onCancelled }) {
  const { call } = useApi();
  const [busy, setBusy] = useState(false);
  const cancel = async () => {
    setBusy(true);
    try {
      await call("delete", `/billing/request/${request.id}`);
      toast.success("Request cancelled");
    } catch (e) {
      toast.error(messageOf(e));
    } finally {
      await onCancelled();
      setBusy(false);
    }
  };
  return (
    <section className="flex animate-in flex-wrap items-center justify-between gap-x-8 gap-y-4 rounded-xl fade-in slide-in-from-top-2 duration-500 motion-reduce:animate-none bg-emerald-50 p-5 dark:bg-emerald-500/10 sm:px-6">
      <div className="min-w-0">
        <h2 className="text-base font-semibold">We got your request</h2>
        <p className="mt-1 text-sm">
          {request.plan_name}, {request.billing_cycle.toLowerCase()}
          {request.addons.map(
            (a) => `, ${a.name}${a.quantity > 1 ? ` x ${a.quantity}` : ""}`,
          )}
          {request.amount !== null && `, ${rs(request.amount)}`}. Sent on{" "}
          {dateOf(request.created_at)}.
        </p>
        <p className="mt-1 text-sm">
          We'll call you to finish it. In a hurry? Call{" "}
          <a href={CONTACT.href} className="font-semibold underline">
            {CONTACT.text}
          </a>
          .
        </p>
      </div>
      <Button size="sm" variant="outline" disabled={busy} onClick={cancel}>
        Cancel request
      </Button>
    </section>
  );
}

/** Only shown while there is a request, or when asking for it failed. */
function OpenRequest() {
  const { data, failed, load } = usePart("/billing/request");
  if (failed) return <Failed onRetry={load} />;
  return data?.request ? (
    <RequestSent request={data.request} onCancelled={load} />
  ) : null;
}

const PAID = { Paid: "Paid", Pending: "To pay", Failed: "Not paid" };

function Payments() {
  const { data, failed, load } = usePart("/billing/payments");
  return (
    <Group title="Payments">
      {!data && (
        <div className="pt-5">
          {failed ? <Failed onRetry={load} /> : <Waiting />}
        </div>
      )}
      {data?.length === 0 && (
        <p className="py-5 text-sm text-muted-foreground">No payments yet.</p>
      )}
      {data?.length > 0 && (
        <table className="w-full text-left text-sm">
          <thead className="text-[13px] text-muted-foreground max-sm:sr-only">
            <tr className="border-b border-border/60 [&>th]:py-2.5 [&>th]:font-medium">
              <th className="pr-4">Date</th>
              <th className="pr-4">Plan</th>
              <th className="pr-4">Status</th>
              <th className="pr-4">Invoice</th>
              <th className="text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {data.map((row) => (
              <tr
                key={row.id}
                className="border-b border-border/60 align-top last:border-b-0 max-sm:grid max-sm:grid-cols-[minmax(0,1fr)_auto] max-sm:gap-y-0.5 max-sm:py-3.5 sm:[&>td]:py-3.5"
              >
                <td className="whitespace-nowrap pr-4 font-medium">
                  {dateOf(row.paid_at)}
                </td>
                <td className="pr-4 text-muted-foreground max-sm:col-start-1">
                  {row.plan}, {row.billing_cycle.toLowerCase()}
                  {row.ends_at &&
                    row.billing_cycle !== "Lifetime" &&
                    `, until ${dateOf(row.ends_at)}`}
                </td>
                <td
                  className={cn(
                    "text-muted-foreground max-sm:col-start-2 max-sm:row-start-2 max-sm:text-right sm:pr-4",
                    row.amount > 0 &&
                      row.status !== "Paid" &&
                      cn(
                        "font-medium",
                        TONES[row.status === "Pending" ? "warn" : "bad"],
                      ),
                  )}
                >
                  {row.amount > 0 && (
                    <>
                      {PAID[row.status] || row.status}
                      {row.method && `, ${row.method}`}
                    </>
                  )}
                </td>
                <td className="pr-4 max-sm:col-start-1">
                  {row.invoice && (
                    <Link
                      href={`/subscription?invoice=${row.invoice.id}`}
                      className="whitespace-nowrap font-medium text-emerald-700 underline-offset-4 hover:underline dark:text-emerald-400"
                    >
                      {row.invoice.status === "paid" ? "Receipt" : "Invoice"}{" "}
                      {row.invoice.number}
                    </Link>
                  )}
                </td>
                <td className="whitespace-nowrap text-right font-medium tabular-nums max-sm:col-start-2 max-sm:row-start-1">
                  {row.amount > 0 ? rs(row.amount) : "No charge"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Group>
  );
}

/** The plan, where it stands, its price and what to do next. */
function Now({ now }) {
  const status = statusOf(now);
  const canAsk = now.is_owner && !now.is_master;
  const { price } = now;
  return (
    <section className="rounded-xl border border-border bg-card">
      <div className="flex flex-wrap items-start justify-between gap-x-12 gap-y-6 p-5 sm:p-6">
        <div className="min-w-0 max-w-2xl">
          <h2 className="text-2xl font-semibold tracking-tight">
            {now.plan?.name || "No plan yet"}
          </h2>
          <p className={cn("mt-1.5 text-sm font-medium", TONES[status.tone])}>
            {status.text}
          </p>
          {now.plan?.description && (
            <p className="mt-1.5 text-sm text-muted-foreground">
              {now.plan.description}
            </p>
          )}
          {!now.is_owner && (
            <p className="mt-1.5 text-sm text-muted-foreground">
              Your shop's admin looks after the plan.
            </p>
          )}
        </div>
        {(price || canAsk) && (
          <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
            {price && price.cycle !== "Lifetime" && (
              <p className="text-2xl font-semibold tabular-nums tracking-tight">
                {price.on_request ? (
                  "Price on request"
                ) : (
                  <>
                    {rs(price.total)}{" "}
                    <span className="text-sm font-normal tracking-normal text-muted-foreground">
                      {perOf(price.cycle)}
                    </span>
                  </>
                )}
              </p>
            )}
            {canAsk && (
              <Button asChild size="lg">
                <Link href="/subscription/change-plan">
                  {now.state === "ended" || now.state === "trial"
                    ? "Choose a plan"
                    : "Renew or change"}
                </Link>
              </Button>
            )}
          </div>
        )}
      </div>
      <div className="grid gap-x-12 gap-y-5 border-t border-border p-5 @2xl:grid-cols-2 sm:p-6">
        <Meter label="Users" used={now.usage.users} limit={now.limits.users} />
        <Meter
          label="Branches"
          used={now.usage.branches}
          limit={now.limits.branches}
        />
      </div>
    </section>
  );
}

function Included({ now }) {
  return (
    <Group title="What's included">
      <div className="grid gap-x-10 gap-y-7 pt-5 @xl:grid-cols-2 @4xl:grid-cols-3 @6xl:grid-cols-4">
        {now.modules.map((group) => (
          <div key={group.id}>
            <h3 className="text-sm font-semibold">{group.label}</h3>
            <ul className="mt-2 space-y-1.5 text-sm text-muted-foreground">
              {group.items.map((item) => (
                <li key={item} className="flex gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      {now.addons.length > 0 && (
        <p className="mt-6 border-t border-border/60 pt-4 text-sm">
          <strong className="font-semibold">Add-ons:</strong>{" "}
          {now.addons
            .map(
              (a) =>
                `${a.name}${a.quantity > 1 ? ` x ${a.quantity}` : ""}${a.ends_at ? ` (until ${dateOf(a.ends_at)})` : ""}`,
            )
            .join(", ")}
        </p>
      )}
    </Group>
  );
}

/** The subscription as it really is. */
export function Overview({ part }) {
  const { data: now, failed, load } = part;
  if (!now) return failed ? <Failed onRetry={load} /> : <Waiting rows={4} />;

  const canAsk = now.is_owner && !now.is_master;
  const priced = now.price && now.price.cycle !== "Lifetime";
  return (
    <div className="@container">
      <div className={cn("space-y-10", ENTER)}>
        <div className="space-y-4">
          {canAsk && <OpenRequest />}
          <Now now={now} />
        </div>
        {(now.is_owner || priced) && (
          <div
            className={cn(
              "grid items-start gap-x-14 gap-y-10",
              now.is_owner &&
                priced &&
                "@4xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]",
            )}
          >
            {now.is_owner && <Payments />}
            {priced && (
              <Group
                title={
                  now.state === "open" ? "What you pay" : "Price of this plan"
                }
              >
                <div className="pt-3.5">
                  <PriceLines
                    lines={now.price.lines}
                    discount={now.price.discount}
                    total={now.price.total}
                    cycle={now.price.cycle}
                    onRequest={now.price.on_request}
                  />
                </div>
              </Group>
            )}
          </div>
        )}
        <Included now={now} />
        {!now.is_master && (
          <p className="border-t border-border pt-5 text-sm text-muted-foreground">
            Questions about your plan? Call{" "}
            <a
              href={CONTACT.href}
              className="font-medium text-foreground underline underline-offset-4"
            >
              {CONTACT.text}
            </a>
          </p>
        )}
      </div>
    </div>
  );
}

/** The same, inside Settings. */
export default function Subscription() {
  return <Overview part={usePart("/billing/overview")} />;
}
