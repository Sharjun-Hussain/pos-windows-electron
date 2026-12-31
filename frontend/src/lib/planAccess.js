/**
 * What a customer on a new plan may see.
 *
 * The server sends `capabilities.access` ({ module: true | false }) for new
 * plans and null for old ones. Every menu and screen asks here, so they cannot
 * disagree. On old plans the answer is always the `before` value the screen
 * worked out by itself.
 *
 * PAGES says which modules open a page. The server has the same list for its
 * own addresses in backend/src/domain/routeModules.js.
 */

const COUNTER = ["pos_billing", "restaurant_pos", "manufacturing_pos"];
const SELLING = [...COUNTER, "b2b_sales"];

// The first line that matches wins, so a special case goes above the general
// one. A page that is not listed is open to everyone.
const PAGES = [
  ["/pos", [...COUNTER, "gold_trading"]],
  ["/customer-display", COUNTER],
  ["/waiter", ["waiter_app"]],
  ["/dining", ["floor_plan"]],
  ["/kitchen", ["kitchen_display"]],
  ["/modifiers", ["inventory_basic", "restaurant_pos"]],

  ["/sales/quotations", ["b2b_sales"]],
  ["/sales/orders", ["b2b_sales"]],
  ["/sales/deliveries", ["b2b_sales"]],
  ["/sales/invoices", ["b2b_sales"]],
  ["/invoice-builder", ["b2b_sales"]],
  ["/sales", SELLING],
  ["/promotions", ["promotions"]],
  ["/customers", [...SELLING, "gold_trading"]],

  ["/barcode", ["barcode_customization"]],
  ["/inventory/transfers", ["inventory_transfers"]],
  ["/inventory/stock", ["inventory_basic"]],
  ["/inventory-insights", ["reports_inventory"]],
  ["/products", ["inventory_basic"]],
  ["/variants", ["inventory_basic"]],
  ["/main-category", ["inventory_basic"]],
  ["/sub-category", ["inventory_basic"]],
  ["/brand", ["inventory_basic"]],
  ["/units", ["inventory_basic"]],
  ["/unit-measurement", ["inventory_basic"]],
  ["/containers", ["inventory_basic"]],
  ["/serials", ["serial_tracking"]],
  ["/warranty-types", ["warranty", "serial_tracking"]],
  ["/purchase", ["inventory_po"]],
  ["/distributors", ["distributor_management"]],

  ["/production/recipes", ["boms", "recipe_costing"]],
  ["/production/wastage", ["wastage"]],
  ["/production/orders", ["production_orders"]],
  ["/production/raw-materials", ["raw_materials"]],
  ["/production", ["inventory_raw_material"]],

  ["/gold/melts", ["gold_melting"]],
  ["/gold/credit", ["gold_credit"]],
  ["/gold", ["gold_trading"]],

  ["/accounting/journal?new=1", ["accounting_ledger_manual"]],
  ["/accounting/customer-ledgers", ["accounting_ledger_customer"]],
  ["/accounting/supplier-ledgers", ["accounting_ledger_supplier"]],
  ["/accounting/distributor-ledgers", ["distributor_management"]],
  ["/accounting/reports", ["accounting_advanced"]],
  ["/accounting", ["accounting_basic"]],
  ["/expenses", ["accounting_basic"]],
  ["/expense-categories", ["accounting_basic"]],
  ["/cheques", ["accounting_basic"]],

  ["/reports/finance/profit-loss", ["reports_advanced"]],
  ["/reports/finance", ["reports_advanced", "accounting_basic"]],
  ["/reports/sales/tax", ["accounting_tax", "reports_advanced"]],
  ["/reports/sales/advanced-sales", ["reports_advanced"]],
  ["/reports/sales/comparison", ["reports_advanced"]],
  ["/reports/sales/dining", ["restaurant_pos"]],
  ["/reports/stocks/insights", ["dashboard_kpi_live"]],
  ["/reports/stocks/transfer", ["reports_inventory"]],
  ["/reports/stocks/advanced-inventory", ["reports_advanced"]],
  ["/reports/stocks/advanced-transactions", ["reports_advanced"]],
  ["/reports/stocks/item-history", ["reports_advanced"]],
  ["/reports/stocks/movement-matrix", ["reports_advanced"]],
  ["/reports/stocks/stock-adjustments", ["reports_advanced"]],
  ["/reports/purchase/supplier-performance", ["dashboard_kpi_live"]],
  ["/reports/purchase", ["reports_inventory"]],
  ["/reports/customer/loyalty", ["loyalty"]],
  ["/reports/shifts", ["shift_management"]],
  ["/reports/manufacturing", ["inventory_raw_material"]],
  ["/reports", ["reports_basic"]],

  ["/crm/dashboards/overview", ["crm_suite"]],
  ["/crm/dashboards/tasks", ["crm_suite"]],
  ["/crm/dashboards/", ["crm_insights"]],
  ["/crm/insights", ["crm_insights"]],
  ["/crm/leads", ["crm_lead_capture"]],
  ["/crm/chat", ["crm_lead_capture"]],
  ["/crm/deals", ["crm_sales_pipeline"]],
  ["/crm/pipeline-settings", ["crm_sales_pipeline"]],
  ["/crm/products", ["crm_sales_pipeline"]],
  ["/crm/projects", ["project_management"]],
  ["/crm/campaigns", ["crm_marketing"]],
  ["/crm/sequences", ["crm_marketing"]],
  ["/crm/automations", ["crm_automation"]],
  ["/crm/assignment", ["crm_automation"]],
  ["/crm/tickets", ["crm_support"]],
  ["/crm/whatsapp", ["app:whatsapp"]],
  ["/crm", ["crm_suite"]],

  ["/hrm/attendance", ["hrm_attendance"]],
  ["/hrm/settings/sites", ["hrm_attendance"]],
  ["/hrm/leave", ["hrm_leave"]],
  ["/hrm/payroll", ["hrm_payroll"]],
  ["/hrm/salary-revision", ["hrm_payroll"]],
  ["/hrm/settlement", ["hrm_payroll"]],
  ["/hrm/recruitment", ["hrm_recruitment"]],
  ["/hrm/performance", ["hrm_performance"]],
  ["/hrm/training", ["hrm_performance"]],
  ["/hrm/assets", ["hrm_assets"]],
  ["/hrm/vehicles", ["hrm_assets"]],
  ["/hrm/accommodation", ["hrm_assets"]],
  ["/hrm/expenses", ["hrm_assets"]],
  ["/hrm/settings/expense-categories", ["hrm_assets"]],
  ["/hrm", ["hrm_suite"]],

  ["/projects", ["project_management"]],
  ["/apps/text-lk", ["app:sms"]],
  ["/integrations/shopify", ["app:shopify"]],
  ["/settings/shopify", ["app:shopify"]],
  ["/integrations/woocommerce", ["app:woocommerce"]],
  ["/integrations/daraz", ["app:daraz"]],
  ["/integrations/daraz-v2", ["app:daraz"]],
  ["/daraz", ["app:daraz"]],
  ["/integrations/custom-ecommerce", ["app:custom-ecommerce"]],
  ["/settings/custom-ecommerce", ["app:custom-ecommerce"]],
  ["/post-office", ["app:post-office"]],

  ["/audit-logs", ["audit_logs"]],
  ["/report-layout", ["invoice_customization"]],
  ["/branches/new", ["multi_location"]],
  ["/employees", ["staff_management", "hrm_suite"]],
];

const matches = (page, url) => {
  if (page.includes("?")) return url === page;
  const path = url.split(/[?#]/)[0];
  return page.endsWith("/")
    ? path.startsWith(page)
    : path === page || path.startsWith(`${page}/`);
};

/** The modules that open a page, or null when everyone may open it. */
export const modulesForPage = (url) =>
  PAGES.find(([page]) => matches(page, url || ""))?.[1] || null;

/** Does the customer have any of these modules? */
export const canUse = (capabilities, keys, before = true) => {
  const access = capabilities?.access;
  if (!access) return before;
  return [].concat(keys).some((key) => access[key] === true);
};

/** May the customer open this page? */
export const canOpen = (capabilities, url, before = true) => {
  if (!capabilities?.access) return before;
  const keys = modulesForPage(url);
  return !keys || canUse(capabilities, keys);
};
