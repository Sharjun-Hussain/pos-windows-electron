"use client";

/**
 * Daraz v2 — real Daraz Open Platform connectivity.
 * NEW surface mirroring /integrations/shopify UX. Old /integrations/daraz untouched.
 *
 * Tabs: Overview | Settings | Inventory | Daraz Products | Orders (view-only) | Campaigns
 * API base: {NEXT_PUBLIC_API_BASE_URL}/daraz-v2/...
 */
import { useState, useEffect, useMemo } from "react";
import { useSession } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Store, RefreshCw, CheckCircle2, Package, Activity, ShoppingCart, Layers,
  Search, Zap, Download, Key, Globe, Save, ExternalLink, Truck, Ticket, Megaphone, Printer
} from "lucide-react";
import { cn } from "@/lib/utils";

const API = process.env.NEXT_PUBLIC_API_BASE_URL;
const REGIONS = ["LK", "PK", "BD", "NP", "MM"];
const DARAZ_ORANGE = "#F85606";

const auth = (token) => ({ Authorization: `Bearer ${token}` });

export default function DarazV2Page() {
  const { data: session } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = session?.accessToken;
  const tabParam = searchParams.get("tab");

  const [activeTab, setActiveTab] = useState(tabParam || "overview");
  const [loading, setLoading] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [connected, setConnected] = useState(false);

  const [config, setConfig] = useState({ region: "LK", app_key: "", app_secret: "", access_token: "", refresh_token: "", expires_in: "259200", pos_branch_id: "", enabled: true });
  const [branches, setBranches] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [seller, setSeller] = useState(null);

  // Inventory (local)
  const [products, setProducts] = useState([]);
  const [productsLoading, setProductsLoading] = useState(false);
  const [localSearch, setLocalSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState([]);

  // Daraz catalog
  const [dProducts, setDProducts] = useState([]);
  const [dTotal, setDTotal] = useState(0);
  const [dSearch, setDSearch] = useState("");
  const [dLoading, setDLoading] = useState(false);

  // Orders (view-only)
  const [orders, setOrders] = useState([]);
  const [ordersTotal, setOrdersTotal] = useState(0);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [orderStatus, setOrderStatus] = useState("");
  const [orderItems, setOrderItems] = useState(null);
  const [orderSheetOpen, setOrderSheetOpen] = useState(false);
  const [orderItemsLoading, setOrderItemsLoading] = useState(false);
  const [importingId, setImportingId] = useState(null);
  const [printingId, setPrintingId] = useState(null);

  // Campaigns
  const [vouchers, setVouchers] = useState([]);
  const [combos, setCombos] = useState([]);
  const [campLoading, setCampLoading] = useState(false);

  // OAuth manual code
  const [oauthCode, setOauthCode] = useState("");
  // Advanced (technical) fields hidden by default — normal users never need these
  const [showAdvanced, setShowAdvanced] = useState(false);

  const handleTabChange = (v) => { setActiveTab(v); router.push(`?tab=${v}`, { scroll: false }); };

  // ── loaders ──────────────────────────────────────────────
  const fetchConfig = async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await fetch(`${API}/daraz-v2/config`, { headers: auth(token) });
      const data = await res.json();
      if (data.status === "success" && data.data) {
        setConfig((p) => ({ ...p, ...data.data, app_secret: "", access_token: "", refresh_token: "" }));
        setConnected(!!data.data.connected);
        if (data.data.seller_name) setSeller({ name: data.data.seller_name, seller_id: data.data.seller_id });
      }
      const bRes = await fetch(`${API}/branches/active/list`, { headers: auth(token) });
      const bData = await bRes.json();
      if (bData.status === "success") setBranches(bData.data || []);
    } catch (e) { console.error(e); } finally { setLoading(false); }
  };

  const fetchAnalytics = async () => {
    if (!token) return;
    try {
      const res = await fetch(`${API}/daraz-v2/analytics`, { headers: auth(token) });
      const data = await res.json();
      if (data.status === "success") setAnalytics(data.data);
    } catch (e) { console.error(e); }
  };

  const fetchLocalProducts = async () => {
    if (!token) return;
    setProductsLoading(true);
    try {
      const res = await fetch(`${API}/daraz-v2/products?limit=all`, { headers: auth(token) });
      const data = await res.json();
      if (data.status === "success") setProducts(data.data.data || []);
    } catch (e) { console.error(e); } finally { setProductsLoading(false); }
  };

  const fetchDarazProducts = async () => {
    if (!token) return;
    setDLoading(true);
    try {
      const q = new URLSearchParams({ limit: "50", offset: "0" });
      if (dSearch) q.set("search", dSearch);
      const res = await fetch(`${API}/daraz-v2/daraz-products?${q}`, { headers: auth(token) });
      const data = await res.json();
      if (data.status === "success") { setDProducts(data.data.products || []); setDTotal(data.data.total || 0); }
      else toast.error(data.message || "Failed to load Daraz products");
    } catch (e) { toast.error("Network error loading Daraz products"); } finally { setDLoading(false); }
  };

  const fetchOrders = async () => {
    if (!token) return;
    setOrdersLoading(true);
    try {
      const q = new URLSearchParams({ limit: "50", offset: "0" });
      if (orderStatus) q.set("status", orderStatus);
      const res = await fetch(`${API}/daraz-v2/daraz-orders?${q}`, { headers: auth(token) });
      const data = await res.json();
      if (data.status === "success") { setOrders(data.data.orders || []); setOrdersTotal(data.data.countTotal || 0); }
      else toast.error(data.message || "Failed to load Daraz orders");
    } catch (e) { toast.error("Network error loading orders"); } finally { setOrdersLoading(false); }
  };

  const importOrder = async (orderId) => {
    if (!confirm("Create a POS sale for this Daraz order? Stock will be deducted.")) return;
    setImportingId(orderId);
    try {
      const res = await fetch(`${API}/daraz-v2/daraz-orders/${orderId}/import`, {
        method: "POST", headers: auth(token)
      });
      const data = await res.json();
      if (data.status === "success") {
        const un = data.data.unmatched?.length ? ` Skipped ${data.data.unmatched.length} unmatched item(s).` : "";
        toast.success(`Sale ${data.data.invoice_number} created (${data.data.imported_items} item(s)).${un}`);
      } else toast.error(data.message || "Import failed");
    } catch (e) { toast.error("Network error during import"); } finally { setImportingId(null); }
  };

    // Daraz returns the label as base64 (html or pdf) — open it ready to print
  const printLabel = async (orderId) => {
    setPrintingId(orderId);
    try {
      const res = await fetch(`${API}/daraz-v2/daraz-orders/${orderId}/document?doc_type=shippingLabel`, { headers: auth(token) });
      const data = await res.json();
      if (data.status !== "success") { toast.error(data.message || "Label not available yet"); return; }
      const { file, mime_type } = data.data || {};
      if (!file) { toast.error("Daraz returned an empty label"); return; }
      const bin = atob(file);
      if (String(mime_type || "").includes("pdf")) {
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
        window.open(url, "_blank");
        toast.success("Label opened — print it from the PDF viewer");
      } else {
        const w = window.open("", "_blank", "width=600,height=800");
        if (!w) { toast.error("Popup blocked — allow popups to print labels"); return; }
        w.document.write(bin);
        w.document.close();
        w.focus();
        setTimeout(() => { try { w.print(); } catch (e) { /* user can print manually */ } }, 800);
      }
    } catch (e) { toast.error("Network error fetching label"); } finally { setPrintingId(null); }
  };

  const fetchOrderItems = async (orderId) => {    setOrderItemsLoading(true); setOrderSheetOpen(true); setOrderItems(null);
    try {
      const res = await fetch(`${API}/daraz-v2/daraz-orders/${orderId}/items`, { headers: auth(token) });
      const data = await res.json();
      if (data.status === "success") setOrderItems(data.data);
      else { toast.error(data.message || "Failed to load items"); setOrderSheetOpen(false); }
    } catch (e) { toast.error("Network error"); setOrderSheetOpen(false); } finally { setOrderItemsLoading(false); }
  };

  const fetchCampaigns = async () => {
    if (!token) return;
    setCampLoading(true);
    try {
      const [vRes, fRes] = await Promise.all([
        fetch(`${API}/daraz-v2/vouchers?limit=50&offset=0`, { headers: auth(token) }),
        fetch(`${API}/daraz-v2/flexicombo?limit=50&offset=0`, { headers: auth(token) })
      ]);
      const [vData, fData] = await Promise.all([vRes.json(), fRes.json()]);
      if (vData.status === "success") setVouchers(vData.data?.vouchers || vData.data?.list || []);
      if (fData.status === "success") setCombos(fData.data?.flexicombo_list || fData.data?.list || []);
    } catch (e) { console.error(e); } finally { setCampLoading(false); }
  };

  useEffect(() => { if (token) fetchConfig(); }, [token]);
  useEffect(() => {
    if (!connected) return;
    if (activeTab === "overview") fetchAnalytics();
    if (activeTab === "inventory" && products.length === 0) fetchLocalProducts();
    if (activeTab === "products" && dProducts.length === 0) fetchDarazProducts();
    if (activeTab === "orders" && orders.length === 0) fetchOrders();
    if (activeTab === "campaigns" && vouchers.length === 0 && combos.length === 0) fetchCampaigns();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, connected]);

  // ── actions ──────────────────────────────────────────────
  // Save typed credentials. Returns true when the server confirms they are stored.
  // silent = don't toast on success (used when Test auto-saves first).
  const doSave = async (silent = false) => {
    try {
      const res = await fetch(`${API}/daraz-v2/config`, {
        method: "POST", headers: { ...auth(token), "Content-Type": "application/json" },
        body: JSON.stringify({ ...config, expires_in: Number(config.expires_in) || 259200 })
      });
      const data = await res.json();
      if (data.status === "success") {
        if (!silent) toast.success("Daraz v2 settings saved");
        setConnected(!!data.data.connected); fetchAnalytics();
        return true;
      }
      toast.error(data.message || "Save failed — nothing was stored");
      return false;
    } catch (e) { toast.error("Save error — nothing was stored"); return false; }
  };

  const handleSave = async () => {
    setLoading(true);
    try { await doSave(false); } finally { setLoading(false); }
  };

  const handleVerify = async () => {
    setVerifying(true);
    try {
      // If the user typed a fresh secret (not yet saved), store it first —
      // otherwise Test would check stale/empty values and confuse everyone.
      if (config.app_secret) {
        const saved = await doSave(true);
        if (!saved) return; // doSave already showed the real error
      }
      const res = await fetch(`${API}/daraz-v2/verify`, {
        method: "POST", headers: { ...auth(token), "Content-Type": "application/json" },
        body: JSON.stringify({ region: config.region, app_key: config.app_key, app_secret: config.app_secret, access_token: config.access_token })
      });
      const data = await res.json();
      if (data.status === "success") toast.success(`Connected: ${data.data?.name || data.data?.seller_name || "seller OK"}`);
      else toast.error(data.message || "Verify failed");
    } catch (e) { toast.error("Verify error"); } finally { setVerifying(false); }
  };

  const handleAuthorizeUrl = async () => {
    try {
      const cb = prompt("Enter your app Callback URL (must match Daraz App Console):", `${window.location.origin}/integrations/daraz-v2/callback`);
      if (!cb) return;
      const q = new URLSearchParams({ region: config.region, redirect_uri: cb });
      if (config.app_key) q.set("app_key", config.app_key);
      try { localStorage.setItem("daraz_v2_region", config.region); } catch (e) { /* ignore */ }
      const res = await fetch(`${API}/daraz-v2/authorize-url?${q}`, { headers: auth(token) });
      const data = await res.json();
      if (data.status === "success") { window.open(data.data.authorize_url, "_blank"); toast.info("Complete seller login in the new tab, then paste the code below"); }
      else toast.error(data.message);
    } catch (e) { toast.error("Failed to build authorize URL"); }
  };

  const handleExchangeCode = async () => {
    if (!oauthCode.trim()) { toast.warning("Paste the authorization code first"); return; }
    setLoading(true);
    try {
      const res = await fetch(`${API}/daraz-v2/exchange-code`, {
        method: "POST", headers: { ...auth(token), "Content-Type": "application/json" },
        body: JSON.stringify({ code: oauthCode.trim(), region: config.region })
      });
      const data = await res.json();
      if (data.status === "success") { toast.success("Tokens saved — seller authorized"); setOauthCode(""); fetchConfig(); fetchAnalytics(); }
      else toast.error(data.message || "Exchange failed");
    } catch (e) { toast.error("Exchange error"); } finally { setLoading(false); }
  };

  const handleDisconnect = async () => {
    if (!confirm("Disconnect Daraz v2? Tokens will be cleared.")) return;
    setLoading(true);
    try {
      const res = await fetch(`${API}/daraz-v2/disconnect`, { method: "POST", headers: auth(token) });
      const data = await res.json();
      if (data.status === "success") {
        toast.success("Disconnected"); setConnected(false); setAnalytics(null); setSeller(null);
        setProducts([]); setDProducts([]); setOrders([]); setVouchers([]); setCombos([]);
        setConfig({ region: "LK", app_key: "", app_secret: "", access_token: "", refresh_token: "", expires_in: "259200", pos_branch_id: "", enabled: true });
        setActiveTab("settings");
      } else toast.error(data.message);
    } catch (e) { toast.error("Disconnect error"); } finally { setLoading(false); }
  };

  const toggleSync = async (ids, enabled) => {
    try {
      const res = await fetch(`${API}/daraz-v2/products/sync`, {
        method: "POST", headers: { ...auth(token), "Content-Type": "application/json" },
        body: JSON.stringify({ product_ids: ids, enabled })
      });
      const data = await res.json();
      if (data.status === "success") { toast.success(enabled ? "Enabled for Daraz sync" : "Disabled from Daraz sync"); fetchLocalProducts(); setSelectedIds([]); }
      else toast.error(data.message);
    } catch (e) { toast.error("Sync update failed"); }
  };

  const runPush = async () => {
    setSyncing(true);
    try {
      const res = await fetch(`${API}/daraz-v2/push`, {
        method: "POST", headers: { ...auth(token), "Content-Type": "application/json" },
        body: JSON.stringify(selectedIds.length ? { product_ids: selectedIds } : {})
      });
      const data = await res.json();
      if (data.status === "success") { toast.success(`Push done: ${data.data.pushed} pushed, ${data.data.failed} failed, ${data.data.skipped} skipped`); setSelectedIds([]); }
      else toast.error(data.message || "Push failed");
    } catch (e) { toast.error("Push error"); } finally { setSyncing(false); }
  };

  const filteredLocal = useMemo(() => {
    if (!localSearch) return products;
    const q = localSearch.toLowerCase();
    return products.filter((p) => p.name?.toLowerCase().includes(q) || p.sku?.toLowerCase().includes(q) || p.code?.toLowerCase().includes(q) || p.variants?.some((v) => v.sku?.toLowerCase().includes(q)));
  }, [products, localSearch]);

  const stats = [
    { label: "Daraz Products", val: analytics?.daraz_products ?? "—", desc: "Live listings", icon: Package },
    { label: "Daraz Orders", val: analytics?.daraz_orders ?? "—", desc: "Orders from Daraz", icon: ShoppingCart },
    { label: "Linked Variants", val: analytics?.linked_local_variants ?? "—", desc: "Items syncing stock", icon: Layers },
    { label: "Sync Status", val: analytics?.sync_status ?? (connected ? "Active" : "Not connected"), desc: `Region ${analytics?.region || config.region}`, icon: Activity },
  ];

  return (
    <div className="min-h-screen bg-[#faf7f4] dark:bg-zinc-950 font-sans antialiased">
      <div className="bg-white dark:bg-zinc-900 border-b px-8 py-4 sticky top-0 z-20">
        <div className="max-w-[1400px] mx-auto flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-4">
            <div className="h-10 w-10 rounded-lg flex items-center justify-center" style={{ background: DARAZ_ORANGE }}>
              <Store className="size-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold flex items-center gap-2">
                {seller?.name || "Daraz Integration"} <Badge variant="outline" className="text-[10px]">CONNECTED LIVE</Badge>
                {connected && <CheckCircle2 className="size-4 text-green-600" />}
              </h1>
              <p className="text-xs text-muted-foreground font-medium">Your Daraz shop, synced with the POS</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button onClick={runPush} disabled={syncing || !connected} style={{ background: DARAZ_ORANGE }} className="text-white h-9 text-xs font-bold">
              {syncing ? <RefreshCw className="size-3 animate-spin mr-2" /> : <Zap className="size-3 mr-2" />}
              {selectedIds.length ? `Push Selected Stock (${selectedIds.length})` : "Push Enabled Stock"}
            </Button>
            <Button variant="outline" className="h-9 text-xs font-bold" onClick={() => { fetchAnalytics(); fetchLocalProducts(); }} disabled={!connected}>
              <RefreshCw className="size-3 mr-2" /> Refresh
            </Button>
          </div>
        </div>
      </div>

      <div className="max-w-[1400px] mx-auto px-8 py-6">
        <Tabs value={activeTab} onValueChange={handleTabChange}>
          <TabsList className="mb-6">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="settings">Settings</TabsTrigger>
            <TabsTrigger value="inventory">Inventory Sync</TabsTrigger>
            <TabsTrigger value="products">Daraz Products</TabsTrigger>
            <TabsTrigger value="orders">Orders · View only</TabsTrigger>
            <TabsTrigger value="campaigns">Campaigns</TabsTrigger>
          </TabsList>

          <TabsContent value="overview">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
              {stats.map((s) => (
                <Card key={s.label}><CardContent className="pt-5 flex items-center gap-3">
                  <s.icon className="size-6 text-muted-foreground" />
                  <div><p className="text-2xl font-black">{s.val}</p><p className="text-xs font-bold">{s.label}</p><p className="text-[11px] text-muted-foreground">{s.desc}</p></div>
                </CardContent></Card>
              ))}
            </div>
            <Card><CardHeader><CardTitle className="text-sm">Your Daraz connection</CardTitle>
              <CardDescription className="text-xs">Connect once in Settings. Stock and orders then stay in sync automatically.</CardDescription></CardHeader>
            </Card>
          </TabsContent>

          <TabsContent value="settings">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <Card><CardHeader><CardTitle className="text-sm flex items-center gap-2"><Key className="size-4" /> Connect your Daraz shop</CardTitle>
                <CardDescription className="text-xs">Enter the details given by your Daraz app. Ask your admin if you don&apos;t have them.</CardDescription></CardHeader>
                <CardContent className="space-y-4">
                  <div><Label className="text-xs">App Key</Label><Input value={config.app_key} onChange={(e) => setConfig((p) => ({ ...p, app_key: e.target.value }))} placeholder="Given by Daraz" />
                    <p className="text-[11px] text-muted-foreground mt-1">The ID of your Daraz connection.</p></div>
                  <div><Label className="text-xs">App Secret</Label><Input type="password" value={config.app_secret} onChange={(e) => setConfig((p) => ({ ...p, app_secret: e.target.value }))} placeholder="••••••••" />
                    <p className="text-[11px] text-muted-foreground mt-1">The password for the App Key. Paste it once and save.</p></div>
                  <div className="flex items-center justify-between"><div><Label className="text-xs">Sync is on</Label>
                    <p className="text-[11px] text-muted-foreground">Turn off to pause syncing without disconnecting.</p></div>
                    <Switch checked={!!config.enabled} onCheckedChange={(v) => setConfig((p) => ({ ...p, enabled: !!v }))} /></div>
                  <div className="flex gap-2 pt-2">
                    <Button onClick={handleSave} disabled={loading} style={{ background: DARAZ_ORANGE }} className="text-white text-xs font-bold"><Save className="size-3 mr-2" /> Save</Button>
                    <Button variant="outline" onClick={handleVerify} disabled={verifying} className="text-xs font-bold">{verifying ? "Testing…" : "Test connection"}</Button>
                  </div>
                  <div className="border-t pt-3">
                    <button onClick={() => setShowAdvanced((v) => !v)} className="text-[11px] font-bold text-muted-foreground hover:text-foreground">
                      {showAdvanced ? "▾ Hide advanced settings" : "▸ Advanced settings"}
                    </button>
                    {showAdvanced && (
                      <div className="space-y-4 mt-3">
                        <div><Label className="text-xs">Country</Label>
                          <Select value={config.region} onValueChange={(v) => setConfig((p) => ({ ...p, region: v }))}>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>{REGIONS.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent>
                          </Select>
                        </div>
                        <div><Label className="text-xs">Stock branch</Label>
                          <Select value={config.pos_branch_id || "none"} onValueChange={(v) => setConfig((p) => ({ ...p, pos_branch_id: v === "none" ? "" : v }))}>
                            <SelectTrigger><SelectValue placeholder="Main branch" /></SelectTrigger>
                            <SelectContent><SelectItem value="none">Main branch (auto)</SelectItem>{branches.map((b) => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}</SelectContent>
                          </Select>
                        </div>
                        <div><Label className="text-xs">Access token (manual setup only)</Label><Input type="password" value={config.access_token} onChange={(e) => setConfig((p) => ({ ...p, access_token: e.target.value }))} placeholder="Paste only if admin asks" /></div>
                        <div className="grid grid-cols-2 gap-3">
                          <div><Label className="text-xs">Refresh token</Label><Input type="password" value={config.refresh_token} onChange={(e) => setConfig((p) => ({ ...p, refresh_token: e.target.value }))} placeholder="Paste only if admin asks" /></div>
                          <div><Label className="text-xs">Expires (sec)</Label><Input value={config.expires_in} onChange={(e) => setConfig((p) => ({ ...p, expires_in: e.target.value }))} placeholder="259200" /></div>
                        </div>
                        <Button variant="ghost" onClick={handleDisconnect} className="text-xs text-red-600 px-0">Disconnect shop</Button>
                      </div>
                    )}
                  </div>
                </CardContent></Card>

              <Card><CardHeader><CardTitle className="text-sm flex items-center gap-2"><Globe className="size-4" /> Link your seller account</CardTitle>
                <CardDescription className="text-xs">This lets the POS read your Daraz shop. You log in on Daraz&apos;s own page — we never see your Daraz password.</CardDescription></CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="h-7 w-7 rounded-full flex items-center justify-center text-xs font-black text-white shrink-0" style={{ background: DARAZ_ORANGE }}>1</div>
                    <div className="flex-1"><p className="text-xs font-bold">Open Daraz and approve</p>
                      <p className="text-[11px] text-muted-foreground">Daraz will give you a code. Copy it and come back here.</p></div>
                  </div>
                  <Button variant="outline" onClick={handleAuthorizeUrl} className="text-xs font-bold w-full"><ExternalLink className="size-3 mr-2" /> Connect with Daraz</Button>
                  <div className="flex items-center gap-3">
                    <div className="h-7 w-7 rounded-full flex items-center justify-center text-xs font-black text-white shrink-0" style={{ background: DARAZ_ORANGE }}>2</div>
                    <div className="flex-1"><p className="text-xs font-bold">Paste the code here</p>
                      <p className="text-[11px] text-muted-foreground">The code expires in about 30 minutes.</p></div>
                  </div>
                  <div className="flex gap-2"><Input value={oauthCode} onChange={(e) => setOauthCode(e.target.value)} placeholder="Paste code from Daraz" /><Button onClick={handleExchangeCode} disabled={loading} style={{ background: DARAZ_ORANGE }} className="text-white text-xs font-bold">Link shop</Button></div>
                </CardContent></Card>
            </div>
          </TabsContent>

          <TabsContent value="inventory">
            <Card><CardHeader className="flex flex-row items-center justify-between">
              <div><CardTitle className="text-sm">Local inventory → Daraz stock push</CardTitle><CardDescription className="text-xs">Toggle daraz_sync_enabled per product, then push quantities (SellerSku match).</CardDescription></div>
              <div className="flex gap-2">
                {selectedIds.length > 0 && <><Button size="sm" onClick={() => toggleSync(selectedIds, true)} style={{ background: DARAZ_ORANGE }} className="text-white text-xs">Enable ({selectedIds.length})</Button>
                <Button size="sm" variant="outline" onClick={() => toggleSync(selectedIds, false)} className="text-xs">Disable</Button></>}
              </div></CardHeader>
              <CardContent>
                <div className="relative mb-4 max-w-sm"><Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                  <Input className="pl-9" placeholder="Search name / SKU / code…" value={localSearch} onChange={(e) => setLocalSearch(e.target.value)} /></div>
                {productsLoading ? <div className="space-y-2">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-12 w-full" />)}</div> :
                <div className="space-y-2">{filteredLocal.slice(0, 50).map((p) => (
                  <div key={p.id} className="flex items-center gap-3 border rounded-lg px-3 py-2">
                    <input type="checkbox" checked={selectedIds.includes(p.id)} onChange={(e) => setSelectedIds((s) => e.target.checked ? [...s, p.id] : s.filter((x) => x !== p.id))} />
                    <div className="flex-1 min-w-0"><p className="text-xs font-bold truncate">{p.name}</p><p className="text-[11px] text-muted-foreground">{p.code || p.sku} · {p.variants?.length || 0} variants</p></div>
                    <Badge variant={p.daraz_sync_enabled ? "default" : "secondary"} className="text-[10px]">{p.daraz_sync_enabled ? "SYNC ON" : "OFF"}</Badge>
                    <Button size="sm" variant="outline" className="text-[11px]" onClick={() => toggleSync([p.id], !p.daraz_sync_enabled)}>{p.daraz_sync_enabled ? "Disable" : "Enable"}</Button>
                  </div>))}
                  {filteredLocal.length === 0 && <p className="text-xs text-muted-foreground py-8 text-center">No local products. Click Refresh once connected.</p>}
                </div>}
              </CardContent></Card>
          </TabsContent>

          <TabsContent value="products">
            <Card><CardHeader className="flex flex-row items-center justify-between">
              <div><CardTitle className="text-sm">Live Daraz catalog <span className="text-muted-foreground font-medium">({dTotal})</span></CardTitle>
              <CardDescription className="text-xs">Via /products/get · SellerSku cross-matched with POS.</CardDescription></div>
              <Button size="sm" variant="outline" onClick={fetchDarazProducts} disabled={dLoading || !connected} className="text-xs"><Download className="size-3 mr-2" /> Load</Button></CardHeader>
              <CardContent>
                <div className="relative mb-4 max-w-sm"><Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                  <Input className="pl-9" placeholder="Search Daraz title…" value={dSearch} onChange={(e) => setDSearch(e.target.value)} onKeyDown={(e) => e.key === "Enter" && fetchDarazProducts()} /></div>
                {dLoading ? <div className="space-y-2">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-12 w-full" />)}</div> :
                <div className="space-y-2">{dProducts.map((p, i) => (
                  <div key={p.item_id || i} className="flex items-center gap-3 border rounded-lg px-3 py-2">
                    <Package className="size-4 text-muted-foreground shrink-0" />
                    <div className="flex-1 min-w-0"><p className="text-xs font-bold truncate">{p.name || p.title || p.item_id}</p>
                    <p className="text-[11px] text-muted-foreground">{(p.skus || []).length} skus · {p.status || ""}</p></div>
                    {p.local_match ? <Badge className="text-[10px] bg-green-600">POS LINKED</Badge> : <Badge variant="secondary" className="text-[10px]">UNLINKED</Badge>}
                  </div>))}
                  {dProducts.length === 0 && <p className="text-xs text-muted-foreground py-8 text-center">Hit Load to pull the live catalog.</p>}
                </div>}
              </CardContent></Card>
          </TabsContent>

          <TabsContent value="orders">
            <Card><CardHeader className="flex flex-row items-center justify-between">
              <div><CardTitle className="text-sm">Daraz orders <span className="text-muted-foreground font-medium">({ordersTotal})</span></CardTitle>
              <CardDescription className="text-xs">Import an order to create a matching POS sale — stock is deducted like a counter sale.</CardDescription></div>
              <div className="flex gap-2">
                <Select value={orderStatus || "all"} onValueChange={(v) => setOrderStatus(v === "all" ? "" : v)}>
                  <SelectTrigger className="w-40 h-8 text-xs"><SelectValue placeholder="All statuses" /></SelectTrigger>
                  <SelectContent><SelectItem value="all">All statuses</SelectItem><SelectItem value="pending">pending</SelectItem><SelectItem value="ready_to_ship">ready_to_ship</SelectItem><SelectItem value="shipped">shipped</SelectItem><SelectItem value="delivered">delivered</SelectItem><SelectItem value="canceled">canceled</SelectItem></SelectContent>
                </Select>
                <Button size="sm" variant="outline" onClick={fetchOrders} disabled={ordersLoading || !connected} className="text-xs">Load</Button>
              </div></CardHeader>
              <CardContent>
                {ordersLoading ? <div className="space-y-2">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-12 w-full" />)}</div> :
                <div className="space-y-2">{orders.map((o) => (
                  <div key={o.order_id || o.order_number} className="flex items-center gap-3 border rounded-lg px-3 py-2">
                    <ShoppingCart className="size-4 text-muted-foreground shrink-0" />
                    <div className="flex-1 min-w-0"><p className="text-xs font-bold">#{o.order_number || o.order_id}</p>
                    <p className="text-[11px] text-muted-foreground">{o.customer_first_name || o.customer_name || ""} · {o.created_at || ""}</p></div>
                    <Badge variant="outline" className="text-[10px]">{o.status || o.order_status || "—"}</Badge>
                    <Button size="sm" variant="outline" className="text-[11px]" onClick={() => fetchOrderItems(o.order_id)}><Truck className="size-3 mr-1" /> Items</Button>
                    <Button size="sm" variant="outline" className="text-[11px]" disabled={printingId === o.order_id} onClick={() => printLabel(o.order_id)}>
                      <Printer className="size-3 mr-1" /> {printingId === o.order_id ? "Loading…" : "Print label"}</Button>
                    <Button size="sm" className="text-[11px] text-white" style={{ background: DARAZ_ORANGE }} disabled={importingId === o.order_id} onClick={() => importOrder(o.order_id)}>
                      {importingId === o.order_id ? "Importing…" : "Import as sale"}</Button>
                  </div>))}
                  {orders.length === 0 && <p className="text-xs text-muted-foreground py-8 text-center">Hit Load to pull orders.</p>}
                </div>}
              </CardContent></Card>
          </TabsContent>

          <TabsContent value="campaigns">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <Card><CardHeader><CardTitle className="text-sm flex items-center gap-2"><Ticket className="size-4" /> Seller vouchers ({vouchers.length})</CardTitle>
                <CardDescription className="text-xs">Read via /promotion/vouchers/get. Create/update/activate comes in phase 2.</CardDescription></CardHeader>
                <CardContent>{campLoading ? <Skeleton className="h-24 w-full" /> :
                  <div className="space-y-2">{vouchers.map((v, i) => (
                    <div key={v.voucher_id || v.id || i} className="border rounded-lg px-3 py-2"><p className="text-xs font-bold">{v.voucher_name || v.name || v.voucher_code || `Voucher ${i + 1}`}</p>
                    <p className="text-[11px] text-muted-foreground">{v.status || ""} · {v.discount_type || v.voucher_type || ""}</p></div>))}
                    {vouchers.length === 0 && <p className="text-xs text-muted-foreground py-6 text-center">No vouchers loaded — open this tab while connected.</p>}</div>}
              </CardContent></Card>
              <Card><CardHeader><CardTitle className="text-sm flex items-center gap-2"><Megaphone className="size-4" /> Flexicombo campaigns ({combos.length})</CardTitle>
                <CardDescription className="text-xs">Read via /promotion/flexicombo/list. Mutations in phase 2.</CardDescription></CardHeader>
                <CardContent>{campLoading ? <Skeleton className="h-24 w-full" /> :
                  <div className="space-y-2">{combos.map((c, i) => (
                    <div key={c.promo_id || c.id || i} className="border rounded-lg px-3 py-2"><p className="text-xs font-bold">{c.promo_name || c.name || `Campaign ${i + 1}`}</p>
                    <p className="text-[11px] text-muted-foreground">{c.status || ""} · {c.start_time || ""} → {c.end_time || ""}</p></div>))}
                    {combos.length === 0 && <p className="text-xs text-muted-foreground py-6 text-center">No campaigns loaded — open this tab while connected.</p>}</div>}
              </CardContent></Card>
            </div>
          </TabsContent>
        </Tabs>
      </div>

      <Sheet open={orderSheetOpen} onOpenChange={setOrderSheetOpen}>
        <SheetContent className="sm:max-w-lg overflow-y-auto">
          <SheetHeader><SheetTitle className="text-sm">Order items</SheetTitle><SheetDescription className="text-xs">/order/items/get drill-down (read-only)</SheetDescription></SheetHeader>
          {orderItemsLoading ? <div className="space-y-2 mt-4"><Skeleton className="h-12 w-full" /><Skeleton className="h-12 w-full" /></div> :
            <pre className={cn("mt-4 text-[11px] bg-muted rounded-lg p-3 overflow-auto max-h-[70vh]")}>{JSON.stringify(orderItems, null, 2)}</pre>}
        </SheetContent>
      </Sheet>
    </div>
  );
}
