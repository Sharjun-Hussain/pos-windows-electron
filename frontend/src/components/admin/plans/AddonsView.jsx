"use client";

import { PackagePlus, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { ADDON_KINDS, indexCatalog } from "@/lib/plans";
import { formatLkr } from "@/lib/platform";
import { cn } from "@/lib/utils";
import {
  EmptyState,
  inputClass,
  Panel,
  primaryButton,
  quietButton,
} from "../ui";
import ModulePicker from "./ModulePicker";
import { Field, MoneyInput, Tag } from "./shared";

const num = (v) => (v === null || v === undefined ? "" : String(Number(v)));

export function AddonDialog({ addon, catalog, onClose, onSave, busy }) {
  const editing = Boolean(addon.id);
  const [form, setForm] = useState({
    name: addon.name || "",
    description: addon.description || "",
    kind: addon.kind || "modules",
    unit_label: addon.unit_label || "",
    price_monthly: num(addon.price_monthly),
    price_yearly: num(addon.price_yearly),
    max_quantity: num(addon.max_quantity),
    grants: addon.grants || [],
  });
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const counted = form.kind !== "modules";

  const submit = (e) => {
    e.preventDefault();
    onSave({
      ...form,
      unit_label: counted ? form.unit_label : "",
      max_quantity: counted ? form.max_quantity : "",
      price_monthly: Number(form.price_monthly || 0),
      price_yearly: Number(form.price_yearly || 0),
    });
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex max-h-[90dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl">
        <DialogHeader className="border-b border-border/60 px-5 py-4">
          <DialogTitle className="text-[16px]">
            {editing ? `Edit ${addon.name}` : "New add-on"}
          </DialogTitle>
          <DialogDescription className="text-[12.5px]">
            {editing
              ? "A new price is for new sales. Customers who already have it keep their price."
              : "Something customers can buy on top of their plan."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4 scrollbar-thin">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Name" htmlFor="ad-name">
                <input
                  id="ad-name"
                  required
                  maxLength={120}
                  value={form.name}
                  onChange={(e) => set({ name: e.target.value })}
                  placeholder="e.g. Payroll"
                  className={inputClass}
                />
              </Field>
              <Field
                label="Type"
                htmlFor="ad-kind"
                hint={ADDON_KINDS[form.kind].hint}
              >
                <select
                  id="ad-kind"
                  value={form.kind}
                  onChange={(e) => set({ kind: e.target.value })}
                  className={inputClass}
                >
                  {Object.entries(ADDON_KINDS).map(([id, k]) => (
                    <option key={id} value={id}>
                      {k.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Price a month" htmlFor="ad-month">
                <MoneyInput
                  id="ad-month"
                  required
                  value={form.price_monthly}
                  onChange={(e) => set({ price_monthly: e.target.value })}
                />
              </Field>
              <Field label="Price a year" htmlFor="ad-year">
                <MoneyInput
                  id="ad-year"
                  value={form.price_yearly}
                  onChange={(e) => set({ price_yearly: e.target.value })}
                  placeholder={
                    Number(form.price_monthly) > 0
                      ? `${Number(form.price_monthly) * 12} for 12 months`
                      : ""
                  }
                />
              </Field>
              {counted && (
                <>
                  <Field label="Charged per" htmlFor="ad-unit">
                    <input
                      id="ad-unit"
                      maxLength={40}
                      value={form.unit_label}
                      onChange={(e) => set({ unit_label: e.target.value })}
                      placeholder="e.g. user, branch, store"
                      className={inputClass}
                    />
                  </Field>
                  <Field label="Most a customer can buy" htmlFor="ad-max">
                    <input
                      id="ad-max"
                      type="number"
                      min="1"
                      step="1"
                      value={form.max_quantity}
                      onChange={(e) => set({ max_quantity: e.target.value })}
                      placeholder="No limit"
                      className={cn(inputClass, "tabular-nums")}
                    />
                  </Field>
                </>
              )}
              <Field
                label="Short description"
                htmlFor="ad-desc"
                className="sm:col-span-2"
              >
                <input
                  id="ad-desc"
                  maxLength={500}
                  value={form.description}
                  onChange={(e) => set({ description: e.target.value })}
                  className={inputClass}
                />
              </Field>
            </div>
            <fieldset>
              <legend className="mb-2 text-[12px] font-semibold text-foreground">
                Modules it unlocks{" "}
                <span className="font-normal text-muted-foreground">
                  {form.grants.length || (counted ? "None needed" : "None yet")}
                </span>
              </legend>
              <ModulePicker
                compact
                catalog={catalog}
                value={form.grants}
                onChange={(grants) => set({ grants })}
              />
            </fieldset>
          </div>
          <div className="flex justify-end gap-2 border-t border-border/60 px-5 py-3">
            <button type="button" onClick={onClose} className={quietButton}>
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy || (!counted && form.grants.length === 0)}
              className={primaryButton}
            >
              {busy ? "Saving…" : editing ? "Save add-on" : "Create add-on"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

const unlocks = (addon, index) => {
  // Only the lowest level: "Kitchen screen" says more than its parents.
  const keys = (addon.grants || []).filter(
    (k) => !index.get(k)?.children.some((c) => addon.grants.includes(c)),
  );
  const names = keys.map((k) => index.get(k)?.label || k);
  return names.length > 3
    ? `${names.slice(0, 3).join(", ")} and ${names.length - 3} more`
    : names.join(", ");
};

export default function AddonsView({
  addons,
  catalog,
  can,
  busy,
  onEdit,
  onToggle,
  onDelete,
}) {
  const index = indexCatalog(catalog);
  if (!addons.length)
    return (
      <Panel>
        <EmptyState
          icon={PackagePlus}
          title="No add-ons yet"
          description="Create one to sell extra users or modules on top of a plan."
        />
      </Panel>
    );
  return (
    <Panel bodyClassName="p-0">
      <div className="relative overflow-x-auto scrollbar-thin">
        <table className="w-full min-w-[760px] text-left text-[12.5px]">
          <thead>
            <tr className="border-b border-border/60 bg-muted/15 text-[11.5px] font-semibold text-muted-foreground">
              <th className="px-4 py-2.5 font-semibold">Add-on</th>
              <th className="px-3 py-2.5 font-semibold">Type</th>
              <th className="px-3 py-2.5 text-right font-semibold">Price</th>
              <th className="px-3 py-2.5 text-right font-semibold">
                Customers
              </th>
              <th className="px-3 py-2.5 font-semibold">On sale</th>
              <th className="px-4 py-2.5">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/50">
            {addons.map((a) => {
              const free = !(Number(a.price_monthly) > 0);
              const what = unlocks(a, index);
              return (
                <tr key={a.id} className="transition-colors hover:bg-muted/30">
                  <td className="max-w-[320px] px-4 py-3">
                    <p className="font-semibold text-foreground">{a.name}</p>
                    {(a.description || what) && (
                      <p className="mt-0.5 text-[11.5px] text-muted-foreground">
                        {a.description || what}
                      </p>
                    )}
                  </td>
                  <td className="px-3 py-3 text-muted-foreground">
                    {ADDON_KINDS[a.kind]?.label || a.kind}
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums">
                    {free ? (
                      <Tag tone="warn">No price yet</Tag>
                    ) : (
                      <>
                        <p className="font-semibold text-foreground">
                          {formatLkr(a.price_monthly)}
                          <span className="font-normal text-muted-foreground">
                            {" "}
                            {a.unit_label ? `per ${a.unit_label}` : "a month"}
                          </span>
                        </p>
                        <p className="text-[11.5px] text-muted-foreground">
                          {formatLkr(a.price_yearly)} a year
                        </p>
                      </>
                    )}
                  </td>
                  <td className="px-3 py-3 text-right text-foreground tabular-nums">
                    {a.customer_count}
                  </td>
                  <td className="px-3 py-3">
                    <Switch
                      aria-label={`${a.name} on sale`}
                      checked={a.is_active}
                      disabled={busy || !can.edit || (free && !a.is_active)}
                      title={
                        free && !a.is_active ? "Set a price first" : undefined
                      }
                      onCheckedChange={(v) => onToggle(a, v)}
                      className="data-[state=checked]:bg-emerald-600"
                    />
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1.5">
                      {can.edit && (
                        <button
                          type="button"
                          onClick={() => onEdit(a)}
                          className={cn(
                            quietButton,
                            "h-7.5 px-2.5 text-[12px]",
                          )}
                        >
                          <Pencil className="size-3" /> Edit
                        </button>
                      )}
                      {can.delete && a.customer_count === 0 && (
                        <button
                          type="button"
                          aria-label={`Delete ${a.name}`}
                          onClick={() => onDelete(a)}
                          className={cn(
                            quietButton,
                            "h-7.5 w-7.5 px-0 text-muted-foreground hover:text-rose-600",
                          )}
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
