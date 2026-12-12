"use client";

import React, { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  Boxes,
  Briefcase,
  Check,
  ChevronDown,
  Layers,
  Sparkles,
  Target,
  Users,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

export const SUITES = [
  {
    id: "erp",
    name: "ERP & Operations",
    shortName: "Operations",
    tagline: "POS, Inventory & Billing",
    path: "/",
    icon: Boxes,
    color: "emerald",
    bgClass: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
    borderClass: "border-emerald-500/30",
    badge: "Core",
    matches: (pathname) =>
      !pathname.startsWith("/crm") && !pathname.startsWith("/hrm"),
  },
  {
    id: "crm",
    name: "Sales CRM",
    shortName: "CRM",
    tagline: "Deals, Leads & Pipeline",
    path: "/crm/deals",
    icon: Target,
    color: "blue",
    bgClass: "bg-blue-500/15 text-blue-600 dark:text-blue-400",
    borderClass: "border-blue-500/30",
    badge: "Sales",
    matches: (pathname) => pathname.startsWith("/crm"),
  },
  {
    id: "hrm",
    name: "HRM & People",
    shortName: "HRM",
    tagline: "Attendance, Leaves & Payroll",
    path: "/hrm/dashboard",
    icon: Users,
    color: "violet",
    bgClass: "bg-violet-500/15 text-violet-600 dark:text-violet-400",
    borderClass: "border-violet-500/30",
    badge: "People",
    matches: (pathname) => pathname.startsWith("/hrm"),
  },
];

export function SuiteSwitcher({ isCollapsed = false, className = "" }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const activeSuite =
    SUITES.find((s) => s.matches(pathname)) || SUITES[0];

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Switch Suite"
          className={cn(
            "group relative flex items-center gap-2.5 rounded-xl border border-sidebar-border/60 bg-background/50 backdrop-blur-xs p-2 text-left transition-all hover:border-sidebar-border hover:bg-accent/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40",
            isCollapsed ? "justify-center w-11 h-11 p-0" : "w-full",
            className
          )}
          title={isCollapsed ? `${activeSuite.name} (Click to switch)` : undefined}
        >
          <div
            className={cn(
              "flex size-7 shrink-0 items-center justify-center rounded-lg font-bold transition-transform group-hover:scale-105",
              activeSuite.bgClass
            )}
          >
            <activeSuite.icon className="size-4" />
          </div>

          {!isCollapsed && (
            <>
              <div className="flex flex-1 min-w-0 flex-col leading-tight">
                <span className="truncate text-[12px] font-semibold text-foreground">
                  {activeSuite.name}
                </span>
                <span className="truncate text-[10px] text-muted-foreground">
                  {activeSuite.tagline}
                </span>
              </div>
              <ChevronDown
                className={cn(
                  "size-3.5 text-muted-foreground transition-transform duration-200",
                  open && "rotate-180"
                )}
              />
            </>
          )}
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align={isCollapsed ? "start" : "center"}
        side={isCollapsed ? "right" : "bottom"}
        sideOffset={8}
        className="w-64 p-1.5 shadow-xl border-border/80 backdrop-blur-md"
      >
        <DropdownMenuLabel className="px-2.5 py-1.5 text-[10px] font-bold tracking-wider text-muted-foreground uppercase flex items-center justify-between">
          <span>Inzeedo Workspaces</span>
          <Sparkles className="size-3 text-emerald-500" />
        </DropdownMenuLabel>
        <DropdownMenuSeparator className="my-1" />

        {SUITES.map((suite) => {
          const isActive = suite.id === activeSuite.id;
          const Icon = suite.icon;
          return (
            <DropdownMenuItem
              key={suite.id}
              onClick={() => {
                if (!isActive) {
                  router.push(suite.path);
                }
              }}
              className={cn(
                "group flex items-center gap-3 rounded-lg px-2.5 py-2 cursor-pointer transition-colors",
                isActive
                  ? "bg-accent/80 text-foreground font-medium"
                  : "hover:bg-muted/60 text-muted-foreground hover:text-foreground"
              )}
            >
              <div
                className={cn(
                  "flex size-8 shrink-0 items-center justify-center rounded-lg transition-transform group-hover:scale-105",
                  suite.bgClass
                )}
              >
                <Icon className="size-4" />
              </div>

              <div className="flex flex-1 flex-col min-w-0 leading-tight">
                <div className="flex items-center gap-1.5">
                  <span className="text-[13px] font-medium text-foreground truncate">
                    {suite.name}
                  </span>
                  {suite.badge && (
                    <span className="rounded bg-muted px-1.5 py-0.2 text-[9.5px] font-semibold text-muted-foreground uppercase tracking-wide">
                      {suite.badge}
                    </span>
                  )}
                </div>
                <span className="text-[10.5px] text-muted-foreground truncate">
                  {suite.tagline}
                </span>
              </div>

              {isActive && (
                <Check className="size-4 text-emerald-500 shrink-0 ml-auto" />
              )}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

