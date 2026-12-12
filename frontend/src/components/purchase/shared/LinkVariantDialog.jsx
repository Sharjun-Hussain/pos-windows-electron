"use client";

import { useMemo, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Search, Link2, Package, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * LinkVariantDialog — pick an existing parent product so a newly scanned
 * barcode can be saved as a NEW VARIANT of it instead of a duplicate product.
 *
 * @param {boolean} open
 * @param {(open: boolean) => void} onOpenChange
 * @param {string} barcode — the scanned code that had no match
 * @param {Array<object>} products — flattened variant list (GRN or PO shape)
 * @param {string} currentSupplierId — to rank same-supplier products first
 * @param {(parent: { productId: string, name: string }) => void} onSelectParent
 * @param {boolean} isSelecting — loading state while parent is being fetched
 */
export function LinkVariantDialog({
  open,
  onOpenChange,
  barcode,
  products = [],
  currentSupplierId = "",
  onSelectParent,
  isSelecting = false,
}) {
  const [query, setQuery] = useState("");

  const parents = useMemo(() => {
    const map = new Map();
    (products || []).forEach((v) => {
      const parent = v.parentProduct || {};
      const pid = String(v.product_id ?? parent.id ?? v.id ?? "");
      if (!pid) return;
      if (!map.has(pid)) {
        map.set(pid, {
          productId: pid,
          name: parent.name || v.productName || v.name || "Unnamed product",
          supplierId:
            parent.supplier_id != null ? String(parent.supplier_id) : "",
          variantCount: 0,
          sampleSku: "",
        });
      }
      const entry = map.get(pid);
      entry.variantCount += 1;
      if (!entry.sampleSku && (v.sku || v.barcode)) {
        entry.sampleSku = v.sku || v.barcode;
      }
    });

    const q = String(query || "").toLowerCase().trim();
    let list = Array.from(map.values());
    if (q) {
      list = list.filter(
        (p) =>
          String(p.name || "").toLowerCase().includes(q) ||
          String(p.sampleSku || "").toLowerCase().includes(q) ||
          String(p.productId || "").toLowerCase().includes(q)
      );
    }

    const sid = String(currentSupplierId || "");
    list.sort((a, b) => {
      const aMatch = sid && a.supplierId === sid ? 0 : 1;
      const bMatch = sid && b.supplierId === sid ? 0 : 1;
      if (aMatch !== bMatch) return aMatch - bMatch;
      return String(a.name).localeCompare(String(b.name));
    });

    return list.slice(0, 30);
  }, [products, query, currentSupplierId]);

  const close = () => {
    if (isSelecting) return;
    setQuery("");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()}>
      <DialogContent className="sm:max-w-[480px] p-5 rounded-xl border border-border/60 shadow-2xl bg-card">
        <DialogHeader className="p-0 text-left space-y-1">
          <DialogTitle className="text-sm font-semibold tracking-tight text-foreground flex items-center gap-2">
            <span className="h-7 w-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <Link2 className="h-3.5 w-3.5" />
            </span>
            Link as variant
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground leading-normal">
            Barcode{" "}
            <code className="font-mono font-medium text-foreground bg-muted/80 px-1.5 py-0.5 rounded text-[11px] border border-border/50">
              {barcode}
            </code>{" "}
            will be added as a new variant of the product you select below —
            no duplicate product is created.
          </DialogDescription>
        </DialogHeader>

        <div className="relative mt-3">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search parent product by name or SKU..."
            className="pl-8 h-9 text-sm"
          />
        </div>

        <div className="mt-2 max-h-[280px] overflow-y-auto rounded-lg border border-border/50 divide-y divide-border/40">
          {parents.length === 0 ? (
            <div className="py-8 flex flex-col items-center gap-2 text-center px-4">
              <Package className="h-6 w-6 text-muted-foreground/50" />
              <p className="text-xs text-muted-foreground">
                {query
                  ? "No products match your search."
                  : "No products available to link."}
              </p>
            </div>
          ) : (
            parents.map((p) => (
              <div
                key={p.productId}
                className="flex items-center gap-2 px-3 py-2.5 hover:bg-muted/50 transition-colors"
              >
                <div className="flex-1 min-w-0">
                  <p className="text-[13px] font-medium text-foreground truncate">
                    {p.name}
                  </p>
                  <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                    <Badge variant="secondary" className="text-[10px] h-5">
                      {p.variantCount} variant{p.variantCount === 1 ? "" : "s"}
                    </Badge>
                    {p.sampleSku && (
                      <span className="text-[10px] font-mono text-muted-foreground">
                        {p.sampleSku}
                      </span>
                    )}
                    {currentSupplierId &&
                      p.supplierId === String(currentSupplierId) && (
                        <Badge className="text-[10px] h-5 bg-emerald-500/10 text-emerald-600 border-emerald-500/20 hover:bg-emerald-500/10">
                          Same supplier
                        </Badge>
                      )}
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={isSelecting}
                  className="h-7 px-2.5 text-xs shrink-0"
                  onClick={() => onSelectParent?.(p)}
                >
                  {isSelecting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    "Select"
                  )}
                </Button>
              </div>
            ))
          )}
        </div>

        <div className="flex items-center justify-end gap-2 mt-4">
          <Button
            variant="ghost"
            size="sm"
            disabled={isSelecting}
            className={cn("h-8 px-3 rounded-md text-xs font-medium")}
            onClick={close}
          >
            Cancel
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
