"use client";

import {
  FileText,
  Layers,
  Printer,
  Rocket,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Store,
  WifiOff,
  Zap,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { BRAND } from "@/config/brand";
import { cn } from "@/lib/utils";
import {
  SettingsCard,
  settingsCardCls,
} from "./settings-primitives";

const RELEASES = [
  {
    version: "1.5.0",
    date: "Dec 12, 2026",
    title: "POS Exchange Slips, Raw Printing & Settings Overhaul",
    type: "Major",
    changes: [
      {
        category: "POS & Thermal Printing",
        icon: Printer,
        items: [
          "Added ExchangeSlipTemplate and upgraded SalesReturnDialog, SaleReturnDetailSheet, and PosDialogs for seamless exchange & return workflows.",
          "Expanded raw-receipt-service, esc-pos, qz-service, and useHardware for reliable direct thermal receipt printing.",
        ],
      },
      {
        category: "Settings & UI Architecture",
        icon: Settings2,
        items: [
          "Introduced shared settings-primitives design system and upgraded all 20 settings sections with compact, responsive layouts and instant URL tab sync.",
          "Updated SalesByProductReport, SalesReturnHistory, Purchase Orders columns, and EN/TA/AR translations.",
        ],
      },
    ],
  },
  {
    version: "1.4.0",
    date: "Dec 03, 2026",
    title: "Inventory Adjustments, Expenses & Pagination",
    type: "Feature",
    changes: [
      {
        category: "Inventory & Expenses",
        icon: Layers,
        items: [
          "Fixed StockAdjustmentSheet to send type and product_batch_id to the stock adjustment API.",
          "Added Expenses quick action tile on the dashboard, Expenses entry in CustomSidebar, and centered selection/column sizing in expense categories.",
        ],
      },
      {
        category: "Data Tables & Pagination",
        icon: Zap,
        items: [
          "Implemented atomic rows-per-page pagination and URL state sync in resource-management-layout and product-management with unit tests.",
        ],
      },
    ],
  },
  {
    version: "1.3.0",
    date: "Nov 29, 2026",
    title: "Offline PWA Engine & Shopify Integration",
    type: "Major",
    changes: [
      {
        category: "Offline & PWA Capabilities",
        icon: WifiOff,
        items: [
          "Implemented offlineSyncService, IndexedDB persistence, OfflineSyncProvider, OfflineSyncMonitor, and /~offline fallback route.",
          "Enabled offline-ready POS workflows across all POS layouts (Main, Classic, Retail, Odoo, Shopify, Restaurant, Manufacturer) plus useOfflineDashboard.",
        ],
      },
      {
        category: "Shopify & Dashboard",
        icon: Store,
        items: [
          "Added Shopify integration management page (/integrations/shopify) and product-sync-dialog with test coverage.",
          "Added SnapshotNotice and upgraded DashboardPage, DashboardCharts, StatsGrid, and SessionGuard.",
        ],
      },
    ],
  },
  {
    version: "1.2.0",
    date: "Nov 26, 2026",
    title: "Accounting Suite, Ledgers, Cheques & CRM",
    type: "Major",
    changes: [
      {
        category: "Accounting & Finance",
        icon: FileText,
        items: [
          "Added full Accounting module: Dashboard, Aging, Bills, Journal, Payments, Reports, AccountingSidebar, AccountingTopbar, and AccountingSettingsPage.",
          "Added Customer & Supplier Ledgers, SupplierStatementTemplate, and Cheque Management (record-cheque, cheque-management) with role permissions.",
        ],
      },
      {
        category: "CRM, Suppliers & Routing",
        icon: Rocket,
        items: [
          "Upgraded CustomerLedgerSheet, AddCustomerSheet, EditCustomerSheet, and SupplierDetailSheet.",
          "Added reusable DataTable pagination/empty states and Next.js routing middleware.",
        ],
      },
    ],
  },
  {
    version: "1.1.2",
    date: "Jun 27, 2026",
    title: "UI Standardisation & Insights Refinement",
    type: "Patch",
    changes: [
      {
        category: "UI/UX Enhancements",
        icon: Rocket,
        items: [
          "Renamed Inventory Insights to Stock Reports and Intelligent Insights to Advanced Reports for clearer navigation.",
          "Standardized Supplier management dropdowns, filters, and selective bulk actions.",
        ],
      },
    ],
  },
  {
    version: "1.1.1",
    date: "May 10, 2026",
    title: "Authentication & Parity Update",
    type: "Patch",
    changes: [
      {
        category: "Security & Stability",
        icon: ShieldCheck,
        items: [
          "Resolved authentication session hydration issues causing redirect loops and improved web/desktop session guard parity.",
          "Optimized route guarding for slower networks.",
        ],
      },
    ],
  },
  {
    version: "1.1.0",
    date: "May 09, 2026",
    title: "Organization Empowerment & Security",
    type: "Major",
    changes: [
      {
        category: "Administrative & Security",
        icon: ShieldAlert,
        items: [
          "Added Reset Admin Password for Super Admins with PATCH-based API routing and real-time plan tier sync.",
          "Refined subscription status enforcement, backend route ordering, and audit logging.",
        ],
      },
    ],
  },
  {
    version: "1.0.2",
    date: "May 08, 2026",
    title: "Core Stability Patch",
    type: "Patch",
    changes: [
      {
        category: "Bug Fixes",
        icon: Zap,
        items: [
          "Fixed Linux visibility issues, HTTPS licensing proxy conflicts, and stabilized the desktop database bootstrapping wizard.",
        ],
      },
    ],
  },
];

const FILTERS = ["All", "Major", "Feature", "Patch"];

const TYPE_BADGE_CLS = {
  Major:
    "bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20",
  Feature:
    "bg-blue-50 text-blue-700 border-blue-200/80 dark:bg-blue-500/10 dark:text-blue-400 dark:border-blue-500/20",
  Patch:
    "bg-gray-100 text-gray-600 border-gray-200/80 dark:bg-white/[0.06] dark:text-gray-300 dark:border-white/[0.08]",
};

export function ReleaseNotes() {
  const [filter, setFilter] = useState("All");

  const filteredReleases = useMemo(
    () =>
      filter === "All" ? RELEASES : RELEASES.filter((r) => r.type === filter),
    [filter],
  );

  return (
    <div className="w-full space-y-3 animate-in fade-in slide-in-from-bottom-2 duration-300">
      <SettingsCard
        icon={Rocket}
        title="Release Notes"
        description={`Version history and recent updates for ${BRAND.name}`}
        action={
          <div className="flex items-center gap-1.5 px-2.5 py-1 bg-emerald-50 dark:bg-emerald-500/10 rounded-md border border-emerald-200/80 dark:border-emerald-500/20">
            <Sparkles className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span className="text-[11.5px] font-medium text-emerald-700 dark:text-emerald-400">
              Current v{RELEASES[0].version}
            </span>
          </div>
        }
        bodyClassName="p-3 sm:p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {FILTERS.map((item) => {
              const active = filter === item;
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => setFilter(item)}
                  className={cn(
                    "h-7 px-2.5 rounded-md text-[12px] font-medium transition-colors",
                    active
                      ? "bg-emerald-600 text-white"
                      : "bg-gray-100 text-gray-600 hover:bg-gray-200/70 dark:bg-white/[0.05] dark:text-gray-300 dark:hover:bg-white/[0.08]",
                  )}
                >
                  {item}
                </button>
              );
            })}
          </div>
          <span className="text-[11.5px] text-gray-500 dark:text-gray-400">
            Showing {filteredReleases.length} of {RELEASES.length} releases
          </span>
        </div>
      </SettingsCard>

      <div className="space-y-3">
        {filteredReleases.map((release, idx) => {
          const isLatest = filter === "All" && idx === 0;
          return (
            <div
              key={release.version}
              className={cn(
                settingsCardCls,
                isLatest && "border-emerald-500/30 dark:border-emerald-500/25",
              )}
            >
              <div className="px-4 py-2.5 border-b border-gray-100 dark:border-white/[0.06] flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <span className="text-[13.5px] font-medium text-gray-900 dark:text-gray-100">
                    {release.title}
                  </span>
                  <Badge
                    variant="outline"
                    className={cn(
                      "text-[11px] font-medium px-2 py-0 h-5",
                      TYPE_BADGE_CLS[release.type] || TYPE_BADGE_CLS.Patch,
                    )}
                  >
                    v{release.version} · {release.type}
                  </Badge>
                </div>
                <span className="text-[11.5px] font-medium text-gray-500 dark:text-gray-400 shrink-0">
                  {release.date}
                </span>
              </div>

              <div className="p-3.5 sm:p-4 grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {release.changes.map((group) => {
                  const Icon = group.icon;
                  return (
                    <div
                      key={group.category}
                      className="rounded-md border border-gray-100 dark:border-white/[0.05] bg-gray-50/50 dark:bg-white/[0.02] p-3 space-y-2"
                    >
                      <div className="flex items-center gap-2">
                        <div className="p-1 rounded bg-white dark:bg-white/[0.06] border border-gray-200/70 dark:border-white/[0.08] text-emerald-600 dark:text-emerald-400">
                          <Icon className="w-3.5 h-3.5" />
                        </div>
                        <h4 className="text-[12.5px] font-medium text-gray-800 dark:text-gray-200">
                          {group.category}
                        </h4>
                      </div>
                      <ul className="space-y-1.5">
                        {group.items.map((item) => (
                          <li key={item} className="flex items-start gap-2">
                            <span className="mt-1.5 size-1.5 rounded-full bg-emerald-500/60 shrink-0" />
                            <span className="text-[12.5px] text-gray-600 dark:text-gray-300 leading-relaxed">
                              {item}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
