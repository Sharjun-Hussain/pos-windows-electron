"use client";

import { format } from "date-fns";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronDown,
  Copy,
  Edit3,
  MoreHorizontal,
  Printer,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { getLowStockThreshold } from "@/lib/stock-threshold";
import { cn } from "@/lib/utils";

// --- Constants & Helpers (outside render cycle) ---

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:5000/api/v1";
const BASE_URL = API_BASE_URL.replace(/\/api\/v[0-9]+/, "");

const getInitials = (name) => {
  if (!name) return "P";
  const words = name.trim().split(/\s+/);
  return words.length > 1
    ? (words[0][0] + words[words.length - 1][0]).toUpperCase()
    : name.substring(0, 2).toUpperCase();
};

const getPrimaryImage = (product) => {
  let imageString = product.image;

  if (!imageString && product.variants?.length > 0) {
    imageString = product.variants[0].image;
  }

  if (!imageString) return null;

  let imagePath = imageString;
  if (typeof imageString === "string" && imageString.startsWith("[")) {
    try {
      const images = JSON.parse(imageString);
      if (Array.isArray(images) && images.length > 0) imagePath = images[0];
    } catch {}
  }

  if (
    typeof imagePath === "string" &&
    (imagePath.startsWith("http") || imagePath.startsWith("//"))
  )
    return imagePath;

  return `${BASE_URL}/${imagePath.replace(/^\//, "")}`;
};

/**
 * Total stock for a product across every variant / branch / batch.
 * Shared with the products page so the table, presets and filters
 * all read the same number.
 */
export const getProductStock = (product) => {
  if (!product) return 0;

  const variants = product.variants || [];
  if (variants.length > 0) {
    return variants.reduce((sum, variant) => {
      if (variant.stocks?.length > 0) {
        return (
          sum +
          variant.stocks.reduce(
            (stockSum, stock) => stockSum + parseFloat(stock.quantity || 0),
            0,
          )
        );
      }
      if (variant.batches?.length > 0) {
        return (
          sum +
          variant.batches.reduce(
            (batchSum, batch) => batchSum + parseFloat(batch.quantity || 0),
            0,
          )
        );
      }
      return sum + parseFloat(variant.stock_quantity || 0);
    }, 0);
  }

  return parseFloat(product.stock_quantity || 0);
};

const getVariantLabel = (variant, index) => {
  if (variant.name) return variant.name;
  if (variant.attribute_values?.length > 0) {
    return variant.attribute_values.map((attr) => attr.value).join(" / ");
  }
  return `Variant ${index + 1}`;
};

const getPriceSummary = (product) => {
  const variants = product.variants || [];
  const prices = variants
    .map((variant) => parseFloat(variant.price || 0))
    .filter((value) => Number.isFinite(value));
  const costs = variants
    .map((variant) => parseFloat(variant.cost_price || 0))
    .filter((value) => Number.isFinite(value));

  const minPrice = prices.length ? Math.min(...prices) : 0;
  const maxPrice = prices.length ? Math.max(...prices) : 0;
  const minCost = costs.length ? Math.min(...costs) : 0;
  const maxCost = costs.length ? Math.max(...costs) : 0;

  const margin =
    minPrice > 0 && maxCost > 0
      ? ((minPrice - maxCost) / minPrice) * 100
      : null;

  return {
    minPrice,
    maxPrice,
    minCost,
    maxCost,
    hasPrice: prices.length > 0,
    hasCost: costs.some((value) => value > 0),
    margin,
  };
};

// --- Reusable Components ---

const DataTableColumnHeader = ({
  column,
  title,
  className,
  align = "left",
}) => {
  const isRight = align === "right";
  const sorted = column.getIsSorted();

  if (!column.getCanSort()) {
    return (
      <div
        className={cn(
          "w-full text-[11px] font-medium uppercase tracking-wide text-muted-foreground",
          isRight ? "text-right" : "text-left",
          className,
        )}
      >
        {title}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex w-full items-center",
        isRight ? "justify-end" : "justify-start",
      )}
    >
      <button
        type="button"
        onClick={() => column.toggleSorting(sorted === "asc")}
        className={cn(
          "group/hdr -mx-1 inline-flex cursor-pointer items-center gap-1 rounded-md px-1 py-0.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground transition-colors hover:text-foreground",
          isRight && "flex-row-reverse",
          sorted && "text-foreground",
          className,
        )}
      >
        <span className="truncate">{title}</span>
        {sorted === "asc" ? (
          <ArrowUp className="h-3 w-3 shrink-0" />
        ) : sorted === "desc" ? (
          <ArrowDown className="h-3 w-3 shrink-0" />
        ) : (
          <ArrowUpDown className="h-3 w-3 shrink-0 opacity-0 transition-opacity group-hover/hdr:opacity-60" />
        )}
      </button>
    </div>
  );
};

