"use client";

import { useMemo, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  addonItems,
  addonOptions,
  addPeriod,
  CYCLES,
  dateInput,
  endOfDay,
  keepOffered,
  pickedAddons,
  renewalStart,
} from "@/lib/customers";
import { indexCatalog, limitText } from "@/lib/plans";
import { usePlatform } from "@/lib/platform";
import { Field, useSave } from "../plans/shared";
import {
  Blank,
  inputClass,
  LoadError,
  primaryButton,
  quietButton,
} from "../ui";
import AddonPicker from "./AddonPicker";
import PaymentFields, { BLANK_PAYMENT } from "./PaymentFields";
import PlanPicker, { plansToOffer } from "./PlanPicker";
import PriceFields, { BLANK_PRICE, savedPrice } from "./PriceFields";
import { Bill, Choice, usePreview } from "./shared";

const Part = ({ title, children }) => (
  <section className="border-t border-border/60 px-5 py-4 first:border-t-0">
    <h3 className="mb-2.5 text-[13px] font-semibold text-foreground">
      {title}
    </h3>
    {children}
  </section>
);

function ModuleNames({ title, keys, index, tone }) {
  if (keys.length === 0) return null;
  return (
    <details className="group" open={tone === "lost"}>
      <summary className="cursor-pointer text-[12.5px] font-semibold">
        {title} {keys.length} {keys.length === 1 ? "module" : "modules"}
      </summary>
      <p className="mt-1 text-[12px] opacity-90">
        {keys.map((k) => index.get(k)?.label || k).join(", ")}
      </p>
    </details>
  );
}

