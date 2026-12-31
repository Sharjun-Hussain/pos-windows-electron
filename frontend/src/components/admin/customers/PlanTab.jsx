"use client";

import {
  CalendarClock,
  CreditCard,
  PackagePlus,
  Tag as PriceTag,
  RefreshCw,
} from "lucide-react";
import { useMemo, useState } from "react";
import { addonItems, addonOptions, pickedAddons } from "@/lib/customers";
import { daysText, formatDay, usePlatform } from "@/lib/platform";
import { cn } from "@/lib/utils";
import { Field, Tag, useSave } from "../plans/shared";
import {
  Blank,
  inputClass,
  LoadError,
  Panel,
  primaryButton,
  quietButton,
} from "../ui";
import AddonPicker from "./AddonPicker";
import CustomerInvoices from "./CustomerInvoices";
import PlanDialog from "./PlanDialog";
import { CustomerRequest } from "./PlanRequests";
import PriceFields, { savedPrice } from "./PriceFields";
import { Bill } from "./shared";

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function SaveBar({ show, busy, onReset, label = "Save" }) {
  if (!show) return null;
  return (
    <div className="flex justify-end gap-2 border-t border-border/60 px-4 py-3">
      <button
        type="button"
        onClick={onReset}
        disabled={busy}
        className={quietButton}
      >
        Undo
      </button>
      <button type="submit" disabled={busy} className={primaryButton}>
        {busy ? "Saving…" : label}
      </button>
    </div>
  );
}

function Addons({ org, access, plan, onSaved }) {
  const { save, busy } = useSave();
  const saved = useMemo(() => pickedAddons(access.addons), [access.addons]);
  const [picked, setPicked] = useState(saved);
  const options = useMemo(
    () => addonOptions(plan, access.addons),
    [plan, access.addons],
  );
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (
          await save(
            "PUT",
            `/organizations/${org.id}/addons`,
            { addons: addonItems(picked) },
            "Add-ons saved",
          )
        )
          onSaved();
      }}
    >
      <Panel title="Add-ons" icon={PackagePlus} bodyClassName="p-0">
        <AddonPicker
          options={options}
          value={picked}
          onChange={setPicked}
          cycle={org.billing_cycle || "Monthly"}
          included={plan.features}
        />
        <SaveBar
          show={!same(addonItems(picked), addonItems(saved))}
          busy={busy}
          onReset={() => setPicked(saved)}
          label="Save add-ons"
        />
      </Panel>
    </form>
  );
}

function SpecialPrice({ org, access, onSaved }) {
  const { save, busy } = useSave();
  const saved = useMemo(() => savedPrice(access.pricing), [access.pricing]);
  const [price, setPrice] = useState(saved);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (
          await save(
            "PATCH",
            `/organizations/${org.id}/pricing`,
            price,
            "Price saved",
          )
        )
          onSaved();
      }}
    >
      <Panel
        title="Special price"
        note="Only for this customer. Empty means the normal price."
        icon={PriceTag}
        bodyClassName="p-0"
      >
        <div className="p-4">
          <PriceFields
            value={price}
            onChange={(c) => setPrice((v) => ({ ...v, ...c }))}
            plan={org.plan}
          />
        </div>
        <SaveBar
          show={!same(price, saved)}
          busy={busy}
          onReset={() => setPrice(saved)}
          label="Save price"
        />
      </Panel>
    </form>
  );
}

