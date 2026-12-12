"use client";
import { pageTitle } from "@/config/brand";

import React, { useState, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { useSession } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuLabel
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import {
  Store,
  RefreshCw,
  CheckCircle2,
  ExternalLink,
  ShieldCheck,
  Package,
  ArrowRightLeft,
  Info,


  AlertCircle,
  Trash2,
  MoreVertical,
  Layers,

  ChevronsLeft,
  ChevronsRight,
  ChevronDown,
  Zap,
  TrendingUp,
  ShoppingCart,

  Activity,
  Search,
  Filter,
  Check,
  Plus,
  Clock,
  Settings2,
  HelpCircle,
  Key,
  MapPin,
  Globe,
  UserCheck,
  Save,
  CloudUpload,
  ArrowUpCircle,
  ArrowDownCircle,
  ChevronLeft,
  ChevronRight,
  Download,
  PackagePlus,
  Tags,
  Boxes,
  X,
  ArrowLeftRight
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import ProductSyncDialog from "@/components/shopify/product-sync-dialog";
import { usePermission } from "@/hooks/use-permission";

const DebouncedInput = ({ value, onChange, className, placeholder, icon: Icon, wrapperClassName }) => {
  const [localVal, setLocalVal] = useState(value || "");
  
  useEffect(() => {
    setLocalVal(value || "");
  }, [value]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (localVal !== value) {
        onChange(localVal);
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [localVal, value, onChange]);

  return (
    <div className={cn("relative flex-1", wrapperClassName)}>
      {Icon && <Icon className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />}
      <Input
        placeholder={placeholder}
        className={className}
        value={localVal}
        onChange={(e) => setLocalVal(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            onChange(localVal);
          }
        }}
      />
    </div>
  );
};

export default function ShopifySettingsPage() {
  const { data: session } = useSession();
  const { hasAnyPermission } = usePermission();
  // Match the backend's transitional permission policy, including legacy roles.
  const canViewShopify = hasAnyPermission(["shopify:view", "settings:general:update"]);
  const canConfigureShopify = hasAnyPermission(["shopify:configure", "settings:general:update"]);
  const canSyncShopify = hasAnyPermission(["shopify:sync", "settings:general:update"]);
  const canDeleteShopify = hasAnyPermission(["shopify:delete", "settings:general:update"]);
  const canImportOrders = hasAnyPermission(["shopify:orders:import", "settings:general:update"]);
  const [syncSelection, setSyncSelection] = useState(null);
  const [disableSyncIds, setDisableSyncIds] = useState(null);
  const [pushStockConfirmOpen, setPushStockConfirmOpen] = useState(false);
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");

  const [loading, setLoading] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [analytics, setAnalytics] = useState(null);
  const [products, setProducts] = useState([]);
  const [productsLoading, setProductsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedProductIds, setSelectedProductIds] = useState([]);
  const [expandedProducts, setExpandedProducts] = useState([]);

  // Pagination State for Local Inventory Sync
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Filters
  const [localSearch, setLocalSearch] = useState("");
  const [localCategoryId, setLocalCategoryId] = useState("all");
  const [localBrandId, setLocalBrandId] = useState("all");
  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);

  const [storeDetails, setStoreDetails] = useState(null);
  const [shopifyProducts, setShopifyProducts] = useState([]);
  const [shopifySearch, setShopifySearch] = useState("");
  const [shopifyStatus, setShopifyStatus] = useState("all");
  const [shopifyVendor, setShopifyVendor] = useState("");
  const [shopifyLinkStatus, setShopifyLinkStatus] = useState("all");
  const [shopifyProductsLoading, setShopifyProductsLoading] = useState(false);
  const [shopifyCurrentPage, setShopifyCurrentPage] = useState(1);
  const [shopifyPageSize, setShopifyPageSize] = useState(10);
  const [shopifyOrders, setShopifyOrders] = useState([]);
  const [recoveryDate, setRecoveryDate] = useState('');
  const [recoveryReport, setRecoveryReport] = useState(null);
  const [recoveryBusy, setRecoveryBusy] = useState(false);
  const [shopifyOrdersLoading, setShopifyOrdersLoading] = useState(false);
  const [inventoryLoaded, setInventoryLoaded] = useState(false);
  const [shopifyProductsLoaded, setShopifyProductsLoaded] = useState(false);
  const [shopifyOrdersLoaded, setShopifyOrdersLoaded] = useState(false);
  const [analyticsLoaded, setAnalyticsLoaded] = useState(false);
  const [selectedShopifyProductIds, setSelectedShopifyProductIds] = useState([]);
  const [bulkDeleteDialogOpen, setBulkDeleteDialogOpen] = useState(false);
  const [refreshSyncing, setRefreshSyncing] = useState(false);
  const [bulkActionLoading, setBulkActionLoading] = useState(false);

  // Import from Shopify (Reverse Sync) state
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importOptions, setImportOptions] = useState({
    import_new_only: false,
    overwrite_prices: false,
    as_opening_stock: true
  });
  const [importResults, setImportResults] = useState(null);

  // Product Detailed Sheet State
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetProduct, setSheetProduct] = useState(null);
  const [sheetLoading, setSheetLoading] = useState(false);
  const [priceComparison, setPriceComparison] = useState(null);
  const [priceComparisonOpen, setPriceComparisonOpen] = useState(false);
  const [priceComparisonLoading, setPriceComparisonLoading] = useState(false);
  const [pricePushLoading, setPricePushLoading] = useState(false);
  const [pricePushIds, setPricePushIds] = useState([]);
  const pricePushLock = React.useRef(false);

  const loadPriceComparison = async (productId) => {
    try {
      setPriceComparisonLoading(true);
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/shopify/shopify-products/${productId}/price-comparison`, {
        headers: { Authorization: `Bearer ${session?.accessToken}` }
      });
      const data = await response.json();
      if (!response.ok || data.status !== "success") throw new Error(data.message || "Could not compare prices");
      setPriceComparison(data.data);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setPriceComparisonLoading(false);
    }
  };

  const openPriceComparison = (productId) => {
    setPriceComparison(null);
    setPriceComparisonOpen(true);
    loadPriceComparison(productId);
  };

  const pushErpPrices = async (variantIds) => {
    if (!canSyncShopify || pricePushLock.current) return;
    if (!priceComparison || !variantIds.length) return;
    pricePushLock.current = true;
    try {
      setPricePushLoading(true);
      setPricePushIds(variantIds);
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/shopify/shopify-products/${priceComparison.product_id}/push-prices`, {
        method: "POST",
        headers: { Authorization: `Bearer ${session?.accessToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({ variant_ids: variantIds })
      });
      const data = await response.json();
      if (!response.ok || data.status !== "success") throw new Error(data.message || "Price push failed");
      const { updated, failed, skipped } = data.data;
      if (failed) toast.warning(`${updated} price(s) updated; ${failed} failed. ${data.data.errors.map(e => `${e.sku}: ${e.reason}`).join("; ")}`);
      else toast.success(`${updated} Shopify price(s) updated${skipped ? `, ${skipped} already matched` : ""}.`);
      await Promise.all([loadPriceComparison(priceComparison.product_id), fetchShopifyProducts()]);
    } catch (error) {
      toast.error(error.message);
    } finally {
      pricePushLock.current = false;
      setPricePushIds([]);
      setPricePushLoading(false);
    }
  };

  const prevInventoryParams = React.useRef({ page: 1, size: 10, field: "name", order: "ASC", search: "" });
  const prevShopifyParams = React.useRef({ search: "", status: "all", vendor: "" });

  const fetchShopifyProductDetails = async (id) => {
    try {
      setSheetLoading(true);
      setSheetOpen(true);
      setSheetProduct(null);
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/shopify/shopify-products/${id}`, {
        headers: { Authorization: `Bearer ${session?.accessToken}` }
      });
      const data = await response.json();
      if (data.status === 'success') {
        setSheetProduct(data.data);
      } else {
        toast.error(data.message || "Failed to load product details");
        setSheetOpen(false);
      }
    } catch (err) {
      toast.error("Network error while fetching product details");
      setSheetOpen(false);
    } finally {
      setSheetLoading(false);
    }
  };

  const [config, setConfig] = useState({
    shop_url: "",
    access_token: "",
    client_id: "",
    client_secret: "",
    location_id: "",
    pos_branch_id: "",
    enabled: false
  });
  const [branches, setBranches] = useState([]);
  const [connectionStatus, setConnectionStatus] = useState("idle");
  const [activeTab, setActiveTab] = useState(tabParam || "settings");

  const handleTabChange = (value) => {
    setActiveTab(value);
    router.push(`?tab=${value}`, { scroll: false });
  };
  const [sortField, setSortField] = useState("name");
  const [sortOrder, setSortOrder] = useState("ASC");


  useEffect(() => {
    if (session?.accessToken) {
      fetchConfig();
    }
  }, [session]);



  const fetchConfig = async () => {
    try {
      setLoading(true);
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/shopify/config`, {
        headers: { Authorization: `Bearer ${session?.accessToken}` }
      });
      const data = await response.json();
      if (data.status === "success" && data.data) {
        // Merge with existing config to keep empty strings for masked fields
        setConfig(prev => ({
          ...prev,
          ...data.data,
          access_token: "",
          client_secret: "", // Always clear on load for security
          pos_branch_id: data.data.pos_branch_id || ""
        }));

        if (data.data.connected) {
          setConnectionStatus("success");
        } else {
          setConnectionStatus("error");
        }
      }

      // Also fetch branches
      const branchRes = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/branches/active/list`, {
        headers: { Authorization: `Bearer ${session?.accessToken}` }
      });
      const branchData = await branchRes.json();
      if (branchData.status === "success") {
        setBranches(branchData.data || []);
      }
    } catch (error) {
      console.error("Failed to fetch Shopify config:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (connectionStatus === "success" && config.shop_url) {
      setActiveTab(canViewShopify ? "inventory" : canImportOrders ? "shopify-orders" : "settings");
      fetchAnalytics();
      fetchLocalProducts();
    } else {
      setActiveTab("settings");
    }
  }, [connectionStatus, canViewShopify, canImportOrders]);

  const fetchAnalytics = async () => {
    if (!canViewShopify) return;
    if (!session?.accessToken) return;
    try {
      setAnalyticsLoading(true);
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/shopify/analytics`, {
        headers: { Authorization: `Bearer ${session?.accessToken}` }
      });
      const data = await response.json();
      if (data.status === "success") {
        setAnalytics(data.data);
        setAnalyticsLoaded(true);
      } else {
        console.error("Analytics API Error:", data.message);
        // Don't toast here as it might be a temporary "not configured" error
      }
    } catch (error) {
      console.error("Failed to fetch analytics:", error);
      toast.error("Failed to load store analytics");
    } finally {
      setAnalyticsLoading(false);
    }
  };

  const fetchLocalProducts = async () => {
    if (!canViewShopify) return;
    try {
      setProductsLoading(true);
      let url = `${process.env.NEXT_PUBLIC_API_BASE_URL}/shopify/products?limit=all`;
      const response = await fetch(url, {
        headers: { Authorization: `Bearer ${session?.accessToken}` }
      });
      const data = await response.json();
      if (data.status === "success") {
        setProducts(data.data.data);
        setInventoryLoaded(true);
      }
    } catch (error) {
      console.error("Failed to fetch products:", error);
    } finally {
      setProductsLoading(false);
    }
  };



  useEffect(() => {
    if (activeTab === "inventory" && !inventoryLoaded) {
      fetchLocalProducts();
    }
  }, [activeTab, inventoryLoaded]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, pageSize, sortField, sortOrder]);

  const handleSort = (field) => {
    if (sortField === field) {
      setSortOrder(sortOrder === "ASC" ? "DESC" : "ASC");
    } else {
      setSortField(field);
      setSortOrder("ASC");
    }
    setCurrentPage(1);
  };

  const fetchMasterData = async () => {
    if (!session?.accessToken) return;
    try {
      const [catRes, brandRes] = await Promise.all([
        fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/categories`, {
          headers: { Authorization: `Bearer ${session?.accessToken}` }
        }),
        fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/brands`, {
          headers: { Authorization: `Bearer ${session?.accessToken}` }
        })
      ]);
      const [catData, brandData] = await Promise.all([catRes.json(), brandRes.json()]);
      if (catData.status === "success" && Array.isArray(catData.data)) setCategories(catData.data);
      if (brandData.status === "success" && Array.isArray(brandData.data)) setBrands(brandData.data);
    } catch (error) {
      console.error("Failed to fetch master data:", error);
    }
  };

  useEffect(() => {
    if (session?.accessToken) {
      fetchMasterData();
    }
  }, [session]);

  const updateProductStatus = async (productId, status) => {
    if (!canSyncShopify || syncing) return;
    try {
      setSyncing(true);
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/shopify/products/update-status`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${session?.accessToken}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ product_id: productId, status })
      });
      const data = await response.json();
      if (data.status === "success") {
        toast.success(`Product status updated to ${status}`);
        fetchShopifyProducts();
      } else {
        toast.error(data.message || "Failed to update status");
      }
    } catch (error) {
      toast.error("Error updating product status");
    } finally {
      setSyncing(false);
    }
  };

  const deleteShopifyProduct = async (productId, localProductId = null) => {
    if (!canDeleteShopify || syncing) return;
    if (!confirm("Are you sure you want to remove this product from Shopify? This cannot be undone.")) return;
    try {
      setSyncing(true);
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/shopify/products/delete`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${session?.accessToken}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ product_id: productId, local_product_id: localProductId })
      });
      const data = await response.json();
      if (data.status === "success") {
        toast.success(localProductId
          ? "Product removed from Shopify and unlinked from Inventory Sync."
          : "Product removed from Shopify."
        );
        fetchShopifyProducts();
        fetchLocalProducts();
        fetchAnalytics();
      } else {
        toast.error(data.message || "Failed to delete product");
      }
    } catch (error) {
      toast.error("Error deleting product");
    } finally {
      setSyncing(false);
    }
  };

  const bulkUnlinkShopifyProducts = async () => {
    if (!canSyncShopify || bulkActionLoading) return;
    const toUnlink = shopifyProducts
      .filter(p => selectedShopifyProductIds.includes(p.id) && p.local_match?.id)
      .map(p => p.local_match.product_id || p.local_match.id);

    if (toUnlink.length === 0) {
      toast.warning("None of the selected products have a local POS match to unlink.");
      return;
    }

    try {
      setBulkActionLoading(true);
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/shopify/products/sync`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${session?.accessToken}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ product_ids: toUnlink, enabled: false })
      });
      const data = await response.json();
      if (data.status === "success") {
        const skipped = selectedShopifyProductIds.length - toUnlink.length;
        if (skipped > 0) {
          toast.success(`Unlinked ${toUnlink.length} product(s) from POS. ${skipped} had no local match and were skipped.`);
        } else {
          toast.success(`${toUnlink.length} product(s) unlinked from POS sync.`);
        }
        fetchShopifyProducts();
        fetchLocalProducts();
        fetchAnalytics();
        setSelectedShopifyProductIds([]);
      } else {
        toast.error(data.message || "Failed to unlink products");
      }
    } catch (error) {
      toast.error("Error unlinking products");
    } finally {
      setBulkActionLoading(false);
    }
  };

  const bulkDeleteShopifyProducts = async () => {
    if (!canDeleteShopify || bulkActionLoading) return;
    try {
      setBulkActionLoading(true);
      // Collect local product IDs for all selected products that have a local match
      const localProductIds = shopifyProducts
        .filter(p => selectedShopifyProductIds.includes(p.id) && p.local_match?.id)
        .map(p => p.local_match.product_id || p.local_match.id);

      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/shopify/products/bulk-delete`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${session?.accessToken}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ product_ids: selectedShopifyProductIds, local_product_ids: localProductIds })
      });
      const data = await response.json();
      if (data.status === "success") {
        const { deleted, failed } = data.data;
        if (failed > 0) {
          toast.warning(`Removed ${deleted} product(s) from Shopify and unlinked products. ${failed} failed.`);
        } else {
          toast.success(`${deleted} product(s) removed from Shopify. Linked products have been unlinked.`);
        }
        fetchShopifyProducts();
        fetchLocalProducts();
        fetchAnalytics();
        setSelectedShopifyProductIds([]);
      } else {
        toast.error(data.message || "Bulk delete failed");
      }
    } catch (error) {
      toast.error("Error during bulk remove");
    } finally {
      setBulkActionLoading(false);
      setBulkDeleteDialogOpen(false);
    }
  };

  const bulkImportShopifyProducts = async () => {
    if (!canSyncShopify || bulkActionLoading || selectedShopifyProductIds.length === 0) return;
    try {
      setBulkActionLoading(true);
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/shopify/pull`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${session?.accessToken}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          shopify_product_ids: selectedShopifyProductIds,
          import_new_only: false,
          overwrite_prices: false,
          as_opening_stock: true
        })
      });
      const data = await response.json();
      if (data.status === "success") {
        if (data.data?.failed) {
          toast.error(`${data.data.failed} product(s) could not be imported: ${data.data.errors?.[0]?.error || 'See server logs'}`);
          return;
        }
        toast.success(data.message || "Selected products imported to ERP!");
        fetchShopifyProducts();
        fetchLocalProducts();
        fetchAnalytics();
        setSelectedShopifyProductIds([]);
      } else {
        toast.error(data.message || "Import to ERP failed");
      }
    } catch (error) {
      toast.error("Error importing selected products to ERP");
    } finally {
      setBulkActionLoading(false);
    }
  };

  const runImportFromShopify = async () => {
    if (!canSyncShopify || importing) return;
    try {
      setImporting(true);
      setImportResults(null);
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/shopify/pull`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${session?.accessToken}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(importOptions)
      });
      const data = await response.json();
      if (data.status === "success") {
        setImportResults(data.data);
        toast.success(data.message || "Import complete!");
        fetchLocalProducts();
        fetchAnalytics();
      } else {
        toast.error(data.message || "Import failed");
      }
    } catch (error) {
      toast.error("Error during import from Shopify");
    } finally {
      setImporting(false);
    }
  };

  const refreshSyncStatus = async () => {
    if (!canSyncShopify || refreshSyncing) return;
    try {
      setRefreshSyncing(true);
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/shopify/products/refresh-sync`, {
        method: "POST",
        headers: { Authorization: `Bearer ${session?.accessToken}`, "Content-Type": "application/json" }
      });
      const data = await response.json();
      if (data.status === "success") {
        if (data.data.unlinked > 0) {
          toast.success(`Sync refreshed: ${data.data.unlinked} orphan product(s) auto-unlinked.`);
        } else {
          toast.success(`All ${data.data.checked} synced product(s) confirmed active on Shopify.`);
        }
        fetchLocalProducts();
        fetchShopifyProducts();
        fetchAnalytics();
      } else {
        toast.error(data.message || "Refresh sync failed");
      }
    } catch (error) {
      toast.error("Error refreshing sync status");
    } finally {
      setRefreshSyncing(false);
    }
  };

  const fetchStoreDetails = async () => {
    if (!session?.accessToken) return;
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/shopify/store-details`, {
        headers: { Authorization: `Bearer ${session?.accessToken}` }
      });
      const data = await response.json();
      if (data.status === "success") {
        setStoreDetails(data.data);
      }
    } catch (error) {
      console.error("Failed to fetch store details:", error);
    }
  };

  useEffect(() => {
    if (connectionStatus === "success") {
      fetchStoreDetails();
    }
  }, [connectionStatus]);

  useEffect(() => {
    const baseTitle = pageTitle("Shopify Integration");
    if (connectionStatus === "success" && storeDetails?.name) {
      document.title = pageTitle(`${storeDetails.name} - Shopify Sync`);
    } else {
      document.title = baseTitle;
    }
  }, [connectionStatus, storeDetails]);

  const fetchShopifyProducts = async () => {
    if (!canViewShopify) return;
    if (!session?.accessToken) return;
    try {
      setShopifyProductsLoading(true);
      let allProducts = [];
      let pageInfo = "";
      let hasMore = true;

      while (hasMore) {
        let url = `${process.env.NEXT_PUBLIC_API_BASE_URL}/shopify/shopify-products?limit=250`;
        if (pageInfo) {
          url += `&page_info=${pageInfo}`;
        }

        const response = await fetch(url, {
          headers: { Authorization: `Bearer ${session?.accessToken}` }
        });
        const data = await response.json();
        
        if (data.status === "success") {
          allProducts = [...allProducts, ...(data.data.products || [])];
          pageInfo = data.data.next_page_info;
          hasMore = !!pageInfo;
        } else {
          hasMore = false;
          if (allProducts.length === 0) {
            toast.error(data.message || "Failed to load products from Shopify");
          }
        }
      }

      setShopifyProducts(allProducts);
      setShopifyProductsLoaded(true);
    } catch (error) {
      console.error("Failed to fetch shopify products:", error);
      toast.error("Failed to load products from Shopify");
    } finally {
      setShopifyProductsLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === "shopify-products" && !shopifyProductsLoaded) {
      fetchShopifyProducts();
    }
  }, [activeTab, shopifyProductsLoaded]);

  useEffect(() => {
    setShopifyCurrentPage(1);
  }, [shopifySearch, shopifyStatus, shopifyVendor, shopifyLinkStatus]);

  const fetchShopifyOrders = async () => {
    if (!canViewShopify && !canImportOrders) return;
    if (!session?.accessToken) return;
    try {
      setShopifyOrdersLoading(true);
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/shopify/shopify-orders`, {
        headers: { Authorization: `Bearer ${session?.accessToken}` }
      });
      const data = await response.json();
      if (data.status === "success") {
        setShopifyOrders(data.data);
        setShopifyOrdersLoaded(true);
      }
    } catch (error) {
      console.error("Failed to fetch shopify orders:", error);
      toast.error("Failed to load orders from Shopify");
    } finally {
      setShopifyOrdersLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === "shopify-products") {
      if (!shopifyProductsLoaded) fetchShopifyProducts();
    } else if (activeTab === "shopify-orders") {
      if (!shopifyOrdersLoaded) fetchShopifyOrders();
    } else if (activeTab === "analytics") {
      if (!analyticsLoaded) fetchAnalytics();
    }
  }, [activeTab]);

  const handleSave = async () => {
    if (!canConfigureShopify || loading) return;
    if (!config.pos_branch_id) {
      toast.error('Select a POS Branch. Shopify sales and stock need a branch.');
      return;
    }
    try {
      setLoading(true);

      // Save Config
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/shopify/config`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session?.accessToken}`
        },
        body: JSON.stringify({
          shop_url: config.shop_url,
          access_token: config.access_token,
          client_id: config.client_id,
          client_secret: config.client_secret,
          location_id: config.location_id,
          pos_branch_id: config.pos_branch_id,
          enabled: config.enabled
        })
      });


      const data = await response.json();
      if (data.status === "success") {
        toast.success("Settings synchronized successfully");
        setConnectionStatus("success");
        fetchAnalytics();
        fetchLocalProducts();
      } else {
        toast.error(data.message || "Failed to save configuration");
        setConnectionStatus("error");
      }
    } catch (error) {
      toast.error("An error occurred while saving");
      setConnectionStatus("error");
    } finally {
      setLoading(false);
    }
  };

  const recoverOrders = async (dryRun) => {
    if (!canImportOrders || recoveryBusy) return;
    setRecoveryBusy(true);
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/shopify/backfill-orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.accessToken}` },
        body: JSON.stringify({ dry_run: dryRun, max_orders: 20, order_ids: dryRun ? undefined : recoveryReport.orders.map(order => String(order.shopify_order_id)), created_at_min: recoveryDate ? `${recoveryDate}T00:00:00+05:30` : null })
      });
      const data = await response.json();
      if (!response.ok || data.status !== 'success') throw new Error(data.message || 'Recovery failed');
      setRecoveryReport(data.data);
      toast.success(data.message);
    } catch (error) {
      setRecoveryReport(null);
      toast.error(error.message);
    } finally {
      setRecoveryBusy(false);
    }
  };

  const handleDisconnect = async () => {
    if (!canConfigureShopify || loading) return;
    try {
      setLoading(true);
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/shopify/disconnect`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${session?.accessToken}`,
          "Content-Type": "application/json"
        }
      });
      const data = await response.json();
      if (data.status === "success") {
        toast.success("Shopify store disconnected successfully");
        setConnectionStatus("idle");
        setConfig({
          shop_url: "",
          access_token: "",
          client_id: "",
          client_secret: "",
          location_id: "",
          pos_branch_id: "",
          enabled: false
        });
        setStoreDetails(null);
        setAnalytics(null);
        setProducts([]);
        setShopifyProducts([]);
        setShopifyOrders([]);
        setInventoryLoaded(false);
        setShopifyProductsLoaded(false);
        setShopifyOrdersLoaded(false);
        setAnalyticsLoaded(false);
        setActiveTab("settings");
      } else {
        toast.error(data.message || "Failed to disconnect store");
      }
    } catch (error) {
      console.error("Disconnect Error:", error);
      toast.error("Error disconnecting Shopify store");
    } finally {
      setLoading(false);
    }
  };

  const testConnection = async () => {
    if (!canConfigureShopify || verifying) return;
    try {
      setVerifying(true);
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/shopify/verify`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session?.accessToken}`
        },
        body: JSON.stringify({
          shop_url: config.shop_url,
          access_token: config.access_token
        })
      });
      const data = await response.json();
      if (data.status === "success") {
        toast.success(`Connected to ${data.data.name}`);
      } else {
        toast.error(data.message || "Connection failed");
        setConnectionStatus("error");
      }
    } catch (error) {
      toast.error("Connection test failed");
      setConnectionStatus("error");
    } finally {
      setVerifying(false);
    }
  };

  const runPushSync = () => {
    if (!canSyncShopify || syncing) return;
    setPushStockConfirmOpen(true);
  };

  const confirmPushSync = async () => {
    if (!canSyncShopify || syncing) return;
    try {
      setSyncing(true);
      
      const payload = selectedProductIds?.length > 0 ? { product_ids: selectedProductIds } : {};
      
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/shopify/push`, {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          Authorization: `Bearer ${session?.accessToken}` 
        },
        body: Object.keys(payload).length > 0 ? JSON.stringify(payload) : undefined
      });
      const data = await response.json();
      if (data.status === "success") {
        const { pushed = 0, failed = 0, skipped = 0 } = data.data;
        const message = `Stock update: ${pushed} updated, ${failed} failed, ${skipped} skipped`;
        if (failed || skipped || !pushed) toast.warning(message);
        else toast.success(message);
        if (!failed && !skipped) setSelectedProductIds([]);
        setPushStockConfirmOpen(false);
        fetchAnalytics();
      } else {
        toast.error(data.message || "Push sync failed");
      }
    } catch (error) {
      toast.error("An error occurred during push sync");
    } finally {
      setSyncing(false);
    }
  };

  const toggleProductSync = async (productIds, enabled) => {
    if (syncing || syncSelection) return;
    if (enabled) {
      setSyncSelection([...new Set(productIds)]);
      return;
    }
    if (!canSyncShopify || !productIds?.length) return;
    setDisableSyncIds([...new Set(productIds)]);
  };

  const confirmDisableSync = async () => {
    if (!canSyncShopify || !disableSyncIds?.length) return;
    const productIds = disableSyncIds;
    try {
      setProductsLoading(true);

      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/shopify/products/sync`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session?.accessToken}`
        },
        body: JSON.stringify({ product_ids: productIds, enabled: false })
      });
      const data = await response.json();
      if (!response.ok || data.status !== "success") throw new Error(data.message || "Failed to disable sync");
      toast.success("Selected products disabled from sync");

      setDisableSyncIds(null);
      fetchLocalProducts();
      fetchShopifyProducts();   // refresh Shopify tab so local_match link status updates immediately
      fetchAnalytics();
      setSelectedProductIds([]);
    } catch (error) {
      toast.error("Failed to update sync status");
      setSyncing(false);
    } finally {
      setProductsLoading(false);
    }
  };

  const toggleProductExpand = (productId) => {
    if (expandedProducts.includes(productId)) {
      setExpandedProducts(expandedProducts.filter(id => id !== productId));
    } else {
      setExpandedProducts([...expandedProducts, productId]);
    }
  };

  const filteredProducts = useMemo(() => {
    let result = products || [];

    if (searchQuery) {
      const lowerQuery = searchQuery.toLowerCase();
      result = result.filter(p =>
        p.name?.toLowerCase().includes(lowerQuery) ||
        p.sku?.toLowerCase().includes(lowerQuery) ||
        p.code?.toLowerCase().includes(lowerQuery) ||
        p.barcode?.toLowerCase().includes(lowerQuery) ||
        p.variants?.some(v =>
          v.name?.toLowerCase().includes(lowerQuery) ||
          v.sku?.toLowerCase().includes(lowerQuery) ||
          v.barcode?.toLowerCase().includes(lowerQuery)
        )
      );
    }

    result = [...result].sort((a, b) => {
      let aVal, bVal;
      if (sortField === "stock") {
        aVal = a.variants?.reduce((sum, v) => sum + (v.stocks?.reduce((s, st) => s + parseFloat(st.quantity || 0), 0) || 0), 0) || 0;
        bVal = b.variants?.reduce((sum, v) => sum + (v.stocks?.reduce((s, st) => s + parseFloat(st.quantity || 0), 0) || 0), 0) || 0;
      } else if (sortField === "sku") {
        aVal = a.code || a.sku || "";
        bVal = b.code || b.sku || "";
      } else {
        aVal = a.name || "";
        bVal = b.name || "";
      }

      if (typeof aVal === 'string') {
        aVal = aVal.toLowerCase();
        bVal = bVal.toLowerCase();
      }

      if (aVal < bVal) return sortOrder === "ASC" ? -1 : 1;
      if (aVal > bVal) return sortOrder === "ASC" ? 1 : -1;
      return 0;
    });

    return result;
  }, [products, searchQuery, sortField, sortOrder]);

  const totalItems = filteredProducts.length;
  const totalPages = Math.ceil(totalItems / pageSize) || 1;
  const paginatedProducts = filteredProducts.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const filteredShopifyProducts = useMemo(() => {
    let result = shopifyProducts || [];

    if (shopifySearch) {
      const lowerQuery = shopifySearch.toLowerCase();
      result = result.filter(p => 
        p.title?.toLowerCase().includes(lowerQuery) ||
        p.variants?.some(v => v.sku?.toLowerCase().includes(lowerQuery) || v.barcode?.toLowerCase().includes(lowerQuery))
      );
    }

    if (shopifyStatus !== "all") {
      result = result.filter(p => p.status?.toLowerCase() === shopifyStatus.toLowerCase());
    }

    if (shopifyVendor) {
      const lowerVendor = shopifyVendor.toLowerCase();
      result = result.filter(p => p.vendor?.toLowerCase().includes(lowerVendor));
    }

    if (shopifyLinkStatus !== "all") {
      if (shopifyLinkStatus === "linked") {
        result = result.filter(p => !!p.local_match);
      } else if (shopifyLinkStatus === "unlinked") {
        result = result.filter(p => !p.local_match);
      }
    }

    return result;
  }, [shopifyProducts, shopifySearch, shopifyStatus, shopifyVendor, shopifyLinkStatus]);

  const shopifyTotalItems = filteredShopifyProducts.length;
  const shopifyTotalPages = Math.ceil(shopifyTotalItems / shopifyPageSize) || 1;
  const paginatedShopifyProducts = filteredShopifyProducts.slice((shopifyCurrentPage - 1) * shopifyPageSize, shopifyCurrentPage * shopifyPageSize);



  const stats = [
    {
      label: "Shopify Products",
      val: analytics?.shopify_products || "0",
      desc: "Live inventory listings",
      icon: Package,
      gradient: "from-emerald-500 to-teal-400",
    },
    {
      label: "Total Store Orders",
      val: analytics?.shopify_orders || "0",
      desc: "Successful transactions",
      icon: ShoppingCart,
      gradient: "from-blue-500 to-indigo-400",
    },
    {
      label: "Linked Variants",
      val: analytics?.linked_local_variants || "0",
      desc: "Active industrial syncs",
      icon: Layers,
      gradient: "from-amber-500 to-orange-400",
    },
    {
      label: "Sync Activity",
      val: analytics?.sync_status || "Inactive",
      desc: "Real-time bridge status",
      icon: Activity,
      gradient: analytics?.sync_status === 'Active' ? "from-violet-500 to-purple-400" : "from-zinc-500 to-zinc-400",
    }
  ];

  return (
    <div className="min-h-screen bg-[#f6f6f7] dark:bg-zinc-950 font-sans antialiased">
      {syncSelection && <ProductSyncDialog
        productIds={syncSelection}
        token={session?.accessToken}
        canSync={canSyncShopify}
        onClose={() => setSyncSelection(null)}
        onComplete={async () => {
          await Promise.all([fetchLocalProducts(), fetchShopifyProducts(), fetchAnalytics()]);
          setSelectedProductIds([]);
        }}
      />}

      <AlertDialog
        open={!!disableSyncIds}
        onOpenChange={(open) => {
          if (!open && !productsLoading) setDisableSyncIds(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Turn off Shopify sync?</AlertDialogTitle>
            <AlertDialogDescription>
              This will stop POS sales and GRNs from updating Shopify for{" "}
              <span className="font-semibold text-foreground">
                {disableSyncIds?.length || 0} selected product{disableSyncIds?.length === 1 ? "" : "s"}
              </span>
              . Nothing will be deleted from your Shopify store, and you can turn sync back on anytime.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={productsLoading}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                confirmDisableSync();
              }}
              disabled={productsLoading}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              {productsLoading ? "Turning Off..." : "Yes, Turn Off Sync"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={pushStockConfirmOpen}
        onOpenChange={(open) => {
          if (!open && !syncing) setPushStockConfirmOpen(false);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {selectedProductIds?.length > 0
                ? `Update Shopify stock for ${selectedProductIds.length} product${selectedProductIds.length === 1 ? "" : "s"}?`
                : "Update stock for all synced products?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {selectedProductIds?.length > 0
                ? "This will overwrite Shopify inventory with your current POS stock counts for the selected synced products."
                : "No products are selected, so this will overwrite Shopify inventory with your current POS stock counts for ALL synced products. This may take a few minutes."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={syncing}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                confirmPushSync();
              }}
              disabled={syncing}
              className="bg-[#008060] hover:bg-[#006e52] text-white"
            >
              {syncing ? "Updating Stock..." : "Yes, Update Stock"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {/* Header */}
      <div id="shopify-header" className="bg-white dark:bg-zinc-900 border-b border-[#dfe3e8] dark:border-zinc-800 px-8 py-4 sticky top-0 z-20 shadow-xs">
        <div className="max-w-[1400px] mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="h-10 w-10 bg-[#008060] rounded-lg flex items-center justify-center shadow-sm">
              <Store className="size-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-[#202223] dark:text-zinc-100 flex items-center gap-2">
                {storeDetails ? storeDetails.name : "Shopify Integration"}
                {connectionStatus === "success" && (
                  <CheckCircle2 className="size-4 text-[#008060]" />
                )}
              </h1>
              <p className="text-xs text-[#6d7175] dark:text-zinc-400 font-medium mt-0.5 leading-none">
                {storeDetails ? `${storeDetails.domain} • ${storeDetails.email}` : "Industrial POS Analytics"}
              </p>
            </div>
          </div>

          <TooltipProvider delayDuration={200}>
            <div className="flex flex-wrap items-center gap-2.5">
              {selectedProductIds.length > 0 && (
                <div className="flex items-center gap-2 animate-in slide-in-from-right-4 duration-300">
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        className="h-9 text-xs font-semibold px-3.5 rounded-lg bg-[#008060] hover:bg-[#006e52] text-white flex items-center gap-2"
                        onClick={() => toggleProductSync(selectedProductIds, true)}
                        disabled={syncing || !!syncSelection}
                      >
                        <CloudUpload className="size-3.5" />
                        Publish / Link ({selectedProductIds.length})
                        <AlertCircle className="size-3.5 opacity-80" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent side="bottom" className="max-w-xs text-xs">
                      Check if selected products are new or already on Shopify. Nothing changes until you confirm in the popup.
                    </TooltipContent>
                  </Tooltip>

                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="outline"
                        className="h-9 text-xs font-semibold px-3.5 border-[#dfe3e8] text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg flex items-center gap-1.5"
                        onClick={() => toggleProductSync(selectedProductIds, false)}
                        disabled={!canSyncShopify || syncing || productsLoading || !!syncSelection}
                      >
                        Turn Off Sync
                        <AlertCircle className="size-3.5 opacity-75" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent side="bottom" className="max-w-xs text-xs">
                      Stops POS sales from updating Shopify for these items. Nothing is deleted from Shopify.
                    </TooltipContent>
                  </Tooltip>
                </div>
              )}

              <div className="h-7 w-px bg-[#dfe3e8] dark:bg-zinc-800 mx-0.5 hidden sm:block" />

              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    id="push-stock-btn"
                    variant="outline"
                    className="h-9 text-xs font-bold px-3.5 rounded-lg border-[#008060]/40 bg-[#008060]/5 text-[#008060] hover:bg-[#008060]/10 flex items-center gap-2"
                    onClick={runPushSync}
                    disabled={!canSyncShopify || syncing || productsLoading || !!syncSelection}
                  >
                    {syncing ? <RefreshCw className="size-3.5 animate-spin" /> : <Zap className="size-3.5" />}
                    {selectedProductIds?.length > 0 ? `Update Stock (${selectedProductIds.length})` : "Update All Stock"}
                    <AlertCircle className="size-3.5 opacity-75" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="bottom" className="max-w-xs text-xs">
                  Sends your current POS stock counts to Shopify for synced products. May take a few minutes for large selections.
                </TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="outline"
                    className="h-9 text-xs font-bold border-[#dfe3e8] px-3.5 rounded-lg bg-white dark:bg-zinc-900 flex items-center gap-2"
                    onClick={() => { setImportResults(null); setImportDialogOpen(true); }}
                    disabled={!canSyncShopify || importing || syncing || !!syncSelection}
                  >
                    <Download className="size-3.5 text-[#008060]" />
                    Import from Shopify
                    <AlertCircle className="size-3.5 text-muted-foreground" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="bottom" className="max-w-xs text-xs">
                  Pulls products and stock from your Shopify store into this ERP.
                </TooltipContent>
              </Tooltip>
            </div>
          </TooltipProvider>

          {/* ── Authentic Shopify Polaris Import Dialog ── */}
          {importDialogOpen && typeof document !== 'undefined' && createPortal(
            <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 backdrop-blur-xs transition-opacity duration-200 p-4">
              <div className="bg-white dark:bg-[#1a1b1e] rounded-2xl shadow-2xl border border-[#dcdfe3] dark:border-[#2e3035] w-full max-w-[540px] overflow-hidden flex flex-col font-sans transition-all">
                
                {/* Polaris Header */}
                <div className="px-6 py-4 flex items-center justify-between border-b border-[#e1e3e5] dark:border-[#2e3035] bg-white dark:bg-[#1a1b1e]">
                  <div className="flex items-center gap-3">
                    <div className="size-9 rounded-lg bg-[#f1f2f4] dark:bg-[#25272c] border border-[#dcdfe3] dark:border-[#383a40] flex items-center justify-center text-[#303030] dark:text-[#f3f4f6] shrink-0">
                      <Download className="size-4.5 text-[#303030] dark:text-[#f3f4f6]" />
                    </div>
                    <div>
                      <h2 className="text-[15px] font-bold text-[#1a1a1a] dark:text-[#f3f4f6] tracking-tight">Import from Shopify</h2>
                      <p className="text-[12px] text-[#616161] dark:text-[#9ca3af]">Pull products &amp; inventory directly into your POS.</p>
                    </div>
                  </div>
                  {!importing && !importResults && (
                    <button 
                      onClick={() => setImportDialogOpen(false)}
                      className="size-7.5 flex items-center justify-center rounded-lg hover:bg-[#f1f2f4] dark:hover:bg-[#25272c] text-[#616161] dark:text-[#9ca3af] transition-colors"
                      title="Close"
                    >
                      <X className="size-4" />
                    </button>
                  )}
                </div>

                {/* Options Segment */}
                {!importing && !importResults && (
                  <div className="p-6 space-y-4 bg-[#fbfbfb] dark:bg-[#151619]">
                    <div className="space-y-2.5">
                      {/* Option 1: Import New Items Only */}
                      <label className={cn(
                        "flex items-start gap-3.5 p-3.5 rounded-xl border cursor-pointer transition-all bg-white dark:bg-[#1a1b1e]",
                        importOptions.import_new_only 
                          ? "border-[#005bd3] dark:border-[#4790fd] ring-1 ring-[#005bd3]/20 shadow-xs" 
                          : "border-[#dcdfe3] dark:border-[#2e3035] hover:border-[#8c9196] dark:hover:border-[#4b4e57]"
                      )}>
                        <div className="pt-0.5">
                          <input
                            type="checkbox"
                            checked={importOptions.import_new_only}
                            onChange={(e) => setImportOptions(p => ({ ...p, import_new_only: e.target.checked }))}
                            className="size-4 rounded border-[#c9cccf] dark:border-[#383a40] text-[#005bd3] focus:ring-[#005bd3] cursor-pointer"
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-[13px] font-semibold text-[#1a1a1a] dark:text-[#f3f4f6] leading-snug">
                            Import New Items Only
                          </p>
                          <p className="text-[12px] text-[#616161] dark:text-[#9ca3af] leading-relaxed mt-0.5">
                            Skip products that already have a matching SKU or barcode in your POS.
                          </p>
                        </div>
                      </label>

                      {/* Option 2: Overwrite Prices */}
                      <label className={cn(
                        "flex items-start gap-3.5 p-3.5 rounded-xl border cursor-pointer transition-all bg-white dark:bg-[#1a1b1e]",
                        importOptions.overwrite_prices 
                          ? "border-[#005bd3] dark:border-[#4790fd] ring-1 ring-[#005bd3]/20 shadow-xs" 
                          : "border-[#dcdfe3] dark:border-[#2e3035] hover:border-[#8c9196] dark:hover:border-[#4b4e57]"
                      )}>
                        <div className="pt-0.5">
                          <input
                            type="checkbox"
                            checked={importOptions.overwrite_prices}
                            onChange={(e) => setImportOptions(p => ({ ...p, overwrite_prices: e.target.checked }))}
                            className="size-4 rounded border-[#c9cccf] dark:border-[#383a40] text-[#005bd3] focus:ring-[#005bd3] cursor-pointer"
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-[13px] font-semibold text-[#1a1a1a] dark:text-[#f3f4f6] leading-snug">
                            Overwrite Prices
                          </p>
                          <p className="text-[12px] text-[#616161] dark:text-[#9ca3af] leading-relaxed mt-0.5">
                            Update the local retail selling price &amp; MRP using live Shopify prices.
                          </p>
                        </div>
                      </label>

                      {/* Option 3: Sync Inventory Levels */}
                      <label className={cn(
                        "flex items-start gap-3.5 p-3.5 rounded-xl border cursor-pointer transition-all bg-white dark:bg-[#1a1b1e]",
                        importOptions.as_opening_stock 
                          ? "border-[#005bd3] dark:border-[#4790fd] ring-1 ring-[#005bd3]/20 shadow-xs" 
                          : "border-[#dcdfe3] dark:border-[#2e3035] hover:border-[#8c9196] dark:hover:border-[#4b4e57]"
                      )}>
                        <div className="pt-0.5">
                          <input
                            type="checkbox"
                            checked={importOptions.as_opening_stock}
                            onChange={(e) => setImportOptions(p => ({ ...p, as_opening_stock: e.target.checked }))}
                            className="size-4 rounded border-[#c9cccf] dark:border-[#383a40] text-[#005bd3] focus:ring-[#005bd3] cursor-pointer"
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-[13px] font-semibold text-[#1a1a1a] dark:text-[#f3f4f6] leading-snug">
                            Sync Inventory Levels
                          </p>
                          <p className="text-[12px] text-[#616161] dark:text-[#9ca3af] leading-relaxed mt-0.5">
                            Add Shopify inventory quantities directly to your POS branch stock ledger.
                          </p>
                        </div>
                      </label>
                    </div>

                    {/* Polaris Warning Banner */}
                    <div className="flex items-start gap-2.5 bg-[#fef7e0] dark:bg-amber-950/30 border border-[#f5d982] dark:border-amber-800/50 rounded-xl p-3 text-[#5c4400] dark:text-amber-300">
                      <AlertCircle className="size-4 shrink-0 text-[#966b00] dark:text-amber-400 mt-0.5" />
                      <p className="text-[12px] leading-relaxed font-normal">
                        This action will fetch the entire product catalog from Shopify. Depending on your store catalog size, this may take a moment.
                      </p>
                    </div>
                  </div>
                )}

                {/* Progress State (Polaris Spinner) */}
                {importing && (
                  <div className="p-12 flex flex-col items-center justify-center gap-4 text-center min-h-[320px] bg-white dark:bg-[#1a1b1e]">
                    <div className="size-12 rounded-full bg-[#f1f2f4] dark:bg-[#222428] border border-[#dcdfe3] dark:border-[#383a40] flex items-center justify-center">
                      <RefreshCw className="size-5 text-[#005bd3] dark:text-[#4790fd] animate-spin" />
                    </div>
                    <div className="space-y-1">
                      <p className="text-[14px] font-semibold text-[#1a1a1a] dark:text-[#f3f4f6]">Importing from Shopify...</p>
                      <p className="text-[12px] text-[#616161] dark:text-[#9ca3af]">Fetching products, variants, and inventory levels.</p>
                    </div>
                  </div>
                )}

                {/* Success Results State (Polaris Clean Summary) */}
                {importResults && !importing && (
                  <div className="p-6 space-y-5 bg-white dark:bg-[#1a1b1e]">
                    <div className="flex items-center gap-3 p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 text-emerald-800 dark:text-emerald-300">
                      <CheckCircle2 className="size-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      <div>
                        <h3 className="text-[13px] font-semibold">Import completed successfully</h3>
                        <p className="text-[12px] text-emerald-700/90 dark:text-emerald-400/90">Your POS inventory is now synced with Shopify.</p>
                      </div>
                    </div>
                    
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      <div className="bg-[#f7f7f8] dark:bg-[#222428] border border-[#e1e3e5] dark:border-[#2e3035] rounded-xl p-3 text-center">
                        <p className="text-[20px] font-bold text-[#1a1a1a] dark:text-[#f3f4f6]">{importResults.imported}</p>
                        <p className="text-[11px] font-medium text-[#616161] dark:text-[#9ca3af] uppercase tracking-wider mt-0.5">New Items</p>
                      </div>
                      <div className="bg-[#f7f7f8] dark:bg-[#222428] border border-[#e1e3e5] dark:border-[#2e3035] rounded-xl p-3 text-center">
                        <p className="text-[20px] font-bold text-[#005bd3] dark:text-[#4790fd]">{importResults.updated}</p>
                        <p className="text-[11px] font-medium text-[#616161] dark:text-[#9ca3af] uppercase tracking-wider mt-0.5">Updated</p>
                      </div>
                      <div className="bg-[#f7f7f8] dark:bg-[#222428] border border-[#e1e3e5] dark:border-[#2e3035] rounded-xl p-3 text-center">
                        <p className="text-[20px] font-bold text-[#616161] dark:text-[#9ca3af]">{importResults.skipped}</p>
                        <p className="text-[11px] font-medium text-[#616161] dark:text-[#9ca3af] uppercase tracking-wider mt-0.5">Skipped</p>
                      </div>
                      <div className="bg-[#f7f7f8] dark:bg-[#222428] border border-[#e1e3e5] dark:border-[#2e3035] rounded-xl p-3 text-center">
                        <p className="text-[20px] font-bold text-rose-600 dark:text-rose-400">{importResults.failed}</p>
                        <p className="text-[11px] font-medium text-[#616161] dark:text-[#9ca3af] uppercase tracking-wider mt-0.5">Failed</p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Polaris Footer Action Bar */}
                <div className="flex items-center justify-end gap-2.5 px-6 py-3.5 bg-white dark:bg-[#1a1b1e] border-t border-[#e1e3e5] dark:border-[#2e3035]">
                  <Button
                    type="button"
                    variant="outline"
                    className="h-8.5 px-3.5 rounded-lg text-[13px] font-medium border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#222428] text-[#303030] dark:text-[#f3f4f6] hover:bg-[#f7f7f8] dark:hover:bg-[#2e3035] shadow-xs"
                    onClick={() => setImportDialogOpen(false)}
                    disabled={importing}
                  >
                    {importResults ? "Done" : "Cancel"}
                  </Button>
                  {!importResults && (
                    <Button
                      type="button"
                      className="h-8.5 px-4 rounded-lg text-[13px] font-semibold bg-[#1a1a1a] dark:bg-[#f3f4f6] hover:bg-[#303030] dark:hover:bg-white text-white dark:text-[#1a1a1a] shadow-sm flex items-center gap-1.5 transition-all"
                      onClick={runImportFromShopify}
                      disabled={importing}
                    >
                      {importing ? <RefreshCw className="size-3.5 animate-spin" /> : <Download className="size-3.5" />}
                      <span>{importing ? "Importing..." : "Start Import"}</span>
                    </Button>
                  )}
                </div>
              </div>
            </div>,
            document.body
          )}
        </div>
      </div>

      <div className="max-w-[1400px] mx-auto p-8">
        <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#dfe3e8] dark:border-zinc-800">
            <TabsList className="bg-transparent h-auto p-0 flex gap-8 justify-start rounded-none">
              {connectionStatus === "success" && (
                <TabsTrigger
                  value="inventory"
                  disabled={!canViewShopify}
                  className="flex items-center gap-2 rounded-none bg-transparent data-[state=active]:bg-transparent data-[state=active]:text-[#008060] dark:data-[state=active]:text-emerald-500 data-[state=active]:border-b-2 data-[state=active]:border-[#008060] dark:data-[state=active]:border-emerald-500 data-[state=active]:shadow-none font-semibold text-sm h-12 px-0 transition-all border-b-2 border-transparent text-muted-foreground hover:text-foreground"
                >
                  <Layers className="size-4" />
                  Inventory Sync
                  {totalItems > 0 && (
                    <span className="ml-1 px-1.5 py-0.5 rounded-full bg-[#f4f6f8] dark:bg-zinc-800 text-[10px] font-bold text-[#6d7175] dark:text-zinc-400 border border-[#dfe3e8] dark:border-zinc-700">
                      {totalItems}
                    </span>
                  )}
                </TabsTrigger>
              )}
              {connectionStatus === "success" && (
                <TabsTrigger
                  value="shopify-products"
                  disabled={!canViewShopify}
                  className="flex items-center gap-2 rounded-none bg-transparent data-[state=active]:bg-transparent data-[state=active]:text-[#008060] dark:data-[state=active]:text-emerald-500 data-[state=active]:border-b-2 data-[state=active]:border-[#008060] dark:data-[state=active]:border-emerald-500 data-[state=active]:shadow-none font-semibold text-sm h-12 px-0 transition-all border-b-2 border-transparent text-muted-foreground hover:text-foreground"
                >
                  <Package className="size-4" />
                  Shopify Products
                  {analytics?.shopify_products > 0 && (
                    <span className="ml-1 px-1.5 py-0.5 rounded-full bg-[#f4f6f8] dark:bg-zinc-800 text-[10px] font-bold text-[#6d7175] dark:text-zinc-400 border border-[#dfe3e8] dark:border-zinc-700">
                      {analytics.shopify_products}
                    </span>
                  )}
                </TabsTrigger>
              )}
              {connectionStatus === "success" && (
                <TabsTrigger
                  value="shopify-orders"
                  disabled={!canViewShopify && !canImportOrders}
                  className="flex items-center gap-2 rounded-none bg-transparent data-[state=active]:bg-transparent data-[state=active]:text-[#008060] dark:data-[state=active]:text-emerald-500 data-[state=active]:border-b-2 data-[state=active]:border-[#008060] dark:data-[state=active]:border-emerald-500 data-[state=active]:shadow-none font-semibold text-sm h-12 px-0 transition-all border-b-2 border-transparent text-muted-foreground hover:text-foreground"
                >
                  <ShoppingCart className="size-4" />
                  Shopify Orders
                  {analytics?.shopify_orders > 0 && (
                    <span className="ml-1 px-1.5 py-0.5 rounded-full bg-[#f4f6f8] dark:bg-zinc-800 text-[10px] font-bold text-[#6d7175] dark:text-zinc-400 border border-[#dfe3e8] dark:border-zinc-700">
                      {analytics.shopify_orders}
                    </span>
                  )}
                </TabsTrigger>
              )}
              <TabsTrigger
                value="settings"
                className="flex items-center gap-2 rounded-none bg-transparent data-[state=active]:bg-transparent data-[state=active]:text-[#008060] dark:data-[state=active]:text-emerald-500 data-[state=active]:border-b-2 data-[state=active]:border-[#008060] dark:data-[state=active]:border-emerald-500 data-[state=active]:shadow-none font-semibold text-sm h-12 px-0 transition-all border-b-2 border-transparent text-muted-foreground hover:text-foreground"
              >
                <Settings2 className="size-4" />
                API Settings
              </TabsTrigger>
            </TabsList>

            <div className="flex items-center gap-3 mb-2 sm:mb-0">
              {activeTab === 'shopify-products' && (
                <Button
                  variant="outline"
                  className="h-9 text-xs font-bold border-[#dfe3e8] px-4 rounded-lg bg-white dark:bg-zinc-900"
                  onClick={fetchShopifyProducts}
                  disabled={shopifyProductsLoading}
                >
                  <RefreshCw className={cn("size-3 mr-2", shopifyProductsLoading && "animate-spin")} />
                  Fetch Products
                </Button>
              )}

              {activeTab === 'shopify-orders' && (
                <Button
                  variant="outline"
                  className="h-9 text-xs font-bold border-[#dfe3e8] px-4 rounded-lg bg-white dark:bg-zinc-900"
                  onClick={fetchShopifyOrders}
                  disabled={shopifyOrdersLoading}
                >
                  <RefreshCw className={cn("size-3 mr-2", shopifyOrdersLoading && "animate-spin")} />
                  Fetch Orders
                </Button>
              )}
              {activeTab === 'settings' && (
                <Button
                  className="h-9 bg-[#008060] hover:bg-[#006e52] text-white text-xs font-bold px-6 shadow-sm rounded-lg flex items-center gap-2"
                  onClick={handleSave}
                  disabled={!canConfigureShopify || loading || syncing}
                >
                  {loading ? <RefreshCw className="size-3 animate-spin" /> : <Save className="size-3" />}
                  Save Settings
                </Button>
              )}
            </div>
          </div>

          <TabsContent value="inventory" className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
            {/* Stats Grid */}
            <div id="stats-grid" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {stats.map((card, idx) => (
                <div
                  key={idx}
                  className="bg-white dark:bg-zinc-900 rounded-xl p-6 border border-[#dfe3e8] dark:border-zinc-800 shadow-xs flex items-center gap-4 transition-all hover:shadow-sm"
                >
                  <div className={`p-3 rounded-lg bg-linear-to-br ${card.gradient} text-white shadow-sm`}>
                    <card.icon className="w-5 h-5" />
                  </div>
                  <div className="flex flex-col flex-1">
                    <p className="text-[12px] font-medium text-muted-foreground leading-none mb-1.5">{card.label}</p>
                    <div className="h-7 flex items-center">
                      {analyticsLoading ? (
                        <Skeleton className="h-6 w-16" />
                      ) : (
                        <h3 className="text-2xl font-bold text-foreground leading-none">
                          {card.val}
                        </h3>
                      )}
                    </div>
                    <p className="text-[11px] text-muted-foreground font-medium mt-1.5 opacity-70 italic">{card.desc}</p>
                  </div>
                </div>
              ))}
            </div>

            {/* Sync Console */}
            <Card id="sync-console" className="border-[#dfe3e8] dark:border-zinc-800 shadow-sm rounded-lg overflow-hidden bg-white dark:bg-zinc-900">
              <div className="p-4 border-b border-[#dfe3e8] dark:border-zinc-800 flex items-center justify-between gap-4 bg-white dark:bg-zinc-900">
                <div className="relative flex-1 max-w-lg">
                  <DebouncedInput
                    icon={Search}
                    placeholder="Filter products, variants or SKUs (Scan barcode)..."
                    className="pl-9 h-10 border-input bg-white dark:bg-zinc-950 text-sm focus-visible:ring-[#008060] rounded-lg"
                    value={searchQuery}
                    onChange={(val) => setSearchQuery(val)}
                  />
                </div>
                <Button
                  id="push-stock-btn"
                  className="h-10 bg-[#008060] hover:bg-[#006e52] text-white text-xs font-bold px-4 shadow-sm rounded-lg"
                  onClick={runPushSync}
                  disabled={!canSyncShopify || syncing || productsLoading || !!syncSelection}
                >
                  {syncing ? <RefreshCw className="size-3 animate-spin mr-2" /> : <Zap className="size-3 mr-2" />}
                  Push Stock to Shopify
                </Button>
              </div>

              <div className="overflow-x-auto min-h-[400px]">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-muted/40 border-b border-border/60">
                      <th className="p-3.5 w-12 text-center">
                        <Checkbox
                          checked={selectedProductIds.length === filteredProducts.map(p => p.id).length && filteredProducts.map(p => p.id).length > 0}
                          onCheckedChange={(checked) => {
                            if (checked) setSelectedProductIds(filteredProducts.map(p => p.id));
                            else setSelectedProductIds([]);
                          }}
                        />
                      </th>
                      <th
                        className="p-3.5 text-xs font-semibold text-muted-foreground cursor-pointer hover:text-foreground transition-colors"
                        onClick={() => handleSort("name")}
                      >
                        <div className="flex items-center gap-1">
                          Product / Variant
                          {sortField === "name" && (sortOrder === "ASC" ? <ArrowUpCircle className="size-3" /> : <ArrowDownCircle className="size-3" />)}
                        </div>
                      </th>
                      <th
                        className="p-3.5 text-xs font-semibold text-muted-foreground cursor-pointer hover:text-foreground transition-colors"
                        onClick={() => handleSort("sku")}
                      >
                        <div className="flex items-center gap-1">
                          SKU / Code
                          {sortField === "sku" && (sortOrder === "ASC" ? <ArrowUpCircle className="size-3" /> : <ArrowDownCircle className="size-3" />)}
                        </div>
                      </th>
                      <th
                        className="p-3.5 text-xs font-semibold text-muted-foreground text-center cursor-pointer hover:text-foreground transition-colors"
                        onClick={() => handleSort("stock")}
                      >
                        <div className="flex items-center justify-center gap-1">
                          Local Stock
                          {sortField === "stock" && (sortOrder === "ASC" ? <ArrowUpCircle className="size-3" /> : <ArrowDownCircle className="size-3" />)}
                        </div>
                      </th>
                      <th className="p-3.5 text-xs font-semibold text-muted-foreground text-center">Sync Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60 bg-card">
                    {productsLoading ? (
                      Array.from({ length: 6 }).map((_, i) => (
                        <tr key={i} className="animate-pulse border-b border-border/40">
                          <td className="p-3.5 w-12 text-center">
                            <Skeleton className="size-4 rounded mx-auto" />
                          </td>
                          <td className="p-3.5">
                            <div className="flex items-center gap-3">
                              <Skeleton className="size-7 rounded-md shrink-0" />
                              <div className="flex flex-col gap-1.5 flex-1 max-w-sm">
                                <Skeleton className="h-4 w-48 rounded" />
                                <Skeleton className="h-3 w-24 rounded" />
                              </div>
                            </div>
                          </td>
                          <td className="p-3.5">
                            <Skeleton className="h-5 w-28 rounded" />
                          </td>
                          <td className="p-3.5 text-center">
                            <Skeleton className="h-5 w-10 rounded-full mx-auto" />
                          </td>
                          <td className="p-3.5 text-center">
                            <Skeleton className="h-7 w-28 rounded-md mx-auto" />
                          </td>
                        </tr>
                      ))
                    ) : paginatedProducts.length === 0 ? (
                      <tr>
                        <td colSpan="5" className="py-16 text-center">
                          <div className="flex flex-col items-center justify-center gap-2">
                            <div className="size-10 rounded-full bg-muted flex items-center justify-center text-muted-foreground">
                              <Search className="size-5" />
                            </div>
                            <span className="text-sm font-medium text-foreground">No matching products found</span>
                            <span className="text-xs text-muted-foreground">Try adjusting your search query or check Shopify connection.</span>
                          </div>
                        </td>
                      </tr>
                    ) : paginatedProducts.map(product => (
                      <React.Fragment key={product.id}>
                        <tr
                          className={cn("transition-colors cursor-pointer group hover:bg-muted/40", expandedProducts.includes(product.id) && "bg-muted/30")}
                          onClick={() => toggleProductExpand(product.id)}
                        >
                          <td className="p-3.5 w-12 text-center">
                            <Checkbox
                              checked={selectedProductIds.includes(product.id)}
                              onCheckedChange={(checked) => {
                                if (checked) setSelectedProductIds([...new Set([...selectedProductIds, product.id])]);
                                else setSelectedProductIds(selectedProductIds.filter(id => id !== product.id));
                              }}
                              onClick={(e) => e.stopPropagation()}
                            />
                          </td>
                          <td className="p-3.5">
                            <div className="flex items-center gap-3">
                              <div className="size-7 bg-muted/60 dark:bg-zinc-800 text-muted-foreground rounded-md flex items-center justify-center border border-border/60 transition-transform group-hover:scale-105 shrink-0">
                                {expandedProducts.includes(product.id) ? <ChevronDown className="size-3.5" /> : <Plus className="size-3.5" />}
                              </div>
                              <div className="flex flex-col gap-1">
                                <span className="text-[13px] font-semibold text-foreground leading-tight tracking-tight">{product.name}</span>
                                {product.variants?.length > 1 || product.is_variant ? (
                                  <span className="inline-flex items-center text-[10px] font-medium text-amber-700 dark:text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20 w-max">
                                    Variant Product ({product.variants?.length} Options)
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center text-[10px] font-medium text-emerald-700 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20 w-max">
                                    Direct Product
                                  </span>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="p-3.5">
                            <span className="text-[11px] font-mono font-medium text-muted-foreground bg-muted/50 dark:bg-zinc-800/80 px-2 py-0.5 rounded border border-border/60">
                              {product.variants?.[0]?.barcode || product.variants?.[0]?.sku || product.code || '--'}
                            </span>
                          </td>
                          <td className="p-3.5 text-center">
                            <span className={cn(
                              "inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums",
                              (product.variants?.reduce((acc, v) => acc + (v.stocks?.reduce((sum, s) => sum + parseFloat(s.quantity || 0), 0) || 0), 0) || 0) > 0
                                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                                : "bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20"
                            )}>
                              {product.variants?.reduce((acc, v) => acc + (v.stocks?.reduce((sum, s) => sum + parseFloat(s.quantity || 0), 0) || 0), 0) || 0}
                            </span>
                          </td>
                          <td className="p-3.5 text-center">
                            {product.variants?.length > 0 && product.variants.every(v => v.shopify_sync_enabled) ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
                                <Check className="size-3" /> Sync enabled
                              </span>
                            ) : product.variants?.some(v => v.shopify_sync_enabled) ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium bg-sky-500/10 text-sky-700 dark:text-sky-400 border border-sky-500/20">
                                <ArrowLeftRight className="size-3" /> Partially enabled
                              </span>
                            ) : (
                              <Button
                                variant="outline"
                                size="sm"
                                className="h-7 px-3 mx-auto rounded-md text-[#008060] dark:text-emerald-400 text-[11px] font-semibold border-[#008060]/30 hover:bg-[#008060]/10 shadow-xs transition-all active:scale-95 flex items-center gap-1.5 group"
                                onClick={(e) => { e.stopPropagation(); toggleProductSync([product.id], true); }}
                                disabled={syncing || !!syncSelection}
                              >
                                {syncing ? (
                                  <RefreshCw className="size-3 animate-spin" />
                                ) : (
                                  <CloudUpload className="size-3 group-hover:-translate-y-0.5 transition-transform" />
                                )}
                                Review Shopify actions
                              </Button>
                            )}
                            {product.variants?.some(v => v.shopify_sync_enabled) && (
                              <Button variant="ghost" size="sm" className="mt-1 text-xs"
                                disabled={syncing || !!syncSelection}
                                onClick={event => { event.stopPropagation(); toggleProductSync([product.id], true); }}>
                                Review / update
                              </Button>
                            )}
                          </td>
                        </tr>

                        {expandedProducts.includes(product.id) && product.variants?.map(variant => (
                          <tr key={variant.id} className="bg-muted/20 dark:bg-zinc-800/25 border-b border-border/40 animate-in slide-in-from-top-1 duration-200">
                            <td className="p-3 pl-8 w-12 text-center">
                              <Checkbox
                                checked={selectedProductIds.includes(product.id)}
                                onCheckedChange={(checked) => {
                                  if (checked) setSelectedProductIds([...new Set([...selectedProductIds, product.id])]);
                                  else setSelectedProductIds(selectedProductIds.filter(id => id !== product.id));
                                }}
                              />
                            </td>
                            <td className="p-3 pl-12">
                              <div className="flex flex-col gap-0.5">
                                <span className="text-[12px] font-medium text-foreground">{variant.name || 'Standard Variant'}</span>
                                <span className="text-[10px] text-muted-foreground font-medium">Specifications Linked</span>
                              </div>
                            </td>
                            <td className="p-3">
                              <span className="text-[11px] font-mono font-medium text-muted-foreground bg-muted/50 px-2 py-0.5 rounded border border-border/50">
                                {variant.sku || '--'}
                              </span>
                            </td>
                            <td className="p-3 text-center">
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold tabular-nums bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                                {variant.stocks?.reduce((sum, s) => sum + parseFloat(s.quantity || 0), 0) || 0}
                              </span>
                            </td>
                            <td className="p-3 text-center">
                              {variant.shopify_sync_enabled ? (
                                <span className="text-[11px] text-[#008060] dark:text-emerald-400 font-medium">Included in Sync</span>
                              ) : (
                                <span className="text-[11px] text-muted-foreground font-medium">Local Only</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pagination Controls */}
              {(totalPages > 1 || pageSize === 'all') && (
                <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100 dark:border-border/50 bg-gray-50/30 dark:bg-muted/10">
                  <div className="flex items-center gap-2">
                    <p className="text-sm text-muted-foreground">
                      Page {currentPage} of {totalPages}
                    </p>
                    <Select
                      value={pageSize.toString()}
                      onValueChange={(value) => {
                        if (value === 'all') {
                          setPageSize('all');
                        } else {
                          setPageSize(Number(value));
                        }
                        setCurrentPage(1);
                      }}
                    >
                      <SelectTrigger className="h-8 w-[75px] text-xs border-gray-200 dark:border-border/50 dark:bg-transparent">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {[10, 20, 30, 40, 50].map((size) => (
                          <SelectItem key={size} value={size.toString()}>
                            {size}
                          </SelectItem>
                        ))}
                        <SelectItem value="all">All</SelectItem>
                      </SelectContent>
                    </Select>
                    <p className="text-sm text-muted-foreground">per page</p>
                  </div>

                  <div className="flex items-center gap-1">
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-8 w-8 border-gray-200 dark:border-border/50 hover:border-emerald-200 dark:hover:border-emerald-500/30 hover:bg-emerald-50 dark:hover:bg-emerald-500/10 dark:bg-transparent"
                      onClick={() => setCurrentPage(1)}
                      disabled={currentPage === 1}
                    >
                      <ChevronsLeft className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-8 w-8 border-gray-200 dark:border-border/50 hover:border-emerald-200 dark:hover:border-emerald-500/30 hover:bg-emerald-50 dark:hover:bg-emerald-500/10 dark:bg-transparent"
                      onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                      disabled={currentPage === 1}
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </Button>

                    <div className="flex items-center gap-1 mx-1">
                      {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                        let pageNum;
                        if (totalPages <= 5) {
                          pageNum = i + 1;
                        } else if (currentPage <= 3) {
                          pageNum = i + 1;
                        } else if (currentPage >= totalPages - 2) {
                          pageNum = totalPages - 4 + i;
                        } else {
                          pageNum = currentPage - 2 + i;
                        }

                        if (pageNum >= 1 && pageNum <= totalPages) {
                          return (
                            <Button
                              key={pageNum}
                              variant={currentPage === pageNum ? "default" : "outline"}
                              size="icon"
                              className={cn(
                                "h-8 w-8 text-xs",
                                currentPage === pageNum
                                  ? "bg-emerald-600 hover:bg-emerald-700 text-white border-none"
                                  : "border-gray-200 dark:border-border/50 hover:border-emerald-200 dark:hover:border-emerald-500/30 hover:bg-emerald-50 dark:hover:bg-emerald-500/10 dark:bg-transparent"
                              )}
                              onClick={() => setCurrentPage(pageNum)}
                            >
                              {pageNum}
                            </Button>
                          );
                        }
                        return null;
                      })}
                    </div>

                    <Button
                      variant="outline"
                      size="icon"
                      className="h-8 w-8 border-gray-200 dark:border-border/50 hover:border-emerald-200 dark:hover:border-emerald-500/30 hover:bg-emerald-50 dark:hover:bg-emerald-500/10 dark:bg-transparent"
                      onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                      disabled={currentPage === totalPages}
                    >
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-8 w-8 border-gray-200 dark:border-border/50 hover:border-emerald-200 dark:hover:border-emerald-500/30 hover:bg-emerald-50 dark:hover:bg-emerald-500/10 dark:bg-transparent"
                      onClick={() => setCurrentPage(totalPages)}
                      disabled={currentPage === totalPages}
                    >
                      <ChevronsRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}
            </Card>
          </TabsContent>

          <TabsContent value="shopify-products" className="animate-in fade-in slide-in-from-bottom-4 duration-500">
            {/* Bulk Action Bar */}
            {selectedShopifyProductIds.length > 0 && (
              <div className="flex items-center gap-3 bg-white dark:bg-zinc-900 border border-[#008060]/20 rounded-xl px-4 py-3 mb-4 shadow-sm animate-in slide-in-from-top-2 duration-300">
                <div className="flex items-center gap-2 flex-1">
                  <div className="size-6 rounded-full bg-[#008060] flex items-center justify-center">
                    <Check className="size-3.5 text-white" />
                  </div>
                  <span className="text-sm font-bold text-[#202223] dark:text-zinc-100">
                    {selectedShopifyProductIds.length} product{selectedShopifyProductIds.length !== 1 ? 's' : ''} selected
                  </span>
                  <button
                    onClick={() => setSelectedShopifyProductIds([])}
                    className="text-[11px] text-[#6d7175] hover:text-rose-500 font-medium ml-1 transition-colors"
                  >
                    Clear
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="default"
                    size="sm"
                    className="h-8 px-4 text-xs font-bold bg-[#008060] hover:bg-[#006e52] text-white rounded-lg transition-colors"
                    onClick={bulkImportShopifyProducts}
                    disabled={!canSyncShopify || bulkActionLoading}
                  >
                    {bulkActionLoading ? <RefreshCw className="size-3 animate-spin mr-1.5" /> : <Download className="size-3 mr-1.5" />}
                    Import to ERP ({selectedShopifyProductIds.length})
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 px-4 text-xs font-bold border-[#dfe3e8] text-amber-600 hover:bg-amber-50 hover:border-amber-200 rounded-lg transition-colors"
                    onClick={bulkUnlinkShopifyProducts}
                    disabled={!canSyncShopify || bulkActionLoading || !shopifyProducts.some(p => selectedShopifyProductIds.includes(p.id) && p.local_match?.id)}
                  >
                    {bulkActionLoading ? <RefreshCw className="size-3 animate-spin mr-1.5" /> : <ArrowRightLeft className="size-3 mr-1.5" />}
                    Disable sync ({shopifyProducts.filter(p => selectedShopifyProductIds.includes(p.id) && p.local_match?.id).length})
                  </Button>
                  <AlertDialog open={bulkDeleteDialogOpen} onOpenChange={setBulkDeleteDialogOpen}>
                    <AlertDialogTrigger asChild>
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-8 px-4 text-xs font-bold border-rose-200 text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                        disabled={!canDeleteShopify || bulkActionLoading}
                      >
                        <Trash2 className="size-3 mr-1.5" />
                        Remove from Shopify ({selectedShopifyProductIds.length})
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent className="bg-white dark:bg-zinc-900 border-[#dfe3e8] dark:border-zinc-800">
                      <AlertDialogHeader>
                        <AlertDialogTitle className="text-base font-bold text-[#202223] dark:text-white flex items-center gap-2">
                          <Trash2 className="size-4 text-rose-600" />
                          Remove {selectedShopifyProductIds.length} product{selectedShopifyProductIds.length !== 1 ? 's' : ''} from Shopify?
                        </AlertDialogTitle>
                        <AlertDialogDescription className="text-xs text-[#6d7175] dark:text-zinc-400 leading-relaxed">
                          This will permanently delete <strong>{selectedShopifyProductIds.length} product{selectedShopifyProductIds.length !== 1 ? 's' : ''}</strong> from your Shopify store. This action cannot be undone. Any linked local variants will no longer have a corresponding Shopify listing.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel className="h-9 text-xs font-bold rounded-lg border-[#dfe3e8] dark:border-zinc-800" disabled={bulkActionLoading}>
                          Cancel
                        </AlertDialogCancel>
                        <AlertDialogAction
                          onClick={bulkDeleteShopifyProducts}
                          className="h-9 text-xs font-bold rounded-lg bg-rose-600 hover:bg-rose-700 text-white"
                          disabled={!canDeleteShopify || bulkActionLoading}
                        >
                          {bulkActionLoading ? <RefreshCw className="size-3 animate-spin mr-1.5" /> : null}
                          Confirm Remove
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </div>
            )}
            {/* Filter Bar */}
            <div className="flex flex-col md:flex-row items-center gap-4 bg-white dark:bg-zinc-900 p-4 rounded-xl border border-[#dfe3e8] dark:border-zinc-800 shadow-xs mb-6">
              <div className="relative flex-1 w-full md:max-w-xs">
                <DebouncedInput
                  icon={Search}
                  placeholder="Search Shopify products..."
                  className="pl-9 h-10 border-input rounded-lg text-sm bg-white dark:bg-zinc-900 shadow-xs"
                  value={shopifySearch}
                  onChange={(val) => setShopifySearch(val)}
                />
              </div>

              <Select value={shopifyStatus} onValueChange={setShopifyStatus}>
                <SelectTrigger className="w-full md:w-[180px] h-10 border-input rounded-lg text-sm bg-white dark:bg-zinc-900 shadow-xs">
                  <SelectValue placeholder="Product Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="draft">Draft</SelectItem>
                  <SelectItem value="archived">Archived</SelectItem>
                </SelectContent>
              </Select>

              <Select value={shopifyLinkStatus} onValueChange={setShopifyLinkStatus}>
                <SelectTrigger className="w-full md:w-[150px] h-10 border-input rounded-lg text-sm bg-white dark:bg-zinc-900 shadow-xs">
                  <SelectValue placeholder="POS Link" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Items</SelectItem>
                  <SelectItem value="linked">Linked Only</SelectItem>
                  <SelectItem value="unlinked">Unlinked Only</SelectItem>
                </SelectContent>
              </Select>

              <div className="relative w-full md:w-[180px]">
                <DebouncedInput
                  icon={Store}
                  placeholder="Filter by Vendor..."
                  className="pl-9 h-10 border-input rounded-lg text-sm bg-white dark:bg-zinc-900 shadow-xs"
                  value={shopifyVendor}
                  onChange={(val) => setShopifyVendor(val)}
                />
              </div>

              {(shopifySearch || shopifyStatus !== "all" || shopifyVendor || shopifyLinkStatus !== "all") && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-xs text-rose-500 font-bold hover:bg-rose-50"
                  onClick={() => {
                    setShopifySearch("");
                    setShopifyStatus("all");
                    setShopifyVendor("");
                    setShopifyLinkStatus("all");
                  }}
                >
                  Clear Filters
                </Button>
              )}

              <Button
                variant="outline"
                size="sm"
                className="h-10 px-4 text-xs font-bold border-[#008060]/30 text-[#008060] hover:bg-[#008060]/10 rounded-lg ml-auto shrink-0"
                onClick={() => { setImportResults(null); setImportDialogOpen(true); }}
                disabled={!canSyncShopify}
              >
                <Download className="size-3.5 mr-1.5" />
                Manual Import
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="ml-auto h-9 px-3 text-xs font-bold border-emerald-200 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-400 dark:hover:bg-emerald-950/40 rounded-lg gap-1.5"
                onClick={refreshSyncStatus}
                disabled={!canSyncShopify || refreshSyncing}
              >
                <RefreshCw className={`size-3.5 ${refreshSyncing ? 'animate-spin' : ''}`} />
                {refreshSyncing ? 'Checking...' : 'Refresh Sync'}
              </Button>
            </div>
            <Card className="bg-white dark:bg-zinc-900 border-[#dfe3e8] dark:border-zinc-800 rounded-xl overflow-hidden shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-muted/40 border-b border-border/60">
                      <th className="p-3.5 w-12 text-center">
                        {(() => {
                          const visibleIds = paginatedShopifyProducts.map(p => p.id);
                          const allSelected = visibleIds.length > 0 && visibleIds.every(id => selectedShopifyProductIds.includes(id));
                          const someSelected = visibleIds.some(id => selectedShopifyProductIds.includes(id)) && !allSelected;
                          return (
                            <Checkbox
                              checked={allSelected}
                              data-state={someSelected ? 'indeterminate' : undefined}
                              onCheckedChange={(checked) => {
                                if (checked) {
                                  setSelectedShopifyProductIds(prev => [...new Set([...prev, ...visibleIds])]);
                                } else {
                                  setSelectedShopifyProductIds(prev => prev.filter(id => !visibleIds.includes(id)));
                                }
                              }}
                            />
                          );
                        })()}
                      </th>
                      <th className="p-3.5 text-xs font-semibold text-muted-foreground">Image</th>
                      <th className="p-3.5 text-xs font-semibold text-muted-foreground">Shopify Product</th>
                      <th className="p-3.5 text-xs font-semibold text-muted-foreground">SKU</th>
                      <th className="p-3.5 text-xs font-semibold text-muted-foreground">Vendor</th>
                      <th className="p-3.5 text-xs font-semibold text-muted-foreground">POS Link</th>
                      <th className="p-3.5 text-xs font-semibold text-muted-foreground">Status</th>
                      <th className="p-3.5 text-xs font-semibold text-muted-foreground">Price</th>
                      <th className="p-3.5 text-xs font-semibold text-muted-foreground text-center">Stock</th>
                      <th className="p-3.5 text-xs font-semibold text-muted-foreground text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60 bg-card">
                    {shopifyProductsLoading ? (
                      Array.from({ length: 6 }).map((_, i) => (
                        <tr key={i} className="animate-pulse border-b border-border/40">
                          <td className="p-3.5 w-12 text-center"><Skeleton className="size-4 rounded mx-auto" /></td>
                          <td className="p-3.5"><Skeleton className="size-10 rounded-md" /></td>
                          <td className="p-3.5"><div className="space-y-1.5"><Skeleton className="h-4 w-52 rounded" /><Skeleton className="h-3 w-28 rounded" /></div></td>
                          <td className="p-3.5"><Skeleton className="h-4 w-28 rounded" /></td>
                          <td className="p-3.5"><Skeleton className="h-4 w-20 rounded" /></td>
                          <td className="p-3.5"><Skeleton className="h-6 w-24 rounded-md" /></td>
                          <td className="p-3.5"><Skeleton className="h-6 w-16 rounded-md" /></td>
                          <td className="p-3.5"><Skeleton className="h-4 w-24 rounded" /></td>
                          <td className="p-3.5 text-center"><Skeleton className="h-5 w-8 rounded-full mx-auto" /></td>
                          <td className="p-3.5 text-center"><Skeleton className="size-8 rounded-lg mx-auto" /></td>
                        </tr>
                      ))
                    ) : paginatedShopifyProducts.length === 0 ? (
                      <tr>
                        <td colSpan="10" className="py-16 text-center">
                          <div className="flex flex-col items-center justify-center gap-2">
                            <div className="size-10 rounded-full bg-muted flex items-center justify-center text-muted-foreground">
                              <Search className="size-5" />
                            </div>
                            <span className="text-sm font-medium text-foreground">No products found on Shopify</span>
                            <span className="text-xs text-muted-foreground">Try adjusting your filters or search keywords.</span>
                          </div>
                        </td>
                      </tr>
                    ) : paginatedShopifyProducts.map(product => (
                        <tr key={product.id} className={cn("hover:bg-muted/40 transition-colors cursor-pointer", selectedShopifyProductIds.includes(product.id) && "bg-muted/30 border-l-2 border-l-primary")}>
                          <td className="p-3.5 w-12 text-center">
                            <Checkbox
                              checked={selectedShopifyProductIds.includes(product.id)}
                              onCheckedChange={(checked) => {
                                if (checked) {
                                  setSelectedShopifyProductIds(prev => [...prev, product.id]);
                                } else {
                                  setSelectedShopifyProductIds(prev => prev.filter(id => id !== product.id));
                                }
                              }}
                              onClick={(e) => e.stopPropagation()}
                            />
                          </td>
                          <td className="p-3.5">
                            <div className="size-10 bg-muted/50 rounded-lg overflow-hidden border border-border/60 shrink-0">
                              {product.image ? (
                                <img src={product.image.src} alt={product.title} className="w-full h-full object-cover" />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center"><Package className="size-4 text-muted-foreground/50" /></div>
                              )}
                            </div>
                          </td>
                          <td className="p-3.5">
                            <div className="flex flex-col gap-0.5">
                              <span
                                className="text-[13px] font-semibold text-foreground leading-tight hover:text-primary cursor-pointer transition-colors line-clamp-1"
                                onClick={() => fetchShopifyProductDetails(product.id)}
                              >
                                {product.title}
                              </span>
                              <span className="text-[11px] font-mono text-muted-foreground">ID: {product.id}</span>
                            </div>
                          </td>
                          <td className="p-3.5">
                            <span className="text-[11px] font-mono font-medium text-muted-foreground bg-muted/50 px-2 py-0.5 rounded border border-border/60">
                              {product.variants?.[0]?.sku || '--'}
                            </span>
                          </td>
                          <td className="p-3.5">
                            <span className="text-xs text-muted-foreground font-medium">
                              {product.vendor || 'No Vendor'}
                            </span>
                          </td>
                          <td className="p-3.5">
                            {product.link_conflict ? (
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-medium bg-amber-500/10 text-amber-700 border border-amber-500/20" title={product.link_conflict}>
                                SKU mismatch — review link
                              </span>
                            ) : product.local_match ? (
                              <div className="flex flex-col gap-1 items-start">
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11px] font-medium bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
                                  <Check className="size-3" /> Linked
                                </span>
                                <span className="text-[10px] text-muted-foreground truncate max-w-[130px]">{product.local_match.name || product.local_match.product?.name}</span>
                              </div>
                            ) : (
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-medium bg-muted/60 text-muted-foreground border border-border/60">
                                No Match
                              </span>
                            )}
                          </td>
                          <td className="p-3.5">
                            <StatusBadge value={product.status === "active" ? "active" : "draft"} />
                          </td>
                          <td className="p-3.5">
                            <span className="text-[12px] font-medium text-foreground tabular-nums">
                              LKR {parseFloat(product.variants?.[0]?.price || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                          </td>
                          <td className="p-3.5 text-center">
                            <span className={cn(
                              "inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums",
                              (product.variants?.[0]?.inventory_quantity || 0) > 0
                                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                                : "bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20"
                            )}>
                              {product.variants?.[0]?.inventory_quantity || 0}
                            </span>
                          </td>
                          <td className="p-3.5 text-center">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground">
                                  <MoreVertical className="size-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="w-48">
                                <DropdownMenuLabel className="text-[10px] font-bold text-muted-foreground px-2 py-1.5 uppercase tracking-wider">Sync Actions</DropdownMenuLabel>
                                {product.local_match ? (
                                  <DropdownMenuItem
                                    variant={product.local_match.shopify_sync_enabled ? "destructive" : "default"}
                                    className="cursor-pointer"
                                    onClick={() => toggleProductSync([product.local_match.product_id || product.local_match.id], !product.local_match.shopify_sync_enabled)}
                                    disabled={!canSyncShopify || syncing || productsLoading || !!syncSelection}
                                  >
                                    <ArrowRightLeft className="size-3.5" />
                                    {product.local_match.shopify_sync_enabled ? "Disable sync" : "Review link"}
                                  </DropdownMenuItem>
                                ) : (
                                  <DropdownMenuItem disabled className="cursor-pointer">
                                    <AlertCircle className="size-3.5" /> No local match
                                  </DropdownMenuItem>
                                )}

                                <DropdownMenuItem className="cursor-pointer" onClick={() => openPriceComparison(product.id)} disabled={syncing}>
                                  <ArrowLeftRight className="size-3.5" /> Compare / update prices
                                </DropdownMenuItem>

                                <DropdownMenuSeparator />
                                <DropdownMenuItem className="cursor-pointer" onClick={() => fetchShopifyProductDetails(product.id)}>
                                  <Info className="size-3.5 mr-2" /> View Detailed Sheet
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuLabel className="text-[10px] font-bold text-muted-foreground px-2 py-1.5 uppercase tracking-wider">Shopify Status</DropdownMenuLabel>

                                {product.status === 'active' ? (
                                  <DropdownMenuItem
                                    className="cursor-pointer"
                                    onClick={() => updateProductStatus(product.id, 'draft')}
                                    disabled={!canSyncShopify || syncing}
                                  >
                                    <RefreshCw className="size-3.5 text-amber-600 dark:text-amber-500" /> Set as Draft
                                  </DropdownMenuItem>
                                ) : (
                                  <DropdownMenuItem
                                    className="cursor-pointer"
                                    onClick={() => updateProductStatus(product.id, 'active')}
                                    disabled={!canSyncShopify || syncing}
                                  >
                                    <CheckCircle2 className="size-3.5 text-emerald-600 dark:text-emerald-500" /> Set as Active
                                  </DropdownMenuItem>
                                )}

                                <DropdownMenuSeparator />

                                <DropdownMenuItem
                                  variant="destructive"
                                  className="cursor-pointer"
                                  onClick={() => deleteShopifyProduct(product.id, product.local_match?.product_id || product.local_match?.id || null)}
                                  disabled={!canDeleteShopify || syncing}
                                >
                                  <Trash2 className="size-3.5" /> Remove Product
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>

              {/* Shopify Pagination Footer */}
              <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100 dark:border-border/50 bg-gray-50/30 dark:bg-muted/10">
                <div className="flex items-center gap-2">
                  <p className="text-sm text-muted-foreground">
                    Page {shopifyCurrentPage} of {shopifyTotalPages}
                  </p>
                  <Select
                    value={shopifyPageSize.toString()}
                    onValueChange={(value) => {
                      if (value === '999999') {
                        setShopifyPageSize(999999);
                      } else {
                        setShopifyPageSize(Number(value));
                      }
                      setShopifyCurrentPage(1);
                    }}
                  >
                    <SelectTrigger className="h-8 w-[75px] text-xs border-gray-200 dark:border-border/50 dark:bg-transparent">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {[10, 20, 30, 40, 50].map((size) => (
                        <SelectItem key={size} value={size.toString()}>
                          {size}
                        </SelectItem>
                      ))}
                      <SelectItem value="999999">All</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-sm text-muted-foreground">per page</p>
                </div>

                <div className="flex items-center gap-1">
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-8 w-8 border-gray-200 dark:border-border/50 hover:border-emerald-200 dark:hover:border-emerald-500/30 hover:bg-emerald-50 dark:hover:bg-emerald-500/10 dark:bg-transparent"
                    onClick={() => setShopifyCurrentPage(1)}
                    disabled={shopifyCurrentPage === 1}
                  >
                    <ChevronsLeft className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-8 w-8 border-gray-200 dark:border-border/50 hover:border-emerald-200 dark:hover:border-emerald-500/30 hover:bg-emerald-50 dark:hover:bg-emerald-500/10 dark:bg-transparent"
                    onClick={() => setShopifyCurrentPage(prev => Math.max(1, prev - 1))}
                    disabled={shopifyCurrentPage === 1}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>

                  <div className="flex items-center gap-1 mx-1">
                    {Array.from({
                      length: Math.min(5, shopifyTotalPages)
                    }, (_, i) => {
                      let pageNum;
                      if (shopifyTotalPages <= 5) {
                        pageNum = i + 1;
                      } else if (shopifyCurrentPage <= 3) {
                        pageNum = i + 1;
                      } else if (shopifyCurrentPage >= shopifyTotalPages - 2) {
                        pageNum = shopifyTotalPages - 4 + i;
                      } else {
                        pageNum = shopifyCurrentPage - 2 + i;
                      }

                      if (pageNum >= 1 && pageNum <= shopifyTotalPages) {
                        return (
                          <Button
                            key={pageNum}
                            variant={shopifyCurrentPage === pageNum ? "default" : "outline"}
                            size="icon"
                            className={cn(
                              "h-8 w-8 text-xs font-medium transition-all duration-200",
                              shopifyCurrentPage === pageNum
                                ? "bg-[#008060] hover:bg-[#006e52] text-white border-[#008060] shadow-md shadow-emerald-500/20 scale-105"
                                : "border-gray-200 dark:border-border/50 hover:border-emerald-200 dark:hover:border-emerald-500/30 hover:bg-emerald-50 dark:hover:bg-emerald-500/10 text-muted-foreground"
                            )}
                            onClick={() => setShopifyCurrentPage(pageNum)}
                          >
                            {pageNum}
                          </Button>
                        );
                      }
                      return null;
                    })}
                  </div>

                  <Button
                    variant="outline"
                    size="icon"
                    className="h-8 w-8 border-gray-200 dark:border-border/50 hover:border-emerald-200 dark:hover:border-emerald-500/30 hover:bg-emerald-50 dark:hover:bg-emerald-500/10 dark:bg-transparent"
                    onClick={() => setShopifyCurrentPage(prev => Math.min(shopifyTotalPages, prev + 1))}
                    disabled={shopifyCurrentPage >= shopifyTotalPages}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-8 w-8 border-gray-200 dark:border-border/50 hover:border-emerald-200 dark:hover:border-emerald-500/30 hover:bg-emerald-50 dark:hover:bg-emerald-500/10 dark:bg-transparent"
                    onClick={() => setShopifyCurrentPage(shopifyTotalPages)}
                    disabled={shopifyCurrentPage >= shopifyTotalPages}
                  >
                    <ChevronsRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>

            </Card>
          </TabsContent>

          <TabsContent value="shopify-orders" className="animate-in fade-in slide-in-from-bottom-4 duration-500">
            <Card className="mb-4">
              <CardContent className="p-5 space-y-4">
                <h3 className="font-semibold">Recover missing orders</h3>
                <p className="text-sm text-muted-foreground">Creates missing sales using their original dates and deducts current ERP stock from the saved POS branch. Existing imports are skipped. Processes up to 20 orders per run.</p>
                <p className="text-sm text-muted-foreground">If these orders were already entered manually or stock was adjusted for them, reconcile those entries first to avoid deducting twice. Shopify may require read_all_orders access for orders older than 60 days.</p>
                <div className="flex items-end gap-3 flex-wrap">
                  <div><Label htmlFor="recovery-date">Orders from (optional)</Label><Input id="recovery-date" type="date" value={recoveryDate} disabled={recoveryBusy} onChange={e => { setRecoveryDate(e.target.value); setRecoveryReport(null); }} /></div>
                  <Button variant="outline" disabled={!canImportOrders || recoveryBusy} onClick={() => recoverOrders(true)}>{recoveryBusy ? 'Working…' : 'Preview missing orders'}</Button>
                  {recoveryReport?.dry_run && recoveryReport.ready_to_import > 0 && <Button disabled={!canImportOrders || recoveryBusy} onClick={() => recoverOrders(false)}>Recover {recoveryReport.ready_to_import} orders &amp; deduct stock</Button>}
                </div>
                {recoveryReport && <div className="space-y-3 text-sm" aria-live="polite">
                  <p>Branch: <b>{recoveryReport.branch.name}</b> · Scanned: {recoveryReport.scanned_orders} · Already imported: {recoveryReport.already_imported} · Ready: {recoveryReport.ready_to_import}</p>
                  {!recoveryReport.dry_run && <p>Recovered: {recoveryReport.imported} · Failed: {recoveryReport.failed}. Preview again to continue.</p>}
                  {recoveryReport.negative_stock_count > 0 && <p className="text-amber-600">{recoveryReport.negative_stock_count} products would have negative stock. Review the quantities below.</p>}
                  <div className="max-h-64 overflow-auto"><table className="w-full text-left"><thead><tr><th>SKU</th><th>Current</th><th>Deduction</th><th>Projected</th></tr></thead><tbody>{recoveryReport.stock_impact.map(row => <tr key={row.product_variant_id} className={row.goes_negative ? 'text-amber-600' : ''}><td>{row.sku}</td><td>{row.current_quantity}</td><td>{row.needed_quantity}</td><td>{row.projected_quantity}</td></tr>)}</tbody></table></div>
                  <details><summary>Orders in this batch</summary>{recoveryReport.orders.map(order => <p key={order.shopify_order_id}>{order.name} · {order.created_at} · {order.total}</p>)}</details>
                  {!!recoveryReport.skipped_orders?.length && <details><summary>Orders needing review ({recoveryReport.skipped_orders.length})</summary>{recoveryReport.skipped_orders.map((order, i) => <p key={i}>{order.name}: {order.reason} {order.unmatched_skus.join(', ')}</p>)}<p>Refunded orders need separate reconciliation of sales, refunds and returned stock.</p></details>}
                  {recoveryReport.results.filter(row => row.status === 'failed').map(row => <p key={row.shopifyOrderId} className="text-red-600">{row.orderName}: {row.error}</p>)}
                </div>}
              </CardContent>
            </Card>
            <Card className="bg-white dark:bg-zinc-900 border-[#dfe3e8] dark:border-zinc-800 rounded-xl overflow-hidden shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#f6f6f7] dark:bg-zinc-800/50 border-b border-[#dfe3e8] dark:border-zinc-800">
                      <th className="p-4 text-[11px] font-bold text-[#6d7175] dark:text-zinc-400">Order</th>
                      <th className="p-4 text-[11px] font-bold text-[#6d7175] dark:text-zinc-400">Date</th>
                      <th className="p-4 text-[11px] font-bold text-[#6d7175] dark:text-zinc-400">Customer</th>
                      <th className="p-4 text-[11px] font-bold text-[#6d7175] dark:text-zinc-400">Financial</th>
                      <th className="p-4 text-[11px] font-bold text-[#6d7175] dark:text-zinc-400">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#dfe3e8] dark:divide-zinc-800 bg-white dark:bg-zinc-900">
                    {shopifyOrdersLoading ? (
                      <tr><td colSpan="5" className="p-12 text-center text-xs text-muted-foreground animate-pulse">Fetching from Shopify Admin API...</td></tr>
                    ) : shopifyOrders.length === 0 ? (
                      <tr><td colSpan="5" className="p-12 text-center text-xs text-muted-foreground">No orders found on Shopify.</td></tr>
                    ) : shopifyOrders.map(order => (
                      <tr key={order.id} className="hover:bg-[#f6f6f7] dark:hover:bg-zinc-800/30 transition-colors">
                        <td className="p-4">
                          <div className="flex flex-col">
                            <span className="text-[13px] font-bold text-[#008060] dark:text-emerald-500">#{order.order_number}</span>
                            <span className="text-[10px] text-[#6d7175] font-medium">via {order.source_name}</span>
                          </div>
                        </td>
                        <td className="p-4">
                          <span className="text-[12px] text-[#202223] dark:text-zinc-300 font-medium">
                            {new Date(order.created_at).toLocaleDateString()}
                          </span>
                        </td>
                        <td className="p-4">
                          <div className="flex flex-col">
                            <span className="text-[12px] font-bold text-[#202223] dark:text-zinc-200">
                              {order.customer ? `${order.customer.first_name} ${order.customer.last_name}` : 'No Customer'}
                            </span>
                            <span className="text-[10px] text-[#6d7175] font-medium">{order.email || order.phone || '--'}</span>
                          </div>
                        </td>
                        <td className="p-4">
                          <span className={cn(
                            "inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold border",
                            order.financial_status === 'paid' ? "bg-emerald-50 text-emerald-600 border-emerald-100" : "bg-amber-50 text-amber-600 border-amber-100"
                          )}>
                            {order.financial_status.toUpperCase()}
                          </span>
                        </td>
                        <td className="p-4">
                          <span className="text-[13px] font-bold text-[#202223] dark:text-zinc-100">
                            {order.currency} {order.total_price}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </TabsContent>

          <TabsContent value="settings" className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
            {!canConfigureShopify && <p className="text-sm text-muted-foreground">Connection settings are read-only for your role.</p>}
            <fieldset disabled={!canConfigureShopify} className="space-y-8 min-w-0">
            {/* Configuration Section */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <Settings2 className="size-5 text-[#008060]" />
                  <h2 className="text-base font-bold text-[#202223] dark:text-white">API Configuration</h2>
                </div>

                {/* SETUP HELP CARD */}
                <div id="setup-guide" className="bg-[#f0f4f8] dark:bg-zinc-800/40 rounded-xl p-5 border border-[#d1d9e4] dark:border-zinc-700/50 space-y-4 shadow-xs">
                  <div className="flex items-center gap-2 text-[#2c5282] dark:text-blue-300">
                    <HelpCircle className="size-4" />
                    <span className="text-[13px] font-bold">Setup Guide</span>
                  </div>

                  <div className="space-y-4">
                    <div className="flex gap-3">
                      <Globe className="size-4 text-[#4a5568] shrink-0 mt-0.5" />
                      <div>
                        <p className="text-[12px] font-bold text-[#2d3748] dark:text-zinc-200 leading-tight">Shop URL</p>
                        <p className="text-[11px] text-[#718096] dark:text-zinc-400 mt-1">Found in your browser address bar when logged into Shopify. (e.g. <b>your-store.myshopify.com</b>)</p>
                      </div>
                    </div>

                    <div className="flex gap-3">
                      <Key className="size-4 text-[#4a5568] shrink-0 mt-0.5" />
                      <div>
                        <p className="text-[12px] font-bold text-[#2d3748] dark:text-zinc-200 leading-tight">Access Token <span className="text-[10px] font-mono text-emerald-600">shpat_...</span></p>
                        <p className="text-[11px] text-[#718096] dark:text-zinc-400 mt-1">
                          Go to <b>Settings → Apps → Develop Apps</b>. Create a Custom App, enable <b>read_inventory</b> &amp; <b>write_inventory</b> scopes, Install it, then click <b>Reveal Token</b> (shown once).
                        </p>
                      </div>
                    </div>

                    <div className="flex gap-3">
                      <MapPin className="size-4 text-[#4a5568] shrink-0 mt-0.5" />
                      <div>
                        <p className="text-[12px] font-bold text-[#2d3748] dark:text-zinc-200 leading-tight">Location ID</p>
                        <p className="text-[11px] text-[#718096] dark:text-zinc-400 mt-1">
                          In <b>Settings &gt; Locations</b>, click your primary branch. The ID is the long number at the end of the URL.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <Card id="api-configuration" className="lg:col-span-2 border-[#dfe3e8] dark:border-zinc-800 shadow-xs rounded-xl overflow-hidden">
                <CardContent className="p-6 space-y-6 bg-white dark:bg-zinc-900">
                  {loading ? (
                    <div className="space-y-6 animate-pulse">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {[1, 2, 3].map(i => (
                          <div key={i} className="space-y-2">
                            <Skeleton className="h-3 w-16" />
                            <Skeleton className="h-10 w-full rounded-lg" />
                          </div>
                        ))}
                      </div>
                      <Skeleton className="h-24 w-full rounded-xl" />
                      <Skeleton className="h-16 w-full rounded-xl" />
                    </div>
                  ) : (
                    <>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="col-span-1 md:col-span-2 space-y-1.5 pb-2 border-b border-[#dfe3e8] dark:border-zinc-800">
                          <Label className="text-[10px] font-bold text-[#202223] dark:text-zinc-400 uppercase tracking-tight">POS Branch — required *</Label>
                          <Select
                            value={config.pos_branch_id}
                            onValueChange={(val) => setConfig({ ...config, pos_branch_id: val })}
                            required
                          >
                            <SelectTrigger className="h-10 border-input rounded-lg bg-[#f9fafb] dark:bg-zinc-950/50 shadow-xs">
                              <SelectValue placeholder="Select Branch for Stock Sync" />
                            </SelectTrigger>
                            <SelectContent>
                              {branches.map(branch => (
                                <SelectItem key={branch.id} value={branch.id}>{branch.name}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <p className="text-[10px] text-[#6d7175] font-medium leading-tight">
                            {config.pos_branch_id && connectionStatus === "success"
                              ? "Shopify sales and stock deductions use this branch. Save after changing it."
                              : "Required for Shopify sales and stock deductions. Select a branch before saving."}
                          </p>
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-[10px] font-bold text-[#202223] dark:text-zinc-400">Shop URL</Label>
                          <Input
                            value={config.shop_url}
                            onChange={(e) => setConfig({ ...config, shop_url: e.target.value })}
                            className="h-10 border-input bg-[#f9fafb] dark:bg-zinc-800 rounded-lg"
                            placeholder="store.myshopify.com"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-[10px] font-bold text-[#202223] dark:text-zinc-400">Access Token <span className="text-[9px] font-mono text-emerald-600 font-normal">(must start with shpat_)</span></Label>
                          <Input
                            type="password"
                            value={config.access_token || ""}
                            onChange={(e) => setConfig({ ...config, access_token: e.target.value })}
                            className="h-10 border-input bg-[#f9fafb] dark:bg-zinc-800 rounded-lg"
                            placeholder="shpat_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                          />
                          <p className="text-[10px] text-muted-foreground">Leave blank to keep the saved token for this store. Enter a token when connecting a different store.</p>
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-[10px] font-bold text-[#202223] dark:text-zinc-400">Location ID</Label>
                          <Input
                            value={config.location_id}
                            onChange={(e) => setConfig({ ...config, location_id: e.target.value })}
                            className="h-10 border-input bg-[#f9fafb] dark:bg-zinc-800 rounded-lg font-mono"
                            placeholder="123456789"
                          />
                        </div>
                      </div>

                      {/* OAuth Credentials for 24h Auto-Refresh */}
                      <div className="p-4 bg-amber-50 dark:bg-amber-950/20 rounded-xl border border-amber-200 dark:border-amber-800/40 space-y-4">
                        <div className="flex items-center gap-2">
                          <RefreshCw className="size-3.5 text-amber-600" />
                          <span className="text-[12px] font-bold text-amber-700 dark:text-amber-400">24h Auto-Refresh Credentials</span>
                          <span className="text-[10px] text-amber-600 dark:text-amber-500 font-medium italic ml-auto">Optional — for automatic token renewal</span>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div className="space-y-1.5">
                            <Label className="text-[10px] font-bold text-[#202223] dark:text-zinc-400">Client ID <span className="text-[9px] font-mono text-amber-600 font-normal">(from Dev Dashboard)</span></Label>
                            <Input
                              value={config.client_id}
                              onChange={(e) => setConfig({ ...config, client_id: e.target.value })}
                              className="h-10 border-amber-200 dark:border-amber-800/50 bg-white dark:bg-zinc-900 rounded-lg font-mono text-xs"
                              placeholder="abc123def456..."
                            />
                          </div>
                          <div className="space-y-1.5">
                            <Label className="text-[10px] font-bold text-[#202223] dark:text-zinc-400">Client Secret <span className="text-[9px] font-mono text-amber-600 font-normal">(shpss_...)</span></Label>
                            <Input
                              type="password"
                              value={config.client_secret}
                              onChange={(e) => setConfig({ ...config, client_secret: e.target.value })}
                              className="h-10 border-amber-200 dark:border-amber-800/50 bg-white dark:bg-zinc-900 rounded-lg font-mono text-xs"
                              placeholder="shpss_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                            />
                          </div>
                        </div>
                        <p className="text-[10px] text-amber-600 dark:text-amber-500 leading-relaxed">
                          Shopify tokens expire every <b>24 hours</b>. Adding Client ID &amp; Secret lets the system auto-refresh via Client Credentials Grant — no manual re-entry needed.
                        </p>
                      </div>

                      <div className="flex items-center justify-between p-4 bg-[#f4f6f8] dark:bg-zinc-800/50 rounded-xl border border-[#dfe3e8] dark:border-zinc-700">
                        <div className="flex items-center gap-3">
                          <div className="size-10 bg-white dark:bg-zinc-900 rounded-lg flex items-center justify-center shadow-sm border border-[#dfe3e8] dark:border-zinc-700">
                            <Zap className={cn("size-5", config.enabled ? "text-[#008060] fill-[#008060]" : "text-zinc-300")} />
                          </div>
                          <div className="flex flex-col">
                            <span className="text-[13px] font-bold text-[#202223] dark:text-white">Real-time Background Sync</span>
                            <span className="text-[10px] text-[#6d7175] font-medium">Auto-push stock changes on every POS transaction</span>
                          </div>
                        </div>
                        <Switch aria-label="Real-time background sync" disabled={!canConfigureShopify} checked={config.enabled} onCheckedChange={(checked) => setConfig({ ...config, enabled: checked })} className="data-[state=checked]:bg-[#008060]" />
                      </div>
                    </>
                  )}


                  <div className="flex items-center justify-end pt-4 border-t border-[#dfe3e8] dark:border-zinc-800">
                    <Button
                      variant="outline"
                      className="h-10 border-[#dfe3e8] dark:border-zinc-700 hover:bg-[#f6f6f7] dark:hover:bg-zinc-800 text-xs font-bold px-6 rounded-lg"
                      onClick={testConnection}
                      disabled={!canConfigureShopify || verifying || syncing}
                    >
                      {verifying && <RefreshCw className="size-3 animate-spin mr-2" />}
                      Test Connection
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Danger Zone */}
            {connectionStatus === "success" && (
              <div className="p-6 bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-800/40 rounded-xl space-y-4">
                <div className="flex items-center gap-2">
                  <AlertCircle className="size-5 text-rose-600" />
                  <h3 className="text-sm font-bold text-rose-700 dark:text-rose-400">Danger Zone</h3>
                </div>
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-xs font-bold text-rose-700 dark:text-rose-300">Disconnect Shopify Integration</p>
                    <p className="text-[11px] text-rose-600/80 dark:text-rose-400/70 leading-relaxed">
                      This will remove your API credentials and disable all inventory synchronization.
                      Linked products will no longer update automatically.
                    </p>
                  </div>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button
                        variant="destructive"
                        className="h-10 px-6 font-bold text-xs bg-rose-600 hover:bg-rose-700 text-white rounded-lg shadow-sm"
                        disabled={!canConfigureShopify || loading}
                      >
                        Disconnect Store
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent className="bg-white dark:bg-zinc-900 border-[#dfe3e8] dark:border-zinc-800">
                      <AlertDialogHeader>
                        <AlertDialogTitle className="text-base font-bold text-[#202223] dark:text-white">Are you absolutely sure?</AlertDialogTitle>
                        <AlertDialogDescription className="text-xs text-[#6d7175] dark:text-zinc-400">
                          This action will permanently remove your Shopify integration settings from FoodCity POS.
                          You will need to re-enter your API credentials to reconnect.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel className="h-10 text-xs font-bold rounded-lg border-[#dfe3e8] dark:border-zinc-800">Cancel</AlertDialogCancel>
                        <AlertDialogAction
                          onClick={handleDisconnect}
                          className="h-10 text-xs font-bold rounded-lg bg-rose-600 hover:bg-rose-700 text-white"
                        >
                          Confirm Disconnect
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </div>
            )}

            {/* Security Info */}
            <div className="p-6 bg-white dark:bg-zinc-900 border border-[#dfe3e8] dark:border-zinc-800 rounded-xl flex gap-4 shadow-xs items-start">
              <div className="p-2.5 bg-emerald-500/10 rounded-xl border border-emerald-500/20 shadow-sm shadow-emerald-500/5 transition-transform hover:scale-105 cursor-default">
                <ShieldCheck className="size-5 text-[#008060]" />
              </div>
              <div className="space-y-1">
                <h4 className="text-xs font-bold text-[#202223] dark:text-zinc-100 leading-none mb-1">Data Security</h4>
                <p className="text-[11px] text-[#6d7175] dark:text-zinc-400 leading-relaxed font-medium opacity-80">
                  All synchronization occurs via TLS 1.3 secured tunnels. Your API credentials are never stored in cleartext and are restricted to specific organization scopes.
                </p>
              </div>
            </div>
            </fieldset>
          </TabsContent>
        </Tabs>
      </div>

      {/* Manual price-only comparison and sync */}
      <Sheet open={priceComparisonOpen} onOpenChange={open => { if (!pricePushLock.current) setPriceComparisonOpen(open); }}>
        <SheetContent className="w-full sm:max-w-2xl overflow-y-auto">
          <SheetHeader className="p-6 border-b border-[#dfe3e8] dark:border-zinc-800">
            <SheetTitle>Compare / update prices</SheetTitle>
            <SheetDescription>Compare live Shopify prices with linked ERP retail prices. Only prices you explicitly push will change on Shopify; stock and ERP prices stay unchanged.</SheetDescription>
          </SheetHeader>
          {priceComparisonLoading && !priceComparison ? (
            <div className="p-8 text-sm text-muted-foreground">Loading live prices...</div>
          ) : priceComparison ? (
            <div className="p-6 space-y-5">
              <h3 className="font-bold">{priceComparison.title}</h3>
              <Button
                disabled={!canSyncShopify || pricePushLoading || priceComparisonLoading || !priceComparison.variants.some(v => v.status === "different")}
                onClick={() => pushErpPrices(priceComparison.variants.filter(v => v.status === "different").map(v => v.shopify_variant_id))}
              >
                {pricePushLoading ? "Pushing prices..." : "Push all different ERP prices"}
              </Button>
              <div className="space-y-3">
                {priceComparison.variants.map(variant => (
                  <div key={variant.shopify_variant_id} className="rounded-lg border p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-1">
                      <p className="font-semibold text-sm">{variant.title} <span className="text-muted-foreground font-mono">{variant.sku || variant.barcode || "No SKU/barcode"}</span></p>
                      <p className="text-sm">Shopify: {variant.shopify_price} · ERP: {variant.erp_price ?? "Not available"}</p>
                      <p className="text-xs text-muted-foreground">
                        {variant.status === "different" ? "Prices differ" : variant.status === "same" ? "Prices match" :
                          variant.status === "ambiguous" ? "Duplicate SKU/barcode in ERP or this Shopify product; resolve before syncing" :
                            variant.status === "missing_sku" ? "Shopify variant has no SKU or barcode" :
                              variant.status === "invalid_price" ? "ERP price is invalid" : "No synced ERP variant with this SKU or barcode"}
                      </p>
                    </div>
                    <Button size="sm" variant="outline" disabled={!canSyncShopify || variant.status !== "different" || pricePushLoading || priceComparisonLoading}
                      onClick={() => pushErpPrices([variant.shopify_variant_id])}>
                      {pricePushIds.includes(variant.shopify_variant_id) ? "Updating…" : "Update price"}
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="p-6 text-sm text-muted-foreground">Price comparison unavailable. Close and try again.</p>
          )}
        </SheetContent>
      </Sheet>

      {/* Shopify Product Detailed Sheet */}
      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent side="right" className="w-full sm:max-w-xl md:max-w-2xl bg-white dark:bg-zinc-950 border-l border-[#dfe3e8] dark:border-zinc-800 p-0 overflow-y-auto">
          <SheetHeader className="p-6 border-b border-[#dfe3e8] dark:border-zinc-800 bg-[#f4f6f8] dark:bg-zinc-900 sticky top-0 z-10">
            <SheetTitle className="text-xl font-bold text-[#202223] dark:text-white flex items-center gap-3">
              <Store className="size-5 text-[#008060]" />
              Product Detailed Sheet
            </SheetTitle>
            <SheetDescription className="text-xs text-[#6d7175] dark:text-zinc-400">
              Live data fetched directly from Shopify Admin API.
            </SheetDescription>
          </SheetHeader>

          {sheetLoading ? (
            <div className="p-12 flex flex-col items-center justify-center space-y-4">
              <RefreshCw className="size-8 animate-spin text-[#008060]" />
              <p className="text-sm font-medium text-muted-foreground animate-pulse">Loading live data from Shopify...</p>
            </div>
          ) : sheetProduct ? (
            <div className="p-6 space-y-8">
              {/* Header Info */}
              <div className="flex gap-6 items-start">
                <div className="w-24 h-24 bg-white dark:bg-zinc-900 rounded-xl overflow-hidden border border-[#dfe3e8] dark:border-zinc-800 shadow-sm shrink-0">
                  {sheetProduct.image ? (
                    <img src={sheetProduct.image.src} alt={sheetProduct.title} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center"><Package className="size-8 text-slate-300" /></div>
                  )}
                </div>
                <div className="flex-1 space-y-2">
                  <h2 className="text-xl font-black text-[#202223] dark:text-white leading-tight">{sheetProduct.title}</h2>
                  <div className="flex flex-wrap gap-2">
                    <span className={cn(
                      "inline-flex items-center px-2.5 py-1 rounded-md text-[11px] font-bold border",
                      sheetProduct.status === 'active' ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-amber-50 text-amber-700 border-amber-200"
                    )}>
                      Status: {sheetProduct.status.toUpperCase()}
                    </span>
                    <span className="inline-flex items-center px-2.5 py-1 rounded-md text-[11px] font-bold bg-slate-50 text-slate-700 border border-slate-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700">
                      ID: {sheetProduct.id}
                    </span>
                    {sheetProduct.vendor && (
                      <span className="inline-flex items-center px-2.5 py-1 rounded-md text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                        Vendor: {sheetProduct.vendor}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Description */}
              {sheetProduct.body_html && (
                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-[#202223] dark:text-white flex items-center gap-2">
                    <Info className="size-4 text-[#008060]" /> Description
                  </h3>
                  <div
                    className="prose prose-sm max-w-none dark:prose-invert text-[#6d7175] dark:text-zinc-300 p-4 bg-[#f4f6f8] dark:bg-zinc-900 rounded-xl border border-[#dfe3e8] dark:border-zinc-800 max-h-60 overflow-y-auto"
                    dangerouslySetInnerHTML={{ __html: sheetProduct.body_html }}
                  />
                </div>
              )}

              {/* Variants Table */}
              <div className="space-y-3">
                <h3 className="text-sm font-bold text-[#202223] dark:text-white flex items-center gap-2">
                  <Layers className="size-4 text-[#008060]" /> Variants ({sheetProduct.variants?.length || 0})
                </h3>
                <div className="rounded-xl border border-[#dfe3e8] dark:border-zinc-800 overflow-hidden shadow-sm">
                  <table className="w-full text-left border-collapse">
                    <thead className="bg-[#f4f6f8] dark:bg-zinc-900 border-b border-[#dfe3e8] dark:border-zinc-800">
                      <tr>
                        <th className="p-3 text-[11px] font-bold text-[#6d7175] dark:text-zinc-400">Variant Title</th>
                        <th className="p-3 text-[11px] font-bold text-[#6d7175] dark:text-zinc-400">SKU</th>
                        <th className="p-3 text-[11px] font-bold text-[#6d7175] dark:text-zinc-400">Price</th>
                        <th className="p-3 text-[11px] font-bold text-[#6d7175] dark:text-zinc-400 text-center">Stock</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#dfe3e8] dark:divide-zinc-800 bg-white dark:bg-zinc-950">
                      {sheetProduct.variants?.map((variant) => (
                        <tr key={variant.id} className="hover:bg-slate-50 dark:hover:bg-zinc-900/50">
                          <td className="p-3">
                            <span className="text-[12px] font-bold text-[#202223] dark:text-zinc-100">{variant.title}</span>
                          </td>
                          <td className="p-3">
                            <span className="text-[11px] font-mono font-medium text-slate-500 dark:text-slate-400">{variant.sku || '--'}</span>
                          </td>
                          <td className="p-3">
                            <span className="text-[12px] font-bold text-emerald-600 dark:text-emerald-400">LKR {variant.price}</span>
                          </td>
                          <td className="p-3 text-center">
                            <span className={cn(
                              "inline-flex px-2 py-0.5 rounded text-[10px] font-bold",
                              variant.inventory_quantity > 0 ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"
                            )}>
                              {variant.inventory_quantity || 0}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-12 text-center text-sm text-muted-foreground">No product data loaded.</div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
