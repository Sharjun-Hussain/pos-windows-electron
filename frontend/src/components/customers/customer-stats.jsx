"use client";

import React from "react";
import { useAppSettings } from "@/app/hooks/useAppSettings";

/**
 * Ultra-simple single-line summary strip
 * Format: "Label: Value" with colon, natural casing, no uppercase/tracking, ultra-clean.
 */
export function CustomerStats({ summary, totalTotal }) {
  const { formatCurrency, loyalty, business } = useAppSettings();
  const isLoyaltyEnabled = loyalty?.is_active ?? false;

  const total = summary?.total ?? totalTotal ?? 0;
  const active = summary?.active ?? 0;
  const vip = summary?.vip ?? 0;
  const totalRevenue = summary?.totalRevenue ?? 0;
  const sources = summary?.sources || {};

  const activePercent = total > 0 ? Math.round((active / total) * 100) : 0;

  return (
    <div className="w-full bg-card rounded-lg border border-border/70 px-4 py-2 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs">
      <div className="flex items-center gap-1.5">
        <span className="text-muted-foreground">Total customers:</span>
        <span className="font-semibold text-foreground tabular-nums">{total.toLocaleString()}</span>
      </div>

      <span className="text-border">|</span>

      <div className="flex items-center gap-1.5">
        <span className="text-muted-foreground">Active:</span>
        <span className="font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
          {active.toLocaleString()} ({activePercent}%)
        </span>
      </div>

      {isLoyaltyEnabled && (
        <>
          <span className="text-border">|</span>
          <div className="flex items-center gap-1.5">
            <span className="text-muted-foreground">VIP members:</span>
            <span className="font-semibold text-foreground tabular-nums">{vip.toLocaleString()}</span>
          </div>
        </>
      )}

      <span className="text-border">|</span>

      <div className="flex items-center gap-1.5">
        <span className="text-muted-foreground">Lifetime revenue:</span>
        <span className="font-semibold text-foreground tabular-nums">{formatCurrency(totalRevenue)}</span>
      </div>

      <span className="text-border">|</span>

      <div className="flex items-center gap-2">
        <span className="text-muted-foreground">Source mix:</span>
        <div className="flex items-center gap-2">
          <span>POS: <strong className="font-semibold text-foreground tabular-nums">{sources.pos || 0}</strong></span>
          {Boolean(business?.daraz_enabled || sources.daraz > 0) && (
            <span>Daraz: <strong className="font-semibold text-foreground tabular-nums">{sources.daraz || 0}</strong></span>
          )}
          {Boolean(business?.post_office_enabled || sources.postOffice > 0) && (
            <span>Post office: <strong className="font-semibold text-foreground tabular-nums">{sources.postOffice || 0}</strong></span>
          )}
          {Boolean(business?.shopify_enabled || sources.shopify > 0) && (
            <span>Shopify: <strong className="font-semibold text-foreground tabular-nums">{sources.shopify || 0}</strong></span>
          )}
          {Boolean(business?.woocommerce_enabled || sources.woocommerce > 0) && (
            <span>WooCommerce: <strong className="font-semibold text-foreground tabular-nums">{sources.woocommerce || 0}</strong></span>
          )}
        </div>
      </div>
    </div>
  );
}
