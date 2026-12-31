"use client";

import {
  Activity,
  Brain,
  Database,
  Globe2,
  ServerCog,
  Smartphone,
  Wrench,
} from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { AiSettings } from "@/components/settings/ai-settings";
import { DataImportSettings } from "@/components/settings/data-import-settings";
import { MaintenanceSettings } from "@/components/settings/maintenance-settings";
import { MobileSettings } from "@/components/settings/mobile-settings";
import { SystemHealthSettings } from "@/components/settings/system-health-settings";
import { cn } from "@/lib/utils";
import { AdminPage, cardClass } from "./ui";

// The ids match the old ERP settings tabs, so old links keep working.
const TABS = [
  {
    id: "health",
    label: "Health",
    icon: Activity,
    text: "Live server, database, Redis cache, and performance telemetry.",
    scope: "Read & Ops",
    Page: SystemHealthSettings,
  },
  {
    id: "maintenance",
    label: "Maintenance",
    icon: Wrench,
    text: "Schedule downtime alerts or lock out customers while updating.",
    scope: "All tenants",
    Page: MaintenanceSettings,
  },
  {
    id: "import",
    label: "Backup & restore",
    icon: Database,
    text: "Export or restore the full MySQL snapshot shared by every customer.",
    scope: "All tenants",
    Page: DataImportSettings,
  },
  {
    id: "ai",
    label: "AI",
    icon: Brain,
    text: "Default AI provider key and model used when tenants have none of their own.",
    scope: "Platform key",
    Page: AiSettings,
  },
  {
    id: "mobile",
    label: "App versions",
    icon: Smartphone,
    text: "Release version checks and download URLs for mobile and desktop apps.",
    scope: "All apps",
    Page: MobileSettings,
  },
];

export default function AdminSystem() {
  const router = useRouter();
  const asked = useSearchParams().get("tab");
  const tab = TABS.find((t) => t.id === asked) || TABS[0];

  return (
    <AdminPage
      title="System"
      icon={ServerCog}
      text="Platform-wide infrastructure and shared configuration."
      badge={
        <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/25 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
          <Globe2 className="size-3" aria-hidden="true" />
          Global scope
        </span>
      }
    >
      <div
        className={cn(
          cardClass,
          "mb-3.5 flex flex-col gap-2 p-1.5 sm:flex-row sm:items-center sm:justify-between",
        )}
      >
        <div
          role="tablist"
          aria-label="System tabs"
          className="no-scrollbar flex gap-1 overflow-x-auto"
        >
          {TABS.map((t) => {
            const active = t.id === tab.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() =>
                  router.replace(`/admin/system?tab=${t.id}`, { scroll: false })
                }
                className={cn(
                  "inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-[12.5px] font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600",
                  active
                    ? "bg-emerald-500/10 font-semibold text-emerald-700 ring-1 ring-emerald-500/20 dark:bg-emerald-500/15 dark:text-emerald-400 dark:ring-emerald-500/30"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <t.icon className="size-3.5 shrink-0" aria-hidden="true" />
                {t.label}
              </button>
            );
          })}
        </div>

        <span className="hidden shrink-0 items-center gap-1.5 rounded-md border border-border/70 bg-muted/50 px-2 py-1 text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground md:inline-flex">
          {tab.scope}
        </span>
      </div>

      <p className="mb-3 px-0.5 text-[12px] text-muted-foreground">
        {tab.text}
      </p>

      <tab.Page platform />
    </AdminPage>
  );
}
