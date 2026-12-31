"use client";

import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Calendar,
  Check,
  Copy,
  CreditCard,
  Eye,
  EyeOff,
  GitBranch,
  KeyRound,
  Layers,
  Mail,
  PackagePlus,
  Pencil,
  Phone,
  Tag as PriceTag,
  RefreshCw,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  addonItems,
  addonOptions,
  addPeriod,
  CYCLES,
  cycleOf,
  dateInput,
  endOfDay,
  keepOffered,
  makePassword,
} from "@/lib/customers";
import { isOldPlan, limitText } from "@/lib/plans";
import { formatDay, usePlatform } from "@/lib/platform";
import { cn } from "@/lib/utils";
import { Field, useSave } from "../plans/shared";
import {
  AdminPage,
  Blank,
  cardClass,
  LoadError,
  Panel,
  primaryButton,
  quietButton,
} from "../ui";
import AddonPicker from "./AddonPicker";
import BusinessFields, { BLANK_BUSINESS } from "./BusinessFields";
import PaymentFields, { BLANK_PAYMENT } from "./PaymentFields";
import PlanPicker, { plansToOffer } from "./PlanPicker";
import PriceFields, { BLANK_PRICE } from "./PriceFields";
import {
  Bill,
  Choice,
  Fact,
  formInputClass,
  IconInput,
  usePreview,
} from "./shared";

const STEPS = [
  { title: "Business", subtitle: "Identity & contact", icon: Building2 },
  { title: "Plan & billing", subtitle: "Tier & cycle", icon: Layers },
  {
    title: "Add-ons & price",
    subtitle: "Extras & discount",
    icon: PackagePlus,
  },
  { title: "Owner & review", subtitle: "Login & payment", icon: UserRound },
];

