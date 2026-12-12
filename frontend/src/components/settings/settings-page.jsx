"use client";

import { useState, useEffect, useMemo } from "react";
import { BRAND } from "@/config/brand";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import {
  Store,
  Receipt,
  Settings2,
  Monitor,
  Mail,
  Database,
  Settings,
  ChevronRight,
  Activity,
  Brain,
  Sparkles,
  FileText,
  Gift,
  Lock,
  History,
  Barcode as BarcodeIcon,
  LayoutDashboard,
  Smartphone,
  Wrench
} from "lucide-react";
import { cn } from "@/lib/utils";

// Import sub-components
import { useSession } from "next-auth/react";
import { GeneralSettings } from "./general-settings";
import { BusinessSettings } from "./business-settings";
import { PosSettings } from "./pos-settings";
import { CommunicationSettings } from "./communication-settings";
import { DataImportSettings } from "./data-import-settings";
import { SystemHealthSettings } from "./system-health-settings";
import { AiSettings } from "./ai-settings";
import { ReportSettings } from "./report-settings";
import { LoyaltySettings } from "./loyalty-settings";
import { BackupSettings } from "./backup-settings";
import { SubscriptionDetails } from "./subscription-details";
import { ReleaseNotes } from "./release-notes";
import { DashboardSettings } from "./dashboard-settings";
import { MobileSettings } from "./mobile-settings";
import { MaintenanceSettings } from "./maintenance-settings";
import { InvoiceBuilderSettings } from "./invoice-builder-settings";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { useTranslation } from "@/hooks/useTranslation";
import { WorkspaceSecuritySettings } from "./workspace-security";

import { PERMISSIONS } from "@/lib/permissions";
import { usePermission } from "@/hooks/use-permission";

const sidebarItems = [
  { id: "general", label: "General & Regional", icon: Settings2, desc: "App preferences & localization", permission: PERMISSIONS.SETTINGS_GENERAL },
  { id: "business", label: "Business Settings", icon: Store, desc: "Contact, industry, address & identity", permission: PERMISSIONS.SETTINGS_BUSINESS },
  { id: "dashboard", label: "Dashboard Setup", icon: LayoutDashboard, desc: "Widget & layout configuration", permission: PERMISSIONS.SETTINGS_GENERAL },
  { id: "pos", label: "POS Terminal Basis", icon: Monitor, desc: "Checkout & device settings", permission: PERMISSIONS.SETTINGS_POS },
  { id: "invoice_builder", label: "Invoice Builder", icon: FileText, desc: "A4 invoices, quotations & printing", permission: PERMISSIONS.SETTINGS_POS },
  { id: "report_layout", label: "Report Layout Design", icon: FileText, desc: "A4 page, themes & PDF styling", permission: PERMISSIONS.SETTINGS_REPORT },
  { id: "communication", label: "Email Notification", icon: Mail, desc: "Configure automated mail alerts", permission: PERMISSIONS.SETTINGS_COMMUNICATION },
  { id: "import", label: "Database Management", icon: Database, desc: "System backups & restoration nexus", permission: PERMISSIONS.SETTINGS_IMPORT },
  { id: "ai", label: "AI Intelligence", icon: Brain, desc: "Neural processing & OCR nexus", permission: PERMISSIONS.SETTINGS_AI },
  { id: "loyalty", label: "Loyalty System", icon: Gift, desc: "Points, rewards & customer nexus", permission: PERMISSIONS.SETTINGS_GENERAL },
  { id: "backup", label: "Backup", icon: Database, desc: "Data snapshots & security nexus", permission: PERMISSIONS.BACKUP_CONFIG },
  { id: "maintenance", label: "System Maintenance", icon: Wrench, desc: "Configuration & Lockouts", permission: PERMISSIONS.SETTINGS_HEALTH },
  // { id: "subscription", label: "Plan & Subscription", icon: Sparkles, desc: "Billing details & resource limits", permission: PERMISSIONS.SETTINGS_GENERAL },
  { id: "security", label: "Workspace Security", icon: Lock, desc: "Password policy, SSO & trusted networks", permission: PERMISSIONS.SETTINGS_MANAGE },
  { id: "health", label: "System Health", icon: Activity, desc: "Database optimization & metrics", permission: PERMISSIONS.SETTINGS_HEALTH },
  { id: "changelog", label: "Release Notes", icon: History, desc: "Software version history", permission: PERMISSIONS.SETTINGS_GENERAL },
  { id: "mobile", label: "Mobile App", icon: Smartphone, desc: "App version and Updates", permission: PERMISSIONS.SETTINGS_GENERAL },
];

