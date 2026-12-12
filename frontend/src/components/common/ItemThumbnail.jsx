"use client";

import { useState } from "react";
import { Package } from "lucide-react";
import { getImageUrl, cn } from "@/lib/utils";

/**
 * Reusable, resilient product thumbnail for order items, sales, returns, and POS sheets.
 * Automatically resolves stringified JSON image arrays, relative URLs, and provides
 * a clean fallback icon on missing or 404 image paths.
 */
export function ItemThumbnail({
  item,
  image,
  name,
  className = "w-11 h-11",
  iconClassName = "h-5 w-5",
}) {
  const [hasError, setHasError] = useState(false);
  const rawImage =
    image ||
    item?.product?.image ||
    item?.variant?.image ||
    item?.image;
  const imageUrl = getImageUrl(rawImage);
  const productName = name || item?.product?.name || item?.product_name || "Product";

  if (!imageUrl || hasError) {
    return (
      <div
        className={cn(
          "rounded-xl bg-gradient-to-br from-gray-100 to-gray-50 dark:from-[#2e3035] dark:to-[#25272c] border border-gray-200 dark:border-[#2a2b2e] flex items-center justify-center shrink-0 overflow-hidden shadow-2xs",
          className,
        )}
      >
        <Package className={cn("text-muted-foreground/40", iconClassName)} />
      </div>
    );
  }

  return (
    <div
      className={cn(
        "rounded-xl bg-gradient-to-br from-gray-100 to-gray-50 dark:from-[#2e3035] dark:to-[#25272c] border border-gray-200 dark:border-[#2a2b2e] flex items-center justify-center shrink-0 overflow-hidden p-0.5 shadow-2xs",
        className,
      )}
    >
      <img
        src={imageUrl}
        alt={productName}
        onError={() => setHasError(true)}
        className="w-full h-full object-contain rounded-lg"
      />
    </div>
  );
}

export default ItemThumbnail;
