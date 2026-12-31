"use client";

import React, { createContext, useContext, useMemo } from "react";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { canOpen, canUse } from "@/lib/planAccess";
import { useSession } from "next-auth/react";

const CapabilityContext = createContext({
  capabilities: null,
  mode: "legacy",
  isV2: false,
  channels: { pos: true, b2b: true, ecommerce: false },
  modules: {},
  features: {},
  hasChannel: () => true,
  hasModule: () => true,
  hasFeature: () => false,
  can: (_keys, before = true) => before,
  canOpen: (_url, before = true) => before,
});

export function CapabilityProvider({ children }) {
  const { data: session } = useSession();
  const { capabilities: liveCapabilities, business } = useAppSettings();

  const value = useMemo(() => {
    const sessionOrg = session?.user?.organization;
    const mode = liveCapabilities?.mode || sessionOrg?.capability_mode || business?.capability_mode || "legacy";
    const isV2 = mode === "v2";

    const channels = liveCapabilities?.channels || {
      pos: business?.pos_enabled !== false,
      b2b: business?.b2b_sales_enabled !== false,
      ecommerce: Boolean(
        business?.shopify_enabled ||
        business?.woocommerce_enabled ||
        business?.daraz_enabled ||
        business?.custom_ecommerce_enabled
      ),
    };

    const modules = liveCapabilities?.modules || {};
    const features = liveCapabilities?.features || {};

    const hasChannel = (ch) => {
      if (!isV2) return true;
      return Boolean(channels[ch]);
    };

    const hasModule = (modKey) => {
      if (!isV2) return true;
      if (business?.is_master) return true;
      return Boolean(modules[modKey]);
    };

    const hasFeature = (featKey) => {
      if (!isV2) return false;
      return Boolean(features[featKey]);
    };

    return {
      // New plans answer from the plan; old plans get `before` back.
      can: (keys, before) => canUse(liveCapabilities, keys, before),
      canOpen: (url, before) => canOpen(liveCapabilities, url, before),
      capabilities: liveCapabilities || null,
      mode,
      isV2,
      channels,
      modules,
      features,
      hasChannel,
      hasModule,
      hasFeature,
    };
  }, [liveCapabilities, business, session?.user?.organization]);

  return (
    <CapabilityContext.Provider value={value}>
      {children}
    </CapabilityContext.Provider>
  );
}

export function useTenantCapabilities() {
  return useContext(CapabilityContext);
}

