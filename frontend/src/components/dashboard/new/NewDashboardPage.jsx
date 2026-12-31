"use client";

import { Plus, Store, Truck } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { useGoldEnabled } from "@/components/gold/gold-api";
import GoldDashboard from "@/components/gold/gold-dashboard";
import { Button } from "@/components/ui/button";
import { usePermission } from "@/hooks/use-permission";
import { useDashboardSummary } from "@/hooks/useDashboardSummary";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { useTranslation } from "@/hooks/useTranslation";
import { switchDashboard } from "@/lib/dashboard-version";
import { PERMISSIONS } from "@/lib/permissions";
import { normalizeToCanonicalIndustry } from "@/lib/taxonomy";
import { cn } from "@/lib/utils";
import DashboardTableMonitor from "../DashboardTableMonitor";
import DistributionAnalyticsDashboard from "../DistributionAnalyticsDashboard";
import SetupChecklist from "../setup-checklist";
import Header from "./Header";
import IntegrationCards from "./IntegrationCards";
import QuickActions from "./QuickAction";
import StoreOverview from "./StoreOverview";

/** Real time of the figures on screen, not of the page load. */
function UpdatedAt(preload) {
  const { t } = useTranslation();
  const { savedAt } = useDashboardSummary(preload);
  if (!savedAt) return null;
  return (
    <span suppressHydrationWarning>
      {" · "}
      {t("dashboard.updated_at")}{" "}
      {new Date(savedAt).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      })}
    </span>
  );
}

export default function NewDashboard({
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
  const isGoldIndustry = industryKey === "jewelry" || businessType === "gold";
  // Gold shop orgs get the overview content (rate, vault, movements) and
  // gold-only stats/quick actions on the dashboard instead of retail KPIs.
  // Probe only for the jewelry industry — no wasted /config call otherwise.
  const goldEnabled = useGoldEnabled(capabilities, {
    canView: isGoldIndustry && hasPermission(PERMISSIONS.GOLD_VIEW),
  });
  const isGold =
    isGoldIndustry && goldEnabled && hasPermission(PERMISSIONS.GOLD_VIEW);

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

  // Live figures and the table monitor are their own modules on new plans.
  // Until the plan is known, show only what the server already sent.
  const showFigures = isLoading
    ? Boolean(summaryData) || !isOnline
    : can("dashboard_kpi_live");
  const showTables = can("floor_plan", isRestaurant);
  const canSell =
    business?.pos_enabled !== false &&
    capabilities?.channels?.pos !== false &&
    pos?.showAction_pos !== false;

  return (
    <div className="relative min-h-full">
      <Header />

      <div className="mx-auto max-w-[1600px] px-2 py-4 pb-24 sm:px-4 md:pb-6">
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
        {/* Manufacturing businesses can switch to the distribution view */}
        {isManufacturing && (
          <div className="mb-5 flex items-center justify-between">
            <div className="inline-flex items-center p-0.5 bg-muted/60 dark:bg-muted/40 border border-border/80 rounded-lg">
              <button
                type="button"
                id="btn-switch-store-overview"
                onClick={() => handleSectionChange("dashboard")}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm transition-colors cursor-pointer",
                  activeSection === "dashboard"
                    ? "bg-background text-foreground shadow-xs font-medium"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Store className="h-3.5 w-3.5" />
                <span>Store Overview</span>
              </button>
              <button
                type="button"
                id="btn-switch-distribution-dashboard"
                onClick={() => handleSectionChange("distribution")}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm transition-colors cursor-pointer",
                  activeSection === "distribution"
                    ? "bg-background text-foreground shadow-xs font-medium"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Truck className="h-3.5 w-3.5" />
                <span>Distribution & Supply Chain</span>
              </button>
            </div>
          </div>
        )}
        {activeSection === "dashboard" && (
          <div className="flex w-full flex-col gap-5">
            {/* Onboarding checklist: folded bar on top, moves last once dismissed */}
            {isOnline && <SetupChecklist inline setupGuide={setupGuide} />}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-xl font-semibold tracking-tight text-foreground">
                  {isGold
                    ? t("dashboard.gold_overview")
                    : t("dashboard.store_overview")}
                </h1>
                <p className="text-sm text-muted-foreground">
                  {isGold
                    ? t("dashboard.gold_overview_desc")
                    : t("dashboard.store_overview_desc")}
                  {!isGold && showFigures && (
                    <UpdatedAt
                      initialData={summaryData}
                      initialScope={initialScope}
                    />
                  )}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="ghost"
                  onClick={() => switchDashboard("classic")}
                  className="h-10 px-3 text-muted-foreground"
                >
                  {t("dashboard.back_to_classic")}
                </Button>
                {(isGold || canSell) && (
                  <Button
                    asChild
                    className="h-10 bg-emerald-700 px-4 text-white hover:bg-emerald-800"
                  >
                    <Link href={isGold ? "/gold/sales" : "/pos"}>
                      <Plus className="size-4" />
                      {t("dashboard.new_sale")}
                    </Link>
                  </Button>
                )}
              </div>
            </div>

            <div id="dashboard-stats">
              {isGold ? (
                <GoldDashboard />
              ) : !showFigures ? null : (
                <StoreOverview
                  summaryData={summaryData}
                  chartsData={chartsData}
                  initialScope={initialScope}
                />
              )}
            </div>

            {/* Restaurant Seating Monitor */}
            {isOnline &&
              showTables &&
              pos?.showTableMonitor !== false &&
              business?.pos_enabled !== false && (
                <div id="dashboard-table-monitor">
                  <DashboardTableMonitor />
                </div>
              )}

            {pos?.showQuickActions !== false && (
              <QuickActions isGold={isGold} />
            )}

            {isOnline && pos?.showIntegrations !== false && (
              <IntegrationCards />
            )}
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
