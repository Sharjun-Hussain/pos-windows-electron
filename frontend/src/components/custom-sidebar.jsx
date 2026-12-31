"use client";

import {
  Archive,
  ArrowLeftRight,
  Award,
  BadgePercent,
  Banknote,
  BarChart3,
  Barcode,
  Book,
  BookOpen,
  Boxes,
  Building,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  FileInput,
  FilePlus,
  FileText,
  FolderKanban,
  Frame,
  Gem,
  Globe,
  Hammer,
  History,
  Home,
  Layers,
  LayoutDashboard,
  Lock,
  LayoutGrid,
  Lightbulb,
  Menu,
  MessageCircle,
  MessageSquare,
  Monitor,
  Network,
  Origami,
  Package,
  PackageCheck,
  PieChart,
  QrCode,
  Receipt,
  RotateCcw,
  Ruler,
  Scale,
  Settings,
  Shapes,
  ShieldAlert,
  ShoppingCart,
  Sparkles,
  Store,
  Tag,
  Tags,
  Target,
  Ticket,
  Trash2,
  Truck,
  Undo,
  Undo2,
  UserCheck,
  UserCircle,
  UserCog,
  UserPlus,
  Users,
  Wallet,
  Wrench,
  X,
  Zap,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import React, { useEffect, useRef, useState } from "react";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import {
  DropdownMenu,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { BRAND } from "@/config/brand";
import { NEW_DASHBOARD_PATH } from "@/lib/dashboard-version";
import { customModule } from "@/lib/moduleOverrides";
import { canOpen, canUse } from "@/lib/planAccess";
import { usePermission } from "@/hooks/use-permission";
import { useTranslation } from "@/hooks/useTranslation";
import {
  AccountFace,
  AccountMenuContent,
} from "@/components/navigation/UserWorkspaceMenu";
import css from "@/components/navigation/sidebar.module.css";
import { usePageListStore } from "@/store/usePageListStore";
import { PERMISSIONS } from "@/lib/permissions";
import { cn, getImageUrl } from "@/lib/utils";
import { useGoldEnabled } from "@/components/gold/gold-api";

// One colour for "you are here", the same green as the main buttons.
const HERE = "bg-emerald-700 text-white";
const HERE_SOFT =
  "bg-emerald-600/10 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300";

/** "OPERATIONS" reads better as "Operations". */
const groupName = (name) =>
  name === name.toUpperCase()
    ? name.charAt(0) + name.slice(1).toLowerCase()
    : name;

export function CustomSidebar() {
  const currentPath = usePathname();
  // The new dashboard is the same "Dashboard" entry as `/`.
  const pathname = currentPath === NEW_DASHBOARD_PATH ? "/" : currentPath;
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: session } = useSession();
  const { hasPermission, hasAnyPermission } = usePermission();
  const { business, general, capabilities } = useAppSettings();
  // Backend goldAccess allows capability `gold_trading` OR the org's
  // `gold_shop` settings flag — the menu must match both, not just capability.
  const goldEnabled = useGoldEnabled(capabilities, {
    canView: hasPermission(PERMISSIONS.GOLD_VIEW),
  });
  const isV2 =
    capabilities?.mode === "v2" || business?.capability_mode === "v2";
  const { t } = useTranslation();
  const businessTypeLower = (
    business?.business_type ||
    session?.user?.organization?.business_type ||
    ""
  ).toLowerCase();
  const isGoldIndustry =
    capabilities?.industry?.key === "jewelry" ||
    businessTypeLower.includes("jewel") ||
    businessTypeLower.includes("gold");
  // Focused workspace for pure gold/jewelry orgs: hide duplicate retail
  // Inventory / Sales / Purchases trees while keeping Customers & Suppliers
  // accessible inside Gold Shop. Non-gold and hybrid/master orgs stay intact.
  const isGoldOnly = goldEnabled && isGoldIndustry && !business?.is_master;
  const isRestaurant = isV2
    ? Boolean(
        capabilities?.features?.restaurant_pos ||
          capabilities?.industry?.key === "restaurant",
      )
    : (
        business?.business_type ||
        session?.user?.organization?.business_type ||
        ""
      ).toLowerCase() === "restaurant";
  const isManufacturing = isV2
    ? Boolean(
        capabilities?.features?.manufacturing_pos ||
          capabilities?.features?.production_orders ||
          capabilities?.industry?.key === "manufacturing",
      )
    : (
        business?.business_type ||
        session?.user?.organization?.business_type ||
        ""
      ).toLowerCase() === "manufacturing";

  const sidebarMode = general?.interface?.sidebar || "fixed";
  const isCollapsed = sidebarMode === "collapsed";

  const [activeCategory, setActiveCategory] = useState(null);
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  const sidebarRef = useRef(null);

  const user = {
    name: session?.user?.name || "User",
    email: session?.user?.email || "user@example.com",
    avatar: session?.user?.image,
    organizationName:
      session?.user?.organization?.name || business?.name || BRAND.companyName,
    branchName: session?.user?.branches?.[0]?.name || "Main Branch",
  };


  // Industry menus. On a new plan the plan decides, so all of them are offered
  // to isModuleEnabled below, which drops the ones the customer does not have.
  const byPlan = Boolean(capabilities?.access);
  const kitchenMenus = byPlan || isRestaurant;
  const factoryMenus = byPlan || isManufacturing;

  const sidebarData = {
    primary: [
      {
        title: t("sidebar.dashboard"),
        url: "/",
        icon: LayoutDashboard,
        requiredPermission: null,
        moduleKey: "dashboard_kpi_live",
      },
      // Gold Shop — capability-enabled orgs AND settings-enabled orgs
      ...(goldEnabled
        ? [
            {
              title: "Gold Shop",
              url: "/gold",
              icon: Gem,
              requiredPermission: PERMISSIONS.GOLD_VIEW,
              items: [
                {
                  title: "POS",
                  url: "/pos",
                  icon: Monitor,
                  requiredPermission: PERMISSIONS.GOLD_MANAGE,
                  group: null,
                },
                {
                  title: "Gold Rates",
                  url: "/gold/rates",
                  icon: Banknote,
                  requiredPermission: PERMISSIONS.GOLD_VIEW,
                  group: null,
                },
                {
                  title: "Sales & Locks",
                  url: "/gold/sales",
                  icon: ShoppingCart,
                  requiredPermission: PERMISSIONS.GOLD_VIEW,
                  group: null,
                },
                {
                  title: "Purchases & Melt",
                  url: "/gold/purchases",
                  icon: PackageCheck,
                  requiredPermission: PERMISSIONS.GOLD_VIEW,
                  group: null,
                },
                {
                  title: "Gold Stock",
                  url: "/gold/stock",
                  icon: Boxes,
                  requiredPermission: PERMISSIONS.GOLD_VIEW,
                  group: null,
                },
                {
                  title: "Credit / Loans",
                  url: "/gold/credit",
                  icon: Wallet,
                  requiredPermission: PERMISSIONS.GOLD_VIEW,
                  group: null,
                },
                {
                  title: "Jobs & Repairs",
                  url: "/gold/jobs",
                  icon: Wrench,
                  requiredPermission: PERMISSIONS.GOLD_VIEW,
                  group: null,
                },
                {
                  title: "Gold Approvals",
                  url: "/gold/approvals",
                  icon: ClipboardList,
                  requiredPermission: PERMISSIONS.GOLD_VIEW,
                  group: null,
                },
                {
                  title: "Gold Reports",
                  url: "/gold/reports",
                  icon: BarChart3,
                  requiredPermission: PERMISSIONS.GOLD_VIEW,
                  group: null,
                },
                ...(isGoldOnly
                  ? [
                      {
                        title: t("sidebar.customers"),
                        url: "/customers",
                        icon: Users,
                        requiredPermission: PERMISSIONS.CUSTOMER_VIEW,
                        group: "Contacts",
                      },
                      {
                        title: t("sidebar.suppliers"),
                        url: "/purchase/suppliers",
                        icon: Truck,
                        requiredPermission: PERMISSIONS.SUPPLIER_VIEW,
                        group: "Contacts",
                      },
                    ]
                  : []),
              ],
            },
          ]
        : []),
      ...(!isGoldOnly
        ? [
            {
              title: t("sidebar.inventory"),
              url: "/products",
              icon: Boxes,
              requiredPermission: PERMISSIONS.PRODUCT_VIEW,
              moduleKey: "inventory_basic",
              items: [
          {
            title: t("sidebar.products"),
            url: "/products",
            icon: Package,
            requiredPermission: PERMISSIONS.PRODUCT_VIEW,
            moduleKey: "inventory_basic",
            group: null,
          },
          {
            title: t("sidebar.barcodes"),
            url: "/barcode",
            icon: Barcode,
            requiredPermission: PERMISSIONS.PRODUCT_VIEW,
            moduleKey: "barcode_customization",
            group: null,
          },
          {
            title: t("sidebar.main_categories"),
            url: "/main-category",
            icon: Tags,
            requiredPermission: PERMISSIONS.CATEGORY_VIEW,
            moduleKey: "inventory_basic",
            group: "CLASSIFICATION",
          },
          {
            title: t("sidebar.sub_categories"),
            url: "/sub-category",
            icon: Tag,
            requiredPermission: PERMISSIONS.CATEGORY_VIEW,
            moduleKey: "inventory_basic",
            group: "CLASSIFICATION",
          },
          {
            title: t("sidebar.brands"),
            url: "/brand",
            icon: Award,
            requiredPermission: PERMISSIONS.BRAND_VIEW,
            moduleKey: "inventory_basic",
            group: "CLASSIFICATION",
          },
          ...(kitchenMenus
            ? [
                {
                  title: "Modifiers & Add-ons",
                  url: "/modifiers",
                        planKey: "restaurant_pos",
                  icon: Layers,
                  requiredPermission: PERMISSIONS.PRODUCT_VIEW,
                  moduleKey: "inventory_basic",
                  group: "CLASSIFICATION",
                },
              ]
            : []),
          {
            title: t("sidebar.stock_management"),
            url: "/inventory/stock",
            icon: ClipboardList,
            requiredPermission: PERMISSIONS.STOCK_VIEW,
            moduleKey: "inventory_basic",
            group: "OPERATIONS",
          },
          {
            title: t("sidebar.stock_transfers"),
            url: "/inventory/transfers",
            icon: ArrowLeftRight,
            requiredPermission: PERMISSIONS.STOCK_VIEW,
            moduleKey: "inventory_transfers",
            group: "OPERATIONS",
          },
          // Serial / IMEI unit tracking — only for orgs with the feature enabled
          ...(capabilities?.features?.serial_tracking
            ? [
                {
                  title: "Serial / IMEI",
                  url: "/serials",
                  icon: QrCode,
                  requiredPermission: PERMISSIONS.PRODUCT_VIEW,
                  moduleKey: "inventory_basic",
                  group: "OPERATIONS",
                },
              ]
            : []),
          ...((capabilities?.features?.warranty || capabilities?.features?.serial_tracking)
            ? [
                {
                  title: "Warranty Types",
                  url: "/warranty-types",
                  icon: Tags,
                  requiredPermission: PERMISSIONS.PRODUCT_EDIT,
                  moduleKey: "inventory_basic",
                  group: "CONFIGURATION",
                },
              ]
            : []),
          {
            title: t("sidebar.base_units"),
            url: "/units",
            icon: Ruler,
            requiredPermission: PERMISSIONS.UNIT_VIEW,
            moduleKey: "inventory_basic",
            group: "CONFIGURATION",
          },
          {
            title: t("sidebar.measurements"),
            url: "/unit-measurement",
            icon: Scale,
            requiredPermission: PERMISSIONS.UNIT_VIEW,
            moduleKey: "inventory_basic",
            group: "CONFIGURATION",
          },
          {
            title: t("sidebar.inventory_containers"),
            url: "/containers",
            icon: Archive,
            requiredPermission: [
              PERMISSIONS.CONTAINER_VIEW,
              PERMISSIONS.UNIT_VIEW,
            ],
            moduleKey: "inventory_basic",
            group: "CONFIGURATION",
          },
        ],
      },
      // Manufacturing / Production Section — plan-gated via inventory_raw_material
      ...(factoryMenus || kitchenMenus
        ? [
            {
              title: t("sidebar.production") || "Production",
              url: "/production/orders",
              icon: Origami,
              requiredPermission: PERMISSIONS.PRODUCTION_VIEW,
              moduleKey: "inventory_raw_material",
              items: [
                {
                  title: t("sidebar.recipes") || "Recipes (BOM)",
                  url: "/production/recipes",
                  icon: FileText,
                  requiredPermission: PERMISSIONS.PRODUCTION_VIEW,
                  moduleKey: "inventory_raw_material",
                },
                ...(factoryMenus
                  ? [
                      {
                        title:
                          t("sidebar.production_orders") || "Production Orders",
                        url: "/production/orders",
                        icon: ClipboardList,
                        requiredPermission: PERMISSIONS.PRODUCTION_VIEW,
                        moduleKey: "inventory_raw_material",
                      },
                    ]
                  : []),
                ...(factoryMenus
                  ? [
                      {
                        title: t("sidebar.raw_materials") || "Raw Materials",
                        url: "/production/raw-materials",
                        icon: Boxes,
                        requiredPermission: PERMISSIONS.PRODUCTION_VIEW,
                        moduleKey: "inventory_raw_material",
                      },
                    ]
                  : []),
                ...(factoryMenus
                  ? [
                      {
                        title:
                          t("sidebar.distributor_management") ||
                          "Distributor Management",
                        url: "/distributors",
                        icon: Network,
                        requiredPermission: PERMISSIONS.CUSTOMER_VIEW,
                        moduleKey: "inventory_raw_material",
                      },
                    ]
                  : []),
                ...(factoryMenus
                  ? [
                      {
                        title: t("sidebar.wastage_log") || "Wastage Log",
                        url: "/production/wastage",
                        icon: Trash2,
                        requiredPermission: PERMISSIONS.PRODUCTION_VIEW,
                        moduleKey: "inventory_raw_material",
                      },
                    ]
                  : []),
              ],
            },
          ]
        : []),
      {
        title: t("sidebar.sales"),
        url: "/sales",
        icon: ShoppingCart,
        requiredPermission: PERMISSIONS.SALE_VIEW,
        moduleKey: "pos_billing",
        anyOfModules: ["pos_billing", "b2b_sales"],
        anyOfChannels: ["pos", "b2b"],
        items: [
          // Retail & Point of Sale group
          {
            title: t("sidebar.pos"),
            url: "/pos",
            icon: Monitor,
            requiredPermission: PERMISSIONS.POS_ACCESS,
            channel: "pos",
            moduleKey: "pos_billing",
            group: "Retail & POS",
          },
          ...(kitchenMenus
            ? [
                {
                  title: t("sidebar.floor_plan") || "Floor Plan (Tables)",
                  url: "/dining",
                  icon: Shapes,
                  requiredPermission: PERMISSIONS.POS_ACCESS,
                  channel: "pos",
                  moduleKey: "pos_billing",
                  group: "Retail & POS",
                },
                {
                  title:
                    t("sidebar.kitchen_display") || "Kitchen Display (KDS)",
                  url: "/kitchen",
                  icon: Monitor,
                  requiredPermission: PERMISSIONS.POS_ACCESS,
                  channel: "pos",
                  moduleKey: "pos_billing",
                  group: "Retail & POS",
                },
              ]
            : []),
          {
            title: t("sidebar.sales_history"),
            url: "/sales",
            icon: History,
            requiredPermission: PERMISSIONS.SALE_VIEW,
            channel: "pos",
            moduleKey: "pos_billing",
            group: "Retail & POS",
          },
          {
            title: t("sidebar.sales_return_history"),
            url: "/sales/returns",
            icon: RotateCcw,
            requiredPermission: PERMISSIONS.SALE_VIEW,
            channel: "pos",
            moduleKey: "pos_billing",
            group: "Retail & POS",
          },
          {
            title: t("sidebar.promotions") || "Promotions & Offers",
            url: "/promotions",
            icon: BadgePercent,
            requiredPermission: PERMISSIONS.PROMOTION_VIEW,
            anyOfModules: ["pos_billing", "b2b_sales"],
            group: "Retail & POS",
          },

          // Commercial & B2B Pipeline group
          {
            title: t("sidebar.quotations") || "Quotations",
            url: "/sales/quotations",
            icon: FileText,
            requiredPermission: [
              PERMISSIONS.QUOTATION_VIEW,
              PERMISSIONS.SALE_VIEW,
            ],
            channel: "b2b",
            moduleKey: isV2 ? "b2b_sales" : "pos_billing",
            group: "Commercial & B2B",
          },
          {
            title: t("sidebar.sales_orders") || "Sales Orders",
            url: "/sales/orders",
            icon: ClipboardList,
            requiredPermission: [
              PERMISSIONS.SALES_ORDER_VIEW,
              PERMISSIONS.SALE_VIEW,
            ],
            channel: "b2b",
            moduleKey: isV2 ? "b2b_sales" : "pos_billing",
            group: "Commercial & B2B",
          },
          {
            title: t("sidebar.delivery_notes") || "Delivery Notes",
            url: "/sales/deliveries",
            icon: PackageCheck,
            requiredPermission: [
              PERMISSIONS.DELIVERY_NOTE_VIEW,
              PERMISSIONS.SALE_VIEW,
            ],
            channel: "b2b",
            moduleKey: isV2 ? "b2b_sales" : "pos_billing",
            group: "Commercial & B2B",
          },
          {
            title: t("sidebar.invoices") || "Invoices & Receivables",
            url: "/sales/invoices",
            icon: Receipt,
            requiredPermission: [
              PERMISSIONS.INVOICE_VIEW,
              PERMISSIONS.SALE_VIEW,
            ],
            channel: "b2b",
            moduleKey: isV2 ? "b2b_sales" : "pos_billing",
            group: "Commercial & B2B",
          },
          {
            title: t("sidebar.invoice_builder") || "Invoice Builder",
            url: "/invoice-builder",
            icon: FileText,
            requiredPermission: [
              PERMISSIONS.INVOICE_CREATE,
              PERMISSIONS.SALE_CREATE,
            ],
            channel: "b2b",
            moduleKey: isV2 ? "b2b_sales" : "pos_billing",
            group: "Commercial & B2B",
          },

          // CRM / Accounts group
          {
            title: t("sidebar.customers"),
            url: "/customers",
            icon: Users,
            requiredPermission: PERMISSIONS.CUSTOMER_VIEW,
            anyOfModules: ["pos_billing", "b2b_sales"],
            moduleKey: "pos_billing",
            group: "Accounts & Clients",
          },
        ],
      },
      {
        title: t("sidebar.purchases"),
        url: "/purchase/suppliers",
        icon: Truck,
        requiredPermission: PERMISSIONS.SUPPLIER_VIEW,
        moduleKey: "inventory_po",
        items: [
          {
            title: t("sidebar.suppliers"),
            url: "/purchase/suppliers",
            icon: Users,
            requiredPermission: PERMISSIONS.SUPPLIER_VIEW,
            moduleKey: "inventory_po",
          },
          {
            title: t("sidebar.purchase_orders"),
            url: "/purchase/purchase-orders",
            icon: FilePlus,
            requiredPermission: PERMISSIONS.PURCHASE_VIEW,
            moduleKey: "inventory_po",
          },
          {
            title: t("sidebar.grn"),
            url: "/purchase/grn",
            icon: FileInput,
            requiredPermission: PERMISSIONS.PURCHASE_VIEW,
            moduleKey: "inventory_po",
          },
          {
            title: t("sidebar.purchase_returns"),
            url: "/purchase/returns",
            icon: Undo,
            requiredPermission: PERMISSIONS.PURCHASE_VIEW,
            moduleKey: "inventory_po",
          },
          {
            title:
              t("sidebar.purchase_history_report") || "Purchase History Report",
            url: "/reports/purchase/history",
            icon: BarChart3,
            requiredPermission: PERMISSIONS.REPORT_VIEW,
            moduleKey: "inventory_po",
          },
        ],
      },
          ]
        : []),
      // Expenses — standalone module kept in the main sidebar for every org
      // (basic orgs: only entry point; accounting orgs: quick shortcut).
      // Same pattern as other parents here: the parent always renders and the
      // sub-items are permission-filtered by filterItems().
      {
        title: t("sidebar.expenses"),
        url: "/expenses",
        icon: Wallet,
        requiredPermission: PERMISSIONS.EXPENSE_VIEW,
        items: [
          {
            title: t("sidebar.expenses"),
            url: "/expenses",
            icon: Wallet,
            requiredPermission: PERMISSIONS.EXPENSE_VIEW,
            group: null,
          },
          {
            title: t("sidebar.expense_categories"),
            url: "/expense-categories",
            icon: Tags,
            requiredPermission: PERMISSIONS.EXPENSE_VIEW,
            group: "CONFIGURATION",
          },
        ],
      },
      // Project Management — plan-gated via project_management (Professional/Enterprise only)
      ...(business?.project_management_enabled
        ? [
            {
              title: "Project Management",
              url: "/projects",
              icon: FolderKanban,
              requiredPermission: PERMISSIONS.PROJECT_VIEW,
              moduleKey: "project_management",
              items: [
                {
                  title: "All Projects",
                  url: "/projects",
                  icon: LayoutDashboard,
                  requiredPermission: PERMISSIONS.PROJECT_VIEW,
                  moduleKey: "project_management",
                  group: "WORKFLOW",
                },
                {
                  title: "Client Portfolios",
                  url: "/projects/clients",
                  icon: Building,
                  requiredPermission: PERMISSIONS.PROJECT_VIEW,
                  moduleKey: "project_management",
                  group: "WORKFLOW",
                },
                {
                  title: "Resource Planning (BOQ)",
                  url: "/projects/boq",
                  icon: Boxes,
                  requiredPermission: [
                    PERMISSIONS.BOQ_MANAGE,
                    PERMISSIONS.PROJECT_VIEW,
                  ],
                  moduleKey: "project_management",
                  group: "WORKFLOW",
                },
                {
                  title: "Site Labour Log",
                  url: "/projects/labour",
                  icon: Users,
                  requiredPermission: [
                    PERMISSIONS.LABOUR_MANAGE,
                    PERMISSIONS.PROJECT_VIEW,
                  ],
                  moduleKey: "project_management",
                  group: "OPERATIONS",
                },
                {
                  title: "Daily site Reports",
                  url: "/projects/reports",
                  icon: ClipboardList,
                  requiredPermission: [
                    PERMISSIONS.DAILY_REPORT_MANAGE,
                    PERMISSIONS.PROJECT_VIEW,
                  ],
                  moduleKey: "project_management",
                  group: "OPERATIONS",
                },
              ],
            },
          ]
        : []),

      {
        title: t("sidebar.reports"),
        url: "/reports",
        icon: BarChart3,
        requiredPermission: [
          PERMISSIONS.REPORT_VIEW,
          PERMISSIONS.PRODUCT_VIEW,
          PERMISSIONS.STOCK_VIEW,
        ],
        moduleKey: "reports_basic",
        items: [
          {
            title: t("sidebar.inventory_insights"),
            url: "/inventory-insights",
            icon: Lightbulb,
            requiredPermission: PERMISSIONS.PRODUCT_VIEW,
            moduleKey: "reports_basic",
            hideOnPosDisabled: true,
          },
          {
            title: t("sidebar.intelligent_insights"),
            url: "/reports",
            icon: Zap,
            requiredPermission: PERMISSIONS.REPORT_VIEW,
            moduleKey: "reports_advanced",
          },
        ],
      },
      // Unified Apps & Integrations Section (Shopify style SaaS structure)
      {
        title: t("sidebar.apps") || "Apps",
        url: "/apps",
        icon: Layers,
        requiredPermission: null,
        items: [
          {
            title: "App Marketplace",
            url: "/apps",
            icon: LayoutGrid,
            requiredPermission: null,
          },
          ...(business?.textlk_enabled
            ? [
                {
                  title: t("sidebar.textlk_sms") || "Text.lk SMS",
                  url: "/apps/text-lk",
                  icon: Zap,
                  requiredPermission: null,
                },
              ]
            : []),
          ...(business?.shopify_enabled
            ? [
                {
                  title: t("sidebar.shopify") || "Shopify",
                  url: "/integrations/shopify",
                  icon: Monitor,
                  requiredPermission: [PERMISSIONS.SHOPIFY_VIEW, PERMISSIONS.SETTINGS_MANAGE],
                },
              ]
            : []),
          ...(business?.woocommerce_enabled
            ? [
                {
                  title: "WooCommerce",
                  url: "/integrations/woocommerce",
                  icon: Store,
                  requiredPermission: PERMISSIONS.SETTINGS_MANAGE,
                },
              ]
            : []),
          ...(business?.daraz_enabled
            ? [
                {
                  title: t("sidebar.daraz") || "Daraz",
                  url: "/integrations/daraz",
                  icon: Store,
                  requiredPermission: PERMISSIONS.SETTINGS_MANAGE,
                },
              ]
            : []),
          ...(business?.post_office_enabled
            ? [
                {
                  title: t("sidebar.post_office") || "Post Office",
                  url: "/post-office",
                  icon: Store,
                  requiredPermission: PERMISSIONS.SETTINGS_MANAGE,
                },
              ]
            : []),
          ...(business?.custom_ecommerce_enabled
            ? [
                {
                  title: t("sidebar.custom_ecommerce") || "Custom E-Commerce",
                  url: "/integrations/custom-ecommerce",
                  icon: Store,
                  requiredPermission: PERMISSIONS.SETTINGS_MANAGE,
                },
              ]
            : []),
        ],
      },
      // System Settings — always last
      {
        title: t("sidebar.system"),
        url: "/settings",
        icon: Settings,
        requiredPermission: [
          PERMISSIONS.SETTINGS_MANAGE,
          PERMISSIONS.SETTINGS_GENERAL,
          PERMISSIONS.SETTINGS_BUSINESS,
          PERMISSIONS.SETTINGS_REPORT,
        ],
        items: [
          {
            title: t("sidebar.global_settings"),
            url: "/settings",
            icon: Settings,
            requiredPermission: [
              PERMISSIONS.SETTINGS_MANAGE,
              PERMISSIONS.SETTINGS_GENERAL,
            ],
          },
          {
            title: t("sidebar.branch_hierarchy"),
            url: "/branches",
            planKey: "multi_location",
            icon: Network,
            requiredPermission: PERMISSIONS.BRANCH_VIEW,
            moduleKey: "multi_location",
          },
          {
            title: t("sidebar.application_users"),
            url: "/users",
            icon: UserCog,
            requiredPermission: [PERMISSIONS.USER_VIEW, PERMISSIONS.ROLE_VIEW],
            moduleKey: "staff_management",
          },
          {
            title: t("sidebar.employees"),
            url: "/employees",
            icon: UserCircle,
            requiredPermission: [
              PERMISSIONS.EMPLOYEE_VIEW,
              PERMISSIONS.USER_VIEW,
            ],
            moduleKey: "staff_management",
          },
          {
            title: t("sidebar.audit_logs"),
            url: "/audit-logs",
            icon: ShieldAlert,
            requiredPermission: PERMISSIONS.SYSTEM_AUDIT_LOG,
            moduleKey: "audit_logs",
            hideOnWhiteLabel: true,
          },
          {
            title: t("sidebar.report_layout") || "Report Layout Design",
            url: "/report-layout",
            icon: FileText,
            requiredPermission: [
              PERMISSIONS.SETTINGS_MANAGE,
              PERMISSIONS.SETTINGS_REPORT,
            ],
            moduleKey: "invoice_customization",
          },
        ],
      },
    ],
  };

  const isModuleEnabled = (itemOrKey) => {
    // New plans: the page decides, so a menu link never leads to a refusal.
    if (capabilities?.access && typeof itemOrKey === "object") {
      return itemOrKey.planKey
        ? canUse(capabilities, itemOrKey.planKey)
        : canOpen(capabilities, itemOrKey.url);
    }

    const moduleKey =
      typeof itemOrKey === "string" ? itemOrKey : itemOrKey?.moduleKey;
    if (!moduleKey) return true;

    // V2 Capability Resolver Check
    if (isV2 && capabilities?.modules) {
      const channel = typeof itemOrKey === "object" ? itemOrKey.channel : null;
      if (
        channel &&
        capabilities?.channels &&
        capabilities.channels[channel] === false
      ) {
        return false;
      }
      if (typeof itemOrKey === "object" && itemOrKey.anyOfChannels) {
        const hasEnabledChannel = itemOrKey.anyOfChannels.some(
          (key) => capabilities?.channels?.[key] === true,
        );
        if (!hasEnabledChannel) return false;
      }
      if (typeof itemOrKey === "object" && itemOrKey.anyOfModules) {
        return itemOrKey.anyOfModules.some((m) =>
          Boolean(capabilities.modules[m]),
        );
      }
      if (
        moduleKey === "pos_billing" &&
        capabilities?.channels?.pos === false
      ) {
        return false;
      }
      if (moduleKey === "b2b_sales" && capabilities?.channels?.b2b === false) {
        return false;
      }
      return Boolean(capabilities.modules[moduleKey]);
    }

    // 0a. Explicitly block POS, Sales, Purchases, and Items if pos_enabled is false
    if (business?.pos_enabled === false) {
      if (
        moduleKey === "pos_billing" ||
        moduleKey === "pos_advanced" ||
        moduleKey === "inventory_po" ||
        moduleKey.startsWith("inventory_") ||
        moduleKey === "accounting_ledger_customer" ||
        moduleKey === "accounting_ledger_supplier"
      ) {
        return false;
      }
    }

    // 0. Check Master Organization (Full Bypass)
    if (business?.is_master === true) return true;

    // 0c. Explicitly block Accounting if disabled for this organization
    if (
      business?.accounting_enabled === false &&
      moduleKey.startsWith("accounting")
    ) {
      return false;
    }

    // 1. Check Overrides (highest priority for per-org customization)
    const custom = customModule(business?.module_overrides, moduleKey);
    if (custom !== undefined) return custom;

    // 2. Check Plan features (primary path)
    const planFeatures = business?.plan?.features || [];
    if (planFeatures.length > 0) {
      return (
        planFeatures.includes(moduleKey) ||
        planFeatures.includes("all_features")
      );
    }

    // 3. Fallback: derive access from subscription_tier when plan association is missing
    // Mirrors backend/utils/entitlement.js + migration 20260928223300 (plus project/crm suites)
    const tier = business?.subscription_tier;
    if (tier === "Enterprise") return true; // Enterprise = all features
    if (tier === "Professional") {
      const proFeatures = [
        "dashboard_kpi_live",
        "dashboard_health",
        "dashboard_custom",
        "reports_basic",
        "reports_advanced",
        "reports_inventory",
        "pos_billing",
        "pos_advanced",
        "invoice_customization",
        "pos_payments",
        "pos_offline",
        "pos_orders",
        "inventory_basic",
        "inventory_advanced",
        "inventory_ledger",
        "inventory_po",
        "inventory_transfers",
        "inventory_reconciliation",
        "inventory_raw_material",
        "accounting_basic",
        "accounting_advanced",
        "accounting_ledger_manual",
        "accounting_ledger_supplier",
        "accounting_ledger_customer",
        "accounting_reconciliation",
        "accounting_tax",
        "staff_management",
        "shift_management",
        "multi_location",
        "branch_settings",
        "barcode_customization",
        "system_backup",
        "backup_manual",
        "backup_automatic",
        "data_export",
        "audit_logs",
        "project_management",
        "crm_suite",
      ];
      return proFeatures.includes(moduleKey);
    }
    if (tier === "Essential") {
      // Mirrors ESSENTIAL_FEATURES: slim starter, no accounting/*, no project/crm
      const essentialFeatures = [
        "pos_billing",
        "inventory_basic",
        "inventory_po",
        "accounting_basic",
        "reports_basic",
        "dashboard_kpi_live",
        "dashboard_health",
      ];
      return essentialFeatures.includes(moduleKey);
    }

    return false;
  };

  const filterItems = (items) => {
    const isWhiteLabel = process.env.NEXT_PUBLIC_IS_WHITE_LABEL === "true";

    return items
      .map((item) => {
        // Check Master-only restriction on parent item
        if (item.isMasterOnly && business?.is_master !== true) return null;

        // Check White-Label exclusion
        if (item.hideOnWhiteLabel && isWhiteLabel) return null;

        // Check POS explicit restriction
        if (!isV2 && item.hideOnPosDisabled && business?.pos_enabled === false)
          return null;

        // Check module availability for parent item
        // (on a new plan a group shows when anything inside it does)
        if (
          (byPlan ? !item.items : item.moduleKey || item.anyOfModules) &&
          !isModuleEnabled(item)
        )
          return null;

        if (item.items) {
          const filteredSubItems = item.items.filter((subItem) => {
            // Check Master-only restriction on sub-item
            if (subItem.isMasterOnly && business?.is_master !== true)
              return false;

            // Check White-Label exclusion for sub-item
            if (subItem.hideOnWhiteLabel && isWhiteLabel) return false;

            // Check POS explicit restriction for sub-item
            if (
              !isV2 &&
              subItem.hideOnPosDisabled &&
              business?.pos_enabled === false
            )
              return false;

            // Check module availability for sub-item
            if (
              (byPlan || subItem.moduleKey || subItem.anyOfModules) &&
              !isModuleEnabled(subItem)
            )
              return false;

            if (!subItem.requiredPermission) return true;
            if (Array.isArray(subItem.requiredPermission)) {
              return hasAnyPermission(subItem.requiredPermission);
            }
            return hasPermission(subItem.requiredPermission);
          });
          if (filteredSubItems.length === 0)
            return byPlan ? null : { ...item, items: null };
          return { ...item, items: filteredSubItems };
        }

        if (!item.requiredPermission) return item;
        if (Array.isArray(item.requiredPermission)) {
          return hasAnyPermission(item.requiredPermission) ? item : null;
        }
        return hasPermission(item.requiredPermission) ? item : null;
      })
      .filter(Boolean);
  };

  const filteredPrimary = filterItems(sidebarData.primary);

  // The search in the topbar offers exactly these pages.
  const setPageList = usePageListStore((state) => state.setSections);
  const pageList = filteredPrimary.map(({ title, url, icon, items }) => ({
    title,
    items: (items || [{ title, url, icon }])
      .filter((item) => item.url)
      .map((item) => ({ title: item.title, url: item.url, icon: item.icon })),
  }));
  const pageListKey = JSON.stringify(pageList);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the key stands for the list
  useEffect(() => setPageList(pageList), [pageListKey, setPageList]);

  const handleCategoryClick = (category) => {
    if (category.items) {
      if (activeCategory?.title === category.title) {
        setIsPanelOpen(!isPanelOpen);
      } else {
        setActiveCategory(category);
        setIsPanelOpen(true);
      }
    } else {
      setIsPanelOpen(false);
      setActiveCategory(category);
      if (category.url) {
        router.push(category.url);
      }
    }
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (sidebarRef.current && !sidebarRef.current.contains(event.target)) {
        setIsPanelOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    const handleExternalToggle = () => {
      setIsMobileSidebarOpen((prev) => !prev);
    };
    window.addEventListener("toggleMobileSidebar", handleExternalToggle);
    return () =>
      window.removeEventListener("toggleMobileSidebar", handleExternalToggle);
  }, []);

  // `/` is the only sidebar entry that is a real route change (it has no sub-items
  // and lives outside the (system) layout), so it is the only one that feels slow.
  // Warm it once on mount and again on hover, using idle time so the prefetch never
  // competes with the page the user is actually looking at.
  useEffect(() => {
    if (pathname === "/") return;
    const warm = () => router.prefetch("/");
    const idle = window.requestIdleCallback
      ? window.requestIdleCallback(warm, { timeout: 3000 })
      : window.setTimeout(warm, 1500);
    return () => {
      if (window.cancelIdleCallback && typeof idle === "number")
        window.cancelIdleCallback(idle);
      else window.clearTimeout(idle);
    };
  }, [pathname, router]);

  // The one page of the whole menu that fits the address best.
  const baseOf = (item) => item.url.split("?")[0];
  const fits = (base) => pathname === base || pathname.startsWith(`${base}/`);
  const basesOf = (item) => [item, ...(item.items || [])].map(baseOf);
  const bestMatch =
    filteredPrimary
      .flatMap(basesOf)
      .filter(fits)
      .sort((a, b) => b.length - a.length)[0] || "";

  return (
    <>
      <button
        type="button"
        aria-label={isMobileSidebarOpen ? "Close menu" : "Open menu"}
        onClick={() => setIsMobileSidebarOpen(!isMobileSidebarOpen)}
        className="md:hidden fixed bottom-6 right-6 z-100 p-4 rounded-full bg-emerald-700 text-white shadow-xl hover:scale-105 active:scale-95 transition-transform"
      >
        {isMobileSidebarOpen ? (
          <X className="size-6" />
        ) : (
          <Menu className="size-6" />
        )}
      </button>

      {isMobileSidebarOpen && (
        <div
          className="md:hidden fixed inset-0 bg-background/80 backdrop-blur-sm z-40"
          onClick={() => {
            setIsMobileSidebarOpen(false);
            setIsPanelOpen(false);
          }}
        />
      )}

      <div
        ref={sidebarRef}
        className={cn(
          "flex h-screen fixed md:sticky top-0 z-50 gap-0 transition-transform duration-500 ease-[cubic-bezier(0.2,0,0,1)] group/sidebar overflow-visible shadow-2xl md:shadow-none",
          isMobileSidebarOpen
            ? "translate-x-0"
            : "-translate-x-full md:translate-x-0",
        )}
      >
        <aside
          id="sidebar-main"
          className={cn(
            "flex flex-col items-center py-6 bg-(--sidebar-bg-custom) border-r border-sidebar-border/40 z-50 relative pointer-events-auto shrink-0 transition-all duration-500 ease-in-out",
            isCollapsed ? "w-18" : "w-24",
          )}
        >
          <div className="mb-6 flex shrink-0 px-4">
            <img
              src={BRAND.symbol}
              alt={BRAND.name}
              className={cn("h-auto", isCollapsed ? "w-10" : "w-12")}
            />
          </div>

          <nav aria-label="Main menu" className="flex w-full flex-1 flex-col items-center gap-1 overflow-y-auto thin-scrollbar">
            {filteredPrimary.map((item) => {
              const isActive =
                bestMatch !== "" && basesOf(item).includes(bestMatch);
              const isSelected =
                isPanelOpen && activeCategory?.title === item.title;

              return (
                <TooltipProvider key={item.title} delayDuration={0}>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        id={
                          item.url === "/products"
                            ? "sidebar-inventory"
                            : item.url === "/purchase/suppliers"
                              ? "sidebar-purchases"
                              : item.url === "/reports"
                                ? "sidebar-reports"
                                : undefined
                        }
                        onClick={() => handleCategoryClick(item)}
                        onMouseEnter={() => {
                          if (item.url === "/") router.prefetch("/");
                        }}
                        type="button"
                        aria-label={item.title}
                        aria-current={isActive ? "true" : undefined}
                        aria-expanded={item.items ? isSelected : undefined}
                        className={cn(
                          css.hot,
                          "group relative flex w-full cursor-pointer flex-col items-center gap-1.5 py-2 outline-none",
                        )}
                      >
                        <span
                          className={cn(
                            "flex size-10 items-center justify-center rounded-xl transition-colors duration-200 group-focus-visible:ring-2 group-focus-visible:ring-emerald-600",
                            isActive
                              ? HERE
                              : isSelected
                                ? "bg-foreground/10 text-foreground"
                                : "text-foreground/65 group-hover:bg-foreground/[0.07] group-hover:text-foreground",
                          )}
                        >
                          <item.icon className="size-[22px]" strokeWidth={1.75} />
                        </span>
                        {!isCollapsed && (
                          <span
                            className={cn(
                              "max-w-full truncate px-1 text-xs leading-4 transition-colors",
                              isActive || isSelected
                                ? "font-medium text-foreground"
                                : "text-foreground/70 group-hover:text-foreground",
                            )}
                          >
                            {item.title}
                          </span>
                        )}
                      </button>
                    </TooltipTrigger>
                    {isCollapsed && (
                      <TooltipContent
                        side="right"
                        sideOffset={10}
                        className="px-3 py-1.5 text-[13px]"
                      >
                        {item.title}
                      </TooltipContent>
                    )}
                  </Tooltip>
                </TooltipProvider>
              );
            })}
          </nav>

          <div className="mt-auto shrink-0 px-2 pt-4 pb-2">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label="Your account and workspaces"
                  className="cursor-pointer rounded-full outline-none ring-offset-2 ring-offset-background transition-shadow hover:ring-2 hover:ring-emerald-600/50 focus-visible:ring-2 focus-visible:ring-emerald-600 data-[state=open]:ring-2 data-[state=open]:ring-emerald-600"
                >
                  <AccountFace className="size-10 text-sm" />
                </button>
              </DropdownMenuTrigger>
              <AccountMenuContent
                side="right"
                sideOffset={20}
                branch={user.branchName}
              />
            </DropdownMenu>
          </div>
        </aside>

        {/* Sidebar Panel */}
        <div
          className={cn(
            "h-full bg-background transition-all duration-500 ease-[cubic-bezier(0.2,0,0,1)] z-40 overflow-hidden border-l border-border shrink-0",
            isPanelOpen
              ? "w-64 opacity-100 pl-0 shadow-xl"
              : "w-0 opacity-0 pl-0",
          )}
        >
          <div className="flex flex-col h-full py-6 px-5 w-64">
            <div className="mb-5 flex items-center gap-3">
              {activeCategory?.icon && (
                <span
                  key={activeCategory.title}
                  className={cn(
                    "flex size-9 shrink-0 items-center justify-center rounded-xl animate-in zoom-in-75 duration-300 motion-reduce:animate-none",
                    HERE_SOFT,
                  )}
                >
                  <activeCategory.icon className="size-5" strokeWidth={1.75} />
                </span>
              )}
              <h2 className="min-w-0 flex-1 truncate text-lg font-semibold tracking-tight text-foreground">
                {activeCategory?.title}
              </h2>
              <button
                type="button"
                aria-label="Close this menu"
                onClick={() => setIsPanelOpen(false)}
                className="cursor-pointer p-2 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto thin-scrollbar pr-1 -mx-2 px-2">
              <div className="space-y-4">
                {(() => {
                  // Group the items
                  const groupedItems = (activeCategory?.items || []).reduce(
                    (acc, sub) => {
                      const groupName = sub.group || "UNGROUPED";
                      if (!acc[groupName]) acc[groupName] = [];
                      acc[groupName].push(sub);
                      return acc;
                    },
                    {},
                  );

                  let globalIndex = 0;
                  return Object.entries(groupedItems).map(([group, items]) => (
                    <div key={group} className="flex flex-col gap-1">
                      {group !== "UNGROUPED" && (
                        <h3 className="px-3 pb-1 pt-2 text-[13px] font-normal text-muted-foreground">
                          {groupName(group)}
                        </h3>
                      )}
                      {items.map((sub) => {
                        const idx = globalIndex++;
                        const subUrlBase = sub.url.split("?")[0];
                        let isActive =
                          subUrlBase === bestMatch &&
                          (pathname === subUrlBase ||
                            pathname.startsWith(`${subUrlBase}/`));

                        if (isActive && sub.url.includes("?")) {
                          const params = new URLSearchParams(
                            sub.url.split("?")[1],
                          );
                          const targetTab = params.get("tab");
                          const currentTab = searchParams
                            ? searchParams.get("tab")
                            : null;
                          if (targetTab) {
                            isActive =
                              currentTab === targetTab ||
                              (!currentTab && targetTab === "dashboard");
                          }
                        } else if (
                          isActive &&
                          !sub.url.includes("?") &&
                          pathname === "/apps/text-lk"
                        ) {
                          const currentTab = searchParams
                            ? searchParams.get("tab")
                            : null;
                          if (currentTab && currentTab !== "dashboard") {
                            isActive = false;
                          }
                        }

                        return (
                          <Link
                            key={sub.title}
                            id={
                              sub.url === "/pos"
                                ? "sidebar-pos-link"
                                : undefined
                            }
                            href={sub.url}
                            onClick={() => {
                              if (window.innerWidth < 1024)
                                setIsPanelOpen(false);
                            }}
                            aria-current={isActive ? "page" : undefined}
                            className={cn(
                              css.hot,
                              "group flex h-10 items-center gap-3 rounded-xl px-1.5 text-sm outline-none transition-colors animate-in fade-in slide-in-from-left-2 duration-300 motion-reduce:animate-none focus-visible:ring-2 focus-visible:ring-emerald-600",
                              isActive
                                ? cn(HERE_SOFT, "font-medium")
                                : "text-foreground hover:bg-foreground/[0.04]",
                            )}
                            style={{
                              animationFillMode: "both",
                              animationDelay: `${Math.min(idx, 10) * 25}ms`,
                            }}
                          >
                            {sub.icon && (
                              <span
                                className={cn(
                                  "flex size-7 shrink-0 items-center justify-center rounded-lg transition-colors",
                                  isActive
                                    ? "text-current"
                                    : "text-foreground/65 group-hover:text-foreground",
                                )}
                              >
                                <sub.icon className="size-4" />
                              </span>
                            )}
                            <span className="truncate">{sub.title}</span>
                          </Link>
                        );
                      })}
                    </div>
                  ));
                })()}
              </div>
            </div>

            {/* Business Name Branding */}
            <div className="mt-auto flex items-center gap-3 border-t border-border pt-4">
              {business?.logo ? (
                <img
                  src={getImageUrl(business.logo)}
                  alt={user.organizationName}
                  className="size-8 rounded-lg object-contain bg-white dark:bg-slate-900 border border-border/50 p-0.5 shrink-0 shadow-sm"
                />
              ) : (
                <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-muted text-foreground/70">
                  <Store className="size-[18px]" />
                </div>
              )}
              <div className="flex flex-col min-w-0">
                <span className="truncate text-sm font-medium text-foreground">
                  {user.organizationName}
                </span>
                <span className="truncate text-[13px] text-muted-foreground">
                  {user.branchName}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
