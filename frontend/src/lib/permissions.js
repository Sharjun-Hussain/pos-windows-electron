/**
 * Permission Constants
 *
 * Centralized permission definitions matching backend permission names.
 * Use these constants throughout the app for permission checks.
 */

// Access Management Permissions
export const PERMISSIONS = {
  // Role & Permission Management (Combined in this system)
  PERMISSION_VIEW: "role:view",
  PERMISSION_CREATE: "role:create",
  PERMISSION_EDIT: "role:edit",
  PERMISSION_UPDATE: "role:edit",
  PERMISSION_DELETE: "role:delete",

  // Role Management
  ROLE_VIEW: "role:view",
  ROLE_CREATE: "role:create",
  ROLE_EDIT: "role:edit",
  ROLE_UPDATE: "role:edit",
  ROLE_DELETE: "role:delete",

  // User Management
  USER_VIEW: "user:view",
  USER_CREATE: "user:create",
  USER_EDIT: "user:edit",
  USER_UPDATE: "user:edit",
  USER_DELETE: "user:delete",

  // Customer Management (backend: customers.js, distributors reuse customer:*)
  CUSTOMER_VIEW: "customer:view",
  CUSTOMER_CREATE: "customer:create",
  CUSTOMER_EDIT: "customer:edit",
  CUSTOMER_UPDATE: "customer:edit",
  CUSTOMER_DELETE: "customer:delete",

  // Employee Management (backend: employees.js — must use checkAnyPermission)
  EMPLOYEE_VIEW: "employee:view",
  EMPLOYEE_CREATE: "employee:create",
  EMPLOYEE_EDIT: "employee:edit",
  EMPLOYEE_UPDATE: "employee:edit",
  EMPLOYEE_DELETE: "employee:delete",

  // Branch Management
  BRANCH_VIEW: "branch:view",
  BRANCH_CREATE: "branch:create",
  BRANCH_EDIT: "branch:edit",
  BRANCH_UPDATE: "branch:edit",
  BRANCH_DELETE: "branch:delete",

  // Organization Management
  ORG_VIEW: "org:view",
  ORG_CREATE: "org:create",
  ORG_EDIT: "org:edit",
  ORG_UPDATE: "org:edit",
  ORG_DELETE: "org:delete",

  // Attribute Management
  ATTR_VIEW: "attr:view",
  ATTR_CREATE: "attr:create",
  ATTR_EDIT: "attr:edit",
  ATTR_DELETE: "attr:delete",

  // Unit Management
  UNIT_VIEW: "unit:view",
  UNIT_CREATE: "unit:create",
  UNIT_EDIT: "unit:edit",
  UNIT_DELETE: "unit:delete",
  UNIT_MANAGE: "unit:manage",

  // Container Management
  CONTAINER_VIEW: "container:view",
  CONTAINER_CREATE: "container:create",
  CONTAINER_EDIT: "container:edit",
  CONTAINER_DELETE: "container:delete",

  // Brand Management
  BRAND_VIEW: "brand:view",
  BRAND_CREATE: "brand:create",
  BRAND_EDIT: "brand:edit",
  BRAND_UPDATE: "brand:edit",
  BRAND_DELETE: "brand:delete",
  BRAND_MANAGE: "brand:manage",

  // Product Management
  PRODUCT_VIEW: "product:view",
  PRODUCT_CREATE: "product:create",
  PRODUCT_EDIT: "product:edit",
  PRODUCT_PRICE_EDIT: "product:price_edit",
  PRODUCT_UPDATE: "product:edit",
  PRODUCT_DELETE: "product:delete",
  PRODUCT_VARIANT_STATUS: "product:variant_status",

  // Product Variant
  VARIANT_VIEW: "product_variant:view",
  VARIANT_CREATE: "product_variant:create",
  VARIANT_EDIT: "product_variant:edit",
  VARIANT_UPDATE: "product_variant:edit",
  VARIANT_DELETE: "product_variant:delete",

  // Category Management
  CATEGORY_VIEW: "category:view",
  CATEGORY_CREATE: "category:create",
  CATEGORY_EDIT: "category:edit",
  CATEGORY_UPDATE: "category:edit",
  CATEGORY_DELETE: "category:delete",
  CATEGORY_MANAGE: "category:manage",
  CATEGORY_MANAGE_MAIN: "category:manage_main",
  CATEGORY_MANAGE_SUB: "category:manage_sub",

  // Supplier Management
  SUPPLIER_VIEW: "supplier:view",
  SUPPLIER_CREATE: "supplier:create",
  SUPPLIER_EDIT: "supplier:edit",
  SUPPLIER_UPDATE: "supplier:edit",
  SUPPLIER_DELETE: "supplier:delete",

  // Purchase Management
  PURCHASE_VIEW: "purchase:view",
  PURCHASE_CREATE: "purchase:create",
  PURCHASE_EDIT: "purchase:edit",
  PURCHASE_UPDATE: "purchase:edit",
  PURCHASE_DELETE: "purchase:delete",
  PURCHASE_RETURN_VIEW: "purchase_return:view",
  PURCHASE_RETURN_CREATE: "purchase_return:create",
  PURCHASE_RETURN_EDIT: "purchase_return:edit",
  PURCHASE_RETURN_DELETE: "purchase_return:delete",

  // Finance Management (account:/cheque: dedicated, finance:* is fallback — backend accepts either via checkAnyPermission)
  FINANCE_VIEW: "finance:view",
  FINANCE_MANAGE: "finance:manage",
  ACCOUNT_VIEW: "account:view",
  ACCOUNT_MANAGE: "account:manage",
  CHEQUE_VIEW: "cheque:view",
  CHEQUE_MANAGE: "cheque:manage",

  // Account Center Granular — mirrors migration 20261125000000-create-account-center-foundation.js
  JOURNAL_VIEW: "journal:view",
  JOURNAL_CREATE: "journal:create",
  JOURNAL_POST: "journal:post",
  JOURNAL_REVERSE: "journal:reverse",
  PAYMENT_VIEW: "payment:view",
  PAYMENT_CREATE: "payment:create",
  PAYMENT_ALLOCATE: "payment:allocate",
  PAYMENT_REVERSE: "payment:reverse",
  BILL_VIEW: "bill:view",
  BILL_MANAGE: "bill:manage",
  BANK_VIEW: "bank:view",
  BANK_MANAGE: "bank:manage",
  BANK_RECONCILE: "bank:reconcile",
  CURRENCY_VIEW: "currency:view",
  CURRENCY_MANAGE: "currency:manage",
  PERIOD_VIEW: "period:view",
  PERIOD_CLOSE: "period:close",
  TAX_VIEW: "tax:view",
  TAX_MANAGE: "tax:manage",

  // Expense Management
  EXPENSE_VIEW: "expense:view",
  EXPENSE_CREATE: "expense:create",
  EXPENSE_EDIT: "expense:edit",
  EXPENSE_UPDATE: "expense:edit",
  EXPENSE_DELETE: "expense:delete",
  EXPENSE_MANAGE: "expense:manage",

  // Sale Management (sale_return:* dedicated, sale:* is fallback — backend accepts either)
  SALE_VIEW: "sale:view",
  SALE_CREATE: "sale:create",
  SALE_EDIT: "sale:edit",
  SALE_UPDATE: "sale:edit",
  SALE_DELETE: "sale:delete",
  SALE_RETURN_VIEW: "sale_return:view",
  SALE_RETURN_CREATE: "sale_return:create",
  SALE_RETURN_EDIT: "sale_return:edit",
  SALE_RETURN_DELETE: "sale_return:delete",

  // Promotions / offers / coupons (mirrors migration 20261112000002)
  PROMOTION_VIEW: "promotion:view",
  PROMOTION_CREATE: "promotion:create",
  PROMOTION_EDIT: "promotion:edit",
  PROMOTION_UPDATE: "promotion:edit",
  PROMOTION_DELETE: "promotion:delete",
  PROMOTION_APPROVE: "promotion:approve",
  COUPON_MANAGE: "coupon:manage",
  SALE_DISCOUNT_OVERRIDE: "sale:discount:override",

  // Commercial B2B Pipeline (Dedicated permissions, sale:* is fallback)
  QUOTATION_VIEW: "quotation:view",
  QUOTATION_CREATE: "quotation:create",
  QUOTATION_EDIT: "quotation:edit",
  QUOTATION_UPDATE: "quotation:edit",
  QUOTATION_DELETE: "quotation:delete",
  QUOTATION_CONVERT: "quotation:convert",

  SALES_ORDER_VIEW: "sales_order:view",
  SALES_ORDER_CREATE: "sales_order:create",
  SALES_ORDER_EDIT: "sales_order:edit",
  SALES_ORDER_UPDATE: "sales_order:edit",
  SALES_ORDER_DELETE: "sales_order:delete",
  SALES_ORDER_INVOICE: "sales_order:invoice",

  DELIVERY_NOTE_VIEW: "delivery_note:view",
  DELIVERY_NOTE_CREATE: "delivery_note:create",
  DELIVERY_NOTE_EDIT: "delivery_note:edit",
  DELIVERY_NOTE_UPDATE: "delivery_note:edit",
  DELIVERY_NOTE_DELETE: "delivery_note:delete",
  DELIVERY_NOTE_DISPATCH: "delivery_note:dispatch",
  DELIVERY_NOTE_DELIVER: "delivery_note:deliver",
  DELIVERY_NOTE_INVOICE: "delivery_note:invoice",

  INVOICE_VIEW: "invoice:view",
  INVOICE_CREATE: "invoice:create",
  INVOICE_EDIT: "invoice:edit",
  INVOICE_UPDATE: "invoice:edit",
  INVOICE_DELETE: "invoice:delete",
  INVOICE_MANAGE: "invoice:manage",

  // POS & Shift
  POS_ACCESS: "pos:access",
  SHIFT_VIEW: "shift:view",
  SHIFT_CREATE: "shift:create",
  SHIFT_EDIT: "shift:edit",
  SHIFT_DELETE: "shift:delete",
  SHIFT_MANAGE: "shift:manage",

  // Report & System
  REPORT_VIEW: "report:view",
  REPORT_SALES: "report:sales",
  REPORT_INVENTORY: "report:inventory",
  REPORT_FINANCIAL: "report:financial",

  SETTINGS_MANAGE: "system:settings",
  SETTINGS_GENERAL: "settings:general:update",
  SETTINGS_BUSINESS: "settings:business:update",
  SETTINGS_POS: "settings:pos:update",
  SETTINGS_COMMUNICATION: "settings:communication:update",
  SETTINGS_IMPORT: "settings:import:update",
  SETTINGS_AI: "settings:ai:update",
  SETTINGS_HEALTH: "settings:health:update",
  SETTINGS_REPORT: "settings:report:update",
  SYSTEM_AUDIT_LOG: "system:audit_log",
  SYSTEM_MAINTENANCE: "system:maintenance",
  SYSTEM_SETTINGS: "system:settings",

  // Stock Management
  STOCK_VIEW: "stock:view",
  STOCK_CREATE: "stock:create",
  STOCK_EDIT: "stock:edit",
  STOCK_UPDATE: "stock:edit",
  STOCK_DELETE: "stock:delete",
  STOCK_TRANSFER: "stock:transfer",
  STOCK_ADJUST: "stock:adjust",

  // CRM & WhatsApp (crm:view/manage = god-mode, granular below for least-privilege)
  CRM_VIEW: "crm:view",
  CRM_MANAGE: "crm:manage",

  // CRM Granular — mirrors migration 20261004010000-seed-crm-granular-permissions.js
  CRM_LEADS_VIEW: "crm_leads:view",
  CRM_LEADS_CREATE: "crm_leads:create",
  CRM_LEADS_EDIT: "crm_leads:edit",
  CRM_LEADS_DELETE: "crm_leads:delete",
  CRM_LEADS_ASSIGN: "crm_leads:assign",
  CRM_LEADS_IMPORT: "crm_leads:import",
  CRM_LEADS_EXPORT: "crm_leads:export",
  CRM_DEALS_VIEW: "crm_deals:view",
  CRM_DEALS_CREATE: "crm_deals:create",
  CRM_DEALS_EDIT: "crm_deals:edit",
  CRM_DEALS_DELETE: "crm_deals:delete",
  CRM_CONTACTS_VIEW: "crm_contacts:view",
  CRM_CONTACTS_CREATE: "crm_contacts:create",
  CRM_CONTACTS_EDIT: "crm_contacts:edit",
  CRM_CONTACTS_DELETE: "crm_contacts:delete",
  CRM_CONTACTS_MERGE: "crm_contacts:merge",
  CRM_COMPANIES_VIEW: "crm_companies:view",
  CRM_COMPANIES_CREATE: "crm_companies:create",
  CRM_COMPANIES_EDIT: "crm_companies:edit",
  CRM_COMPANIES_DELETE: "crm_companies:delete",
  CRM_ACTIVITIES_VIEW: "crm_activities:view",
  CRM_ACTIVITIES_CREATE: "crm_activities:create",
  CRM_ACTIVITIES_EDIT: "crm_activities:edit",
  CRM_ACTIVITIES_DELETE: "crm_activities:delete",
  CRM_CAMPAIGNS_VIEW: "crm_campaigns:view",
  CRM_CAMPAIGNS_MANAGE: "crm_campaigns:manage",
  CRM_AUTOMATIONS_VIEW: "crm_automations:view",
  CRM_AUTOMATIONS_MANAGE: "crm_automations:manage",
  CRM_SEQUENCES_VIEW: "crm_sequences:view",
  CRM_SEQUENCES_MANAGE: "crm_sequences:manage",
  CRM_WEBFORMS_VIEW: "crm_webforms:view",
  CRM_WEBFORMS_MANAGE: "crm_webforms:manage",
  CRM_CHAT_VIEW: "crm_chat:view",
  CRM_CHAT_MANAGE: "crm_chat:manage",
  CRM_PROSPECTOR_VIEW: "crm_prospector:view",
  CRM_PROSPECTOR_MANAGE: "crm_prospector:manage",
  CRM_REPORTS_VIEW: "crm_reports:view",
  CRM_REPORTS_EXPORT: "crm_reports:export",
  CRM_SETTINGS_VIEW: "crm_settings:view",
  CRM_SETTINGS_MANAGE: "crm_settings:manage",
  CRM_TEAM_VIEW: "crm_team:view",
  CRM_TEAM_MANAGE: "crm_team:manage",
  CRM_INTEGRATIONS_VIEW: "crm_integrations:view",
  CRM_INTEGRATIONS_MANAGE: "crm_integrations:manage",
  CRM_TRASH_VIEW: "crm_trash:view",
  CRM_TRASH_RESTORE: "crm_trash:restore",

  // Backup Management
  BACKUP_MANUAL: "backup:manual",
  BACKUP_CONFIG: "backup:config",
  BACKUP_ADMIN: "backup:admin",

  // Production & Manufacturing
  PRODUCTION_VIEW: "production:view",
  PRODUCTION_CREATE: "production:create",
  PRODUCTION_EDIT: "production:edit",
  PRODUCTION_DELETE: "production:delete",
  PRODUCTION_MANAGE: "production:manage",

  // Project Management
  PROJECT_VIEW: "project:view",
  PROJECT_CREATE: "project:create",
  PROJECT_EDIT: "project:edit",
  PROJECT_DELETE: "project:delete",
  PROJECT_MANAGE: "project:manage",
  BOQ_MANAGE: "boq:manage",
  LABOUR_MANAGE: "labour:manage",
  DAILY_REPORT_MANAGE: "daily_report:manage",

  // Subscription Plan Management (master org only — backend also enforces isMaster)
  PLAN_VIEW: "plan:view",
  PLAN_CREATE: "plan:create",
  PLAN_EDIT: "plan:edit",
  PLAN_DELETE: "plan:delete",

  // Shopify Integration
  SHOPIFY_VIEW: "shopify:view",
  SHOPIFY_CONFIGURE: "shopify:configure",
  SHOPIFY_SYNC: "shopify:sync",
  SHOPIFY_DELETE: "shopify:delete",
  SHOPIFY_ORDERS_IMPORT: "shopify:orders:import",
};

