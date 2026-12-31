"use client";

import {
  Check,
  ChevronRight,
  Loader2,
  Minus,
  Plus,
  TriangleAlert,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Failed,
  messageOf,
  useApi,
  usePart,
  Waiting,
} from "@/components/profile/parts";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { CONTACT, countOf, ENTER, PriceLines, perOf, rs } from "./money";
import RequestSent from "./RequestSent";

const sizeOf = (plan) =>
  [
    plan.max_users == null || plan.max_users < 0
      ? "Unlimited users"
      : countOf(plan.max_users, "user"),
    plan.max_branches == null || plan.max_branches < 0
      ? "unlimited branches"
      : countOf(plan.max_branches, "branch"),
  ].join(", ");

function PlanCard({ plan, cycle, picked, isCurrent, onPick, delay }) {
  const price = cycle === "Yearly" ? plan.price_yearly : plan.price_monthly;
  const open = !isCurrent && !plan.price_on_request && price > 0;
  const saved =
    open && cycle === "Yearly" ? plan.price_monthly * 12 - price : 0;
  return (
    <label
      style={{ animationDelay: `${delay}ms` }}
      className={cn(
        ENTER,
        "flex cursor-pointer flex-col rounded-xl border bg-card p-5 transition-[border-color,box-shadow,background-color] duration-300 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-emerald-500",
        picked
          ? "border-emerald-600 bg-emerald-50/50 shadow-md ring-1 ring-emerald-600 dark:bg-emerald-500/[0.07]"
          : "border-border hover:border-muted-foreground/50 hover:shadow-sm",
      )}
    >
      <span className="flex items-start justify-between gap-3">
        <span className="text-base font-semibold">{plan.name}</span>
        <input
          type="radio"
          name="plan"
          checked={picked}
          onChange={() => onPick(plan.id)}
          className="mt-1 h-4 w-4 accent-emerald-600"
        />
      </span>
      <span
        key={cycle}
        className="mt-2 animate-in text-xl font-semibold tabular-nums tracking-tight fade-in duration-300 motion-reduce:animate-none"
      >
        {open ? (
          <>
            {rs(price)}{" "}
            <span className="text-sm font-normal tracking-normal text-muted-foreground">
              {perOf(cycle)}
            </span>
          </>
        ) : isCurrent ? (
          "Your plan now"
        ) : (
          "Price on request"
        )}
      </span>
      {saved > 0 && (
        <span className="mt-0.5 text-sm font-medium text-emerald-700 dark:text-emerald-400">
          Saves {rs(saved)} a year
        </span>
      )}
      {plan.highlights && (
        <>
          <span className="mt-1 text-sm text-muted-foreground">
            {sizeOf(plan)}
          </span>
          <span className="mt-4 space-y-2 border-t border-border pt-4 text-sm">
            {[
              plan.includes_plan && `Everything in ${plan.includes_plan}`,
              ...plan.highlights,
            ]
              .filter(Boolean)
              .slice(0, 6)
              .map((text) => (
                <span key={text} className="flex gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  {text}
                </span>
              ))}
          </span>
        </>
      )}
    </label>
  );
}

function AddonRow({ addon, cycle, quantity, onChange }) {
  const price = cycle === "Yearly" ? addon.price_yearly : addon.price_monthly;
  const id = `addon-${addon.id}`;
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3.5">
      <Checkbox
        id={id}
        checked={quantity > 0}
        onCheckedChange={(on) => onChange(on ? 1 : 0)}
      />
      <Label
        htmlFor={id}
        className="block min-w-0 flex-1 cursor-pointer space-y-1"
      >
        <span className="block text-sm font-medium">{addon.name}</span>
        <span className="block text-sm font-normal text-muted-foreground">
          {addon.owned
            ? "You have this now"
            : `${rs(price)} ${perOf(cycle)}${addon.kind === "modules" ? "" : " each"}`}
        </span>
      </Label>
      {quantity > 0 && addon.kind !== "modules" && (
        <div className="flex animate-in items-center gap-1 fade-in slide-in-from-right-2 duration-300 motion-reduce:animate-none">
          <Button
            type="button"
            size="icon"
            variant="outline"
            aria-label={`One less ${addon.name}`}
            disabled={quantity <= 1}
            onClick={() => onChange(quantity - 1)}
          >
            <Minus className="h-4 w-4" />
          </Button>
          <output
            aria-label={`${addon.name} count`}
            className="w-10 text-center text-sm font-semibold tabular-nums"
          >
            {quantity}
          </output>
          <Button
            type="button"
            size="icon"
            variant="outline"
            aria-label={`One more ${addon.name}`}
            onClick={() => onChange(quantity + 1)}
          >
            <Plus className="h-4 w-4" />
          </Button>
        </div>
      )}
    </li>
  );
}

