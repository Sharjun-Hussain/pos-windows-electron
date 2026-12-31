"use client";

import { useSession } from "next-auth/react";
import { useState } from "react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { canPlatform, PLATFORM, usePlatform } from "@/lib/platform";
import { Blank, initials, LoadError, StateBadge } from "../ui";
import HistoryTab from "./HistoryTab";
import ModulesTab from "./ModulesTab";
import OverviewTab from "./OverviewTab";
import PlanTab from "./PlanTab";
import UsageTab from "./UsageTab";

const TABS = [
  { id: "overview", label: "Overview", view: OverviewTab },
  { id: "plan", label: "Plan & billing", view: PlanTab },
  { id: "modules", label: "Modules", view: ModulesTab },
  { id: "usage", label: "Usage", view: UsageTab },
  { id: "history", label: "History", view: HistoryTab },
];

function Customer({ id, first, onChanged }) {
  const { data: session } = useSession();
  const [tab, setTab] = useState(
    TABS.some((t) => t.id === first) ? first : "overview",
  );
  const fresh = { revalidateIfStale: true, dedupingInterval: 2000 };
  const details = usePlatform(`/organizations/${id}/full-details`, fresh);
  const access = usePlatform(`/organizations/${id}/access`, fresh);
  const org = details.data?.organization;
  const error = details.error || access.error;
  const canEdit = canPlatform(session, PLATFORM.CUSTOMERS_EDIT);
  const saved = () => {
    details.reload();
    access.reload();
    onChanged();
  };

  return (
    <Tabs value={tab} onValueChange={setTab} className="min-h-0 flex-1 gap-0">
      <header className="border-b border-border/70 px-5 pt-4">
        <div className="flex items-center gap-3 pr-8">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-[13px] font-bold text-emerald-700 dark:text-emerald-400">
            {initials(org?.name)}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <SheetTitle className="truncate text-[16px] font-semibold tracking-tight">
                {org?.name || "Customer"}
              </SheetTitle>
              {org && <StateBadge state={org.state} />}
            </div>
            <SheetDescription className="truncate text-[12px]">
              {[org?.city, org?.phone].filter(Boolean).join(", ") ||
                org?.email ||
                "Loading"}
            </SheetDescription>
          </div>
        </div>
        <div className="-mx-5 mt-3 overflow-x-auto px-5 [scrollbar-width:none]">
          <TabsList className="h-auto border-b-0">
            {TABS.map((t) => (
              <TabsTrigger
                key={t.id}
                value={t.id}
                className="mb-0 px-3 py-2 text-[13px] focus-visible:ring-inset focus-visible:ring-emerald-600 focus-visible:ring-offset-0 data-[state=active]:border-emerald-600 data-[state=active]:text-foreground dark:data-[state=active]:border-emerald-500 dark:data-[state=active]:text-foreground"
              >
                {t.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
      </header>
      <div className="relative min-h-0 flex-1 overflow-y-auto bg-muted/20 p-5">
        {error ? (
          <LoadError
            error={error}
            onRetry={() => {
              details.reload();
              access.reload();
            }}
          />
        ) : !org || !access.data ? (
          <div className="space-y-4">
            <Blank className="h-28" />
            <Blank className="h-64" />
          </div>
        ) : (
          TABS.map((t) => (
            <TabsContent
              key={t.id}
              value={t.id}
              className="mt-0 duration-200 animate-in fade-in slide-in-from-bottom-1 focus-visible:outline-none motion-reduce:animate-none"
            >
              <t.view
                org={org}
                access={access.data}
                canEdit={canEdit}
                onSaved={saved}
              />
            </TabsContent>
          ))
        )}
      </div>
    </Tabs>
  );
}

/** One customer, opened from the list with ?open=<id>. */
export default function CustomerSheet({ id, tab, onClose, onChanged }) {
  return (
    <Sheet open={Boolean(id)} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full gap-0 p-0 sm:max-w-2xl lg:max-w-3xl">
        {id && <Customer key={id} id={id} first={tab} onChanged={onChanged} />}
      </SheetContent>
    </Sheet>
  );
}
