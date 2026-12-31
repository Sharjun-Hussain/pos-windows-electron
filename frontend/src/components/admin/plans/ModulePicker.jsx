"use client";

import { Check, Search } from "lucide-react";
import { useId, useMemo, useState } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { indexCatalog, keysOfSuite, setKeys } from "@/lib/plans";
import { cn } from "@/lib/utils";
import { EmptyState, inputClass } from "../ui";

/** Sub-modules, however deep, as one row of switchable chips. */
const partsOf = (node) => node.children.flatMap((c) => [c, ...partsOf(c)]);

function Part({ node, on, onToggle, disabled }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      disabled={disabled}
      onClick={() => onToggle([node.key], !on)}
      className={cn(
        "inline-flex cursor-pointer items-center gap-1 rounded-md border px-2 py-1 text-left text-[11.5px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 disabled:cursor-default",
        on
          ? "border-emerald-600/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
          : "border-border bg-background text-muted-foreground hover:border-foreground/25 hover:text-foreground",
      )}
    >
      {on && <Check className="size-3 shrink-0 stroke-[2.5]" />}
      {node.label}
    </button>
  );
}

/**
 * The full module list with everything that can be sold. `value` is a list of
 * module keys. `locked` shows the list without letting it change.
 */
export default function ModulePicker({
  catalog,
  value,
  onChange,
  locked = false,
  compact = false,
}) {
  const uid = useId();
  const [query, setQuery] = useState("");
  const index = useMemo(() => indexCatalog(catalog), [catalog]);
  const selected = useMemo(() => new Set(value), [value]);
  const toggle = (keys, on) =>
    onChange([...setKeys(index, selected, keys, on)]);

  const q = query.trim().toLowerCase();
  const groups = useMemo(() => {
    if (!q) return catalog;
    const hit = (label) => label.toLowerCase().includes(q);
    return catalog
      .map((suite) => ({
        ...suite,
        modules: hit(suite.label)
          ? suite.modules
          : suite.modules.filter(
              (m) => hit(m.label) || partsOf(m).some((p) => hit(p.label)),
            ),
      }))
      .filter((suite) => suite.modules.length);
  }, [catalog, q]);

  return (
    <div>
      <div className="relative mb-3">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <input
          type="search"
          aria-label="Search modules"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
          placeholder="Search modules, e.g. payroll"
          className={cn(inputClass, "pl-8.5")}
        />
      </div>

      {groups.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No module with that name"
          description="Try a shorter word."
        />
      ) : (
        <div className={cn("gap-3", !compact && "xl:columns-2")}>
          {groups.map((suite) => {
            const keys = keysOfSuite(index, suite.id);
            const on = keys.filter((k) => selected.has(k)).length;
            const id = `${uid}-${suite.id}`;
            return (
              <section
                key={suite.id}
                aria-label={suite.label}
                className="mb-3 break-inside-avoid overflow-hidden rounded-lg border border-border/70"
              >
                <div className="flex items-center gap-2.5 border-b border-border/60 bg-muted/30 px-3 py-2">
                  <Checkbox
                    id={id}
                    disabled={locked}
                    checked={
                      on === 0
                        ? false
                        : on === keys.length
                          ? true
                          : "indeterminate"
                    }
                    onCheckedChange={() => toggle(keys, on < keys.length)}
                  />
                  <label
                    htmlFor={id}
                    className="flex-1 cursor-pointer text-[13px] font-semibold text-foreground"
                  >
                    {suite.label}
                  </label>
                  <span className="text-[11.5px] text-muted-foreground tabular-nums">
                    {on} of {keys.length}
                  </span>
                </div>
                <ul className="divide-y divide-border/50">
                  {suite.modules.map((m) => {
                    const parts = partsOf(m);
                    const mid = `${uid}-${m.key}`;
                    return (
                      <li key={m.key} className="px-3 py-2.5">
                        <div className="flex items-center gap-2.5">
                          <Checkbox
                            id={mid}
                            disabled={locked}
                            checked={selected.has(m.key)}
                            onCheckedChange={(v) => toggle([m.key], v === true)}
                          />
                          <label
                            htmlFor={mid}
                            className="cursor-pointer text-[12.5px] font-medium text-foreground"
                          >
                            {m.label}
                          </label>
                        </div>
                        {parts.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1.5 pl-6.5">
                            {parts.map((p) => (
                              <Part
                                key={p.key}
                                node={p}
                                on={selected.has(p.key)}
                                onToggle={toggle}
                                disabled={locked}
                              />
                            ))}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