/** The features they would lose, under the same headings as their plan. */
const groupLost = (lost, modules) => {
  const left = new Set(lost);
  const groups = modules
    .map(({ id, label, items }) => ({
      id,
      label,
      items: items.filter((item) => left.has(item)),
    }))
    .filter((group) => group.items.length > 0);
  const known = new Set(groups.flatMap((group) => group.items));
  const rest = lost.filter((item) => !known.has(item));
  return rest.length
    ? [...groups, { id: "rest", label: "Other", items: rest }]
    : groups;
};

function LostDialog({ lost, planName, modules }) {
  return (
    <Dialog>
      <DialogTrigger className="group mt-2 inline-flex items-center gap-1 rounded font-medium underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500">
        See what they are
        <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
      </DialogTrigger>
      <DialogContent className="flex max-h-[80vh] flex-col gap-0 rounded-2xl p-0 sm:max-w-2xl">
        <div className="border-b border-border p-6 pr-12">
          <DialogTitle className="text-lg font-semibold tracking-tight">
            Not in {planName}
          </DialogTitle>
          <DialogDescription className="mt-1 text-sm">
            You have these {lost.length} features now. Your data stays safe.
          </DialogDescription>
        </div>
        <div className="grid gap-x-8 gap-y-6 overflow-y-auto p-6 sm:grid-cols-2">
          {groupLost(lost, modules).map((group) => (
            <div key={group.id}>
              <h4 className="text-sm font-semibold">{group.label}</h4>
              <ul className="mt-1.5 space-y-1 text-sm text-muted-foreground">
                {group.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Effects({ quote, modules }) {
  const { lost, over } = quote;
  if (!lost.length && !over.length) return null;
  return (
    <div
      role="note"
      className="mt-4 flex animate-in gap-3 rounded-lg bg-amber-500/10 p-3.5 text-sm text-amber-950 fade-in slide-in-from-top-1 duration-300 motion-reduce:animate-none dark:text-amber-100"
    >
      <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
      <div className="min-w-0 space-y-1">
        {over.map(({ kind, used, allowed }) => (
          <p key={kind}>
            You have {countOf(used, kind === "users" ? "user" : "branch")}. This
            choice allows {allowed}.
          </p>
        ))}
        {lost.length > 0 && lost.length <= 3 && (
          <p>You would lose: {lost.join(", ")}.</p>
        )}
        {lost.length > 3 && (
          <div>
            <p>You would lose {lost.length} features.</p>
            <LostDialog
              lost={lost}
              planName={quote.plan.name}
              modules={modules}
            />
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Pick a plan, how to pay and add-ons, see the price, and ask us for it.
 * Nothing changes until we do it.
 */
export default function ChoosePlan({ now, upgrade, onDone }) {
  const { call } = useApi();
  const { data: offer, failed, load } = usePart("/plans/offer");
  const [planId, setPlanId] = useState(null);
  const [cycle, setCycle] = useState(
    now.billing_cycle === "Yearly" ? "Yearly" : "Monthly",
  );
  const [counts, setCounts] = useState(() =>
    Object.fromEntries(now.addons.map((a) => [a.addon_id, a.quantity])),
  );
  const [note, setNote] = useState("");
  const [priced, setPriced] = useState(null); // { wish, quote }
  const [sent, setSent] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const latest = useRef(0);

  const wanted = offer?.compare.find((group) => group.id === upgrade);
  const plans = useMemo(() => {
    if (!offer) return [];
    const list = offer.plans;
    return now.plan && !list.some((plan) => plan.id === now.plan.id)
      ? [{ id: now.plan.id, name: now.plan.name, addons: [] }, ...list]
      : list;
  }, [offer, now.plan]);

  // Start on a plan with the part they came for, else on their own.
  const wantedPlan = wanted?.modules[0]?.plans[0];
  const hasIt = now.modules.some((group) => group.id === upgrade);
  const first = (!hasIt && wantedPlan) || now.plan?.id || plans[0]?.id || null;
  const chosen = plans.find((plan) => plan.id === (planId || first));

  const addons = useMemo(() => {
    const offered = chosen?.addons || [];
    const known = new Set(offered.map((addon) => addon.id));
    const owned = new Set(now.addons.map((addon) => addon.addon_id));
    return [
      ...offered.map((addon) => ({ ...addon, owned: owned.has(addon.id) })),
      ...now.addons
        .filter((addon) => !known.has(addon.addon_id))
        .map((addon) => ({ ...addon, id: addon.addon_id, owned: true })),
    ];
  }, [chosen, now.addons]);

  const wish = useMemo(
    () =>
      chosen && {
        plan_id: chosen.id,
        billing_cycle: cycle,
        addons: addons
          .filter((addon) => counts[addon.id] > 0)
          .map((addon) => ({ addon_id: addon.id, quantity: counts[addon.id] })),
      },
    [chosen, cycle, addons, counts],
  );

  useEffect(() => {
    if (!wish) return;
    latest.current += 1;
    const mine = latest.current;
    setError("");
    const timer = setTimeout(async () => {
      try {
        const next = await call("post", "/billing/preview", wish);
        if (mine === latest.current) setPriced({ wish, quote: next });
      } catch (e) {
        if (mine === latest.current)
          setError(messageOf(e, "Could not work out the price."));
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [wish, call]);

  // The last price stays on screen, dimmed, until the new one is here.
  const quote = priced?.quote;
  const ready = Boolean(quote) && priced.wish === wish;

  if (!offer) return failed ? <Failed onRetry={load} /> : <Waiting rows={4} />;

  const send = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await call("post", "/billing/request", { ...wish, note });
      setSent(quote);
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={send}>
      {sent && <RequestSent sent={sent} onDone={onDone} />}
      <div
        className={cn(
          "flex flex-wrap items-end justify-between gap-x-8 gap-y-4",
          ENTER,
        )}
      >
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Choose your plan
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {wanted && !hasIt
              ? `${wanted.label} is not in your plan. We picked one that has it.`
              : "Pick a plan and send it to us. We'll call you to finish it."}
          </p>
        </div>
        <fieldset className="relative grid grid-cols-2 rounded-lg bg-muted p-1">
          <legend className="sr-only">Pay monthly or yearly</legend>
          <span
            aria-hidden="true"
            className={cn(
              "absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-md bg-background shadow-sm transition-transform duration-300 ease-out motion-reduce:transition-none",
              cycle === "Yearly" && "translate-x-full",
            )}
          />
          {["Monthly", "Yearly"].map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={cycle === id}
              onClick={() => setCycle(id)}
              className={cn(
                "relative h-9 rounded-md px-5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500",
                cycle === id
                  ? "text-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {id}
            </button>
          ))}
        </fieldset>
      </div>

      <div className="mt-6 grid items-start gap-x-10 gap-y-8 @4xl:grid-cols-[minmax(0,1fr)_340px] @7xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className="min-w-0 space-y-10">
          <fieldset className="grid items-stretch gap-4 @xl:grid-cols-2 @6xl:grid-cols-3">
            <legend className="sr-only">Plan</legend>
            {plans.map((plan, i) => (
              <PlanCard
                key={plan.id}
                plan={plan}
                cycle={cycle}
                picked={plan.id === chosen?.id}
                isCurrent={plan.id === now.plan?.id}
                onPick={setPlanId}
                delay={i * 70}
              />
            ))}
          </fieldset>

          {addons.length > 0 && (
            <div className={ENTER} style={{ animationDelay: "200ms" }}>
              <h3 className="border-b border-border pb-3 text-base font-semibold">
                Add-ons
              </h3>
              <ul className="divide-y divide-border/60">
                {addons.map((addon) => (
                  <AddonRow
                    key={addon.id}
                    addon={addon}
                    cycle={cycle}
                    quantity={counts[addon.id] || 0}
                    onChange={(n) => setCounts({ ...counts, [addon.id]: n })}
                  />
                ))}
              </ul>
            </div>
          )}
        </div>

        <div
          className={cn(
            "rounded-xl bg-muted/60 p-5 sm:p-6 @4xl:sticky @4xl:top-6",
            ENTER,
          )}
          style={{ animationDelay: "140ms" }}
        >
          <h3 className="mb-2 text-base font-semibold">Your choice</h3>
          <div
            aria-live="polite"
            aria-busy={!ready}
            className={cn(
              "min-h-28 transition-opacity duration-200",
              quote && !ready && !error && "opacity-50",
            )}
          >
            {quote ? (
              <>
                <PriceLines
                  lines={quote.lines}
                  discount={quote.discount}
                  total={quote.total}
                  cycle={quote.billing_cycle}
                  onRequest={quote.on_request}
                />
                <Effects quote={quote} modules={now.modules} />
              </>
            ) : (
              !error && <Waiting />
            )}
          </div>
          <div className="mt-5 space-y-2">
            <Label htmlFor="plan-note">Message (optional)</Label>
            <Textarea
              id="plan-note"
              rows={2}
              maxLength={500}
              placeholder="Best time to call, or anything we should know"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="bg-background"
            />
          </div>
          {error && (
            <p
              role="alert"
              className="mt-4 text-sm font-medium text-destructive"
            >
              {error}
            </p>
          )}
          <Button
            type="submit"
            size="lg"
            className="mt-5 w-full"
            disabled={busy || !ready}
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {busy ? "Sending…" : "Send request"}
          </Button>
          <p className="mt-3 text-center text-[13px] text-muted-foreground">
            You don't pay now. Prefer to talk?{" "}
            <a
              href={CONTACT.href}
              className="whitespace-nowrap font-medium text-foreground underline underline-offset-4"
            >
              {CONTACT.text}
            </a>
          </p>
        </div>
      </div>
    </form>
  );
}
