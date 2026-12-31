"use client";

import { useState } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { Tag, useSave } from "../plans/shared";
import { primaryButton, quietButton } from "../ui";

const RISK = { low: "good", medium: "warn", high: "bad" };

/**
 * Older customers still use the first version of the menu rules. Moving them
 * is checked first, approved, then done; it can be taken back.
 */
export default function SystemVersion({ org, onSaved }) {
  const { save, busy } = useSave();
  const [check, setCheck] = useState(null);
  const [sure, setSure] = useState(false);
  const [keepHidden, setKeepHidden] = useState(false);
  const base = `/organizations/${org.id}/capabilities`;
  const latest = org.capability_mode === "v2";
  const run = async (method, path, body, message) => {
    const done = await save(method, `${base}/${path}`, body, message);
    if (done) onSaved();
    return done;
  };
  const added = check?.diff?.modulesAdded || [];
  const removed = check?.diff?.modulesRemoved || [];

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="flex items-center gap-1.5 text-[12.5px] font-semibold text-foreground">
            Menu version
            <Tag tone={latest ? "good" : "warn"}>{latest ? "New" : "Old"}</Tag>
          </p>
          <p className="text-[11.5px] text-muted-foreground">
            {latest
              ? "You can go back to the old menus. No data is lost."
              : "Check what would change before moving to the new menus."}
          </p>
        </div>
        <div className="flex gap-2">
          {!latest && (
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                const found = await save(
                  "GET",
                  `${base}/preview`,
                  undefined,
                  "Check done",
                );
                setSure(false);
                if (found) setCheck(found);
              }}
              className={quietButton}
            >
              Check
            </button>
          )}
          {(latest || org.capability_mode === "shadow") && (
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                run("POST", "rollback", undefined, "Back on the old menus")
              }
              className={quietButton}
            >
              Go back to old
            </button>
          )}
        </div>
      </div>

      {check && !latest && (
        <div className="mt-3 space-y-3 rounded-lg border border-border/70 p-3.5 text-[12.5px]">
          <p className="flex items-center gap-2 font-semibold text-foreground">
            Risk <Tag tone={RISK[check.risk_level]}>{check.risk_level}</Tag>
          </p>
          {(check.diff?.reasons || []).map((r) => (
            <p key={r} className="text-amber-700 dark:text-amber-400">
              {r}
            </p>
          ))}
          <p className="text-muted-foreground">
            New in the menu: {added.length ? added.join(", ") : "nothing"}
          </p>
          <p className="text-muted-foreground">
            Gone from the menu:{" "}
            {removed.length ? removed.join(", ") : "nothing"}
          </p>
          {check.status === "pending" && (
            <>
              {check.risk_level === "high" && (
                <label
                  htmlFor="sv-sure"
                  className="flex cursor-pointer items-center gap-2"
                >
                  <Checkbox
                    id="sv-sure"
                    checked={sure}
                    onCheckedChange={(v) => setSure(v === true)}
                  />
                  I have read this and want to go on
                </label>
              )}
              <button
                type="button"
                disabled={busy || (check.risk_level === "high" && !sure)}
                onClick={async () => {
                  const next = await run(
                    "POST",
                    "approve",
                    { snapshotId: check.id, confirmHighRisk: sure },
                    "Approved",
                  );
                  if (next) setCheck(next);
                }}
                className={primaryButton}
              >
                Approve
              </button>
            </>
          )}
          {check.status === "approved" && (
            <>
              <label
                htmlFor="sv-keep"
                className="flex cursor-pointer items-center gap-2"
              >
                <Checkbox
                  id="sv-keep"
                  checked={keepHidden}
                  onCheckedChange={(v) => setKeepHidden(v === true)}
                />
                Keep stock menus hidden if counter billing is off
              </label>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  if (
                    await run(
                      "POST",
                      "apply",
                      {
                        snapshotId: check.id,
                        preserveHiddenModules: keepHidden,
                      },
                      "Moved to the new menus",
                    )
                  )
                    setCheck(null);
                }}
                className={cn(primaryButton)}
              >
                Move to the new menus
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
