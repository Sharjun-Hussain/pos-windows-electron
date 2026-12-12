"use client";
import {
  ArrowLeft,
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
  Home,
  Inbox,
  Layers,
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
  PlayCircle,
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
import { signOut, useSession } from "next-auth/react";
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
    { name: "Setup Guide", path: "/crm/setup-guide", icon: BookOpen },
    { name: "Activities", path: "/crm/activities", icon: CalendarCheck },
    { name: "Insights", path: "/crm/insights", icon: PlayCircle },
    { name: "Sales Inbox", path: "/crm/inbox", icon: Mail },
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
    { type: "label", name: "LEADBOOSTER" },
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
    { type: "label", name: "ADD-ONS" },
    { name: "Web Visitors", path: "/crm/leads/web-visitors", icon: Eye },
    { type: "label", name: "INTEGRATIONS" },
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
    { name: "Helpdesk", path: "/crm/tickets", icon: MessageSquare },
    { name: "Campaigns", path: "/crm/campaigns", icon: Megaphone },
    { name: "Products", path: "/crm/products", icon: Package },
    { name: "Marketplace", path: "/crm/marketplace", icon: Store },
    { name: "Automations", path: "/crm/automations", icon: Bot },
    {
      name: "Pulse",
      path: "/crm/pulse",
      icon: Radio,
      badge: "BETA",
    },
    {
      name: "Automatic assignment",
      path: "/crm/assignment",
      icon: GitMerge,
    },
    { name: "Sequences", path: "/crm/sequences", icon: Copy },
    {
      name: "Documents",
      path: "/crm/documents",
      icon: FileSignature,
    },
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
    if (pathname.includes("/leads") || pathname.startsWith("/crm/whatsapp")) {
      setActiveModule("leads");
    } else if (pathname.includes("/deals")) setActiveModule("deals");
    else if (pathname.includes("/contacts")) setActiveModule("contacts");
    else if (
      crmModules.more.some(
        (m) =>
          (m.path && pathname.startsWith(m.path)) ||
          m.subItems?.some((s) => pathname.startsWith(s.path)),
      )
    )
      setActiveModule("more");
    else setActiveModule("crm");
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
      <div className="w-[60px] h-full flex flex-col items-center py-5 bg-[#fafafa] dark:bg-[#0b0b0d] border-r border-[#f1f3f5] dark:border-[#2a2b2e] relative z-20">
        {/* Top Action: quick-create */}
        <div className="relative mb-6">
          <div className="relative group">
            <button
              type="button"
              onClick={() => setQuickCreateOpen((v) => !v)}
              aria-label="Create new"
              className={cn(
                "w-8 h-8 rounded-lg border flex items-center justify-center shadow-sm transition-all",
                quickCreateOpen
                  ? "border-slate-800 dark:border-[#2e3035] bg-slate-800 dark:bg-[#1a1b1e] text-white dark:text-[#f3f4f6]"
                  : "border-slate-200 dark:border-[#2e3035] text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-white dark:hover:bg-[#222428]",
              )}
            >
              <Plus className="w-4 h-4" />
            </button>
            {!quickCreateOpen && (
              <div className="absolute left-12 top-1/2 -translate-y-1/2 px-2.5 py-1 bg-slate-800 dark:bg-[#1a1b1e] text-white dark:text-[#f3f4f6] text-[11px] font-medium rounded opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all whitespace-nowrap shadow-md z-50 border border-transparent dark:border-[#2e3035]">
                Add new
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
              <div className="absolute left-12 top-0 z-50 w-52 rounded-xl border border-slate-200 dark:border-[#2e3035] bg-white dark:bg-[#1a1b1e] shadow-xl p-1.5">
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

        <div className="flex flex-col gap-4">
          <div className="relative group">
            <button
              onClick={() => {
                setIsSidebarExpanded(false);
                router.push("/crm");
              }}
              className={cn(
                "w-8 h-8 rounded-lg flex items-center justify-center transition-all",
                pathname === "/crm"
                  ? "text-slate-800 dark:text-slate-200 bg-slate-100 dark:bg-slate-800"
                  : "text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-500/10",
              )}
            >
              <Home className="w-[18px] h-[18px]" strokeWidth={1.5} />
            </button>
            <div className="absolute left-12 top-1/2 -translate-y-1/2 px-2.5 py-1 bg-slate-800 dark:bg-white text-white dark:text-slate-900 text-[11px] font-medium rounded opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all whitespace-nowrap shadow-md z-50">
              Home Space
            </div>
          </div>

          <div className="relative group">
            <button
              onClick={() => {
                setIsSidebarExpanded(false);
                router.push("/crm/activities");
              }}
              className={cn(
                "w-8 h-8 rounded-lg flex items-center justify-center transition-all",
                pathname.startsWith("/crm/activities")
                  ? "text-slate-800 dark:text-slate-200 bg-slate-100 dark:bg-slate-800"
                  : "text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-500/10",
              )}
            >
              <CheckSquare className="w-[18px] h-[18px]" strokeWidth={1.5} />
            </button>
            <div className="absolute left-12 top-1/2 -translate-y-1/2 px-2.5 py-1 bg-slate-800 dark:bg-white text-white dark:text-slate-900 text-[11px] font-medium rounded opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all whitespace-nowrap shadow-md z-50">
              Tasks & Checklists
            </div>
          </div>

          {!TEMP_HIDE_CRM_MODULES && (
            <div className="relative group">
              <button
                onClick={() => handleModuleClick("crm")}
                className={cn(
                  "w-8 h-8 rounded-lg flex items-center justify-center transition-all",
                  activeModule === "crm"
                    ? "text-slate-800 dark:text-slate-200 bg-slate-100 dark:bg-slate-800"
                    : "text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-500/10",
                )}
              >
                <Layers className="w-[18px] h-[18px]" strokeWidth={1.5} />
              </button>
              <div className="absolute left-12 top-1/2 -translate-y-1/2 px-2.5 py-1 bg-slate-800 dark:bg-white text-white dark:text-slate-900 text-[11px] font-medium rounded opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all whitespace-nowrap shadow-md z-50">
                CRM Modules
              </div>
            </div>
          )}

          <div className="relative group">
            <button
              onClick={() => {
                handleModuleClick("deals");
                if (activeModule !== "deals") router.push("/crm/deals");
              }}
              className={cn(
                "w-8 h-8 rounded-lg flex items-center justify-center transition-all",
                activeModule === "deals"
                  ? "text-slate-800 dark:text-slate-200 bg-slate-100 dark:bg-slate-800"
                  : "text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-500/10",
              )}
            >
              <Target className="w-[18px] h-[18px]" strokeWidth={1.5} />
            </button>
            <div className="absolute left-12 top-1/2 -translate-y-1/2 px-2.5 py-1 bg-slate-800 dark:bg-white text-white dark:text-slate-900 text-[11px] font-medium rounded opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all whitespace-nowrap shadow-md z-50">
              Deals
            </div>
          </div>

          <div className="relative group">
            <button
              onClick={() => {
                handleModuleClick("contacts");
                if (activeModule !== "contacts") router.push("/crm/contacts");
              }}
              className={cn(
                "w-8 h-8 rounded-lg flex items-center justify-center transition-all",
                activeModule === "contacts"
                  ? "text-slate-800 dark:text-slate-200 bg-slate-100 dark:bg-slate-800"
                  : "text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-500/10",
              )}
            >
              <Contact className="w-[18px] h-[18px]" strokeWidth={1.5} />
            </button>
            <div className="absolute left-12 top-1/2 -translate-y-1/2 px-2.5 py-1 bg-slate-800 dark:bg-white text-white dark:text-slate-900 text-[11px] font-medium rounded opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all whitespace-nowrap shadow-md z-50">
              Contacts Space
            </div>
          </div>

          <div className="relative group">
            <button
              onClick={() => {
                handleModuleClick("leads");
                if (activeModule !== "leads")
                  router.push("/crm/leads/inbox");
              }}
              className={cn(
                "w-8 h-8 rounded-lg flex items-center justify-center transition-all relative",
                activeModule === "leads"
                  ? "text-slate-800 dark:text-slate-200 bg-slate-100 dark:bg-slate-800"
                  : "text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-500/10",
              )}
            >
              <CheckSquare className="w-[18px] h-[18px]" strokeWidth={1.5} />
            </button>
            <div className="absolute left-12 top-1/2 -translate-y-1/2 px-2.5 py-1 bg-slate-800 dark:bg-white text-white dark:text-slate-900 text-[11px] font-medium rounded opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all whitespace-nowrap shadow-md z-50">
              Leads
            </div>
          </div>

          <div className="relative group mt-2">
            <button
              onClick={() => handleModuleClick("more")}
              className={cn(
                "w-8 h-8 rounded-lg flex items-center justify-center transition-all relative",
                activeModule === "more"
                  ? "text-slate-800 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 shadow-sm"
                  : "text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-500/10",
              )}
            >
              <MoreHorizontal className="w-[18px] h-[18px]" strokeWidth={2} />
            </button>
            <div className="absolute left-12 top-1/2 -translate-y-1/2 px-2.5 py-1 bg-slate-800 dark:bg-white text-white dark:text-slate-900 text-[11px] font-medium rounded opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all whitespace-nowrap shadow-md z-50">
              More
            </div>
          </div>
        </div>

        {/* Bottom Actions */}
        <div className="mt-auto flex flex-col gap-4">
          <div className="relative group">
            <button
              onClick={() => setIsSidebarExpanded(!isSidebarExpanded)}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all"
            >
              <Menu className="w-[18px] h-[18px]" strokeWidth={1.5} />
            </button>
            <div className="absolute left-12 top-1/2 -translate-y-1/2 px-2.5 py-1 bg-slate-800 dark:bg-white text-white dark:text-slate-900 text-[11px] font-medium rounded opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all whitespace-nowrap shadow-md z-50">
              Toggle Sidebar
            </div>
          </div>

          <div className="relative group">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 dark:text-slate-500 hover:text-amber-500 dark:hover:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-500/10 transition-all"
            >
              {isDark ? (
                <Sun className="w-[18px] h-[18px]" strokeWidth={1.5} />
              ) : (
                <Moon className="w-[18px] h-[18px]" strokeWidth={1.5} />
              )}
            </button>
            <div className="absolute left-12 top-1/2 -translate-y-1/2 px-2.5 py-1 bg-slate-800 dark:bg-white text-white dark:text-slate-900 text-[11px] font-medium rounded opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all whitespace-nowrap shadow-md z-50">
              {isDark ? "Light mode" : "Dark mode"}
            </div>
          </div>

          <div className="relative group mt-2">
            <button
              type="button"
              onClick={() => setAccountOpen((v) => !v)}
              aria-label="Account"
              className="w-8 h-8 rounded-full overflow-hidden bg-indigo-100 dark:bg-indigo-900 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-400 font-bold text-xs flex items-center justify-center cursor-pointer shadow-sm hover:ring-2 hover:ring-indigo-300 dark:hover:ring-indigo-700 transition-all"
              title={session?.user?.name || session?.user?.email || "Account"}
            >
              {session?.user?.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                // biome-ignore lint/performance/noImgElement: tiny external avatar, next/image overkill
                <img
                  src={session?.user?.image}
                  alt={session?.user?.name || "Account"}
                  className="w-full h-full object-cover"
                />
              ) : (
                getInitials(
                  session?.user?.name || session?.user?.email || "?",
                )
              )}
            </button>
            <div className="absolute left-12 bottom-0 px-2.5 py-1 bg-slate-800 dark:bg-[#1a1b1e] text-white dark:text-[#f3f4f6] text-[11px] font-medium rounded opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all whitespace-nowrap shadow-md z-50 border border-transparent dark:border-[#2e3035]">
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
                <div className="absolute left-12 bottom-0 z-50 w-60 rounded-xl border border-slate-200 dark:border-[#2e3035] bg-white dark:bg-[#1a1b1e] shadow-xl p-2">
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
          "h-full flex flex-col overflow-y-auto overflow-x-hidden custom-scrollbar bg-white dark:bg-[#0f0f11] border-r border-slate-200 dark:border-[#2a2b2e] relative z-10 transition-all duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)]",
          isSidebarExpanded &&
            activeModule !== "deals" &&
            !(TEMP_HIDE_CRM_MODULES && activeModule === "crm")
            ? "w-60 opacity-100"
            : "w-0 opacity-0",
        )}
      >
        <div className="p-5 pt-6 w-60">
          <div className="flex flex-col mb-6">
            <div className="flex items-center justify-between mb-0.5">
              <h2 className="text-[14.5px] font-bold text-slate-900 dark:text-white tracking-tight">
                Sales CRM Panel
              </h2>
              <div className="w-2.5 h-2.5 rounded-full border-2 border-indigo-600 dark:border-indigo-500 shadow-[0_0_8px_rgba(79,70,229,0.3)]"></div>
            </div>
            <span className="text-[11px] text-slate-400 dark:text-slate-500 font-medium flex items-center gap-1 group cursor-pointer hover:text-indigo-600 dark:hover:text-indigo-400">
              Pipeline Space{" "}
              <ArrowLeft className="w-3 h-3 rotate-180 transition-transform group-hover:translate-x-0.5" />
            </span>
          </div>

          <div className="flex flex-col gap-1.5">
            {currentMenu.map((item) => {
              if (item.type === "label") {
                return (
                  <div key={`label-${item.name}`} className="px-3 pt-4 pb-1">
                    <span className="text-[10.5px] font-bold text-slate-500 dark:text-slate-400 tracking-wider">
                      {item.name}
                    </span>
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
                  <Link
                    href={item.path}
                    onClick={() => {
                      // Toggle section dropdowns, then auto-hide the panel
                      if (item.subItems) {
                        toggleExpand(item.path);
                      }
                      setIsSidebarExpanded(false);
                    }}
                    className={cn(
                      "flex items-center gap-3.5 px-3 py-2.5 rounded-[10px] transition-all duration-200 group relative",
                      isExactActive
                        ? "bg-slate-100/80 dark:bg-slate-800 text-slate-900 dark:text-white font-semibold shadow-[0_1px_2px_rgba(0,0,0,0.02)]"
                        : "text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50 hover:text-slate-900 dark:hover:text-white",
                    )}
                  >
                    <Icon
                      className={cn(
                        "w-4 h-4 shrink-0 transition-transform",
                        isExactActive
                          ? "text-slate-800 dark:text-slate-200"
                          : "text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300",
                      )}
                      strokeWidth={isExactActive ? 2 : 1.5}
                    />
                    <span className="text-[13.5px] tracking-tight">
                      {item.name}
                    </span>

                    {item.name === "Setup Guide" && (
                      <span className="ml-auto w-[18px] h-[18px] rounded-full bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-200 dark:border-indigo-500/30 text-indigo-600 dark:text-indigo-400 text-[9px] flex items-center justify-center font-bold">
                        1
                      </span>
                    )}
                    {item.badge && (
                      <span className="ml-auto px-1.5 py-0.5 rounded-full bg-blue-500 text-white text-[9px] font-bold tracking-wider">
                        {item.badge}
                      </span>
                    )}
                    {item.subItems && (
                      <ChevronDown
                        className={cn(
                          "w-3.5 h-3.5 ml-auto text-slate-400 transition-transform",
                          isExpanded ? "rotate-180" : "",
                        )}
                      />
                    )}
                  </Link>

                  {/* Sub Items (visible when the section is toggled open) */}
                  {item.subItems && isExpanded && (
                    <div className="flex flex-col ml-7 mt-1 gap-1 border-l border-slate-200 dark:border-slate-800 pl-3 py-1">
                      {item.subItems.map((subItem) => {
                        const isSubActive = pathname.startsWith(subItem.path);
                        return (
                          <Link
                            key={subItem.path}
                            href={subItem.path}
                            onClick={() => setIsSidebarExpanded(false)}
                            className={cn(
                              "text-[12.5px] py-1.5 px-2 rounded-md transition-colors",
                              isSubActive
                                ? "text-slate-900 dark:text-white font-medium bg-slate-50 dark:bg-slate-800/50"
                                : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-50/50 dark:hover:bg-slate-800/30",
                            )}
                          >
                            {subItem.name}
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {!TEMP_HIDE_CRM_MODULES && (
            <>
              {/* Secondary Documentation Block */}
              <div className="mt-8 flex items-center justify-between px-1 mb-3">
                <h4 className="text-[12.5px] font-bold text-slate-700 dark:text-slate-300 tracking-tight">
                  Support center
                </h4>
                <Plus className="w-3.5 h-3.5 text-slate-400 cursor-pointer hover:text-slate-700 dark:hover:text-slate-200 transition-colors" />
              </div>

              <div className="flex flex-col gap-2 px-1">
                {[
                  {
                    name: "Knowledge Base",
                    color: "bg-fuchsia-500",
                    desc: "CRM documentation",
                  },
                  {
                    name: "Implementation",
                    color: "bg-blue-500",
                    desc: "Deployment notes",
                  },
                  {
                    name: "Product Updates",
                    color: "bg-emerald-500",
                    desc: "Latest releases",
                  },
                ].map((doc) => (
                  <div
                    key={doc.name}
                    className="flex items-start justify-between p-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer group transition-colors"
                  >
                    <div className="flex items-start gap-2.5">
                      <div
                        className={cn(
                          "w-2 h-2 rounded-full mt-1.5 shadow-sm",
                          doc.color,
                        )}
                      />
                      <div className="flex flex-col">
                        <span className="text-[12px] font-bold text-slate-700 dark:text-slate-300">
                          {doc.name}
                        </span>
                        <span className="text-[10px] text-slate-400 dark:text-slate-500">
                          {doc.desc}
                        </span>
                      </div>
                    </div>
                    <ArrowLeft className="w-3 h-3 text-slate-300 dark:text-slate-600 rotate-180 mt-1 opacity-0 group-hover:opacity-100 transition-opacity" />
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