const VariantPriceDropdown = ({ variants, field, formatCurrency }) => (
  <DropdownMenu>
    <DropdownMenuTrigger asChild>
      <Button
        variant="ghost"
        size="sm"
        onClick={(event) => event.stopPropagation()}
        className="h-7 gap-1 rounded-md border border-border/70 bg-muted/40 px-2 text-[11px] font-normal text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        Various
        <ChevronDown className="h-3 w-3 opacity-60" />
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" className="w-60 rounded-xl p-1.5">
      <DropdownMenuLabel className="px-2 py-1 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
        Variant pricing
      </DropdownMenuLabel>
      {variants.map((variant, index) => (
        <DropdownMenuItem
          key={variant.id || index}
          className="flex items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-xs"
        >
          <span className="max-w-[120px] truncate text-muted-foreground">
            {getVariantLabel(variant, index)}
          </span>
          <span className="tabular-nums font-medium text-foreground">
            {formatCurrency(parseFloat(variant[field] || 0))}
          </span>
        </DropdownMenuItem>
      ))}
    </DropdownMenuContent>
  </DropdownMenu>
);

/**
 * Optional per-variant price column (Cost / MRP / Wholesale).
 * Hidden by default — the combined Price column covers everyday use.
 */
const variantPriceColumn = ({ id, title, field, formatCurrency }) => ({
  id,
  size: 120,
  minSize: 100,
  accessorFn: (row) => {
    const variants = row.variants || [];
    return variants.length ? parseFloat(variants[0][field] || 0) : 0;
  },
  header: ({ column }) => (
    <DataTableColumnHeader column={column} title={title} align="right" />
  ),
  cell: ({ row }) => {
    const variants = row.original.variants || [];
    if (variants.length === 0) {
      return <div className="text-right text-muted-foreground">—</div>;
    }
    if (variants.length === 1) {
      return (
        <div className="text-right text-[13px] tabular-nums text-muted-foreground">
          {formatCurrency(parseFloat(variants[0][field] || 0))}
        </div>
      );
    }
    return (
      <div className="flex justify-end">
        <VariantPriceDropdown
          variants={variants}
          field={field}
          formatCurrency={formatCurrency}
        />
      </div>
    );
  },
});

// --- Column Definition ---

