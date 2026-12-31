"use client";

import {
  ArrowLeft,
  CreditCard,
  Info,
  Layers,
  PackagePlus,
  Pencil,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Switch } from "@/components/ui/switch";
import {
  EVERYTHING,
  indexCatalog,
  isOldPlan,
  limitText,
  NEW_PLAN,
  suiteCounts,
  yearlyFor,
  yearlySaving,
} from "@/lib/plans";
import { formatLkr, usePlatform } from "@/lib/platform";
import { cn } from "@/lib/utils";
import {
  AdminPage,
  Blank,
  cardClass,
  inputClass,
  LoadError,
  Panel,
  primaryButton,
  quietButton,
} from "../ui";
import ModulePicker from "./ModulePicker";
import { Field, MoneyInput, SwitchRow, switchClass, useSave } from "./shared";

const num = (v) => (v === null || v === undefined ? "" : String(Number(v)));

const price = (v) => (Number(v) > 0 ? num(v) : "");

const BLANK = {
  name: "",
  description: "",
  price_monthly: "",
  price_yearly: "",
  max_users: "1",
  max_branches: "1",
  trial_days: "14",
  is_public: false,
  is_active: true,
  features: ["pos_billing", "inventory_basic"],
  offers: {},
};

/** Fill the form from a saved plan, or from the plan being copied. */
const fromPlan = (plan, copy) => ({
  name: copy ? "" : plan.name || "",
  description: plan.description || "",
  price_monthly: price(plan.price_monthly),
  price_yearly: price(plan.price_yearly),
  max_users: num(plan.max_users),
  max_branches: num(plan.max_branches),
  trial_days: num(plan.trial_days ?? 0),
  is_public: copy ? false : Boolean(plan.is_public),
  is_active: copy ? true : Boolean(plan.is_active),
  features: (copy ? plan.copy_features : plan.features) || [],
  offers: Object.fromEntries(
    (plan.addon_links || []).map((l) => [
      l.addon_id,
      {
        included: String(l.included_quantity || 0),
        monthly: num(l.price_monthly),
        yearly: num(l.price_yearly),
      },
    ]),
  ),
});

function LimitField({ id, label, value, onChange }) {
  const unlimited = Number(value) < 0;
  return (
    <Field label={label} htmlFor={id}>
      <div className="flex items-center gap-3">
        <input
          id={id}
          type="number"
          min="1"
          step="1"
          required={!unlimited}
          disabled={unlimited}
          value={unlimited ? "" : value}
          placeholder={unlimited ? "No limit" : ""}
          onChange={(e) => onChange(e.target.value)}
          className={cn(inputClass, "min-w-0 flex-1 tabular-nums")}
        />
        <label
          htmlFor={`${id}-all`}
          className="flex cursor-pointer items-center gap-2 text-[12px] text-muted-foreground"
        >
          <Switch
            id={`${id}-all`}
            checked={unlimited}
            onCheckedChange={(v) => onChange(v ? "-1" : "1")}
            className={switchClass}
          />
          Unlimited
        </label>
      </div>
    </Field>
  );
}

function OfferRow({ addon, offer, onChange, alreadyIn }) {
  const on = Boolean(offer);
  const set = (patch) => onChange({ ...offer, ...patch });
  const id = `offer-${addon.id}`;
  return (
    <li className="px-4 py-3">
      <div className="flex items-center justify-between gap-4">
        <label htmlFor={id} className="min-w-0 cursor-pointer">
          <span className="block text-[12.5px] font-semibold text-foreground">
            {addon.name}
          </span>
          <span className="block text-[11.5px] text-muted-foreground">
            {formatLkr(addon.price_monthly)} a month
            {addon.unit_label && ` per ${addon.unit_label}`}
            {!addon.is_active && ". Switched off"}
            {alreadyIn && ". This plan already has these modules"}
          </span>
        </label>
        <Switch
          id={id}
          checked={on}
          onCheckedChange={(v) =>
            onChange(v ? { included: "0", monthly: "", yearly: "" } : null)
          }
          className={switchClass}
        />
      </div>
      {on && (
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <Field label="Price a month on this plan" htmlFor={`${id}-m`}>
            <MoneyInput
              id={`${id}-m`}
              value={offer.monthly}
              onChange={(e) => set({ monthly: e.target.value })}
              placeholder={`${num(addon.price_monthly)} (normal)`}
            />
          </Field>
          <Field label="Price a year on this plan" htmlFor={`${id}-y`}>
            <MoneyInput
              id={`${id}-y`}
              value={offer.yearly}
              onChange={(e) => set({ yearly: e.target.value })}
              placeholder={`${num(addon.price_yearly)} (normal)`}
            />
          </Field>
          {addon.kind === "quantity" && (
            <Field label="Free with the plan" htmlFor={`${id}-q`}>
              <input
                id={`${id}-q`}
                type="number"
                min="0"
                step="1"
                value={offer.included}
                onChange={(e) => set({ included: e.target.value })}
                className={cn(inputClass, "tabular-nums")}
              />
            </Field>
          )}
        </div>
      )}
    </li>
  );
}

