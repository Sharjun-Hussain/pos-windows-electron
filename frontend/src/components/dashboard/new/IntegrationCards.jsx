"use client";

import { ChevronRight, MessageSquare, Store } from "lucide-react";
import Link from "next/link";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { useTranslation } from "@/hooks/useTranslation";

export default function IntegrationCards() {
  const { business } = useAppSettings();
  const { t } = useTranslation();

  // Only show if at least one integration is enabled
  if (
    !business?.shopify_enabled &&
    !business?.whatsapp_enabled &&
    !business?.textlk_enabled &&
    !business?.custom_ecommerce_enabled &&
    !business?.daraz_enabled &&
    !business?.woocommerce_enabled &&
    !business?.post_office_enabled
  ) {
    return null;
  }

  const integrations = [
    {
      id: "daraz",
      name: "Daraz E-commerce",
      enabled: business?.daraz_enabled,
      icon: Store,
      href: "/daraz",
      description: "Manage orders and sync inventory with Daraz sales channel.",
    },
    {
      id: "post-office",
      name: "Post Office",
      enabled: business?.post_office_enabled,
      icon: Store,
      href: "/post-office",
      description: "Manage orders and tracking with Post Office integration.",
    },
    {
      id: "woocommerce",
      name: "WooCommerce",
      enabled: business?.woocommerce_enabled,
      icon: Store,
      href: "/integrations/woocommerce",
      description: "Two-way POS sync with WordPress WooCommerce.",
    },
    {
      id: "shopify",
      name: "Shopify E-commerce",
      enabled: business?.shopify_enabled,
      icon: Store,
      href: "/integrations/shopify",
      description: "Sync products and inventory with your online store.",
    },
    {
      id: "custom-ecommerce",
      name: "Custom E-commerce",
      enabled: business?.custom_ecommerce_enabled,
      icon: Store,
      href: "/integrations/custom-ecommerce",
      description:
        "Direct headless e-commerce sync and real-time inventory management.",
    },
    {
      id: "whatsapp",
      name: "WhatsApp CRM",
      enabled: business?.whatsapp_enabled,
      icon: MessageSquare,
      href: "/crm/whatsapp/settings",
      description: "Direct messaging and customer engagement platform.",
    },
    {
      id: "textlk",
      name: "Text.lk SMS",
      enabled: business?.textlk_enabled,
      icon: MessageSquare,
      href: "/apps/text-lk",
      description: "Sri Lankan bulk SMS broadcasting & campaign portal.",
    },
  ].filter((i) => i.enabled);

  return (
    <section>
      <h2 className="mb-3 text-base font-semibold text-foreground">
        {t("dashboard.integrations")}
      </h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {integrations.map((item) => (
          <Link
            key={item.id}
            href={item.href}
            className="flex items-center gap-3 rounded-lg border border-border bg-card p-3 outline-none transition-colors hover:border-emerald-600/50 hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-emerald-500"
          >
            <item.icon
              className="size-4.5 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium text-foreground">
                {item.name}
              </span>
              <span className="block truncate text-sm text-muted-foreground">
                {item.description}
              </span>
            </span>
            <ChevronRight
              className="size-4 shrink-0 text-muted-foreground rtl:rotate-180"
              aria-hidden="true"
            />
          </Link>
        ))}
      </div>
    </section>
  );
}
