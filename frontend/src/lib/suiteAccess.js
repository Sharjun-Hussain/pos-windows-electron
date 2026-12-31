import { canUse } from "./planAccess";

/**
 * Central Suite Access & Entitlement Helper
 *
 * Professional 2-layer access check:
 * Layer 1: Admin Flag Override (e.g. business.crm_enabled === false explicitly blocks it)
 * Layer 2: Plan Entitlements (e.g. Enterprise gets all, Professional includes CRM/HRM/Accounting, or explicit feature keys)
 */

export function checkSuiteAccess(suiteId, business, session, capabilities) {
  // 1. Core ERP Operations is always included for every tenant
  if (suiteId === "erp") {
    return { hasAccess: true, reason: "core" };
  }

  // Our own company runs the platform, so it always has its own CRM. Its
  // customers' CRMs stay separate because all CRM data belongs to one company.
  if (
    suiteId === "crm" &&
    (business?.is_master || session?.user?.organization?.is_master)
  ) {
    return { hasAccess: true, reason: "platform_owner" };
  }

  // New plans: the server already worked out what the customer has.
  const suiteModules = {
    crm: "crm_suite",
    hrm: "hrm_suite",
    accounting: "accounting_basic",
  };
  if (capabilities?.access && suiteModules[suiteId]) {
    const hasAccess = canUse(capabilities, suiteModules[suiteId]);
    return { hasAccess, reason: hasAccess ? "granted" : "not_subscribed" };
  }

  // 2. Enterprise tier automatically unlocks all suites
  const tier =
    business?.subscription_tier ||
    session?.user?.organization?.subscription_tier;
  if (tier === "Enterprise") {
    return { hasAccess: true, reason: "tier_enterprise" };
  }

  const planFeatures = Array.isArray(business?.plan?.features)
    ? business.plan.features
    : Array.isArray(session?.user?.organization?.plan?.features)
      ? session.user.organization.plan.features
      : [];

  const hasFeature = (key) =>
    planFeatures.includes(key) || planFeatures.includes("all_features");

  // --- SALES CRM ---
  if (suiteId === "crm") {
    // Explicit admin override kill-switch
    if (business?.crm_enabled === false) {
      return { hasAccess: false, reason: "admin_disabled" };
    }
    // Granted if admin explicitly enabled or plan/tier includes crm
    const hasAccess =
      Boolean(business?.crm_enabled) ||
      tier === "Professional" ||
      hasFeature("crm_suite");

    return { hasAccess, reason: hasAccess ? "granted" : "not_subscribed" };
  }

  // --- HRM & PEOPLE ---
  if (suiteId === "hrm") {
    if (business?.hrm_enabled === false) {
      return { hasAccess: false, reason: "admin_disabled" };
    }
    const hasAccess =
      Boolean(business?.hrm_enabled) ||
      tier === "Professional" ||
      hasFeature("hrm_suite") ||
      hasFeature("staff_management");

    return { hasAccess, reason: hasAccess ? "granted" : "not_subscribed" };
  }

  // --- FINANCE & ACCOUNTING ---
  if (suiteId === "accounting") {
    if (business?.accounting_enabled === false) {
      return { hasAccess: false, reason: "admin_disabled" };
    }
    // Accounting is standard on Professional+ or with accounting_basic feature
    const hasAccess =
      business?.accounting_enabled !== false &&
      (tier === "Professional" ||
        hasFeature("accounting_basic") ||
        hasFeature("accounting_advanced"));

    return { hasAccess, reason: hasAccess ? "granted" : "not_subscribed" };
  }

  return { hasAccess: true, reason: "default" };
}
