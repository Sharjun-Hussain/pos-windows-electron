"use client";

/**
 * Odoo-style order summary strip (the light bar under the top bar).
 */
export function OdooOrderStrip({
  customerName,
  branchName,
  terminalName,
  itemCount = 0,
  total = 0,
  formatCurrency,
}) {
  return (
    <div className="flex h-14 shrink-0 items-center gap-5 border-b border-border bg-muted/60 px-5 text-[13px]">
      <span className="max-w-[240px] truncate font-semibold">
        {customerName || "Walk-in Customer"}
      </span>
      {branchName && (
        <span className="hidden truncate text-muted-foreground md:inline">
          {branchName}
        </span>
      )}
      {terminalName && (
        <span className="hidden truncate font-mono text-[11px] text-muted-foreground lg:inline">
          {terminalName}
        </span>
      )}
      <span className="text-muted-foreground">{itemCount} items</span>

      <div className="flex-1" />

      <span className="text-muted-foreground">Total</span>
      <span className="text-base font-bold tabular-nums">
        {formatCurrency ? formatCurrency(total) : total.toFixed(2)}
      </span>
    </div>
  );
}
