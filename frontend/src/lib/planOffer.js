/**
 * Plans for the signup page. New plans come ready from the server
 * (GET /plans/offer), the same answer the website uses. Until a new plan is on
 * sale, the old plans are shown as before.
 *
 * Every card gets: id, name, description, monthly, annual (per month, paid
 * yearly), saving (%), onRequest, size, extra, tone, badge, points, trialDays.
 */
import axios from "axios";
import { limitText } from "@/lib/plans";

const OLD_PLANS = [
  {
    id: "essential-plan",
    name: "Essential",
    price_monthly: 15000,
    max_users: 2,
    max_branches: 1,
    trial_days: 14,
    description:
      "Ideal for single-store retail and small businesses getting started.",
    features: [
      "Sub-Second POS & Quick Billing",
      "Real-time Inventory & Stock Tracking",
      "Supplier Ledger & Accounts",
      "Basic Sales & Daily Cash Reports",
      "Shift & Cash Drawer Management",
    ],
  },
  {
    id: "professional-plan",
    name: "Professional",
    price_monthly: 30000,
    max_users: 5,
    max_branches: 3,
    trial_days: 14,
    popular: true,
    description:
      "Designed for growing multi-branch businesses & full financial control.",
    features: [
      "Everything in Essential",
      "Up to 3 Branches & Warehouses",
      "Up to 5 User Accounts with RBAC",
      "Full Accounting & Bank Reconciliation",
      "Inter-Branch Stock Transfers",
      "Customer Credit & AR Ledgers",
      "Live KPI Dashboard & Metrics",
    ],
  },
  {
    id: "enterprise-plan",
    name: "Enterprise",
    price_monthly: 50000,
    max_users: 15,
    max_branches: -1,
    trial_days: 14,
    description:
      "Complete ERP suite with unlimited locations & custom integrations.",
    features: [
      "Everything in Professional",
      "Unlimited Branches & Hubs",
      "Up to 15 User Accounts",
      "Multi-Channel E-Commerce Sync",
      "HRM & Biometric Payroll Add-on",
      "Custom Barcode Templates & API Access",
      "Priority 24/7 Dedicated Support",
    ],
  },
];

