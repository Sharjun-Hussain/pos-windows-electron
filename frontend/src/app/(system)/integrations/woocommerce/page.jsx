"use client";

import { pageTitle } from "@/config/brand";
import React, { useState, useEffect, useMemo, Suspense } from "react";
import { useSession } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
  Store, RefreshCw, CheckCircle2, ShieldCheck, Package, Activity,
  Search, Key, MapPin, Save, CloudUpload, Copy, ShoppingCart, ArrowDownCircle,
  ChevronDown, ChevronRight, Upload, Settings2, ListChecks, Globe, ClipboardList,
  AlertTriangle, HelpCircle, Layers, Check, ExternalLink, Zap, Lock, Info, Trash2
} from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";

export default function WooCommerceSettingsPage() {
  return (
    <Suspense fallback={null}>
      <WooCommerceInner />
    </Suspense>
  );
}

// Settings LAST — operational tabs first
const VALID_TABS = ["products", "woo", "orders", "setup", "settings"];
const TAB_LABELS = {
  products: "POS Products",
  woo: "Website",
  orders: "Orders",
  setup: "Setup Guide",
  settings: "Settings",
};

function WooCommerceInner() {
  const { data: session } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [loading, setLoading] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [pushProgress, setPushProgress] = useState(null); // { done, total }
  const [pulling, setPulling] = useState(false);
  const [products, setProducts] = useState([]);
  const [wooProducts, setWooProducts] = useState([]);
  const [wooOrders, setWooOrders] = useState([]);
  const [branches, setBranches] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [activeTab, setActiveTab] = useState(() => {
    const t = searchParams?.get("tab");
    return t && VALID_TABS.includes(t) ? t : "products";
  });
  const [search, setSearch] = useState("");

  // Keep tab in URL (?tab=...) so refresh / share / back button works
  const handleTabChange = (v) => {
    setActiveTab(v);
    const params = new URLSearchParams(searchParams?.toString() || "");
    params.set("tab", v);
    router.replace(`?${params.toString()}`, { scroll: false });
  };

  const [config, setConfig] = useState({
    store_url: "", consumer_key: "", consumer_secret: "", webhook_secret: "",
    pos_branch_id: "", price_field: "price", sync_images: false,
    auto_import_orders: true, enabled: false, connected: false
  });

  const [configLoaded, setConfigLoaded] = useState(false);

  // Sync if user pastes URL or uses back/forward
  useEffect(() => {
    const t = searchParams?.get("tab");
    if (t && VALID_TABS.includes(t) && t !== activeTab) setActiveTab(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  // Default to Settings if integration is not configured / not enabled yet
  useEffect(() => {
    if (!configLoaded) return;
    const t = searchParams?.get("tab");
    if (!t) {
      if (config.connected && config.enabled) {
        handleTabChange("products");
      } else {
        handleTabChange("settings");
      }
    }
  }, [configLoaded, config.connected, config.enabled]);

  useEffect(() => {
    document.title = pageTitle("WooCommerce Integration");
    if (session?.accessToken) { fetchConfig(); fetchBranches(); fetchAnalytics(); }
  }, [session]);

  const api = (path, opts = {}) =>
    fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/woocommerce${path}`, {
      ...opts,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${session?.accessToken}`, ...(opts.headers || {}) }
    }).then((r) => r.json());

  // Push calls can be slow (images/variations). Time them out per product so one
  // stuck request can never leave the button permanently disabled.
  const apiWithTimeout = async (path, opts = {}, ms = 5 * 60 * 1000) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), ms);
    try {
      return await api(path, { ...opts, signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
  };

  // ── Data loaders ──────────────────────────────────────────
  const fetchConfig = async () => {
    try {
      setLoading(true);
      const data = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/woocommerce/config`, {
        headers: { Authorization: `Bearer ${session?.accessToken}` }
      }).then((r) => r.json());
      if (data.status === "success" && data.data) setConfig((p) => ({ ...p, ...data.data }));
    } catch { toast.error("Failed to load WooCommerce config"); }
    finally {
      setLoading(false);
      setConfigLoaded(true);
    }
  };

  const fetchBranches = async () => {
    try {
      const data = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/branches/active/list`, {
        headers: { Authorization: `Bearer ${session?.accessToken}` }
      }).then((r) => r.json());
      if (data.status === "success") setBranches(data.data || []);
    } catch {}
  };

  const fetchAnalytics = async () => {
    try {
      const data = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/woocommerce/analytics`, {
        headers: { Authorization: `Bearer ${session?.accessToken}` }
      }).then((r) => r.json());
      if (data.status === "success") setAnalytics(data.data);
    } catch {}
  };

  const fetchLocal = async () => {
    try {
      const data = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/woocommerce/products`, {
        headers: { Authorization: `Bearer ${session?.accessToken}` }
      }).then((r) => r.json());
      if (data.status === "success") setProducts(Array.isArray(data.data) ? data.data : []);
    } catch { toast.error("Failed to load products"); }
  };

  const fetchWoo = async () => {
    if (!config.enabled) return;
    try {
      const data = await api("/woo-products?per_page=20");
      if (data.status === "success") setWooProducts(Array.isArray(data.data) ? data.data : []);
      else if (data.message) toast.error(data.message);
    } catch { toast.error("Failed to load Woo products"); }
  };

  const fetchOrders = async () => {
    if (!config.enabled) return;
    try {
      const data = await api("/woo-orders?per_page=20");
      if (data.status === "success") setWooOrders(Array.isArray(data.data) ? data.data : []);
      else toast.error(data.message || "Failed to load orders");
    } catch { toast.error("Failed to load orders"); }
  };

  useEffect(() => {
    if (!session?.accessToken || !configLoaded) return;
    if (activeTab === "products") fetchLocal();
    if (activeTab === "woo") fetchWoo();
    if (activeTab === "orders") fetchOrders();
  }, [activeTab, configLoaded, config.enabled]);

  // ── Actions: connection ────────────────────────────────────
  const handleSave = async () => {
    try {
      setLoading(true);
      const data = await api("/config", { method: "POST", body: JSON.stringify(config) });
      if (data.status === "success") {
        toast.success("WooCommerce configuration verified and saved!");
        await fetchConfig();
        fetchAnalytics();
        if (config.enabled) {
          handleTabChange("products");
        }
      } else toast.error(data.message || "Save failed");
    } catch { toast.error("Save failed"); }
    finally { setLoading(false); }
  };

  const handleVerify = async () => {
    try {
      setVerifying(true);
      const data = await api("/verify", { method: "POST", body: JSON.stringify({ store_url: config.store_url, consumer_key: config.consumer_key, consumer_secret: config.consumer_secret }) });
      if (data.status === "success") toast.success(`Connected! ${data.data?.woo_products ?? 0} products, ${data.data?.woo_orders ?? 0} orders on site.`);
      else toast.error(data.message || "Connection failed");
    } catch { toast.error("Connection failed"); }
    finally { setVerifying(false); }
  };

  const handleDisconnect = async () => {
    try {
      setLoading(true);
      const data = await api("/disconnect", { method: "POST" });
      if (data.status === "success") {
        toast.success("WooCommerce store disconnected");
        setConfig({
          store_url: "", consumer_key: "", consumer_secret: "", webhook_secret: "",
          pos_branch_id: "", price_field: "price", sync_images: false,
          auto_import_orders: true, enabled: false, connected: false
        });
        fetchConfig();
        fetchAnalytics();
        handleTabChange("settings");
      } else toast.error(data.message || "Disconnect failed");
    } catch { toast.error("Disconnect failed"); }
    finally { setLoading(false); }
  };

  // ── Actions: sync ──────────────────────────────────────────
  const handlePush = async () => {
    if (!config.enabled) {
      toast.error("WooCommerce is not configured or disabled. Please enable it in Settings first.");
      return;
    }
    try {
      setSyncing(true);
      const body = selectedIds.length > 0 ? { productIds: selectedIds } : {};
      const data = await apiWithTimeout("/push", { method: "POST", body: JSON.stringify(body) }, 15 * 60 * 1000);
      if (data.status === "success") {
        const res = data.data?.results;
        if (!res || res.total === 0) {
          toast.info("No products found to push");
        } else if (res.failed > 0 && res.pushed === 0) {
          toast.error(res.errors?.[0]?.error || `Failed to push ${res.failed} product(s)`);
        } else if (res.failed > 0) {
          toast.warning(`Pushed ${res.pushed} product(s), ${res.failed} failed: ${res.errors?.[0]?.error || ""}`);
        } else {
          toast.success(`Successfully pushed ${res.pushed} product(s) to WooCommerce!`);
        }
        if (res?.image_warnings?.length) {
          toast.warning(`${res.image_warnings.length} product image(s) could not be uploaded. Make sure BACKEND_URL is a public HTTPS URL reachable by WooCommerce.`);
        }
        if (selectedIds.length > 0) setSelectedIds([]);
        fetchLocal();
        fetchAnalytics();
      } else toast.error(data.message || "Push failed");
    } catch (err) { toast.error(err?.name === "AbortError" ? "Push timed out — try pushing fewer products at a time." : (err.message || "Push failed")); }
    finally { setSyncing(false); }
  };

  const handlePull = async () => {
    if (!config.enabled) {
      toast.error("WooCommerce is not configured or disabled. Please enable it in Settings first.");
      return;
    }
    if (!confirm("Pull all WooCommerce products into POS? Existing SKUs will be skipped unless overwrite is needed.")) return;
    try {
      setPulling(true);
      const data = await api("/pull", { method: "POST", body: JSON.stringify({ overwrite: false }) });
      if (data.status === "success") toast.success(`Pulled: ${data.data?.created || 0} created, ${data.data?.updated || 0} updated, ${data.data?.skipped || 0} skipped`);
      else toast.error(data.message || "Pull failed");
    } catch { toast.error("Pull failed"); }
    finally { setPulling(false); }
  };

  const toggleSync = async (id, enabled) => {
    try {
      const data = await api("/products/sync", { method: "POST", body: JSON.stringify({ productIds: [id], enabled }) });
      if (data.status === "success") {
        setProducts((prev) => prev.map((p) => (p.id === id
          ? { ...p, woocommerce_sync_enabled: enabled, variants: (p.variants || []).map((v) => ({ ...v, woocommerce_sync_enabled: enabled })) }
          : p)));
        toast.success(enabled ? "Product enabled for WooCommerce sync" : "Product removed from sync");
        if (enabled && config.enabled && config.connected) {
          pushProduct(id);
        }
      } else toast.error("Update failed");
    } catch { toast.error("Update failed"); }
  };

  const toggleVariantSync = async (productId, variantId, enabled) => {
    try {
      const data = await api("/variants/sync", { method: "POST", body: JSON.stringify({ variantIds: [variantId], enabled }) });
      if (data.status === "success") {
        setProducts((prev) => prev.map((p) => (p.id === productId
          ? { ...p, variants: (p.variants || []).map((v) => (v.id === variantId ? { ...v, woocommerce_sync_enabled: enabled } : v)) }
          : p)));
        toast.success(enabled ? "Variant added to Woo sync" : "Variant removed from Woo sync");
      } else toast.error(data.message || "Update failed");
    } catch { toast.error("Update failed"); }
  };

  const pushProduct = async (productId) => {
    if (!config.enabled) {
      toast.error("WooCommerce is not configured or disabled. Please enable it in Settings first.");
      return;
    }
    try {
      const data = await api(`/products/${productId}/push`, { method: "POST" });
      if (data.status === "success") {
        toast.success(data.data?.type === "variable" ? `Pushed variable product + ${data.data?.variations?.length || 0} variations` : `Pushed ${data.data?.sku || "product"} (Woo #${data.data?.woo_id})`);
        if (data.data?.image_warning) {
          toast.warning(`Images not uploaded: ${data.data.image_warning}. Check that BACKEND_URL is publicly reachable.`);
        }
        fetchLocal();
      } else toast.error(data.message || "Push failed");
    } catch { toast.error("Push failed"); }
  };

  const pushVariant = async (variantId) => {
    if (!config.enabled) {
      toast.error("WooCommerce is not configured or disabled. Please enable it in Settings first.");
      return;
    }
    try {
      const data = await api(`/variants/${variantId}/push`, { method: "POST" });
      if (data.status === "success") {
        toast.success(`Pushed variant ${data.data?.sku || ""} (var #${data.data?.woo_variation_id || data.data?.woo_id})`);
        if (data.data?.image_warning) {
          toast.warning(`Images not uploaded: ${data.data.image_warning}. Check that BACKEND_URL is publicly reachable.`);
        }
      } else toast.error(data.message || "Push failed");
    } catch { toast.error("Push failed"); }
  };

  // Multi-select (products)
  const [selectedIds, setSelectedIds] = useState([]);
  const [expandedId, setExpandedId] = useState(null);
  const toggleSelect = (id) => setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  const toggleSelectAll = () => setSelectedIds((prev) => (prev.length === filtered.length ? [] : filtered.map((p) => p.id)));

  const pushSelected = async () => {
    if (!config.enabled) {
      toast.error("WooCommerce is not configured or disabled. Please enable it in Settings first.");
      return;
    }
    if (!selectedIds.length) { toast.error("Select at least 1 product"); return; }

    // Push one product at a time so the UI stays responsive and shows progress.
    // (A single request for 100s of products used to look "frozen".)
    const ids = [...selectedIds];
    let pushed = 0;
    const failedIds = [];
    const errors = [];
    let imageWarnings = 0;

    setSyncing(true);
    setPushProgress({ done: 0, total: ids.length });
    try {
      for (let i = 0; i < ids.length; i++) {
        try {
          const data = await apiWithTimeout(`/products/${ids[i]}/push`, { method: "POST" });
          if (data.status === "success") {
            pushed++;
            if (data.data?.image_warning) imageWarnings++;
          } else {
            failedIds.push(ids[i]);
            errors.push(data.message || "Push failed");
          }
        } catch (err) {
          failedIds.push(ids[i]);
          errors.push(err?.name === "AbortError" ? "Request timed out" : (err?.message || "Push failed"));
        }
        setPushProgress({ done: i + 1, total: ids.length });
      }

      if (pushed === 0 && failedIds.length > 0) {
        toast.error(errors[0] || `Failed to push ${failedIds.length} product(s)`);
      } else if (failedIds.length > 0) {
        toast.warning(`Pushed ${pushed} product(s), ${failedIds.length} failed: ${errors[0] || ""}`);
      } else if (pushed > 0) {
        toast.success(`Successfully pushed ${pushed} product(s) to WooCommerce!`);
      } else {
        toast.info("No products found to push");
      }
      if (imageWarnings > 0) {
        toast.warning(`${imageWarnings} product image(s) could not be uploaded. Make sure BACKEND_URL is a public HTTPS URL reachable by WooCommerce.`);
      }

      // Keep failed products selected so the user can retry just those.
      setSelectedIds(failedIds);
      if (pushed > 0) {
        fetchLocal();
        fetchAnalytics();
      }
    } finally {
      setSyncing(false);
      setPushProgress(null);
    }
  };

  const importOrder = async (id) => {
    try {
      const data = await api(`/woo-orders/${id}/import`, { method: "POST" });
      if (data.status === "success") toast.success(`Imported as ${data.data?.invoice_number || "sale"}`);
      else toast.error(data.message || "Import failed");
    } catch { toast.error("Import failed"); }
  };

  const copy = (t, l) => { navigator.clipboard.writeText(t); toast.success(`${l} copied!`); };

  const backendBase = process.env.NEXT_PUBLIC_API_BASE_URL?.replace("/api/v1", "") || "http://localhost:5001";
  const webhookUrl = `${backendBase}/api/v1/webhooks/woocommerce?org_id=${session?.user?.organization_id || "<ORG_ID>"}`;

  const filtered = useMemo(() => {
    if (!search) return products;
    const q = search.toLowerCase();
    return products.filter((p) => p.name?.toLowerCase().includes(q) || p.sku?.toLowerCase().includes(q) || p.code?.toLowerCase().includes(q)
      || (p.variants || []).some((v) => v.sku?.toLowerCase().includes(q) || v.barcode?.toLowerCase().includes(q) || v.name?.toLowerCase().includes(q)));
  }, [products, search]);

  const connected = !!(config.enabled && (config.connected || (config.store_url && config.consumer_key)));
  const statusLabel = analytics?.sync_status || (connected ? "Active" : "Disabled");
  const stats = [
    { label: "Woo Products", val: analytics?.woo_products ?? 0, desc: "On website", icon: Store, bg: "bg-[#8b5cf6]" },
    { label: "Woo Orders", val: analytics?.woo_orders ?? 0, desc: "Total online", icon: ShoppingCart, bg: "bg-[#0ea5e9]" },
    { label: "Linked Variants", val: analytics?.linked_local_variants ?? 0, desc: "Sync-enabled", icon: Package, bg: "bg-[#10b981]" },
    { label: "Status", val: statusLabel, desc: "Sync engine", icon: Activity, bg: "bg-[#f59e0b]", isStatus: true },
  ];

  return (
    <div className="min-h-screen bg-[#f6f6f7] dark:bg-zinc-950 font-sans antialiased text-[#202223] dark:text-zinc-100">
      {/* ── Header ─────────────────────────────────────────── */}
      <div className="bg-white dark:bg-zinc-900 border-b border-[#e1e3e5] dark:border-zinc-800 px-8 py-4 sticky top-0 z-20 shadow-xs">
        <div className="max-w-[1400px] mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-4">
            <div className="h-10 w-10 bg-violet-600 rounded-lg flex items-center justify-center shrink-0">
              <Store className="size-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold flex items-center gap-2.5 text-zinc-900 dark:text-zinc-100">
                WooCommerce Integration
                {connected ? (
                  <span className="text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 px-2.5 py-0.5 rounded-full flex items-center gap-1.5">
                    <CheckCircle2 className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                    Connected
                  </span>
                ) : (
                  <span className="text-xs font-medium bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-300 dark:border-amber-800 px-2.5 py-0.5 rounded-full">
                    Not Connected
                  </span>
                )}
              </h1>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">
                Two-way synchronization for products, stock inventory, and online orders.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleVerify}
              disabled={verifying}
              className="border-zinc-300 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 font-medium"
            >
              <ShieldCheck className="size-3.5 mr-2 text-emerald-600" />
              {verifying ? "Testing..." : "Test Connection"}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => { fetchConfig(); fetchAnalytics(); }}
              className="text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 font-medium"
            >
              <RefreshCw className={cn("size-3.5 mr-2", loading && "animate-spin")} />
              Refresh
            </Button>
            <Button
              size="sm"
              onClick={handleSave}
              disabled={loading}
              className="bg-[#008060] hover:bg-[#006e52] text-white font-medium"
            >
              <Save className="size-3.5 mr-2" />
              Save
            </Button>
          </div>
        </div>
      </div>

      <div className="max-w-[1400px] mx-auto px-8 py-6 space-y-6">
        {/* ── Stats ────────────────────────────────────────── */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {stats.map((s) => (
            <div key={s.label} className="bg-white dark:bg-zinc-900 rounded-xl px-5 py-4 flex items-center gap-4 shadow-xs border border-zinc-200 dark:border-zinc-800">
              <div className={cn("w-11 h-11 rounded-xl flex items-center justify-center shrink-0 shadow-xs", s.bg)}>
                <s.icon className="size-5 text-white" strokeWidth={2} />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400 truncate">{s.label}</p>
                <p className={cn("font-bold text-zinc-900 dark:text-zinc-100 leading-tight truncate mt-0.5", s.isStatus ? "text-lg" : "text-xl")}>{s.val}</p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">{s.desc}</p>
              </div>
            </div>
          ))}
        </div>

        <Tabs value={activeTab} onValueChange={handleTabChange}>
          <TabsList className="bg-transparent h-auto p-0 flex gap-8 justify-start rounded-none border-b border-[#dfe3e8] dark:border-zinc-800 mb-6">
            <TabsTrigger
              value="products"
              className="flex items-center gap-2 rounded-none bg-transparent data-[state=active]:bg-transparent data-[state=active]:text-[#008060] dark:data-[state=active]:text-emerald-500 data-[state=active]:border-b-2 data-[state=active]:border-[#008060] dark:data-[state=active]:border-emerald-500 data-[state=active]:shadow-none font-semibold text-sm h-11 px-0 transition-all border-b-2 border-transparent text-muted-foreground hover:text-foreground"
            >
              <ListChecks className="size-4" />
              POS Products
              {products.length > 0 && (
                <span className="ml-1 px-1.5 py-0.5 rounded-full bg-[#f4f6f8] dark:bg-zinc-800 text-[10px] font-bold text-[#6d7175] dark:text-zinc-400 border border-[#dfe3e8] dark:border-zinc-700">
                  {products.length}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger
              value="woo"
              className="flex items-center gap-2 rounded-none bg-transparent data-[state=active]:bg-transparent data-[state=active]:text-[#008060] dark:data-[state=active]:text-emerald-500 data-[state=active]:border-b-2 data-[state=active]:border-[#008060] dark:data-[state=active]:border-emerald-500 data-[state=active]:shadow-none font-semibold text-sm h-11 px-0 transition-all border-b-2 border-transparent text-muted-foreground hover:text-foreground"
            >
              <Globe className="size-4" />
              Website Products
              {analytics?.woo_products > 0 && (
                <span className="ml-1 px-1.5 py-0.5 rounded-full bg-[#f4f6f8] dark:bg-zinc-800 text-[10px] font-bold text-[#6d7175] dark:text-zinc-400 border border-[#dfe3e8] dark:border-zinc-700">
                  {analytics.woo_products}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger
              value="orders"
              className="flex items-center gap-2 rounded-none bg-transparent data-[state=active]:bg-transparent data-[state=active]:text-[#008060] dark:data-[state=active]:text-emerald-500 data-[state=active]:border-b-2 data-[state=active]:border-[#008060] dark:data-[state=active]:border-emerald-500 data-[state=active]:shadow-none font-semibold text-sm h-11 px-0 transition-all border-b-2 border-transparent text-muted-foreground hover:text-foreground"
            >
              <ShoppingCart className="size-4" />
              Orders
              {analytics?.woo_orders > 0 && (
                <span className="ml-1 px-1.5 py-0.5 rounded-full bg-[#f4f6f8] dark:bg-zinc-800 text-[10px] font-bold text-[#6d7175] dark:text-zinc-400 border border-[#dfe3e8] dark:border-zinc-700">
                  {analytics.woo_orders}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger
              value="setup"
              className="flex items-center gap-2 rounded-none bg-transparent data-[state=active]:bg-transparent data-[state=active]:text-[#008060] dark:data-[state=active]:text-emerald-500 data-[state=active]:border-b-2 data-[state=active]:border-[#008060] dark:data-[state=active]:border-emerald-500 data-[state=active]:shadow-none font-semibold text-sm h-11 px-0 transition-all border-b-2 border-transparent text-muted-foreground hover:text-foreground"
            >
              <ClipboardList className="size-4" />
              Setup Guide
            </TabsTrigger>
            <TabsTrigger
              value="settings"
              className="flex items-center gap-2 rounded-none bg-transparent data-[state=active]:bg-transparent data-[state=active]:text-[#008060] dark:data-[state=active]:text-emerald-500 data-[state=active]:border-b-2 data-[state=active]:border-[#008060] dark:data-[state=active]:border-emerald-500 data-[state=active]:shadow-none font-semibold text-sm h-11 px-0 transition-all border-b-2 border-transparent text-muted-foreground hover:text-foreground"
            >
              <Settings2 className="size-4" />
              Settings
            </TabsTrigger>
          </TabsList>

          {/* ── TAB 1: POS Products ────────────────────────── */}
          <TabsContent value="products" className="mt-4">
            {!config.enabled && (
              <div className="mb-4 rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/20 p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-400">
                    <AlertTriangle className="size-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-semibold text-amber-900 dark:text-amber-300">WooCommerce Integration is Disabled or Not Configured</h4>
                    <p className="text-xs text-amber-700 dark:text-amber-400/90 mt-0.5">Please add your Store URL, Consumer Key, and Consumer Secret, then turn sync ON in Settings before pushing products.</p>
                  </div>
                </div>
                <Button size="sm" variant="outline" onClick={() => handleTabChange("settings")} className="shrink-0 border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/40">
                  Open Settings
                </Button>
              </div>
            )}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <CardTitle className="text-base">Push products to website</CardTitle>
                    <CardDescription>Toggle sync per product (all variants) or expand for per-variant control. 1 variant → Woo simple · 2+ → variable + variations.</CardDescription>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button size="sm" variant="outline" onClick={fetchLocal}><RefreshCw className="size-3 mr-2" />Reload</Button>
                    {selectedIds.length > 0 ? (
                      <>
                        <Button size="sm" variant="ghost" onClick={() => setSelectedIds([])} className="text-xs">
                          Clear ({selectedIds.length})
                        </Button>
                        <Button size="sm" className="bg-[#008060] hover:bg-[#006e52] text-white" onClick={pushSelected} disabled={syncing}>
                          {syncing ? (
                            <>
                              <RefreshCw className="size-3 mr-2 animate-spin" />
                              Pushing{pushProgress ? ` ${pushProgress.done}/${pushProgress.total}` : "…"}
                            </>
                          ) : (
                            <>
                              <Upload className="size-3 mr-2" />Push Selected ({selectedIds.length})
                            </>
                          )}
                        </Button>
                      </>
                    ) : (
                      <Button size="sm" className="bg-[#008060] hover:bg-[#006e52] text-white" onClick={handlePush} disabled={syncing}>
                        <CloudUpload className={cn("size-3 mr-2", syncing && "animate-spin")} />{syncing ? "Pushing…" : "Push All"}
                      </Button>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent className="pt-0">
                <div className="relative mb-3"><Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                  <Input className="pl-9" placeholder="Search by name / SKU / code… (variants too)" value={search} onChange={(e) => setSearch(e.target.value)} />
                </div>
                <div className="divide-y border rounded-xl overflow-hidden">
                  <div className="flex items-center gap-3 px-4 py-2 bg-muted/40 text-[11px] font-bold uppercase text-muted-foreground">
                    <Checkbox checked={filtered.length > 0 && selectedIds.length === filtered.length} onCheckedChange={toggleSelectAll} />
                    <span>Select all ({filtered.length})</span>
                  </div>
                  {filtered.slice(0, 100).map((p) => {
                    const expanded = expandedId === p.id;
                    const variants = p.variants || [];
                    return (
                      <div key={p.id} className="hover:bg-muted/40">
                        <div className="flex items-center gap-3 px-4 py-2.5">
                          <Checkbox checked={selectedIds.includes(p.id)} onCheckedChange={() => toggleSelect(p.id)} />
                          <button onClick={() => setExpandedId(expanded ? null : p.id)} className="shrink-0 p-1 rounded hover:bg-muted" title={variants.length ? "Show variants" : "No variants"}>
                            {expanded ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                          </button>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-bold truncate">{p.name}</p>
                            <p className="text-[11px] text-muted-foreground">{p.code || p.sku || "no-sku"} · {variants.length} variant(s){p.woocommerce_product_id ? ` · Woo #${p.woocommerce_product_id}` : " · not linked"}</p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <Button size="sm" variant="outline" onClick={() => pushProduct(p.id)}>Push</Button>
                            <span className={cn("text-[10px] font-bold uppercase hidden sm:inline", p.woocommerce_sync_enabled ? "text-emerald-600" : "text-muted-foreground")}>{p.woocommerce_sync_enabled ? "Syncing" : "Off"}</span>
                            <Switch checked={!!p.woocommerce_sync_enabled} onCheckedChange={(v) => toggleSync(p.id, v)} />
                          </div>
                        </div>
                        {expanded && (
                          <div className="ml-12 mr-4 mb-3 border rounded-lg overflow-hidden bg-background">
                            {!variants.length && <p className="p-3 text-xs text-muted-foreground">No variants for this product.</p>}
                            {variants.map((v) => (
                              <div key={v.id} className="flex items-center gap-2 px-3 py-2 border-b last:border-0 text-xs">
                                <div className="min-w-0 flex-1">
                                  <p className="font-bold truncate">{v.name || v.sku || v.barcode || v.id.slice(0, 8)}</p>
                                  <p className="text-[11px] text-muted-foreground">SKU: {v.sku || "—"} · Rs {v.price} · stock {v.stock_quantity ?? "—"}{v.woocommerce_variation_id ? ` · Var #${v.woocommerce_variation_id}` : ""}</p>
                                </div>
                                <Button size="sm" variant="ghost" onClick={() => pushVariant(v.id)}>Push variant</Button>
                                <Switch checked={!!v.woocommerce_sync_enabled} onCheckedChange={(val) => toggleVariantSync(p.id, v.id, val)} />
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                  {!filtered.length && <p className="p-6 text-center text-sm text-muted-foreground">No products. Click Reload.</p>}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* ── TAB 2: Website products ────────────────────── */}
          <TabsContent value="woo" className="mt-4">
            <Card>
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <CardTitle className="text-base">Website products</CardTitle>
                    <CardDescription>Live from your WooCommerce store. Pull them into POS, or push POS stock up.</CardDescription>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button size="sm" variant="outline" onClick={fetchWoo}>Reload</Button>
                    <Button size="sm" variant="outline" onClick={handlePull} disabled={pulling}><ArrowDownCircle className="size-3 mr-2" />{pulling ? "Pulling…" : "Pull all into POS"}</Button>
                    <Button size="sm" onClick={handlePush} disabled={syncing}><CloudUpload className="size-3 mr-2" />Push stock up</Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="pt-0">
                <div className="divide-y border rounded-xl overflow-hidden">
                  {wooProducts.map((w) => (
                    <div key={w.id} className="flex items-center justify-between px-4 py-2.5">
                      <div><p className="text-sm font-bold">{w.name}</p><p className="text-[11px] text-muted-foreground">#{w.id} · {w.sku || "no-sku"} · {w.type} · stock {w.stock_quantity ?? "—"} · Rs {w.regular_price || w.price || "—"}</p></div>
                      <span className="text-[10px] font-bold uppercase text-muted-foreground">{w.status}</span>
                    </div>
                  ))}
                  {!wooProducts.length && (
                    <p className="p-6 text-center text-sm text-muted-foreground">
                      {!config.enabled ? "WooCommerce is not configured or disabled. Please configure and enable it in Settings tab." : "Click Reload to fetch from website."}
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* ── TAB 3: Orders ──────────────────────────────── */}
          <TabsContent value="orders" className="mt-4">
            <Card>
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <CardTitle className="text-base">Online orders → POS sales</CardTitle>
                    <CardDescription>Import website orders as completed POS sales (matched by SKU).</CardDescription>
                  </div>
                  <Button size="sm" variant="outline" onClick={fetchOrders}>Reload orders</Button>
                </div>
              </CardHeader>
              <CardContent className="pt-0">
                <div className="divide-y border rounded-xl overflow-hidden">
                  {wooOrders.map((o) => (
                    <div key={o.id} className="flex items-center justify-between px-4 py-2.5">
                      <div><p className="text-sm font-bold">Order #{o.number || o.id} — {o.status}</p>
                        <p className="text-[11px] text-muted-foreground">{o.billing?.first_name} {o.billing?.last_name} · {(o.line_items || []).length} items · {o.total} {o.currency}</p></div>
                      <Button size="sm" onClick={() => importOrder(o.id)}>Import as Sale</Button>
                    </div>
                  ))}
                  {!wooOrders.length && (
                    <p className="p-6 text-center text-sm text-muted-foreground">
                      {!config.enabled ? "WooCommerce is not configured or disabled. Please configure and enable it in Settings tab." : "No orders. Reload or check store connection."}
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* ── TAB 4: Setup guide ─────────────────────────── */}
          <TabsContent value="setup" className="mt-4">
            <Card>
              <CardHeader><CardTitle className="text-base">One-time setup (~10 min, staff only)</CardTitle>
                <CardDescription>Customer does nothing after this. Webhooks make orders flow automatically.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 text-sm">
                <ol className="list-decimal ml-5 space-y-2 text-muted-foreground">
                  <li>Login to customer WordPress Admin (ask for temp admin, delete after).</li>
                  <li>WooCommerce → Settings → Advanced → REST API → Add key <b>Read/Write</b> → copy <b>ck_ / cs_</b> into Settings tab.</li>
                  <li>Pick <b>POS stock branch</b> + <b>price field</b>, enable sync, Save, Test Connection.</li>
                  <li>WooCommerce → Settings → Advanced → Webhooks → Add webhook: Topic <b>Order created</b>, Delivery URL below, Secret = webhook_secret. Set status Active.</li>
                  <li>Back here: Push All Products, place 1 test order on website, check Orders tab → Import.</li>
                </ol>
                <div className="flex items-center gap-2 bg-muted/50 border rounded-xl px-3 py-2.5">
                  <code className="text-xs flex-1 truncate">{webhookUrl}</code>
                  <Button size="sm" variant="outline" onClick={() => copy(webhookUrl, "Webhook URL")}><Copy className="size-3 mr-1" />Copy</Button>
                </div>
                <p className="text-xs text-muted-foreground">After this: POS sales auto-push stock to Woo, Woo orders auto-become POS sales. No plugin needed on WordPress.</p>
              </CardContent>
            </Card>
          </TabsContent>

          {/* ── TAB 5: Settings (LAST) ─────────────────────── */}
          <TabsContent value="settings" className="mt-4 space-y-6">
            {/* Main 2-Column Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
              {/* Left Column: Context / Setup Guidance */}
              <div className="space-y-4">
                <div className="bg-[#f0f4f8] dark:bg-zinc-800/60 rounded-xl p-4 border border-[#d1d9e4] dark:border-zinc-700 space-y-3 shadow-xs">
                  <div className="flex items-center gap-2 text-[#1e3a8a] dark:text-blue-300">
                    <HelpCircle className="size-4 shrink-0" />
                    <span className="text-xs font-semibold">Setup instructions</span>
                  </div>

                  <div className="space-y-3 text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed">
                    <div className="flex items-start gap-2.5">
                      <Globe className="size-3.5 text-[#1e3a8a] dark:text-blue-300 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-medium text-zinc-900 dark:text-zinc-100">Store URL</p>
                        <p className="text-xs text-zinc-600 dark:text-zinc-400">Your site's HTTPS root (e.g. <span className="font-mono text-zinc-800 dark:text-zinc-200">https://yourstore.com</span>).</p>
                      </div>
                    </div>

                    <div className="flex items-start gap-2.5">
                      <Key className="size-3.5 text-[#1e3a8a] dark:text-blue-300 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-medium text-zinc-900 dark:text-zinc-100">API credentials</p>
                        <p className="text-xs text-zinc-600 dark:text-zinc-400">
                          WP Admin &gt; WooCommerce &gt; Settings &gt; Advanced &gt; REST API &gt; Add Key with Read/Write permission.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-2.5">
                      <Zap className="size-3.5 text-[#1e3a8a] dark:text-blue-300 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-medium text-zinc-900 dark:text-zinc-100">Live webhook delivery</p>
                        <p className="text-xs text-zinc-600 dark:text-zinc-400">
                          Copy Webhook Secret here and match with WooCommerce Webhook secret for instant order sync.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Bulk Actions Mini Card */}
                <Card className="border-zinc-200 dark:border-zinc-800 shadow-xs rounded-xl overflow-hidden">
                  <CardHeader className="p-4 pb-2">
                    <CardTitle className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
                      <Layers className="size-3.5 text-zinc-500" />
                      Catalog synchronization
                    </CardTitle>
                    <CardDescription className="text-xs text-zinc-600 dark:text-zinc-400">
                      Bulk actions across all linked items.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="p-4 pt-1 space-y-2">
                    <Button
                      onClick={handlePush}
                      disabled={syncing}
                      size="sm"
                      variant="outline"
                      className="w-full justify-start h-9 text-xs font-medium border-zinc-300 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                    >
                      <CloudUpload className={cn("size-3.5 mr-2 text-violet-600", syncing && "animate-spin")} />
                      {syncing ? "Pushing stock..." : "Push all products & stock"}
                    </Button>
                    <Button
                      onClick={handlePull}
                      disabled={pulling}
                      size="sm"
                      variant="outline"
                      className="w-full justify-start h-9 text-xs font-medium border-zinc-300 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                    >
                      <ArrowDownCircle className={cn("size-3.5 mr-2 text-blue-600", pulling && "animate-spin")} />
                      {pulling ? "Pulling catalog..." : "Pull catalog from WooCommerce"}
                    </Button>
                  </CardContent>
                </Card>
              </div>

              {/* Right Column: Settings Forms */}
              <div className="lg:col-span-2 space-y-5">
                {/* Master Sync Enable Card */}
                <div
                  onClick={() => setConfig((p) => ({ ...p, enabled: !p.enabled }))}
                  className={cn(
                    "flex items-center justify-between p-4 rounded-xl border transition-all cursor-pointer shadow-xs select-none",
                    config.enabled
                      ? "bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800"
                      : "bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 hover:border-zinc-300"
                  )}
                >
                  <div className="flex items-center gap-3.5">
                    <div className={cn(
                      "size-10 rounded-lg flex items-center justify-center shrink-0 border transition-colors",
                      config.enabled
                        ? "bg-emerald-600 border-emerald-600 text-white"
                        : "bg-zinc-100 dark:bg-zinc-800 border-zinc-200 dark:border-zinc-700 text-zinc-400"
                    )}>
                      <Zap className={cn("size-5", config.enabled && "fill-white")} />
                    </div>
                    <div>
                      <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 block">
                        Enable WooCommerce sync engine
                      </span>
                      <span className="text-xs text-zinc-600 dark:text-zinc-400">
                        When enabled, inventory and catalog updates flow between POS and WooCommerce
                      </span>
                    </div>
                  </div>
                  <Switch
                    checked={!!config.enabled}
                    onCheckedChange={(v) => setConfig((p) => ({ ...p, enabled: v }))}
                    className="data-[state=checked]:bg-[#008060]"
                    onClick={(e) => e.stopPropagation()}
                  />
                </div>

                {/* API Credentials Card */}
                <Card className="border-zinc-200 dark:border-zinc-800 shadow-xs rounded-xl overflow-hidden">
                  <CardHeader className="p-4 border-b border-zinc-100 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-900/60">
                    <CardTitle className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
                      <Key className="size-3.5 text-zinc-500" />
                      REST API credentials
                    </CardTitle>
                    <CardDescription className="text-xs text-zinc-600 dark:text-zinc-400">
                      Standard WooCommerce consumer credentials with HTTPS basic authentication.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="p-5 space-y-4 bg-white dark:bg-zinc-900">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <Label className="text-xs font-medium text-zinc-800 dark:text-zinc-200">
                          Store URL <span className="text-rose-500">*</span>
                        </Label>
                        <span className="text-xs text-zinc-500 font-mono">https://</span>
                      </div>
                      <div className="relative">
                        <Globe className="absolute left-3 top-2.5 size-4 text-zinc-500" />
                        <Input
                          className="h-9 pl-9 text-xs font-mono border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-lg focus-visible:ring-1 focus-visible:ring-[#008060]"
                          placeholder="https://yourstore.com"
                          value={config.store_url || ""}
                          onChange={(e) => setConfig((p) => ({ ...p, store_url: e.target.value }))}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <Label className="text-xs font-medium text-zinc-800 dark:text-zinc-200 flex items-center gap-1.5">
                          Consumer Key <span className="text-rose-500">*</span>
                          <span className="text-xs font-mono text-zinc-500">(ck_...)</span>
                        </Label>
                        <Input
                          type="password"
                          className="h-9 text-xs font-mono border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-lg focus-visible:ring-1 focus-visible:ring-[#008060]"
                          placeholder="ck_xxxxxxxxxxxxxxxxxxxxxxxx"
                          value={config.consumer_key || ""}
                          onChange={(e) => setConfig((p) => ({ ...p, consumer_key: e.target.value }))}
                        />
                      </div>

                      <div className="space-y-1.5">
                        <Label className="text-xs font-medium text-zinc-800 dark:text-zinc-200 flex items-center gap-1.5">
                          Consumer Secret <span className="text-rose-500">*</span>
                          <span className="text-xs font-mono text-zinc-500">(cs_...)</span>
                        </Label>
                        <Input
                          type="password"
                          className="h-9 text-xs font-mono border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-lg focus-visible:ring-1 focus-visible:ring-[#008060]"
                          placeholder="cs_xxxxxxxxxxxxxxxxxxxxxxxx"
                          value={config.consumer_secret || ""}
                          onChange={(e) => setConfig((p) => ({ ...p, consumer_secret: e.target.value }))}
                        />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Inventory & Pricing Configuration Card */}
                <Card className="border-zinc-200 dark:border-zinc-800 shadow-xs rounded-xl overflow-hidden">
                  <CardHeader className="p-4 border-b border-zinc-100 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-900/60">
                    <CardTitle className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
                      <Settings2 className="size-3.5 text-zinc-500" />
                      Inventory &amp; sync preferences
                    </CardTitle>
                    <CardDescription className="text-xs text-zinc-600 dark:text-zinc-400">
                      Determine which physical branch and pricing scheme synchronizes to WooCommerce.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="p-5 space-y-4 bg-white dark:bg-zinc-900">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <Label className="text-xs font-medium text-zinc-800 dark:text-zinc-200">
                          POS stock source branch
                        </Label>
                        <Select
                          value={config.pos_branch_id || ""}
                          onValueChange={(v) => setConfig((p) => ({ ...p, pos_branch_id: v }))}
                        >
                          <SelectTrigger className="h-9 text-xs border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-lg">
                            <SelectValue placeholder="Main Branch (Fallback)" />
                          </SelectTrigger>
                          <SelectContent>
                            {branches.map((b) => (
                              <SelectItem key={b.id} value={b.id} className="text-xs">
                                {b.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <p className="text-xs text-zinc-600 dark:text-zinc-400">
                          Stock count from this branch will mirror to WooCommerce product inventory.
                        </p>
                      </div>

                      <div className="space-y-1.5">
                        <Label className="text-xs font-medium text-zinc-800 dark:text-zinc-200">
                          Price field to push
                        </Label>
                        <Select
                          value={config.price_field || "price"}
                          onValueChange={(v) => setConfig((p) => ({ ...p, price_field: v }))}
                        >
                          <SelectTrigger className="h-9 text-xs border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-lg">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="price" className="text-xs">Retail price</SelectItem>
                            <SelectItem value="mrp_price" className="text-xs">MRP (Maximum Retail Price)</SelectItem>
                            <SelectItem value="wholesale_price" className="text-xs">Wholesale price</SelectItem>
                          </SelectContent>
                        </Select>
                        <p className="text-xs text-zinc-600 dark:text-zinc-400">
                          Mapped to regular_price in the WooCommerce catalog.
                        </p>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800 space-y-3">
                      <div className="flex items-center justify-between p-3 rounded-lg bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200 dark:border-zinc-700">
                        <div>
                          <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">Push product images</p>
                          <p className="text-xs text-zinc-600 dark:text-zinc-400">Include POS public product images when publishing or updating products on WooCommerce.</p>
                          {!!config.sync_images && !config.image_base_url && (
                            <p className="text-xs text-amber-600 dark:text-amber-400 mt-1">
                              Public image URL unavailable — set BACKEND_URL to this server&apos;s public HTTPS URL so WooCommerce can download images.
                            </p>
                          )}
                        </div>
                        <Switch
                          checked={!!config.sync_images}
                          onCheckedChange={(v) => setConfig((p) => ({ ...p, sync_images: v }))}
                          className="data-[state=checked]:bg-[#008060]"
                        />
                      </div>

                      <div className="flex items-center justify-between p-3 rounded-lg bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200 dark:border-zinc-700">
                        <div>
                          <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">Auto-import orders as POS sales</p>
                          <p className="text-xs text-zinc-600 dark:text-zinc-400">When new orders are created in WooCommerce, instantly log them as completed POS sales matched by SKU.</p>
                        </div>
                        <Switch
                          checked={config.auto_import_orders !== false}
                          onCheckedChange={(v) => setConfig((p) => ({ ...p, auto_import_orders: v }))}
                          className="data-[state=checked]:bg-[#008060]"
                        />
                      </div>
                    </div>

                    <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <Label className="text-xs font-medium text-zinc-800 dark:text-zinc-200">
                          Webhook secret key
                        </Label>
                        <span className="text-xs text-zinc-500">Optional for HMAC verification</span>
                      </div>
                      <Input
                        type="password"
                        className="h-9 text-xs font-mono border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-lg focus-visible:ring-1 focus-visible:ring-[#008060]"
                        placeholder="Secret key matching WooCommerce webhook"
                        value={config.webhook_secret || ""}
                        onChange={(e) => setConfig((p) => ({ ...p, webhook_secret: e.target.value }))}
                      />
                    </div>
                  </CardContent>
                </Card>

                {/* Danger Zone: Disconnect Store */}
                <div className="p-4 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/60 rounded-xl space-y-3">
                  <div className="flex items-center gap-2 text-rose-800 dark:text-rose-300">
                    <AlertTriangle className="size-4 shrink-0" />
                    <h3 className="text-xs font-semibold">Danger zone</h3>
                  </div>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-rose-900 dark:text-rose-200">Disconnect WooCommerce store</p>
                      <p className="text-xs text-rose-700 dark:text-rose-400 leading-relaxed">
                        Removes API keys and stops synchronization for this organization.
                      </p>
                    </div>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button
                          variant="destructive"
                          size="sm"
                          disabled={loading}
                          className="h-8 px-3 text-xs font-medium bg-rose-600 hover:bg-rose-700 text-white shrink-0 shadow-xs"
                        >
                          <Trash2 className="size-3 mr-1.5" />
                          Disconnect store
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent className="bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800">
                        <AlertDialogHeader>
                          <AlertDialogTitle className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                            Disconnect WooCommerce store?
                          </AlertDialogTitle>
                          <AlertDialogDescription className="text-xs text-zinc-600 dark:text-zinc-400">
                            This will wipe the stored WooCommerce credentials and disable all background inventory syncing.
                            You can reconnect any time by providing credentials again.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel className="h-8 text-xs font-medium border-zinc-300 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200">
                            Cancel
                          </AlertDialogCancel>
                          <AlertDialogAction
                            onClick={handleDisconnect}
                            className="h-8 text-xs font-medium bg-rose-600 hover:bg-rose-700 text-white"
                          >
                            Confirm disconnect
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </div>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
