"use client";

import {
  Activity,
  Brain,
  ChevronDown,
  ChevronRight,
  Database,
  FileText,
  Gift,
  History,
  LayoutDashboard,
  Lock,
  Mail,
  Monitor,
  Search,
  SearchX,
  Settings2,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Store,
  Wrench,
  X,
} from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";
// Import sub-components
import { useSession } from "next-auth/react";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BRAND } from "@/config/brand";
import { usePermission } from "@/hooks/use-permission";
import { useTranslation } from "@/hooks/useTranslation";
import { PERMISSIONS } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import { AiSettings } from "./ai-settings";
import { BackupSettings } from "./backup-settings";
import { BusinessSettings } from "./business-settings";
import { CommunicationSettings } from "./communication-settings";
import { DashboardSettings } from "./dashboard-settings";
import { DataImportSettings } from "./data-import-settings";
import { GeneralSettings } from "./general-settings";
import { InvoiceBuilderSettings } from "./invoice-builder-settings";
import { LoyaltySettings } from "./loyalty-settings";
import { MaintenanceSettings } from "./maintenance-settings";
import { MobileSettings } from "./mobile-settings";
import { PosSettings } from "./pos-settings";
import { ReleaseNotes } from "./release-notes";
import { ReportSettings } from "./report-settings";
import {
  iconTileCls,
  navActiveCls,
  navInactiveCls,
  navItemCls,
  sectionHeadingCls,
  TINTS,
} from "./settings-primitives";
import { SubscriptionDetails } from "./subscription-details";
import { SystemHealthSettings } from "./system-health-settings";
import { WorkspaceSecuritySettings } from "./workspace-security";

// ── Memoized sections ──
// Sections take no props, so React.memo makes them immune to shell-level
// re-renders (search keystrokes, mobile-nav toggles): only the section
// actually receiving new context re-renders, not the whole keep-alive tree.
const MGeneralSettings = memo(GeneralSettings);
const MBusinessSettings = memo(BusinessSettings);
const MDashboardSettings = memo(DashboardSettings);
const MPosSettings = memo(PosSettings);
const MCommunicationSettings = memo(CommunicationSettings);
const MDataImportSettings = memo(DataImportSettings);
const MAiSettings = memo(AiSettings);
const MInvoiceBuilderSettings = memo(InvoiceBuilderSettings);
const MReportSettings = memo(ReportSettings);
const MLoyaltySettings = memo(LoyaltySettings);
const MBackupSettings = memo(BackupSettings);
const MSubscriptionDetails = memo(SubscriptionDetails);
const MWorkspaceSecuritySettings = memo(WorkspaceSecuritySettings);
const MSystemHealthSettings = memo(SystemHealthSettings);
const MMaintenanceSettings = memo(MaintenanceSettings);
const MReleaseNotes = memo(ReleaseNotes);
const MMobileSettings = memo(MobileSettings);

const HIDDEN_POS_TABS = new Set([
  "changelog",
  "mobile",
  "maintenance",
  "ai",
  "health",
  "communication",
]);

