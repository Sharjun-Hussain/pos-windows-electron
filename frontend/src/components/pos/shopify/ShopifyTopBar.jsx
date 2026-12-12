"use client";

import {
  ArrowLeft,
  Maximize,
  Minimize,
  Moon,
  RefreshCw,
  Store,
  Sun,
  Wallet,
  Wifi,
  WifiOff,
} from "lucide-react";
import { NotificationDropdown } from "@/components/notifications/NotificationDropdown";
import { BRAND } from "@/config/brand";
import { cn } from "@/lib/utils";

/**
 * Shopify-style POS top bar: light surface, quiet controls, one green action.
 * Purely presentational — every action is passed in from shopify-pos-page.
 */
export function ShopifyTopBar({
  terminalName,
  branches = [],
  selectedBranch,
  setSelectedBranch,
  isOnline = true,
  theme,
  onThemeToggle,
  onFullscreen,
  isFullscreen,
  onExit,
  onOpenShift,
  activeShift,
  isWholesale,
  onWholesaleToggle,
  isHardwareReady = false,
  onSync,
  session,
}) {
  return (
    <header className="flex h-14 shrink-0 items-center gap-3 border-b border-border bg-card px-4">
      {/* Brand */}
      <div className="flex min-w-0 items-center gap-2.5">
        <img
          src={BRAND.logo}
          alt={BRAND.name}
          className="h-7 w-auto object-contain"
          onError={(e) => {
            e.currentTarget.style.display = "none";
          }}
        />
        <span className="truncate text-[15px] font-bold tracking-tight">
          {BRAND.name}
        </span>
      </div>

      <div className="h-6 w-px bg-border" />

      {/* Branch */}
      <div className="hidden items-center gap-1.5 text-xs text-muted-foreground md:flex">
        <Store className="h-3.5 w-3.5 shrink-0" />
        <select
          value={selectedBranch?.id ?? ""}
          onChange={(e) => {
            const next = branches.find((b) => String(b.id) === e.target.value);
            if (next) setSelectedBranch(next);
          }}
          className="max-w-[150px] cursor-pointer bg-transparent text-xs font-semibold text-foreground outline-none"
        >
          {branches.length === 0 && <option value="">No branch</option>}
          {branches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
      </div>

      <span className="hidden truncate font-mono text-[10px] text-muted-foreground/70 lg:block">
        {terminalName || "Counter 01"}
      </span>

      <div className="flex-1" />

      {/* Wholesale / Retail */}
      <button
        type="button"
        onClick={onWholesaleToggle}
        className={cn(
          "h-8 rounded-full px-3 text-[11px] font-bold uppercase tracking-wide transition-colors",
          isWholesale
            ? "bg-emerald-600 text-white"
            : "bg-muted text-muted-foreground hover:bg-muted/80 hover:text-foreground",
        )}
      >
        {isWholesale ? "Wholesale" : "Retail"}
      </button>

      {/* Shift */}
      <button
        type="button"
        onClick={onOpenShift}
        className="hidden h-8 items-center gap-1.5 rounded-full border border-border px-3 text-[11px] font-semibold text-foreground transition-colors hover:bg-muted sm:flex"
      >
        <Wallet className="h-3.5 w-3.5" />
        {activeShift ? "Shift open" : "Open shift"}
      </button>

      {/* Online */}
      <div
        className={cn(
          "flex items-center gap-1 text-[11px] font-semibold",
          isOnline ? "text-emerald-600" : "text-rose-500",
        )}
      >
        {isOnline ? (
          <Wifi className="h-3.5 w-3.5" />
        ) : (
          <WifiOff className="h-3.5 w-3.5" />
        )}
        <span className="hidden xl:inline">
          {isOnline ? "Online" : "Offline"}
        </span>
      </div>

      {/* Hardware */}
      <div
        className="hidden items-center gap-1.5 text-[11px] font-semibold lg:flex"
        title={isHardwareReady ? "Hardware ready" : "Hardware offline"}
      >
        <span
          className={cn(
            "h-1.5 w-1.5 rounded-full",
            isHardwareReady ? "bg-emerald-500" : "bg-rose-500",
          )}
        />
        <span className="text-muted-foreground/70">HW</span>
      </div>

      <div className="h-6 w-px bg-border" />

      {/* Icon buttons */}
      <button
        type="button"
        onClick={onSync}
        title="Sync data"
        className="hidden h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground xl:flex"
      >
        <RefreshCw className="h-4 w-4" />
      </button>

      <div className="[&_button]:text-muted-foreground [&_button:hover]:text-foreground">
        <NotificationDropdown session={session} />
      </div>

      <button
        type="button"
        onClick={onThemeToggle}
        title="Toggle theme"
        className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
      >
        {theme === "dark" ? (
          <Sun className="h-4 w-4" />
        ) : (
          <Moon className="h-4 w-4" />
        )}
      </button>

      <button
        type="button"
        onClick={onFullscreen}
        title="Fullscreen"
        className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
      >
        {isFullscreen ? (
          <Minimize className="h-4 w-4" />
        ) : (
          <Maximize className="h-4 w-4" />
        )}
      </button>

      <button
        type="button"
        onClick={onExit}
        className="flex h-8 items-center gap-1 rounded-full border border-border px-3 text-[11px] font-bold text-foreground transition-colors hover:bg-muted"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Close
      </button>
    </header>
  );
}