// Permission groups for easier management
export const PERMISSION_GROUPS = {
  ACCESS_MANAGEMENT: [
    PERMISSIONS.ROLE_VIEW,
    PERMISSIONS.ROLE_CREATE,
    PERMISSIONS.ROLE_EDIT,
    PERMISSIONS.ROLE_DELETE,
    PERMISSIONS.USER_VIEW,
    PERMISSIONS.USER_CREATE,
    PERMISSIONS.USER_EDIT,
    PERMISSIONS.USER_DELETE,
  ],
  BRANCH_MANAGEMENT: [
    PERMISSIONS.BRANCH_VIEW,
    PERMISSIONS.BRANCH_CREATE,
    PERMISSIONS.BRANCH_EDIT,
    PERMISSIONS.BRANCH_DELETE,
  ],
  BRAND_MANAGEMENT: [
    PERMISSIONS.BRAND_VIEW,
    PERMISSIONS.BRAND_CREATE,
    PERMISSIONS.BRAND_EDIT,
    PERMISSIONS.BRAND_DELETE,
  ],
  PRODUCT_MANAGEMENT: [
    PERMISSIONS.PRODUCT_VIEW,
    PERMISSIONS.PRODUCT_CREATE,
    PERMISSIONS.PRODUCT_EDIT,
    PERMISSIONS.PRODUCT_DELETE,
  ],
  PROMOTION_MANAGEMENT: [
    PERMISSIONS.PROMOTION_VIEW,
    PERMISSIONS.PROMOTION_CREATE,
    PERMISSIONS.PROMOTION_EDIT,
    PERMISSIONS.PROMOTION_DELETE,
    PERMISSIONS.PROMOTION_APPROVE,
    PERMISSIONS.COUPON_MANAGE,
    PERMISSIONS.SALE_DISCOUNT_OVERRIDE,
  ],
  PURCHASE_MANAGEMENT: [
    PERMISSIONS.SUPPLIER_VIEW,
    PERMISSIONS.SUPPLIER_CREATE,
    PERMISSIONS.SUPPLIER_EDIT,
    PERMISSIONS.SUPPLIER_DELETE,
    PERMISSIONS.PURCHASE_VIEW,
    PERMISSIONS.PURCHASE_CREATE,
    PERMISSIONS.PURCHASE_EDIT,
    PERMISSIONS.PURCHASE_DELETE,
  ],
  SETTINGS: [
    PERMISSIONS.SETTINGS_GENERAL,
    PERMISSIONS.SETTINGS_BUSINESS,
    PERMISSIONS.SETTINGS_POS,
    PERMISSIONS.SETTINGS_COMMUNICATION,
    PERMISSIONS.SETTINGS_IMPORT,
    PERMISSIONS.SETTINGS_AI,
    PERMISSIONS.SETTINGS_HEALTH,
    PERMISSIONS.SETTINGS_REPORT,
    PERMISSIONS.BACKUP_MANUAL,
    PERMISSIONS.BACKUP_CONFIG,
  ],
  CRM_MANAGEMENT: [PERMISSIONS.CRM_VIEW, PERMISSIONS.CRM_MANAGE],
  CRM_LEADS: [
    PERMISSIONS.CRM_LEADS_VIEW,
    PERMISSIONS.CRM_LEADS_CREATE,
    PERMISSIONS.CRM_LEADS_EDIT,
    PERMISSIONS.CRM_LEADS_DELETE,
    PERMISSIONS.CRM_LEADS_ASSIGN,
    PERMISSIONS.CRM_LEADS_IMPORT,
    PERMISSIONS.CRM_LEADS_EXPORT,
  ],
  CRM_DEALS: [
    PERMISSIONS.CRM_DEALS_VIEW,
    PERMISSIONS.CRM_DEALS_CREATE,
    PERMISSIONS.CRM_DEALS_EDIT,
    PERMISSIONS.CRM_DEALS_DELETE,
  ],
  CRM_CONTACTS_COMPANIES: [
    PERMISSIONS.CRM_CONTACTS_VIEW,
    PERMISSIONS.CRM_CONTACTS_CREATE,
    PERMISSIONS.CRM_CONTACTS_EDIT,
    PERMISSIONS.CRM_CONTACTS_DELETE,
    PERMISSIONS.CRM_CONTACTS_MERGE,
    PERMISSIONS.CRM_COMPANIES_VIEW,
    PERMISSIONS.CRM_COMPANIES_CREATE,
    PERMISSIONS.CRM_COMPANIES_EDIT,
    PERMISSIONS.CRM_COMPANIES_DELETE,
  ],
  CRM_GROWTH: [
    PERMISSIONS.CRM_CAMPAIGNS_VIEW,
    PERMISSIONS.CRM_CAMPAIGNS_MANAGE,
    PERMISSIONS.CRM_AUTOMATIONS_VIEW,
    PERMISSIONS.CRM_AUTOMATIONS_MANAGE,
    PERMISSIONS.CRM_SEQUENCES_VIEW,
    PERMISSIONS.CRM_SEQUENCES_MANAGE,
    PERMISSIONS.CRM_WEBFORMS_VIEW,
    PERMISSIONS.CRM_WEBFORMS_MANAGE,
    PERMISSIONS.CRM_CHAT_VIEW,
    PERMISSIONS.CRM_CHAT_MANAGE,
    PERMISSIONS.CRM_PROSPECTOR_VIEW,
    PERMISSIONS.CRM_PROSPECTOR_MANAGE,
  ],
  CRM_ADMIN: [
    PERMISSIONS.CRM_REPORTS_VIEW,
    PERMISSIONS.CRM_REPORTS_EXPORT,
    PERMISSIONS.CRM_SETTINGS_VIEW,
    PERMISSIONS.CRM_SETTINGS_MANAGE,
    PERMISSIONS.CRM_TEAM_VIEW,
    PERMISSIONS.CRM_TEAM_MANAGE,
    PERMISSIONS.CRM_INTEGRATIONS_VIEW,
    PERMISSIONS.CRM_INTEGRATIONS_MANAGE,
    PERMISSIONS.CRM_TRASH_VIEW,
    PERMISSIONS.CRM_TRASH_RESTORE,
  ],
  CUSTOMER_MANAGEMENT: [
    PERMISSIONS.CUSTOMER_VIEW,
    PERMISSIONS.CUSTOMER_CREATE,
    PERMISSIONS.CUSTOMER_EDIT,
    PERMISSIONS.CUSTOMER_DELETE,
  ],
  EMPLOYEE_MANAGEMENT: [
    PERMISSIONS.EMPLOYEE_VIEW,
    PERMISSIONS.EMPLOYEE_CREATE,
    PERMISSIONS.EMPLOYEE_EDIT,
    PERMISSIONS.EMPLOYEE_DELETE,
  ],
  PLAN_MANAGEMENT: [
    PERMISSIONS.PLAN_VIEW,
    PERMISSIONS.PLAN_CREATE,
    PERMISSIONS.PLAN_EDIT,
    PERMISSIONS.PLAN_DELETE,
  ],
  PRODUCTION_MANAGEMENT: [
    PERMISSIONS.PRODUCTION_VIEW,
    PERMISSIONS.PRODUCTION_CREATE,
    PERMISSIONS.PRODUCTION_EDIT,
    PERMISSIONS.PRODUCTION_DELETE,
    PERMISSIONS.PRODUCTION_MANAGE,
  ],
  PROJECT_MANAGEMENT: [
    PERMISSIONS.PROJECT_VIEW,
    PERMISSIONS.PROJECT_CREATE,
    PERMISSIONS.PROJECT_EDIT,
    PERMISSIONS.PROJECT_DELETE,
    PERMISSIONS.PROJECT_MANAGE,
    PERMISSIONS.BOQ_MANAGE,
    PERMISSIONS.LABOUR_MANAGE,
    PERMISSIONS.DAILY_REPORT_MANAGE,
  ],
  SHOPIFY_MANAGEMENT: [
    PERMISSIONS.SHOPIFY_VIEW,
    PERMISSIONS.SHOPIFY_CONFIGURE,
    PERMISSIONS.SHOPIFY_SYNC,
    PERMISSIONS.SHOPIFY_DELETE,
    PERMISSIONS.SHOPIFY_ORDERS_IMPORT,
  ],
  ACCOUNT_CENTER: [
    PERMISSIONS.FINANCE_VIEW,
    PERMISSIONS.FINANCE_MANAGE,
    PERMISSIONS.ACCOUNT_VIEW,
    PERMISSIONS.ACCOUNT_MANAGE,
    PERMISSIONS.JOURNAL_VIEW,
    PERMISSIONS.JOURNAL_CREATE,
    PERMISSIONS.JOURNAL_POST,
    PERMISSIONS.JOURNAL_REVERSE,
    PERMISSIONS.PAYMENT_VIEW,
    PERMISSIONS.PAYMENT_CREATE,
    PERMISSIONS.PAYMENT_ALLOCATE,
    PERMISSIONS.PAYMENT_REVERSE,
    PERMISSIONS.INVOICE_VIEW,
    PERMISSIONS.INVOICE_MANAGE,
    PERMISSIONS.BILL_VIEW,
    PERMISSIONS.BILL_MANAGE,
    PERMISSIONS.BANK_VIEW,
    PERMISSIONS.BANK_MANAGE,
    PERMISSIONS.BANK_RECONCILE,
    PERMISSIONS.CURRENCY_VIEW,
    PERMISSIONS.CURRENCY_MANAGE,
    PERMISSIONS.PERIOD_VIEW,
    PERMISSIONS.PERIOD_CLOSE,
    PERMISSIONS.TAX_VIEW,
    PERMISSIONS.TAX_MANAGE,
  ],
};