const sidebarItems = [
  {
    id: "general",
    label: "General & Regional",
    icon: Settings2,
    desc: "App preferences & localization",
    permission: PERMISSIONS.SETTINGS_GENERAL,
  },
  {
    id: "business",
    label: "Business Settings",
    icon: Store,
    desc: "Contact, industry, address & identity",
    permission: PERMISSIONS.SETTINGS_BUSINESS,
  },
  {
    id: "dashboard",
    label: "Dashboard Setup",
    icon: LayoutDashboard,
    desc: "Widget & layout configuration",
    permission: PERMISSIONS.SETTINGS_GENERAL,
  },
  {
    id: "pos",
    label: "POS Settings",
    icon: Monitor,
    desc: "Checkout & device settings",
    permission: PERMISSIONS.SETTINGS_POS,
  },
  {
    id: "invoice_builder",
    label: "Invoice Builder",
    icon: FileText,
    desc: "A4 invoices, quotations & printing",
    permission: PERMISSIONS.SETTINGS_POS,
  },
  {
    id: "report_layout",
    label: "Report Layout Design",
    icon: FileText,
    desc: "A4 page, themes & PDF styling",
    permission: PERMISSIONS.SETTINGS_REPORT,
  },
  {
    id: "communication",
    label: "Email Notification",
    icon: Mail,
    desc: "Configure automated mail alerts",
    permission: PERMISSIONS.SETTINGS_COMMUNICATION,
  },
  {
    id: "import",
    label: "Database Management",
    icon: Database,
    desc: "Imports, exports & restoration",
    permission: PERMISSIONS.SETTINGS_IMPORT,
  },
  {
    id: "ai",
    label: "AI settings",
    icon: Brain,
    desc: "Manage provider connections, the default model and usage for your organization.",
    permission: PERMISSIONS.SETTINGS_AI,
  },
  {
    id: "loyalty",
    label: "Loyalty System",
    icon: Gift,
    desc: "Points, rewards & customer tiers",
    permission: PERMISSIONS.SETTINGS_GENERAL,
  },
  {
    id: "backup",
    label: "Backup",
    icon: Database,
    desc: "Scheduled snapshots & retention",
    permission: PERMISSIONS.BACKUP_CONFIG,
  },
  {
    id: "maintenance",
    label: "System Maintenance",
    icon: Wrench,
    desc: "Maintenance mode & lockouts",
    permission: PERMISSIONS.SETTINGS_HEALTH,
  },
  {
    id: "subscription",
    label: "Plan & Subscription",
    icon: Sparkles,
    desc: "Billing details & resource limits",
    permission: PERMISSIONS.SETTINGS_GENERAL,
  },
  {
    id: "security",
    label: "Workspace Security",
    icon: Lock,
    desc: "Password policy, SSO & trusted networks",
    permission: PERMISSIONS.SETTINGS_MANAGE,
  },
  {
    id: "health",
    label: "System Health",
    icon: Activity,
    desc: "Database optimization & metrics",
    permission: PERMISSIONS.SETTINGS_HEALTH,
  },
  {
    id: "changelog",
    label: "Release Notes",
    icon: History,
    desc: "Software version history",
    permission: PERMISSIONS.SETTINGS_GENERAL,
  },
  {
    id: "mobile",
    label: "Mobile App",
    icon: Smartphone,
    desc: "App version and updates",
    permission: PERMISSIONS.SETTINGS_GENERAL,
  },
];

const itemById = Object.fromEntries(sidebarItems.map((i) => [i.id, i]));

// ── Section groups: how a mature SaaS organises a large settings tree ──
const SETTINGS_GROUPS = [
  { id: "workspace", items: ["general", "business", "dashboard"] },
  {
    id: "selling",
    items: ["pos", "invoice_builder", "report_layout", "loyalty"],
  },
  {
    id: "operations",
    items: ["communication", "import", "backup", "maintenance"],
  },
  { id: "platform", items: ["ai", "security", "health"] },
  { id: "account", items: ["subscription", "changelog", "mobile"] },
];

const GROUP_FALLBACK = {
  workspace: "Workspace",
  selling: "Selling & POS",
  operations: "Operations",
  platform: "Platform & Security",
  account: "Account",
};

const LOCKED_ON_ESSENTIAL = [
  "health",
  "communication",
  "import",
  "ai",
  "maintenance",
];

