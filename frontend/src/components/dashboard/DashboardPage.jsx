"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import {
  Activity,
  BarChart3,
  LayoutDashboard,
  Menu,
  Store,
  Truck,
  X,
  Zap,
} from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { useTranslation } from "@/hooks/useTranslation";
import { cn } from "@/lib/utils";
import AiForecastWidget from "./AiForecastWidget";
import DashboardCharts from "./DashboardCharts";
import DashboardTableMonitor from "./DashboardTableMonitor";
import DistributionAnalyticsDashboard from "./DistributionAnalyticsDashboard";
import Header from "./Header";
import QuickActions from "./QuickAction";
import StatsGrid from "./StatsGrid";
import SetupChecklist from "./setup-checklist";

export default function Dashboard({
  summaryData,
  chartsData,
  setupGuide,
  initialScope,
}) {
  const isOnline = useOnlineStatus();
  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();

  const { business, pos } = useAppSettings();
  const { t } = useTranslation();
  const businessType = String(business?.business_type || "")
    .trim()
    .toLowerCase();
  // Only manufacturing businesses have field distribution van fleets
  const isManufacturing =
    businessType === "manufacturing" || businessType === "manufacturer";
  const isRestaurant = businessType === "restaurant";

  // Read view from URL (?view=distribution or default), only allowed for manufacturing businesses
  const viewParam = searchParams?.get("view");
  const [activeSection, setActiveSection] = useState(
    isManufacturing && viewParam === "distribution"
      ? "distribution"
      : "dashboard",
  );

  // Sync state if URL query param changes externally
  useEffect(() => {
    const currentView = searchParams?.get("view");
    if (isManufacturing && currentView === "distribution") {
      setActiveSection("distribution");
    } else {
      setActiveSection("dashboard");
    }
  }, [searchParams, isManufacturing]);

  // Handler that updates both local state and URL query parameter without full reload
  const handleSectionChange = useCallback(
    (nextSection) => {
      const resolvedSection =
        isManufacturing && nextSection === "distribution"
          ? "distribution"
          : "dashboard";
      setActiveSection(resolvedSection);
      const params = new URLSearchParams(
        searchParams ? searchParams.toString() : "",
      );
      if (resolvedSection === "distribution") {
        params.set("view", "distribution");
      } else {
        params.delete("view");
      }
      const query = params.toString();
      const newUrl = query ? `${pathname}?${query}` : pathname;
      router.replace(newUrl, { scroll: false });
    },
    [searchParams, pathname, router, isManufacturing],
  );

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const containerRef = useRef(null);

  useGSAP(
    () => {
      // Stagger entrance of all child elements with the class 'dashboard-item'
      gsap.from(".dashboard-item", {
        y: 30,
        opacity: 0,
        stagger: 0.1,
        duration: 0.8,
        ease: "power3.out",
        clearProps: "all",
      });
    },
    { scope: containerRef },
  );

  // Sync local icon state with sidebar open state
  useEffect(() => {
    const handleToggle = () => setIsMobileMenuOpen((prev) => !prev);
    window.addEventListener("toggleMobileSidebar", handleToggle);
    return () =>
      window.removeEventListener("toggleMobileSidebar", handleToggle);
  }, []);

  const handleMobileMenuClick = () => {
    window.dispatchEvent(new Event("toggleMobileSidebar"));
  };

  return (
    <div className="relative min-h-screen bg-background" ref={containerRef}>
      <Header
        activeSection={activeSection}
        onSectionChange={handleSectionChange}
      />

      <main className="p-4 sm:p-6 lg:p-8">
        {!isOnline && (
          <output className="mb-5 block rounded-lg border border-amber-500/30 bg-amber-500/10 p-4 text-sm">
            Offline dashboard — showing saved reports where available. Figures
            refresh when you reconnect.
            <a href="/pos" className="ml-3 font-semibold underline">
              Open POS
            </a>
            <a href="/sales/offline" className="ml-3 font-semibold underline">
              Pending sales
            </a>
          </output>
        )}
        {/* Shopify-style Compact Segmented Control (Only for manufacturing businesses) */}
        {isManufacturing && (
          <div className="mb-5 flex items-center justify-between">
            <div className="inline-flex items-center p-0.5 bg-muted/60 dark:bg-muted/40 border border-border/80 rounded-lg">
              <button
                id="btn-switch-store-overview"
                onClick={() => handleSectionChange("dashboard")}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-1 rounded-md text-xs transition-all cursor-pointer",
                  activeSection === "dashboard"
                    ? "bg-background text-foreground shadow-xs font-medium"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Store className="h-3.5 w-3.5" />
                <span>Store Overview</span>
              </button>
              <button
                id="btn-switch-distribution-dashboard"
                onClick={() => handleSectionChange("distribution")}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-1 rounded-md text-xs transition-all cursor-pointer",
                  activeSection === "distribution"
                    ? "bg-background text-foreground shadow-xs font-medium"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Truck className="h-3.5 w-3.5" />
                <span>Distribution & Supply Chain</span>
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse ml-0.5" />
              </button>
            </div>
          </div>
        )}
        {activeSection === "dashboard" && (
          <div className="w-full space-y-8">
            {/* Store Setup & Configuration Onboarding Checklist (empty when completed/dismissed, so no margin or gap is emitted) */}
            {isOnline && <SetupChecklist setupGuide={setupGuide} />}

            {/* 1. Stats Section */}
            <div id="dashboard-stats" className="dashboard-item">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-emerald-100 dark:bg-emerald-500/20 rounded-xl">
                    <LayoutDashboard className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-foreground tracking-tight">
                      {t("dashboard.store_overview") || "Store Overview"}
                    </h2>
                    <p className="text-sm text-muted-foreground mt-0.5 font-medium opacity-80">
                      {t("dashboard.store_overview_desc") ||
                        "A quick summary of your sales and stock today."}
                    </p>
                  </div>
                </div>
                {isOnline && (
                  <div className="hidden sm:flex items-center gap-2 text-xs font-bold text-muted-foreground bg-muted/50 border border-border/80 px-3 py-1.5 rounded-lg shadow-xs">
                    <Activity className="h-3 w-3 text-emerald-500 animate-pulse" />
                    <span>
                      {t("dashboard.last_updated") || "Last updated: Just now"}
                    </span>
                  </div>
                )}
              </div>
              <StatsGrid
                initialData={summaryData}
                initialScope={initialScope}
              />
            </div>

            {/* AI Sales & Demand Forecast Widget (temporarily disabled for perf testing) */}
            {/* <div id="dashboard-ai-forecast" className="dashboard-item">
              <AiForecastWidget />
            </div> */}

            {/* Restaurant Seating Monitor */}
            {isOnline &&
              isRestaurant &&
              pos?.showTableMonitor !== false &&
              business?.pos_enabled !== false && (
                <div
                  id="dashboard-table-monitor"
                  className="dashboard-item animate-in fade-in slide-in-from-bottom-5 duration-500"
                >
                  <DashboardTableMonitor />
                </div>
              )}

            {/* 2. Quick Actions Section */}
            {pos?.showQuickActions !== false && (
              <div id="dashboard-quick-access" className="dashboard-item">
                <div className="flex items-center gap-3 mb-6">
                  <div className="p-2 bg-blue-100 dark:bg-blue-500/20 rounded-xl">
                    <Zap className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-foreground tracking-tight">
                      {t("dashboard.quick_access") || "Quick Access"}
                    </h2>
                    <p className="text-sm text-muted-foreground mt-0.5 font-medium opacity-80">
                      {t("dashboard.quick_access_desc") ||
                        "High-speed shortcuts for your daily tasks."}
                    </p>
                  </div>
                </div>
                <QuickActions />
              </div>
            )}

            {/* 1.5. Charts Section */}
            {pos?.showCharts !== false && (
              <div id="dashboard-charts" className="dashboard-item">
                <div className="flex items-center gap-3 mb-6">
                  <div className="p-2 bg-indigo-100 dark:bg-indigo-500/20 rounded-xl">
                    <BarChart3 className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-foreground tracking-tight">
                      {t("dashboard.live_kpi") || "Live KPI Visualizer"}
                    </h2>
                    <p className="text-sm text-muted-foreground mt-0.5 font-medium opacity-80">
                      {t("dashboard.live_kpi_desc") ||
                        "Interactive data trends and performance metrics."}
                    </p>
                  </div>
                </div>
                <DashboardCharts
                  initialData={chartsData}
                  initialScope={initialScope}
                />
              </div>
            )}

            {/* 3. Placeholder for Activity (Example of Grid Layout) */}
            {/* <div className="dashboard-item grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2">
                <RecentActivity />
              </div>
            </div> */}
          </div>
        )}
        {isManufacturing && activeSection === "distribution" && (
          <div className="w-full">
            {isOnline ? (
              <DistributionAnalyticsDashboard />
            ) : (
              <p className="text-sm text-muted-foreground">
                Distribution analytics requires a connection. Switch to Store
                Overview to view saved reports.
              </p>
            )}
          </div>
        )}
      </main>

      {/* Mobile Floating Menu Button — mirrors the CustomSidebar button for pages outside the (system) layout */}
      <button
        onClick={handleMobileMenuClick}
        className="md:hidden fixed bottom-6 right-6 z-100 p-4 rounded-full bg-emerald-600 text-white shadow-xl hover:scale-105 active:scale-95 transition-transform"
      >
        {isMobileMenuOpen ? (
          <X className="size-6" />
        ) : (
          <Menu className="size-6" />
        )}
      </button>
    </div>
  );
}