function Summary({ form, catalog, addons }) {
  const groups = suiteCounts(catalog, form.features);
  const total = indexCatalog(catalog).size;
  const count = groups.reduce((n, g) => n + g.on, 0);
  const saving = yearlySaving(form.price_monthly, form.price_yearly);
  const offered = addons.filter((a) => form.offers[a.id]);
  return (
    <aside
      aria-label="Plan summary"
      className={cn(cardClass, "overflow-hidden lg:sticky lg:top-4")}
    >
      <div className="border-b border-border/60 px-4 py-4">
        <p className="break-words text-[15px] font-semibold text-foreground">
          {form.name || "New plan"}
        </p>
        <p className="mt-2 text-[24px] font-bold leading-none tracking-tight text-foreground tabular-nums">
          {formatLkr(form.price_monthly)}
          <span className="ml-1 text-[12px] font-medium tracking-normal text-muted-foreground">
            a month
          </span>
        </p>
        <p className="mt-1.5 text-[12px] text-muted-foreground tabular-nums">
          {Number(form.price_yearly) > 0
            ? `${formatLkr(form.price_yearly)} a year${saving ? `, saves ${saving}%` : ""}`
            : "No yearly price"}
        </p>
      </div>
      <dl className="space-y-2.5 px-4 py-3.5 text-[12.5px]">
        {[
          ["Users", limitText(form.max_users || 0, "user", "users")],
          ["Branches", limitText(form.max_branches || 0, "branch", "branches")],
          [
            "Free trial",
            Number(form.trial_days) > 0
              ? limitText(form.trial_days, "day", "days")
              : "No trial",
          ],
          ["Modules", `${count} of ${total}`],
          ["Add-ons offered", String(offered.length)],
        ].map(([label, value]) => (
          <div key={label} className="flex justify-between gap-3">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="font-semibold text-foreground tabular-nums">
              {value}
            </dd>
          </div>
        ))}
      </dl>
      {groups.length > 0 && (
        <ul className="space-y-1.5 border-t border-border/60 px-4 py-3.5">
          {groups.map((g) => (
            <li key={g.id} className="flex items-center gap-2.5 text-[12px]">
              <span className="w-38 shrink-0 truncate text-foreground">
                {g.label}
              </span>
              <span className="h-1 flex-1 overflow-hidden rounded-full bg-muted">
                <span
                  className="block h-full origin-left rounded-full bg-emerald-600 transition-transform duration-300"
                  style={{ transform: `scaleX(${g.on / g.total})` }}
                />
              </span>
              <span className="w-9 text-right text-[11px] text-muted-foreground tabular-nums">
                {g.on}/{g.total}
              </span>
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}

function EditorForm({ plan, copy, catalog, addons }) {
  const router = useRouter();
  const { save, busy } = useSave();
  const editing = Boolean(plan && !copy);
  const old = editing && isOldPlan(plan);
  const [form, setForm] = useState(() => (plan ? fromPlan(plan, copy) : BLANK));
  const [saved] = useState(() => JSON.stringify(form));
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const dirty = JSON.stringify(form) !== saved;
  const leaving = useRef(false);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e) => !leaving.current && e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const everything = form.features.includes(EVERYTHING);
  // What was ticked before "everything" was switched on, so it can come back.
  const before = useRef(everything ? BLANK.features : form.features);
  const has = new Set(form.features);
  const customers = plan?.organization_count || 0;

  const submit = async (e) => {
    e.preventDefault();
    const body = {
      name: form.name,
      description: form.description,
      price_monthly: Number(form.price_monthly || 0),
      price_yearly: Number(form.price_yearly || 0),
      max_users: Number(form.max_users),
      max_branches: Number(form.max_branches),
      trial_days: Number(form.trial_days || 0),
      is_public: form.is_public,
      is_active: form.is_active,
    };
    if (!old) {
      body.features = form.features;
      body.addons = Object.entries(form.offers).map(([addon_id, o]) => ({
        addon_id,
        included_quantity: Number(o.included || 0),
        price_monthly: o.monthly,
        price_yearly: o.yearly,
      }));
    }
    const ok = editing
      ? await save("PUT", `/plans/${plan.id}`, body, "Plan saved")
      : await save(
          "POST",
          "/plans",
          { ...body, catalog_version: NEW_PLAN },
          "Plan created",
        );
    if (ok) {
      leaving.current = true;
      router.push("/admin/plans");
    }
  };

  return (
    <form onSubmit={submit}>
      {old && (
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/25 bg-amber-500/10 px-4 py-3">
          <p className="max-w-2xl text-[12.5px] text-amber-900 dark:text-amber-200">
            This is an old plan. You can change its name, price and limits here.
            To choose modules and add-ons, make a new plan from it.
          </p>
          <Link
            href={`/admin/plans/new?from=${plan.id}`}
            className={quietButton}
          >
            Make a new plan from this
          </Link>
        </div>
      )}
      {copy && isOldPlan(plan) && (
        <p className="mb-3.5 rounded-xl border border-blue-500/20 bg-blue-500/10 px-4 py-3 text-[12.5px] text-blue-900 dark:text-blue-200">
          Copied from {plan.name}. Industry tools like Restaurant and Gold were
          never part of old plans, so check if this plan needs them.
        </p>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0 space-y-4">
          <Panel title="Plan" icon={Pencil}>
            <div className="grid gap-4 sm:grid-cols-[1fr_9rem]">
              <Field label="Plan name" htmlFor="pl-name">
                <input
                  id="pl-name"
                  required
                  maxLength={100}
                  value={form.name}
                  onChange={(e) => set({ name: e.target.value })}
                  placeholder="e.g. Launch"
                  className={inputClass}
                />
              </Field>
              <Field label="Free trial (days)" htmlFor="pl-trial">
                <input
                  id="pl-trial"
                  type="number"
                  min="0"
                  max="365"
                  step="1"
                  value={form.trial_days}
                  onChange={(e) => set({ trial_days: e.target.value })}
                  className={cn(inputClass, "tabular-nums")}
                />
              </Field>
              <Field
                label="Short description"
                htmlFor="pl-desc"
                hint="Customers read this when they sign up."
                className="sm:col-span-2"
              >
                <input
                  id="pl-desc"
                  maxLength={300}
                  value={form.description}
                  onChange={(e) => set({ description: e.target.value })}
                  placeholder="e.g. For one shop starting out"
                  className={inputClass}
                />
              </Field>
            </div>
            <div className="mt-4 grid gap-4 border-t border-border/60 pt-4 sm:grid-cols-2">
              <SwitchRow
                id="pl-active"
                label="Active"
                hint="Can be given to customers"
                checked={form.is_active}
                onChange={(v) => set({ is_active: v })}
              />
              <SwitchRow
                id="pl-public"
                label="Show on signup"
                hint="New customers can pick it themselves"
                checked={form.is_public}
                onChange={(v) => set({ is_public: v })}
              />
            </div>
          </Panel>

          <div className="grid gap-4 md:grid-cols-2">
            <Panel title="Price" icon={CreditCard}>
              <div className="space-y-4">
                <Field label="Every month" htmlFor="pl-month">
                  <MoneyInput
                    id="pl-month"
                    value={form.price_monthly}
                    onChange={(e) => set({ price_monthly: e.target.value })}
                    placeholder="7500"
                  />
                </Field>
                <Field label="Paid once a year" htmlFor="pl-year">
                  <MoneyInput
                    id="pl-year"
                    value={form.price_yearly}
                    onChange={(e) => set({ price_yearly: e.target.value })}
                    placeholder="72000"
                  />
                </Field>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 text-[11.5px] text-muted-foreground">
                    Fill yearly with
                  </span>
                  {[0, 10, 20].map((p) => (
                    <button
                      key={p}
                      type="button"
                      disabled={!(Number(form.price_monthly) > 0)}
                      onClick={() =>
                        set({
                          price_yearly: String(
                            yearlyFor(form.price_monthly, p),
                          ),
                        })
                      }
                      className={cn(quietButton, "h-7 px-2 text-[11.5px]")}
                    >
                      {p ? `${p}% off` : "12 months"}
                    </button>
                  ))}
                </div>
              </div>
            </Panel>
            <Panel title="Limits" icon={Users}>
              <div className="space-y-4">
                <LimitField
                  id="pl-users"
                  label="Users"
                  value={form.max_users}
                  onChange={(v) => set({ max_users: v })}
                />
                <LimitField
                  id="pl-branches"
                  label="Branches"
                  value={form.max_branches}
                  onChange={(v) => set({ max_branches: v })}
                />
                {!old && (
                  <p className="text-[11.5px] text-muted-foreground">
                    Customers can buy more with the extra user and extra branch
                    add-ons.
                  </p>
                )}
              </div>
            </Panel>
          </div>

          {!old && (
            <>
              <Panel
                title="Modules"
                note={
                  everything ? "Everything is included" : `${has.size} included`
                }
                icon={Layers}
                action={
                  <label
                    htmlFor="pl-all"
                    className="flex cursor-pointer items-center gap-2 text-[12px] font-medium text-foreground"
                  >
                    Everything
                    <Switch
                      id="pl-all"
                      checked={everything}
                      onCheckedChange={(v) => {
                        if (v) before.current = form.features;
                        set({ features: v ? [EVERYTHING] : before.current });
                      }}
                      className={switchClass}
                    />
                  </label>
                }
              >
                {everything ? (
                  <p className="text-[12.5px] text-muted-foreground">
                    This plan has every module, and new ones we add later. Tools
                    for one industry, like the kitchen screen, only show for
                    businesses of that type.
                  </p>
                ) : (
                  <ModulePicker
                    catalog={catalog}
                    value={form.features}
                    onChange={(features) => set({ features })}
                  />
                )}
              </Panel>

              <Panel
                title="Add-ons for this plan"
                note="Customers on this plan can buy the ones you switch on"
                icon={PackagePlus}
                bodyClassName="p-0"
              >
                <ul className="divide-y divide-border/50">
                  {addons
                    .filter((a) => a.is_active || form.offers[a.id])
                    .map((a) => (
                      <OfferRow
                        key={a.id}
                        addon={a}
                        offer={form.offers[a.id]}
                        alreadyIn={
                          a.kind === "modules" &&
                          (everything || a.grants.every((k) => has.has(k)))
                        }
                        onChange={(offer) => {
                          const { [a.id]: _, ...rest } = form.offers;
                          set({
                            offers: offer ? { ...rest, [a.id]: offer } : rest,
                          });
                        }}
                      />
                    ))}
                </ul>
                <p className="border-t border-border/60 px-4 py-2.5 text-[11.5px] text-muted-foreground">
                  Leave a price empty to use the normal add-on price.
                </p>
              </Panel>
            </>
          )}
        </div>
        <Summary form={form} catalog={catalog} addons={addons} />
      </div>

      <div className="sticky bottom-0 z-10 -mx-4 -mb-4 mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border bg-background px-4 py-3 sm:-mx-5 sm:px-5 lg:-mx-6 lg:-mb-5 lg:px-6">
        <p className="flex min-w-0 items-center gap-1.5 text-[12px] text-muted-foreground">
          {editing && customers > 0 ? (
            <>
              <Info className="size-3.5 shrink-0" />
              {customers} {customers === 1 ? "customer gets" : "customers get"}{" "}
              new modules and limits as soon as you save.
            </>
          ) : dirty ? (
            "Not saved yet"
          ) : (
            ""
          )}
        </p>
        <div className="ml-auto flex gap-2">
          <Link href="/admin/plans" className={quietButton}>
            Cancel
          </Link>
          <button type="submit" disabled={busy} className={primaryButton}>
            {busy ? "Saving…" : editing ? "Save plan" : "Create plan"}
          </button>
        </div>
      </div>
    </form>
  );
}

/** `id` edits a plan; `from` starts a new plan with another plan's settings. */
export default function PlanEditor({ id, from }) {
  const source = id || from;
  // Always start from the saved plan, never from an older copy in memory.
  const plan = usePlatform(source ? `/plans/${source}` : null, {
    revalidateIfStale: true,
    dedupingInterval: 0,
  });
  const catalog = usePlatform("/plans/catalog");
  const addons = usePlatform("/plans/addons");
  const error = plan.error || catalog.error || addons.error;
  // Taken once. A background reload must never replace what is being typed.
  const [start, setStart] = useState(null);
  const ready =
    catalog.data && addons.data && (!source || (plan.data && !plan.refreshing));
  useEffect(() => {
    if (ready && !start)
      setStart({
        plan: source ? plan.data : null,
        catalog: catalog.data,
        addons: addons.data,
      });
  }, [ready, start, source, plan.data, catalog.data, addons.data]);

  return (
    <AdminPage
      title={id ? plan.data?.name || "Edit plan" : "New plan"}
      text={
        id
          ? "Change what this plan costs and includes."
          : "Set the price, the limits and exactly what it includes."
      }
      icon={Layers}
      action={
        <Link href="/admin/plans" className={quietButton}>
          <ArrowLeft className="size-3.5" /> All plans
        </Link>
      }
    >
      {error && !start ? (
        <LoadError
          error={error}
          onRetry={() => {
            plan.reload();
            catalog.reload();
            addons.reload();
          }}
        />
      ) : !start ? (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
          <Blank className="h-96" />
          <Blank className="h-72" />
        </div>
      ) : (
        <EditorForm
          plan={start.plan}
          copy={!id}
          catalog={start.catalog}
          addons={start.addons}
        />
      )}
    </AdminPage>
  );
}