export function SettingsPage() {
  const { data: session } = useSession();
  const { hasPermission } = usePermission();
  const { t } = useTranslation();
  const searchParams = useSearchParams();
  const pathname = usePathname();

  const { business } = useAppSettings();
  const isLoyaltyEnabled = business?.loyalty_enabled;
  const isBackupEnabled = business?.backup_enabled;

  const searchRef = useRef(null);
  const [query, setQuery] = useState("");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Filter sidebar items based on permissions and feature flags
  const allowedItems = useMemo(() => {
    const isOrganization = session?.user?.roles?.some((role) =>
      role.toLowerCase().includes("organization"),
    );
    const isSuperAdmin = session?.user?.roles?.some(
      (role) => role.toLowerCase() === "super admin",
    );
    const isWhiteLabel = process.env.NEXT_PUBLIC_IS_WHITE_LABEL === "true";

    return sidebarItems.filter((item) => {
      if (HIDDEN_POS_TABS.has(item.id)) return false;
      if (item.id === "loyalty" && !isLoyaltyEnabled) return false;
      if (item.id === "backup" && !isBackupEnabled) return false;
      if (
        isOrganization &&
        (item.id === "health" || item.id === "ai" || item.id === "maintenance")
      )
        return false;
      if (item.id === "mobile" && !isSuperAdmin) return false;
      if (
        isWhiteLabel &&
        (item.id === "subscription" ||
          item.id === "health" ||
          item.id === "changelog" ||
          item.id === "maintenance")
      )
        return false;
      if (item.id === "business") {
        return (
          hasPermission(PERMISSIONS.SETTINGS_BUSINESS) ||
          hasPermission(PERMISSIONS.SETTINGS_MANAGE) ||
          isSuperAdmin ||
          isOrganization
        );
      }
      if (item.id === "report_layout") {
        return (
          hasPermission(PERMISSIONS.SETTINGS_REPORT) ||
          hasPermission(PERMISSIONS.SETTINGS_MANAGE) ||
          isSuperAdmin ||
          isOrganization
        );
      }
      return hasPermission(item.permission);
    });
  }, [hasPermission, isLoyaltyEnabled, isBackupEnabled, session?.user?.roles]);

  // ── Active tab lives in local state ──
  // Switching tabs must never trigger a Next.js route navigation: that
  // re-rendered the whole section tree and refetched every visited tab.
  // The URL is kept in sync with history.replaceState so deep links and
  // Back/Forward still work without an RSC round-trip.
  const tabParam = searchParams.get("tab");
  const firstAllowedId = allowedItems[0]?.id || "general";
  const [activeTab, setActiveTab] = useState(() => tabParam || firstAllowedId);

  const replaceUrlTab = useCallback(
    (id) => {
      const params = new URLSearchParams(window.location.search);
      params.set("tab", id);
      params.delete("config");
      if (id !== "ai") params.delete("subtab");
      window.history.replaceState(null, "", `${pathname}?${params.toString()}`);
    },
    [pathname],
  );

  // Fall back to the first allowed tab if permissions change or the URL
  // points at a section this user cannot see.
  useEffect(() => {
    if (!allowedItems.length) return;
    const next = allowedItems.some((i) => i.id === activeTab)
      ? activeTab
      : firstAllowedId;
    if (next !== activeTab) setActiveTab(next);
    if (new URLSearchParams(window.location.search).get("tab") !== next) {
      replaceUrlTab(next);
    }
  }, [activeTab, allowedItems, firstAllowedId, replaceUrlTab]);

  // Keep the tab in sync with browser Back/Forward.
  useEffect(() => {
    const onPopState = () => {
      const tab = new URLSearchParams(window.location.search).get("tab");
      const next =
        tab && allowedItems.some((i) => i.id === tab) ? tab : firstAllowedId;
      setActiveTab(next);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [allowedItems, firstAllowedId]);

  // ── Keep-alive: visited tabs stay mounted, inactive ones are hidden ──
  // First visit fetches once; switching back is instant with zero refetch.
  const [visitedTabs, setVisitedTabs] = useState(() => new Set([activeTab]));
  const markVisited = useCallback((id) => {
    setVisitedTabs((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  }, []);

  const activeItem = useMemo(
    () => sidebarItems.find((i) => i.id === activeTab),
    [activeTab],
  );

  // Group the sections the user is allowed to see
  const groupedItems = useMemo(() => {
    const allowedIds = new Set(allowedItems.map((i) => i.id));
    return SETTINGS_GROUPS.map((group) => ({
      ...group,
      items: group.items.filter((id) => allowedIds.has(id)),
    })).filter((group) => group.items.length > 0);
  }, [allowedItems]);

  // Live filter over groups / section names / descriptions
  const filteredGroups = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return groupedItems;
    return groupedItems
      .map((group) => ({
        ...group,
        items: group.items.filter((id) => {
          const item = itemById[id];
          return (
            item.label.toLowerCase().includes(q) ||
            item.desc.toLowerCase().includes(q) ||
            t(`settings_sidebar.${id}`, item.label).toLowerCase().includes(q)
          );
        }),
      }))
      .filter((group) => group.items.length > 0);
  }, [groupedItems, query, t]);

  const hasResults = filteredGroups.length > 0;

  // Update browser tab title whenever the active section changes
  const aiUsage = activeTab === "ai" && searchParams.get("subtab") === "usage";
  useEffect(() => {
    if (activeItem) {
      const titleLabel =
        t(`settings_sidebar.${activeItem.id}`) || activeItem.label;
      document.title = `${aiUsage ? "Usage history · " : ""}${titleLabel} · ${BRAND.name}`;
    }
  }, [activeItem, aiUsage, t]);

  // "/" focuses the settings search (skipped while typing or when a modal is open)
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      const el = document.activeElement;
      const tag = el?.tagName;
      if (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        el?.isContentEditable
      )
        return;
      if (
        document.querySelector(
          "[data-radix-dialog-content], [data-radix-popper-content-wrapper]",
        )
      )
        return;
      e.preventDefault();
      searchRef.current?.focus();
      searchRef.current?.select?.();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const handleTabChange = useCallback(
    (value) => {
      if (value === activeTab) {
        setMobileNavOpen(false);
        return;
      }
      setActiveTab(value);
      markVisited(value);
      setMobileNavOpen(false);
      replaceUrlTab(value);
    },
    [activeTab, markVisited, replaceUrlTab],
  );

  const activeTitle = activeItem
    ? t(`settings_sidebar.${activeItem.id}`, activeItem.label)
    : "Settings";
  const activeDesc = activeItem
    ? t(`settings_sidebar.${activeItem.id}_desc`, activeItem.desc)
    : "";

  const renderNav = (idPrefix) => (
    <nav aria-label="Settings sections" className="space-y-4">
      {filteredGroups.map((group) => {
        const groupLabel = t(
          `settings_groups.${group.id}`,
          GROUP_FALLBACK[group.id],
        );
        return (
          <div key={group.id}>
            <p
              className={cn(
                sectionHeadingCls,
                "px-3 pb-1.5 text-[10px] tracking-[0.09em]",
              )}
            >
              {groupLabel}
            </p>
            <ul className="space-y-0.5">
              {group.items.map((id) => {
                const item = itemById[id];
                const Icon = item.icon;
                const isActive = activeTab === id;
                const isLocked =
                  LOCKED_ON_ESSENTIAL.includes(id) &&
                  business?.subscription_tier === "Essential";
                return (
                  <li key={id}>
                    <button
                      id={`${idPrefix}-${id}`}
                      type="button"
                      onClick={() => handleTabChange(id)}
                      aria-current={isActive ? "page" : undefined}
                      className={cn(
                        navItemCls,
                        isActive ? navActiveCls : navInactiveCls,
                      )}
                    >
                      <Icon
                        className={cn(
                          "h-4 w-4 shrink-0 transition-colors",
                          isActive
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-gray-400 group-hover:text-gray-600 dark:group-hover:text-gray-300",
                        )}
                      />
                      <span className="min-w-0 flex-1 truncate text-[13px] leading-tight">
                        {t(`settings_sidebar.${id}`, item.label)}
                      </span>
                      {isLocked && (
                        <Lock className="h-3 w-3 shrink-0 text-amber-500" />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}

      {!hasResults && (
        <div className="rounded-lg border border-dashed border-gray-200 dark:border-white/10 px-3 py-7 text-center">
          <SearchX className="mx-auto h-5 w-5 text-gray-300 dark:text-gray-600" />
          <p className="mt-2 text-[12.5px] font-medium text-gray-500 dark:text-gray-400">
            {t("settings_shell.no_results", "No sections match")}
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              searchRef.current?.focus();
            }}
            className="mt-1.5 text-[12px] font-semibold text-emerald-600 hover:text-emerald-700 hover:underline"
          >
            {t("settings_shell.clear_search", "Clear search")}
          </button>
        </div>
      )}
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-[#f5f6f8] dark:bg-[#0f0f11] transition-colors duration-200">
      {/* ─── SECTION NAVIGATION ─── */}
      <aside className="sticky top-0 hidden h-screen w-[240px] shrink-0 flex-col border-r border-black/[0.06] dark:border-white/[0.07] bg-white dark:bg-[#141518] md:flex">
        <div className="flex items-center justify-between gap-2 px-4 pb-2.5 pt-4">
          <div className="flex items-center gap-2">
            <span className={cn(iconTileCls, TINTS.emerald, "h-7 w-7")}>
              <Settings2 className="h-4 w-4" />
            </span>
            <h2 className="text-[13px] font-semibold tracking-tight text-gray-900 dark:text-gray-100">
              {t("settings_shell.title", "Settings")}
            </h2>
          </div>
          <span className="rounded-full bg-gray-100 dark:bg-white/[0.06] px-2 py-0.5 text-[10.5px] font-semibold tabular-nums text-gray-500 dark:text-gray-400">
            {allowedItems.length}
          </span>
        </div>

        <div className="thin-scrollbar flex-1 overflow-y-auto px-2.5 pb-4">
          {renderNav("desktop")}
        </div>

        <div className="flex items-center justify-between border-t border-black/[0.06] px-5 py-3 text-[10.5px] font-medium text-gray-400 dark:text-gray-500">
          <span className="truncate">{BRAND.name}</span>
          <span className="tabular-nums opacity-70">v1.2.2</span>
        </div>
      </aside>

      {/* ─── CONTENT COLUMN ─── */}
      <main className="flex min-w-0 flex-1 flex-col">
        {/* Sticky page header */}
        <header className="sticky top-0 z-30 border-b border-black/[0.06] bg-[#f5f6f8]/92 backdrop-blur-md transition-colors dark:border-white/[0.07] dark:bg-[#0f0f11]/92">
          <div className="mx-auto w-full max-w-[1160px] px-4 py-3 md:px-6">
            <div className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-gray-400 dark:text-gray-500">
                  <span>{t("settings_shell.title", "Settings")}</span>
                  <ChevronRight className="h-3 w-3 shrink-0" />
                  <span className="truncate text-gray-500 dark:text-gray-400">
                    {activeTitle}
                  </span>
                </div>
                <h1
                  className={cn(
                    "mt-0.5 truncate text-[17px] leading-tight text-gray-900 dark:text-gray-100",
                    activeTab === "ai"
                      ? "font-normal"
                      : "font-semibold tracking-[-0.015em]",
                  )}
                >
                  {activeTitle}
                </h1>
                <p className="mt-0.5 hidden truncate text-[12.5px] text-gray-500 dark:text-gray-400 sm:block">
                  {activeDesc}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {/* Search */}
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
                  <Input
                    ref={searchRef}
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    aria-label={t(
                      "settings_shell.search_placeholder",
                      "Search settings",
                    )}
                    placeholder={t(
                      "settings_shell.search_placeholder",
                      "Search settings",
                    )}
                    className="h-9 w-[150px] rounded-lg border-black/[0.07] bg-white pl-8 pr-8 text-[13px] shadow-none placeholder:text-gray-400 focus-visible:border-emerald-500 focus-visible:ring-emerald-500/20 dark:border-white/[0.09] dark:bg-[#16171a] sm:w-[220px] md:w-[240px] [&::-webkit-search-cancel-button]:hidden"
                  />
                  {query ? (
                    <button
                      type="button"
                      onClick={() => setQuery("")}
                      aria-label={t(
                        "settings_shell.clear_search",
                        "Clear search",
                      )}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  ) : (
                    <kbd className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded border border-black/[0.07] bg-gray-50 px-1.5 py-px text-[10px] font-semibold text-gray-400 dark:border-white/[0.09] dark:bg-white/[0.04] lg:block">
                      /
                    </kbd>
                  )}
                </div>

                {/* Mobile section switcher */}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setMobileNavOpen((v) => !v)}
                  aria-expanded={mobileNavOpen}
                  className="h-9 gap-1.5 rounded-lg border-black/[0.07] bg-white px-3 text-[13px] font-medium text-gray-700 shadow-none dark:border-white/[0.09] dark:bg-[#16171a] dark:text-gray-200 md:hidden"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">
                    {t("settings_shell.sections", "Sections")}
                  </span>
                  <ChevronDown
                    className={cn(
                      "h-3.5 w-3.5 transition-transform",
                      mobileNavOpen && "rotate-180",
                    )}
                  />
                </Button>
              </div>
            </div>
          </div>

          {/* Mobile navigation panel */}
          {mobileNavOpen && (
            <div className="max-h-[65vh] overflow-y-auto border-t border-black/[0.06] bg-white px-4 py-4 thin-scrollbar dark:border-white/[0.07] dark:bg-[#141518] md:hidden">
              {renderNav("mobile")}
            </div>
          )}
        </header>

        {/* Page Content (keep-alive: visited tabs stay mounted, hidden when inactive) */}
        <div className="mx-auto w-full max-w-[1160px] flex-1 px-4 pb-28 pt-5 md:px-6">
          {visitedTabs.has("general") &&
            hasPermission(PERMISSIONS.SETTINGS_GENERAL) && (
              <div className={activeTab === "general" ? "" : "hidden"}>
                <MGeneralSettings />
              </div>
            )}
          {visitedTabs.has("business") &&
            hasPermission(PERMISSIONS.SETTINGS_BUSINESS) && (
              <div className={activeTab === "business" ? "" : "hidden"}>
                <MBusinessSettings />
              </div>
            )}
          {visitedTabs.has("dashboard") &&
            hasPermission(PERMISSIONS.SETTINGS_GENERAL) && (
              <div className={activeTab === "dashboard" ? "" : "hidden"}>
                <MDashboardSettings />
              </div>
            )}
          {visitedTabs.has("pos") &&
            hasPermission(PERMISSIONS.SETTINGS_POS) && (
              <div className={activeTab === "pos" ? "" : "hidden"}>
                <MPosSettings />
              </div>
            )}
          {visitedTabs.has("communication") &&
            hasPermission(PERMISSIONS.SETTINGS_COMMUNICATION) && (
              <div className={activeTab === "communication" ? "" : "hidden"}>
                <MCommunicationSettings />
              </div>
            )}
          {visitedTabs.has("import") &&
            hasPermission(PERMISSIONS.SETTINGS_IMPORT) && (
              <div className={activeTab === "import" ? "" : "hidden"}>
                <MDataImportSettings />
              </div>
            )}
          {visitedTabs.has("ai") && hasPermission(PERMISSIONS.SETTINGS_AI) && (
            <div className={activeTab === "ai" ? "" : "hidden"}>
              <MAiSettings />
            </div>
          )}
          {visitedTabs.has("invoice_builder") &&
            hasPermission(PERMISSIONS.SETTINGS_POS) && (
              <div className={activeTab === "invoice_builder" ? "" : "hidden"}>
                <MInvoiceBuilderSettings />
              </div>
            )}
          {visitedTabs.has("report_layout") && (
            <div className={activeTab === "report_layout" ? "" : "hidden"}>
              <MReportSettings />
            </div>
          )}
          {visitedTabs.has("loyalty") && isLoyaltyEnabled && (
            <div className={activeTab === "loyalty" ? "" : "hidden"}>
              <MLoyaltySettings />
            </div>
          )}
          {visitedTabs.has("backup") && isBackupEnabled && (
            <div className={activeTab === "backup" ? "" : "hidden"}>
              <MBackupSettings />
            </div>
          )}
          {visitedTabs.has("subscription") && (
            <div className={activeTab === "subscription" ? "" : "hidden"}>
              <MSubscriptionDetails />
            </div>
          )}
          {visitedTabs.has("security") &&
            hasPermission(PERMISSIONS.SETTINGS_MANAGE) && (
              <div className={activeTab === "security" ? "" : "hidden"}>
                <MWorkspaceSecuritySettings />
              </div>
            )}
          {visitedTabs.has("health") &&
            hasPermission(PERMISSIONS.SETTINGS_HEALTH) && (
              <div className={activeTab === "health" ? "" : "hidden"}>
                <MSystemHealthSettings />
              </div>
            )}
          {visitedTabs.has("maintenance") &&
            hasPermission(PERMISSIONS.SETTINGS_HEALTH) && (
              <div className={activeTab === "maintenance" ? "" : "hidden"}>
                <MMaintenanceSettings />
              </div>
            )}
          {visitedTabs.has("changelog") && (
            <div className={activeTab === "changelog" ? "" : "hidden"}>
              <MReleaseNotes />
            </div>
          )}
          {visitedTabs.has("mobile") && (
            <div className={activeTab === "mobile" ? "" : "hidden"}>
              <MMobileSettings />
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
