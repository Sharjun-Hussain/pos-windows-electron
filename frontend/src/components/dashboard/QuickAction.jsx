"use client";

import {
  ShoppingCart,
  TrendingUp,
  WifiOff,
  FileText,
  Package,
  Users,
  BarChart3,
  PieChart,
  Barcode,
  CreditCard,
  Settings,
  Banknote,
  Smartphone,
  ChefHat,
  Map,
  Box,
  SlidersHorizontal,
  Target,
  PackageCheck,
  Hammer,
  Wallet,
  History,
} from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { canOpen, canUse } from "@/lib/planAccess";
import { cn } from "@/lib/utils";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { usePermission } from "@/hooks/use-permission";
import { useTranslation } from "@/hooks/useTranslation";
import { PERMISSIONS } from "@/lib/permissions";

const quickActions = [
  {
    id: "pos",
    name: "Point of Sale",
    icon: ShoppingCart,
    description: "New Sale",
    href: "/pos",
    color: "blue",
  },
  {
    id: "invoice-builder",
    name: "Invoice Builder",
    icon: FileText,
    description: "Create Invoices",
    href: "/invoice-builder",
    color: "slate",
  },
  {
    id: "sales",
    name: "Sales",
    icon: TrendingUp,
    description: "View History",
    href: "/sales",
    color: "indigo",
  },
  {
    id: "inventory",
    name: "Items",
    icon: Package,
    description: "Manage Stock",
    href: "/products",
    color: "emerald",
  },
  {
    id: "inventory-insights",
    name: "Inventory Insights",
    icon: Box,
    description: "Stock & Analytics",
    href: "/inventory-insights",
    color: "cyan",
  },
  {
    id: "reports",
    name: "Reports",
    icon: BarChart3,
    description: "View Insights",
    href: "/reports",
    color: "amber",
  },
  {
    id: "crm",
    name: "Pipeline CRM",
    icon: Target,
    description: "Deals & Funnel",
    href: "/crm/deals",
    color: "violet",
  },
  {
    id: "financial-reports",
    name: "Financial Report",
    icon: PieChart,
    description: "Profit & Loss",
    href: "/accounting/reports",
    color: "rose",
  },
  {
    id: "expenses",
    name: "Expenses",
    icon: Banknote,
    description: "Manage Costs",
    href: "/expenses",
    color: "rose",
  },

  {
    id: "purchase",
    name: "Purchase Orders",
    icon: CreditCard,
    description: "Create Order",
    href: "/purchase/purchase-orders",
    color: "violet",
  },
  {
    id: "grn",
    name: "Direct GRN",
    icon: FileText,
    description: "Receive Stock",
    href: "/purchase/grn/direct",
    color: "orange",
  },

  {
    id: "stock",
    name: "Stock Adjustment",
    icon: SlidersHorizontal,
    description: "Audit & Adjust",
    href: "/inventory/stock",
    color: "cyan",
  },
  {
    id: "barcodes",
    name: "Barcodes",
    icon: Barcode,
    description: "Print Labels",
    href: "/barcode",
    color: "slate",
  },
  {
    id: "settings",
    name: "Settings",
    icon: Settings,
    description: "App Config",
    href: "/settings",
    color: "gray",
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
    color: "blue",
  },
  {
    id: "gold_purchase",
    name: "Gold Purchase",
    icon: PackageCheck,
    description: "Record Old Gold",
    href: "/gold/purchases",
    color: "emerald",
  },
  {
    id: "gold_melt",
    name: "Melting (Urukku)",
    icon: Hammer,
    description: "Melt & Kalivu",
    href: "/gold/melts",
    color: "orange",
  },
  {
    id: "gold_rates",
    name: "Gold Rates",
    icon: Banknote,
    description: "Daily Rate Lock",
    href: "/gold/rates",
    color: "amber",
  },
  {
    id: "gold_credit",
    name: "Gold Credit",
    icon: Wallet,
    description: "Loans & Installments",
    href: "/gold/credit",
    color: "violet",
  },
  {
    id: "gold_ledger",
    name: "Gold Ledger",
    icon: History,
    description: "Vault Movements",
    href: "/gold/ledger",
    color: "cyan",
  },
  {
    id: "reports",
    name: "Reports",
    icon: BarChart3,
    description: "View Insights",
    href: "/reports",
    color: "amber",
  },
  {
    id: "settings",
    name: "Settings",
    icon: Settings,
    description: "App Config",
    href: "/settings",
    color: "gray",
  },
];