/** Put the customer on another plan, or renew the one they have. */
export default function PlanDialog({
  org,
  access,
  mode,
  wish,
  onClose,
  onSaved,
}) {
  const renew = mode === "renew";
  const { save, busy } = useSave();
  const list = usePlatform("/plans?size=200");
  const catalog = usePlatform("/plans/catalog");
  const index = useMemo(() => indexCatalog(catalog.data || []), [catalog.data]);
  const plans = plansToOffer(list.data?.data || list.data || [], org.plan_id);

  const [planId, setPlanId] = useState(wish?.plan_id || org.plan_id || "");
  const [cycle, setCycle] = useState(
    wish?.billing_cycle || org.billing_cycle || "Monthly",
  );
  const [status, setStatus] = useState(
    !renew && !wish && org.subscription_status === "Trial" ? "Trial" : "Active",
  );
  const [addons, setAddons] = useState(() => {
    const had = pickedAddons(access.addons);
    if (!wish) return had;
    return Object.fromEntries(
      wish.addons.map((a) => [
        a.addon_id,
        { ends: "", ...had[a.addon_id], quantity: String(a.quantity) },
      ]),
    );
  });
  const [price, setPrice] = useState(() =>
    wish && wish.plan_id !== org.plan_id
      ? BLANK_PRICE
      : savedPrice(access.pricing),
  );
  const [payment, setPayment] = useState(BLANK_PAYMENT);
  const [endsOn, setEndsOn] = useState("");

  const full = usePlatform(planId ? `/plans/${planId}` : null);
  const plan = full.data?.id === planId ? full.data : null;
  const options = useMemo(
    () => addonOptions(plan, access.addons),
    [plan, access.addons],
  );
  const picked = useMemo(
    () => (plan ? keepOffered(addons, options) : {}),
    [plan, addons, options],
  );
  const preview = usePreview(
    plan
      ? {
          plan_id: planId,
          billing_cycle: cycle,
          addons: addonItems(picked),
          ...price,
        }
      : null,
    org.id,
  );
  const quote = plan ? preview.data : null;
  const trial = status === "Trial";
  const lifetime = !trial && cycle === "Lifetime";
  const suggested = trial
    ? org.subscription_expiry_date
    : addPeriod(
        cycle,
        renew ? renewalStart(org.subscription_expiry_date) : new Date(),
      );
  const hadPrice = Object.values(savedPrice(access.pricing)).some(Boolean);
  const over = quote
    ? [
        ["users", "user", "users"],
        ["branches", "branch", "branches"],
      ].filter(
        ([k]) => quote.limits[k] !== null && access.usage[k] > quote.limits[k],
      )
    : [];

  const choosePlan = (id) => {
    setPlanId(id);
    // A price agreed for one plan does not carry over to another by itself.
    setPrice(id === org.plan_id ? savedPrice(access.pricing) : BLANK_PRICE);
  };

  const submit = async (e) => {
    e.preventDefault();
    const body = {
      plan_id: planId,
      billing_cycle: cycle,
      subscription_status: status,
      addons: addonItems(picked),
      ...price,
      subscription_expiry_date: lifetime
        ? ""
        : endOfDay(endsOn || dateInput(suggested)),
      ...(trial ? { amount: 0, notes: payment.notes } : payment),
    };
    const saved = await save(
      "PATCH",
      `/organizations/${org.id}/plan`,
      body,
      renew ? "Renewed" : "Plan changed",
    );
    if (saved) onSaved();
  };

  const error = list.error || catalog.error || full.error;
  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="flex max-h-[92dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl">
        <DialogHeader className="border-b border-border/60 px-5 py-4 text-left">
          <DialogTitle className="text-[16px]">
            {renew ? "Renew" : "Change plan"}
          </DialogTitle>
          <DialogDescription className="text-[12.5px]">
            {renew
              ? `${org.name} stays on ${org.plan?.name || "the same plan"}.`
              : `${org.name} is on ${org.plan?.name || "no plan"} now. Nothing changes until you save.`}
          </DialogDescription>
        </DialogHeader>
        {error ? (
          <div className="p-5">
            <LoadError
              error={error}
              onRetry={() => {
                list.reload();
                catalog.reload();
                full.reload();
              }}
            />
          </div>
        ) : !list.data || !catalog.data ? (
          <Blank className="m-5 h-64" />
        ) : (
          <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
            <div className="relative min-h-0 flex-1 overflow-y-auto">
              <Part title="Billing">
                <Choice
                  label="Billing"
                  value={cycle}
                  options={CYCLES}
                  onChange={setCycle}
                />
              </Part>
              {!renew && (
                <Part title="Plan">
                  <PlanPicker
                    plans={plans}
                    value={planId}
                    onChange={choosePlan}
                    cycle={cycle}
                    currentId={org.plan_id}
                  />
                  {quote &&
                    planId !== org.plan_id &&
                    (quote.lost.length > 0 ||
                      quote.gained.length > 0 ||
                      over.length > 0) && (
                      <div className="mt-3 space-y-2">
                        {(quote.lost.length > 0 || over.length > 0) && (
                          <div className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-2.5 text-rose-900 dark:text-rose-200">
                            <ModuleNames
                              title="They lose"
                              keys={quote.lost}
                              index={index}
                              tone="lost"
                            />
                            {over.map(([k, one, many]) => (
                              <p key={k} className="mt-1 text-[12.5px]">
                                They have{" "}
                                {limitText(access.usage[k], one, many)}, but
                                this allows {quote.limits[k]}.
                              </p>
                            ))}
                          </div>
                        )}
                        {quote.gained.length > 0 && (
                          <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-2.5 text-emerald-900 dark:text-emerald-200">
                            <ModuleNames
                              title="They get"
                              keys={quote.gained}
                              index={index}
                            />
                          </div>
                        )}
                      </div>
                    )}
                </Part>
              )}
              {plan && options.length > 0 && (
                <Part title="Add-ons">
                  <div className="overflow-hidden rounded-lg border border-border/70">
                    <AddonPicker
                      options={options}
                      value={picked}
                      onChange={setAddons}
                      cycle={cycle}
                      included={plan.features}
                    />
                  </div>
                </Part>
              )}
              <Part title="Special price">
                <PriceFields
                  value={price}
                  onChange={(c) => setPrice((v) => ({ ...v, ...c }))}
                  plan={plan}
                />
                {hadPrice && planId !== org.plan_id && (
                  <p className="mt-2 text-[12px] text-amber-700 dark:text-amber-400">
                    Their special price was for {org.plan?.name}. Enter it again
                    if it still counts.
                  </p>
                )}
              </Part>
              <Part title={trial ? "Trial" : "Payment"}>
                <div className="mb-4 flex flex-wrap items-end gap-x-6 gap-y-4">
                  {!renew && (
                    <Choice
                      label="Status"
                      value={status}
                      onChange={(s) => {
                        setStatus(s);
                        setEndsOn("");
                      }}
                      options={[
                        { id: "Active", label: "Paid plan" },
                        { id: "Trial", label: "Free trial" },
                      ]}
                    />
                  )}
                  {!lifetime && (
                    <Field label="Ends on" htmlFor="pd-ends" className="w-44">
                      <input
                        id="pd-ends"
                        type="date"
                        required
                        value={endsOn || dateInput(suggested)}
                        onChange={(e) => setEndsOn(e.target.value)}
                        className={inputClass}
                      />
                    </Field>
                  )}
                </div>
                {!trial && (
                  <PaymentFields
                    value={payment}
                    onChange={(c) => setPayment((v) => ({ ...v, ...c }))}
                    total={quote?.pricing.total}
                    lifetime={lifetime}
                  />
                )}
              </Part>
            </div>
            <div className="border-t border-border bg-background px-5 py-3.5">
              {preview.error ? (
                <p role="alert" className="text-[12.5px] text-rose-600">
                  {preview.error.message}
                </p>
              ) : (
                <Bill pricing={quote?.pricing} waiting={preview.waiting} />
              )}
              <div className="mt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={busy}
                  className={quietButton}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    busy || !quote || preview.waiting || Boolean(preview.error)
                  }
                  className={primaryButton}
                >
                  {busy ? "Saving…" : renew ? "Renew" : "Save plan"}
                </button>
              </div>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
