"use client";
import { pageTitle } from "@/config/brand";

import React, { useState, useEffect, useMemo } from "react";
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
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
  Store,
  RefreshCw,
  CheckCircle2,
  ExternalLink,
  ShieldCheck,
  Package,
  Layers,
  Zap,
  Activity,
  Search,
  Check,
  Plus,
  Clock,
  Key,
  MapPin,
  Globe,
  Save,
  CloudUpload,
  ChevronLeft,
  ChevronRight,
  Copy
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";

export default function CustomEcommerceSettingsPage() {
  const { data: session } = useSession();
  const [loading, setLoading] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [products, setProducts] = useState([]);
  const [productsLoading, setProductsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [branches, setBranches] = useState([]);
  const [activeTab, setActiveTab] = useState("settings");

  // Pagination State for Local Inventory Sync
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [config, setConfig] = useState({
    api_url: "",
    api_token: "",
    inbound_token: "",
    pos_branch_id: "",
    enabled: false
  });

  const [connectionStatus, setConnectionStatus] = useState("idle");

  useEffect(() => {
    document.title = pageTitle("Custom E-commerce Integration");
    if (session?.accessToken) {
      fetchConfig();
      fetchBranches();
    }
  }, [session]);

  const fetchConfig = async () => {
    try {
      setLoading(true);
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/custom-ecommerce/config`, {
        headers: { Authorization: `Bearer ${session?.accessToken}` }
      });
      const data = await response.json();
      if (data.status === "success" && data.data) {
        setConfig(prev => ({
          ...prev,
          ...data.data,
          pos_branch_id: data.data.pos_branch_id || ""
        }));
        if (data.data.enabled) {
          setConnectionStatus("success");
        }
      }
    } catch (error) {
      console.error("Failed to fetch Custom E-commerce config:", error);
      toast.error("Failed to load e-commerce configuration");
    } finally {
      setLoading(false);
    }
  };

  const fetchBranches = async () => {
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/branches/active/list`, {
        headers: { Authorization: `Bearer ${session?.accessToken}` }
      });
      const data = await response.json();
      if (data.status === "success") {
        setBranches(data.data || []);
      }
    } catch (error) {
      console.error("Failed to fetch branches:", error);
    }
  };

  const fetchLocalProducts = async (page = currentPage, search = searchQuery) => {
    if (!session?.accessToken) return;
    try {
      setProductsLoading(true);
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/custom-ecommerce/products?page=${page}&size=${pageSize}&name=${encodeURIComponent(search)}`, {
        headers: { Authorization: `Bearer ${session?.accessToken}` }
      });
      const data = await response.json();
      if (data.status === "success" && data.data) {
        setProducts(data.data.products || []);
        setTotalItems(data.data.total || 0);
        setTotalPages(data.data.totalPages || Math.ceil((data.data.total || 0) / pageSize) || 1);
      }
    } catch (error) {
      console.error("Failed to fetch local products:", error);
      toast.error("Failed to fetch products list");
    } finally {
      setProductsLoading(false);
    }
  };

  // Debounced search effect
  useEffect(() => {
    const timer = setTimeout(() => {
      if (activeTab === "inventory") {
        setCurrentPage(1);
        fetchLocalProducts(1, searchQuery);
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [searchQuery, activeTab]);

  useEffect(() => {
    if (activeTab === "inventory") {
      fetchLocalProducts(currentPage, searchQuery);
    }
  }, [currentPage, pageSize, activeTab]);

  const handleSave = async () => {
    try {
      setLoading(true);
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/custom-ecommerce/config`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session?.accessToken}`
        },
        body: JSON.stringify({
          api_url: config.api_url,
          api_token: config.api_token,
          pos_branch_id: config.pos_branch_id,
          enabled: config.enabled
        })
      });

      const data = await response.json();
      if (data.status === "success") {
        toast.success("Configuration saved successfully!");
        fetchConfig();
      } else {
        toast.error(data.message || "Failed to save configuration");
      }
    } catch (error) {
      toast.error("An error occurred while saving configuration");
    } finally {
      setLoading(false);
    }
  };

  const testConnection = async () => {
    try {
      setVerifying(true);
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/custom-ecommerce/verify`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session?.accessToken}`
        },
        body: JSON.stringify({
          api_url: config.api_url,
          api_token: config.api_token
        })
      });
      const data = await response.json();
      if (data.status === "success") {
        toast.success("Outbound endpoint connection verified successfully!");
      } else {
        toast.error(data.message || "Outbound endpoint connection failed");
      }
    } catch (error) {
      toast.error("Outbound endpoint connection failed to connect");
    } finally {
      setVerifying(false);
    }
  };

  const regenerateInboundToken = async () => {
    if (!confirm("Are you sure you want to regenerate the Inbound API Token? Any client using the old token will lose access immediately.")) return;
    try {
      setLoading(true);
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/custom-ecommerce/token`, {
        method: "POST",
        headers: { Authorization: `Bearer ${session?.accessToken}` }
      });
      const data = await response.json();
      if (data.status === "success" && data.data) {
        toast.success("New inbound token generated!");
        setConfig(prev => ({ ...prev, inbound_token: data.data.inbound_token }));
      } else {
        toast.error(data.message || "Failed to regenerate token");
      }
    } catch (error) {
      toast.error("Error regenerating inbound token");
    } finally {
      setLoading(false);
    }
  };

  const runPushSync = async () => {
    try {
      setSyncing(true);
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/custom-ecommerce/push`, {
        method: "POST",
        headers: { Authorization: `Bearer ${session?.accessToken}` }
      });
      const data = await response.json();
      if (data.status === "success" && data.data) {
        toast.success(`Inventory sync push completed: ${data.data.pushed} items synced successfully.`);
      } else {
        toast.error(data.message || "Outbound inventory push failed");
      }
    } catch (error) {
      toast.error("An error occurred during bulk push sync");
    } finally {
      setSyncing(false);
    }
  };

  const toggleProductSync = async (productId, enabled) => {
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/custom-ecommerce/products/sync`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session?.accessToken}`
        },
        body: JSON.stringify({ product_ids: [productId], enabled })
      });
      const data = await response.json();
      if (data.status === "success") {
        toast.success(enabled ? "Product added to e-commerce inventory sync" : "Product removed from e-commerce inventory sync");
        setProducts(prev =>
          prev.map(p => (p.id === productId ? { ...p, custom_ecommerce_sync_enabled: enabled } : p))
        );
      } else {
        toast.error("Failed to update product sync");
      }
    } catch (error) {
      toast.error("Failed to update product sync");
    }
  };

  const copyToClipboard = (text, label) => {
    navigator.clipboard.writeText(text);
    toast.success(`${label} copied to clipboard!`);
  };

  const mappedBranchName = useMemo(() => {
    const br = branches.find(b => b.id === config.pos_branch_id);
    return br ? br.name : "Fallback Main Branch";
  }, [branches, config.pos_branch_id]);

  const backendBase = process.env.NEXT_PUBLIC_API_BASE_URL?.replace('/api/v1', '') || 'http://localhost:5001';
  const webhookUrl = `${backendBase}/api/v1/webhooks/custom-ecommerce/order-created`;

  const stats = [
    {
      label: "Outbound Bridge",
      val: config.enabled ? "Active" : "Disabled",
      desc: "Real-time stock broadcast",
      icon: Activity,
      gradient: config.enabled ? "from-purple-500 to-indigo-400" : "from-zinc-500 to-zinc-400",
    },
    {
      label: "Mapped POS Branch",
      val: mappedBranchName,
      desc: "Sourcing branch for stock level",
      icon: MapPin,
      gradient: "from-blue-500 to-teal-400",
    },
    {
      label: "Synced Products",
      val: totalItems.toString(),
      desc: "Local products catalog count",
      icon: Package,
      gradient: "from-emerald-500 to-emerald-400",
    }
  ];

  return (
    <div className="min-h-screen bg-[#f6f6f7] dark:bg-zinc-950 font-sans antialiased">
      {/* Header */}
      <div className="bg-white dark:bg-zinc-900 border-b border-[#dfe3e8] dark:border-zinc-800 px-8 py-4 sticky top-0 z-20 shadow-xs">
        <div className="max-w-[1400px] mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="h-10 w-10 bg-purple-600 rounded-lg flex items-center justify-center shadow-sm">
              <Store className="size-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-[#202223] dark:text-zinc-100 flex items-center gap-2">
                Custom E-commerce Integration
                {config.enabled && (
                  <CheckCircle2 className="size-4 text-purple-600" />
                )}
              </h1>
              <p className="text-xs text-[#6d7175] dark:text-zinc-400 font-medium mt-0.5 leading-none">
                Direct headless e-commerce sync and real-time inventory management
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              className="h-9 text-xs font-bold border-[#dfe3e8] px-4 rounded-lg bg-white dark:bg-zinc-900"
              onClick={() => {
                if (activeTab === "inventory") fetchLocalProducts();
                else fetchConfig();
              }}
              disabled={loading || productsLoading}
            >
              <RefreshCw className={cn("size-3 mr-2", (loading || productsLoading) && "animate-spin")} />
              Refresh
            </Button>
          </div>
        </div>
      </div>

      <div className="max-w-[1400px] mx-auto p-8 space-y-6">
        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {stats.map((item, idx) => (
            <Card key={idx} className="relative overflow-hidden border-none shadow-md bg-card">
              <CardContent className="p-6">
                <div className="flex justify-between items-center">
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{item.label}</p>
                    <h3 className="text-2xl font-black text-foreground tracking-tight">{item.val}</h3>
                    <p className="text-[11px] text-muted-foreground font-medium opacity-85">{item.desc}</p>
                  </div>
                  <div className={cn("p-3 rounded-2xl bg-gradient-to-tr text-white shadow-md", item.gradient)}>
                    <item.icon className="h-6 w-6" />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full space-y-6">
          <div className="border-b border-[#dfe3e8] dark:border-zinc-800">
            <TabsList className="bg-transparent h-auto p-0 flex gap-8 justify-start rounded-none">
              <TabsTrigger
                value="settings"
                className="flex items-center gap-2 rounded-none bg-transparent data-[state=active]:bg-transparent data-[state=active]:text-purple-600 dark:data-[state=active]:text-purple-400 data-[state=active]:border-b-2 data-[state=active]:border-purple-600 dark:data-[state=active]:border-purple-400 data-[state=active]:shadow-none font-semibold text-sm h-12 px-0 transition-all border-b-2 border-transparent text-muted-foreground hover:text-foreground"
              >
                <Globe className="size-4" />
                Connection & API Settings
              </TabsTrigger>
              <TabsTrigger
                value="inventory"
                className="flex items-center gap-2 rounded-none bg-transparent data-[state=active]:bg-transparent data-[state=active]:text-purple-600 dark:data-[state=active]:text-purple-400 data-[state=active]:border-b-2 data-[state=active]:border-purple-600 dark:data-[state=active]:border-purple-400 data-[state=active]:shadow-none font-semibold text-sm h-12 px-0 transition-all border-b-2 border-transparent text-muted-foreground hover:text-foreground"
              >
                <Layers className="size-4" />
                Product Sync Catalog
              </TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="settings" className="space-y-6 outline-none">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* Outbound Sync settings */}
              <Card className="border border-border/80 shadow-sm bg-card rounded-xl">
                <CardContent className="p-6 space-y-6">
                  <div className="flex items-center justify-between border-b pb-4 border-border/40">
                    <div>
                      <h3 className="text-lg font-bold text-foreground">Outbound Inventory Broadcast</h3>
                      <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed max-w-sm">
                        Broadcast real-time branch stock level adjustments from your POS to your custom e-commerce site.
                      </p>
                    </div>
                    <Switch
                      checked={config.enabled}
                      onCheckedChange={(val) => setConfig(prev => ({ ...prev, enabled: val }))}
                    />
                  </div>

                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="api-url" className="text-xs font-bold text-foreground flex items-center gap-1.5">
                        <Globe className="size-3.5 text-purple-600" />
                        Client Store Webhook URL
                      </Label>
                      <Input
                        id="api-url"
                        placeholder="https://mycustomstore.com"
                        value={config.api_url}
                        onChange={(e) => setConfig(prev => ({ ...prev, api_url: e.target.value }))}
                        className="rounded-lg h-10 text-sm border-border bg-background focus:ring-purple-500"
                      />
                      <p className="text-[10px] text-muted-foreground opacity-80 leading-relaxed">
                        The POS will post real-time SKU stock level payloads to this endpoint. Expected path: <code className="bg-muted px-1.5 py-0.5 rounded text-purple-600">/api/webhooks/pos-inventory-sync</code>
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="api-token" className="text-xs font-bold text-foreground flex items-center gap-1.5">
                        <Key className="size-3.5 text-purple-600" />
                        Client Store API Authorization Bearer Token
                      </Label>
                      <Input
                        id="api-token"
                        type="password"
                        placeholder="••••••••••••••••••••••••••••••••"
                        value={config.api_token}
                        onChange={(e) => setConfig(prev => ({ ...prev, api_token: e.target.value }))}
                        className="rounded-lg h-10 text-sm border-border bg-background focus:ring-purple-500"
                      />
                      <p className="text-[10px] text-muted-foreground opacity-80 leading-relaxed">
                        Security header token used when broadcasting outbound requests.
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="pos-branch" className="text-xs font-bold text-foreground flex items-center gap-1.5">
                        <MapPin className="size-3.5 text-purple-600" />
                        POS Stock Sourcing Branch
                      </Label>
                      <Select
                        value={config.pos_branch_id}
                        onValueChange={(val) => setConfig(prev => ({ ...prev, pos_branch_id: val }))}
                      >
                        <SelectTrigger className="w-full rounded-lg border-border h-10 bg-background text-sm">
                          <SelectValue placeholder="Select active POS branch for inventory levels" />
                        </SelectTrigger>
                        <SelectContent className="bg-popover border border-border">
                          {branches.map((b) => (
                            <SelectItem key={b.id} value={b.id} className="text-sm">
                              {b.name} {b.is_main ? "(Main Branch)" : ""}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <p className="text-[10px] text-muted-foreground opacity-80 leading-relaxed">
                        Determines which branch stocks are synced with your custom e-commerce portal.
                      </p>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-border/40 flex items-center justify-between">
                    <Button
                      variant="outline"
                      onClick={testConnection}
                      disabled={verifying || !config.api_url}
                      className="h-9 px-4 text-xs font-bold border-border bg-background"
                    >
                      <RefreshCw className={cn("size-3 mr-2", verifying && "animate-spin")} />
                      Test Connection
                    </Button>

                    <Button
                      onClick={handleSave}
                      disabled={loading}
                      className="h-9 px-5 text-xs font-bold bg-purple-600 hover:bg-purple-700 text-white rounded-lg"
                    >
                      <Save className="size-3.5 mr-2" />
                      Save Configuration
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* Inbound Webhook Settings */}
              <Card className="border border-border/80 shadow-sm bg-card rounded-xl">
                <CardContent className="p-6 space-y-6">
                  <div>
                    <h3 className="text-lg font-bold text-foreground flex items-center gap-2">
                      <ShieldCheck className="size-5 text-purple-600" />
                      Inbound Checkout Webhook
                    </h3>
                    <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed max-w-sm">
                      Securely post checkout checkout orders placed on your website directly into the POS.
                    </p>
                  </div>

                  <div className="space-y-5 bg-muted/30 p-5 rounded-2xl border border-border/50">
                    <div className="space-y-1.5">
                      <div className="flex justify-between items-center">
                        <span className="text-xs font-bold text-muted-foreground uppercase">Inbound Webhook Target URL</span>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6 text-purple-600 hover:text-purple-700"
                          onClick={() => copyToClipboard(webhookUrl, "Webhook URL")}
                        >
                          <Copy className="size-3.5" />
                        </Button>
                      </div>
                      <code className="block text-xs bg-muted border border-border/60 p-2.5 rounded-lg text-foreground font-mono select-all overflow-x-auto whitespace-nowrap">
                        {webhookUrl}
                      </code>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex justify-between items-center">
                        <span className="text-xs font-bold text-muted-foreground uppercase">Authorization Bearer Client Token</span>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6 text-purple-600 hover:text-purple-700"
                          onClick={() => copyToClipboard(config.inbound_token, "API token")}
                        >
                          <Copy className="size-3.5" />
                        </Button>
                      </div>
                      <code className="block text-xs bg-muted border border-border/60 p-2.5 rounded-lg text-foreground font-mono select-all overflow-x-auto whitespace-nowrap">
                        {config.inbound_token || "Save config first to generate inbound token"}
                      </code>
                    </div>
                  </div>

                  <div className="pt-2 flex flex-col gap-2.5">
                    <Button
                      variant="outline"
                      onClick={regenerateInboundToken}
                      disabled={loading || !config.inbound_token}
                      className="w-full h-10 text-xs font-bold border-border bg-white text-purple-600 hover:text-purple-700"
                    >
                      <Zap className="size-3.5 mr-2" />
                      Regenerate Inbound API Client Token
                    </Button>
                    <p className="text-[10px] text-muted-foreground leading-relaxed text-center">
                      Configure your client store to send this token inside the <code className="bg-muted px-1.5 py-0.5 rounded font-mono">Authorization: Bearer</code> header.
                    </p>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Manual Inventory Sync Push Card */}
            {config.enabled && (
              <Card className="border border-border/80 shadow-sm bg-card rounded-xl">
                <CardContent className="p-6 flex flex-col md:flex-row items-center justify-between gap-4">
                  <div className="space-y-1">
                    <h3 className="text-base font-bold text-foreground flex items-center gap-2">
                      <CloudUpload className="size-5 text-purple-600" />
                      Manual Stock Synchronizer (Bulk Sync)
                    </h3>
                    <p className="text-xs text-muted-foreground max-w-xl leading-relaxed">
                      Force a full catalog inventory push. The POS will scan all local products flagged for sync and override the stock levels on your custom client website.
                    </p>
                  </div>

                  <Button
                    onClick={runPushSync}
                    disabled={syncing || !config.enabled}
                    className="h-10 px-5 text-xs font-bold bg-purple-600 hover:bg-purple-700 text-white rounded-lg flex items-center"
                  >
                    <RefreshCw className={cn("size-3.5 mr-2", syncing && "animate-spin")} />
                    Synchronize Inventory Catalog Now
                  </Button>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="inventory" className="space-y-6 outline-none">
            <Card className="border border-border/80 shadow-sm bg-card rounded-xl">
              <CardContent className="p-6 space-y-6">
                <div className="flex flex-col md:flex-row items-center justify-between gap-4 border-b border-border/40 pb-5">
                  <div>
                    <h3 className="text-lg font-bold text-foreground">Sync Catalog Checklist</h3>
                    <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                      Select which products should synchronize stock levels in real-time with the e-commerce store.
                    </p>
                  </div>

                  <div className="relative w-full md:w-80">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search products by SKU, name, or code..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-9 h-9 text-xs border-border bg-background rounded-lg"
                    />
                  </div>
                </div>

                {productsLoading ? (
                  <div className="space-y-3">
                    {[1, 2, 3, 4, 5].map((idx) => (
                      <Skeleton key={idx} className="h-12 w-full rounded-lg" />
                    ))}
                  </div>
                ) : products.length === 0 ? (
                  <div className="text-center py-12 space-y-3">
                    <div className="p-3 bg-purple-50 dark:bg-purple-950/20 text-purple-600 rounded-full inline-block">
                      <Package className="h-8 w-8" />
                    </div>
                    <div>
                      <h4 className="font-bold text-sm text-foreground">No Products Found</h4>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Add products to your catalog or check your search filter terms.
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-border/60 text-xs font-bold text-muted-foreground uppercase">
                          <th className="py-3 px-4">Product details</th>
                          <th className="py-3 px-4">Barcode / SKU</th>
                          <th className="py-3 px-4">POS Stock ({mappedBranchName})</th>
                          <th className="py-3 px-4 text-right">E-commerce Sync</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/40 text-sm text-foreground">
                        {products.map((prod) => (
                          <tr key={prod.id} className="hover:bg-muted/10 transition-colors">
                            <td className="py-3.5 px-4 font-bold text-foreground">{prod.name}</td>
                            <td className="py-3.5 px-4 font-mono text-xs text-muted-foreground">
                              {prod.sku || prod.barcode || "N/A"}
                            </td>
                            <td className="py-3.5 px-4">
                              <span className={cn(
                                "px-2 py-0.5 rounded-md text-xs font-bold",
                                prod.available_stock > 0 
                                  ? "bg-emerald-50 dark:bg-emerald-950/20 text-emerald-600 border border-emerald-100 dark:border-emerald-900/30" 
                                  : "bg-red-50 dark:bg-red-950/20 text-red-600 border border-red-100 dark:border-red-900/30"
                              )}>
                                {prod.available_stock} in stock
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-right">
                              <Switch
                                checked={prod.custom_ecommerce_sync_enabled}
                                onCheckedChange={(val) => toggleProductSync(prod.id, val)}
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>

                    {/* Pagination */}
                    {totalPages > 1 && (
                      <div className="flex items-center justify-between pt-6 border-t border-border/40">
                        <span className="text-xs text-muted-foreground font-medium">
                          Showing Page <span className="text-foreground font-bold">{currentPage}</span> of <span className="text-foreground font-bold">{totalPages}</span> ({totalItems} items total)
                        </span>

                        <div className="flex gap-2">
                          <Button
                            variant="outline"
                            size="icon"
                            disabled={currentPage === 1}
                            onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                            className="h-8 w-8 border-border bg-background"
                          >
                            <ChevronLeft className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="outline"
                            size="icon"
                            disabled={currentPage === totalPages}
                            onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                            className="h-8 w-8 border-border bg-background"
                          >
                            <ChevronRight className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