const OLD_COMPARE = [
  {
    title: "Commercial & Sales Channels",
    features: [
      { name: "Sub-Second Barcode POS Billing", essential: true, professional: true, enterprise: true },
      { name: "Offline Sync & Local Cache", essential: true, professional: true, enterprise: true },
      { name: "Multi-Terminal Receipt Printers & Cash Drawers", essential: true, professional: true, enterprise: true },
      { name: "Pipedrive-style Visual CRM (Leads & Deal Pipelines)", essential: false, professional: true, enterprise: true },
      { name: "Customer Quotations, Pro-Forma & Credit Notes", essential: false, professional: true, enterprise: true },
      { name: "Customer Credit Limits & Accounts Receivable (AR)", essential: false, professional: true, enterprise: true },
    ],
  },
  {
    title: "Supply Chain, Inventory & Distribution",
    features: [
      { name: "Real-time Stock Control & Alerts", essential: true, professional: true, enterprise: true },
      { name: "Purchase Orders (PO) & Goods Received Notes (GRN)", essential: true, professional: true, enterprise: true },
      { name: "Inter-Branch Stock Transfers & In-Transit Tracking", essential: false, professional: true, enterprise: true },
      { name: "Batch & Expiry Date Management (FEFO)", essential: false, professional: true, enterprise: true },
      { name: "Van Sales, Driver Dispatch & Delivery Notes", essential: false, professional: false, enterprise: true },
      { name: "Central Hub Multi-Warehouse Routing", essential: false, professional: false, enterprise: true },
    ],
  },
  {
    title: "Manufacturing & Assembly",
    features: [
      { name: "Multi-Level Bill of Materials (BOM) Recipes", essential: false, professional: false, enterprise: true },
      { name: "Work In Progress (WIP) & Production Orders", essential: false, professional: false, enterprise: true },
      { name: "Raw Material Batch Costing & Wastage Tracking", essential: false, professional: false, enterprise: true },
    ],
  },
  {
    title: "Apps, Messaging & Sri Lankan Integrations",
    features: [
      { name: "SMS Gateway Integration (Sri Lankan Telcos: Dialog, Mobitel, etc.)", essential: false, professional: "Basic SMS", enterprise: "Branded SMS Sender" },
      { name: "WhatsApp Business API (Receipts, Invoices & Alerts)", essential: false, professional: "Standard", enterprise: "Automated Triggers" },
      { name: "Shopify & WooCommerce Real-Time Product & Order Sync", essential: false, professional: "1 Store Sync", enterprise: "Multi-Store E-Comm" },
      { name: "Payment Gateway Integration (IPG / Payment Links)", essential: false, professional: true, enterprise: true },
      { name: "Custom REST APIs & Webhooks for External Apps", essential: false, professional: false, enterprise: true },
    ],
  },
  {
    title: "Finance & Human Capital (HRM)",
    features: [
      { name: "Supplier Ledgers & Accounts Payable (AP)", essential: true, professional: true, enterprise: true },
      { name: "Double-Entry General Ledger & Automated Journals", essential: false, professional: true, enterprise: true },
      { name: "P&L Balance Sheet & Bank Account Reconciliation", essential: false, professional: true, enterprise: true },
      { name: "HRM & Attendance Logging", essential: false, professional: "Basic Shifts", enterprise: "Biometric Integration" },
      { name: "Salary Payroll Calculation (EPF / ETF Compliance)", essential: false, professional: false, enterprise: true },
    ],
  },
  {
    title: "Capacity, Governance & Support",
    features: [
      { name: "Staff User Accounts with Granular Roles", essential: "2 Users", professional: "5 Users", enterprise: "15 Users" },
      { name: "Physical Stores / Branches / Hubs", essential: "1 Branch", professional: "3 Branches", enterprise: "Unlimited Locations" },
      { name: "Support & SLA", essential: "Standard Online", professional: "Priority Support", enterprise: "Dedicated Account Manager" },
    ],
  },
];

const OLD_POINTS = {
  start: ["Sub-Second POS & Quick Billing", "Live Inventory & Stock Alerts", "Supplier Accounts & Payables"],
  featured: ["Pipedrive-style Visual CRM", "General Ledger & AR Aging", "Basic Apps & Sri Lankan SMS"],
  top: ["HRM & Biometric Payroll", "Manufacturing BOM & Delivery Notes", "Advanced Apps, WhatsApp & Shopify"],
};
const OLD_ORDER = { essential: 1, professional: 2, enterprise: 3 };

export const formatLkr = (amount) =>
  `LKR ${Math.round(amount).toLocaleString("en-US")}`;

/** Old plans: known by name, 20% off a year. */
export function oldCards(list) {
  const rank = (p) => OLD_ORDER[(p.name || "").toLowerCase()] || 99;
  return [...list]
    .sort((a, b) => rank(a) - rank(b))
    .map((plan) => {
      const known = OLD_PLANS.find(
        (p) => p.name.toLowerCase() === (plan.name || "").toLowerCase(),
      );
      const monthly = Number(plan.price_monthly) || known?.price_monthly || 0;
      const name = (plan.name || "").toLowerCase();
      const tone =
        name === "professional"
          ? "featured"
          : name.includes("enterprise")
            ? "top"
            : "start";
      const users = plan.max_users ?? known?.max_users ?? 5;
      const branches = plan.max_branches ?? known?.max_branches ?? 1;
      return {
        id: plan.id,
        name: plan.name,
        description: known?.description || plan.description || "",
        monthly,
        annual: Math.round(monthly * 0.8),
        saving: 20,
        onRequest: false,
        size: `${users} Users • ${limitText(branches, "Branch", "Branches")}`,
        extra: "",
        tone,
        badge: { featured: "Popular", top: "Scale" }[tone] || null,
        points: OLD_POINTS[tone],
        trialDays: Number(plan.trial_days) || 14,
      };
    });
}

