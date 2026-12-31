"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import {
  Activity,
  BarChart3,
  LayoutDashboard,
  Store,
  Truck,
  Zap,
} from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { useGoldEnabled } from "@/components/gold/gold-api";
import GoldDashboard from "@/components/gold/gold-dashboard";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { usePermission } from "@/hooks/use-permission";
import { useTranslation } from "@/hooks/useTranslation";
import { PERMISSIONS } from "@/lib/permissions";
import { normalizeToCanonicalIndustry } from "@/lib/taxonomy";
import { cn } from "@/lib/utils";
import AiForecastWidget from "./AiForecastWidget";
import DashboardCharts from "./DashboardCharts";
import DashboardTableMonitor from "./DashboardTableMonitor";
import DistributionAnalyticsDashboard from "./DistributionAnalyticsDashboard";
import Header from "./Header";
import IntegrationCards from "./IntegrationCards";
import QuickActions from "./QuickAction";
import StatsGrid from "./StatsGrid";
import SetupChecklist from "./setup-checklist";
import TryNewDashboard from "./TryNewDashboard";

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

  const { business, pos, capabilities, can, isLoading } = useAppSettings();
  // Live figures and the table monitor are their own modules on new plans.
  // Until the plan is known, show only what the server already sent.
  const showFigures = isLoading
    ? Boolean(summaryData) || !isOnline
    : can("dashboard_kpi_live");
  const { hasPermission } = usePermission();
  const { t } = useTranslation();
  const businessType = String(business?.business_type || "")
    .trim()
    .toLowerCase();
  // Only manufacturing businesses have field distribution van fleets
  const isManufacturing =
    businessType === "manufacturing" || businessType === "manufacturer";
  const isRestaurant = businessType === "restaurant";
  // Gold shop = the "Jewelry & Gemstones" industry from the dropdown list
  // (canonical key `jewelry`). v2 capability orgs carry it in
  // capabilities.industry.key; legacy orgs in the free-text business_type.
  const industryKey =
    capabilities?.industry?.key ||
    business?.industry_key ||
    normalizeToCanonicalIndustry(business?.business_type);
  const isGoldIndustry =
    industryKey === "jewelry" || businessType === "gold";
  // Gold shop orgs get the overview content (rate, vault, movements) and
  // gold-only stats/quick actions on the dashboard instead of retail KPIs.
  // Probe only for the jewelry industry — no wasted /config call otherwise.
  const goldEnabled = useGoldEnabled(capabilities, {
    canView: isGoldIndustry && hasPermission(PERMISSIONS.GOLD_VIEW),
  });
  const isGold =
    isGoldIndustry &&
    goldEnabled &&
    hasPermission(PERMISSIONS.GOLD_VIEW);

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

  return (
    // -mx-2 cancels the shell's side padding so the header spans full width.
    <div className="relative -mx-2 min-h-full bg-background" ref={containerRef}>
      <Header
        activeSection={activeSection}
        onSectionChange={handleSectionChange}
      />

      <div className="p-4 pb-24 sm:p-6 sm:pb-24 md:pb-6 lg:p-8">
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
        {isOnline && <TryNewDashboard />}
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
            {(isGold || showFigures) && (
            <div id="dashboard-stats" className="dashboard-item">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-emerald-100 dark:bg-emerald-500/20 rounded-xl">
                    <LayoutDashboard className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-foreground tracking-tight">
                      {isGold
                        ? t("dashboard.gold_overview") || "Gold Overview"
                        : t("dashboard.store_overview") || "Store Overview"}
                    </h2>
                    <p className="text-sm text-muted-foreground mt-0.5 font-medium opacity-80">
                      {isGold
                        ? t("dashboard.gold_overview_desc") ||
                          "Live rate, vault balance and recent gold movements."
                        : t("dashboard.store_overview_desc") ||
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
              {isGold ? (
                <GoldDashboard />
              ) : (
                <StatsGrid
                  initialData={summaryData}
                  initialScope={initialScope}
                />
              )}
            </div>
            )}

            {/* AI Sales & Demand Forecast Widget (temporarily disabled for perf testing) */}
            {/* <div id="dashboard-ai-forecast" className="dashboard-item">
              <AiForecastWidget />
            </div> */}

            {/* Restaurant Seating Monitor */}
            {isOnline &&
              can("floor_plan", isRestaurant) &&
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
                <QuickActions isGold={isGold} />
              </div>
            )}

            {/* 2.5 Integrations Section (Shopify/WhatsApp) */}
            {isOnline && pos?.showIntegrations !== false && (
              <IntegrationCards />
            )}

            {/* 1.5. Charts Section (retail sales KPIs — not for gold shops) */}
            {!isGold && showFigures && pos?.showCharts !== false && (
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
      </div>
    </div>
  );
}
