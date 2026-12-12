"use client";

import { Package, Warehouse, AlertCircle, SlidersHorizontal, MoreHorizontal, ArrowUpDown, ArrowUp, ArrowDown, Layers } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { getLowStockThreshold } from "@/lib/stock-threshold";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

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
          className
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
        isRight ? "justify-end" : "justify-start"
      )}
    >
      <button
        type="button"
        onClick={() => column.toggleSorting(sorted === "asc")}
        className={cn(
          "group/hdr -mx-1 inline-flex cursor-pointer items-center gap-1 rounded-md px-1 py-0.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground transition-colors hover:text-foreground",
          isRight && "flex-row-reverse",
          sorted && "text-foreground",
          className
        )}
      >
        <span className="truncate">{title}</span>
        {sorted === "asc" ? (
          <ArrowUp className="h-3 w-3 shrink-0" />
        ) : sorted === "desc" ? (
          <ArrowDown className="h-3 w-3 shrink-0" />
        ) : (
          <ArrowUpDown className="h-3 w-3 shrink-0 opacity-40 transition-opacity group-hover/hdr:opacity-100" />
        )}
      </button>
    </div>
  );
};

function getImageUrl(imageField) {
  if (!imageField) return null;
  
  let path = imageField;
  try {
    const images = typeof imageField === 'string' && imageField.startsWith('[') ? JSON.parse(imageField) : imageField;
    if (Array.isArray(images) && images.length > 0) {
      path = images[0];
    }
  } catch (e) {}

  if (typeof path === "string" && (path.startsWith("http") || path.startsWith("//"))) return path;
  
  if (typeof path === "string" && path.length > 0) {
    const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL?.replace("/api/v1", "");
    return `${baseUrl}/${encodeURI(path.replace(/\\/g, "/"))}`;
  }
  return null;
}

