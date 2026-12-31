"use client";

import {
  BookOpen,
  Calendar,
  ChevronRight,
  Coins,
  Home,
  LayoutDashboard,
  Menu,
  Moon,
  Network,
  PanelLeft,
  PieChart,
  Plus,
  Scale,
  Settings,
  Sun,
  Ticket,
  UserCheck,
  UserPlus,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import React, { useMemo } from "react";
import { useSettings } from "@/app/hooks/swr/useSettings";
import { UserWorkspaceMenu } from "@/components/navigation/UserWorkspaceMenu";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useThemeTransition } from "@/hooks/use-theme-transition";
import { useAccountingLayout } from "./AccountingLayoutContext";

const ROUTE_LABELS = {
  "/accounting": { label: "Chart of Accounts", icon: Scale },
  "/accounting/dashboard": { label: "Overview", icon: LayoutDashboard },
  "/accounting/journal": { label: "Manual Journal", icon: BookOpen },
  "/accounting/customer-ledgers": {
    label: "Customer Ledgers",
    icon: UserCheck,
  },
  "/accounting/supplier-ledgers": { label: "Supplier Ledgers", icon: UserPlus },
  "/accounting/distributor-ledgers": {
    label: "Distributor Ledgers",
    icon: Network,
  },
  "/accounting/bills": { label: "Vendor Bills (GRNs)", icon: Ticket },
  "/accounting/payments": { label: "Payments & Allocations", icon: Wallet },
  "/accounting/aging": { label: "AR / AP Aging", icon: PieChart },
  "/accounting/reports": { label: "Financial Statements", icon: PieChart },
  "/accounting/cheques": { label: "Cheque Management", icon: Ticket },
  "/accounting/cheques/new": { label: "Record New Cheque", icon: Plus },
  "/accounting/expenses": { label: "Operating Expenses", icon: Wallet },
  "/accounting/expenses/new": { label: "Record Expense", icon: Plus },
  "/accounting/expense-categories": {
    label: "Expense Categories",
    icon: Scale,
  },
  "/accounting/settings": { label: "Accounting Settings", icon: Settings },
  "/cheques": { label: "Cheque Management", icon: Ticket },
  "/expenses": { label: "Operating Expenses", icon: Wallet },
};

