"use client";
import {
  ArrowLeft,
  BarChart3,
  Binoculars,
  BookOpen,
  Bot,
  CalendarCheck,
  CheckSquare,
  ChevronDown,
  ClipboardCheck,
  Contact,
  Copy,
  Download,
  Eye,
  FileSignature,
  GitMerge,
  History,
  Inbox,
  LayoutDashboard,
  LayoutList,
  Linkedin,
  Mail,
  Megaphone,
  Menu,
  MessageCircle,
  MessageSquare,
  Moon,
  MoreHorizontal,
  Package,
  Plus,
  Radio,
  Settings,
  Store,
  Sun,
  Target,
  Upload,
  UserPlus,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { handleAppLogout } from "@/lib/authUtils";
import { useTheme } from "next-themes";
import React, { useEffect, useState } from "react";
import { useCrmLayout } from "@/app/crm/CrmLayoutContext";
import { useThemeTransition } from "@/hooks/use-theme-transition";
import { cn } from "@/lib/utils";

// TEMP — for now only: hide the CRM Modules (Layers) rail button, its
// sub-sidebar menu (Setup Guide, Activities, Insights, Sales Inbox) and the
// Support center docs block. Set to false to restore everything.
const TEMP_HIDE_CRM_MODULES = true;

const crmModules = {
  crm: [
    {
      name: "Dashboards",
      path: "/crm/dashboards/overview",
      icon: LayoutDashboard,
      subItems: [
        { name: "Overview", path: "/crm/dashboards/overview" },
        { name: "Leads", path: "/crm/dashboards/leads" },
        { name: "Tasks", path: "/crm/dashboards/tasks" },
      ],
    },
    { name: "Insights", path: "/crm/insights", icon: BarChart3 },
    { name: "Pulse", path: "/crm/pulse", icon: Radio, badge: "BETA" },
  ],
  deals: [],
  contacts: [
    {
      name: "Contacts",
      path: "/crm/contacts",
      icon: Contact,
      subItems: [
        { name: "People", path: "/crm/contacts/people" },
        { name: "Organizations", path: "/crm/contacts/organizations" },
        { name: "Contacts timeline", path: "/crm/contacts/timeline" },
        { name: "Merge duplicates", path: "/crm/contacts/merge" },
      ],
    },
  ],
  leads: [
    { name: "Leads Inbox", path: "/crm/leads/inbox", icon: Inbox },
    { type: "label", name: "LEAD CAPTURE" },
    {
      name: "Live Chat",
      path: "/crm/leads/live-chat",
      icon: MessageSquare,
    },
    { name: "Chatbot", path: "/crm/leads/chatbot", icon: Bot },
    { name: "Web Forms", path: "/crm/leads/web-forms", icon: LayoutList },
    {
      name: "Prospector",
      path: "/crm/leads/prospector",
      icon: Binoculars,
    },
    { name: "Web Visitors", path: "/crm/leads/web-visitors", icon: Eye },
    { type: "label", name: "CHANNELS" },
    { name: "Sales Inbox", path: "/crm/inbox", icon: Mail },
    {
      name: "WhatsApp",
      path: "/crm/whatsapp",
      icon: MessageCircle,
    },
    {
      name: "LinkedIn",
      path: "/crm/leads/linkedin",
      icon: Linkedin,
      badge: "NEW",
    },
  ],
  more: [
    { type: "label", name: "WORK & DELIVERY" },
    {
      name: "Projects",
      path: "/crm/projects",
      icon: ClipboardCheck,
      subItems: [
        { name: "Projects", path: "/crm/projects" },
        { name: "Templates", path: "/crm/projects/templates" },
        { name: "Archive", path: "/crm/projects/archive" },
        { name: "Tasks", path: "/crm/projects/tasks" },
      ],
    },
    { name: "Helpdesk", path: "/crm/tickets", icon: MessageSquare },
    { name: "Products", path: "/crm/products", icon: Package },
    { name: "Documents", path: "/crm/documents", icon: FileSignature },
    { type: "label", name: "OUTREACH & AUTOMATION" },
    { name: "Campaigns", path: "/crm/campaigns", icon: Megaphone },
    { name: "Sequences", path: "/crm/sequences", icon: Copy },
    { name: "Automations", path: "/crm/automations", icon: Bot },
    { name: "Auto-assignment", path: "/crm/assignment", icon: GitMerge },
    { type: "label", name: "DATA & ADMIN" },
    { name: "Marketplace", path: "/crm/marketplace", icon: Store },
    { name: "Setup Guide", path: "/crm/setup-guide", icon: BookOpen },
    { name: "Import data", path: "/crm/import", icon: Download },
    { name: "Export data", path: "/crm/export", icon: Upload },
    { name: "Restore data", path: "/crm/restore", icon: History },
    { name: "Settings", path: "/crm/settings", icon: Settings },
  ],
};

function getInitials(name) {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function CrmSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { data: session, status: authStatus } = useSession();
  const { isSidebarExpanded, setIsSidebarExpanded } = useCrmLayout();
  const [activeModule, setActiveModule] = useState("contacts");
  const [expandedItems, setExpandedItems] = useState(() =>
    Object.values(crmModules)
      .flat()
      .filter((i) => i.subItems)
      .map((i) => i.path),
  );
  const [accountOpen, setAccountOpen] = useState(false);
  const [quickCreateOpen, setQuickCreateOpen] = useState(false);
  const [avatarError, setAvatarError] = useState(false);
  const { resolvedTheme } = useTheme();
  const { toggleTheme } = useThemeTransition();
  const isDark = resolvedTheme === "dark";

  const handleModuleClick = (moduleName) => {
    if (activeModule === moduleName) {
      setIsSidebarExpanded(!isSidebarExpanded);
    } else {
      setActiveModule(moduleName);
      setIsSidebarExpanded(true);
    }
  };

  const toggleExpand = (path) => {
    setExpandedItems((prev) =>
      prev.includes(path) ? prev.filter((p) => p !== path) : [...prev, path],
    );
  };

  // Determine which menu is active based on URL if not explicitly set
  React.useEffect(() => {
    if (
      pathname.includes("/leads") ||
      pathname.startsWith("/crm/whatsapp") ||
      pathname.startsWith("/crm/inbox")
    ) {
      setActiveModule("leads");
    } else if (pathname.includes("/deals")) {
      setActiveModule("deals");
    } else if (pathname.includes("/contacts")) {
      setActiveModule("contacts");
    } else if (
      pathname.startsWith("/crm/dashboards") ||
      pathname.startsWith("/crm/insights") ||
      pathname.startsWith("/crm/pulse")
    ) {
      setActiveModule("crm");
    } else if (
      crmModules.more.some(
        (m) =>
          (m.path && pathname.startsWith(m.path)) ||
          m.subItems?.some((s) => pathname.startsWith(s.path)),
      )
    ) {
      setActiveModule("more");
    } else {
      setActiveModule("crm");
    }
  }, [pathname]);

  // Feature access (CRM Settings → Feature access): hide disabled modules.
  // Unset flags default to visible so the sidebar never blanks on error.
  const [featureFlags, setFeatureFlags] = useState({});
  useEffect(() => {
    if (authStatus !== "authenticated" || !session?.accessToken) return;
    fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/crm/settings`, {
      headers: { Authorization: `Bearer ${session.accessToken}` },
    })
      .then((r) => (r.ok ? r.json().catch(() => ({})) : {}))
      .then((d) => {
        if (d?.data?.features) setFeatureFlags(d.data.features);
      })
      .catch(() => {});
  }, [authStatus, session?.accessToken]);

  const FEATURE_PATHS = {
    insights: "/crm/insights",
    projects: "/crm/projects",
    marketplace: "/crm/marketplace",
    pulse: "/crm/pulse",
    prospector: "/crm/leads/prospector",
    web_visitors: "/crm/leads/web-visitors",
  };
  const isFeatureVisible = (item) => {
    if (!item.path) return true;
    const hit = Object.entries(FEATURE_PATHS).find(([, p]) => item.path === p);
    if (!hit) return true;
    return featureFlags[hit[0]] !== false;
  };

  const currentMenu = (crmModules[activeModule] || crmModules.crm).filter(
    (item) => item.type === "label" || isFeatureVisible(item),
  );

  return (
    <div className="flex shrink-0 h-screen bg-white dark:bg-[#0f0f11] transition-all duration-300 border-r border-[#e5e7eb] dark:border-[#2a2b2e] z-50">
      {/* 1. Thin Rail (Global Apps/Actions) */}
      <div className="w-[72px] h-full flex flex-col items-center py-3.5 bg-[#fafafa] dark:bg-[#0b0b0d] border-r border-[#e5e7eb] dark:border-[#2a2b2e] relative z-20">
        {/* Top Action: quick-create */}
        <div className="relative w-full flex justify-center mb-3">
          <div className="relative group flex justify-center w-full">
            <button
              type="button"
              onClick={() => setQuickCreateOpen((v) => !v)}
              aria-label="Create new"
              aria-expanded={quickCreateOpen}
              className={cn(
                "w-9 h-9 rounded-lg flex items-center justify-center shadow-sm transition-all duration-150 cursor-pointer",
                quickCreateOpen
                  ? "bg-[#1e6f4a] text-white ring-2 ring-[#248259]/30"
                  : "bg-[#248259] hover:bg-[#1e6f4a] text-white active:scale-95",
              )}
            >
              <Plus
                className={cn(
                  "w-4 h-4 stroke-[2.25] transition-transform duration-150",
                  quickCreateOpen && "rotate-45",
                )}
              />
            </button>
            {!quickCreateOpen && (
              <div className="pointer-events-none absolute left-full ml-2 top-1/2 -translate-y-1/2 px-2.5 py-1 bg-slate-900 dark:bg-[#1a1b1e] text-white dark:text-[#f3f4f6] text-[11px] font-medium rounded-md opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-150 whitespace-nowrap shadow-lg z-50 border border-transparent dark:border-[#2e3035]">
                Quick create
              </div>
            )}
          </div>

          {quickCreateOpen && (
            <>
              <button
                type="button"
                aria-label="Close quick-create menu"
                className="fixed inset-0 z-40 cursor-default bg-transparent"
                onClick={() => setQuickCreateOpen(false)}
              />
              <div className="absolute left-full ml-2 top-0 z-50 w-52 rounded-xl border border-slate-200 dark:border-[#2e3035] bg-white dark:bg-[#1a1b1e] shadow-xl p-1.5 origin-top-left animate-in fade-in-0 zoom-in-95 duration-150 ease-out">
                <p className="px-3 pt-2 pb-1 text-[10.5px] font-bold tracking-wider text-slate-400 dark:text-slate-500">
                  CREATE NEW
                </p>
                {[
                  {
                    name: "Deal",
                    path: "/crm/deals?new=1",
                    icon: Target,
                  },
                  {
                    name: "Contact",
                    path: "/crm/contacts/people?new=1",
                    icon: Contact,
                  },
                  {
                    name: "Lead",
                    path: "/crm/leads/inbox?new=1",
                    icon: UserPlus,
                  },
                  {
                    name: "Task",
                    path: "/crm/activities?new=1",
                    icon: CheckSquare,
                  },
                ].map((item) => (
                  <button
                    key={item.name}
                    type="button"
                    onClick={() => {
                      setQuickCreateOpen(false);
                      router.push(item.path);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    <item.icon className="w-4 h-4 text-slate-400" />
                    {item.name}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        <div className="w-8 h-px bg-slate-200 dark:bg-[#2a2b2e] mb-2.5 shrink-0" />

        {/* Core CRM navigation — ordered by sales funnel */}
        <nav
          aria-label="CRM navigation"
          className="flex flex-col items-center gap-0.5 w-full"
        >
          {[
            {
              key: "leads",
              label: "Leads",
              icon: Inbox,
              active: activeModule === "leads",
              onClick: () => {
                handleModuleClick("leads");
                if (activeModule !== "leads") router.push("/crm/leads/inbox");
              },
            },
            {
              key: "deals",
              label: "Deals",
              icon: Target,
              active: activeModule === "deals",
              onClick: () => {
                handleModuleClick("deals");
                if (activeModule !== "deals") router.push("/crm/deals");
              },
            },
            {
              key: "contacts",
              label: "Contacts",
              icon: Contact,
              active: activeModule === "contacts",
              onClick: () => {
                handleModuleClick("contacts");
                if (activeModule !== "contacts") router.push("/crm/contacts");
              },
            },
            {
              key: "activities",
              label: "Activities",
              icon: CalendarCheck,
              active: pathname.startsWith("/crm/activities"),
              onClick: () => {
                setIsSidebarExpanded(false);
                router.push("/crm/activities");
              },
            },
            ...(!TEMP_HIDE_CRM_MODULES
              ? [
                  {
                    key: "crm",
                    label: "Reports",
                    title: "Reports & Insights",
                    icon: BarChart3,
                    active: activeModule === "crm",
                    onClick: () => handleModuleClick("crm"),
                  },
                ]
              : []),
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.key}
                className="relative group w-full flex items-center justify-center"
              >
                <button
                  type="button"
                  onClick={item.onClick}
                  title={item.title || item.label}
                  aria-label={item.title || item.label}
                  aria-current={item.active ? "page" : undefined}
                  className={cn(
                    "w-full py-2 px-1 rounded-none flex flex-col items-center justify-center gap-1 transition-all duration-150 cursor-pointer",
                    item.active
                      ? "bg-[#248259]/12 dark:bg-emerald-500/15 text-[#248259] dark:text-emerald-400"
                      : "text-slate-600 dark:text-slate-300/80 hover:text-[#248259] dark:hover:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-500/10",
                  )}
                >
                  <Icon
                    className="w-[18px] h-[18px] shrink-0"
                    strokeWidth={item.active ? 2.1 : 1.75}
                  />
                  <span
                    className={cn(
                      "text-[10px] leading-none tracking-tight truncate max-w-full",
                      item.active ? "font-semibold" : "font-medium",
                    )}
                  >
                    {item.label}
                  </span>
                </button>
              </div>
            );
          })}

          <div className="w-8 h-px bg-slate-200 dark:bg-[#2a2b2e] my-1.5 shrink-0" />

          <div className="relative group w-full flex items-center justify-center">
            <button
              type="button"
              onClick={() => handleModuleClick("more")}
              title="More tools"
              aria-label="More tools"
              className={cn(
                "w-full py-2 px-1 rounded-none flex flex-col items-center justify-center gap-1 transition-all duration-150 cursor-pointer",
                activeModule === "more"
                  ? "bg-[#248259]/12 dark:bg-emerald-500/15 text-[#248259] dark:text-emerald-400"
                  : "text-slate-600 dark:text-slate-300/80 hover:text-[#248259] dark:hover:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-500/10",
              )}
            >
              <MoreHorizontal
                className="w-[18px] h-[18px] shrink-0"
                strokeWidth={2}
              />
              <span
                className={cn(
                  "text-[10px] leading-none tracking-tight truncate max-w-full",
                  activeModule === "more" ? "font-semibold" : "font-medium",
                )}
              >
                More
              </span>
            </button>
          </div>
        </nav>

        {/* Bottom Actions */}
        <div className="mt-auto flex flex-col items-center gap-1.5 w-full">
          <div className="w-8 h-px bg-slate-200 dark:bg-[#2a2b2e] mb-1 shrink-0" />

          <div className="relative group w-full flex justify-center">
            <button
              type="button"
              onClick={() => setIsSidebarExpanded(!isSidebarExpanded)}
              aria-label="Toggle sidebar"
              className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300/80 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-all cursor-pointer"
            >
              <Menu className="w-[18px] h-[18px]" strokeWidth={1.75} />
            </button>
            <div className="pointer-events-none absolute left-full ml-2 top-1/2 -translate-y-1/2 px-2.5 py-1 bg-slate-900 dark:bg-[#1a1b1e] text-white dark:text-[#f3f4f6] text-[11px] font-medium rounded-md opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-150 whitespace-nowrap shadow-lg z-50 border border-transparent dark:border-[#2e3035]">
              {isSidebarExpanded ? "Collapse panel" : "Expand panel"}
            </div>
          </div>

          <div className="relative group w-full flex justify-center">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300/80 hover:text-amber-500 dark:hover:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-500/10 transition-all cursor-pointer"
            >
              {isDark ? (
                <Sun className="w-[18px] h-[18px]" strokeWidth={1.75} />
              ) : (
                <Moon className="w-[18px] h-[18px]" strokeWidth={1.75} />
              )}
            </button>
            <div className="pointer-events-none absolute left-full ml-2 top-1/2 -translate-y-1/2 px-2.5 py-1 bg-slate-900 dark:bg-[#1a1b1e] text-white dark:text-[#f3f4f6] text-[11px] font-medium rounded-md opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-150 whitespace-nowrap shadow-lg z-50 border border-transparent dark:border-[#2e3035]">
              {isDark ? "Light mode" : "Dark mode"}
            </div>
          </div>

          <div className="relative group mt-1 w-full flex justify-center">
            <button
              type="button"
              onClick={() => setAccountOpen((v) => !v)}
              aria-label="Account"
              className="w-9 h-9 rounded-full overflow-hidden bg-[#248259]/15 dark:bg-emerald-500/20 border border-[#248259]/30 dark:border-emerald-500/40 text-[#248259] dark:text-emerald-300 font-semibold text-[12px] flex items-center justify-center cursor-pointer hover:ring-2 hover:ring-[#248259]/30 transition-all"
              title={session?.user?.name || session?.user?.email || "Account"}
            >
              {session?.user?.image && !avatarError ? (
                // eslint-disable-next-line @next/next/no-img-element
                // biome-ignore lint/performance/noImgElement: tiny external avatar, next/image overkill
                <img
                  src={session.user.image}
                  alt=""
                  onError={() => setAvatarError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                getInitials(
                  session?.user?.name || session?.user?.email || "?",
                )
              )}
            </button>
            <div className="pointer-events-none absolute left-full ml-2 bottom-0 px-2.5 py-1 bg-slate-800 dark:bg-[#1a1b1e] text-white dark:text-[#f3f4f6] text-[11px] font-medium rounded opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all whitespace-nowrap shadow-md z-50 border border-transparent dark:border-[#2e3035]">
              {session?.user?.name || session?.user?.email || "Account"}
            </div>

            {accountOpen && (
              <>
                <button
                  type="button"
                  aria-label="Close account menu"
                  className="fixed inset-0 z-40 cursor-default bg-transparent"
                  onClick={() => setAccountOpen(false)}
                />
                <div className="absolute left-full ml-2 bottom-0 z-50 w-60 rounded-xl border border-slate-200 dark:border-[#2e3035] bg-white dark:bg-[#1a1b1e] shadow-xl p-2">
                  <div className="px-3 py-2 border-b border-slate-100 dark:border-[#2e3035] mb-1">
                    <p className="text-[13px] font-semibold text-slate-900 dark:text-white truncate">
                      {session?.user?.name || "Signed in"}
                    </p>
                    {session?.user?.email && (
                      <p className="text-[11.5px] text-slate-500 dark:text-slate-400 truncate">
                        {session?.user?.email}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setAccountOpen(false);
                      router.push("/crm/settings");
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg text-[13px] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#222428] transition-colors"
                  >
                    CRM settings
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAccountOpen(false);
                      handleAppLogout(session);
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg text-[13px] text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors"
                  >
                    Sign out
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* 2. Expandable Panel (Contextual Submenu) */}
      <div
        className={cn(
          "h-full flex flex-col overflow-y-auto overflow-x-hidden custom-scrollbar bg-white dark:bg-[#0f0f11] border-r border-slate-200 dark:border-[#2a2b2e] relative z-10 transition-all duration-200 ease-out",
          isSidebarExpanded &&
            activeModule !== "deals" &&
            !(TEMP_HIDE_CRM_MODULES && activeModule === "crm")
            ? "w-[232px] opacity-100"
            : "w-0 opacity-0 border-r-0",
        )}
      >
        <div className="w-[232px] flex flex-col h-full">
          {/* Panel header — dynamic module title + collapse button */}
          <div className="px-4 h-12 border-b border-slate-200 dark:border-[#23252a] flex items-center justify-between shrink-0">
            <h2 className="text-[12.5px] font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-200 truncate">
              {activeModule === "leads"
                ? "Leads"
                : activeModule === "contacts"
                  ? "Contacts"
                  : activeModule === "crm"
                    ? "Reports"
                    : "More Tools"}
            </h2>
            <button
              type="button"
              onClick={() => setIsSidebarExpanded(false)}
              title="Close panel"
              aria-label="Close panel"
              className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1f2127] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="p-2.5 flex-1 overflow-y-auto custom-scrollbar flex flex-col gap-0.5">
            {currentMenu.map((item) => {
              if (item.type === "label") {
                return (
                  <div
                    key={`label-${item.name}`}
                    className="px-2.5 pt-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500"
                  >
                    {item.name}
                  </div>
                );
              }

              const isExactActive =
                pathname === item.path ||
                item.subItems?.some((sub) => pathname.startsWith(sub.path));
              const Icon = item.icon;
              const isExpanded =
                item.subItems &&
                (expandedItems.includes(item.path) || isExactActive);

              return (
                <div key={item.path} className="flex flex-col">
                  {item.subItems ? (
                    <button
                      type="button"
                      onClick={() => toggleExpand(item.path)}
                      aria-expanded={isExpanded}
                      className={cn(
                        "w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg transition-colors duration-150 text-left cursor-pointer",
                        isExactActive
                          ? "bg-[#248259]/10 dark:bg-emerald-500/15 text-[#248259] dark:text-emerald-400 font-medium"
                          : "text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-[#1a1b1e]",
                      )}
                    >
                      <Icon
                        className={cn(
                          "w-4 h-4 shrink-0",
                          isExactActive
                            ? "text-[#248259] dark:text-emerald-400"
                            : "text-slate-400 dark:text-slate-500",
                        )}
                        strokeWidth={isExactActive ? 2 : 1.75}
                      />
                      <span className="text-[13px] truncate flex-1">
                        {item.name}
                      </span>
                      <ChevronDown
                        className={cn(
                          "w-3.5 h-3.5 text-slate-400 transition-transform duration-200 shrink-0",
                          isExpanded && "rotate-180",
                        )}
                      />
                    </button>
                  ) : (
                    <Link
                      href={item.path}
                      onClick={() => setIsSidebarExpanded(false)}
                      className={cn(
                        "flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg transition-colors duration-150",
                        isExactActive
                          ? "bg-[#248259]/10 dark:bg-emerald-500/15 text-[#248259] dark:text-emerald-400 font-medium"
                          : "text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-[#1a1b1e]",
                      )}
                    >
                      <Icon
                        className={cn(
                          "w-4 h-4 shrink-0",
                          isExactActive
                            ? "text-[#248259] dark:text-emerald-400"
                            : "text-slate-400 dark:text-slate-500",
                        )}
                        strokeWidth={isExactActive ? 2 : 1.75}
                      />
                      <span className="text-[13px] truncate flex-1">
                        {item.name}
                      </span>

                      {item.badge && (
                        <span className="ml-auto px-1.5 py-px rounded text-[9.5px] font-semibold uppercase tracking-wide bg-slate-100 dark:bg-[#222428] text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-[#2e3035]">
                          {item.badge}
                        </span>
                      )}
                    </Link>
                  )}

                  {/* Smooth animated accordion for sub-items */}
                  {item.subItems && (
                    <div
                      className={cn(
                        "grid transition-all duration-200 ease-out",
                        isExpanded
                          ? "grid-rows-[1fr] opacity-100"
                          : "grid-rows-[0fr] opacity-0",
                      )}
                    >
                      <div className="overflow-hidden">
                        <div className="flex flex-col ml-4 my-1 gap-0.5 border-l border-slate-200 dark:border-[#26282e] pl-2.5">
                          {item.subItems.map((subItem) => {
                            const isSubActive = pathname.startsWith(
                              subItem.path,
                            );
                            return (
                              <Link
                                key={subItem.path}
                                href={subItem.path}
                                onClick={() => setIsSidebarExpanded(false)}
                                className={cn(
                                  "text-[12.5px] py-1 px-2 rounded-md transition-colors",
                                  isSubActive
                                    ? "text-[#248259] dark:text-emerald-400 font-medium bg-[#248259]/10 dark:bg-emerald-500/10"
                                    : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100/70 dark:hover:bg-[#1a1b1e]",
                                )}
                              >
                                {subItem.name}
                              </Link>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
