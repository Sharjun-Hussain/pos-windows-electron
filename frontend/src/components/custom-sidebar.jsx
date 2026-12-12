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
  Globe,
  Hammer,
  History,
  Home,
  Layers,
  LayoutDashboard,
  LayoutGrid,
  LifeBuoy,
  Lightbulb,
  LogOut,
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
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { BRAND } from "@/config/brand";
import { usePermission } from "@/hooks/use-permission";
import { useTranslation } from "@/hooks/useTranslation";
import { handleAppLogout } from "@/lib/authUtils";
import { PERMISSIONS } from "@/lib/permissions";
import { cn, getImageUrl } from "@/lib/utils";

export function CustomSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: session } = useSession();
  const { hasPermission, hasAnyPermission } = usePermission();
  const { business, general, capabilities } = useAppSettings();
  const isV2 =
    capabilities?.mode === "v2" || business?.capability_mode === "v2";
  const { t } = useTranslation();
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

  const getProfileAvatar = () => {
    return (
      getImageUrl(user.avatar) ||
      `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(user.name)}`
    );
  };

  const sidebarData = {
    primary: [
      {
        title: t("sidebar.dashboard"),
        url: "/",
        icon: LayoutDashboard,
        requiredPermission: null,
        moduleKey: "dashboard_kpi_live",
      },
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
          ...(isRestaurant
            ? [
                {
                  title: "Modifiers & Add-ons",
                  url: "/modifiers",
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
      ...(isManufacturing || isRestaurant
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
                ...(isManufacturing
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
                ...(isManufacturing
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
                ...(isManufacturing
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
                ...(isManufacturing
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
          ...(isRestaurant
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
          // Master-only items — hidden from all tenant organizations
          {
            title: t("sidebar.business_profiles"),
            url: "/organizations",
            icon: Building,
            requiredPermission: PERMISSIONS.ORG_VIEW,
            isMasterOnly: true,
            hideOnWhiteLabel: true,
          },
          /* {
            title: "Subscription Plans",
            url: "/super-admin/plans",
            icon: Sparkles,
            requiredPermission: [PERMISSIONS.PLAN_VIEW, PERMISSIONS.ORG_VIEW],
            isMasterOnly: true,
            hideOnWhiteLabel: true,
          }, */
          {
            title: t("sidebar.support_inbox") || "Support Inbox",
            url: "/admin/support",
            icon: LifeBuoy,
            requiredPermission: null,
            isMasterOnly: true,
            hideOnWhiteLabel: true,
          },
          {
            title: t("sidebar.branch_hierarchy"),
            url: "/branches",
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
    // Tolerates: array (['pos_billing']), {modules: [...]}, or map ({pos_billing: true})
    const rawOverrides = business?.module_overrides;
    if (rawOverrides) {
      if (Array.isArray(rawOverrides)) {
        if (
          rawOverrides.includes(moduleKey) ||
          rawOverrides.includes("all_features")
        )
          return true;
      } else if (Array.isArray(rawOverrides.modules)) {
        if (
          rawOverrides.modules.includes(moduleKey) ||
          rawOverrides.modules.includes("all_features")
        )
          return true;
      } else if (rawOverrides[moduleKey] !== undefined) {
        return !!rawOverrides[moduleKey];
      }
    }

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
        if ((item.moduleKey || item.anyOfModules) && !isModuleEnabled(item))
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
              (subItem.moduleKey || subItem.anyOfModules) &&
              !isModuleEnabled(subItem)
            )
              return false;

            if (!subItem.requiredPermission) return true;
            if (Array.isArray(subItem.requiredPermission)) {
              return hasAnyPermission(subItem.requiredPermission);
            }
            return hasPermission(subItem.requiredPermission);
          });
          if (filteredSubItems.length === 0) {
            if (item.url === "/apps") return null;
            return { ...item, items: null };
          }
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

  return (
    <>
      <button
        onClick={() => setIsMobileSidebarOpen(!isMobileSidebarOpen)}
        className="md:hidden fixed bottom-6 right-6 z-100 p-4 rounded-full bg-emerald-600 text-white shadow-xl hover:scale-105 active:scale-95 transition-transform"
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
            isCollapsed ? "w-20" : "w-30",
          )}
        >
          <div className="mb-8 flex shrink-0 px-4">
            <img
              src={BRAND.logo}
              alt={BRAND.name}
              className="h-10 w-auto object-contain rounded-xl"
            />
          </div>

          <nav className="flex-1 w-full  flex flex-col gap-1 overflow-y-auto thin-scrollbar items-center">
            {filteredPrimary.map((item) => {
              // 1. Find all possible matches for this specific item and its sub-items
              const matches = [];
              const itemUrlBase = item.url.split("?")[0];
              if (
                pathname === itemUrlBase ||
                pathname.startsWith(`${itemUrlBase}/`)
              ) {
                matches.push(itemUrlBase);
              }
              if (item.items) {
                item.items.forEach((sub) => {
                  const subUrlBase = sub.url.split("?")[0];
                  if (
                    pathname === subUrlBase ||
                    pathname.startsWith(`${subUrlBase}/`)
                  ) {
                    matches.push(subUrlBase);
                  }
                });
              }

              // 2. Find the best (longest) match across the ENTIRE sidebar to ensure only one item is "Active"
              // We compare the longest match for this item against the longest match possible in the whole sidebar
              const thisItemLongestMatch =
                matches.sort((a, b) => b.length - a.length)[0] || "";

              const allPossibleMatches = filteredPrimary.flatMap((p) => {
                const pMatches = [];
                const pUrlBase = p.url.split("?")[0];
                if (
                  pathname === pUrlBase ||
                  pathname.startsWith(`${pUrlBase}/`)
                )
                  pMatches.push(pUrlBase);
                if (p.items) {
                  p.items.forEach((s) => {
                    const sUrlBase = s.url.split("?")[0];
                    if (
                      pathname === sUrlBase ||
                      pathname.startsWith(`${sUrlBase}/`)
                    )
                      pMatches.push(sUrlBase);
                  });
                }
                return pMatches;
              });
              const globalLongestMatch =
                allPossibleMatches.sort((a, b) => b.length - a.length)[0] || "";

              // An item is active only if its longest match is the best match overall
              const isActive =
                thisItemLongestMatch !== "" &&
                thisItemLongestMatch === globalLongestMatch;
              const isSelected = activeCategory?.title === item.title;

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
                        className={cn(
                          "w-16 group relative flex flex-col items-center justify-center py-3 px-1 transition-all duration-300 rounded-xl mb-1 outline-none",
                          isActive
                            ? "bg-emerald-500/10 text-emerald-600"
                            : isSelected
                              ? "text-emerald-600/70"
                              : "text-muted-foreground hover:bg-muted/50 hover:text-foreground",
                        )}
                      >
                        <item.icon
                          className={cn(
                            "size-6 transition-transform group-hover:scale-105",
                            isCollapsed ? "" : "mb-1.5",
                            isActive
                              ? "text-emerald-600"
                              : isSelected
                                ? "text-emerald-600/70"
                                : "text-muted-foreground group-hover:text-foreground",
                          )}
                        />
                        {!isCollapsed && (
                          <span
                            className={cn(
                              "text-[9px] font-bold text-center leading-none px-1 transition-all duration-300",
                              isActive
                                ? "text-emerald-600"
                                : isSelected
                                  ? "text-emerald-600/70"
                                  : "text-muted-foreground group-hover:text-foreground transition-colors",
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
                        className="bg-emerald-600 text-white border-none font-bold text-[10px] uppercase tracking-wider px-3 py-1.5"
                      >
                        {item.title}
                      </TooltipContent>
                    )}
                  </Tooltip>
                </TooltipProvider>
              );
            })}
          </nav>

          <div className="mt-auto pt-4 shrink-0 px-2 pb-6">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="relative h-10 w-10 outline-none group">
                  <div className="size-full rounded-xl overflow-hidden border border-border group-hover:border-emerald-500/50 transition-all shadow-sm">
                    <div className="size-full bg-muted flex items-center justify-center text-foreground text-xs font-bold">
                      <img
                        src={getProfileAvatar()}
                        alt={user.name}
                        className="size-full object-cover"
                        onError={(e) => {
                          e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(user.name)}&background=random`;
                        }}
                      />
                    </div>
                  </div>
                  <div className="absolute -bottom-0.5 -right-0.5 size-3 rounded-full bg-emerald-500 border-2 border-background z-10 shadow-sm" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                side="right"
                sideOffset={20}
                className="w-56 rounded-xl p-2 bg-card border border-border shadow-md"
              >
                <div className="px-2 py-3 border-b border-border mb-2">
                  <p className="text-sm font-bold text-foreground truncate">
                    {user.name}
                  </p>
                  <p className="text-[11px] text-muted-foreground truncate mb-1">
                    {user.email}
                  </p>

                  <div className="flex flex-col gap-1 mt-2 border-t border-border/50 pt-2">
                    <div className="flex items-center gap-1.5 text-[10px] font-bold text-emerald-600 uppercase tracking-tight">
                      <Building className="size-3" />
                      {user.organizationName}
                    </div>
                    <div className="flex items-center gap-1.5 text-[10px] font-bold text-muted-foreground uppercase tracking-tight">
                      <Store className="size-3" />
                      {user.branchName}
                    </div>
                  </div>
                </div>

                <DropdownMenuItem
                  onClick={() => router.push("/profile")}
                  className="cursor-pointer rounded-lg p-3 text-xs font-bold gap-3 text-foreground hover:bg-muted mb-1"
                >
                  <UserCircle className="h-4 w-4 text-muted-foreground" />
                  {t("sidebar.profile")}
                </DropdownMenuItem>

                {/* <DropdownMenuItem
                  onClick={() => router.push("/subscription")}
                  className="cursor-pointer rounded-lg p-3 text-xs font-bold gap-3 text-foreground hover:bg-muted mb-1"
                >
                  <Sparkles className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  {t("sidebar.subscription") || "Subscription"}
                </DropdownMenuItem> */}

                <DropdownMenuItem
                  onClick={() => handleAppLogout(session)}
                  className="text-red-600 dark:text-red-500 focus:bg-red-50 focus:text-red-700 dark:focus:bg-red-500/10 dark:focus:text-red-400 cursor-pointer rounded-lg p-3 text-xs font-bold gap-3"
                >
                  <LogOut className="h-4 w-4" />
                  {t("sidebar.logout")}
                </DropdownMenuItem>
              </DropdownMenuContent>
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
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-bold text-foreground tracking-tight">
                {activeCategory?.title}
              </h2>
              <button
                onClick={() => setIsPanelOpen(false)}
                className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto thin-scrollbar pr-1 -mx-2 px-2">
              <div className="space-y-4">
                {(() => {
                  const allPossibleMatches = filteredPrimary.flatMap((p) => {
                    const pMatches = [];
                    const pUrlBase = p.url.split("?")[0];
                    if (
                      pathname === pUrlBase ||
                      pathname.startsWith(`${pUrlBase}/`)
                    )
                      pMatches.push(pUrlBase);
                    if (p.items) {
                      p.items.forEach((s) => {
                        const sUrlBase = s.url.split("?")[0];
                        if (
                          pathname === sUrlBase ||
                          pathname.startsWith(`${sUrlBase}/`)
                        )
                          pMatches.push(sUrlBase);
                      });
                    }
                    return pMatches;
                  });
                  const globalLongestMatch =
                    allPossibleMatches.sort((a, b) => b.length - a.length)[0] ||
                    "";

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
                      {group !== "UNGROUPED" &&
                        (() => {
                          const idx = globalIndex++;
                          return (
                            <div
                              className="px-3 pt-2 pb-1.5 animate-in slide-in-from-left-2 fade-in duration-300"
                              style={{
                                animationFillMode: "both",
                                animationDelay: `${idx * 40}ms`,
                              }}
                            >
                              <h3 className="text-xs font-semibold text-muted-foreground/80 mb-1.5">
                                {group}
                              </h3>
                              <div className="h-px w-full bg-gradient-to-r from-transparent via-border/70 to-transparent" />
                            </div>
                          );
                        })()}
                      {items.map((sub) => {
                        const idx = globalIndex++;
                        const subUrlBase = sub.url.split("?")[0];
                        let isActive =
                          subUrlBase === globalLongestMatch &&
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
                            className={cn(
                              "flex items-center h-10 px-3 rounded-xl transition-all duration-300 group animate-in slide-in-from-left-2 fade-in",
                              isActive
                                ? "bg-emerald-500/10 text-emerald-600 font-bold"
                                : "text-foreground hover:bg-muted font-medium",
                            )}
                            style={{
                              animationFillMode: "both",
                              animationDelay: `${idx * 40}ms`,
                              animationDuration: "300ms",
                            }}
                          >
                            {sub.icon && (
                              <sub.icon
                                className={cn(
                                  "size-4 mr-3 transition-transform group-hover:scale-110",
                                  isActive
                                    ? "text-emerald-600"
                                    : "text-muted-foreground group-hover:text-foreground",
                                )}
                              />
                            )}
                            <span className="text-[13px]">{sub.title}</span>
                          </Link>
                        );
                      })}
                    </div>
                  ));
                })()}
              </div>
            </div>

            {/* Business Name Branding */}
            <div className="mt-auto pt-6 border-t border-border flex items-center gap-3">
              {business?.logo ? (
                <img
                  src={getImageUrl(business.logo)}
                  alt={user.organizationName}
                  className="size-8 rounded-lg object-contain bg-white dark:bg-slate-900 border border-border/50 p-0.5 shrink-0 shadow-sm"
                />
              ) : (
                <div className="size-8 rounded-lg bg-emerald-100 dark:bg-emerald-500/20 flex items-center justify-center shrink-0">
                  <Sparkles className="size-5 text-emerald-600 dark:text-emerald-400" />
                </div>
              )}
              <div className="flex flex-col min-w-0">
                <span className="text-[11px] font-bold text-foreground truncate">
                  {user.organizationName}
                </span>
                <span className="text-[10px] text-emerald-600 font-bold uppercase tracking-tighter">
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
