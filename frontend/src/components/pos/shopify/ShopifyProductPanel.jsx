"use client";

import { ImageIcon, Package, Plus, Search, X } from "lucide-react";
import { memo, useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const ProductCard = memo(
  ({ product, isWholesale, onAddToCart, formatCurrency }) => {
    const price = isWholesale ? product.minWholesale : product.minRetail;
    const categoryName =
      product.main_category?.name ||
      product.category?.name ||
      product.category_name ||
      "";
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
        className="group relative flex flex-col overflow-hidden rounded-xl border border-border/70 bg-card text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-500/80 hover:shadow-lg hover:shadow-emerald-950/20 active:translate-y-0"
      >
        {/* Top-Right Stock Badge */}
        <div className="absolute right-2 top-2 z-10 flex items-center gap-1 rounded-full border border-white/10 bg-black/75 px-2 py-0.5 text-[10px] font-bold text-white shadow-md backdrop-blur-md">
          <span
            className={cn(
              "h-1.5 w-1.5 rounded-full",
              stock > 0 ? "bg-emerald-400" : "bg-rose-500",
            )}
          />
          <span>{stock > 0 ? `${stock}` : "Out"}</span>
        </div>

        {/* Product Media - Sleek 16:10 aspect ratio */}
        <div className="relative aspect-[16/10] w-full overflow-hidden border-b border-border/50 bg-muted/40 flex items-center justify-center">
          {product.image ? (
            <img
              src={product.image}
              alt={product.name}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
              loading="lazy"
            />
          ) : (
            <div className="flex flex-col items-center gap-1 text-muted-foreground/30">
              <ImageIcon className="h-7 w-7" strokeWidth={1.5} />
            </div>
          )}
        </div>

        {/* Product Information */}
        <div className="flex flex-1 flex-col justify-between p-2.5 gap-1.5">
          <div className="min-w-0">
            {categoryName && (
              <p className="truncate text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/70 leading-none mb-1">
                {categoryName}
              </p>
            )}
            <h4 className="line-clamp-2 text-[13px] font-semibold leading-snug text-foreground group-hover:text-emerald-500 transition-colors">
              {product.name}
            </h4>
          </div>

          <div className="mt-auto flex items-center justify-between pt-1 border-t border-border/40">
            <span className="text-[13px] font-extrabold tabular-nums text-emerald-500 dark:text-emerald-400">
              {formatCurrency
                ? formatCurrency(price || 0)
                : (price || 0).toFixed(2)}
            </span>

            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-600 text-white opacity-80 transition-all duration-200 group-hover:opacity-100 group-hover:scale-110">
              <Plus className="h-3 w-3" strokeWidth={2.5} />
            </span>
          </div>
        </div>
      </button>
    );
  },
);
ProductCard.displayName = "ShopifyProductCard";

/**
 * Shopify-style product browser: rounded search, category pills, image grid.
 */
export function ShopifyProductPanel({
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
    <div className="flex h-full min-h-0 flex-col">
      {/* Search */}
      <div className="flex shrink-0 items-center gap-2 px-4 pb-2 pt-3">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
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
            className="h-10 rounded-full border-transparent bg-muted pl-10 pr-10 text-[13px] shadow-none focus-visible:border-emerald-500/40 focus-visible:bg-card"
            autoComplete="off"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch?.("")}
              className="absolute right-3 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-background hover:text-foreground"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Category pills */}
      <div className="flex shrink-0 gap-1.5 overflow-x-auto px-4 pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={cn(
              "shrink-0 rounded-full border px-3 py-1 text-[11px] font-semibold transition-colors",
              category === cat
                ? "border-emerald-600 bg-emerald-600 text-white"
                : "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Grid */}
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
        {filtered.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-muted-foreground/40">
            <Package className="h-10 w-10" strokeWidth={1.2} />
            <p className="text-xs font-medium">No products found</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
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