const colorVariants = {
  blue: {
    iconBg: "bg-blue-100/80 dark:bg-blue-500/20",
    iconText: "text-blue-700 dark:text-blue-400",
    hoverBorder: "hover:border-blue-500 dark:hover:border-blue-400",
    hoverText: "group-hover:text-blue-700 dark:group-hover:text-blue-400",
  },
  indigo: {
    iconBg: "bg-indigo-100/80 dark:bg-indigo-500/20",
    iconText: "text-indigo-700 dark:text-indigo-400",
    hoverBorder: "hover:border-indigo-500 dark:hover:border-indigo-400",
    hoverText: "group-hover:text-indigo-700 dark:group-hover:text-indigo-400",
  },
  emerald: {
    iconBg: "bg-emerald-100/80 dark:bg-emerald-500/20",
    iconText: "text-emerald-700 dark:text-emerald-400",
    hoverBorder: "hover:border-emerald-500 dark:hover:border-emerald-400",
    hoverText: "group-hover:text-emerald-700 dark:group-hover:text-emerald-400",
  },
  amber: {
    iconBg: "bg-amber-100/80 dark:bg-amber-500/20",
    iconText: "text-amber-700 dark:text-amber-400",
    hoverBorder: "hover:border-amber-500 dark:hover:border-amber-400",
    hoverText: "group-hover:text-amber-700 dark:group-hover:text-amber-400",
  },
  rose: {
    iconBg: "bg-rose-100/80 dark:bg-rose-500/20",
    iconText: "text-rose-700 dark:text-rose-400",
    hoverBorder: "hover:border-rose-500 dark:hover:border-rose-400",
    hoverText: "group-hover:text-rose-700 dark:group-hover:text-rose-400",
  },
  violet: {
    iconBg: "bg-violet-100/80 dark:bg-violet-500/20",
    iconText: "text-violet-700 dark:text-violet-400",
    hoverBorder: "hover:border-violet-500 dark:hover:border-violet-400",
    hoverText: "group-hover:text-violet-700 dark:group-hover:text-violet-400",
  },
  orange: {
    iconBg: "bg-orange-100/80 dark:bg-orange-500/20",
    iconText: "text-orange-700 dark:text-orange-400",
    hoverBorder: "hover:border-orange-500 dark:hover:border-orange-400",
    hoverText: "group-hover:text-orange-700 dark:group-hover:text-orange-400",
  },
  cyan: {
    iconBg: "bg-cyan-100/80 dark:bg-cyan-500/20",
    iconText: "text-cyan-700 dark:text-cyan-400",
    hoverBorder: "hover:border-cyan-500 dark:hover:border-cyan-400",
    hoverText: "group-hover:text-cyan-700 dark:group-hover:text-cyan-400",
  },
  slate: {
    iconBg: "bg-slate-100/80 dark:bg-slate-500/20",
    iconText: "text-slate-700 dark:text-slate-400",
    hoverBorder: "hover:border-slate-500 dark:hover:border-slate-400",
    hoverText: "group-hover:text-slate-700 dark:group-hover:text-slate-400",
  },
  gray: {
    iconBg: "bg-gray-100/80 dark:bg-gray-500/20",
    iconText: "text-gray-700 dark:text-gray-400",
    hoverBorder: "hover:border-gray-500 dark:hover:border-gray-400",
    hoverText: "group-hover:text-gray-700 dark:group-hover:text-gray-400",
  },
};

