"use client";

import { Loader2 } from "lucide-react";
import { useSettings } from "@/app/hooks/swr/useSettings";
import ClassicPosPage from "@/components/pos/classic-page";
import { RetailPosSkeleton } from "@/components/pos/components/RetailPosSkeleton";
import PosPage from "@/components/pos/main-page";
import ManufacturerPosPage from "@/components/pos/manufacturer-pos-page";
import OdooPosPage from "@/components/pos/odoo/odoo-pos-page";
import RestaurantPosPage from "@/components/pos/restaurant-page";
import RetailPosPage from "@/components/pos/retail-pos-page";
import ShopifyPosPage from "@/components/pos/shopify/shopify-pos-page";
import { useTenantCapabilities } from "@/hooks/useTenantCapabilities";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { useSettingsStore } from "@/store/useSettingsStore";

const Page = () => {
  const business = useSettingsStore((state) => state.business);
  const { isV2, capabilities, features } = useTenantCapabilities();
  const isRestaurant = isV2
    ? Boolean(
        features.restaurant_pos || capabilities?.industry?.key === "restaurant",
      )
    : business?.business_type?.toLowerCase() === "restaurant";
  const isManufacturing = isV2
    ? Boolean(
        features.manufacturing_pos ||
          features.production_orders ||
          capabilities?.industry?.key === "manufacturing",
      )
    : business?.business_type?.toLowerCase() === "manufacturing";

  const { useModularSettings } = useSettings();
  const { data: posResponse, isLoading } = useModularSettings("pos");
  const localPosLayout = useSettingsStore((state) => state.global?.posLayout);
  // useOnlineStatus starts as "online" on the server AND on the first client
  // render, then syncs in an effect — reading navigator.onLine during render
  // here caused a server/client hydration mismatch when opening /pos offline.
  const isOffline = !useOnlineStatus();

  if (isLoading && !isOffline && !localPosLayout) {
    if (localPosLayout === "retail") {
      return <RetailPosSkeleton />;
    }

    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-slate-50 dark:bg-[#0f0f11]">
        <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
      </div>
    );
  }

  // Use API layout if available, otherwise fallback to local storage, otherwise "modern"
  const posLayout = posResponse?.data?.posLayout || localPosLayout || "modern";

  if (isRestaurant) {
    return <RestaurantPosPage />;
  }

  if (isManufacturing) {
    return <ManufacturerPosPage />;
  }

  if (posLayout === "odoo") {
    return <OdooPosPage />;
  }

  if (posLayout === "shopify") {
    return <ShopifyPosPage />;
  }

  if (posLayout === "classic") {
    return <ClassicPosPage />;
  }

  if (posLayout === "retail") {
    return <RetailPosPage />;
  }

  return <PosPage />;
};

export default Page;
