/**
 * Central product branding.
 *
 * CoDesk is the single product. Inzeedo is the company behind it.
 * Modules (POS, Inventory, Accounting, CRM, HR, Manufacturing, ...) are
 * features of CoDesk and must NOT be presented as separate products.
 *
 * Only the whole product may be referred to as "CoDesk ERP" — and only in
 * marketing, SEO, legal or product-description contexts. In the application
 * interface use "CoDesk" alone.
 *
 * Every value is read from NEXT_PUBLIC_* so it works in both server and client
 * components. Values are inlined by Next.js at build time — after changing
 * `.env` you must rebuild.
 *
 * Direct `process.env.NEXT_PUBLIC_X` references are required (no dynamic key
 * lookup) so the bundler can replace them.
 */

import defaultBrandLogo from "@/assets/logo.png";
import defaultBrandIcon from "@/assets/icon.png";
import defaultBrandLogoWhite from "@/assets/ERP_logo_white.png";
import defaultBrandSymbol from "@/assets/codesk-symbol.png";

const pick = (value, fallback) => {
  const clean = typeof value === "string" ? value.trim() : "";
  return clean || fallback;
};

// Resolve asset paths reliably across Vite dev (`http://localhost:5173/...`) and
// packaged Electron (`file:///.../frontend/index.html#/...`), even if a route or
// history update changes `window.location.pathname`.
const resolveAssetUrl = (assetPath) => {
  if (!assetPath || typeof assetPath !== "string") return assetPath;
  if (/^(data:|blob:|https?:)/i.test(assetPath)) return assetPath;
  if (typeof window !== "undefined" && window.location.protocol !== "file:") {
    return assetPath.startsWith("./")
      ? `/${assetPath.slice(2)}`
      : assetPath.startsWith("/")
        ? assetPath
        : `/${assetPath}`;
  }
  try {
    const bundleDir = new URL(".", import.meta.url);
    const frontendRoot = bundleDir.pathname.includes("/assets/")
      ? new URL("../", bundleDir)
      : bundleDir;
    return new URL(assetPath.replace(/^\.?\//, ""), frontendRoot).href;
  } catch {
    return assetPath;
  }
};

export const BRAND = Object.freeze({
  // Product identity — one product, many capabilities
  name: pick(process.env.NEXT_PUBLIC_BRAND_NAME, "CoDesk"),
  productName: pick(process.env.NEXT_PUBLIC_BRAND_PRODUCT_NAME, "CoDesk"),
  tagline: pick(
    process.env.NEXT_PUBLIC_BRAND_TAGLINE,
    "Your entire business, in one place.",
  ),

  // Company identity (not being renamed)
  companyName: pick(process.env.NEXT_PUBLIC_COMPANY_NAME, "Inzeedo"),
  companyLegalName: pick(
    process.env.NEXT_PUBLIC_COMPANY_LEGAL_NAME,
    "Inzeedo (PVT) Ltd",
  ),

  // Domain / contact (kept as-is until a new domain is live)
  domain: pick(process.env.NEXT_PUBLIC_BRAND_DOMAIN, "inzeedo.lk"),
  appUrl: pick(process.env.NEXT_PUBLIC_APP_URL, "https://pos.inzeedo.lk"),
  supportEmail: pick(
    process.env.NEXT_PUBLIC_SUPPORT_EMAIL,
    "info@inzeedo.lk",
  ),

  // Assets (Vite-bundled imports resolved against bundle root so dev server, HashRouter, and Electron file:// always work)
  logo: resolveAssetUrl(pick(process.env.NEXT_PUBLIC_BRAND_LOGO, defaultBrandLogo)),
  icon: resolveAssetUrl(pick(process.env.NEXT_PUBLIC_BRAND_ICON, defaultBrandIcon)),
  logoWhite: resolveAssetUrl(
    pick(process.env.NEXT_PUBLIC_BRAND_LOGO_WHITE, defaultBrandLogoWhite),
  ),
  // Symbol only (transparent), for small spots such as the sidebar
  symbol: resolveAssetUrl(
    pick(process.env.NEXT_PUBLIC_BRAND_SYMBOL, defaultBrandSymbol),
  ),
});

/**
 * Build a document title for an application page.
 *
 *   pageTitle("Products") -> "Products | CoDesk"
 *   pageTitle("Privacy Policy", BRAND.productName) -> "Privacy Policy | CoDesk ERP"
 *
 * Default to the product name alone (in-app). Pass BRAND.productName only for
 * marketing/SEO/legal pages that need to explain the product category.
 */
export const pageTitle = (page, suffix = BRAND.name) =>
  page ? `${page} | ${suffix}` : suffix;