const limit = (n, one, many) => limitText(n ?? -1, one, many);

/** New plans: everything is taken from the server. */
export function newCards(offer) {
  const middle =
    offer.plans.length > 2 ? Math.floor((offer.plans.length - 1) / 2) : -1;
  return offer.plans.map((plan, i) => {
    const yearly = plan.price_yearly == null ? null : plan.price_yearly / 12;
    const monthly = plan.price_monthly ?? yearly;
    const annual = yearly ?? monthly;
    const more = (kind, unit) => {
      const addon = plan.addons.find((a) => a.kind === kind);
      return addon?.price_monthly > 0
        ? `${formatLkr(addon.price_monthly)} per extra ${unit}`
        : null;
    };
    const tone =
      i === middle ? "featured" : plan.price_on_request ? "top" : "start";
    return {
      id: plan.id,
      name: plan.name,
      description: plan.description || "",
      monthly,
      annual: annual === null ? null : Math.round(annual),
      saving: monthly
        ? Math.max(0, Math.round((1 - annual / monthly) * 100))
        : 0,
      onRequest: plan.price_on_request,
      size: `${limit(plan.max_users, "User", "Users")} • ${limit(plan.max_branches, "Branch", "Branches")}`,
      extra: [more("users", "user"), more("branches", "branch")]
        .filter(Boolean)
        .join(", "),
      tone,
      badge: tone === "featured" ? "Recommended" : null,
      points: [
        plan.includes_plan && `Everything in ${plan.includes_plan}`,
        ...plan.highlights,
      ]
        .filter(Boolean)
        .slice(0, 5),
      trialDays: plan.trial_days,
    };
  });
}

/** Comparison table: { columns, groups: [{ title, rows: [{ name, values }] }] } */
export const oldCompare = () => ({
  columns: ["Essential", "Professional", "Enterprise"],
  groups: OLD_COMPARE.map((group) => ({
    title: group.title,
    rows: group.features.map((f) => ({
      name: f.name,
      values: [f.essential, f.professional, f.enterprise],
    })),
  })),
});

export const newCompare = (offer) => ({
  columns: offer.plans.map((p) => p.name),
  groups: [
    {
      title: "Size",
      rows: [
        { name: "Users", values: offer.plans.map((p) => limit(p.max_users, "user", "users")) },
        { name: "Branches", values: offer.plans.map((p) => limit(p.max_branches, "branch", "branches")) },
      ],
    },
    ...offer.compare.map((group) => ({
      title: group.label,
      rows: group.modules.map((m) => ({
        name: m.label,
        values: offer.plans.map((p) => m.plans.includes(p.id)),
      })),
    })),
  ],
});

/** Highlighted plan, or the first one. */
export const defaultPlan = (cards) =>
  cards.find((p) => p.tone === "featured") || cards[0];

/** { live, cards, compare }. Throws when the server cannot be reached. */
export async function loadSignupPlans(apiBase) {
  try {
    const res = await axios.get(`${apiBase}/plans/offer`);
    const offer = res.data?.data;
    if (offer?.plans?.length)
      return { live: true, cards: newCards(offer), compare: newCompare(offer) };
  } catch (error) {
    // An older server does not know this address. Anything else is a real problem.
    if (![401, 403, 404].includes(error.response?.status)) throw error;
  }
  const res = await axios.get(`${apiBase}/plans/public?activeOnly=1`);
  const list = res.data?.data?.data || res.data?.data || [];
  const old = (Array.isArray(list) ? list : []).filter((p) => p.is_active !== false);
  return {
    live: false,
    cards: oldCards(old.length ? old : OLD_PLANS),
    compare: oldCompare(),
  };
}