export function SettingsPage() {
  const { data: session } = useSession();
  const { hasPermission } = usePermission();
  const { t } = useTranslation();
  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();

  const { business } = useAppSettings();
  const isLoyaltyEnabled = business?.loyalty_enabled;
  const isBackupEnabled = business?.backup_enabled;

  // Filter sidebar items based on permissions and feature flags
  const allowedItems = useMemo(() => {
    const isOrganization = session?.user?.roles?.some(role => role.toLowerCase().includes('organization'));
    const isSuperAdmin = session?.user?.roles?.some(role => role.toLowerCase() === 'super admin');
    const isWhiteLabel = process.env.NEXT_PUBLIC_IS_WHITE_LABEL === 'true';

    return sidebarItems.filter(item => {
      if (item.id === "loyalty" && !isLoyaltyEnabled) return false;
      if (item.id === "backup" && !isBackupEnabled) return false;
      if (isOrganization && (item.id === "health" || item.id === "ai" || item.id === "maintenance")) return false;
      if (item.id === "mobile" && !isSuperAdmin) return false;
      if (isWhiteLabel && (item.id === "subscription" || item.id === "health" || item.id === "changelog" || item.id === "maintenance")) return false;
      if (item.id === "business") {
        return hasPermission(PERMISSIONS.SETTINGS_BUSINESS) || hasPermission(PERMISSIONS.SETTINGS_MANAGE) || isSuperAdmin || isOrganization;
      }
      if (item.id === "report_layout") {
        return hasPermission(PERMISSIONS.SETTINGS_REPORT) || hasPermission(PERMISSIONS.SETTINGS_MANAGE) || isSuperAdmin || isOrganization;
      }
      return hasPermission(item.permission);
    });
  }, [hasPermission, isLoyaltyEnabled, isBackupEnabled, session?.user?.roles]);

  // ── Single source of truth: active tab is derived from the URL ──
  // No local activeTab state → one update path, no double render per click.
  const tabParam = searchParams.get("tab");
  const firstAllowedId = allowedItems[0]?.id || "general";
  const activeTab = tabParam && allowedItems.some((i) => i.id === tabParam)
    ? tabParam
    : firstAllowedId;

  // Normalize the URL once when it is missing/invalid (no-op otherwise, so no loops)
  useEffect(() => {
    if (!allowedItems.length) return;
    if (tabParam !== activeTab) {
      const params = new URLSearchParams(searchParams.toString());
      params.set("tab", activeTab);
      params.delete("subtab");
      router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    }
  }, [tabParam, activeTab, allowedItems.length, pathname, router, searchParams]);

  // ── Keep-alive: visited tabs stay mounted, inactive ones are hidden ──
  // First visit fetches once; switching back is instant with zero refetch.
  const [visitedTabs, setVisitedTabs] = useState(() => new Set([activeTab]));
  const markVisited = (id) => {
    setVisitedTabs((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  };

  const activeItem = sidebarItems.find(i => i.id === activeTab);

  // Update browser tab title dynamically whenever active tab changes
  useEffect(() => {
    if (activeItem) {
      const titleLabel = t(`settings_sidebar.${activeItem.id}`) || activeItem.label;
      document.title = `${titleLabel} | Settings`;
    }
  }, [activeItem, t]);

  const handleTabChange = (value) => {
    markVisited(value);
    const params = new URLSearchParams(searchParams.toString());
    params.set("tab", value);
    if (value !== "ai") {
      params.delete("subtab");
    }
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

  return (
    <div className="flex bg-[#f1f2f4] dark:bg-[#0f0f11] transition-colors duration-200 min-h-screen">

      {/* ─── SIDEBAR: SHOPIFY POLARIS STYLE ─── */}
      <aside className="w-64 shrink-0 sticky top-0 h-screen border-r border-[#e1e3e5] dark:border-[#2a2b2e] bg-[#f7f8f9] dark:bg-[#141518] hidden md:flex flex-col overflow-hidden">
        {/* Sidebar Header */}
        <div className="p-6 pb-4">
          <div className="flex items-center gap-2">
            <Settings className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <h2 className="text-sm font-bold text-gray-900 dark:text-[#f3f4f6] uppercase tracking-tight">Settings</h2>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-3 space-y-0.5 overflow-y-auto thin-scrollbar pb-10">
          {allowedItems.map((item, index) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleTabChange(item.id)}
                className={cn(
                  "w-full flex items-center gap-3 px-3 py-2 rounded-lg transition-all group relative animate-in slide-in-from-left-2 fade-in duration-300",
                  isActive
                    ? "bg-white dark:bg-[#1a1b1e] shadow-xs border border-[#e1e3e5] dark:border-[#2a2b2e]"
                    : "text-gray-600 dark:text-gray-400 hover:bg-[#e8eaec]/60 dark:hover:bg-[#25272c]/50"
                )}
                style={{ animationFillMode: "both", animationDelay: `${index * 40}ms` }}
              >
                <Icon className={cn(
                  "w-4 h-4 shrink-0 transition-colors",
                  isActive ? "text-emerald-600 dark:text-emerald-400" : "text-gray-400 group-hover:text-gray-600 dark:group-hover:text-gray-300"
                )} />
                <div className="flex flex-col items-start text-left">
                  <span className={cn(
                    "text-[13px] font-semibold leading-none",
                    isActive ? "text-gray-900 dark:text-[#f3f4f6]" : "text-gray-600 dark:text-gray-400 group-hover:text-gray-900 dark:group-hover:text-gray-200"
                  )}>
                    {t(`settings_sidebar.${item.id}`, item.label)}
                  </span>
                </div>
                {['health', 'communication', 'import', 'ai', 'maintenance'].includes(item.id) && business?.subscription_tier === 'Essential' && (
                  <Lock className="w-3 h-3 text-amber-500 ml-auto" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Sidebar Footer */}
        <div className="p-4 mt-auto border-t border-[#e1e3e5] dark:border-[#2a2b2e]">
          <div className="flex items-center justify-between text-[10px] font-medium text-gray-400 dark:text-gray-500 uppercase tracking-widest">
            <span>{BRAND.name}</span>
            <span className="tabular-nums opacity-60">v1.2.2</span>
          </div>
        </div>
      </aside>

      {/* ─── CONTENT AREA: SHOPIFY POLARIS CANVAS ─── */}
      <main className="flex-1 flex flex-col bg-[#f1f2f4] dark:bg-[#0f0f11] transition-colors duration-200 scroll-smooth">
        {/* Sticky Header */}
        <div className="sticky top-0 z-30 bg-[#f1f2f4]/95 dark:bg-[#0f0f11]/95 backdrop-blur-md border-b border-[#e1e3e5] dark:border-[#2a2b2e] px-8 h-14 shrink-0 flex items-center justify-between">
          <div className="flex items-center gap-4">
            {activeItem && (
              <div>
                <h1 className="text-base font-bold text-gray-900 dark:text-[#f3f4f6]">{t(`settings_sidebar.${activeItem.id}`, activeItem.label)}</h1>
                <p className="text-[11px] text-gray-500 dark:text-gray-400 font-medium hidden sm:block">{t(`settings_sidebar.${activeItem.id}_desc`, activeItem.desc)}</p>
              </div>
            )}
          </div>
        </div>

        {/* Page Content (keep-alive: visited tabs stay mounted, hidden when inactive) */}
        <div className="flex-1 p-8 md:p-10 max-w-7xl w-full mx-auto pb-32">
          {visitedTabs.has("general") && hasPermission(PERMISSIONS.SETTINGS_GENERAL) && (
            <div className={activeTab === "general" ? "" : "hidden"}><GeneralSettings /></div>
          )}
          {visitedTabs.has("business") && hasPermission(PERMISSIONS.SETTINGS_BUSINESS) && (
            <div className={activeTab === "business" ? "" : "hidden"}><BusinessSettings /></div>
          )}
          {visitedTabs.has("dashboard") && hasPermission(PERMISSIONS.SETTINGS_GENERAL) && (
            <div className={activeTab === "dashboard" ? "" : "hidden"}><DashboardSettings /></div>
          )}
          {visitedTabs.has("pos") && hasPermission(PERMISSIONS.SETTINGS_POS) && (
            <div className={activeTab === "pos" ? "" : "hidden"}><PosSettings /></div>
          )}
          {visitedTabs.has("communication") && hasPermission(PERMISSIONS.SETTINGS_COMMUNICATION) && (
            <div className={activeTab === "communication" ? "" : "hidden"}><CommunicationSettings /></div>
          )}
          {visitedTabs.has("import") && hasPermission(PERMISSIONS.SETTINGS_IMPORT) && (
            <div className={activeTab === "import" ? "" : "hidden"}><DataImportSettings /></div>
          )}
          {visitedTabs.has("ai") && hasPermission(PERMISSIONS.SETTINGS_AI) && (
            <div className={activeTab === "ai" ? "" : "hidden"}><AiSettings /></div>
          )}
          {visitedTabs.has("invoice_builder") && hasPermission(PERMISSIONS.SETTINGS_POS) && (
            <div className={activeTab === "invoice_builder" ? "" : "hidden"}><InvoiceBuilderSettings /></div>
          )}
          {visitedTabs.has("report_layout") && (
            <div className={activeTab === "report_layout" ? "" : "hidden"}><ReportSettings /></div>
          )}
          {visitedTabs.has("loyalty") && isLoyaltyEnabled && (
            <div className={activeTab === "loyalty" ? "" : "hidden"}><LoyaltySettings /></div>
          )}
          {visitedTabs.has("backup") && isBackupEnabled && (
            <div className={activeTab === "backup" ? "" : "hidden"}><BackupSettings /></div>
          )}
          {visitedTabs.has("subscription") && (
            <div className={activeTab === "subscription" ? "" : "hidden"}><SubscriptionDetails /></div>
          )}
          {visitedTabs.has("security") && hasPermission(PERMISSIONS.SETTINGS_MANAGE) && (
            <div className={activeTab === "security" ? "" : "hidden"}><WorkspaceSecuritySettings /></div>
          )}
          {visitedTabs.has("health") && hasPermission(PERMISSIONS.SETTINGS_HEALTH) && (
            <div className={activeTab === "health" ? "" : "hidden"}><SystemHealthSettings /></div>
          )}
          {visitedTabs.has("maintenance") && hasPermission(PERMISSIONS.SETTINGS_HEALTH) && (
            <div className={activeTab === "maintenance" ? "" : "hidden"}><MaintenanceSettings /></div>
          )}
          {visitedTabs.has("changelog") && (
            <div className={activeTab === "changelog" ? "" : "hidden"}><ReleaseNotes /></div>
          )}
          {visitedTabs.has("mobile") && (
            <div className={activeTab === "mobile" ? "" : "hidden"}><MobileSettings /></div>
          )}
        </div>
      </main>
    </div>
  );
}
