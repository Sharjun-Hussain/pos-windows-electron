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
import { PostOfficeSalesEntry } from "./PostOfficeSalesEntry";
import { PostOfficeOrdersOverview } from "./PostOfficeOrdersOverview";
import { PostOfficeReports } from "./PostOfficeReports";
import { CustomersManagement } from "@/components/customers/customers-management";
import ExpenseManagement from "@/components/expenses/expense-management";

const DARAZ_TABS = [
  { id: "active-pos", label: "Sales Entry", icon: ShoppingCart },
  { id: "orders", label: "Orders Overview", icon: ClipboardList },
  { id: "customers", label: "Customers", icon: Users },
  { id: "expenses", label: "Expenses", icon: Wallet },
  { id: "reports", label: "Reports", icon: PieChart },
];

export function PostOfficeManagement() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();

  const [activeTab, setActiveTab] = useState(
    searchParams.get("tab") || "active-pos",
  );

  const [indicatorStyle, setIndicatorStyle] = useState({ opacity: 0 });
  const tabRefs = useRef({});

  // Keep state in sync with URL changes
  useEffect(() => {
    const tab = searchParams.get("tab");
    if (tab) {
      setActiveTab(tab);
    } else {
      setActiveTab("active-pos");
    }
  }, [searchParams]);

  const updateIndicator = useCallback(() => {
    const activeEl = tabRefs.current[activeTab];
    if (activeEl) {
      setIndicatorStyle({
        left: activeEl.offsetLeft,
        top: activeEl.offsetTop,
        width: activeEl.offsetWidth,
        height: activeEl.offsetHeight,
        opacity: 1,
      });
    }
  }, [activeTab]);

  useEffect(() => {
    // Small delay to ensure layout is complete before measuring
    const timer = setTimeout(updateIndicator, 50);
    window.addEventListener("resize", updateIndicator);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("resize", updateIndicator);
    };
  }, [updateIndicator]);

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
            <div className="p-3 rounded-2xl bg-red-500 shadow-lg shadow-red-500/20 dark:shadow-red-500/5">
              <Store className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-semibold text-foreground tracking-tight">
                PostOffice E-Commerce Manager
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
      <div className="flex-1 flex flex-col w-full h-full">
        <Tabs
          value={activeTab}
          onValueChange={handleTabChange}
          className="flex-1 flex flex-col"
        >
          <div className="px-6 pt-6 max-w-[1600px] mx-auto w-full relative">
            <TabsList className="relative bg-white dark:bg-card border border-border/50 p-1.5 rounded-full shadow-sm min-h-14 flex flex-nowrap w-full sm:max-w-fit overflow-x-auto justify-start scrollbar-hide items-center gap-2">
              <div 
                className="absolute transition-all duration-300 ease-spring bg-red-500 rounded-full shadow-md pointer-events-none"
                style={{
                   ...indicatorStyle,
                   transitionTimingFunction: "cubic-bezier(0.4, 0, 0.2, 1)"
                }}
              />
              
              {DARAZ_TABS.map((tab) => {
                const Icon = tab.icon;
                return (
                  <TabsTrigger
                    key={tab.id}
                    value={tab.id}
                    ref={(el) => (tabRefs.current[tab.id] = el)}
                    className="relative z-10 rounded-full border-none bg-transparent data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:text-white dark:data-[state=active]:text-white data-[state=inactive]:text-slate-500 data-[state=inactive]:hover:text-slate-700 dark:data-[state=inactive]:text-slate-400 dark:data-[state=inactive]:hover:text-slate-300 px-6 py-2.5 font-bold text-sm gap-2.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Icon className="h-[18px] w-[18px]" />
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
              <PostOfficeReports />
            </div>
          </TabsContent>

          <TabsContent
            value="orders"
            className="mt-0 border-none p-0 focus-visible:ring-0 flex-1 flex flex-col data-[state=active]:animate-in data-[state=active]:fade-in-0 data-[state=active]:zoom-in-[0.98] duration-300"
          >
            <div className="max-w-[1600px] mx-auto w-full flex-1">
              <PostOfficeOrdersOverview />
            </div>
          </TabsContent>

          <TabsContent
            value="active-pos"
            className="mt-0 border-none p-0 focus-visible:ring-0 data-[state=active]:animate-in data-[state=active]:fade-in-0 data-[state=active]:zoom-in-[0.98] duration-300"
          >
            <div className="px-6 pb-6 max-w-[1600px] mx-auto w-full">
              <PostOfficeSalesEntry />
            </div>
          </TabsContent>

          <TabsContent
            value="customers"
            className="mt-0 border-none p-0 focus-visible:ring-0 flex-1 flex flex-col data-[state=active]:animate-in data-[state=active]:fade-in-0 data-[state=active]:zoom-in-[0.98] duration-300"
          >
            <div className="max-w-[1600px] mx-auto w-full flex-1">
              <CustomersManagement defaultSource="post-office" />
            </div>
          </TabsContent>

          <TabsContent
            value="expenses"
            className="mt-0 border-none p-0 focus-visible:ring-0 flex-1 flex flex-col data-[state=active]:animate-in data-[state=active]:fade-in-0 data-[state=active]:zoom-in-[0.98] duration-300"
          >
            <div className="max-w-[1600px] mx-auto w-full flex-1">
              <ExpenseManagement defaultOrigin="post-office" hideOriginFilter={true} />
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
