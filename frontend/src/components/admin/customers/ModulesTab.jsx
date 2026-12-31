"use client";

import { ChevronDown, Plug, Search } from "lucide-react";
import { useId, useMemo, useState } from "react";
import { Switch } from "@/components/ui/switch";
import { dateInput, endOfDay, flipModule, sourceTag } from "@/lib/customers";
import { indexCatalog, keysOfSuite } from "@/lib/plans";
import { formatDay, usePlatform } from "@/lib/platform";
import { cn } from "@/lib/utils";
import { SwitchRow, switchClass, Tag, useSave } from "../plans/shared";
import {
  Blank,
  EmptyState,
  inputClass,
  LoadError,
  Panel,
  primaryButton,
  quietButton,
} from "../ui";
import { Choice } from "./shared";

const FILTERS = [
  { id: "all", label: "All" },
  { id: "on", label: "On" },
  { id: "custom", label: "Custom" },
];

/** On/off switches on the customer record. `old` ones only matter on old plans. */
const SWITCHES = [
  {
    key: "pos_enabled",
    label: "Counter billing",
    hint: "The POS screen",
    on: true,
    old: true,
  },
  {
    key: "b2b_sales_enabled",
    label: "Wholesale sales",
    hint: "Quotations, orders, deliveries",
    on: true,
    old: true,
  },
  {
    key: "accounting_enabled",
    label: "Accounting",
    hint: "Off hides every accounting module",
    on: true,
  },
  { key: "crm_enabled", label: "CRM", hint: "Leads and deals", old: true },
  {
    key: "hrm_enabled",
    label: "HRM & payroll",
    hint: "Staff, attendance, salaries",
    old: true,
  },
  {
    key: "project_management_enabled",
    label: "Projects",
    hint: "Projects, BOQ, labour",
    old: true,
  },
  {
    key: "loyalty_enabled",
    label: "Loyalty points",
    hint: "Points on sales",
    old: true,
  },
  { key: "shopify_enabled", label: "Shopify", hint: "Online store" },
  { key: "woocommerce_enabled", label: "WooCommerce", hint: "Online store" },
  { key: "daraz_enabled", label: "Daraz", hint: "Online store" },
  {
    key: "custom_ecommerce_enabled",
    label: "Custom website",
    hint: "Online store through our API",
  },
  { key: "post_office_enabled", label: "Post office", hint: "Parcels by post" },
  { key: "whatsapp_enabled", label: "WhatsApp", hint: "Messages" },
  { key: "textlk_enabled", label: "Text.lk SMS", hint: "Messages" },
  { key: "chatwoot_enabled", label: "Chatwoot", hint: "Chat inbox" },
];

function Connections({ org, isOld, canEdit, onSaved }) {
  const { save, busy } = useSave();
  return (
    <Panel title="Switches" note="Turned on or off straight away" icon={Plug}>
      <div className="grid gap-x-8 gap-y-3.5 sm:grid-cols-2">
        {SWITCHES.filter((s) => isOld || !s.old).map((s) => {
          const on = s.on ? org[s.key] !== false : Boolean(org[s.key]);
          return (
            <SwitchRow
              key={s.key}
              id={`sw-${s.key}`}
              label={s.label}
              hint={s.hint}
              checked={on}
              disabled={!canEdit || busy}
              onChange={async (v) => {
                if (
                  await save(
                    "PATCH",
                    `/organizations/${org.id}`,
                    { [s.key]: v },
                    `${s.label} is ${v ? "on" : "off"}`,
                  )
                )
                  onSaved();
              }}
            />
          );
        })}
      </div>
    </Panel>
  );
}

function ModuleRow({ node, depth, state }) {
  const { access, changes, isOn, flip, canEdit, until } = state;
  const id = `${useId()}-${node.key}`;
  const on = isOn(node.key);
  const pending = node.key in changes;
  const tag = pending
    ? [on ? "Will turn on" : "Will turn off", "warn"]
    : sourceTag(access[node.key]);
  const fixed = access[node.key]?.reason === "switched_off";
  return (
    <>
      <li
        className="flex items-center justify-between gap-3 py-2 pr-3.5"
        style={{ paddingLeft: `${0.875 + depth * 1.125}rem` }}
      >
        <label
          htmlFor={id}
          className={cn(
            "min-w-0 text-[12.5px]",
            depth === 0 ? "font-semibold" : "font-medium",
            on ? "text-foreground" : "text-muted-foreground",
            canEdit && !fixed && "cursor-pointer",
          )}
        >
          {node.label}
        </label>
        <span className="flex shrink-0 items-center gap-2.5">
          {until[node.key] && !pending && (
            <span className="text-[11px] text-muted-foreground max-sm:hidden">
              until {formatDay(until[node.key])}
            </span>
          )}
          {tag && <Tag tone={tag[1]}>{tag[0]}</Tag>}
          <Switch
            id={id}
            checked={on}
            disabled={!canEdit || fixed}
            onCheckedChange={(v) => flip(node.key, v)}
            className={switchClass}
          />
        </span>
      </li>
      {node.children.map((c) => (
        <ModuleRow key={c.key} node={c} depth={depth + 1} state={state} />
      ))}
    </>
  );
}

/** Keep a module when it or any part of it matches. */
const prune = (nodes, match) =>
  nodes.flatMap((n) => {
    const children = prune(n.children, match);
    if (match(n)) return [{ ...n, children }];
    return children.length ? [{ ...n, children }] : [];
  });

