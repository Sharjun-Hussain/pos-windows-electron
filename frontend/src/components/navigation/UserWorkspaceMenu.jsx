"use client";

import React, { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import {
  Boxes,
  Building,
  Check,
  ChevronDown,
  Coins,
  LayoutGrid,
  Lock,
  LogOut,
  Settings,
  Sparkles,
  Store,
  Target,
  UserCircle,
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
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { handleAppLogout } from "@/lib/authUtils";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { checkSuiteAccess } from "@/lib/suiteAccess";
import { BRAND } from "@/config/brand";
import { cn, getImageUrl } from "@/lib/utils";

export const SUITES = [
  {
    id: "erp",
    name: "ERP & Operations",
    shortName: "ERP",
    tagline: "POS, Inventory & Billing",
    path: "/",
    icon: Boxes,
    color: "emerald",
    bgClass: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
    badge: "Core",
    matches: (pathname) =>
      !pathname.startsWith("/crm") &&
      !pathname.startsWith("/hrm") &&
      !pathname.startsWith("/accounting"),
  },
  {
    id: "accounting",
    name: "Finance & Accounts",
    shortName: "Accounts",
    tagline: "Ledgers, P&L & Balance Sheet",
    path: "/accounting/dashboard",
    icon: Coins,
    color: "emerald",
    bgClass: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
    badge: "Finance",
    matches: (pathname) => pathname.startsWith("/accounting"),
  },
];

export function UserWorkspaceMenu({ className = "" }) {
  const pathname = usePathname();
  const router = useRouter();
  const { data: session } = useSession();
  const { business } = useAppSettings();
  const [open, setOpen] = useState(false);

  const activeSuite =
    SUITES.find((s) => s.matches(pathname)) || SUITES[0];

  const userName = session?.user?.name || "User";
  const userEmail = session?.user?.email || "";
  const userRole = session?.user?.roles?.[0]?.name || "System Admin";
  const orgName =
    session?.user?.organization?.name || business?.name || BRAND.companyName;

  const userInitials =
    userName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join("") || "U";

  const handleSuiteClick = (suite) => {
    const access = checkSuiteAccess(suite.id, business, session);
    if (!access.hasAccess) {
      // Directs to subscription page with context parameter for upgrade
      router.push(`/subscription?upgrade=${suite.id}`);
      return;
    }

    if (suite.id !== activeSuite.id) {
      router.push(suite.path);
    }
  };

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="User profile & workspaces"
          className={cn(
            "group flex items-center gap-2 pl-1.5 pr-2 py-1 rounded-full border border-border/60 hover:border-border bg-card/60 hover:bg-accent/80 transition-all outline-none cursor-pointer shadow-2xs",
            className
          )}
        >
          {/* User Avatar with Suite indicator badge */}
          <div className="relative">
            <Avatar className="h-7 w-7 ring-1 ring-border">
              <AvatarImage src={getImageUrl(session?.user?.image)} />
              <AvatarFallback className="text-[10.5px] font-medium bg-emerald-600 text-white">
                {userInitials}
              </AvatarFallback>
            </Avatar>
            <span
              className={cn(
                "absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full ring-2 ring-background",
                activeSuite.id === "erp" && "bg-emerald-500",
                activeSuite.id === "accounting" && "bg-emerald-500",
                activeSuite.id === "crm" && "bg-blue-500",
                activeSuite.id === "hrm" && "bg-violet-500"
              )}
              title={`Active: ${activeSuite.name}`}
            />
          </div>

          {/* Active Suite / User Label */}
          <div className="hidden sm:flex flex-col text-left leading-tight pr-0.5">
            <span className="text-[12px] font-medium text-foreground truncate max-w-[120px]">
              {userName}
            </span>
            <span className="text-[10px] text-muted-foreground flex items-center gap-1">
              <span className="truncate max-w-[100px]">{activeSuite.shortName}</span>
            </span>
          </div>

          <ChevronDown
            className={cn(
              "w-3.5 h-3.5 text-muted-foreground transition-transform duration-200",
              open && "rotate-180"
            )}
          />
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        sideOffset={8}
        className="w-72 p-2 shadow-2xl border-border/80 backdrop-blur-md rounded-2xl"
      >
        {/* User Card Header (Google style account header) */}
        <div className="flex items-center gap-3 p-2.5 rounded-xl bg-muted/40 border border-border/40 mb-2">
          <Avatar className="h-10 w-10 ring-2 ring-emerald-500/20 shrink-0">
            <AvatarImage src={getImageUrl(session?.user?.image)} />
            <AvatarFallback className="text-xs font-medium bg-emerald-600 text-white">
              {userInitials}
            </AvatarFallback>
          </Avatar>
          <div className="flex flex-col min-w-0 flex-1">
            <p className="text-xs font-semibold text-foreground truncate">
              {userName}
            </p>
            <p className="text-[11px] text-muted-foreground truncate">
              {userEmail}
            </p>
            <div className="flex items-center gap-1.5 mt-1 text-[10px] text-emerald-600 dark:text-emerald-400">
              <Building className="size-2.5 shrink-0" />
              <span className="truncate">{orgName}</span>
              <span className="text-muted-foreground">•</span>
              <span className="text-muted-foreground truncate">{userRole}</span>
            </div>
          </div>
        </div>

        {/* WORKSPACES / SUITES SECTION */}
        <div className="px-1 py-1">
          <div className="flex items-center justify-between px-2 py-1 text-[11px] font-medium text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <LayoutGrid className="size-3 text-emerald-500" />
              Switch workspace
            </span>
          </div>

          <div className="mt-1 space-y-1">
            {SUITES.map((suite) => {
              const isActive = suite.id === activeSuite.id;
              const access = checkSuiteAccess(suite.id, business, session);
              const isLocked = !access.hasAccess;
              const Icon = suite.icon;

              return (
                <DropdownMenuItem
                  key={suite.id}
                  onClick={() => handleSuiteClick(suite)}
                  className={cn(
                    "flex items-center gap-2.5 rounded-xl px-2.5 py-2 cursor-pointer transition-all",
                    isActive
                      ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-medium"
                      : isLocked
                      ? "opacity-75 hover:bg-muted text-muted-foreground"
                      : "hover:bg-muted text-muted-foreground hover:text-foreground"
                  )}
                >
                  <div
                    className={cn(
                      "flex size-7 shrink-0 items-center justify-center rounded-lg transition-transform group-hover:scale-105",
                      isLocked ? "bg-muted text-muted-foreground" : suite.bgClass
                    )}
                  >
                    <Icon className="size-3.5" />
                  </div>

                  <div className="flex flex-1 flex-col min-w-0 leading-tight">
                    <div className="flex items-center gap-1.5">
                      <span className={cn("text-[12px] truncate", isActive ? "font-medium text-emerald-600 dark:text-emerald-400" : "text-foreground")}>
                        {suite.name}
                      </span>
                      {suite.badge && !isLocked && (
                        <span className="rounded bg-muted px-1.5 py-0.2 text-[9.5px] text-muted-foreground">
                          {suite.badge}
                        </span>
                      )}
                      {isLocked && (
                        <span className="inline-flex items-center gap-0.5 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 px-1.5 py-0.2 text-[9px] font-medium">
                          <Lock className="size-2.5" /> Upgrade
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] text-muted-foreground truncate">
                      {isLocked ? "Click to unlock this suite" : suite.tagline}
                    </span>
                  </div>

                  {isActive && (
                    <Check className="size-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 ml-auto" />
                  )}
                </DropdownMenuItem>
              );
            })}
          </div>
        </div>

        <DropdownMenuSeparator className="my-1.5" />

        {/* Profile & Account Links */}
        <DropdownMenuItem
          onClick={() => router.push("/profile")}
          className="cursor-pointer rounded-lg px-2.5 py-2 text-xs font-medium gap-2.5 text-foreground hover:bg-muted"
        >
          <UserCircle className="size-4 text-muted-foreground" />
          <span>Profile & Account</span>
        </DropdownMenuItem>

        {/* <DropdownMenuItem
          onClick={() => router.push("/subscription")}
          className="cursor-pointer rounded-lg px-2.5 py-2 text-xs font-medium gap-2.5 text-foreground hover:bg-muted"
        >
          <Sparkles className="size-4 text-emerald-600 dark:text-emerald-400" />
          <span>Subscription & Billing</span>
        </DropdownMenuItem> */}

        <DropdownMenuItem
          onClick={() => router.push("/settings")}
          className="cursor-pointer rounded-lg px-2.5 py-2 text-xs font-medium gap-2.5 text-foreground hover:bg-muted"
        >
          <Settings className="size-4 text-muted-foreground" />
          <span>System Settings</span>
        </DropdownMenuItem>

        <DropdownMenuSeparator className="my-1.5" />

        {/* Logout */}
        <DropdownMenuItem
          onClick={() => handleAppLogout(session)}
          className="text-red-600 dark:text-red-400 focus:bg-red-50 focus:text-red-700 dark:focus:bg-red-500/10 dark:focus:text-red-400 cursor-pointer rounded-lg px-2.5 py-2 text-xs font-medium gap-2.5"
        >
          <LogOut className="size-4" />
          <span>Log out</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
