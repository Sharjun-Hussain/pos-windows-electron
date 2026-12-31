"use client";

import {
  ArrowDownRight,
  ArrowLeft,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  Building,
  ChevronDown,
  CreditCard,
  FileCheck,
  FileSpreadsheet,
  FileText,
  Landmark,
  Layers,
  LayoutDashboard,
  Network,
  PieChart,
  PlusCircle,
  Receipt,
  Scale,
  Settings,
  Tags,
  TrendingDown,
  TrendingUp,
  UserCheck,
  Users,
  Wallet,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import React, { useEffect, useMemo, useState } from "react";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { SuiteLink } from "@/components/navigation/SuiteLink";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import { useTenantCapabilities } from "@/contexts/CapabilityContext";
import { cn } from "@/lib/utils";
import { useAccountingLayout } from "./AccountingLayoutContext";

const ADVANCED_NAV_SECTIONS = [
  {
    header: "Overview",
    items: [
      {
        id: "dashboard",
        title: "Financial Overview",
        url: "/accounting/dashboard",
        icon: LayoutDashboard,
        exact: true,
      },
    ],
  },
  {
    header: "General Ledger",
    items: [
      {
        id: "coa",
        title: "Chart of Accounts",
        url: "/accounting",
        icon: Scale,
        exact: true,
        badge: "Core",
      },
      {
        id: "journals",
        title: "Journal Entries",
        url: "/accounting/journal",
        icon: BookOpen,
        subItems: [
          {
            title: "Manual Journal",
            url: "/accounting/journal",
            icon: FileText,
            exact: true,
          },
          {
            title: "Record New Entry",
            url: "/accounting/journal?new=1",
            icon: PlusCircle,
          },
        ],
      },
    ],
  },
  {
    header: "Parties & Sub-Ledgers",
    items: [
      {
        id: "ledgers",
        title: "Accounts Ledgers",
        icon: Layers,
        subItems: [
          {
            title: "Customer Balances (AR)",
            url: "/accounting/customer-ledgers",
            icon: Users,
          },
          {
            title: "Supplier Balances (AP)",
            url: "/accounting/supplier-ledgers",
            icon: Building,
          },
          {
            title: "Distributor Ledgers",
            url: "/accounting/distributor-ledgers",
            icon: Network,
          },
          {
            title: "Vendor Bills (GRNs)",
            url: "/accounting/bills",
            icon: Receipt,
          },
          {
            title: "Payments & Allocations",
            url: "/accounting/payments",
            icon: CreditCard,
          },
          {
            title: "AR / AP Aging",
            url: "/accounting/aging",
            icon: Layers,
          },
        ],
      },
    ],
  },
  {
    header: "Cash & Banking",
    items: [
      {
        id: "banking",
        title: "Cash & Cheques",
        icon: Landmark,
        subItems: [
          {
            title: "Cheque Register",
            url: "/accounting/cheques",
            icon: Receipt,
          },
          {
            title: "Operating Expenses",
            url: "/accounting/expenses",
            icon: Wallet,
          },
          {
            title: "Expense Categories",
            url: "/accounting/expense-categories",
            icon: Tags,
          },
        ],
      },
    ],
  },
  {
    header: "Financial Reports",
    items: [
      {
        id: "reports",
        title: "Financial Statements",
        url: "/accounting/reports",
        icon: BarChart3,
        subItems: [
          {
            title: "Trial Balance",
            url: "/accounting/reports?tab=trial-balance",
            icon: Scale,
          },
          {
            title: "Profit & Loss (P&L)",
            url: "/accounting/reports?tab=profit-loss",
            icon: TrendingUp,
          },
          {
            title: "Balance Sheet",
            url: "/accounting/reports?tab=balance-sheet",
            icon: FileSpreadsheet,
          },
        ],
      },
    ],
  },
  {
    header: "Configuration",
    items: [
      {
        id: "settings",
        title: "Accounting Settings",
        url: "/accounting/settings",
        icon: Settings,
        exact: true,
      },
    ],
  },
];

function PlusIcon(props) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M5 12h14" />
      <path d="M12 5v14" />
    </svg>
  );
}

