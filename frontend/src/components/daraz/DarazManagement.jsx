"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import {
  Store,
  Users,
  ShoppingCart,
  ClipboardList,
  Wallet,
  PieChart,
} from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DarazSalesEntry } from "./DarazSalesEntry";
import { DarazOrdersOverview } from "./DarazOrdersOverview";
import { DarazReports } from "./DarazReports";
import { CustomersManagement } from "@/components/customers/customers-management";
import ExpenseManagement from "@/components/expenses/expense-management";

const DARAZ_TABS = [
  { id: "active-pos", label: "Sales Entry", icon: ShoppingCart },
  { id: "orders", label: "Orders Overview", icon: ClipboardList },
  { id: "customers", label: "Customers", icon: Users },
  { id: "expenses", label: "Expenses", icon: Wallet },
  { id: "reports", label: "Reports", icon: PieChart },
];

export function DarazManagement() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();

  const [activeTab, setActiveTab] = useState(
    searchParams.get("tab") || "active-pos",
  );

  // Keep state in sync with URL changes
  useEffect(() => {
    const tab = searchParams.get("tab");
    if (tab) {
      setActiveTab(tab);
    } else {
      setActiveTab("active-pos");
    }
  }, [searchParams]);

  const handleTabChange = useCallback(
    (value) => {
      setActiveTab(value);
      const params = new URLSearchParams(searchParams.toString());
      params.set("tab", value);
      window.history.replaceState(null, "", `${pathname}?${params.toString()}`);
    },
    [searchParams, pathname],
  );

  return (
    <div className="flex flex-col h-full bg-background">
      {/* Module Header */}
      <div className="px-6 py-6 border-b border-border bg-card">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 max-w-[1600px] mx-auto w-full">
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-2xl bg-orange-500 shadow-lg shadow-orange-500/20 dark:shadow-orange-500/5">
              <Store className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-semibold text-foreground tracking-tight">
                Daraz E-Commerce Manager
              </h1>
              <p className="text-sm text-muted-foreground mt-1">
                Process external sales and synchronize your storefront
                customers.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Tabs Navigation */}
      <div className="flex-1 flex flex-col w-full min-h-0">
        <Tabs
          value={activeTab}
          onValueChange={handleTabChange}
          className="flex-1 flex flex-col min-h-0"
        >
          <div className="px-6 pt-2 max-w-[1600px] mx-auto w-full border-b border-border/80">
            <TabsList className="bg-transparent h-auto p-0 border-b-0 flex gap-8 justify-start rounded-none overflow-x-auto no-scrollbar">
              {DARAZ_TABS.map((tab) => {
                const Icon = tab.icon;
                return (
                  <TabsTrigger
                    key={tab.id}
                    value={tab.id}
                    className="flex items-center gap-2 rounded-none bg-transparent data-[state=active]:bg-transparent data-[state=active]:text-orange-500 dark:data-[state=active]:text-orange-400 data-[state=active]:border-b-2 data-[state=active]:border-orange-500 dark:data-[state=active]:border-orange-400 data-[state=active]:shadow-none font-semibold text-sm h-12 px-1 transition-all border-b-2 border-transparent text-muted-foreground hover:text-foreground cursor-pointer whitespace-nowrap"
                  >
                    <Icon className="h-4 w-4" />
                    {tab.label}
                  </TabsTrigger>
                );
              })}
            </TabsList>
          </div>

          <TabsContent
            value="reports"
            className="mt-0 border-none p-0 focus-visible:ring-0 flex-1 flex flex-col data-[state=active]:animate-in data-[state=active]:fade-in-0 data-[state=active]:zoom-in-[0.98] duration-300"
          >
            <div className="max-w-[1600px] mx-auto w-full flex-1">
              <DarazReports />
            </div>
          </TabsContent>

          <TabsContent
            value="orders"
            className="mt-0 border-none p-0 focus-visible:ring-0 flex-1 flex flex-col data-[state=active]:animate-in data-[state=active]:fade-in-0 data-[state=active]:zoom-in-[0.98] duration-300"
          >
            <div className="max-w-[1600px] mx-auto w-full flex-1">
              <DarazOrdersOverview />
            </div>
          </TabsContent>

          <TabsContent
            value="active-pos"
            className="mt-0 border-none p-0 focus-visible:ring-0 data-[state=active]:animate-in data-[state=active]:fade-in-0 data-[state=active]:zoom-in-[0.98] duration-300"
          >
            <div className="px-6 pb-6 max-w-[1600px] mx-auto w-full">
              <DarazSalesEntry />
            </div>
          </TabsContent>

          <TabsContent
            value="customers"
            className="mt-0 border-none p-0 focus-visible:ring-0 flex-1 flex flex-col data-[state=active]:animate-in data-[state=active]:fade-in-0 data-[state=active]:zoom-in-[0.98] duration-300"
          >
            <div className="max-w-[1600px] mx-auto w-full flex-1">
              <CustomersManagement defaultSource="daraz" />
            </div>
          </TabsContent>

          <TabsContent
            value="expenses"
            className="mt-0 border-none p-0 focus-visible:ring-0 flex-1 flex flex-col data-[state=active]:animate-in data-[state=active]:fade-in-0 data-[state=active]:zoom-in-[0.98] duration-300"
          >
            <div className="max-w-[1600px] mx-auto w-full flex-1">
              <ExpenseManagement defaultOrigin="daraz" hideOriginFilter={true} />
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