export const getStockColumns = ({ onAdjust, onViewBatches, hasEditPermission, globalThreshold }) => [
  {
    id: "select",
    header: ({ table }) => (
      <Checkbox
        checked={table.getIsAllPageRowsSelected() || (table.getIsSomePageRowsSelected() && "indeterminate")}
        onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
        aria-label="Select all"
        className="border-border/60 data-[state=checked]:bg-emerald-600 data-[state=checked]:border-emerald-600"
      />
    ),
    cell: ({ row }) => (
      <Checkbox
        checked={row.getIsSelected()}
        onCheckedChange={(value) => row.toggleSelected(!!value)}
        aria-label="Select row"
        onClick={(e) => e.stopPropagation()}
        className="border-border/60 data-[state=checked]:bg-emerald-600 data-[state=checked]:border-emerald-600"
      />
    ),
    enableSorting: false,
    enableHiding: false,
    size: 40,
    minSize: 40,
    maxSize: 40,
  },
  {
    accessorKey: "searchText",
    header: () => null,
    cell: () => null,
    enableSorting: false,
    enableHiding: false,
  },
  {
    accessorKey: "product",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Product & Variant" />
    ),
    cell: ({ row }) => {
      const stock = row.original;
      const resolvedImage = getImageUrl(stock.product?.image);
      const attributes = stock.variant?.attribute_values?.map(av => 
        `${av.attribute?.name}: ${av.value}`
      ).join(", ");

      return (
        <div className="flex items-center gap-3">
          <div className="size-9 rounded-lg bg-muted/50 flex items-center justify-center text-muted-foreground overflow-hidden border border-border/50 shrink-0">
            {resolvedImage ? (
              <img
                src={resolvedImage}
                className="w-full h-full object-cover"
                alt={stock.product?.name}
              />
            ) : (
              <Package className="h-4 w-4 opacity-40" />
            )}
          </div>
          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-2">
              <h4 className="font-semibold text-foreground text-xs leading-tight truncate">
                {stock.product?.name}
              </h4>
              {attributes && (
                <Badge
                  variant="outline"
                  className="text-[9px] h-4 font-normal bg-muted/50 text-muted-foreground border-border/60 px-1.5"
                >
                  {attributes}
                </Badge>
              )}
            </div>
            <div className="flex flex-col gap-0.5 mt-0.5">
              <div className="flex items-center gap-2">
                {stock.variant?.sku || stock.product?.code ? (
                  <p className="text-[10px] text-muted-foreground font-medium truncate">
                    SKU: {stock.variant?.sku || stock.product?.code}
                  </p>
                ) : null}
                
                {stock.variant?.barcode || stock.product?.barcode ? (
                  <>
                    {(stock.variant?.sku || stock.product?.code) ? <span className="text-[10px] text-muted-foreground/30">•</span> : null}
                    <p className="text-[10px] text-muted-foreground font-medium truncate">
                      Barcode: {stock.variant?.barcode || stock.product?.barcode}
                    </p>
                  </>
                ) : null}
              </div>

              {stock.variant?.name && stock.variant.name !== "Default" && stock.variant.name !== stock.product?.name && (
                <p className="text-[10px] text-muted-foreground font-medium truncate italic">
                  {stock.variant.name}
                </p>
              )}
            </div>
          </div>
        </div>
      );
    },
  },
  {
    accessorKey: "branch",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Branch" />
    ),
    cell: ({ row }) => {
      const stock = row.original;
      return (
        <div className="flex items-center gap-2">
          <Warehouse className="h-3.5 w-3.5 text-muted-foreground/70" />
          <span className="text-xs font-normal text-foreground/90">
            {stock.branch?.name}
          </span>
        </div>
      );
    },
  },
  {
    accessorKey: "batch_count",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Batches" />
    ),
    cell: ({ row }) => {
      const count = parseInt(row.original.batch_count || 0);
      return (
        <div className="flex items-center gap-2">
          <Layers className="h-3.5 w-3.5 text-muted-foreground/70" />
          <span className={cn(
            "text-xs font-medium tabular-nums",
            count > 0 ? "text-foreground/90" : "text-muted-foreground"
          )}>
            {count} {count === 1 ? "Batch" : "Batches"}
          </span>
        </div>
      );
    },
  },
  {
    accessorKey: "quantity",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Inventory" align="right" />
    ),
    cell: ({ row }) => {
      const stock = row.original;
      const qty = parseFloat(stock.quantity);
      const threshold = getLowStockThreshold(stock.variant?.low_stock_threshold, globalThreshold);
      return (
        <div className="flex flex-col items-end">
          <span
            className={cn(
              "text-xs font-semibold tabular-nums",
              qty <= 0
                ? "text-red-500"
                : qty <= threshold
                ? "text-amber-500"
                : "text-foreground/90"
            )}
          >
            {Number.isInteger(qty) ? qty : parseFloat(qty.toFixed(3))} {stock.product?.unit?.short_name || ''}
          </span>
          {qty <= 0 && (
            <span className="text-[9px] text-red-500 font-medium flex items-center gap-0.5">
              <AlertCircle className="h-2.5 w-2.5" /> Depleted
            </span>
          )}
        </div>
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
      const stock = row.original;

      if (!hasEditPermission) return null;

      return (
        <div className="flex justify-end pr-1">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-muted-foreground hover:text-foreground hover:bg-muted"
                onClick={(e) => e.stopPropagation()}
              >
                <MoreHorizontal className="h-4 w-4" />
                <span className="sr-only">Actions</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52 rounded-xl border-border/60 bg-background/95 backdrop-blur-xl shadow-xl p-1.5 animate-in slide-in-from-top-2 duration-200">
              <DropdownMenuItem
                onClick={(e) => {
                  e.stopPropagation();
                  onViewBatches(stock);
                }}
                className="cursor-pointer rounded-lg px-2.5 py-1.5 focus:bg-muted focus:text-foreground group transition-all text-xs"
              >
                <div className="flex items-center gap-2.5">
                  <Layers className="size-3.5 text-muted-foreground group-hover:text-foreground transition-colors" />
                  <span className="font-medium">View Batch Details</span>
                </div>
              </DropdownMenuItem>

              <DropdownMenuItem
                onClick={(e) => {
                  e.stopPropagation();
                  onAdjust(stock);
                }}
                className="cursor-pointer rounded-lg px-2.5 py-1.5 focus:bg-muted focus:text-foreground group transition-all text-xs"
              >
                <div className="flex items-center gap-2.5">
                  <SlidersHorizontal className="size-3.5 text-muted-foreground group-hover:text-foreground transition-colors" />
                  <span className="font-medium">Adjust Inventory</span>
                </div>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      );
    },
  },
];
