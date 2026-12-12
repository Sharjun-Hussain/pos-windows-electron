/**
 * Unified Taxonomy Definitions & Helpers (Frontend)
 * Single source of truth for canonical industries and sales models across all UI screens.
 */

export const CANONICAL_INDUSTRIES = [
  { key: 'retail', label: 'Retail & General Store', defaultSalesModel: 'retail' },
  { key: 'grocery', label: 'Supermarket & Grocery', defaultSalesModel: 'retail' },
  { key: 'restaurant', label: 'Restaurant & F&B', defaultSalesModel: 'retail' },
  { key: 'apparel', label: 'Apparel & Fashion', defaultSalesModel: 'retail' },
  { key: 'pharmacy', label: 'Pharmacy & Healthcare', defaultSalesModel: 'retail' },
  { key: 'hardware', label: 'Hardware & Building Materials', defaultSalesModel: 'retail' },
  { key: 'bakery', label: 'Bakery & Confectionery', defaultSalesModel: 'retail' },
  { key: 'wholesale', label: 'Wholesale & Distribution', defaultSalesModel: 'wholesale' },
  { key: 'manufacturing', label: 'Manufacturing & Workshop', defaultSalesModel: 'wholesale' },
  { key: 'jewelry', label: 'Jewelry & Gemstones', defaultSalesModel: 'retail' },
  { key: 'beauty', label: 'Salon, Spa & Beauty', defaultSalesModel: 'retail' },
  { key: 'furniture', label: 'Furniture & Home', defaultSalesModel: 'retail' },
  { key: 'bar', label: 'Bar & Beverage', defaultSalesModel: 'retail' },
  // `features` mirrors backend/src/domain/seeds/industry-profiles.v1.json so the
  // static fallback matches the DB-backed taxonomy (used for feature-override UIs).
  { key: 'electronics', label: 'Electronics & Computers', defaultSalesModel: 'retail', features: ['serial_tracking', 'warranty'] },
  { key: 'automotive', label: 'Automotive & Spare Parts', defaultSalesModel: 'retail', features: ['serial_tracking'] },
  { key: 'bookstore', label: 'Bookstore & Stationery', defaultSalesModel: 'retail' },
  { key: 'services', label: 'Services & Repair', defaultSalesModel: 'service' },
  { key: 'other', label: 'Other Business', defaultSalesModel: 'retail' }
];

export const CANONICAL_SALES_MODELS = [
  { key: 'retail', label: 'Retailer (B2C Counter Sales)', desc: 'POS Counter Billing' },
  { key: 'wholesale', label: 'Wholesaler (B2B Distribution)', desc: 'Quotes, Orders, Deliveries, Invoices' },
  { key: 'hybrid', label: 'Hybrid (Retail Counter + Wholesale B2B)', desc: 'Both POS Counter and B2B Orders' },
  { key: 'service', label: 'Service Provider', desc: 'Invoices & Quotations without POS counter' }
];

/**
 * Normalizes legacy industry strings to a canonical key.
 * Allows existing tenants with strings like "Supermarket / Grocery", "Restaurant",
 * or "restaurant_nexus" to match cleanly in dropdowns.
 */
export function normalizeToCanonicalIndustry(val) {
  if (!val) return 'retail';
  const clean = String(val).toLowerCase().trim().replace(/&/g, 'and').replace(/[_\-\/]/g, ' ');

  if (clean.includes('supermarket') || clean.includes('grocery')) return 'grocery';
  if (clean.includes('restaurant') || clean.includes('cafe')) return 'restaurant';
  if (clean.includes('apparel') || clean.includes('textile') || clean.includes('clothing') || clean.includes('garment')) return 'apparel';
  if (clean.includes('pharmacy') || clean.includes('healthcare') || clean.includes('clinical')) return 'pharmacy';
  if (clean.includes('hardware') || clean.includes('building') || clean.includes('construction')) return 'hardware';
  if (clean.includes('bakery') || clean.includes('confectionery')) return 'bakery';
  if (clean.includes('wholesale') || clean.includes('distribution') || clean.includes('distributor')) return 'wholesale';
  if (clean.includes('manufacturing') || clean.includes('factory') || clean.includes('production')) return 'manufacturing';
  if (clean.includes('jewelry') || clean.includes('jewellery') || clean.includes('gemstone')) return 'jewelry';
  if (clean.includes('salon') || clean.includes('spa') || clean.includes('beauty') || clean.includes('cosmetic')) return 'beauty';
  if (clean.includes('furniture')) return 'furniture';
  if (clean.includes('bar') || clean.includes('beverage') || clean.includes('pub') || clean.includes('liquor')) return 'bar';
  if (clean.includes('electronic') || clean.includes('computer')) return 'electronics';
  if (clean.includes('automotive') || clean.includes('spare part') || clean.includes('vehicle')) return 'automotive';
  if (clean.includes('book') || clean.includes('stationery')) return 'bookstore';
  if (clean.includes('service') || clean.includes('repair')) return 'services';
  if (clean.includes('retail') || clean.includes('general')) return 'retail';

  // Check direct key match
  const match = CANONICAL_INDUSTRIES.find(i => i.key === val.toLowerCase());
  return match ? match.key : 'other';
}

/**
 * Normalizes legacy operation mode strings to a canonical sales model key.
 */
export function normalizeToCanonicalSalesModel(val) {
  if (!val) return 'retail';
  const clean = String(val).toLowerCase().trim();

  if (clean === 'wholesaler' || clean === 'wholesale' || clean === 'manufacturer') return 'wholesale';
  if (clean === 'hybrid') return 'hybrid';
  if (clean === 'service' || clean === 'services') return 'service';
  return 'retail';
}

