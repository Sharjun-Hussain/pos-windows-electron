"use client";
import { PageHeader } from '@/components/general/page-header';

import {
  ArrowUpRight,
  BarChart3,
  Briefcase,
  ChevronRight,
  CreditCard,
  Factory,
  FileText,
  Filter,
  Gem,
  Gift,
  History,
  LayoutGrid,
  LayoutList,
  Package,
  Search,
  ShoppingBag,
  Star,
  Users,
  UtensilsCrossed,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { usePermission } from "@/hooks/use-permission";
import { PERMISSIONS } from "@/lib/permissions";
import { canOpen, canUse } from "@/lib/planAccess";
import { useGoldEnabled } from "@/components/gold/gold-api";

// --- MOCK DATA ---
const REPORTS_DATA = [
  // Sales Category
  {
    id: "sales-daily",
    name: "Sales Report",
    href: "/reports/sales/daily",
    category: "Sales",
    description: "Overview of sales transactions and revenue.",
    isFavorite: true,
  },
  {
    id: "sales-dining",
    name: "Restaurant Dining Analytics",
    href: "/reports/sales/dining",
    category: "Restaurant",
    description:
      "Detailed analytics on Dine-In vs. Takeaway, table turnovers, and waiter performance.",
    isFavorite: true,
  },
  {
    id: "restaurant-kitchen",
    name: "Kitchen & KDS Efficiency Audit",
    href: "/reports/sales/dining",
    category: "Restaurant",
    description:
      "Track food preparation times, dish completion rates, and KDS queue metrics.",
    isFavorite: true,
  },
  {
    id: "restaurant-waiters",
    name: "Waiter Performance & AOV Ledger",
    href: "/reports/sales/dining",
    category: "Restaurant",
    description:
      "Audit waiter shift covers, average order values (AOV), and customer review ratings.",
    isFavorite: false,
  },
  {
    id: "sales-product",
    name: "Sales by Product",
    href: "/reports/sales/product",
    category: "Sales",
    description: "Detailed sales performance breakdown per product.",
    isFavorite: false,
  },
  {
    id: "sales-supplier",
    name: "Sales by Supplier",
    href: "/reports/sales/supplier",
    category: "Sales",
    description: "Detailed sales performance breakdown per supplier.",
    isFavorite: false,
  },
  {
    id: "sales-returns",
    name: "Sales Return Report",
    href: "/reports/sales/returns",
    category: "Sales",
    description: "Detailed analysis and summary of customer sales returns.",
    isFavorite: true,
  },
  {
    id: "sales-employee",
    name: "Employee Performance",
    href: "/reports/employee-performance",
    category: "Sales",
    description:
      "Track sales performance, total revenue, and customer counts by employee.",
    isFavorite: true,
  },
  {
    id: "finance-profit-loss",
    name: "Profit & Loss",
    href: "/reports/finance/profit-loss",
    category: "Finance",
    description: "Summary of revenues, costs, and net expenses.",
    isFavorite: false,
  },
  {
    id: "sales-tax",
    name: "Tax Liability Report",
    href: "/reports/sales/tax",
    category: "Sales",
    description: "Calculated tax collected vs tax payable.",
    isFavorite: false,
  },
  {
    id: "sales-card-recon",
    name: "Card Reconciliation",
    href: "/reports/sales/card-reconsile",
    category: "Sales",
    description:
      "Settlement verification and discrepancy tracking for card payments.",
    isFavorite: false,
  },
  {
    id: "sales-main-cat",
    name: "Main Category Sales",
    href: "/reports/sales/main-category",
    category: "Sales",
    description: "Sales performance grouped by main product categories.",
    isFavorite: false,
  },
  {
    id: "sales-sub-cat",
    name: "Sub Category Sales",
    href: "/reports/sales/sub-category",
    category: "Sales",
    description: "Sales performance grouped by sub-categories.",
    isFavorite: false,
  },
  {
    id: "sales-item-count",
    name: "Sold Item Count",
    href: "/reports/sales/item-count",
    category: "Sales",
    description: "Total quantity of items sold across all products.",
    isFavorite: false,
  },
  {
    id: "sales-supplier-prof",
    name: "Supplier Profitability",
    href: "/reports/sales/supplier-profit",
    category: "Sales",
    description: "Profit generation analysis per supplier.",
    isFavorite: false,
  },
  {
    id: "sales-non-stock",
    name: "Non-Stock Sales",
    href: "/reports/sales/non-stock",
    category: "Sales",
    description: "Summary of sales for items not tracked in inventory.",
    isFavorite: false,
  },

  // Stocks Category
  {
    id: "stocks-value",
    name: "Current Stock Value",
    href: "/reports/stocks/current-value",
    category: "Stocks",
    description: "Total valuation of current inventory assets.",
    isFavorite: true,
  },
  {
    id: "stocks-low",
    name: "Low Stock Summary",
    href: "/reports/stocks/low-stock",
    category: "Stocks",
    description: "List of items below re-order level threshold.",
    isFavorite: false,
  },
  {
    id: "stocks-summary",
    name: "Current Stock Summary",
    href: "/reports/stocks/summary",
    category: "Stocks",
    description: "Comprehensive list of current stock counts and levels.",
    isFavorite: false,
  },
  {
    id: "stocks-insights",
    name: "Stock Reports",
    href: "/reports/stocks/insights",
    category: "Stocks",
    description:
      "Advanced analytics on stock aging, ROI performance, and turnover ratios.",
    isFavorite: true,
  },
  {
    id: "stocks-transfer",
    name: "Stock Transfers",
    href: "/reports/stocks/transfer",
    category: "Stocks",
    description: "History of internal stock movements between branches.",
    isFavorite: false,
  },
  {
    id: "stocks-movement-matrix",
    name: "Stock Movements Matrix",
    href: "/reports/stocks/movement-matrix",
    category: "Stocks",
    description: "Time-series matrix analyzing outbound item sales velocity.",
    isFavorite: true,
  },
  {
    id: "stocks-item-history",
    name: "Full Item History",
    href: "/reports/stocks/item-history",
    category: "Stocks",
    description:
      "Complete item timeline: opening stock, GRN receipts, manual adjustments and all stock movements.",
    isFavorite: true,
    isNew: true,
  },
  {
    id: "sales-comparison",
    name: "A/B Sales Comparison",
    href: "/reports/sales/comparison",
    category: "Sales",
    description:
      "Analyze Period-over-Period variance and identify sales growth or decline trends.",
    isFavorite: true,
  },

  // Finance Category
  {
    id: "finance-capital",
    name: "Capital Balance",
    href: "/reports/finance/capital",
    category: "Finance",
    description: "Overall financial position (Assets vs Liabilities).",
    isFavorite: true,
  },
  {
    id: "finance-cheques",
    name: "Cheque Summary",
    href: "/reports/finance/cheques",
    category: "Finance",
    description: "Overview of all receivable and payable cheques.",
    isFavorite: false,
  },
  {
    id: "finance-payments",
    name: "Payment Register",
    href: "/reports/finance/payments",
    category: "Finance",
    description:
      "Detailed log of all outgoing payments to suppliers and for expenses.",
    isFavorite: true,
  },

  // Customer Category
  {
    id: "customer-history",
    name: "Customer Purchase History",
    href: "/reports/customer/history",
    category: "Customer",
    description: "View detailed purchase logs for each customer.",
    isFavorite: false,
  },
  {
    id: "loyalty-summary",
    name: "Loyalty Points Ledger",
    href: "/reports/customer/loyalty",
    category: "Loyalty",
    description:
      "Track loyalty points earned and redeemed across your customer base.",
    isFavorite: true,
  },

  // Staff Category
  {
    id: "staff-shifts",
    name: "Shift History & Audits",
    href: "/reports/shifts",
    category: "Staff",
    description:
      "Audited logs of cashier shifts, session variances and cash reconciliation.",
    isFavorite: true,
  },

  // Purchase Category
  {
    id: "purchase-supplier-perf",
    name: "Supplier Performance",
    href: "/reports/purchase/supplier-performance",
    category: "Purchase",
    description: "Analysis of supplier delivery times and costs.",
    isFavorite: false,
  },
  {
    id: "purchase-history",
    name: "Purchase History",
    href: "/reports/purchase/history",
    category: "Purchase",
    description:
      "Detailed timeline and line-item auditing of procurement purchase orders.",
    isFavorite: true,
  },

  // Manufacturing Category
  {
    id: "manufacturing-summary",
    name: "Production Summary",
    href: "/reports/manufacturing/summary",
    category: "Manufacturing",
    description:
      "Overview of production batches, yields, and overall efficiency.",
    isFavorite: true,
  },
  {
    id: "manufacturing-raw-usage",
    name: "Raw Material Usage",
    href: "/reports/manufacturing/raw-material-usage",
    category: "Manufacturing",
    description:
      "Detailed breakdown of ingredients and raw materials consumed.",
    isFavorite: false,
  },
  {
    id: "manufacturing-distribution",
    name: "Distribution Channel Report",
    href: "/reports/manufacturing/distribution",
    category: "Manufacturing",
    description:
      "Wholesale performance, shipment tracking, and distributor volume analysis.",
    isFavorite: true,
  },
  // ── Advanced Reports ──
  {
    id: "stock-adjustments",
    name: "Stock Adjustments",
    href: "/reports/stocks/stock-adjustments",
    category: "Stocks",
    description:
      "Wizard-based audit of inventory adjustments and manual movements.",
    isFavorite: true,
  },

  {
    id: "batch-sales-audit",
    name: "Batch-wise Sales Audit",
    href: "/reports/sales/batch-sales-audit",
    category: "Sales",
    description:
      "Comprehensive daily analysis of sales, batch costs, and profit margins.",
    isFavorite: true,
  },
  // Gold Category (shown only to gold-enabled orgs)
  {
    id: "gold-reports",
    name: "Gold Reports",
    href: "/gold/reports",
    category: "Gold",
    description:
      "Daily summary, gold sales, purchases & KYC, vault stock, melting loss, jobs & credit.",
    isFavorite: true,
  },
  {
    id: "gold-profit-loss",
    name: "Gold Profit & Loss",
    href: "/gold/profit-loss",
    category: "Gold",
    description:
      "Per-sale profit, monthly P&L statement and karat-wise margins.",
    isFavorite: true,
  },
];

const CATEGORIES_BASE = [
  { id: "Stocks", label: "Stocks", icon: Package, accent: "emerald" },
  { id: "Sales", label: "Sales", icon: BarChart3, accent: "blue" },
  { id: "Finance", label: "Finance", icon: CreditCard, accent: "violet" },
  { id: "Customer", label: "Customer", icon: Users, accent: "rose" },
  { id: "Loyalty", label: "Loyalty", icon: Gift, accent: "amber" },
  { id: "Staff", label: "Staff", icon: Briefcase, accent: "orange" },
  { id: "Purchase", label: "Purchase", icon: ShoppingBag, accent: "cyan" },
  {
    id: "Manufacturing",
    label: "Manufacturing",
    icon: Factory,
    accent: "slate",
  },
  {
    id: "Restaurant",
    label: "Restaurant",
    icon: UtensilsCrossed,
    accent: "red",
  },
  { id: "Gold", label: "Gold", icon: Gem, accent: "amber" },
];

// Full literal class strings so Tailwind picks them up (no dynamic interpolation).
const ACCENTS = {
  emerald: {
    tile: "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400",
    hoverText: "group-hover:text-emerald-600",
    hoverBorder: "hover:border-emerald-500/30",
    hoverTile: "group-hover:bg-emerald-50 group-hover:text-emerald-600",
  },
  blue: {
    tile: "bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400",
    hoverText: "group-hover:text-blue-600",
    hoverBorder: "hover:border-blue-500/30",
    hoverTile: "group-hover:bg-blue-50 group-hover:text-blue-600",
  },
  violet: {
    tile: "bg-violet-50 text-violet-600 dark:bg-violet-500/10 dark:text-violet-400",
    hoverText: "group-hover:text-violet-600",
    hoverBorder: "hover:border-violet-500/30",
    hoverTile: "group-hover:bg-violet-50 group-hover:text-violet-600",
  },
  rose: {
    tile: "bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400",
    hoverText: "group-hover:text-rose-600",
    hoverBorder: "hover:border-rose-500/30",
    hoverTile: "group-hover:bg-rose-50 group-hover:text-rose-600",
  },
  amber: {
    tile: "bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400",
    hoverText: "group-hover:text-amber-600",
    hoverBorder: "hover:border-amber-500/30",
    hoverTile: "group-hover:bg-amber-50 group-hover:text-amber-600",
  },
  orange: {
    tile: "bg-orange-50 text-orange-600 dark:bg-orange-500/10 dark:text-orange-400",
    hoverText: "group-hover:text-orange-600",
    hoverBorder: "hover:border-orange-500/30",
    hoverTile: "group-hover:bg-orange-50 group-hover:text-orange-600",
  },
  cyan: {
    tile: "bg-cyan-50 text-cyan-600 dark:bg-cyan-500/10 dark:text-cyan-400",
    hoverText: "group-hover:text-cyan-600",
    hoverBorder: "hover:border-cyan-500/30",
    hoverTile: "group-hover:bg-cyan-50 group-hover:text-cyan-600",
  },
  slate: {
    tile: "bg-slate-100 text-slate-600 dark:bg-slate-500/10 dark:text-slate-300",
    hoverText: "group-hover:text-slate-600",
    hoverBorder: "hover:border-slate-500/30",
    hoverTile: "group-hover:bg-slate-100 group-hover:text-slate-600",
  },
  red: {
    tile: "bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-400",
    hoverText: "group-hover:text-red-600",
    hoverBorder: "hover:border-red-500/30",
    hoverTile: "group-hover:bg-red-50 group-hover:text-red-600",
  },
};

const categoryById = (id) => CATEGORIES_BASE.find((c) => c.id === id);
const accentFor = (categoryId) =>
  ACCENTS[categoryById(categoryId)?.accent] || ACCENTS.emerald;

export default function ReportsHubPage({ isNested = false }) {
  return (
    <Suspense
      fallback={
        <div className="h-screen w-full flex items-center justify-center bg-background">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-500" />
        </div>
      }
    >
      <ReportsContent isNested={isNested} />
    </Suspense>
  );
}

function ReportsContent({ isNested }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();

  const { data: session } = useSession();
  const isRestrictedRole = session?.user?.roles?.some(
    (role) => role.name === "Sales Manager",
  );

  const { business, capabilities } = useAppSettings();
  const isLoyaltyEnabled = canUse(
    capabilities,
    "loyalty",
    Boolean(business?.loyalty_enabled),
  );
  const isManufacturing = canUse(
    capabilities,
    ["production_orders", "distributor_management"],
    business?.business_type?.toLowerCase() === "manufacturing",
  );
  const isRestaurant = canUse(
    capabilities,
    "restaurant_pos",
    business?.business_type?.toLowerCase() === "restaurant",
  );
  const { hasPermission } = usePermission();
  const goldEnabled = useGoldEnabled(capabilities, {
    canView: hasPermission(PERMISSIONS.GOLD_VIEW),
  });
  const businessTypeLower = (
    business?.business_type ||
    session?.user?.organization?.business_type ||
    ""
  ).toLowerCase();
  const isGoldIndustry =
    capabilities?.industry?.key === "jewelry" ||
    businessTypeLower.includes("jewel") ||
    businessTypeLower.includes("gold");
  const isGoldOnly = goldEnabled && isGoldIndustry && !business?.is_master;

  const CATEGORIES = useMemo(() => {
    let list = CATEGORIES_BASE;
    if (isGoldOnly) list = list.filter((c) => c.id === "Gold");
    else if (!goldEnabled) list = list.filter((c) => c.id !== "Gold");
    if (!isLoyaltyEnabled) list = list.filter((c) => c.id !== "Loyalty");
    if (!isManufacturing) list = list.filter((c) => c.id !== "Manufacturing");
    if (!isRestaurant) list = list.filter((c) => c.id !== "Restaurant");
    if (isRestrictedRole) list = list.filter((c) => c.id !== "Finance");
    // New plans: no heading without a report the customer can open.
    if (capabilities?.access)
      list = list.filter(
        (c) =>
          c.id === "All" ||
          REPORTS_DATA.some(
            (r) => r.category === c.id && canOpen(capabilities, r.href),
          ),
      );

    // Hide POS and Inventory modules if pos_enabled is false
    if (business?.pos_enabled === false) {
      list = list.filter(
        (c) =>
          !["Sales", "Stocks", "Purchase", "Customer", "Restaurant"].includes(
            c.id,
          ),
      );
    }
    return list;
  }, [
    isLoyaltyEnabled,
    isManufacturing,
    isRestaurant,
    isRestrictedRole,
    business?.pos_enabled,
    goldEnabled,
    isGoldOnly,
    capabilities,
  ]);

  const [activeCategory, setActiveCategory] = useState("All");
  const [searchQuery, setSearchQuery] = useState(
    () => searchParams.get("q") || "",
  );
  const [sortBy, setSortBy] = useState("recommended");
  const [viewMode, setViewMode] = useState("grid");
  const [reports, setReports] = useState(REPORTS_DATA);
  const [usage, setUsage] = useState({});
  const searchRef = useRef(null);

  // Sync favorites with initial data if needed, but here we just manage it locally
  // However, we must filter out loyalty reports if disabled
  const visibleReports = useMemo(() => {
    let list = reports;
    if (isGoldOnly) list = list.filter((r) => r.category === "Gold");
    else if (!goldEnabled) list = list.filter((r) => r.category !== "Gold");
    if (!isLoyaltyEnabled) list = list.filter((r) => r.category !== "Loyalty");
    if (!isManufacturing)
      list = list.filter((r) => r.category !== "Manufacturing");
    if (!isRestaurant) list = list.filter((r) => r.category !== "Restaurant");
    list = list.filter((r) => canOpen(capabilities, r.href));

    // Hide POS and Inventory reports if pos_enabled is false
    if (business?.pos_enabled === false) {
      list = list.filter(
        (r) =>
          !["Sales", "Stocks", "Purchase", "Customer", "Restaurant"].includes(
            r.category,
          ),
      );
    }
    return list;
  }, [
    reports,
    isLoyaltyEnabled,
    isManufacturing,
    isRestaurant,
    business?.pos_enabled,
    goldEnabled,
    isGoldOnly,
    capabilities,
  ]);

  // Sync tab with URL
  useEffect(() => {
    const tabFromUrl = searchParams.get("tab");
    if (tabFromUrl) {
      const matchedCategory = CATEGORIES.find(
        (c) => c.id.toLowerCase() === tabFromUrl.toLowerCase(),
      );
      if (matchedCategory) {
        setActiveCategory(matchedCategory.id);
      } else if (tabFromUrl.toLowerCase() === "favorites") {
        setActiveCategory("Favorites");
      } else if (tabFromUrl.toLowerCase() === "all") {
        setActiveCategory("All");
      }
    }
  }, [searchParams, CATEGORIES]);

  // Load favorites + usage history from local storage on mount
  useEffect(() => {
    try {
      const savedFavorites = localStorage.getItem("report_favorites");
      if (savedFavorites) {
        const favoriteIds = JSON.parse(savedFavorites);
        setReports((prev) =>
          prev.map((r) => ({
            ...r,
            isFavorite: favoriteIds.includes(r.id),
          })),
        );
      }
    } catch (e) {
      console.error("Failed to load favorites", e);
    }
    try {
      const savedUsage = localStorage.getItem("report_usage");
      if (savedUsage) setUsage(JSON.parse(savedUsage));
    } catch (e) {
      console.error("Failed to load report usage", e);
    }
  }, []);

  // Keep the search query shareable via ?q= (debounced, replace-only so back button stays clean).
  // Intentionally depends only on searchQuery: it mirrors the query into the URL.
  // biome-ignore lint/correctness/useExhaustiveDependencies: mirror-only effect, other deps would cause loops
  useEffect(() => {
    const t = setTimeout(() => {
      const params = new URLSearchParams(searchParams.toString());
      if (searchQuery) params.set("q", searchQuery);
      else params.delete("q");
      router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    }, 400);
    return () => clearTimeout(t);
  }, [searchQuery]);

  // Press "/" anywhere to jump to search
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== "/") return;
      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      e.preventDefault();
      searchRef.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const handleCategoryChange = (catId) => {
    const params = new URLSearchParams(searchParams);
    params.set("tab", catId);
    router.push(`${pathname}?${params.toString()}`);
    setActiveCategory(catId);
  };

  // --- HANDLERS ---

  const recordReportOpen = (id) => {
    setUsage((prev) => {
      const entry = prev[id] || { count: 0, lastOpened: 0 };
      const next = {
        ...prev,
        [id]: { count: entry.count + 1, lastOpened: Date.now() },
      };
      try {
        localStorage.setItem("report_usage", JSON.stringify(next));
      } catch (e) {
        console.error("Failed to save report usage", e);
      }
      return next;
    });
  };

  const clearHistory = () => {
    setUsage({});
    try {
      localStorage.removeItem("report_usage");
    } catch (e) {
      console.error("Failed to clear report usage", e);
    }
  };

  const toggleFavorite = (id) => {
    setReports((prev) => {
      const newReports = prev.map((r) =>
        r.id === id ? { ...r, isFavorite: !r.isFavorite } : r,
      );

      // Save favorites to local storage
      try {
        const favoriteIds = newReports
          .filter((r) => r.isFavorite)
          .map((r) => r.id);
        localStorage.setItem("report_favorites", JSON.stringify(favoriteIds));
      } catch (e) {
        console.error("Failed to save favorites", e);
      }

      return newReports;
    });
  };

  // Filter Logic
  const filteredReports = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return visibleReports.filter((report) => {
      const matchesSearch =
        !q ||
        report.name.toLowerCase().includes(q) ||
        report.description.toLowerCase().includes(q) ||
        report.category.toLowerCase().includes(q);

      const matchesCategory =
        activeCategory === "All"
          ? true
          : activeCategory === "Favorites"
            ? report.isFavorite
            : report.category === activeCategory;

      return matchesSearch && matchesCategory;
    });
  }, [visibleReports, searchQuery, activeCategory]);

  // Sorting Logic — makes the toolbar sort control real
  const sortedReports = useMemo(() => {
    const arr = [...filteredReports];
    const countOf = (id) => usage[id]?.count || 0;
    const lastOf = (id) => usage[id]?.lastOpened || 0;
    switch (sortBy) {
      case "name-asc":
        arr.sort((a, b) => a.name.localeCompare(b.name));
        break;
      case "name-desc":
        arr.sort((a, b) => b.name.localeCompare(a.name));
        break;
      case "most-used":
        arr.sort(
          (a, b) =>
            countOf(b.id) - countOf(a.id) || a.name.localeCompare(b.name),
        );
        break;
      case "recent":
        arr.sort(
          (a, b) => lastOf(b.id) - lastOf(a.id) || a.name.localeCompare(b.name),
        );
        break;
      default: // recommended: favorites first, then most used, then A–Z
        arr.sort(
          (a, b) =>
            Number(b.isFavorite) - Number(a.isFavorite) ||
            countOf(b.id) - countOf(a.id) ||
            a.name.localeCompare(b.name),
        );
    }
    return arr;
  }, [filteredReports, sortBy, usage]);

  // Grouping Logic for "All" view (order preserved from sortedReports)
  const groupedReports = useMemo(() => {
    const groups = {};
    sortedReports.forEach((report) => {
      if (!groups[report.category]) groups[report.category] = [];
      groups[report.category].push(report);
    });
    return groups;
  }, [sortedReports]);

  // Recently viewed strip (top 6 by last opened)
  const recentReports = useMemo(() => {
    return visibleReports
      .filter((r) => usage[r.id]?.lastOpened)
      .sort((a, b) => usage[b.id].lastOpened - usage[a.id].lastOpened)
      .slice(0, 6);
  }, [visibleReports, usage]);

  const favoriteCount = useMemo(
    () => visibleReports.filter((r) => r.isFavorite).length,
    [visibleReports],
  );

  // Sidebar counts
  const categoryCounts = useMemo(() => {
    const counts = {};
    visibleReports.forEach((r) => {
      counts[r.category] = (counts[r.category] || 0) + 1;
    });
    return counts;
  }, [visibleReports]);

  return (
    <div className="flex flex-col h-full bg-background font-sans text-foreground overflow-hidden">
      {/* Page Header */}
      {!isNested && (
        <header className="bg-background border-b border-border px-8 py-4 shrink-0">
          <div className="max-w-[1600px] mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4">
            <PageHeader title="Reports Hub" icon={BarChart3} />

            <div className="flex items-center gap-3 w-full md:w-auto">
              {/* Search Bar placed directly in top Header */}
              <div className="relative flex-1 md:w-80 group">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground group-focus-within:text-emerald-600 transition-colors" />
                <Input
                  ref={searchRef}
                  placeholder="Search reports... ( / )"
                  className="h-9 pl-9 pr-8 bg-muted/20 border-border focus:bg-card shadow-xs rounded-lg font-medium text-xs transition-all focus-visible:ring-1 focus-visible:ring-emerald-500 placeholder:text-muted-foreground/60"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                    aria-label="Clear search"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <Sheet>
                <SheetTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-9 px-3.5 font-semibold shadow-xs text-xs shrink-0"
                  >
                    <FileText className="h-3.5 w-3.5 mr-1.5" />
                    Documentation
                  </Button>
                </SheetTrigger>
                <SheetContent
                  side="right"
                  className="w-[400px] sm:w-[540px] flex flex-col p-0 border-l border-border bg-card"
                >
                  <div className="p-6 pb-4 border-b border-border bg-background">
                    <SheetHeader>
                      <SheetTitle className="flex items-center gap-2 text-xl font-bold">
                        <FileText className="h-5 w-5 text-emerald-600" />
                        Report Documentation
                      </SheetTitle>
                      <SheetDescription className="text-sm font-medium">
                        Reference guide for all available business intelligence
                        modules.
                      </SheetDescription>
                    </SheetHeader>
                  </div>
                  <div className="flex-1 overflow-y-auto w-full">
                    <div className="p-6 space-y-8">
                      {CATEGORIES.map((cat) => {
                        const items = REPORTS_DATA.filter(
                          (r) =>
                            r.category === cat.id &&
                            canOpen(capabilities, r.href),
                        );
                        if (items.length === 0) return null;
                        return (
                          <div key={cat.id} className="space-y-4">
                            <div className="flex items-center gap-2">
                              <div className="p-1.5 rounded-md bg-emerald-50 text-emerald-600">
                                <cat.icon className="h-4 w-4" />
                              </div>
                              <h3 className="text-base font-bold text-foreground">
                                {cat.label} Reports
                              </h3>
                            </div>
                            <div className="space-y-3">
                              {items.map((report) => (
                                <div
                                  key={report.id}
                                  className="p-4 rounded-xl border border-border bg-muted/20"
                                >
                                  <div className="flex items-center gap-2 mb-1">
                                    <h4 className="text-sm font-bold text-foreground">
                                      {report.name}
                                    </h4>
                                    {report.isNew && (
                                      <Badge className="text-[10px] px-1.5 py-0 rounded font-bold bg-emerald-600 text-white border-none hover:bg-emerald-600">
                                        New
                                      </Badge>
                                    )}
                                  </div>
                                  <p className="text-xs text-muted-foreground font-medium leading-relaxed mb-3">
                                    {report.description}
                                  </p>
                                  <div className="flex items-center justify-between">
                                    <Badge
                                      variant="secondary"
                                      className="text-[10px] font-semibold bg-emerald-50 text-emerald-600 border-none hover:bg-emerald-100"
                                    >
                                      {report.id}
                                    </Badge>
                                    <Link
                                      href={report.href}
                                      onClick={() =>
                                        recordReportOpen(report.id)
                                      }
                                      className="text-[11px] font-bold text-emerald-600 hover:text-emerald-700 flex items-center gap-1"
                                    >
                                      Open report{" "}
                                      <ArrowUpRight className="h-3 w-3" />
                                    </Link>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </SheetContent>
              </Sheet>
            </div>
          </div>
        </header>
      )}

      <div className="flex flex-col flex-1 overflow-hidden max-w-[1600px] mx-auto w-full px-4 md:px-8 py-5 gap-4">
        {/* --- TOP BAR: CATEGORY FILTER PILLS + VIEW TOGGLE & COUNTS --- */}
        <div className="flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 overflow-x-auto pb-1.5 thin-scrollbar flex-1 min-w-0">
            <button
              type="button"
              onClick={() => handleCategoryChange("All")}
              className={cn(
                "inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold shrink-0 transition-all border",
                activeCategory === "All"
                  ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                  : "bg-card text-muted-foreground border-border hover:bg-muted/50 hover:text-emerald-600 hover:border-emerald-500/30",
              )}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span>All Reports</span>
              <Badge
                variant="secondary"
                className={cn(
                  "text-[10px] px-1.5 py-0 rounded font-semibold border-none ml-1",
                  activeCategory === "All"
                    ? "bg-white/20 text-white"
                    : "bg-muted text-muted-foreground",
                )}
              >
                {visibleReports.length}
              </Badge>
            </button>

            <button
              type="button"
              onClick={() => handleCategoryChange("Favorites")}
              className={cn(
                "inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold shrink-0 transition-all border",
                activeCategory === "Favorites"
                  ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                  : "bg-card text-muted-foreground border-border hover:bg-muted/50 hover:text-emerald-600 hover:border-emerald-500/30",
              )}
            >
              <Star
                className={cn(
                  "h-3.5 w-3.5",
                  activeCategory === "Favorites"
                    ? "fill-white text-white"
                    : "text-muted-foreground group-hover:text-amber-500",
                )}
              />
              <span>Favorites</span>
              <Badge
                variant="secondary"
                className={cn(
                  "text-[10px] px-1.5 py-0 rounded font-semibold border-none ml-1",
                  activeCategory === "Favorites"
                    ? "bg-white/20 text-white"
                    : "bg-muted text-muted-foreground",
                )}
              >
                {favoriteCount}
              </Badge>
            </button>

            <div className="h-5 w-px bg-border/80 shrink-0 mx-1" />

            {CATEGORIES.map((cat) => {
              const originalCount = categoryCounts[cat.id] || 0;
              const isActive = activeCategory === cat.id;

              return (
                <button
                  type="button"
                  key={cat.id}
                  onClick={() => handleCategoryChange(cat.id)}
                  className={cn(
                    "inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold shrink-0 transition-all border",
                    isActive
                      ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                      : "bg-card text-muted-foreground border-border hover:bg-muted/50 hover:text-emerald-600 hover:border-emerald-500/30",
                  )}
                >
                  <cat.icon className="h-3.5 w-3.5" />
                  <span>{cat.label}</span>
                  <Badge
                    variant="secondary"
                    className={cn(
                      "text-[10px] px-1.5 py-0 rounded font-semibold border-none ml-1",
                      isActive
                        ? "bg-white/20 text-white"
                        : "bg-muted text-muted-foreground",
                    )}
                  >
                    {originalCount}
                  </Badge>
                </button>
              );
            })}
          </div>

          {/* Right controls: Report count + View Toggle */}
          <div className="flex items-center gap-2.5 shrink-0 pl-2">
            <span className="text-xs font-semibold text-muted-foreground whitespace-nowrap hidden sm:inline">
              {filteredReports.length} reports
            </span>
            <div className="flex items-center border border-border rounded-lg p-0.5 bg-card shadow-xs">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setViewMode("grid")}
                className={cn(
                  "h-7 w-7 rounded-md transition-all",
                  viewMode === "grid"
                    ? "bg-muted text-emerald-600 font-bold shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
                title="Grid View"
              >
                <LayoutGrid className="h-3.5 w-3.5" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setViewMode("list")}
                className={cn(
                  "h-7 w-7 rounded-md transition-all",
                  viewMode === "list"
                    ? "bg-muted text-emerald-600 font-bold shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
                title="Compact List View"
              >
                <LayoutList className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </div>

        {/* --- MAIN CONTENT (Full Width) --- */}
        <main className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden bg-card rounded-xl border border-border shadow-xs">
          <div className="flex-1 overflow-y-auto min-h-0 bg-muted/5 relative">
            <div className="px-4 md:px-8 py-6 md:py-8 pb-20 space-y-10">
              {/* Recently viewed */}
              {!searchQuery &&
                activeCategory === "All" &&
                recentReports.length > 0 && (
                  <section className="space-y-4">
                    <div className="flex items-center justify-between px-1">
                      <div className="flex items-center gap-3">
                        <div className="p-1.5 rounded-md bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600">
                          <History className="h-4 w-4" />
                        </div>
                        <h2 className="text-sm font-semibold text-foreground">
                          Continue where you left off
                        </h2>
                      </div>
                      <button
                        type="button"
                        onClick={clearHistory}
                        className="text-[11px] font-semibold text-muted-foreground hover:text-rose-600 transition-colors"
                      >
                        Clear history
                      </button>
                    </div>
                    <div className="flex gap-3 overflow-x-auto pb-2 thin-scrollbar">
                      {recentReports.map((report) => {
                        const accent = accentFor(report.category);
                        const Icon =
                          categoryById(report.category)?.icon || FileText;
                        return (
                          <Link
                            key={report.id}
                            href={report.href}
                            onClick={() => recordReportOpen(report.id)}
                            className="group shrink-0 w-60 flex items-center gap-3 p-3 rounded-xl border border-border bg-card hover:border-emerald-500/40 hover:shadow-sm transition-all"
                          >
                            <div
                              className={cn(
                                "p-2 rounded-lg shrink-0",
                                accent.tile,
                              )}
                            >
                              <Icon className="h-4 w-4" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-[13px] font-semibold text-foreground truncate group-hover:text-emerald-600 transition-colors">
                                {report.name}
                              </p>
                              <p className="text-[11px] text-muted-foreground font-medium">
                                {report.category} · opened{" "}
                                {usage[report.id]?.count || 1}×
                              </p>
                            </div>
                            <ChevronRight className="h-4 w-4 text-muted-foreground/50 group-hover:text-emerald-600 group-hover:translate-x-0.5 transition-all shrink-0" />
                          </Link>
                        );
                      })}
                    </div>
                  </section>
                )}
              {activeCategory === "All" ? (
                // Grouped All View
                CATEGORIES.map((cat) => {
                  const items = groupedReports[cat.id] || [];
                  if (items.length === 0) return null; // Don't show empty categories
                  const accent = ACCENTS[cat.accent] || ACCENTS.emerald;

                  return (
                    <section key={cat.id} className="space-y-4">
                      <div className="flex items-center justify-between px-1">
                        <div className="flex items-center gap-3">
                          <div className={cn("p-1.5 rounded-md", accent.tile)}>
                            <cat.icon className="h-4 w-4" />
                          </div>
                          <h2 className="text-sm font-semibold text-foreground">
                            {cat.label} Reports
                            <span className="ml-2 text-muted-foreground font-medium">
                              ({items.length})
                            </span>
                          </h2>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCategoryChange(cat.id)}
                          className="text-[11px] font-semibold text-muted-foreground hover:text-emerald-600 transition-colors flex items-center gap-0.5"
                        >
                          View all <ChevronRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div
                        className={cn(
                          viewMode === "grid"
                            ? "grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3.5"
                            : "flex flex-col gap-2",
                        )}
                      >
                        {items.map((report) => (
                          <ReportCard
                            key={report.id}
                            report={report}
                            toggleFavorite={toggleFavorite}
                            onOpen={recordReportOpen}
                            viewMode={viewMode}
                          />
                        ))}
                      </div>
                    </section>
                  );
                })
              ) : activeCategory === "Favorites" ? (
                <section className="space-y-4">
                  <div className="flex items-center gap-3 px-1">
                    <div className="p-1.5 rounded-md bg-amber-50 dark:bg-amber-500/10 text-amber-500">
                      <Star className="h-4 w-4 fill-current" />
                    </div>
                    <h2 className="text-sm font-semibold text-foreground">
                      Starred Reports
                    </h2>
                  </div>
                  {filteredReports.length > 0 ? (
                    <div
                      className={cn(
                        viewMode === "grid"
                          ? "grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3.5"
                          : "flex flex-col gap-2",
                      )}
                    >
                      {sortedReports.map((report) => (
                        <ReportCard
                          key={report.id}
                          report={report}
                          toggleFavorite={toggleFavorite}
                          onOpen={recordReportOpen}
                          viewMode={viewMode}
                        />
                      ))}
                    </div>
                  ) : (
                    <EmptyState
                      message="You haven't added any favorites yet. Tap the star on any report to pin it here."
                      onClear={
                        searchQuery ? () => setSearchQuery("") : undefined
                      }
                    />
                  )}
                </section>
              ) : (
                // Single Category View
                <section className="space-y-4">
                  <div className="flex items-center gap-3 px-1">
                    <div
                      className={cn(
                        "p-1.5 rounded-md",
                        accentFor(activeCategory).tile,
                      )}
                    >
                      {(() => {
                        const Icon =
                          CATEGORIES.find((c) => c.id === activeCategory)
                            ?.icon || LayoutGrid;
                        return <Icon className="h-4 w-4" />;
                      })()}
                    </div>
                    <h2 className="text-sm font-semibold text-foreground">
                      {activeCategory} Reports
                      <span className="ml-2 text-muted-foreground font-medium">
                        ({sortedReports.length})
                      </span>
                    </h2>
                  </div>
                  {sortedReports.length > 0 ? (
                    <div
                      className={cn(
                        viewMode === "grid"
                          ? "grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3.5"
                          : "flex flex-col gap-2",
                      )}
                    >
                      {sortedReports.map((report) => (
                        <ReportCard
                          key={report.id}
                          report={report}
                          toggleFavorite={toggleFavorite}
                          onOpen={recordReportOpen}
                          viewMode={viewMode}
                        />
                      ))}
                    </div>
                  ) : (
                    <EmptyState
                      onClear={() => {
                        setSearchQuery("");
                        handleCategoryChange("All");
                      }}
                    />
                  )}
                </section>
              )}

              {activeCategory === "All" && filteredReports.length === 0 && (
                <EmptyState
                  onClear={searchQuery ? () => setSearchQuery("") : undefined}
                />
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

// --- SUB-COMPONENTS ---

function ReportCard({ report, toggleFavorite, onOpen, viewMode = "grid" }) {
  const getCategoryIcon = (category) => {
    const cat = categoryById(category);
    if (!cat) return <FileText className="h-4 w-4" />;
    const Icon = cat.icon;
    return <Icon className="h-4 w-4" />;
  };
  const accent = accentFor(report.category);

  if (viewMode === "list") {
    return (
      <div
        className={cn(
          "group relative flex items-center justify-between p-3 rounded-lg border border-border bg-card hover:bg-muted/30 transition-all duration-200",
          accent.hoverBorder,
        )}
      >
        <Link
          href={report.href}
          onClick={() => onOpen?.(report.id)}
          className="absolute inset-0 z-0"
          aria-label={report.name}
        />
        <div className="flex items-center gap-3.5 min-w-0 flex-1 z-10 pointer-events-none">
          <div
            className={cn(
              "p-2 rounded-md text-muted-foreground shrink-0 bg-muted transition-colors",
              accent.hoverTile,
            )}
          >
            {getCategoryIcon(report.category)}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h3
                className={cn(
                  "text-[13px] font-semibold text-foreground truncate transition-colors",
                  accent.hoverText,
                )}
              >
                {report.name}
              </h3>
              {report.isNew && (
                <Badge className="text-[9px] px-1.5 py-0 rounded font-bold bg-emerald-600 text-white border-none shrink-0">
                  New
                </Badge>
              )}
            </div>
            <p className="text-[11px] text-muted-foreground truncate font-normal">
              {report.description}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 z-10 pl-3">
          <Badge
            variant="outline"
            className="text-[10px] font-medium text-muted-foreground hidden sm:inline-flex border-border/60"
          >
            {report.category}
          </Badge>
          <Button
            variant="ghost"
            size="icon"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              toggleFavorite(report.id);
            }}
            aria-label={
              report.isFavorite ? "Remove from favorites" : "Add to favorites"
            }
            className={cn(
              "h-7 w-7 rounded-md transition-all",
              report.isFavorite
                ? "text-amber-500 bg-amber-50 dark:bg-amber-500/10 hover:bg-amber-100"
                : "text-muted-foreground/60 hover:text-amber-500 hover:bg-amber-50",
            )}
          >
            <Star
              className={cn("h-3.5 w-3.5", report.isFavorite && "fill-current")}
            />
          </Button>
          <div className="h-7 w-7 rounded-md bg-muted flex items-center justify-center text-muted-foreground/50 group-hover:bg-emerald-600 group-hover:text-white transition-all shadow-xs">
            <ArrowUpRight className="h-3.5 w-3.5" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <Card
      className={cn(
        "group relative bg-card border border-border/80 shadow-xs hover:border-emerald-500/50 hover:shadow-sm transition-all duration-200 rounded-lg overflow-hidden cursor-pointer",
        accent.hoverBorder,
      )}
    >
      <Link
        href={report.href}
        onClick={() => onOpen?.(report.id)}
        className="absolute inset-0 z-0"
        aria-label={report.name}
      />
      <CardContent className="p-3 flex items-start gap-2.5">
        <div
          className={cn(
            "p-1.5 rounded-md text-muted-foreground transition-all duration-200 bg-muted/70 shrink-0 mt-0.5",
            accent.hoverTile,
          )}
        >
          {getCategoryIcon(report.category)}
        </div>

        <div className="min-w-0 flex-1 pr-1">
          <div className="flex items-center gap-1.5">
            <h3
              className={cn(
                "text-[12px] font-semibold text-foreground truncate transition-colors leading-tight",
                accent.hoverText,
              )}
            >
              {report.name}
            </h3>
            {report.isNew && (
              <Badge className="text-[9px] px-1 py-0 rounded font-bold bg-emerald-600 text-white border-none shrink-0 leading-none">
                New
              </Badge>
            )}
          </div>
          <p className="text-[11px] text-muted-foreground truncate mt-0.5 font-normal leading-normal">
            {report.description}
          </p>
        </div>

        <Button
          variant="ghost"
          size="icon"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            toggleFavorite(report.id);
          }}
          aria-label={
            report.isFavorite ? "Remove from favorites" : "Add to favorites"
          }
          className={cn(
            "h-6 w-6 rounded-md transition-all relative z-10 shrink-0 -mr-1 -mt-0.5",
            report.isFavorite
              ? "text-amber-500 bg-amber-50 dark:bg-amber-500/10 hover:bg-amber-100"
              : "text-muted-foreground/40 hover:text-amber-500 hover:bg-amber-50",
          )}
        >
          <Star
            className={cn("h-3 w-3", report.isFavorite && "fill-current")}
          />
        </Button>
      </CardContent>
    </Card>
  );
}

function EmptyState({ message, onClear }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center bg-card rounded-2xl border border-border border-dashed">
      <div className="h-14 w-14 bg-muted rounded-xl flex items-center justify-center mb-4 shadow-inner">
        <Search className="h-6 w-6 text-muted-foreground" />
      </div>
      <h3 className="text-sm font-semibold text-foreground tracking-tight">
        No Reports Found
      </h3>
      <p className="text-xs text-muted-foreground max-w-[260px] mt-1.5 font-medium leading-relaxed">
        {message ||
          "Try adjusting your search or category filters to find the data you need."}
      </p>
      {onClear && (
        <Button
          variant="outline"
          size="sm"
          onClick={onClear}
          className="mt-5 h-9 px-4 font-semibold text-xs"
        >
          <X className="h-3.5 w-3.5 mr-2" />
          Clear search & filters
        </Button>
      )}
    </div>
  );
}