function AccountingSidebarContent({ isMobile = false, onClose }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentFullPath = searchParams?.toString()
    ? `${pathname}?${searchParams.toString()}`
    : pathname;
  const { isSidebarExpanded } = useAccountingLayout();

  // On mobile drawers, sidebar is always visually expanded
  const expanded = isMobile || isSidebarExpanded;

  const { data: session } = useSession();
  const { business } = useAppSettings();
  const capabilities = useTenantCapabilities();

  // Check if organization has other core modules enabled (Sales/POS/Operations/CRM/HRM)
  // If they ONLY purchased Accounting (i.e. no POS/Sales, no B2B, no ERP modules), hide "Back to ERP"
  const canGoBackToERP = useMemo(() => {
    if (!business) return true;

    // Master business always has access to all suites
    if (business.is_master) return true;

    // Check V2 capabilities
    if (capabilities?.isV2 && capabilities?.modules) {
      const hasCoreSalesOrOps =
        Boolean(capabilities.channels?.pos) ||
        Boolean(capabilities.channels?.b2b) ||
        Boolean(capabilities.channels?.ecommerce) ||
        Boolean(capabilities.modules?.pos_billing) ||
        Boolean(capabilities.modules?.inventory_basic) ||
        Boolean(capabilities.modules?.crm_suite) ||
        Boolean(capabilities.modules?.hrm_suite);
      return hasCoreSalesOrOps;
    }

    // Legacy mode / standard business flags:
    // If POS/Sales is explicitly disabled AND b2b is false, they are standalone accounting
    const hasPos = business.pos_enabled !== false;
    const hasB2b = business.b2b_sales_enabled !== false;
    const hasCrm = Boolean(business.crm_enabled);
    const hasHrm = Boolean(business.hrm_enabled);

    return hasPos || hasB2b || hasCrm || hasHrm;
  }, [business, capabilities]);

  // What the plan includes (old plans keep the full list).
  const navSections = ADVANCED_NAV_SECTIONS.map((section) => ({
    ...section,
    items: section.items
      .map((item) =>
        item.subItems
          ? {
              ...item,
              subItems: item.subItems.filter((s) =>
                capabilities.canOpen(s.url),
              ),
            }
          : item,
      )
      .filter((item) =>
        item.subItems
          ? item.subItems.length > 0
          : capabilities.canOpen(item.url),
      ),
  })).filter((section) => section.items.length > 0);

  // Helper function to check if a navigation sub-item is active
  const isItemActive = (sub) => {
    const [subPath, subQuery] = sub.url.split("?");

    // If pathname does not match the base path, not active
    if (pathname !== subPath) {
      return false;
    }

    // Special handling for Financial Statements tabs
    if (pathname === "/accounting/reports") {
      const currentTab = searchParams?.get("tab") || "trial-balance";
      const targetTab = new URLSearchParams(subQuery || "").get("tab");
      return currentTab === targetTab;
    }

    // Special handling for Journal Entries tabs
    if (pathname === "/accounting/journal") {
      const isNewActive = searchParams?.get("new") === "1";
      const targetIsNew =
        new URLSearchParams(subQuery || "").get("new") === "1";
      return isNewActive === targetIsNew;
    }

    // Default exact / query matching
    if (subQuery) {
      const targetParams = new URLSearchParams(subQuery);
      for (const [k, v] of targetParams.entries()) {
        if (searchParams?.get(k) !== v) return false;
      }
      return true;
    }

    return true;
  };

  // Keep track of open collapsible groups
  const [openGroups, setOpenGroups] = useState({
    journals: false,
    ledgers: true,
    banking: false,
    reports: true,
  });

  // Automatically expand group containing active route
  useEffect(() => {
    ADVANCED_NAV_SECTIONS.forEach((section) => {
      section.items.forEach((item) => {
        if (item.subItems) {
          const hasActiveChild = item.subItems.some((sub) => isItemActive(sub));
          if (hasActiveChild) {
            setOpenGroups((prev) => ({ ...prev, [item.id]: true }));
          }
        }
      });
    });
  }, [pathname, currentFullPath]);

  const toggleGroup = (id) => {
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="flex flex-col h-full bg-card select-none">
      {/* Brand Header */}
      <div className="h-14 px-4 flex items-center justify-between border-b border-border/60 shrink-0">
        <Link
          href="/accounting/dashboard"
          onClick={() => onClose?.()}
          className="flex items-center gap-2.5 min-w-0"
        >
          <div className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-bold shadow-xs">
            <Scale className="size-4" />
          </div>
          {expanded && (
            <div className="flex flex-col min-w-0 leading-tight">
              <span className="text-[13px] font-semibold text-foreground truncate">
                Finance & Accounts
              </span>
              <span className="text-[10px] text-muted-foreground font-medium truncate">
                Double-Entry Ledger
              </span>
            </div>
          )}
        </Link>
      </div>

      {/* Optional: Go Back to ERP Dashboard if organization has Sales/Operations/Other suites enabled */}
      {canGoBackToERP && (
        <div className="px-2.5 pt-2.5 pb-1 shrink-0">
          <SuiteLink
            href="/"
            suite="erp"
            onClick={() => onClose?.()}
            title="Return to ERP Operations Dashboard"
            className={cn(
              "group flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-xs font-semibold transition-all duration-150 border border-border/60 bg-muted/30 hover:bg-accent/80 hover:border-sidebar-border text-foreground/80 hover:text-foreground",
              !expanded && "justify-center px-0 py-2",
            )}
          >
            <ArrowLeft className="size-3.5 text-muted-foreground group-hover:text-foreground transition-colors shrink-0" />
            {expanded && (
              <span className="truncate text-[11.5px]">Back to ERP</span>
            )}
          </SuiteLink>
        </div>
      )}

      {/* Navigation Groups */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4 thin-scrollbar">
        {navSections.map((section) => (
          <div key={section.header} className="space-y-1">
            {expanded ? (
              <p className="px-2.5 text-[11px] font-medium text-muted-foreground/80">
                {section.header}
              </p>
            ) : (
              <div className="h-2" />
            )}

            {section.items.map((item) => {
              const Icon = item.icon;
              const hasSub =
                Array.isArray(item.subItems) && item.subItems.length > 0;
              const isOpen = openGroups[item.id] ?? false;

              // Check if self or any sub-item is active
              const isSelfActive = item.exact
                ? pathname === item.url
                : item.url &&
                  (pathname === item.url ||
                    pathname.startsWith(item.url.split("?")[0]));

              const isChildActive =
                hasSub && item.subItems.some((sub) => isItemActive(sub));

              const isActive = isSelfActive || isChildActive;

              if (!hasSub) {
                return (
                  <Link
                    key={item.id}
                    href={item.url}
                    onClick={() => onClose?.()}
                    title={!expanded ? item.title : undefined}
                    className={cn(
                      "flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-[12.5px] transition-all group",
                      isActive
                        ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 font-semibold shadow-2xs"
                        : "text-muted-foreground hover:text-foreground hover:bg-muted/70 font-medium",
                    )}
                  >
                    <Icon
                      className={cn(
                        "size-4 shrink-0 transition-transform group-hover:scale-105",
                        isActive
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-muted-foreground group-hover:text-foreground",
                      )}
                    />
                    {expanded && (
                      <div className="flex items-center justify-between w-full min-w-0">
                        <span className="truncate">{item.title}</span>
                        {item.badge && (
                          <span
                            className={cn(
                              "rounded px-1.5 py-0.2 text-[9px] font-semibold",
                              isActive
                                ? "bg-emerald-500/20 text-emerald-800 dark:text-emerald-300"
                                : "bg-muted text-muted-foreground",
                            )}
                          >
                            {item.badge}
                          </span>
                        )}
                      </div>
                    )}
                  </Link>
                );
              }

              // Collapsible Group
              return (
                <div key={item.id} className="space-y-0.5">
                  <button
                    type="button"
                    onClick={() => toggleGroup(item.id)}
                    title={!expanded ? item.title : undefined}
                    className={cn(
                      "flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-[12.5px] transition-all group cursor-pointer",
                      isActive
                        ? "text-foreground font-semibold bg-muted/40"
                        : "text-muted-foreground hover:text-foreground hover:bg-muted/70 font-medium",
                    )}
                  >
                    <div className="flex items-center gap-2.5 min-w-0 truncate">
                      <Icon
                        className={cn(
                          "size-4 shrink-0 transition-transform group-hover:scale-105",
                          isActive
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-muted-foreground group-hover:text-foreground",
                        )}
                      />
                      {expanded && (
                        <span className="truncate">{item.title}</span>
                      )}
                    </div>

                    {expanded && (
                      <ChevronDown
                        className={cn(
                          "size-3.5 text-muted-foreground/80 transition-transform duration-300 shrink-0 ease-[cubic-bezier(0.4,0,0.2,1)]",
                          isOpen && "rotate-180",
                        )}
                      />
                    )}
                  </button>

                  {/* Sub items dropdown with smooth grid accordion & staggered item reveal */}
                  {expanded && (
                    <div
                      className={cn(
                        "grid transition-all duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]",
                        isOpen
                          ? "grid-rows-[1fr] opacity-100"
                          : "grid-rows-[0fr] opacity-0 pointer-events-none",
                      )}
                    >
                      <div className="overflow-hidden">
                        <div
                          className={cn(
                            "relative pl-3.5 pr-1 space-y-1 ml-4.5 py-1.5 border-l-2 border-slate-300 dark:border-slate-700 transition-all duration-300",
                            isOpen
                              ? "opacity-100 scale-y-100 origin-top"
                              : "opacity-0 scale-y-95 origin-top",
                          )}
                        >
                          {item.subItems.map((sub, idx) => {
                            const SubIcon = sub.icon;
                            const isSubActive = isItemActive(sub);

                            return (
                              <Link
                                key={sub.url}
                                href={sub.url}
                                onClick={() => onClose?.()}
                                style={{
                                  transitionDelay: isOpen
                                    ? `${idx * 45}ms`
                                    : "0ms",
                                }}
                                className={cn(
                                  "flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12px] relative group/sub cursor-pointer",
                                  "transition-all duration-200 ease-out transform",
                                  isOpen
                                    ? "opacity-100 translate-x-0"
                                    : "opacity-0 -translate-x-2",
                                  isSubActive
                                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 font-semibold shadow-2xs before:absolute before:-left-[15px] before:top-1/2 before:-translate-y-1/2 before:w-2 before:h-[2px] before:bg-emerald-500 before:rounded-full before:transition-all before:duration-200"
                                    : "text-muted-foreground hover:text-foreground hover:bg-muted/60 font-medium before:absolute before:-left-[15px] before:top-1/2 before:-translate-y-1/2 before:w-2 before:h-[1.5px] before:bg-slate-300 dark:before:bg-slate-700 before:opacity-70 before:transition-all before:duration-200",
                                )}
                              >
                                <SubIcon
                                  className={cn(
                                    "size-3.5 shrink-0 transition-colors",
                                    isSubActive
                                      ? "text-emerald-600 dark:text-emerald-400"
                                      : "text-muted-foreground group-hover/sub:text-foreground",
                                  )}
                                />
                                <span className="truncate">{sub.title}</span>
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
        ))}
      </nav>
    </div>
  );
}

export function AccountingSidebar({ className }) {
  const { isSidebarExpanded } = useAccountingLayout();

  return (
    <aside
      className={cn(
        "h-screen sticky top-0 hidden lg:flex flex-col bg-card border-r border-border/80 transition-all duration-300 z-40 shrink-0 select-none shadow-xs",
        isSidebarExpanded ? "w-64" : "w-18",
        className,
      )}
    >
      <AccountingSidebarContent isMobile={false} />
    </aside>
  );
}

export function AccountingMobileSidebar() {
  const { isMobileSidebarOpen, setIsMobileSidebarOpen } = useAccountingLayout();
  const pathname = usePathname();

  // Close mobile sidebar on route change
  useEffect(() => {
    setIsMobileSidebarOpen(false);
  }, [pathname, setIsMobileSidebarOpen]);

  return (
    <Sheet open={isMobileSidebarOpen} onOpenChange={setIsMobileSidebarOpen}>
      <SheetContent
        side="left"
        className="p-0 w-72 sm:w-80 border-r border-border/80 bg-card z-50 flex flex-col h-full focus:outline-none"
      >
        <SheetTitle className="sr-only">Accounting Navigation Menu</SheetTitle>
        <SheetDescription className="sr-only">
          Double-entry ledger suite navigation
        </SheetDescription>
        <AccountingSidebarContent
          isMobile={true}
          onClose={() => setIsMobileSidebarOpen(false)}
        />
      </SheetContent>
    </Sheet>
  );
}
