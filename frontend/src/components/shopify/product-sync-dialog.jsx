"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, Link2, PackagePlus, RefreshCw, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

const labels = {
  will_create: "New product", will_link: "Existing Shopify product", partial: "Partial match",
  conflict: "Conflicting links", unavailable: "Unable to verify", not_found: "Product not found",
};

const badgeStyles = {
  will_create: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800",
  will_link: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800",
  partial: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800",
  conflict: "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-800",
  unavailable: "bg-zinc-100 text-zinc-700 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700",
  not_found: "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-800",
};

const actionHelp = {
  create: "Publishes brand-new POS products to your Shopify store.",
  link: "Connects POS products to matching listings already on Shopify (does not change stock or price).",
  update: "Sends your current POS stock counts to Shopify for already-synced products.",
};

const actionConfig = [
  ["create", "Create new", PackagePlus, "border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800 dark:hover:bg-emerald-950/60"],
  ["link", "Link existing", Link2, "border-blue-300 bg-blue-50 text-blue-700 hover:bg-blue-100 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800 dark:hover:bg-blue-950/60"],
  ["update", "Update stock", Zap, "border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800 dark:hover:bg-amber-950/60"],
];

// Mounted for one selection, so a new selection cannot inherit old preview/results.
export default function ProductSyncDialog({ productIds, token, canSync, onClose, onComplete }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyIds, setBusyIds] = useState([]);
  const [results, setResults] = useState({});
  const running = useRef(false);
  const [reload, setReload] = useState(0);
  const base = `${process.env.NEXT_PUBLIC_API_BASE_URL}/shopify`;

  const request = useCallback(async (path, options = {}) => {
    const response = await fetch(`${base}${path}`, {
      ...options,
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    });
    const data = await response.json();
    if (!response.ok || data.status !== "success") throw new Error(data.message || "Shopify request failed");
    return data.data;
  }, [base, token]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    setItems([]);
    setResults({});
    // Bounded chunks keep GET URLs below proxy limits and respect the API limit.
    (async () => {
      const preview = [];
      for (let i = 0; i < productIds.length; i += 40) {
        const query = new URLSearchParams({ product_ids: productIds.slice(i, i + 40).join(","), _refresh: String(reload) });
        const data = await request(`/products/push-preview?${query}`, { signal: controller.signal });
        preview.push(...data.items);
      }
      if (!controller.signal.aborted) setItems(preview);
    })().catch(err => { if (!controller.signal.aborted) setError(err.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [productIds, request, reload]);

  const eligible = (item, action) => {
    if (results[item.product_id]) return false;
    if (action === "create") return item.action === "will_create";
    if (action === "link") return item.action === "will_link";
    return item.action === "will_link" && item.sync_enabled;
  };

  async function execute(action, selection) {
    if (running.current || !canSync || !selection.length) return;
    running.current = true;
    setBusyIds(selection.map(item => item.product_id));
    try {
      for (const item of selection) {
        const id = item.product_id;
        try {
          const path = action === "update" ? "/push" : `/products/${action}`;
          const payload = action === "create" ? { product_id: id } : { product_ids: [id] };
          const data = await request(path, { method: "POST", body: JSON.stringify(payload) });
          let message;
          let ok = true;
          if (action === "update") {
            ok = data.failed === 0 && data.skipped === 0 && data.pushed > 0;
            message = `${data.pushed} variant(s) updated, ${data.failed} failed, ${data.skipped} skipped`;
          } else if (action === "link") {
            ok = data.failed === 0 && data.linked > 0;
            message = ok ? "Linked. Shopify product unchanged." : data.errors?.[0]?.error || "Link failed";
          } else {
            message = data.action === "linked" ? "Already exists — linked instead of creating." : "Created on Shopify.";
          }
          setResults(prev => ({ ...prev, [id]: { ok, message } }));
        } catch (err) {
          setResults(prev => ({ ...prev, [id]: { ok: false, message: `${err.message}. Refresh preview before retrying.` } }));
        }
      }
      await onComplete();
    } finally {
      running.current = false;
      setBusyIds([]);
    }
  }

  const busy = busyIds.length > 0;
  return (
    <Dialog open onOpenChange={open => { if (!open && !running.current) onClose(); }}>
      <DialogContent className="sm:max-w-3xl max-h-[85vh] overflow-y-auto" showCloseButton={!busy}
        onEscapeKeyDown={event => { if (running.current) event.preventDefault(); }}
        onInteractOutside={event => { if (running.current) event.preventDefault(); }}>
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="size-9 rounded-lg bg-[#008060]/10 border border-[#008060]/20 flex items-center justify-center text-[#008060] shrink-0">
              <PackagePlus className="size-4.5" />
            </div>
            <div>
              <DialogTitle>Publish / Link to Shopify</DialogTitle>
             
            </div>
          </div>
        </DialogHeader>
        {loading ? <output className="flex items-center gap-2 py-6 text-sm text-muted-foreground"><RefreshCw className="size-4 animate-spin text-[#008060]" /> Checking {productIds.length} product(s) on Shopify…</output> :
          error ? <p role="alert" className="text-sm text-destructive">{error}</p> : <>
            <TooltipProvider delayDuration={200}>
              <div className="rounded-lg border bg-gradient-to-r from-emerald-50/50 via-blue-50/40 to-amber-50/40 dark:from-emerald-950/20 dark:via-blue-950/20 dark:to-amber-950/20 p-3 space-y-2">
                <p className="text-xs font-medium text-muted-foreground">Apply to all matching items:</p>
                <div className="flex flex-wrap gap-2">
                  {actionConfig.map(([action, label, Icon, colorClass]) => {
                    const selection = items.filter(item => eligible(item, action));
                    const isPrimaryCreate = action === "create" && selection.length > 0;
                    return (
                      <Tooltip key={action}>
                        <TooltipTrigger asChild>
                          <Button
                            size="sm"
                            variant={isPrimaryCreate ? "default" : "outline"}
                            className={isPrimaryCreate ? "bg-[#008060] hover:bg-[#006e52] text-white shadow-xs" : colorClass}
                            disabled={!canSync || busy || !selection.length}
                            onClick={() => execute(action, selection)}
                          >
                            <Icon className="size-3.5 mr-1.5" />
                            {label} ({selection.length})
                            <AlertCircle className="size-3.5 ml-1.5 opacity-60" />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent side="bottom" className="max-w-xs text-xs">
                          {actionHelp[action]}
                        </TooltipContent>
                      </Tooltip>
                    );
                  })}
                </div>
              </div>
            </TooltipProvider>
            <ul className="divide-y rounded-lg border bg-white dark:bg-zinc-950" aria-live="polite">
              {items.map(item => {
                const result = results[item.product_id];
                const rowBusy = busyIds.includes(item.product_id) && !result;
                return <li key={item.product_id} className="p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-sm">{item.name || item.product_id}</span>
                    <span className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full border ${badgeStyles[item.action] || "bg-muted text-muted-foreground border-border"}`}>
                      {labels[item.action] || item.action}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {item.action === "will_create"
                      ? "Not on Shopify yet — safe to publish as a new product."
                      : item.action === "will_link"
                        ? (item.sync_enabled
                            ? "Already on Shopify and linked. You can update its stock or refresh its link."
                            : "Already exists on Shopify — click Link existing to connect it without creating a duplicate.")
                        : item.message}
                  </p>
                  {!!item.missing?.length && <p className="text-xs text-amber-700 dark:text-amber-400">Missing on Shopify: {item.missing.map(v => v.identifier).join(", ")}</p>}
                  {item.action === "conflict" && <p className="text-xs text-destructive">Review the existing Shopify listings and local links before continuing.</p>}
                  {item.action === "unavailable" && <p className="text-xs text-muted-foreground">Retry preview when identity storage and Shopify are available.</p>}
                  {result ? <output className={`flex items-center gap-1.5 text-sm font-medium ${result.ok ? "text-emerald-700 dark:text-emerald-400" : "text-destructive"}`}>
                    {result.ok && <CheckCircle2 className="size-4 shrink-0" />}
                    {result.message}
                  </output> :
                    <div className="flex flex-wrap gap-2 pt-0.5">
                      {actionConfig.filter(([action]) => eligible(item, action)).map(([action, label, Icon, colorClass]) =>
                        <Button key={action} size="sm" variant="outline" className={colorClass} disabled={!canSync || busy} onClick={() => execute(action, [item])}>
                          <Icon className="size-3.5 mr-1.5" />
                          {label}
                        </Button>)}
                      {rowBusy && <output className="flex items-center gap-1 text-sm text-muted-foreground"><RefreshCw className="size-3 animate-spin" /> Processing…</output>}
                    </div>}
                </li>;
              })}
            </ul>
          </>}
        {!canSync && <p className="text-sm text-muted-foreground">Your role can preview products but cannot sync them.</p>}
        <div className="flex justify-end gap-2">
          <Button variant="outline" disabled={loading || busy} onClick={() => setReload(value => value + 1)}>
            <RefreshCw className="size-3.5 mr-1.5" />
            Refresh preview
          </Button>
          <Button disabled={busy} onClick={onClose}>Close</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
