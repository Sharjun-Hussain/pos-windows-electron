"use client";

import React from "react";
import { useSession } from "next-auth/react";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { checkSuiteAccess } from "@/lib/suiteAccess";
import { SuiteUpgradePrompt } from "@/components/navigation/SuiteUpgradePrompt";
import { AccountingLayoutProvider } from "@/components/accounting/layout/AccountingLayoutContext";
import { AccountingSidebar, AccountingMobileSidebar } from "@/components/accounting/layout/AccountingSidebar";
import { AccountingTopbar } from "@/components/accounting/layout/AccountingTopbar";

export default function AccountingClientLayout({ children }) {
  const { data: session, status: authStatus } = useSession();
  const { business, capabilities, isLoading } = useAppSettings();

  if (isLoading || authStatus === "loading") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="size-6 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // Suite Access & Entitlement Guard
  const access = !isLoading && business?.id ? checkSuiteAccess("accounting", business, session, capabilities) : { hasAccess: true };
  if (!isLoading && business?.id && !access.hasAccess) {
    return (
      <SuiteUpgradePrompt
        suiteTitle="Finance & Accounts Suite"
        description="Access full double-entry bookkeeping, Chart of Accounts hierarchy, sub-ledgers, bank reconciliation, and automated statutory P&L / Balance Sheet statements."
        upgradeUrl="/subscription?upgrade=accounting"
      />
    );
  }

  return (
    <AccountingLayoutProvider>
      <div className="flex h-screen w-full bg-background text-foreground font-sans overflow-hidden">
        {/* Dedicated Financial Sidebar (Desktop) */}
        <AccountingSidebar />

        {/* Mobile / Tablet Slide-out Drawer */}
        <AccountingMobileSidebar />

        {/* Main Financial Stage */}
        <div className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden relative">
          <AccountingTopbar />
          <main className="flex-1 overflow-y-auto overflow-x-hidden px-3.5 py-3 sm:px-6 sm:py-4 thin-scrollbar">
            {children}
          </main>
        </div>
      </div>
    </AccountingLayoutProvider>
  );
}

