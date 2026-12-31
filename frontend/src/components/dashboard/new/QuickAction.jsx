"use client";

import {
  Banknote,
  BarChart3,
  Barcode,
  Box,
  ChefHat,
  CreditCard,
  FileText,
  Hammer,
  History,
  Map as MapIcon,
  Package,
  PackageCheck,
  PieChart,
  Settings,
  ShoppingCart,
  SlidersHorizontal,
  Smartphone,
  Target,
  TrendingUp,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { usePermission } from "@/hooks/use-permission";
import { useTranslation } from "@/hooks/useTranslation";
import { PERMISSIONS } from "@/lib/permissions";
import { canOpen, canUse } from "@/lib/planAccess";

const quickActions = [
  {
    id: "pos",
    name: "Point of Sale",
    icon: ShoppingCart,
    description: "New Sale",
    href: "/pos",
  },
  {
    id: "invoice-builder",
    name: "Invoice Builder",
    icon: FileText,
    description: "Create Invoices",
    href: "/invoice-builder",
  },
  {
    id: "sales",
    name: "Sales",
    icon: TrendingUp,
    description: "View History",
    href: "/sales",
  },
  {
    id: "inventory",
    name: "Items",
    icon: Package,
    description: "Manage Stock",
    href: "/products",
  },
  {
    id: "inventory-insights",
    name: "Inventory Insights",
    icon: Box,
    description: "Stock & Analytics",
    href: "/inventory-insights",
  },
  {
    id: "reports",
    name: "Reports",
    icon: BarChart3,
    description: "View Insights",
    href: "/reports",
  },
  {
    id: "crm",
    name: "Pipeline CRM",
    icon: Target,
    description: "Deals & Funnel",
    href: "/crm/deals",
  },
  {
    id: "financial-reports",
    name: "Financial Report",
    icon: PieChart,
    description: "Profit & Loss",
    href: "/accounting/reports",
  },
  {
    id: "expenses",
    name: "Expenses",
    icon: Banknote,
    description: "Manage Costs",
    href: "/expenses",
  },

  {
    id: "purchase",
    name: "Purchase Orders",
    icon: CreditCard,
    description: "Create Order",
    href: "/purchase/purchase-orders",
  },
  {
    id: "grn",
    name: "Direct GRN",
    icon: FileText,
    description: "Receive Stock",
    href: "/purchase/grn/direct",
  },

  {
    id: "stock",
    name: "Stock Adjustment",
    icon: SlidersHorizontal,
    description: "Audit & Adjust",
    href: "/inventory/stock",
  },
  {
    id: "barcodes",
    name: "Barcodes",
    icon: Barcode,
    description: "Print Labels",
    href: "/barcode",
  },
  {
    id: "settings",
    name: "Settings",
    icon: Settings,
    description: "App Config",
    href: "/settings",
  },
];

// Gold shop quick access — shown instead of the retail actions when the
// org's business type is gold (gated by DashboardPage's `isGold`).
const goldActions = [
  {
    id: "gold_sale",
    name: "Gold Sale",
    icon: ShoppingCart,
    description: "New Sale",
    href: "/gold/sales",
  },
  {
    id: "gold_purchase",
    name: "Gold Purchase",
    icon: PackageCheck,
    description: "Record Old Gold",
    href: "/gold/purchases",
  },
  {
    id: "gold_melt",
    name: "Melting (Urukku)",
    icon: Hammer,
    description: "Melt & Kalivu",
    href: "/gold/melts",
  },
  {
    id: "gold_rates",
    name: "Gold Rates",
    icon: Banknote,
    description: "Daily Rate Lock",
    href: "/gold/rates",
  },
  {
    id: "gold_credit",
    name: "Gold Credit",
    icon: Wallet,
    description: "Loans & Installments",
    href: "/gold/credit",
  },
  {
    id: "gold_ledger",
    name: "Gold Ledger",
    icon: History,
    description: "Vault Movements",
    href: "/gold/ledger",
  },
  {
    id: "reports",
    name: "Reports",
    icon: BarChart3,
    description: "View Insights",
    href: "/reports",
  },
  {
    id: "settings",
    name: "Settings",
    icon: Settings,
    description: "App Config",
    href: "/settings",
  },
];

// Everyday tasks first; the rest sit behind "Show all" and in the sidebar.
const VISIBLE_COUNT = 6;
const PRIORITY = ["pos", "sales", "inventory", "expenses", "grn", "reports"];
const rank = (action) => {
  const index = PRIORITY.indexOf(action.id);
  return index === -1 ? PRIORITY.length : index;
};
quickActions.sort((a, b) => rank(a) - rank(b));

export default function QuickActions({ isGold = false }) {
  const [expanded, setExpanded] = useState(false);
  const { business, pos, capabilities } = useAppSettings();
  const { hasPermission } = usePermission();
  const { t } = useTranslation();
  const isAccountingEnabled = canUse(
    capabilities,
    "accounting_advanced",

    business?.accounting_enabled !== false &&
      business?.subscription_tier !== "Essential",
  );
  const hasFinanceAccess =
    hasPermission("finance:view") || hasPermission("finance:manage");

  const isRestaurant = business?.business_type?.toLowerCase() === "restaurant";
  // Gold business type + module enabled + permission -> gold-only shortcuts
  // (the retail tiles are irrelevant for a gold shop).
  const showGoldActions = isGold && hasPermission(PERMISSIONS.GOLD_VIEW);

  const visibleActions = (showGoldActions ? goldActions : quickActions)
    .filter((action) => {
      // New plans: a tile shows when its page is in the plan.
      if (!canOpen(capabilities, action.href)) return false;
      // Hide POS & Inventory related actions if pos_enabled is false
      if (business?.pos_enabled === false) {
        const posRestricted = [
          "pos",
          "sales",
          "inventory",
          "stock-management",
          "purchase",
          "grn",
          "inventory-insights",
          "barcodes",
        ];
        if (posRestricted.includes(action.id)) {
          return false;
        }
      }

      if (
        action.id === "crm" &&
        !canUse(capabilities, "crm_suite", Boolean(business?.crm_enabled))
      ) {
        return false;
      }

      // New User Preference Filter (Dashboard Settings)
      // "Expenses" shares the "Financial / Expenses" toggle with the
      // Financial Report tile (there is no separate toggle for it).
      const prefKey =
        action.id === "expenses"
          ? "showAction_financial_reports"
          : `showAction_${action.id.replace(/-/g, "_")}`;
      if (pos && pos[prefKey] === false) {
        return false;
      }

      // Remove Offline Sync and Barcodes for Restaurant
      if (
        isRestaurant &&
        (action.id === "offline-sync" || action.id === "barcodes")
      ) {
        return false;
      }
      return true;
    })
    .map((action) => {
      if (action.id === "financial-reports") {
        // No accounting suite / no finance permission -> drop the tile.
        // The dedicated Expenses tile above covers finance entry points.
        if (isAccountingEnabled && hasFinanceAccess) {
          return action;
        }
        return null;
      }
      return action;
    })
    .filter(Boolean);

  // Inject Restaurant Actions after POS
  if (capabilities?.access || isRestaurant) {
    let restaurantActions = [
      {
        id: "dining",
        name: "Floor Plan",
        icon: MapIcon,
        description: "Manage Tables",
        href: "/dining",
      },
      {
        id: "waiter",
        name: "Mobile Waiter",
        icon: Smartphone,
        description: "Take Orders",
        href: "/waiter",
      },
      {
        id: "kitchen",
        name: "Kitchen KOT",
        icon: ChefHat,
        description: "Live Display",
        href: "/kitchen",
      },
    ];

    restaurantActions = restaurantActions.filter((action) => {
      const prefKey = `showAction_${action.id}`;
      return (
        canOpen(capabilities, action.href) && !(pos && pos[prefKey] === false)
      );
    });

    // Find POS index
    const posIndex = visibleActions.findIndex((a) => a.id === "pos");
    visibleActions.splice(posIndex + 1, 0, ...restaurantActions);
  }

  if (visibleActions.length === 0) return null;
  const shown = expanded
    ? visibleActions
    : visibleActions.slice(0, VISIBLE_COUNT);

  return (
    <section id="dashboard-quick-access">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-foreground">
          {t("dashboard.quick_access")}
        </h2>
        {visibleActions.length > VISIBLE_COUNT && (
          <button
            type="button"
            aria-expanded={expanded}
            onClick={() => setExpanded((prev) => !prev)}
            className="-mr-2 cursor-pointer rounded-md px-2 py-1.5 text-sm font-medium text-emerald-700 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-emerald-500 dark:text-emerald-400"
          >
            {expanded
              ? t("dashboard.show_less")
              : `${t("dashboard.show_all")} (${visibleActions.length})`}
          </button>
        )}
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {shown.map((action) => (
          <Link
            key={action.id}
            id={`quick-${action.id}`}
            href={action.href}
            title={t(`quick_actions.${action.id}_desc`, action.description)}
            className="flex min-h-12 items-center gap-2.5 rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium text-foreground outline-none transition-colors hover:border-emerald-600/50 hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-emerald-500"
          >
            <action.icon
              className="size-4.5 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
            <span className="min-w-0">
              {t(`quick_actions.${action.id}_name`, action.name)}
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