export default function QuickActions({ isGold = false }) {
  const { business, pos, capabilities } = useAppSettings();
  const { hasPermission } = usePermission();
  const { t } = useTranslation();
  const isAccountingEnabled = canUse(
    capabilities,
    "accounting_advanced",
    business?.accounting_enabled !== false && business?.subscription_tier !== 'Essential',
  );
  const hasFinanceAccess = hasPermission('finance:view') || hasPermission('finance:manage');

  const isRestaurant = business?.business_type?.toLowerCase() === "restaurant";
  // Gold business type + module enabled + permission -> gold-only shortcuts
  // (the retail tiles are irrelevant for a gold shop).
  const showGoldActions = isGold && hasPermission(PERMISSIONS.GOLD_VIEW);

  let visibleActions = (showGoldActions ? goldActions : quickActions).filter(action => {
      // New plans: a tile shows when its page is in the plan.
      if (!canOpen(capabilities, action.href)) return false;
    // Hide POS & Inventory related actions if pos_enabled is false
    if (business?.pos_enabled === false) {
      const posRestricted = ['pos', 'sales', 'inventory', 'stock-management', 'purchase', 'grn', 'inventory-insights', 'barcodes'];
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
    if (isRestaurant && (action.id === "offline-sync" || action.id === "barcodes")) {
      return false;
    }
    return true;
  }).map(action => {
    if (action.id === "financial-reports") {
      // No accounting suite / no finance permission -> drop the tile.
      // The dedicated Expenses tile above covers finance entry points.
      if (isAccountingEnabled && hasFinanceAccess) {
        return action;
      }
      return null;
    }
    return action;
  }).filter(Boolean);

  // Inject Restaurant Actions after POS
  if (capabilities?.access || isRestaurant) {
    let restaurantActions = [
      {
        id: "dining",
        name: "Floor Plan",
        icon: Map,
        description: "Manage Tables",
        href: "/dining",
        color: "blue",
      },
      {
        id: "waiter",
        name: "Mobile Waiter",
        icon: Smartphone,
        description: "Take Orders",
        href: "/waiter",
        color: "emerald",
      },
      {
        id: "kitchen",
        name: "Kitchen KOT",
        icon: ChefHat,
        description: "Live Display",
        href: "/kitchen",
        color: "orange",
      }
    ];

    restaurantActions = restaurantActions.filter(action => {
      const prefKey = `showAction_${action.id}`;
      return (
        canOpen(capabilities, action.href) && !(pos && pos[prefKey] === false)
      );
    });

    // Find POS index
    const posIndex = visibleActions.findIndex(a => a.id === 'pos');
    visibleActions.splice(posIndex + 1, 0, ...restaurantActions);
  }

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
      {visibleActions.map((action) => (
        <Link
          key={action.id}
          id={`quick-${action.id}`}
          href={action.href}
          className={cn(
            "group relative flex flex-col items-start justify-start p-5 rounded-xl border border-border bg-card text-card-foreground shadow-xs transition-all duration-200 hover:shadow-md",
            colorVariants[action.color].hoverBorder
          )}
        >
            <div
              className={cn(
                "mb-4 p-3 rounded-xl transition-transform duration-200 group-hover:scale-105",
                colorVariants[action.color].iconBg,
                colorVariants[action.color].iconText
              )}
            >
              <action.icon className="w-7 h-7" strokeWidth={2.5} />
            </div>

            <div className="text-left w-full mt-auto">
              <span className={cn(
                "block text-lg font-bold text-foreground transition-colors duration-200",
                colorVariants[action.color].hoverText
              )}>
                {t(`quick_actions.${action.id}_name`) || action.name}
              </span>
              <span className="text-[15px] font-medium text-muted-foreground mt-1.5 block">
                {t(`quick_actions.${action.id}_desc`) || action.description}
              </span>
            </div>

            {action.soon && (
              <Badge className="absolute top-3 right-3 text-[10px] font-bold bg-emerald-50/80 text-emerald-600 border-none px-2 py-0.5 rounded-md">
                Soon
              </Badge>
            )}
          </Link>
        ))}
      </div>
  );
}