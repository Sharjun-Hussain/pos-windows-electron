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
import { CustomerSelector } from "../components/CustomerSelector";

/**
 * Compact Odoo-style POS top bar.
 * Purely presentational — all actions are passed in from odoo-pos-page.
 */
export function OdooTopBar({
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
  customers = [],
  distributors = [],
  selectedCustomer,
  selectedDistributor,
  onSelectCustomer,
  onSelectDistributor,
  onCustomerCreated,
  onDistributorCreated,
  isManufacturing = false,
  itemCount = 0,
  total = 0,
  formatCurrency,
}) {
  return (
    <header className="flex h-12 shrink-0 items-center gap-3 border-b border-black/20 bg-[#111827] px-4 text-white">
      {/* Brand */}
      <div className="flex min-w-0 items-center gap-2">
        <img
          src={BRAND.logoWhite}
          alt={BRAND.name}
          className="h-6 w-auto object-contain"
          onError={(e) => {
            e.currentTarget.style.display = "none";
          }}
        />
        <span className="truncate text-sm font-bold tracking-tight">
          {BRAND.name}
        </span>
      </div>

      <div className="h-5 w-px bg-white/15" />

      {/* Customer Selector embedded in TopBar */}
      <div className="w-[200px] sm:w-[240px]">
        <CustomerSelector
          customers={customers}
          distributors={distributors}
          selectedCustomer={selectedCustomer}
          selectedDistributor={selectedDistributor}
          isWholesale={isWholesale}
          onSelectCustomer={onSelectCustomer}
          onSelectDistributor={onSelectDistributor}
          onCustomerCreated={onCustomerCreated}
          onDistributorCreated={onDistributorCreated}
          isManufacturing={isManufacturing}
          className="[&_button]:h-8 [&_button]:rounded-lg [&_button]:bg-white/10 [&_button]:border-white/15 [&_button:hover]:bg-white/15 [&_p]:text-white [&_p.text-muted-foreground]:text-white/60 [&_svg]:text-white/70"
        />
      </div>

      {/* Items count badge */}
      <span className="hidden sm:inline-flex rounded bg-white/10 px-2 py-0.5 text-[11px] font-medium text-white/70">
        {itemCount} items
      </span>

      <div className="h-5 w-px bg-white/15 hidden md:block" />

      {/* Branch */}
      <div className="hidden md:flex items-center gap-1.5 text-xs text-white/70">
        <Store className="h-3.5 w-3.5 shrink-0" />
        <select
          value={selectedBranch?.id ?? ""}
          onChange={(e) => {
            const next = branches.find((b) => String(b.id) === e.target.value);
            if (next) setSelectedBranch(next);
          }}
          className="max-w-[140px] cursor-pointer bg-transparent text-xs font-medium text-white/90 outline-none [&>option]:text-black"
        >
          {branches.length === 0 && <option value="">No branch</option>}
          {branches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
      </div>

      {/* Terminal */}
      <span className="hidden truncate font-mono text-[10px] text-white/40 lg:block">
        {terminalName || "Counter 01"}
      </span>

      <div className="flex-1" />

      {/* Live Total */}
      <div className="flex items-baseline gap-1.5 px-2">
        <span className="text-[11px] uppercase tracking-wider text-white/60">
          Total
        </span>
        <span className="text-base font-black tabular-nums text-white">
          {formatCurrency ? formatCurrency(total) : Number(total).toFixed(2)}
        </span>
      </div>

      <div className="h-5 w-px bg-white/15" />

      {/* Wholesale / Retail */}
      <button
        type="button"
        onClick={onWholesaleToggle}
        className={cn(
          "h-7 rounded-md px-2.5 text-[10px] font-bold uppercase tracking-wide transition-colors",
          isWholesale
            ? "bg-emerald-500 text-white"
            : "bg-white/10 text-white/80 hover:bg-white/15",
        )}
      >
        {isWholesale ? "Wholesale" : "Retail"}
      </button>

      {/* Shift */}
      <button
        type="button"
        onClick={onOpenShift}
        className="hidden sm:flex h-7 items-center gap-1.5 rounded-md bg-white/10 px-2.5 text-[11px] font-semibold text-white/90 transition-colors hover:bg-white/15"
      >
        <Wallet className="h-3 w-3" />
        {activeShift ? "Shift Open" : "Open Shift"}
      </button>

      {/* Online */}
      <div
        className={cn(
          "flex items-center gap-1 text-[11px] font-semibold",
          isOnline ? "text-emerald-400" : "text-rose-400",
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
            isHardwareReady ? "bg-emerald-400" : "bg-rose-400",
          )}
        />
        <span className="text-white/60">HW</span>
      </div>

      <div className="h-5 w-px bg-white/15" />

      {/* Icon buttons */}
      <button
        type="button"
        onClick={onSync}
        title="Sync data"
        className="hidden h-7 w-7 items-center justify-center rounded-md text-white/70 transition-colors hover:bg-white/10 hover:text-white xl:flex"
      >
        <RefreshCw className="h-3.5 w-3.5" />
      </button>

      <div className="text-white/70 [&_button]:text-white/70 [&_button:hover]:text-white">
        <NotificationDropdown session={session} />
      </div>

      <button
        type="button"
        onClick={onThemeToggle}
        title="Toggle theme"
        className="flex h-7 w-7 items-center justify-center rounded-md text-white/70 transition-colors hover:bg-white/10 hover:text-white"
      >
        {theme === "dark" ? (
          <Sun className="h-3.5 w-3.5" />
        ) : (
          <Moon className="h-3.5 w-3.5" />
        )}
      </button>

      <button
        type="button"
        onClick={onFullscreen}
        title="Fullscreen"
        className="flex h-7 w-7 items-center justify-center rounded-md text-white/70 transition-colors hover:bg-white/10 hover:text-white"
      >
        {isFullscreen ? (
          <Minimize className="h-3.5 w-3.5" />
        ) : (
          <Maximize className="h-3.5 w-3.5" />
        )}
      </button>

      <button
        type="button"
        onClick={onExit}
        className="flex h-7 items-center gap-1 rounded-md bg-white/10 px-2.5 text-[11px] font-bold text-white/90 transition-colors hover:bg-white/15"
      >
        <ArrowLeft className="h-3 w-3" />
        Close
      </button>
    </header>
  );
}