export function AccountingTopbar() {
  const router = useRouter();
  const { canOpen } = useAppSettings();
  const pathname = usePathname();
  const {
    selectedPeriod,
    setSelectedPeriod,
    isSidebarExpanded,
    setIsSidebarExpanded,
    setIsMobileSidebarOpen,
  } = useAccountingLayout();
  const { theme } = useTheme();
  const { toggleTheme } = useThemeTransition();

  // Load active fiscal year configuration
  const { useModularSettings } = useSettings();
  const { data: financeSettingsRes } = useModularSettings("finance");
  const financeData = financeSettingsRes?.data;

  const periodOptions = useMemo(() => {
    const activeFY = financeData?.activeFiscalYear || "FY 2026 - 2027";
    const isMarch = (financeData?.fiscalYearEnd || "03-31") === "03-31";

    return [
      { value: "FY_ACTIVE", label: activeFY },
      { value: "Q4", label: isMarch ? "Q4 (Jan - Mar)" : "Q4 (Oct - Dec)" },
      { value: "Q3", label: isMarch ? "Q3 (Oct - Dec)" : "Q3 (Jul - Sep)" },
      { value: "Q2", label: isMarch ? "Q2 (Jul - Sep)" : "Q2 (Apr - Jun)" },
      { value: "Q1", label: isMarch ? "Q1 (Apr - Jun)" : "Q1 (Jan - Mar)" },
      { value: "THIS_MONTH", label: "This Month" },
    ];
  }, [financeData]);

  const currentRouteMeta = useMemo(() => {
    return ROUTE_LABELS[pathname] || { label: "Accounting", icon: Coins };
  }, [pathname]);

  const CurrentIcon = currentRouteMeta.icon;

  return (
    <header className="h-14 border-b border-border/80 bg-background/95 backdrop-blur-md sticky top-0 z-30 flex items-center justify-between px-3 sm:px-6 gap-2">
      {/* Left: Hamburger (Mobile) / Sidebar Toggle (Desktop) + Dynamic Financial Breadcrumb */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        {/* Mobile Hamburger Toggle (only on < lg) */}
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setIsMobileSidebarOpen(true)}
          className="lg:hidden size-8 text-muted-foreground hover:text-foreground shrink-0 cursor-pointer"
          title="Open Navigation Menu"
        >
          <Menu className="size-4.5" />
        </Button>

        {/* Desktop Sidebar Expand/Collapse Toggle (>= lg) */}
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setIsSidebarExpanded(!isSidebarExpanded)}
          className="hidden lg:flex size-8 text-muted-foreground hover:text-foreground shrink-0 cursor-pointer"
          title={isSidebarExpanded ? "Collapse Sidebar" : "Expand Sidebar"}
        >
          <PanelLeft className="size-4" />
        </Button>

        <Breadcrumb className="min-w-0">
          <BreadcrumbList className="flex items-center gap-1.5 flex-nowrap text-xs">
            {/* Suite Root Link */}
            <BreadcrumbItem className="hidden xs:inline-flex">
              <BreadcrumbLink asChild>
                <Link
                  href="/accounting/dashboard"
                  className="flex items-center gap-1.5 text-muted-foreground hover:text-emerald-600 font-medium transition-colors"
                >
                  <Scale className="size-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span className="hidden sm:inline">Finance</span>
                </Link>
              </BreadcrumbLink>
            </BreadcrumbItem>

            <BreadcrumbSeparator className="hidden xs:inline-flex text-muted-foreground/40">
              <ChevronRight className="size-3" />
            </BreadcrumbSeparator>

            {/* Current Active Page Pill */}
            <BreadcrumbItem className="min-w-0 truncate">
              <BreadcrumbPage className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 font-semibold border border-emerald-500/20 shadow-2xs truncate max-w-[130px] sm:max-w-none">
                <CurrentIcon className="size-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span className="truncate">{currentRouteMeta.label}</span>
              </BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      {/* Right: Period Switcher, Quick Action, Theme Toggle & User Workspace Menu */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {/* Fiscal Period Selector (CFO Standard) - visible on xl and up */}
        <div className="hidden xl:flex items-center">
          <Select value={selectedPeriod} onValueChange={setSelectedPeriod}>
            <SelectTrigger className="h-8 min-w-[160px] w-auto px-2.5 text-xs bg-muted/40 hover:bg-muted/60 border-border/70 font-semibold text-foreground/90 transition-colors">
              <Calendar className="size-3.5 mr-2 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <SelectValue placeholder="Fiscal Period" />
            </SelectTrigger>
            <SelectContent align="end">
              {periodOptions.map((opt) => (
                <SelectItem
                  key={opt.value}
                  value={opt.value}
                  className="text-xs font-medium cursor-pointer"
                >
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Quick Journal / Transaction Action */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              size="sm"
              className="h-8 px-2.5 sm:px-3 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 shadow-2xs border-none cursor-pointer"
            >
              <Plus className="size-3.5" />
              <span className="hidden sm:inline">New Entry</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            <DropdownMenuLabel className="text-[10.5px] font-medium text-muted-foreground">
              Record Transaction
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            {canOpen("/accounting/journal?new=1") && (
              <DropdownMenuItem
                onClick={() => router.push("/accounting/journal?new=1")}
                className="cursor-pointer gap-2 text-xs font-medium"
              >
                <BookOpen className="size-3.5 text-muted-foreground" />
                <span>Manual Journal Entry</span>
              </DropdownMenuItem>
            )}
            <DropdownMenuItem
              onClick={() => router.push("/accounting/expenses/new")}
              className="cursor-pointer gap-2 text-xs font-medium"
            >
              <Scale className="size-3.5 text-muted-foreground" />
              <span>Record Expense</span>
            </DropdownMenuItem>
            {canOpen("/accounting/reports") && (
              <DropdownMenuItem
                onClick={() => router.push("/accounting/reports")}
                className="cursor-pointer gap-2 text-xs font-medium"
              >
                <PieChart className="size-3.5 text-blue-600" />
                <span>Generate P&L Report</span>
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Theme Toggle */}
        <Button
          variant="ghost"
          size="icon"
          onClick={toggleTheme}
          className="size-8 text-muted-foreground hover:text-foreground cursor-pointer"
          title="Toggle Theme"
        >
          {theme === "dark" ? (
            <Sun className="size-4" />
          ) : (
            <Moon className="size-4" />
          )}
        </Button>

        <div className="h-4 w-px bg-border mx-1" />

        {/* User Workspace Switcher */}
        <UserWorkspaceMenu />
      </div>
    </header>
  );
}
