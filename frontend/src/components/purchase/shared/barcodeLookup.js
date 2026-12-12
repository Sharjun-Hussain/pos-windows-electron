"use client";

/**
 * Shared server-side barcode lookup for GRN / Purchase-Order scanner flows.
 *
 * Local `products` lists (from `/products/active/list`) can be stale, so when a
 * scanned barcode has no local match we re-check `GET /products/barcode/:code`
 * before declaring the item "not found".
 *
 * Response shape (backend `getProductByBarcode`):
 *   { status: "success", data: { type: "variant" | "product", data, purchaseHistory } }
 *
 * Returns normalized flattened items compatible with both:
 *  - DirectGrnMainPage  ({ product_id, variant_id, name, parentProduct, ...variant })
 *  - purchase-order-form ({ productName, fullName, parentProduct, ...variant })
 */

/**
 * Flatten a `by-barcode` payload into generic list items.
 * @param {{ type: string, data: object }} payload
 * @returns {Array<object>}
 */
export function flattenBarcodePayload(payload) {
  if (!payload || !payload.data) return [];

  const buildVariantItem = (variant, parent) => {
    const p = parent || variant.product || {};
    const parentName = p.name || "";
    const variantLabel = variant.name || variant.sku || variant.barcode || "Default";
    const isSameName = variant.name && variant.name === parentName;
    const displayName =
      parentName && !isSameName && variantLabel !== "Default"
        ? `${parentName} - ${variantLabel}`
        : parentName || variant.name || variantLabel;

    return {
      ...variant,
      id: variant.id,
      product_id: p.id ?? variant.product_id ?? null,
      variant_id: variant.id ?? null,
      name: displayName,
      productName: parentName,
      fullName:
        parentName && variantLabel !== "Default" && !isSameName
          ? `${parentName} - ${variantLabel}`
          : parentName || displayName,
      parentProduct: Object.keys(p).length > 0 ? p : null,
    };
  };

  if (payload.type === "variant") {
    return [buildVariantItem(payload.data, payload.data.product)];
  }

  // type === "product" (product-level barcode match)
  const product = payload.data;
  if (Array.isArray(product.variants) && product.variants.length > 0) {
    return product.variants.map((v) => buildVariantItem(v, product));
  }
  return [
    {
      ...product,
      id: product.id,
      product_id: product.id,
      variant_id: null,
      name: product.name || "",
      productName: product.name || "",
      fullName: product.name || "",
      parentProduct: product,
    },
  ];
}

/**
 * Best-effort server lookup. Never throws — returns `notfound` on any failure
 * so callers can fall back to the "Product not found" dialog.
 *
 * @param {string} code
 * @param {string} token
 * @returns {Promise<{ kind: "single" | "multiple" | "notfound", items: Array<object> }>}
 */
export async function lookupBarcodeOnServer(code, token) {
  try {
    const trimmed = String(code || "").trim();
    if (!trimmed || !token) return { kind: "notfound", items: [] };

    const res = await fetch(
      `${process.env.NEXT_PUBLIC_API_BASE_URL}/products/barcode/${encodeURIComponent(trimmed)}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (!res.ok) return { kind: "notfound", items: [] };

    const json = await res.json().catch(() => null);
    if (!json || json.status !== "success" || !json.data) {
      return { kind: "notfound", items: [] };
    }

    const items = flattenBarcodePayload(json.data);
    if (items.length === 0) return { kind: "notfound", items: [] };
    if (items.length === 1) return { kind: "single", items };
    return { kind: "multiple", items };
  } catch {
    return { kind: "notfound", items: [] };
  }
}