function Steps({ step, reached, onGo }) {
  return (
    <nav aria-label="Setup steps" className="mb-4">
      <ol className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        {STEPS.map((s, i) => {
          const done = i < step;
          const here = i === step;
          const clickable = i <= reached && !here;
          return (
            <li key={s.title}>
              <button
                type="button"
                disabled={!clickable}
                aria-current={here ? "step" : undefined}
                onClick={() => onGo(i)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 disabled:cursor-default",
                  here
                    ? "border-emerald-500/60 bg-card shadow-xs ring-1 ring-emerald-500/20"
                    : done
                      ? "cursor-pointer border-border/80 bg-card/70 hover:border-emerald-500/40 hover:bg-card"
                      : "border-border/60 bg-muted/30 opacity-75",
                )}
              >
                <span
                  className={cn(
                    "flex size-7.5 shrink-0 items-center justify-center rounded-lg border text-[12px] font-bold transition-colors",
                    done
                      ? "border-emerald-500/30 bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                      : here
                        ? "border-emerald-600 bg-emerald-600 text-white"
                        : "border-border bg-background text-muted-foreground",
                  )}
                >
                  {done ? <Check className="size-3.5 stroke-[2.75]" /> : i + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span
                    className={cn(
                      "block truncate text-[12.5px] font-semibold leading-tight",
                      here
                        ? "text-foreground"
                        : done
                          ? "text-foreground"
                          : "text-muted-foreground",
                    )}
                  >
                    {s.title}
                  </span>
                  <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">
                    {s.subtitle}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function CreateForm({ plans, step, setStep }) {
  const router = useRouter();
  const { save, busy } = useSave();
  const [reached, setReached] = useState(0);
  const [business, setBusiness] = useState(BLANK_BUSINESS);
  const [logo, setLogo] = useState(null);
  const [planId, setPlanId] = useState("");
  const [cycle, setCycle] = useState("Monthly");
  const [start, setStart] = useState("Trial");
  const [trialDays, setTrialDays] = useState("14");
  const [endsOn, setEndsOn] = useState("");
  const [addons, setAddons] = useState({});
  const [price, setPrice] = useState(BLANK_PRICE);
  const [payment, setPayment] = useState(BLANK_PAYMENT);
  const [owner, setOwner] = useState({
    owner_name: "",
    owner_email: "",
    owner_phone: "",
    owner_password: "",
    branch_name: "Main Branch",
  });
  const [seePassword, setSeePassword] = useState(true);
  const [copied, setCopied] = useState(false);
  const patch = (setter) => (change) => setter((v) => ({ ...v, ...change }));
  const top = useRef(null);
  const leaving = useRef(false);

  const dirty = Boolean(business.name || planId || owner.owner_name);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e) => !leaving.current && e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  // The list has prices; the full plan has its add-ons.
  const chosen = plans.find((p) => p.id === planId);
  const full = usePlatform(planId ? `/plans/${planId}` : null);
  const plan = full.data?.id === planId ? full.data : null;
  const options = useMemo(() => addonOptions(plan), [plan]);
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
  );
  const quote = plan ? preview.data : null;
  const paid = start === "Active";
  const lifetime = paid && cycle === "Lifetime";
  const end = !paid
    ? new Date(Date.now() + (Number(trialDays) || 0) * 86400000)
    : lifetime
      ? null
      : endsOn
        ? endOfDay(endsOn)
        : addPeriod(cycle);

  const choosePlan = (id) => {
    setPlanId(id);
    const next = plans.find((p) => p.id === id);
    if (Number(next?.trial_days) > 0) setTrialDays(String(next.trial_days));
  };

  const go = (next) => {
    setStep(next);
    setReached((r) => Math.max(r, next));
    if (next === 3)
      setOwner((o) => ({
        ...o,
        owner_email: o.owner_email || business.email,
        owner_phone: o.owner_phone || business.phone,
        owner_password: o.owner_password || makePassword(),
      }));
    requestAnimationFrame(() => {
      top.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
      top.current?.focus({ preventScroll: true });
    });
  };

  const copyPassword = async () => {
    if (!owner.owner_password) return;
    try {
      await navigator.clipboard.writeText(owner.owner_password);
      setCopied(true);
      toast.success("Password copied");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Couldn't copy password");
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    if (step < 3) return go(step + 1);
    const body = new FormData();
    const add = (values) => {
      for (const [k, v] of Object.entries(values))
        if (v !== "" && v !== null && v !== undefined) body.append(k, v);
    };
    add(business);
    add(owner);
    add({
      branch_phone: business.phone,
      branch_address: business.address,
      plan_id: planId,
      billing_cycle: cycle === "Lifetime" && !paid ? "Monthly" : cycle,
      subscription_status: start,
      addons: JSON.stringify(addonItems(picked)),
      ...price,
      ...(paid
        ? {
            ...payment,
            subscription_expiry_date: endsOn ? endOfDay(endsOn) : "",
          }
        : { trial_days: trialDays }),
    });
    if (logo) body.append("logo", logo);
    const made = await save(
      "POST",
      "/organizations/create",
      body,
      `${business.name} created`,
    );
    if (made) {
      leaving.current = true;
      router.push(`/admin/customers?open=${made.organization.id}`);
    }
  };

  const nextDisabled =
    busy || (step >= 1 && !planId) || (step >= 2 && Boolean(preview.error));

  const nextStepTitle = step < 3 ? STEPS[step + 1].title : null;

  return (
    <form onSubmit={submit} className="w-full">
      <Steps step={step} reached={reached} onGo={go} />

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-4">
          <section
            key={step}
            ref={top}
            tabIndex={-1}
            aria-label={`Step ${step + 1} of 4, ${STEPS[step].title}`}
            className="min-w-0 scroll-mt-4 space-y-4 duration-200 animate-in fade-in slide-in-from-right-2 focus:outline-none motion-reduce:animate-none"
          >
            {step === 0 && (
              <Panel
                title="Business profile"
                note="Organization identity, contact details, and logo"
                icon={Building2}
                bodyClassName="p-4 sm:p-5"
              >
                <BusinessFields
                  value={business}
                  onChange={patch(setBusiness)}
                  logo={logo}
                  onLogo={setLogo}
                />
              </Panel>
            )}

            {step === 1 && (
              <>
                <Panel
                  title="Choose a plan"
                  note="Select the subscription tier for this customer"
                  icon={Layers}
                  bodyClassName="p-4 sm:p-5"
                  action={
                    <Choice
                      label="Billing"
                      value={cycle}
                      options={CYCLES}
                      onChange={setCycle}
                    />
                  }
                >
                  <PlanPicker
                    plans={plans}
                    value={planId}
                    onChange={choosePlan}
                    cycle={cycle}
                  />
                  {chosen && isOldPlan(chosen) && (
                    <p className="mt-3 rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-[12px] text-amber-800 dark:text-amber-300">
                      This is an old plan. It has no add-ons, and you will have
                      to move this customer later.
                    </p>
                  )}
                </Panel>

                <Panel
                  title="How they start"
                  note="Begin with a free trial or activate as a paid subscription"
                  icon={CreditCard}
                  bodyClassName="p-4 sm:p-5"
                >
                  <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
                    <div>
                      <p className="mb-1.5 text-[12px] font-semibold text-foreground">
                        Starting status
                      </p>
                      <Choice
                        label="Start"
                        value={start}
                        onChange={setStart}
                        options={[
                          { id: "Trial", label: "Free trial" },
                          { id: "Active", label: "Paid from today" },
                        ]}
                      />
                    </div>
                    {paid ? (
                      !lifetime && (
                        <Field
                          label="Paid until"
                          htmlFor="cu-ends"
                          className="w-52"
                        >
                          <div className="relative">
                            <Calendar
                              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground/80"
                              aria-hidden="true"
                            />
                            <input
                              id="cu-ends"
                              type="date"
                              min={dateInput(new Date())}
                              value={endsOn || dateInput(addPeriod(cycle))}
                              onChange={(e) => setEndsOn(e.target.value)}
                              className={cn(
                                formInputClass,
                                "pl-9.5 tabular-nums",
                              )}
                            />
                          </div>
                        </Field>
                      )
                    ) : (
                      <Field
                        label="Trial length"
                        htmlFor="cu-trial"
                        required
                        className="w-36"
                      >
                        <div className="relative flex items-center">
                          <input
                            id="cu-trial"
                            type="number"
                            min="1"
                            max="365"
                            step="1"
                            required
                            value={trialDays}
                            onChange={(e) => setTrialDays(e.target.value)}
                            className={cn(formInputClass, "pr-12 tabular-nums")}
                          />
                          <span className="pointer-events-none absolute right-0 top-0 bottom-0 flex w-11 items-center justify-center rounded-r-lg border-l border-border bg-muted/50 text-[11.5px] font-medium text-muted-foreground">
                            days
                          </span>
                        </div>
                      </Field>
                    )}
                  </div>
                </Panel>
              </>
            )}

            {step === 2 &&
              (full.error ? (
                <LoadError error={full.error} onRetry={full.reload} />
              ) : !plan ? (
                <Blank className="h-56" />
              ) : (
                <>
                  <Panel
                    title="Add-ons"
                    note={`Available extras for ${plan.name}`}
                    icon={PackagePlus}
                    bodyClassName="p-0"
                  >
                    <AddonPicker
                      options={options}
                      value={picked}
                      onChange={setAddons}
                      cycle={cycle}
                      included={plan.features}
                    />
                  </Panel>
                  <Panel
                    title="Special pricing"
                    note="Optional override agreed with this customer only"
                    icon={PriceTag}
                    bodyClassName="p-4 sm:p-5"
                  >
                    <PriceFields
                      value={price}
                      onChange={patch(setPrice)}
                      plan={plan}
                    />
                  </Panel>
                </>
              ))}

            {step === 3 && (
              <>
                <Panel
                  title="Owner account"
                  note="First user who can sign in. Login details are emailed automatically."
                  icon={UserRound}
                  bodyClassName="p-4 sm:p-5"
                >
                  <div className="grid gap-3.5 sm:grid-cols-2">
                    <Field label="Owner full name" htmlFor="ow-name" required>
                      <IconInput
                        icon={UserRound}
                        id="ow-name"
                        required
                        maxLength={150}
                        placeholder="e.g. Kasun Perera"
                        value={owner.owner_name}
                        onChange={(e) =>
                          patch(setOwner)({ owner_name: e.target.value })
                        }
                      />
                    </Field>
                    <Field label="Phone number" htmlFor="ow-phone" optional>
                      <IconInput
                        icon={Phone}
                        id="ow-phone"
                        type="tel"
                        placeholder="077 123 4567"
                        value={owner.owner_phone}
                        onChange={(e) =>
                          patch(setOwner)({ owner_phone: e.target.value })
                        }
                      />
                    </Field>
                    <Field label="Sign-in email" htmlFor="ow-email" required>
                      <IconInput
                        icon={Mail}
                        id="ow-email"
                        type="email"
                        required
                        autoComplete="off"
                        placeholder="owner@company.com"
                        value={owner.owner_email}
                        onChange={(e) =>
                          patch(setOwner)({ owner_email: e.target.value })
                        }
                      />
                    </Field>
                    <Field
                      label="First branch name"
                      htmlFor="ow-branch"
                      required
                    >
                      <IconInput
                        icon={GitBranch}
                        id="ow-branch"
                        required
                        maxLength={120}
                        placeholder="Main Branch"
                        value={owner.branch_name}
                        onChange={(e) =>
                          patch(setOwner)({ branch_name: e.target.value })
                        }
                      />
                    </Field>
                    <Field
                      label="Initial password"
                      htmlFor="ow-pass"
                      required
                      hint="At least 8 characters. Copy it now if you'd like to share manually."
                      className="sm:col-span-2"
                    >
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <div className="relative min-w-0 flex-1">
                          <KeyRound
                            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground/80"
                            aria-hidden="true"
                          />
                          <input
                            id="ow-pass"
                            type={seePassword ? "text" : "password"}
                            required
                            minLength={8}
                            autoComplete="new-password"
                            value={owner.owner_password}
                            onChange={(e) =>
                              patch(setOwner)({
                                owner_password: e.target.value,
                              })
                            }
                            className={cn(
                              formInputClass,
                              "pl-9.5 pr-10 font-mono",
                            )}
                          />
                          <button
                            type="button"
                            aria-label={
                              seePassword ? "Hide password" : "Show password"
                            }
                            onClick={() => setSeePassword((v) => !v)}
                            className="absolute right-1.5 top-1/2 flex size-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
                          >
                            {seePassword ? (
                              <EyeOff className="size-3.5" />
                            ) : (
                              <Eye className="size-3.5" />
                            )}
                          </button>
                        </div>
                        <div className="flex shrink-0 gap-2">
                          <button
                            type="button"
                            onClick={copyPassword}
                            className={cn(quietButton, "h-9.5 px-3")}
                          >
                            {copied ? (
                              <Check className="size-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="size-3.5" />
                            )}
                            {copied ? "Copied" : "Copy"}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              patch(setOwner)({
                                owner_password: makePassword(),
                              })
                            }
                            className={cn(quietButton, "h-9.5 px-3")}
                          >
                            <RefreshCw className="size-3.5" />
                            Generate
                          </button>
                        </div>
                      </div>
                    </Field>
                  </div>
                </Panel>

                {paid && (
                  <Panel
                    title="Initial payment"
                    note="Record the opening invoice payment"
                    icon={CreditCard}
                    bodyClassName="p-4 sm:p-5"
                  >
                    <PaymentFields
                      value={payment}
                      onChange={patch(setPayment)}
                      total={quote?.pricing.total}
                      lifetime={lifetime}
                    />
                  </Panel>
                )}
              </>
            )}
          </section>

          {/* Clean In-Flow Step Action Bar */}
          <div
            className={cn(
              cardClass,
              "flex flex-wrap items-center justify-between gap-3 px-4 py-3",
            )}
          >
            <div>
              {step === 0 ? (
                <Link
                  href="/admin/customers"
                  className={cn(quietButton, "h-9")}
                >
                  Cancel
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => go(step - 1)}
                  className={cn(quietButton, "h-9")}
                >
                  <ArrowLeft className="size-3.5" />
                  Previous: {STEPS[step - 1].title}
                </button>
              )}
            </div>

            <div className="flex items-center gap-3">
              <span className="hidden text-[12px] font-medium text-muted-foreground tabular-nums sm:inline">
                Step {step + 1} of {STEPS.length}
              </span>
              <button
                type="submit"
                disabled={nextDisabled}
                className={cn(primaryButton, "h-9 px-4")}
              >
                {step < 3 ? (
                  <>
                    Next: {nextStepTitle}
                    <ArrowRight className="size-3.5" />
                  </>
                ) : busy ? (
                  "Creating…"
                ) : (
                  <>
                    <Check className="size-3.5" />
                    Create customer
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Sticky Live Summary Sidebar */}
        <aside
          aria-label="Customer summary"
          className={cn(cardClass, "overflow-hidden lg:sticky lg:top-4")}
        >
          <div className="flex items-start justify-between gap-2 border-b border-border/60 bg-muted/20 px-4 py-3">
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Live summary
              </p>
              <p className="mt-0.5 truncate text-[14.5px] font-semibold text-foreground">
                {business.name || "New customer"}
              </p>
              <p className="truncate text-[11.5px] text-muted-foreground">
                {[business.city, business.phone].filter(Boolean).join(" · ") ||
                  "Enter business details"}
              </p>
            </div>
            {step > 0 && (
              <button
                type="button"
                onClick={() => go(0)}
                className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md px-1.5 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-500/10 dark:text-emerald-400"
              >
                <Pencil className="size-3" /> Edit
              </button>
            )}
          </div>

          <div className="px-4 py-3.5">
            {!chosen ? (
              <p className="text-[12.5px] text-muted-foreground">
                Select a plan on step 2 to see pricing and limits.
              </p>
            ) : preview.error ? (
              <p role="alert" className="text-[12.5px] text-rose-600">
                {preview.error.message}
              </p>
            ) : quote ? (
              <Bill pricing={quote.pricing} waiting={preview.waiting} />
            ) : (
              <Blank className="h-20" />
            )}
          </div>

          {quote && (
            <dl className="border-t border-border/60 bg-muted/10 px-4 py-2.5 text-[12.5px]">
              <Fact label="Plan">
                <span className="inline-flex items-center gap-1.5">
                  <span>{chosen?.name}</span>
                  {step !== 1 && reached >= 1 && (
                    <button
                      type="button"
                      onClick={() => go(1)}
                      className="cursor-pointer text-[11px] font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
                    >
                      Change
                    </button>
                  )}
                </span>
              </Fact>
              <Fact label="Users">
                {limitText(quote.limits.users ?? -1, "user", "users")}
              </Fact>
              <Fact label="Branches">
                {limitText(quote.limits.branches ?? -1, "branch", "branches")}
              </Fact>
              <Fact label="Modules">{quote.modules.length}</Fact>
              <Fact label={paid ? "Paid until" : "Trial until"}>
                {end ? formatDay(end) : "Lifetime"}
              </Fact>
              <Fact label="Billing">
                {
                  cycleOf(cycle === "Lifetime" && !paid ? "Monthly" : cycle)
                    .label
                }
              </Fact>
            </dl>
          )}
        </aside>
      </div>
    </form>
  );
}

export default function CustomerCreate() {
  const [step, setStep] = useState(0);
  const { data, error, reload } = usePlatform("/plans?size=200");

  return (
    <AdminPage
      title="New customer"
      text="Onboard a business, pick their plan & add-ons, and create the owner login."
      icon={Building2}
      maxWidth="max-w-none"
      badge={
        <span className="rounded-md border border-border bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground tabular-nums">
          Step {step + 1} of {STEPS.length}
        </span>
      }
      action={
        <Link href="/admin/customers" className={quietButton}>
          <ArrowLeft className="size-3.5" />
          Back to customers
        </Link>
      }
    >
      {error ? (
        <LoadError error={error} onRetry={reload} />
      ) : data ? (
        <CreateForm
          plans={plansToOffer(data.data || data)}
          step={step}
          setStep={setStep}
        />
      ) : (
        <Blank className="h-96" />
      )}
    </AdminPage>
  );
}