/**
 * Helper function to generate CRUD permission names for a module
 * @param {string} moduleAlias - Alias of the module (e.g., "user", "product")
 * @returns {Object} Object with view, create, edit, delete permission names
 */
export function generateModulePermissions(moduleAlias) {
  return {
    VIEW: `${moduleAlias}:view`,
    CREATE: `${moduleAlias}:create`,
    EDIT: `${moduleAlias}:edit`,
    DELETE: `${moduleAlias}:delete`,
  };
}

/**
 * Module name aliases for use with permission hook shortcuts
 */
export const MODULES = {
  USER: "user",
  ROLE: "role",
  BRANCH: "branch",
  ORG: "org",
  BRAND: "brand",
  PRODUCT: "product",
  PRODUCT_VARIANT: "product_variant",
  CATEGORY: "category",
  SUPPLIER: "supplier",
  CUSTOMER: "customer",
  EMPLOYEE: "employee",
  PURCHASE: "purchase",
  PURCHASE_RETURN: "purchase_return",
  SALE: "sale",
  SALE_RETURN: "sale_return",
  PROMOTION: "promotion",
  COUPON: "coupon",
  EXPENSE: "expense",
  FINANCE: "finance",
  ACCOUNT: "account",
  CHEQUE: "cheque",
  JOURNAL: "journal",
  PAYMENT: "payment",
  BILL: "bill",
  BANK: "bank",
  CURRENCY: "currency",
  PERIOD: "period",
  TAX: "tax",
  UNIT: "unit",
  ATTR: "attr",
  CONTAINER: "container",
  CRM: "crm",
  PRODUCTION: "production",
  PROJECT: "project",
  PLAN: "plan",
  STOCK: "stock",
  SHIFT: "shift",
  SHOPIFY: "shopify",
};
