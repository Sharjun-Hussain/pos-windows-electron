"use client";

import {
  Archive,
  ArchiveRestore,
  Copy,
  Layers,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { useState } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  EVERYTHING,
  isOldPlan,
  limitText,
  suiteCounts,
  yearlySaving,
} from "@/lib/plans";
import { canPlatform, formatLkr, usePlatform } from "@/lib/platform";
import { cn } from "@/lib/utils";
import {
  AdminPage,
  Blank,
  cardClass,
  EmptyState,
  LoadError,
  Panel,
  primaryButton,
  quietButton,
} from "../ui";
import AddonsView, { AddonDialog } from "./AddonsView";
import { Tag, useSave } from "./shared";

const smallButton = cn(quietButton, "h-7.5 px-2.5 text-[12px]");

function PlanCard({ plan, catalog, can, onArchive, onDelete }) {
  const groups = suiteCounts(catalog, plan.features);
  const saving = yearlySaving(plan.price_monthly, plan.price_yearly);
  const customers = plan.organization_count || 0;
  const archived = Boolean(plan.archived_at);
  const priced =
    Number(plan.price_monthly) > 0 || Number(plan.price_yearly) > 0;
  return (
    <article className={cn(cardClass, "flex flex-col")}>
      <div className="flex-1 p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <h3 className="mr-1 break-words text-[15px] font-semibold text-foreground">
            {plan.name}
          </h3>
          {archived ? (
            <Tag>Archived</Tag>
          ) : !plan.is_active ? (
            <Tag>Off</Tag>
          ) : plan.is_public ? (
            <Tag tone="good">On signup</Tag>
          ) : (
            <Tag>Hidden from signup</Tag>
          )}
        </div>
        {plan.description && (
          <p className="mt-1 text-[12px] text-muted-foreground">
            {plan.description}
          </p>
        )}
        {priced ? (
          <>
            <p className="mt-3 text-[22px] font-bold leading-none tracking-tight text-foreground tabular-nums">
              {formatLkr(plan.price_monthly)}
              <span className="ml-1 text-[12px] font-medium tracking-normal text-muted-foreground">
                a month
              </span>
            </p>
            <p className="mt-1.5 text-[12px] text-muted-foreground tabular-nums">
              {formatLkr(plan.price_yearly)} a year
              {saving > 0 && `, saves ${saving}%`}
            </p>
          </>
        ) : (
          <p className="mt-3 text-[13px] font-semibold text-amber-700 dark:text-amber-400">
            No price set
          </p>
        )}
        <p className="mt-3 text-[12.5px] text-foreground">
          {limitText(plan.max_users, "user", "users")},{" "}
          {limitText(plan.max_branches, "branch", "branches")}
          {Number(plan.trial_days) > 0 && `, ${plan.trial_days} day trial`}
        </p>
        <div className="mt-3 flex flex-wrap gap-1">
          {plan.features?.includes(EVERYTHING) ? (
            <Tag tone="good">Every module</Tag>
          ) : (
            groups.map((g) => (
              <Tag key={g.id}>
                {g.label}
                <span className="font-normal tabular-nums">
                  {g.on}/{g.total}
                </span>
              </Tag>
            ))
          )}
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 px-4 py-2.5">
        <p className="text-[12px] text-muted-foreground tabular-nums">
          {customers} {customers === 1 ? "customer" : "customers"}
          {plan.addon_links?.length > 0 &&
            `, ${plan.addon_links.length} ${plan.addon_links.length === 1 ? "add-on" : "add-ons"}`}
        </p>
        <div className="flex gap-1.5">
          {can.edit && !archived && (
            <Link href={`/admin/plans/${plan.id}`} className={smallButton}>
              <Pencil className="size-3" /> Edit
            </Link>
          )}
          {can.create && (
            <Link
              href={`/admin/plans/new?from=${plan.id}`}
              className={smallButton}
              aria-label={`Copy ${plan.name}`}
            >
              <Copy className="size-3" /> Copy
            </Link>
          )}
          {can.edit && (archived || customers === 0) && (
            <button
              type="button"
              onClick={() => onArchive(plan, !archived)}
              aria-label={`${archived ? "Restore" : "Archive"} ${plan.name}`}
              title={archived ? "Restore" : "Archive"}
              className={cn(smallButton, "w-7.5 px-0")}
            >
              {archived ? (
                <ArchiveRestore className="size-3.5" />
              ) : (
                <Archive className="size-3.5" />
              )}
            </button>
          )}
          {can.delete && archived && customers === 0 && (
            <button
              type="button"
              onClick={() => onDelete(plan)}
              aria-label={`Delete ${plan.name}`}
              title="Delete"
              className={cn(
                smallButton,
                "w-7.5 px-0 text-muted-foreground hover:text-rose-600",
              )}
            >
              <Trash2 className="size-3.5" />
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

function PlanGroup({ title, text, plans, ...card }) {
  if (!plans.length) return null;
  return (
    <section>
      <h2 className="text-[14px] font-semibold tracking-tight text-foreground">
        {title}
      </h2>
      <p className="mb-2.5 text-[12px] text-muted-foreground">{text}</p>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {plans.map((p) => (
          <PlanCard key={p.id} plan={p} {...card} />
        ))}
      </div>
    </section>
  );
}

export default function AdminPlans() {
  const router = useRouter();
  const tab = useSearchParams().get("tab") === "addons" ? "addons" : "plans";
  const { data: session } = useSession();
  const plans = usePlatform("/plans?withCounts=1&archived=1&size=200", {
    dedupingInterval: 0,
  });
  const catalog = usePlatform("/plans/catalog");
  const addons = usePlatform("/plans/addons");
  const { save, busy } = useSave();
  const [editing, setEditing] = useState(null);
  const [confirm, setConfirm] = useState(null);

  const can = {
    create: canPlatform(session, "plan:create"),
    edit: canPlatform(session, "plan:edit"),
    delete: canPlatform(session, "plan:delete"),
  };
  const error = plans.error || catalog.error || addons.error;
  const reload = () => {
    plans.reload();
    catalog.reload();
    addons.reload();
  };
  const run = async (list, ...args) => {
    const done = await save(...args);
    if (done) list.reload();
    return done;
  };

  const all = plans.data?.data || plans.data || [];
  const live = all.filter((p) => !p.archived_at);
  const card = {
    catalog: catalog.data,
    can,
    onArchive: (p, archived) =>
      run(
        plans,
        "PATCH",
        `/plans/${p.id}/archive`,
        { archived },
        archived ? `${p.name} archived` : `${p.name} is back`,
      ),
    onDelete: (p) =>
      setConfirm({
        title: `Delete ${p.name}?`,
        text: "No customer uses this plan. It can't be brought back.",
        run: () =>
          run(plans, "DELETE", `/plans/${p.id}`, null, `${p.name} deleted`),
      }),
  };

  return (
    <AdminPage
      title="Plans"
      text="What you sell, what it costs and what it includes."
      icon={Layers}
      action={
        can.create &&
        (tab === "plans" ? (
          <Link href="/admin/plans/new" className={primaryButton}>
            <Plus className="size-3.5" /> New plan
          </Link>
        ) : (
          <button
            type="button"
            disabled={!catalog.data}
            onClick={() => setEditing({})}
            className={primaryButton}
          >
            <Plus className="size-3.5" /> New add-on
          </button>
        ))
      }
    >
      <div className="mb-4 inline-flex gap-1 rounded-lg border border-border/60 bg-muted/60 p-1">
        {[
          ["plans", "Plans"],
          ["addons", "Add-ons"],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={tab === id}
            onClick={() =>
              router.replace(
                id === "plans" ? "/admin/plans" : "/admin/plans?tab=addons",
                { scroll: false },
              )
            }
            className={cn(
              "h-7.5 cursor-pointer rounded-md px-4 text-[12.5px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600",
              tab === id
                ? "bg-background font-semibold text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {error ? (
        <LoadError error={error} onRetry={reload} />
      ) : !plans.data || !catalog.data || !addons.data ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {["a", "b", "c"].map((k) => (
            <Blank key={k} className="h-60" />
          ))}
        </div>
      ) : tab === "addons" ? (
        <AddonsView
          addons={addons.data}
          catalog={catalog.data}
          can={can}
          busy={busy}
          onEdit={setEditing}
          onToggle={(a, is_active) =>
            run(
              addons,
              "PUT",
              `/plans/addons/${a.id}`,
              { is_active },
              is_active ? `${a.name} is on sale` : `${a.name} is off`,
            )
          }
          onDelete={(a) =>
            setConfirm({
              title: `Delete ${a.name}?`,
              text: "It also leaves every plan that offers it.",
              run: () =>
                run(
                  addons,
                  "DELETE",
                  `/plans/addons/${a.id}`,
                  null,
                  `${a.name} deleted`,
                ),
            })
          }
        />
      ) : (
        <div className="space-y-7">
          {live.some((p) => !isOldPlan(p)) ? (
            <PlanGroup
              title="New plans"
              text="Made with the full module list and add-ons."
              plans={live.filter((p) => !isOldPlan(p))}
              {...card}
            />
          ) : (
            <Panel>
              <EmptyState
                icon={Layers}
                title="No new plans yet"
                description="Start from an empty plan, or press Copy on an old one below."
                action={
                  can.create && (
                    <Link href="/admin/plans/new" className={primaryButton}>
                      <Plus className="size-3.5" /> New plan
                    </Link>
                  )
                }
              />
            </Panel>
          )}
          <PlanGroup
            title="Old plans"
            text="Customers stay on these until you move them to a new plan."
            plans={live.filter(isOldPlan)}
            {...card}
          />
          <PlanGroup
            title="Archived"
            text="Nobody can pick these."
            plans={all.filter((p) => p.archived_at)}
            {...card}
          />
        </div>
      )}

      {editing && (
        <AddonDialog
          key={editing.id || "new"}
          addon={editing}
          catalog={catalog.data}
          busy={busy}
          onClose={() => setEditing(null)}
          onSave={async (body) => {
            const ok = await run(
              addons,
              editing.id ? "PUT" : "POST",
              editing.id ? `/plans/addons/${editing.id}` : "/plans/addons",
              body,
              editing.id ? "Add-on saved" : "Add-on created",
            );
            if (ok) setEditing(null);
          }}
        />
      )}

      <AlertDialog
        open={Boolean(confirm)}
        onOpenChange={(o) => !o && setConfirm(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirm?.title}</AlertDialogTitle>
            <AlertDialogDescription>{confirm?.text}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => confirm.run()}
              className="bg-rose-600 text-white hover:bg-rose-700"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AdminPage>
  );
}