function ExtendTrial({ org, onSaved }) {
  const { save, busy } = useSave();
  const [days, setDays] = useState("14");
  const end = org.subscription_expiry_date;
  const from = end && new Date(end) > new Date() ? new Date(end) : new Date();
  const until = new Date(from.getTime() + (Number(days) || 0) * 86400000);
  return (
    <Panel title="More trial days" icon={CalendarClock}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (
            await save(
              "PATCH",
              `/organizations/${org.id}/extend-trial`,
              { days: Number(days) },
              `${days} days added`,
            )
          )
            onSaved();
        }}
        className="flex flex-wrap items-end gap-3"
      >
        <Field label="Days to add" htmlFor="tr-days" className="w-28">
          <input
            id="tr-days"
            type="number"
            min="1"
            max="365"
            step="1"
            required
            value={days}
            onChange={(e) => setDays(e.target.value)}
            className={cn(inputClass, "tabular-nums")}
          />
        </Field>
        <button type="submit" disabled={busy} className={quietButton}>
          {busy ? "Adding…" : "Add days"}
        </button>
        <p className="pb-2 text-[12px] text-muted-foreground">
          The trial will end on {formatDay(until)}.
        </p>
      </form>
    </Panel>
  );
}

export default function PlanTab({ org, access, canEdit, onSaved }) {
  const [dialog, setDialog] = useState(null);
  // What the customer asked for, to fill the form with.
  const [wish, setWish] = useState(null);
  const [saves, setSaves] = useState(0);
  const plan = usePlatform(
    canEdit && org.plan_id ? `/plans/${org.plan_id}` : null,
  );
  const onTrial =
    org.subscription_status === "Trial" || org.state === "expired";
  // Saved again elsewhere: start the small forms from the new values.
  const stamp = JSON.stringify([access.addons, savedPrice(access.pricing)]);

  return (
    <div className="space-y-4">
      <CustomerRequest
        key={saves}
        org={org}
        canEdit={canEdit}
        onOpen={(request) => {
          setWish(request);
          setDialog("change");
        }}
      />
      <Panel
        title={org.plan?.name || org.subscription_tier || "No plan"}
        note={`${org.billing_cycle || "Monthly"} billing. ${daysText(org.days_left)}${org.subscription_expiry_date && org.days_left <= 3650 ? `, ${formatDay(org.subscription_expiry_date)}` : ""}`}
        icon={CreditCard}
        action={
          <>
            {org.plan?.archived_at && <Tag>Archived</Tag>}
            {access.plan && access.plan.catalog_version < 2 && (
              <Tag tone="warn">Old plan</Tag>
            )}
          </>
        }
      >
        <Bill pricing={access.pricing} />
        {canEdit && (
          <div className="mt-4 flex flex-wrap gap-2">
            {org.plan_id && (
              <button
                type="button"
                onClick={() => setDialog("renew")}
                className={primaryButton}
              >
                <RefreshCw className="size-3.5" />
                {org.subscription_status === "Trial"
                  ? "Start paid plan"
                  : "Renew"}
              </button>
            )}
            <button
              type="button"
              onClick={() => setDialog("change")}
              className={quietButton}
            >
              Change plan
            </button>
          </div>
        )}
      </Panel>

      <CustomerInvoices
        key={`i${saves}`}
        org={org}
        canEdit={canEdit}
        onSaved={onSaved}
      />

      {canEdit && onTrial && <ExtendTrial org={org} onSaved={onSaved} />}

      {/* People who can only look see add-ons and prices in the bill above. */}
      {plan.error ? (
        <LoadError error={plan.error} onRetry={plan.reload} />
      ) : plan.data ? (
        <Addons
          key={`a${stamp}`}
          org={org}
          access={access}
          plan={plan.data}
          onSaved={onSaved}
        />
      ) : (
        canEdit && org.plan_id && <Blank className="h-40" />
      )}
      {canEdit && org.plan_id && (
        <SpecialPrice
          key={`p${stamp}`}
          org={org}
          access={access}
          onSaved={onSaved}
        />
      )}

      {dialog && (
        <PlanDialog
          org={org}
          access={access}
          mode={dialog}
          wish={wish}
          onClose={() => {
            setDialog(null);
            setWish(null);
          }}
          onSaved={() => {
            setDialog(null);
            setWish(null);
            // Look again: saving a plan settles the request.
            setSaves((n) => n + 1);
            onSaved();
          }}
        />
      )}
    </div>
  );
}