function ModuleList({ org, access, catalog, canEdit, onSaved }) {
  const { save, busy } = useSave();
  const [changes, setChanges] = useState({});
  const [until, setUntil] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [open, setOpen] = useState({});
  const index = useMemo(() => indexCatalog(catalog), [catalog]);
  const standard = useMemo(() => new Set(access.standard), [access.standard]);
  const map = access.access;
  const isOn = (k) =>
    k in changes ? (changes[k] ?? standard.has(k)) : Boolean(map[k]?.allowed);

  const q = query.trim().toLowerCase();
  const custom = (k) =>
    k in changes || map[k]?.source === "custom" || map[k]?.reason === "custom";
  const suites = catalog
    .map((s) => ({
      ...s,
      shown: prune(
        s.modules,
        (n) =>
          (filter === "all" ||
            (filter === "on" ? isOn(n.key) : custom(n.key))) &&
          (!q ||
            n.label.toLowerCase().includes(q) ||
            s.label.toLowerCase().includes(q)),
      ),
    }))
    .filter((s) => s.shown.length);
  const narrowed = Boolean(q) || filter !== "all";

  const list = Object.entries(changes);
  const giving = list.some(([, v]) => v === true);
  const submit = async (e) => {
    e.preventDefault();
    const body = Object.fromEntries(
      list.map(([k, v]) => [
        k,
        v === true && until ? { allow: true, until: endOfDay(until) } : v,
      ]),
    );
    const saved = await save(
      "PUT",
      `/organizations/${org.id}/modules`,
      { changes: body },
      "Modules saved",
    );
    if (saved) {
      onSaved();
      setChanges({});
      setUntil("");
    }
  };

  return (
    <form onSubmit={submit}>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="relative min-w-44 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            aria-label="Search modules"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
            placeholder="Search modules"
            className={cn(inputClass, "pl-8.5")}
          />
        </div>
        <Choice
          label="Show"
          value={filter}
          options={FILTERS}
          onChange={setFilter}
        />
      </div>

      {suites.length === 0 ? (
        <EmptyState
          icon={Search}
          title={
            filter === "custom" && !q
              ? "No custom changes"
              : "No module matches"
          }
          description={
            filter === "custom" && !q
              ? "This customer has exactly what the plan and add-ons give."
              : "Try a shorter word."
          }
        />
      ) : (
        <div className="space-y-2">
          {suites.map((s) => {
            const keys = keysOfSuite(index, s.id);
            const on = keys.filter(isOn).length;
            const shown = narrowed || Boolean(open[s.id]);
            return (
              <section
                key={s.id}
                aria-label={s.label}
                className="overflow-hidden rounded-lg border border-border/70"
              >
                <button
                  type="button"
                  aria-expanded={shown}
                  onClick={() =>
                    setOpen((o) => ({ ...o, [s.id]: !open[s.id] }))
                  }
                  className="flex w-full cursor-pointer items-center gap-3 bg-muted/30 px-3.5 py-2.5 text-left transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-600"
                >
                  <span className="flex-1 text-[13px] font-semibold text-foreground">
                    {s.label}
                  </span>
                  <span
                    className={cn(
                      "text-[11.5px] tabular-nums",
                      on
                        ? "font-medium text-emerald-700 dark:text-emerald-400"
                        : "text-muted-foreground",
                    )}
                  >
                    {on ? `${on} of ${keys.length} on` : "Off"}
                  </span>
                  <ChevronDown
                    className={cn(
                      "size-4 text-muted-foreground transition-transform",
                      shown && "rotate-180",
                    )}
                    aria-hidden="true"
                  />
                </button>
                {shown && (
                  <ul className="divide-y divide-border/40 border-t border-border/60">
                    {s.shown.map((n) => (
                      <ModuleRow
                        key={n.key}
                        node={n}
                        depth={0}
                        state={{
                          access: map,
                          changes,
                          isOn,
                          canEdit: canEdit && !org.is_master,
                          until: access.custom_until || {},
                          flip: (key, to) =>
                            setChanges((c) =>
                              flipModule(index, map, standard, c, key, to),
                            ),
                        }}
                      />
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      )}

      {list.length > 0 && (
        <div className="sticky -bottom-5 z-10 -mx-5 mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border bg-background px-5 py-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[12px] text-muted-foreground">
            <span className="font-semibold text-foreground">
              {list.length} {list.length === 1 ? "change" : "changes"}
            </span>
            {giving && (
              <label className="flex items-center gap-2">
                Give until
                <input
                  type="date"
                  value={until}
                  min={dateInput(new Date(Date.now() + 86400000))}
                  onChange={(e) => setUntil(e.target.value)}
                  className={cn(inputClass, "h-8 w-36 text-[12px]")}
                />
                {!until && "no end"}
              </label>
            )}
          </div>
          <div className="ml-auto flex gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => setChanges({})}
              className={quietButton}
            >
              Undo
            </button>
            <button type="submit" disabled={busy} className={primaryButton}>
              {busy ? "Saving…" : "Save modules"}
            </button>
          </div>
          {giving && org.email && (
            <p className="w-full text-[11.5px] text-muted-foreground">
              We email {org.email} when a module is given.
            </p>
          )}
        </div>
      )}
    </form>
  );
}

export default function ModulesTab({ org, access, canEdit, onSaved }) {
  const catalog = usePlatform("/plans/catalog");
  if (catalog.error)
    return <LoadError error={catalog.error} onRetry={catalog.reload} />;
  if (!catalog.data) return <Blank className="h-72" />;
  return (
    <div className="space-y-5">
      <ModuleList
        org={org}
        access={access}
        catalog={catalog.data}
        canEdit={canEdit}
        onSaved={onSaved}
      />
      <Connections
        org={org}
        isOld={!access.plan || access.plan.catalog_version < 2}
        canEdit={canEdit}
        onSaved={onSaved}
      />
    </div>
  );
}
