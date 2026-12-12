"use client";

import React, { Fragment, useEffect, useState } from "react";
import {
  Briefcase,
  CalendarClock,
  Home,
  Inbox,
  Settings,
  TrendingUp,
  UserPlus,
  Users,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { UserWorkspaceMenu } from "@/components/navigation/UserWorkspaceMenu";

const SEGMENT_LABELS = {
  deals: "Deals",
  contacts: "Contacts",
  dashboards: "Dashboards",
  overview: "Overview",
  people: "People",
  organizations: "Organizations",
  timeline: "Timeline",
  merge: "Merge",
  leads: "Leads",
  inbox: "Inbox",
  chatbot: "Chatbot",
  linkedin: "LinkedIn",
  "live-chat": "Live Chat",
  prospector: "Prospector",
  "web-forms": "Web Forms",
  "web-visitors": "Web Visitors",
  activities: "Activities",
  insights: "Insights",
  import: "Import",
  export: "Export",
  restore: "Restore",
  marketplace: "Marketplace",
  projects: "Projects",
  tasks: "Tasks",
  templates: "Templates",
  archive: "Archive",
  assignment: "Assignment",
  automations: "Automations",
  campaigns: "Campaigns",
  documents: "Documents",
  "pipeline-settings": "Pipeline Settings",
  products: "Products",
  pulse: "Pulse",
  sequences: "Sequences",
  "setup-guide": "Setup Guide",
  welcome: "Welcome",
};

const SEGMENT_ICONS = {
  deals: Briefcase,
  contacts: Users,
  leads: UserPlus,
  activities: CalendarClock,
  inbox: Inbox,
  insights: TrendingUp,
  settings: Settings,
};

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const formatSegment = (segment) =>
  SEGMENT_LABELS[segment] ||
  segment
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

export function CrmBreadcrumb() {
  const pathname = usePathname();
  const [dealTitle, setDealTitle] = React.useState("");

  React.useEffect(() => {
    const handleTitle = (e) => {
      if (e.detail?.title) {
        setDealTitle(e.detail.title);
      }
    };
    window.addEventListener("crm:breadcrumb:title", handleTitle);
    return () => window.removeEventListener("crm:breadcrumb:title", handleTitle);
  }, []);

  if (!pathname.startsWith("/crm") || pathname === "/crm/welcome")
    return null;

  const rawSegments = pathname
    .replace(/^\/crm\/?/, "")
    .split("/")
    .filter(Boolean);

  if (rawSegments.length === 0) return null;

  const displayed = [];
  let previousSegment = null;
  let isFirst = true;

  rawSegments.forEach((segment, index) => {
    let label = formatSegment(segment);
    if (UUID_RE.test(segment))
      label = previousSegment === "deals" ? (dealTitle || "Deal") : "Details";

    displayed.push({
      href: `/crm/${rawSegments.slice(0, index + 1).join("/")}`,
      label,
      icon: isFirst ? SEGMENT_ICONS[segment] : null,
      isLast: index === rawSegments.length - 1,
    });

    isFirst = false;
    previousSegment = segment;
  });

  return (
    <nav
      aria-label="breadcrumb"
      className="h-11 shrink-0 flex items-center justify-between px-6 border-b border-slate-200 dark:border-[#2e3035] bg-white dark:bg-[#0f0f11] z-10"
    >
      <Breadcrumb>
        <BreadcrumbList className="flex-nowrap flex items-center gap-1">
          <BreadcrumbItem key="home">
            <BreadcrumbLink asChild>
              <Link
                href="/"
                className="flex items-center gap-1.5 px-2 py-1 rounded-md text-slate-500 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-slate-100 dark:hover:bg-[#1a1b1e] transition-colors"
              >
                <Home className="h-3.5 w-3.5" />
                <span className="hidden sm:inline text-[12px] font-semibold">
                  Home
                </span>
              </Link>
            </BreadcrumbLink>
          </BreadcrumbItem>

          {displayed.map((item) => (
            <Fragment key={item.href}>
              <BreadcrumbSeparator className="text-slate-300 dark:text-slate-700" />
              <BreadcrumbItem>
                {item.isLast ? (
                  <span className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200/80 dark:border-emerald-800/40 font-bold text-[12px] shadow-2xs">
                    {item.icon && <item.icon className="h-3.5 w-3.5" />}
                    <span>{item.label}</span>
                  </span>
                ) : (
                  <BreadcrumbLink asChild>
                    <Link
                      href={item.href}
                      className="flex items-center gap-1.5 px-2 py-1 rounded-md text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-slate-100 dark:hover:bg-[#1a1b1e] transition-colors font-semibold text-[12px]"
                    >
                      {item.icon && <item.icon className="h-3.5 w-3.5" />}
                      <span>{item.label}</span>
                    </Link>
                  </BreadcrumbLink>
                )}
              </BreadcrumbItem>
            </Fragment>
          ))}
        </BreadcrumbList>
      </Breadcrumb>

      <div className="flex items-center gap-2">
        <UserWorkspaceMenu />
      </div>
    </nav>
  );
}
