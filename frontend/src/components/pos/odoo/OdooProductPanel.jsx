"use client";

import { ImageIcon, Package, Search, X } from "lucide-react";
import { memo, useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const ProductCard = memo(
  ({ product, isWholesale, onAddToCart, formatCurrency }) => {
    const price = isWholesale ? product.minWholesale : product.minRetail;
    const stock =
      product.totalStock !== undefined
        ? product.totalStock
        : (product.variants || []).reduce(
            (sum, v) => sum + Number(v.stock || 0),
            0,
          );

    return (
      <button
        type="button"
        onClick={() => onAddToCart?.(product)}
        className="group relative flex flex-col overflow-hidden rounded-lg border border-border bg-card text-left transition-all hover:border-emerald-500 hover:shadow-sm"
      >
        <span
          className={cn(
            "absolute right-1.5 top-1.5 z-10 rounded border border-border/50 px-1.5 py-0.5 text-[9px] font-bold shadow-sm backdrop-blur",
            stock > 0
              ? "bg-white/90 text-foreground dark:bg-[#0f0f11]/90"
              : "bg-white/90 text-rose-500 dark:bg-[#0f0f11]/90",
          )}
        >
          {stock > 0 ? `${stock}` : "Out"}
        </span>

        <div className="flex aspect-[1.5/1] w-full items-center justify-center overflow-hidden border-b border-border bg-muted/30">
          {product.image ? (
            <img
              src={product.image}
              alt={product.name}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              loading="lazy"
            />
          ) : (
            <ImageIcon className="h-6 w-6 text-muted-foreground/25" />
          )}
        </div>

        <div className="flex flex-1 flex-col justify-between gap-1 p-2">
          <p className="line-clamp-2 text-[12px] font-semibold leading-tight">
            {product.name}
          </p>
          <p className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
            {formatCurrency
              ? formatCurrency(price || 0)
              : (price || 0).toFixed(2)}
          </p>
        </div>
      </button>
    );
  },
);
ProductCard.displayName = "OdooProductCard";

/**
 * Odoo-style right panel: category rail + search + image product grid.
 */
export function OdooProductPanel({
  allProducts = [],
  flattenedVariants = [],
  isWholesale = false,
  onAddToCart,
  search = "",
  setSearch,
  searchRef,
  formatCurrency,
}) {
  const [category, setCategory] = useState("All");

  const categories = useMemo(() => {
    const set = new Set();
    (allProducts || []).forEach((p) => {
      const name =
        p.main_category?.name ||
        p.category?.name ||
        p.category_name ||
        "General";
      if (name) set.add(name);
    });
    return ["All", ...Array.from(set).sort()];
  }, [allProducts]);

  const filtered = useMemo(() => {
    const q = (search || "").trim().toLowerCase();
    return (allProducts || []).filter((p) => {
      const cat =
        p.main_category?.name ||
        p.category?.name ||
        p.category_name ||
        "General";
      if (category !== "All" && cat !== category) return false;
      if (!q) return true;
      return (
        (p.name || "").toLowerCase().includes(q) ||
        p.code?.toLowerCase().includes(q) ||
        (p.variants || []).some((v) => v.barcode?.includes(search))
      );
    });
  }, [allProducts, category, search]);

  return (
    <div className="flex h-full flex-col">
      {/* Search */}
      <div className="flex h-[52px] shrink-0 items-center gap-2 border-b border-border px-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            ref={searchRef}
            id="pos-global-search"
            value={search}
            onChange={(e) => setSearch?.(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                setSearch?.("");
                return;
              }
              if (e.key !== "Enter") return;

              const term = (search || "").trim();
              if (!term) return;
              e.preventDefault();

              const exactVariant = (flattenedVariants || []).find(
                (v) =>
                  v.barcode === term ||
                  v.sku?.toLowerCase() === term.toLowerCase(),
              );
              const target = exactVariant || filtered[0];
              if (target) {
                onAddToCart?.(target);
                setSearch?.("");
              }
            }}
            placeholder="Search products or scan barcode…"
            className="h-9 rounded-md border-border bg-card pl-9 pr-9 text-[13px]"
            autoComplete="off"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch?.("")}
              className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Category rail */}
      <div className="flex shrink-0 gap-1.5 overflow-x-auto border-b border-border px-3 py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={cn(
              "shrink-0 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors",
              category === cat
                ? "bg-emerald-600 text-white"
                : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Grid */}
      <div className="flex-1 overflow-y-auto p-2.5">
        {filtered.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-muted-foreground/40">
            <Package className="h-10 w-10" strokeWidth={1.2} />
            <p className="text-xs font-medium">No products found</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-4">
            {filtered.map((p) => (
              <ProductCard
                key={p.id}
                product={p}
                isWholesale={isWholesale}
                onAddToCart={onAddToCart}
                formatCurrency={formatCurrency}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
