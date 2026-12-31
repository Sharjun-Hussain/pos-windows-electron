"use client";

import {
  ChevronDown,
  DatabaseBackup,
  KeyRound,
  Pencil,
  ShieldAlert,
  Store,
} from "lucide-react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { useState } from "react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useTenantTaxonomy } from "@/hooks/useTenantTaxonomy";
import { cycleOf, makePassword } from "@/lib/customers";
import {
  canPlatform,
  daysText,
  formatDay,
  formatLkr,
  isSuperAdmin,
} from "@/lib/platform";
import { cn } from "@/lib/utils";
import { Field, SwitchRow, useSave } from "../plans/shared";
import {
  cardClass,
  dangerButton,
  inputClass,
  Panel,
  primaryButton,
  quietButton,
} from "../ui";
import ResetData from "./ResetData";
import SystemVersion from "./SystemVersion";
import { Fact } from "./shared";
import { LimitBar } from "./UsageTab";

function ResetPassword({ org, onClose }) {
  const { save, busy } = useSave();
  const [password, setPassword] = useState(makePassword);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader className="text-left">
          <DialogTitle className="text-[16px]">
            New password for the owner
          </DialogTitle>
          <DialogDescription className="text-[12.5px]">
            The old password of {org.admin_email || "the owner"} stops working.
            Copy the new one and send it to them yourself.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (
              await save(
                "PATCH",
                `/organizations/${org.id}/reset-admin-password`,
                { password },
              )
            )
              onClose();
          }}
          className="space-y-4"
        >
          <Field
            label="New password"
            htmlFor="rp-pass"
            hint="At least 8 characters."
          >
            <input
              id="rp-pass"
              required
              minLength={8}
              autoComplete="off"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={cn(inputClass, "font-mono")}
            />
          </Field>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} className={quietButton}>
              Cancel
            </button>
            <button type="submit" disabled={busy} className={primaryButton}>
              {busy ? "Saving…" : "Set password"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Suspend({ org, onClose, onSaved }) {
  const { save, busy } = useSave();
  const off = org.is_active;
  return (
    <AlertDialog open onOpenChange={(o) => !o && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {off ? `Suspend ${org.name}?` : `Open ${org.name} again?`}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {off
              ? "Everyone in this business is locked out at once. Their data stays, and you can open it again any time."
              : "Their people can sign in again."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className={quietButton}>Cancel</AlertDialogCancel>
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              if (
                await save(
                  "PATCH",
                  `/organizations/${org.id}/status/${off ? "deactivate" : "activate"}`,
                  undefined,
                  off ? "Customer suspended" : "Customer is open again",
                )
              ) {
                onSaved();
                onClose();
              }
            }}
            className={off ? dangerButton : primaryButton}
          >
            {busy ? "Saving…" : off ? "Suspend" : "Open again"}
          </button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function Backups({ org, onSaved }) {
  const { save, busy } = useSave();
  const set = async (path, body, message) => {
    if (await save("PATCH", path, body, message)) onSaved();
  };
  const policy = (body, message) =>
    set(`/backups/admin/${org.id}/config`, body, message);
  return (
    <Panel title="Backups" icon={DatabaseBackup}>
      <div className="space-y-3.5">
        <SwitchRow
          id="bk-on"
          label="Backups"
          hint={
            org.last_backup_date
              ? `Last one on ${formatDay(org.last_backup_date)}`
              : "None made yet"
          }
          checked={Boolean(org.backup_enabled)}
          disabled={busy}
          onChange={(v) =>
            set(
              `/organizations/${org.id}/backup`,
              undefined,
              `Backups are ${v ? "on" : "off"}`,
            )
          }
        />
        {org.backup_enabled && (
          <>
            <SwitchRow
              id="bk-auto"
              label="Automatic"
              hint="Made and emailed on a schedule"
              checked={Boolean(org.auto_backup_enabled)}
              disabled={busy}
              onChange={(v) =>
                policy({ auto_backup_enabled: v }, "Backups saved")
              }
            />
            <SwitchRow
              id="bk-manual"
              label="Download"
              hint="They can download a backup themselves"
              checked={Boolean(org.manual_download_enabled)}
              disabled={busy}
              onChange={(v) =>
                policy({ manual_download_enabled: v }, "Backups saved")
              }
            />
          </>
        )}
      </div>
    </Panel>
  );
}

export default function OverviewTab({ org, access, canEdit, onSaved }) {
  const { data: session } = useSession();
  const { industries, salesModels } = useTenantTaxonomy();
  const [dialog, setDialog] = useState(null);
  const superAdmin = isSuperAdmin(session);
  const type = industries.find((i) => i.key === org.industry_key)?.label;
  const model = salesModels.find((s) => s.key === org.sales_model)?.label;
  const { pricing, limits, usage } = access;
  const website = /^https?:\/\//.test(org.website || "") ? org.website : null;
  const close = () => setDialog(null);

  return (
    <div className="space-y-4">
      <div className={cn(cardClass, "grid gap-5 p-4 sm:grid-cols-2")}>
        <div>
          <p className="text-[12px] text-muted-foreground">
            {org.plan?.name || org.subscription_tier || "No plan"}
          </p>
          <p className="mt-0.5 text-[22px] font-bold tracking-tight text-foreground tabular-nums">
            {pricing.total === null ? "Lifetime" : formatLkr(pricing.total)}
            {pricing.total !== null && (
              <span className="ml-1 text-[12px] font-medium tracking-normal text-muted-foreground">
                {cycleOf(pricing.cycle).per}
              </span>
            )}
          </p>
          <p
            className={cn(
              "mt-1 text-[12px]",
              org.days_left !== null && org.days_left <= 7
                ? "font-semibold text-amber-700 dark:text-amber-400"
                : "text-muted-foreground",
            )}
          >
            {daysText(org.days_left)}
            {org.subscription_expiry_date &&
              org.days_left <= 3650 &&
              `, ${formatDay(org.subscription_expiry_date)}`}
          </p>
        </div>
        <div className="space-y-3.5">
          <LimitBar label="Users" used={usage.users} limit={limits.users} />
          <LimitBar
            label="Branches"
            used={usage.branches}
            limit={limits.branches}
          />
        </div>
      </div>

      <Panel
        title="Business"
        icon={Store}
        action={
          canEdit && (
            <Link
              href={`/admin/customers/${org.id}/edit`}
              className={cn(quietButton, "h-7 px-2.5 text-[12px]")}
            >
              <Pencil className="size-3" /> Edit
            </Link>
          )
        }
        bodyClassName="px-4 py-2.5"
      >
        <dl className="text-[12.5px]">
          <Fact label="Type">{type || org.business_type || "Not set"}</Fact>
          <Fact label="How they sell">
            {model || org.business_mode || "Not set"}
          </Fact>
          <Fact label="Phone">
            {org.phone ? <a href={`tel:${org.phone}`}>{org.phone}</a> : "None"}
          </Fact>
          <Fact label="Email">{org.email || "None"}</Fact>
          <Fact label="Address">
            {[org.address, org.city].filter(Boolean).join(", ") || "None"}
          </Fact>
          {org.website && (
            <Fact label="Website">
              {website ? (
                <a
                  href={website}
                  target="_blank"
                  rel="noreferrer"
                  className="underline underline-offset-2"
                >
                  {org.website}
                </a>
              ) : (
                org.website
              )}
            </Fact>
          )}
          {org.tax_id && <Fact label="Tax number">{org.tax_id}</Fact>}
          <Fact label="Joined">{formatDay(org.created_at)}</Fact>
          <Fact label="Owner signs in with">
            {org.admin_email || "No owner"}
            {org.signup_method === "google" && " (Google)"}
          </Fact>
        </dl>
      </Panel>

      {canPlatform(session, "backup:admin") && (
        <Backups org={org} onSaved={onSaved} />
      )}

      {superAdmin && !org.is_master && (
        <Panel title="Access" icon={KeyRound}>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setDialog("password")}
              className={quietButton}
            >
              Reset owner password
            </button>
            <button
              type="button"
              onClick={() => setDialog("suspend")}
              className={cn(
                quietButton,
                org.is_active && "text-rose-600 dark:text-rose-400",
              )}
            >
              {org.is_active ? "Suspend customer" : "Open again"}
            </button>
          </div>
        </Panel>
      )}

      {superAdmin && !org.is_master && (
        <details className={cn(cardClass, "group overflow-hidden")}>
          <summary className="flex cursor-pointer list-none items-center gap-2.5 px-4 py-3 text-[13.5px] font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-600 [&::-webkit-details-marker]:hidden">
            <ShieldAlert className="size-4 text-muted-foreground" />
            <span className="flex-1">Advanced</span>
            <ChevronDown className="size-4 text-muted-foreground transition-transform group-open:rotate-180" />
          </summary>
          <div className="space-y-5 border-t border-border/60 p-4">
            <SystemVersion org={org} onSaved={onSaved} />
            <ResetData org={org} onSaved={onSaved} />
          </div>
        </details>
      )}

      {dialog === "password" && <ResetPassword org={org} onClose={close} />}
      {dialog === "suspend" && (
        <Suspend org={org} onClose={close} onSaved={onSaved} />
      )}
    </div>
  );
}