export const getProductColumns = ({
  onDelete,
  onToggleStatus,
  onEdit,
  onDuplicate,
  onPrintBarcode,
  onViewVariants,
  canEdit = false,
  canDelete = false,
  canToggleStatus = false,
  canViewCost = true,
  showImages = true,
  formatCurrency,
}) => [
  {
    accessorKey: "searchText",
    header: () => null,
    cell: () => null,
    // Search is applied to the full catalog before paging (see product-management),
    // so the table's own filter must stay a no-op to avoid filtering page-only data.
    filterFn: () => true,
    enableSorting: false,
    enableHiding: false,
  },
  {
    id: "select",
    size: 40,
    minSize: 40,
    maxSize: 40,
    enableResizing: false,
    header: ({ table }) => (
      <div className="flex items-center justify-center">
        <Checkbox
          checked={
            table.getIsAllPageRowsSelected() ||
            (table.getIsSomePageRowsSelected() && "indeterminate")
          }
          onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
          aria-label="Select all"
          className="cursor-pointer"
        />
      </div>
    ),
    cell: ({ row }) => (
      <div className="flex items-center justify-center">
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          aria-label="Select row"
          className="cursor-pointer"
        />
      </div>
    ),
    enableSorting: false,
    enableHiding: false,
  },
  {
    accessorKey: "name",
    size: 280,
    minSize: 220,
    enableHiding: false,
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Product" />
    ),
    cell: ({ row }) => {
      const product = row.original;
      const imageUrl = getPrimaryImage(product);
      const variants = product.variants || [];
      const displaySku =
        product.sku || variants[0]?.sku || product.code || null;

      const copySku = (event) => {
        event.stopPropagation();
        navigator.clipboard.writeText(displaySku);
        toast.success(`SKU ${displaySku} copied`);
      };

      return (
        <div className="flex w-full min-w-0 items-center gap-2.5 py-0.5">
          {showImages && (
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                onViewVariants?.(product);
              }}
              className="shrink-0 cursor-pointer"
              aria-label={`View ${product.name}`}
            >
              <div className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-lg border border-border/70 bg-muted/40">
                {imageUrl ? (
                  <img
                    src={imageUrl}
                    alt={product.name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="text-[11px] font-semibold text-muted-foreground">
                    {getInitials(product.name)}
                  </span>
                )}
              </div>
            </button>
          )}

          <div className="flex min-w-0 flex-col">
            <div className="flex min-w-0 items-center gap-1.5">
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  onViewVariants?.(product);
                }}
                className="block max-w-full cursor-pointer truncate text-left text-[13px] font-medium text-foreground transition-colors hover:text-emerald-600 dark:hover:text-emerald-400"
                title={product.name}
              >
                {product.name}
              </button>

              {canEdit && (
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    onEdit?.(product);
                  }}
                  className="shrink-0 cursor-pointer rounded p-0.5 text-muted-foreground opacity-0 transition-opacity hover:bg-muted hover:text-foreground group-hover/row:opacity-100"
                  title="Quick edit"
                >
                  <Edit3 className="h-3 w-3" />
                </button>
              )}
            </div>

            <div className="mt-0.5 flex min-w-0 items-center gap-1.5 text-[11px] text-muted-foreground">
              {displaySku ? (
                <button
                  type="button"
                  onClick={copySku}
                  className="inline-flex min-w-0 cursor-pointer items-center gap-1 truncate rounded font-mono transition-colors hover:text-foreground"
                  title="Copy SKU"
                >
                  <span className="truncate">{displaySku}</span>
                  <Copy className="h-2.5 w-2.5 shrink-0 opacity-0 transition-opacity group-hover/row:opacity-60" />
                </button>
              ) : (
                <span className="italic opacity-70">No SKU</span>
              )}

              {variants.length > 1 && (
                <>
                  <span className="text-border">·</span>
                  <span className="shrink-0">{variants.length} variants</span>
                </>
              )}
            </div>
          </div>
        </div>
      );
    },
  },
  {
    id: "category",
    size: 130,
    minSize: 110,
    accessorFn: (row) => row.main_category?.name || "",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Category" />
    ),
    cell: ({ row }) => {
      const mainCat = row.original.main_category?.name;
      const subCat = row.original.sub_category?.name;

      if (!mainCat && !subCat) {
        return (
          <span className="text-xs text-muted-foreground">Uncategorized</span>
        );
      }

      return (
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-xs text-foreground">
            {mainCat || "General"}
          </span>
          {subCat && (
            <span className="truncate text-[11px] text-muted-foreground">
              {subCat}
            </span>
          )}
        </div>
      );
    },
  },
  {
    id: "stock",
    size: 110,
    minSize: 90,
    accessorFn: (row) => getProductStock(row),
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Stock" align="right" />
    ),
    cell: ({ row }) => {
      const product = row.original;
      const total = getProductStock(product);
      const threshold = getLowStockThreshold(product.low_stock_threshold);
      const isOut = total <= 0;
      const isLow = !isOut && total <= threshold;
      const unit = product.unit?.name || "units";

      return (
        <div className="flex w-full min-w-0 items-center justify-end gap-1.5">
          <span
            className={cn(
              "shrink-0 text-[13px] tabular-nums",
              isOut
                ? "font-medium text-rose-600 dark:text-rose-400"
                : isLow
                  ? "font-medium text-amber-600 dark:text-amber-400"
                  : "text-foreground",
            )}
          >
            {total.toLocaleString()}
          </span>
          <span
            className="min-w-0 truncate text-[11px] text-muted-foreground"
            title={unit}
          >
            {unit}
          </span>
        </div>
      );
    },
  },
  {
    id: "price",
    size: 190,
    minSize: 170,
    accessorFn: (row) => {
      const variants = row.variants || [];
      if (!variants.length) return 0;
      return Math.min(
        ...variants.map((variant) => parseFloat(variant.price || 0)),
      );
    },
    header: ({ column }) => (
      <DataTableColumnHeader
        column={column}
        title="Selling Price"
        align="right"
      />
    ),
    cell: ({ row }) => {
      const product = row.original;
      const variants = product.variants || [];
      const {
        minPrice,
        maxPrice,
        minCost,
        maxCost,
        hasPrice,
        hasCost,
        margin,
      } = getPriceSummary(product);

      if (!hasPrice) {
        return <div className="text-right text-muted-foreground">—</div>;
      }

      const priceLabel =
        minPrice === maxPrice
          ? formatCurrency(minPrice)
          : `${formatCurrency(minPrice)} – ${formatCurrency(maxPrice)}`;
      const costLabel =
        minCost === maxCost
          ? formatCurrency(minCost)
          : `${formatCurrency(minCost)} – ${formatCurrency(maxCost)}`;

      return (
        <div className="flex w-full min-w-0 flex-col items-end gap-0.5">
          {variants.length > 1 ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  title={priceLabel}
                  className="group/price inline-flex max-w-full cursor-pointer items-center gap-1 text-[13px] font-medium tabular-nums text-foreground"
                >
                  <span className="truncate">{priceLabel}</span>
                  <ChevronDown className="h-3 w-3 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover/price:opacity-100" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className="w-64 rounded-xl p-1.5"
              >
                <DropdownMenuLabel className="px-2 py-1 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                  Variant pricing
                </DropdownMenuLabel>
                {variants.map((variant, index) => (
                  <DropdownMenuItem
                    key={variant.id || index}
                    className="flex items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-xs"
                  >
                    <span className="max-w-[120px] truncate text-muted-foreground">
                      {getVariantLabel(variant, index)}
                    </span>
                    <span className="tabular-nums font-medium text-foreground">
                      {formatCurrency(parseFloat(variant.price || 0))}
                    </span>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <span
              className="max-w-full truncate text-[13px] font-medium tabular-nums text-foreground"
              title={priceLabel}
            >
              {priceLabel}
            </span>
          )}

          {canViewCost && hasCost && (
            <span
              className="max-w-full truncate text-[11px] tabular-nums text-muted-foreground"
              title={`Cost ${costLabel}`}
            >
              Cost {costLabel}
              {margin !== null && margin > 0 && (
                <span className="ml-1 text-emerald-600/80 dark:text-emerald-400/80">
                  · {margin.toFixed(0)}%
                </span>
              )}
            </span>
          )}
        </div>
      );
    },
  },
  ...(canViewCost
    ? [
        variantPriceColumn({
          id: "cost_price",
          title: "Cost Price",
          field: "cost_price",
          formatCurrency,
        }),
      ]
    : []),
  variantPriceColumn({
    id: "mrp_price",
    title: "MRP Price",
    field: "mrp_price",
    formatCurrency,
  }),
  variantPriceColumn({
    id: "wholesale_price",
    title: "Wholesale",
    field: "wholesale_price",
    formatCurrency,
  }),
  {
    id: "sku",
    size: 130,
    minSize: 90,
    accessorFn: (row) =>
      row.variants
        ?.map((variant) => variant.sku)
        .filter(Boolean)
        .join(", ") ||
      row.sku ||
      "-",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="SKU" />
    ),
    cell: ({ row }) => (
      <span className="block max-w-[120px] truncate font-mono text-xs text-foreground">
        {row.getValue("sku")}
      </span>
    ),
  },
  {
    id: "barcode",
    size: 140,
    minSize: 100,
    accessorFn: (row) =>
      row.variants
        ?.map((variant) => variant.barcode)
        .filter(Boolean)
        .join(", ") ||
      row.barcode ||
      "-",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Barcode / PLU" />
    ),
    cell: ({ row }) => (
      <span className="block max-w-[120px] truncate font-mono text-xs text-foreground">
        {row.getValue("barcode")}
      </span>
    ),
  },
  {
    id: "brand",
    size: 130,
    minSize: 90,
    accessorFn: (row) => row.brand?.name || "",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Brand" />
    ),
    cell: ({ row }) => (
      <span className="block max-w-[120px] truncate text-xs text-foreground">
        {row.original.brand?.name ?? "—"}
      </span>
    ),
  },
  {
    id: "unit",
    size: 90,
    minSize: 70,
    accessorFn: (row) => row.unit?.name || "Piece",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Unit" />
    ),
    cell: ({ row }) => (
      <span className="text-xs text-muted-foreground">
        {row.original.unit?.name ?? "Piece"}
      </span>
    ),
  },
  {
    id: "batch_number",
    size: 130,
    minSize: 90,
    accessorFn: (row) => row.variants?.[0]?.batches?.[0]?.batch_number || "",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Batch" />
    ),
    cell: ({ row }) => {
      const variants = row.original.variants || [];
      const getBatch = (variant) => variant.batches?.[0]?.batch_number || "—";

      if (variants.length === 0) {
        return <span className="text-muted-foreground">—</span>;
      }
      if (variants.length === 1) {
        return (
          <span className="font-mono text-xs text-foreground">
            {getBatch(variants[0])}
          </span>
        );
      }

      return (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              onClick={(event) => event.stopPropagation()}
              className="h-7 rounded-md border border-border/70 bg-muted/40 px-2 text-[11px] font-normal text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              View batches
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-52 rounded-xl p-1.5">
            {variants.map((variant, index) => (
              <DropdownMenuItem
                key={variant.id || index}
                className="flex items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-xs"
              >
                <span className="max-w-[100px] truncate text-muted-foreground">
                  {getVariantLabel(variant, index)}
                </span>
                <span className="font-mono font-medium text-foreground">
                  {getBatch(variant)}
                </span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      );
    },
  },
  {
    id: "expiry_date",
    size: 130,
    minSize: 90,
    accessorFn: (row) => row.variants?.[0]?.batches?.[0]?.expiry_date || "",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Expiry" />
    ),
    cell: ({ row }) => {
      const variants = row.original.variants || [];
      const getExpiry = (variant) =>
        variant.batches?.[0]?.expiry_date
          ? format(new Date(variant.batches[0].expiry_date), "dd MMM yyyy")
          : null;

      if (variants.length === 0) {
        return <span className="text-muted-foreground">—</span>;
      }
      if (variants.length === 1) {
        const expiry = getExpiry(variants[0]);
        return (
          <span
            className={cn(
              "text-xs",
              expiry
                ? "font-medium text-amber-700 dark:text-amber-400"
                : "text-muted-foreground",
            )}
          >
            {expiry || "Not applicable"}
          </span>
        );
      }

      return (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              onClick={(event) => event.stopPropagation()}
              className="h-7 rounded-md border border-border/70 bg-muted/40 px-2 text-[11px] font-normal text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              Expiry dates
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-52 rounded-xl p-1.5">
            {variants.map((variant, index) => (
              <DropdownMenuItem
                key={variant.id || index}
                className="flex items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-xs"
              >
                <span className="max-w-[100px] truncate text-muted-foreground">
                  {getVariantLabel(variant, index)}
                </span>
                <span className="font-medium text-amber-700 dark:text-amber-400">
                  {getExpiry(variant) || "—"}
                </span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      );
    },
  },
  {
    id: "status",
    size: 90,
    minSize: 80,
    accessorKey: "is_active",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Status" />
    ),
    cell: ({ row }) => {
      const isActive = Boolean(row.original.is_active);
      return (
        <Badge
          variant={isActive ? "success" : "slate"}
          className="h-5 px-2 py-0 text-[11px] font-semibold shadow-none"
        >
          {isActive ? "Active" : "Draft"}
        </Badge>
      );
    },
  },
  {
    id: "actions",
    size: 56,
    minSize: 56,
    maxSize: 56,
    enableResizing: false,
    enableHiding: false,
    header: () => null,
    cell: ({ row }) => {
      const product = row.original;
      if (!canEdit && !canDelete && !canToggleStatus) return null;

      return (
        <div className="flex justify-end">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                className="h-7 w-7 cursor-pointer rounded-md p-0 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <MoreHorizontal className="h-4 w-4" />
                <span className="sr-only">Open menu</span>
              </Button>
            </DropdownMenuTrigger>

            <DropdownMenuContent
              align="end"
              className="w-48 rounded-xl p-1 shadow-xl"
            >
              {canEdit && (
                <DropdownMenuItem
                  onClick={() => onEdit(product)}
                  className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  <span>Edit product</span>
                </DropdownMenuItem>
              )}

              {canEdit && onDuplicate && (
                <DropdownMenuItem
                  onClick={() => onDuplicate(product)}
                  className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>Duplicate</span>
                </DropdownMenuItem>
              )}

              {onPrintBarcode && (
                <DropdownMenuItem
                  onClick={() => onPrintBarcode(product)}
                  disabled={!product.variants || product.variants.length === 0}
                  className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>Print barcode</span>
                </DropdownMenuItem>
              )}

              <DropdownMenuSeparator className="my-1" />

              {canToggleStatus && (
                <DropdownMenuItem
                  className={cn(
                    "flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5",
                    !product.is_active &&
                      "text-emerald-600 dark:text-emerald-400 focus:text-emerald-600",
                  )}
                  onClick={() => onToggleStatus(product)}
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>{product.is_active ? "Deactivate" : "Activate"}</span>
                </DropdownMenuItem>
              )}

              {canDelete && (
                <DropdownMenuItem
                  className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-red-600 focus:bg-red-50 focus:text-red-700 dark:focus:bg-red-950/50"
                  onClick={() => onDelete(product.id)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span className="text-xs font-medium">Delete</span>
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      );
    },
  },
];
