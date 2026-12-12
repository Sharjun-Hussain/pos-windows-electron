"use client";

import {
  Activity,
  AlignCenter,
  AlignLeft,
  ArrowUpCircle,
  Banknote,
  Calculator,
  CheckCircle2,
  ChevronRight,
  CreditCard,
  Eye,
  FileText,
  Fingerprint,
  Fullscreen,
  Image as ImageIcon,
  Info,
  Layout,
  LayoutGrid,
  Loader2,
  Lock,
  Monitor,
  Package,
  PanelsTopLeft,
  Percent,
  Printer,
  QrCode,
  RotateCcw,
  Save,
  Scan,
  ScrollText,
  Settings2,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Repeat,
  Type,
  Upload,
  Usb,
  Volume2,
  Zap,
} from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useReactToPrint } from "react-to-print";
import { toast } from "sonner";
import { useSettings } from "@/app/hooks/swr/useSettings";
import { InvoiceA4Template } from "@/components/pos/InvoiceA4Template";
import { ReceiptTemplate } from "@/components/pos/ReceiptTemplate";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BRAND } from "@/config/brand";
import { useBeep } from "@/hooks/use-beep";
import { usePermission } from "@/hooks/use-permission";
import { AVAILABLE_PAYMENTS } from "@/lib/constants";
import { PERMISSIONS } from "@/lib/permissions";
import { safeMergeSettings } from "@/lib/settings-utils";
import { cn } from "@/lib/utils";
import { useSettingsStore } from "@/store/useSettingsStore";

const SectionHeader = ({ icon: Icon, title, description }) => (
  <div className="flex items-center gap-3 mb-5">
    <div className="p-1.5 rounded-md bg-emerald-500/10 shrink-0">
      <Icon className="w-4 h-4 text-emerald-600" />
    </div>
    <div className="flex flex-col gap-1.5">
      <h3 className="text-sm font-medium text-slate-900 dark:text-white leading-none">
        {title}
      </h3>
      {description && (
        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-none font-medium">
          {description}
        </p>
      )}
    </div>
  </div>
);

const ToggleRow = ({ label, desc, checked, onCheckedChange }) => (
  <div className="flex items-center justify-between py-1.5 px-3 rounded-md border border-slate-50 dark:border-[#2a2b2e]/50 bg-slate-50/30 dark:bg-[#141518]/20 mb-1 last:mb-0 transition-all hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
    <div className="space-y-1">
      <p className="text-[13px] font-medium text-slate-800 dark:text-slate-200 leading-none">
        {label}
      </p>
      <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium leading-none">
        {desc}
      </p>
    </div>
    <Switch
      checked={checked}
      onCheckedChange={onCheckedChange}
      className="data-[state=checked]:bg-emerald-600"
    />
  </div>
);

import qz from "qz-tray";
import { useHardware } from "@/components/pos/hooks/useHardware";
import { hardwareService } from "@/lib/qz-service";

export function PosSettings() {
  const { hasPermission } = usePermission();
  const {
    useModularSettings,
    updateModularSettings,
    useBusinessSettings,
    uploadMedia,
  } = useSettings();
  const { data: response, isLoading } = useModularSettings("pos");
  const { data: businessResponse } = useBusinessSettings();
  const business = businessResponse?.data;
  const planFeatures = business?.plan?.features || [];
  const overrides = business?.module_overrides || [];
  const tier = business?.subscription_tier;
  const {
    isReady: isHardwareReady,
    isConnecting,
    connect: retryHardwareConnection,
    selectedPrinter,
    selectedScalePort,
    selectedDisplayPort,
    currentWeight,
    pickPrinter,
    pickScalePort,
    pickDisplayPort,
    startScaleListening,
    stopScaleListening,
    updateDisplay,
    openDrawer,
    printReceipt,
  } = useHardware();
  const [systemPrinters, setSystemPrinters] = useState([]);
  const [serialPorts, setSerialPorts] = useState([]);

  // Re-check the QZ Tray bridge in place — no full page reload.
  const handleRetryHardware = async () => {
    const connected = await retryHardwareConnection();
    if (connected) {
      toast.success("Hardware service connected");
    } else {
      toast.error("Still disconnected. Make sure QZ Tray is running.");
    }
  };

  // Fetch all hardware when QZ is ready
  useEffect(() => {
    if (isHardwareReady) {
      // Printers
      qz.printers.find().then(setSystemPrinters).catch(console.error);
      // Serial Ports (Scales/Displays)
      hardwareService
        .findSerialPorts()
        .then(setSerialPorts)
        .catch(console.error);
    }
  }, [isHardwareReady]);

  const isShiftEnabled =
    planFeatures.includes("shift_management") ||
    planFeatures.includes("all_features") ||
    overrides.includes("shift_management") ||
    tier === "Enterprise";

  const { playBeep } = useBeep();
  const [terminalName, setTerminalName] = useState("");

  useEffect(() => {
    const saved = localStorage.getItem("pos_terminal_id");
    if (saved) setTerminalName(saved);
  }, []);

  const handleTerminalNameChange = (val) => {
    setTerminalName(val);
    localStorage.setItem("pos_terminal_id", val);
  };
  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const [activeTab, setActiveTab] = useState(
    searchParams.get("config") || "behavior",
  );
  const [isSaving, setIsSaving] = useState(false);
  const [isPreviewMaximized, setIsPreviewMaximized] = useState(false);
  const printRef = useRef(null);

  const handleTestPrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: "Test_Receipt",
  });

  useEffect(() => {
    const config = searchParams.get("config");
    if (config) setActiveTab(config);
  }, [searchParams]);

  const handleTabChange = (value) => {
    setActiveTab(value);
    const params = new URLSearchParams(searchParams);
    params.set("config", value);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

  const [formData, setFormData] = useState({
    enableSound: true,
    beepStyle: "digital",
    masterVolume: 60,
    beepPitch: 440,
    beepDuration: 0.1,
    beepWaveform: "sine",
    showReceiptPreview: true,
    showDiscount: true,
    showMrpSavings: true,
    showTax: true,
    activePaymentMethods: ["cash", "card", "web"],
    // ── Exchange policy (drives the return dialog + server-side checks) ──
    exchangeEnabled: true,
    exchangeWindowDays: 14,
    exchangeRequireTags: true,
    exchangeSlipExpiryDays: 30,
    invoiceTemplate: "thermal_80",
    paperWidth: "80mm",
    fontSize: "medium",
    fontFamily: "mono",
    defaultPaymentMethod: "cash",
    showLogo: true,
    showHeader: true,
    showFooter: true,
    headerText: "",
    footerText: "Thank you for your business!\nPlease visit again.",
    refundPolicy:
      "Returns accepted within 7 days with original receipt. Items must be in original condition.",
    enableWholesale: true,
    requireShift: true,
    posPricingMode: "fifo", // "fifo" or "manual_batch"
    enableBatchSelection: false,
    showUser: true,
    showCustomer: true,
    showInvoiceCustomer: true,
    showQrCode: true,
    showDateTime: true,
    showSalesType: true,
    showBarcode: true,
    autoPrint: true,
    openCashDrawer: true,
    autoFeed: true,
    silentPrint: false,
    enableMultiplePayments: false,
    enableExtraDiscount: true,
    defaultExtraDiscountType: "amount",
    posTableColumns: [
      "barcode",
      "name",
      "quantity",
      "mrp",
      "price",
      "discount",
      "discount_percent",
      "total",
      "batch",
      "expire",
    ],
    showProductImage: true,
    posLayout: "modern",
    posTouchUI: false,
    printerModel: "xprinter",
    cd_show_qr: true,
    cd_show_time: true,
    cd_show_business: true,
    cd_show_checkout: true,
    cd_media_urls: "",
  });

  const cdMediaArray = formData.cd_media_urls
    ? formData.cd_media_urls
        .split("\n")
        .map((u) => u.trim())
        .filter(Boolean)
    : [];

  const handleRemoveMedia = (indexToRemove) => {
    const newArray = cdMediaArray.filter((_, idx) => idx !== indexToRemove);
    setFormData((prev) => ({ ...prev, cd_media_urls: newArray.join("\n") }));
  };

  const [isUploadingMedia, setIsUploadingMedia] = useState(false);

  const handleMediaUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    // Filter by size
    const validFiles = files.filter((f) => f.size <= 5 * 1024 * 1024);
    if (validFiles.length < files.length) {
      toast.warning(
        `${files.length - validFiles.length} files skipped (exceeds 5MB limit)`,
      );
    }

    if (validFiles.length === 0) return;

    setIsUploadingMedia(true);
    const currentUrls = formData.cd_media_urls
      ? formData.cd_media_urls
          .split("\n")
          .map((u) => u.trim())
          .filter(Boolean)
      : [];

    let uploadedCount = 0;
    // We upload them one by one
    for (const file of validFiles) {
      const result = await uploadMedia(file);
      if (result.success) {
        const fullUrl = `${process.env.NEXT_PUBLIC_API_BASE_URL.replace("/api/v1", "")}/${result.url}`;
        currentUrls.push(fullUrl);
        uploadedCount++;
      } else {
        toast.error(`Failed to upload ${file.name}: ${result.error}`);
      }
    }

    if (uploadedCount > 0) {
      setFormData((prev) => ({
        ...prev,
        cd_media_urls: currentUrls.join("\n"),
      }));
      toast.success(`${uploadedCount} media files uploaded`);
    }

    setIsUploadingMedia(false);
    e.target.value = "";
  };

  const [peripherals, setPeripherals] = useState({
    receiptPrinter: { status: "disconnected", name: null },
    barcodePrinter: { status: "disconnected", name: null },
    scanner: { status: "listening", name: "Standard HID Scanner" },
    drawer: { status: "wired", name: "Printer Linked" },
    digitalScale: { status: "online", name: "Mettler Toledo - COM3" },
  });

  // Pattern Recognition for Barcode Scanners
  useEffect(() => {
    let buffer = "";
    let lastKeyTime = Date.now();

    const handleKeydown = (e) => {
      if (e.key === "Shift" || e.key === "Control" || e.key === "Alt") return;

      const currentTime = Date.now();
      const diff = currentTime - lastKeyTime;
      lastKeyTime = currentTime;

      // Industrial scanners typically type at <30ms per character velocity
      if (diff < 40) {
        buffer += e.key;
        if (buffer.length > 8) {
          setPeripherals((prev) => ({
            ...prev,
            scanner: { ...prev.scanner, status: "connected" },
          }));
        }
      } else {
        buffer = "";
      }
    };

    window.addEventListener("keydown", handleKeydown);
    return () => window.removeEventListener("keydown", handleKeydown);
  }, []);

  const detectUSBDevice = async (type) => {
    try {
      if (!navigator.usb) {
        toast.error(
          "WebUSB is not supported in this environment (Secure Context required)",
        );
        return;
      }
      const device = await navigator.usb.requestDevice({ filters: [] });
      setPeripherals((prev) => ({
        ...prev,
        [type]: {
          status: "connected",
          name:
            device.productName ||
            device.manufacturerName ||
            "Target Peripheral",
        },
      }));
      toast.success(
        `${type.replace(/([A-Z])/g, " $1")} identified successfully`,
      );
    } catch (e) {
      console.warn("USB Discovery Session Cancelled", e);
    }
  };

  const handlePulseDrawer = () => {
    toast.promise(new Promise((resolve) => setTimeout(resolve, 800)), {
      loading: "Synthesizing Drawer Pulse...",
      success: "Cash Drawer kick signal verified",
      error: "Hardware communication failure",
    });
  };

  const mockSale = {
    invoice_number: "INV-2024-001",
    created_at: new Date().toISOString(),
    is_wholesale: false,
    total_amount: 1250.0,
    discount_amount: 50.0,
    tax_amount: 180.0,
    payable_amount: 1380.0,
    paid_amount: 1500.0,
    payment_method: "CASH",
    customer: { name: "Abhijit Sharma" },
    sellers: [{ name: "Admin User" }],
    items: [
      {
        product: { name: "Premium Arabica Coffee" },
        product_variant: { name: "250g Pack" },
        quantity: 1,
        unit_price: 800,
        total_amount: 800,
      },
      {
        product: { name: "Organic Brown Sugar" },
        quantity: 2,
        unit_price: 225,
        total_amount: 450,
      },
    ],
  };

  const businessData = businessResponse?.data || {
    name: "Aetheria Workstation",
    address: "742 Evergreen Terrace, Springfield, OR",
    phone: "+1 (555) 0123-4567",
    tax_id: "VAT-9988776655",
    logo: null,
  };

  useEffect(() => {
    if (response?.data) {
      setFormData((prev) => {
        const merged = safeMergeSettings(prev, response.data);

        // Auto-default to A4 Professional for Manufacturing businesses if not already configured for A4
        if (
          businessResponse?.data?.business_type === "manufacturing" &&
          (!response.data.invoiceTemplate ||
            !response.data.invoiceTemplate.includes("a4"))
        ) {
          merged.invoiceTemplate = "a4_professional";
          merged.paperWidth = "210mm";
        }
        return merged;
      });
    }
  }, [response, businessResponse]);

  const togglePayment = (id) => {
    setFormData((prev) => {
      const active = prev.activePaymentMethods || [];
      return {
        ...prev,
        activePaymentMethods: active.includes(id)
          ? active.filter((p) => p !== id)
          : [...active, id],
      };
    });
  };

  const updateField = (field, value) =>
    setFormData((prev) => ({ ...prev, [field]: value }));

  const toggleColumn = (colId) => {
    setFormData((prev) => {
      const current = prev.posTableColumns || [
        "barcode",
        "name",
        "quantity",
        "mrp",
        "price",
        "discount",
        "discount_percent",
        "total",
        "batch",
        "expire",
      ];
      const updated = current.includes(colId)
        ? current.filter((c) => c !== colId)
        : [...current, colId];
      return { ...prev, posTableColumns: updated };
    });
  };

  const handleSave = async () => {
    if (!hasPermission(PERMISSIONS.SETTINGS_POS)) {
      toast.error("You do not have permission to modify POS settings");
      return;
    }
    setIsSaving(true);
    const result = await updateModularSettings("pos", formData);
    if (result.success) toast.success("POS configuration synchronized");
    else toast.error(result.error || "Failed to synchronize POS basis");
    setIsSaving(false);
  };

  if (isLoading) {
    return (
      <div className="space-y-6 animate-in fade-in duration-500">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-[#2a2b2e] mb-6 pb-2">
          <div className="flex gap-10">
            <Skeleton className="h-10 w-32" />
            <Skeleton className="h-10 w-32" />
            <Skeleton className="h-10 w-32" />
          </div>
        </div>
        <Card className="bg-white dark:bg-[#1a1b1e] border-slate-200 dark:border-[#2a2b2e] shadow-none rounded-md overflow-hidden">
          <CardContent className="p-6 space-y-8">
            <div className="flex items-center gap-3">
              <Skeleton className="h-8 w-8 rounded-md" />
              <div className="space-y-2">
                <Skeleton className="h-5 w-48" />
                <Skeleton className="h-3 w-64" />
              </div>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <div className="space-y-6">
                {[...Array(5)].map((_, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between py-2 px-3 rounded-md bg-slate-50/30 dark:bg-[#141518]/20 border border-slate-50 dark:border-[#2a2b2e]/50"
                  >
                    <div className="space-y-2">
                      <Skeleton className="h-4 w-32" />
                      <Skeleton className="h-3 w-48" />
                    </div>
                    <Skeleton className="h-5 w-10 rounded-xl" />
                  </div>
                ))}
              </div>
              <div className="space-y-6">
                {[...Array(5)].map((_, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between py-2 px-3 rounded-md bg-slate-50/30 dark:bg-[#141518]/20 border border-slate-50 dark:border-[#2a2b2e]/50"
                  >
                    <div className="space-y-2">
                      <Skeleton className="h-4 w-32" />
                      <Skeleton className="h-3 w-48" />
                    </div>
                    <Skeleton className="h-5 w-10 rounded-xl" />
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const selectTriggerCls =
    "w-full h-10 bg-white dark:bg-[#1a1b1e] border-slate-200 dark:border-[#2a2b2e] rounded-md text-[13px] font-medium text-slate-900 dark:text-white transition-all";

  return (
    <div className="space-y-6">
      <Tabs
        value={activeTab}
        onValueChange={handleTabChange}
        className="w-full"
      >
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-[#2a2b2e] mb-6">
          <TabsList className="bg-transparent h-auto p-0 flex gap-10 justify-start rounded-none">
            {[
              { id: "behavior", label: "Terminal Behavior", icon: Settings2 },
              {
                id: "invoice",
                label: "Invoice Layout",
                icon: FileText,
                restricted: tier === "Essential",
              },
              { id: "printer", label: "Hardware Control", icon: Printer },
              {
                id: "payments",
                label: "Payment Protocol",
                icon: CreditCard,
                restricted: tier === "Essential",
              },
              { id: "display", label: "Customer Display", icon: Monitor },
            ].map((tab) => (
              <TabsTrigger
                key={tab.id}
                value={tab.id}
                className="rounded-none bg-transparent data-[state=active]:bg-transparent data-[state=active]:text-emerald-600 dark:data-[state=active]:text-emerald-500 data-[state=active]:border-b-2 data-[state=active]:border-emerald-600 dark:data-[state=active]:border-emerald-500 data-[state=active]:shadow-none text-[13px] h-11 px-0 transition-all border-b-2 border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200  gap-2"
              >
                <tab.icon className="w-3.5 h-3.5" />
                {tab.label}
                {tab.restricted && (
                  <Lock className="w-3 h-3 text-amber-500 ml-1" />
                )}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>

        {/* TAB 1: BEHAVIOR */}
        <TabsContent
          value="behavior"
          className="mt-0 outline-none animate-in fade-in-0 duration-300"
        >
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            {/* LEFT COLUMN (WIDER) */}
            <div className="xl:col-span-2 space-y-6">
              {/* Bento Box 1: Interface & Layout */}
              <div className="relative overflow-hidden rounded-2xl border border-[#e1e3e5] dark:border-[#2a2b2e] bg-white dark:bg-[#1a1b1e] shadow-xs hover:shadow-sm transition-all group">
                <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/5 via-blue-500/5 to-cyan-500/5 opacity-0 group-hover:opacity-100 transition-opacity" />
                <div className="relative z-10 p-6 border-b border-[#e1e3e5] dark:border-[#2a2b2e] flex items-start gap-4">
                  <div className="h-10 w-10 shrink-0 flex items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                    <Layout className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 tracking-tight">
                      Interface & Layout
                    </h3>
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                      Primary visual structural basis for the POS workstation
                    </p>
                  </div>
                </div>

                <div className="relative z-10 p-6 space-y-6">
                  {/* Layout Options */}
                  <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-4 gap-4">
                    {[
                      {
                        id: "modern",
                        label: "Modern Desktop",
                        desc: "Touch-friendly & Visual",
                        icon: Monitor,
                      },
                      {
                        id: "classic",
                        label: "Classic Industrial",
                        desc: "Keyboard-first & Compact",
                        icon: LayoutGrid,
                      },
                      {
                        id: "retail",
                        label: "Retail Workstation",
                        desc: "Product-First Left Layout",
                        icon: Layout,
                      },
                      {
                        id: "odoo",
                        label: "Odoo Style",
                        desc: "Category rail + image grid + numpad",
                        icon: PanelsTopLeft,
                      },
                      {
                        id: "shopify",
                        label: "Shopify Style",
                        desc: "Catalog + right-side cart",
                        icon: ShoppingBag,
                      },
                    ].map((layout) => {
                      const isActive = formData.posLayout === layout.id;
                      return (
                        <div
                          key={layout.id}
                          onClick={() => {
                            updateField("posLayout", layout.id);
                          }}
                          className={cn(
                            "relative cursor-pointer rounded-xl border p-4 transition-all outline-none group/card",
                            isActive
                              ? "border-indigo-600 bg-indigo-50/20 dark:bg-indigo-500/10 shadow-sm ring-1 ring-indigo-600/30"
                              : "border-slate-200/60 dark:border-[#2a2b2e]/60 bg-white/50 dark:bg-[#141518]/50 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-white dark:hover:bg-[#1a1b1e] shadow-sm",
                          )}
                        >
                          {isActive && (
                            <div className="absolute top-3 right-3 p-0.5 rounded-full bg-indigo-600 text-white shadow-sm">
                              <CheckCircle2 className="w-2.5 h-2.5" />
                            </div>
                          )}
                          <layout.icon
                            className={cn(
                              "w-5 h-5 mb-3 transition-colors",
                              isActive
                                ? "text-indigo-600 dark:text-indigo-400"
                                : "text-slate-400 dark:text-slate-500 group-hover/card:text-indigo-500",
                            )}
                          />
                          <h4
                            className={cn(
                              "font-bold text-[13px] tracking-tight",
                              isActive
                                ? "text-slate-900 dark:text-white"
                                : "text-slate-700 dark:text-slate-200",
                            )}
                          >
                            {layout.label}
                          </h4>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-1 leading-tight">
                            {layout.desc}
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  {/* Toggles */}
                  <div className="p-4 rounded-xl border border-slate-100 dark:border-[#2a2b2e] bg-slate-50/50 dark:bg-[#141518]/30 space-y-1">
                    <ToggleRow
                      label="Enable Touch UI Mode"
                      desc="Activates on-screen numpads for keyboard-less devices"
                      checked={formData.posTouchUI}
                      onCheckedChange={(c) => {
                        updateField("posTouchUI", c);
                      }}
                    />
                    {(business?.business_type || "").toLowerCase() ===
                      "restaurant" && (
                      <ToggleRow
                        label="Show Recent Orders Section"
                        desc="Display the Recent Orders tab in the POS interface"
                        checked={formData.showRecentOrders ?? true}
                        onCheckedChange={(c) =>
                          updateField("showRecentOrders", c)
                        }
                      />
                    )}
                    {(business?.business_type || "").toLowerCase() ===
                      "restaurant" && (
                      <ToggleRow
                        label="Show Product Images"
                        desc="Display images in the restaurant POS grid"
                        checked={formData.showProductImage ?? true}
                        onCheckedChange={(c) =>
                          updateField("showProductImage", c)
                        }
                      />
                    )}
                  </div>

                  {/* Workstation Identification */}
                  <div className="pt-2">
                    <Label className="text-xs font-bold text-slate-900 dark:text-slate-200 block mb-2">
                      Workstation Identification
                    </Label>
                    <div className="flex items-center gap-3">
                      <div className="flex-1 relative">
                        <Monitor className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                        <Input
                          placeholder="e.g. Counter 01, Express Register"
                          value={terminalName}
                          onChange={(e) =>
                            handleTerminalNameChange(e.target.value)
                          }
                          className="h-11 pl-10 border-slate-200/60 dark:border-[#2a2b2e]/60 bg-white/50 dark:bg-[#141518]/50 rounded-lg text-sm font-bold focus-visible:ring-indigo-500 shadow-sm"
                        />
                      </div>
                      <div className="px-3 py-2.5 rounded-lg bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 flex items-center gap-2 shadow-sm">
                        <Info className="w-4 h-4 text-amber-600 dark:text-amber-500" />
                        <span className="text-[10px] font-bold text-amber-800 dark:text-amber-400 uppercase tracking-wide">
                          Local Persistence Active
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Workstation Table Layout Columns */}
                  <div className="pt-6 border-t border-slate-100 dark:border-[#2a2b2e]/60">
                    <div className="mb-4">
                      <Label className="text-sm font-bold text-slate-900 dark:text-slate-100 tracking-tight flex items-center gap-2">
                        <LayoutGrid className="w-4 h-4 text-indigo-500" />
                        Workstation Table Layout
                      </Label>
                      <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                        Toggle visibility of specific data columns in the active
                        POS sales table
                      </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-1 p-4 rounded-xl border border-slate-200/50 dark:border-[#2a2b2e]/50 bg-white/50 dark:bg-[#141518]/30 shadow-sm">
                      {[
                        {
                          id: "barcode",
                          label: "Item Code",
                          desc: "Unique barcode / SKU",
                        },
                        {
                          id: "name",
                          label: "Item Name",
                          desc: "Product & variant title",
                        },
                        {
                          id: "quantity",
                          label: "Quantity",
                          desc: "Sale qty / Units",
                        },
                        {
                          id: "mrp",
                          label: "MRP",
                          desc: "Maximum Retail Price",
                        },
                        {
                          id: "price",
                          label: "Selling Price",
                          desc: "Active unit rate",
                        },
                        {
                          id: "discount",
                          label: "Disc. Amount",
                          desc: "Fixed value reduction",
                        },
                        {
                          id: "discount_percent",
                          label: "Disc. (%)",
                          desc: "Percentage reduction",
                        },
                        {
                          id: "total",
                          label: "Net Total",
                          desc: "Line item calculation",
                        },
                        {
                          id: "batch",
                          label: "Batch",
                          desc: "Inventory lot tracking",
                        },
                        {
                          id: "expire",
                          label: "Expiry",
                          desc: "Safety date identifier",
                        },
                      ].map((col) => (
                        <ToggleRow
                          key={col.id}
                          label={col.label}
                          desc={col.desc}
                          checked={(formData.posTableColumns || []).includes(
                            col.id,
                          )}
                          onCheckedChange={() => toggleColumn(col.id)}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Bento Box 2: Structural Audio Profile */}
              <div className="relative overflow-hidden rounded-2xl border border-[#e1e3e5] dark:border-[#2a2b2e] bg-white dark:bg-[#1a1b1e] shadow-xs hover:shadow-sm transition-all group">
                <div className="absolute inset-0 bg-gradient-to-br from-rose-500/5 via-pink-500/5 to-orange-500/5 opacity-0 group-hover:opacity-100 transition-opacity" />
                <div className="relative z-10 p-6 border-b border-[#e1e3e5] dark:border-[#2a2b2e] flex items-start justify-between gap-4">
                  <div className="flex items-start gap-4">
                    <div className="h-10 w-10 shrink-0 flex items-center justify-center rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400">
                      <Volume2 className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 tracking-tight">
                        Structural Audio Profile
                      </h3>
                      <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                        Synthesize and calibrate electronic sound signatures
                      </p>
                    </div>
                  </div>
                  <Switch
                    checked={formData.enableSound}
                    onCheckedChange={(c) => updateField("enableSound", c)}
                    className="data-[state=checked]:bg-rose-600 shadow-sm"
                  />
                </div>

                {formData.enableSound && (
                  <div className="relative z-10 p-6 space-y-6 animate-in fade-in slide-in-from-top-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="space-y-3">
                        <div className="flex justify-between items-center pr-1">
                          <Label className="text-[11px] font-bold text-slate-900 dark:text-slate-300">
                            Master Amplitude
                          </Label>
                          <span className="text-[11px] font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/10 px-2 py-0.5 rounded shadow-sm">
                            {formData.masterVolume}%
                          </span>
                        </div>
                        <Slider
                          value={[formData.masterVolume]}
                          onValueChange={([v]) =>
                            updateField("masterVolume", v)
                          }
                          max={100}
                          step={1}
                          className="py-2 cursor-grab active:cursor-grabbing"
                        />
                      </div>

                      <div className="space-y-3">
                        <div className="flex justify-between items-center pr-1">
                          <Label className="text-[11px] font-bold text-slate-900 dark:text-slate-300">
                            Oscillator Frequency
                          </Label>
                          <span className="text-[11px] font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/10 px-2 py-0.5 rounded shadow-sm">
                            {formData.beepPitch} Hz
                          </span>
                        </div>
                        <Slider
                          value={[formData.beepPitch]}
                          onValueChange={([v]) => updateField("beepPitch", v)}
                          min={200}
                          max={2000}
                          step={10}
                          className="py-2 cursor-grab active:cursor-grabbing"
                        />
                      </div>

                      <div className="space-y-3">
                        <div className="flex justify-between items-center pr-1">
                          <Label className="text-[11px] font-bold text-slate-900 dark:text-slate-300">
                            Decay Softness
                          </Label>
                          <span className="text-[11px] font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/10 px-2 py-0.5 rounded shadow-sm">
                            {(formData.beepDuration * 1000).toFixed(0)} ms
                          </span>
                        </div>
                        <Slider
                          value={[formData.beepDuration]}
                          onValueChange={([v]) =>
                            updateField("beepDuration", v)
                          }
                          min={0.02}
                          max={0.5}
                          step={0.01}
                          className="py-2 cursor-grab active:cursor-grabbing"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <Label className="text-[11px] font-bold text-slate-900 dark:text-slate-300">
                          Synthesis Waveform
                        </Label>
                        <Select
                          value={formData.beepWaveform}
                          onValueChange={(v) => updateField("beepWaveform", v)}
                        >
                          <SelectTrigger className="h-10 border-slate-200/60 dark:border-[#2a2b2e]/60 bg-white/50 dark:bg-[#141518]/50 rounded-lg text-sm font-bold shadow-sm transition-all hover:bg-white dark:hover:bg-[#1a1b1e]">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent className="rounded-lg">
                            <SelectItem value="sine">
                              Sine (Digital Clean)
                            </SelectItem>
                            <SelectItem value="square">
                              Square (Mechanical)
                            </SelectItem>
                            <SelectItem value="triangle">
                              Triangle (Soft Tone)
                            </SelectItem>
                            <SelectItem value="sawtooth">
                              Sawtooth (Industrial)
                            </SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="pt-6 border-t border-slate-100 dark:border-[#2a2b2e]/60">
                      <Label className="text-xs font-bold text-slate-900 dark:text-slate-200 block mb-3">
                        Sound Profile Diagnostic
                      </Label>
                      <div className="grid grid-cols-3 gap-3">
                        <Button
                          variant="outline"
                          onClick={() => playBeep("scan", formData)}
                          className="h-14 flex-col border-slate-200/60 dark:border-[#2a2b2e] bg-white/50 dark:bg-[#141518]/50 hover:bg-slate-100 dark:hover:bg-[#1a1b1e] hover:border-emerald-600/30 text-emerald-600 dark:text-emerald-400 rounded-xl font-bold text-[11px] transition-all shadow-sm"
                        >
                          <Zap className="w-4 h-4 mb-1" />
                          Scan
                        </Button>
                        <Button
                          variant="outline"
                          onClick={() => playBeep("success", formData)}
                          className="h-14 flex-col border-slate-200/60 dark:border-[#2a2b2e] bg-white/50 dark:bg-[#141518]/50 hover:bg-slate-100 dark:hover:bg-[#1a1b1e] hover:border-blue-600/30 text-blue-600 dark:text-blue-400 rounded-xl font-bold text-[11px] transition-all shadow-sm"
                        >
                          <CheckCircle2 className="w-4 h-4 mb-1" />
                          Success
                        </Button>
                        <Button
                          variant="outline"
                          onClick={() => playBeep("error", formData)}
                          className="h-14 flex-col border-slate-200/60 dark:border-[#2a2b2e] bg-white/50 dark:bg-[#141518]/50 hover:bg-slate-100 dark:hover:bg-[#1a1b1e] hover:border-rose-600/30 text-rose-600 dark:text-rose-400 rounded-xl font-bold text-[11px] transition-all shadow-sm"
                        >
                          <Activity className="w-4 h-4 mb-1" />
                          Error
                        </Button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* RIGHT COLUMN (NARROWER) */}
            <div className="space-y-6">
              {/* Bento Box 3: Checkout Experience */}
              <div className="relative overflow-hidden rounded-2xl border border-[#e1e3e5] dark:border-[#2a2b2e] bg-white dark:bg-[#1a1b1e] shadow-xs hover:shadow-sm transition-all group">
                <div className="absolute inset-0 bg-gradient-to-bl from-emerald-500/5 via-teal-500/5 to-cyan-500/5 opacity-0 group-hover:opacity-100 transition-opacity" />
                <div className="relative z-10 p-6 border-b border-[#e1e3e5] dark:border-[#2a2b2e] flex items-start gap-4">
                  <div className="h-10 w-10 shrink-0 flex items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                    <CreditCard className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 tracking-tight">
                      Checkout Experience
                    </h3>
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                      Control settlement workflows and financial inputs
                    </p>
                  </div>
                </div>

                <div className="relative z-10 p-4 space-y-1">
                  <ToggleRow
                    label="Checkout Live Preview"
                    desc="Render receipt preview prior to settlement"
                    checked={formData.showReceiptPreview}
                    onCheckedChange={(c) =>
                      updateField("showReceiptPreview", c)
                    }
                  />
                  <ToggleRow
                    label="Line Item Discounts"
                    desc="Allow manual adjustments to item prices"
                    checked={formData.showDiscount}
                    onCheckedChange={(c) => updateField("showDiscount", c)}
                  />
                  <ToggleRow
                    label="Fiscal Tax Breakdown"
                    desc="Display tax structural details in cart"
                    checked={formData.showTax}
                    onCheckedChange={(c) => updateField("showTax", c)}
                  />
                  <ToggleRow
                    label="Enable Split Payments"
                    desc="Allow multiple payment methods for a single invoice"
                    checked={formData.enableMultiplePayments}
                    onCheckedChange={(c) =>
                      updateField("enableMultiplePayments", c)
                    }
                  />
                  <ToggleRow
                    label="Enable Extra Checkout Discount"
                    desc="Allow cashier to apply a final discount"
                    checked={formData.enableExtraDiscount ?? true}
                    onCheckedChange={(c) =>
                      updateField("enableExtraDiscount", c)
                    }
                  />

                  {(formData.enableExtraDiscount ?? true) && (
                    <div className="flex items-center justify-between py-2 px-3 rounded-lg border border-emerald-100 dark:border-emerald-500/20 bg-emerald-50/50 dark:bg-emerald-500/10 mb-1 ml-4 shadow-sm animate-in fade-in zoom-in">
                      <div className="space-y-0.5">
                        <p className="text-[12px] font-bold text-emerald-900 dark:text-emerald-100 leading-none">
                          Default Type
                        </p>
                        <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium leading-none">
                          For checkout discount
                        </p>
                      </div>
                      <Select
                        value={formData.defaultExtraDiscountType || "amount"}
                        onValueChange={(v) =>
                          updateField("defaultExtraDiscountType", v)
                        }
                      >
                        <SelectTrigger className="w-[120px] h-8 bg-white dark:bg-[#1a1b1e] text-xs font-bold border-slate-200 dark:border-[#2a2b2e] shadow-sm">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="rounded-lg">
                          <SelectItem
                            value="amount"
                            className="text-xs font-bold"
                          >
                            Fixed Amt
                          </SelectItem>
                          <SelectItem
                            value="percentage"
                            className="text-xs font-bold"
                          >
                            Percent (%)
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                </div>
              </div>

              {/* Bento Box 4: Inventory & Operations */}
              <div className="relative overflow-hidden rounded-2xl border border-[#e1e3e5] dark:border-[#2a2b2e] bg-white dark:bg-[#1a1b1e] shadow-xs hover:shadow-sm transition-all group">
                <div className="absolute inset-0 bg-gradient-to-tr from-amber-500/5 via-orange-500/5 to-yellow-500/5 opacity-0 group-hover:opacity-100 transition-opacity" />
                <div className="relative z-10 p-6 border-b border-[#e1e3e5] dark:border-[#2a2b2e] flex items-start gap-4">
                  <div className="h-10 w-10 shrink-0 flex items-center justify-center rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
                    <Package className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 tracking-tight">
                      Inventory Strategy & Ops
                    </h3>
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                      Control pricing conflicts and shift operations
                    </p>
                  </div>
                </div>

                <div className="relative z-10 p-4 space-y-4">
                  <div className="space-y-1">
                    <ToggleRow
                      label="Enable Wholesale Mode"
                      desc="Show wholesale toggle and pricing protocols"
                      checked={formData.enableWholesale}
                      onCheckedChange={(c) => updateField("enableWholesale", c)}
                    />
                    <ToggleRow
                      label={
                        <div className="flex items-center gap-2">
                          Mandatory Shifts
                          {!isShiftEnabled && (
                            <Badge
                              variant="secondary"
                              className="text-[9px] bg-amber-500/10 text-amber-600 border-amber-500/20 py-0 h-4 uppercase tracking-tighter font-bold shadow-sm"
                            >
                              Enterprise
                            </Badge>
                          )}
                        </div>
                      }
                      desc="Require opening/closing shift"
                      checked={isShiftEnabled && formData.requireShift}
                      onCheckedChange={(c) =>
                        isShiftEnabled && updateField("requireShift", c)
                      }
                    />
                  </div>

                  <div className="pt-4 border-t border-slate-100 dark:border-[#2a2b2e]/60 space-y-4">
                    <div className="space-y-2">
                      <Label className="text-[11px] font-bold text-slate-900 dark:text-slate-200">
                        Pricing Identification Mode
                      </Label>
                      <Select
                        value={formData.posPricingMode}
                        onValueChange={(v) => updateField("posPricingMode", v)}
                      >
                        <SelectTrigger className="h-11 border-slate-200/60 dark:border-[#2a2b2e]/60 bg-white/50 dark:bg-[#141518]/50 rounded-lg text-sm font-bold shadow-sm hover:bg-white dark:hover:bg-[#1a1b1e] transition-all">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="rounded-lg">
                          <SelectItem
                            value="fifo"
                            className="font-bold text-xs"
                          >
                            <span className="text-amber-600">Auto FIFO</span>{" "}
                            (Uses oldest batch)
                          </SelectItem>
                          <SelectItem
                            value="manual_batch"
                            className="font-bold text-xs"
                          >
                            <span className="text-emerald-600">Manual</span>{" "}
                            (Prompt cashier)
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="bg-slate-50/50 dark:bg-[#141518]/30 p-1 rounded-xl border border-slate-100 dark:border-[#2a2b2e]/60 space-y-1">
                      <ToggleRow
                        label="Force Selection on Price Conflict"
                        desc="Show pop-up if batches have different prices"
                        checked={formData.enableBatchSelection}
                        onCheckedChange={(c) =>
                          updateField("enableBatchSelection", c)
                        }
                      />
                      <ToggleRow
                        label="Show Insufficient Stock Alerts"
                        desc="Warn cashiers when items have negative stock"
                        checked={formData.showInsufficientStockAlert ?? true}
                        onCheckedChange={(c) =>
                          updateField("showInsufficientStockAlert", c)
                        }
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </TabsContent>

        {/* TAB 2: INVOICE & PRINT */}
        <TabsContent
          value="invoice"
          className="mt-0 outline-none animate-in fade-in-0 duration-300"
        >
          {tier === "Essential" ? (
            <div className="py-12">
              <Card className="border-amber-200 bg-amber-50/20 overflow-hidden max-w-2xl mx-auto">
                <div className="h-1 bg-amber-500 w-full" />
                <CardContent className="p-5 flex flex-col items-center text-center space-y-3">
                  <div className="p-2 bg-amber-100 rounded-full">
                    <Lock className="w-5 h-5 text-amber-600" />
                  </div>
                  <div className="space-y-1">
                    <h2 className="text-base font-bold text-slate-900 leading-tight">
                      Advanced Customization Restricted
                    </h2>
                    <p className="text-[11px] text-slate-500 max-w-sm mx-auto leading-relaxed">
                      Your organization is on the{" "}
                      <span className="font-bold text-amber-700 underline decoration-amber-300">
                        Essential Plan
                      </span>
                      . Thermal and A4 document layout customization are premium
                      features.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-xl pt-1">
                    <div className="p-3 bg-white border border-slate-100 rounded-lg shadow-sm flex items-start gap-2 text-left">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                      <div>
                        <div className="text-[11px] font-bold text-slate-900 leading-none">
                          Professional
                        </div>
                        <p className="text-[9px] text-slate-400 mt-1 leading-tight">
                          Full layout control and messaging customization.
                        </p>
                      </div>
                    </div>
                    <div className="p-3 bg-white border border-slate-100 rounded-lg shadow-sm flex items-start gap-2 text-left">
                      <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 shrink-0 mt-0.5" />
                      <div>
                        <div className="text-[11px] font-bold text-slate-900 leading-none">
                          Enterprise
                        </div>
                        <p className="text-[9px] text-slate-400 mt-1 leading-tight">
                          Professional A4 Invoicing with white-labeling.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="pt-2">
                    <Button
                      size="sm"
                      className="h-8 px-5 bg-amber-600 hover:bg-amber-700 text-white shadow-md shadow-amber-600/10 text-[10px] font-bold"
                      onClick={() => router.push("/settings?tab=subscription")}
                    >
                      <ArrowUpCircle className="w-3.5 h-3.5 mr-2" /> Upgrade
                      Plan
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
              {/* Designer Controls */}
              <div className="xl:col-span-6 space-y-6">
                {/* Bento Box 1: Identity & Typography */}
                <div className="relative overflow-hidden rounded-2xl border border-[#e1e3e5] dark:border-[#2a2b2e] bg-white dark:bg-[#1a1b1e] shadow-xs hover:shadow-sm transition-all group">
                  <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/5 via-teal-500/5 to-cyan-500/5 opacity-0 group-hover:opacity-100 transition-opacity" />
                  <div className="relative z-10 p-6 border-b border-[#e1e3e5] dark:border-[#2a2b2e] flex items-start gap-4">
                    <div className="h-10 w-10 shrink-0 flex items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                      <Layout className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 tracking-tight">
                        Identity & Typography
                      </h3>
                      <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                        Structural basis and scaling for printed documentation
                      </p>
                    </div>
                  </div>

                  <div className="relative z-10 p-6 space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {[
                        {
                          id: "thermal_80",
                          label: "Thermal 80mm",
                          desc: "Web HTML",
                          icon: ScrollText,
                          width: "80mm",
                        },
                        {
                          id: "thermal_58",
                          label: "Thermal 58mm",
                          desc: "Web HTML",
                          icon: ScrollText,
                          width: "58mm",
                        },
                        {
                          id: "raw_escpos_80",
                          label: "Raw 80mm",
                          desc: "ESC/POS Native",
                          icon: Printer,
                          width: "80mm",
                        },
                        {
                          id: "raw_escpos_58",
                          label: "Raw 58mm",
                          desc: "ESC/POS Native",
                          icon: Printer,
                          width: "58mm",
                        },
                        {
                          id: "a4_professional",
                          label: "Business A4",
                          desc: "Premium Invoice",
                          icon: FileText,
                          width: "210mm",
                        },
                        {
                          id: "a4_basic",
                          label: "Flatbed A4",
                          desc: "Standard Layout",
                          icon: FileText,
                          width: "210mm",
                        },
                      ].map((tpl) => {
                        const isActive = formData.invoiceTemplate === tpl.id;
                        return (
                          <div
                            key={tpl.id}
                            onClick={() => {
                              updateField("invoiceTemplate", tpl.id);
                              updateField("paperWidth", tpl.width);
                            }}
                            className={cn(
                              "relative cursor-pointer rounded-xl border p-4 transition-all outline-none group/card",
                              isActive
                                ? "border-emerald-600 bg-emerald-50/20 dark:bg-emerald-500/10 shadow-sm ring-1 ring-emerald-600/30"
                                : "border-slate-200/60 dark:border-[#2a2b2e]/60 bg-white/50 dark:bg-[#141518]/50 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-white dark:hover:bg-[#1a1b1e] shadow-sm",
                            )}
                          >
                            {isActive && (
                              <div className="absolute top-3 right-3 p-0.5 rounded-full bg-emerald-600 text-white shadow-sm">
                                <CheckCircle2 className="w-2.5 h-2.5" />
                              </div>
                            )}
                            <tpl.icon
                              className={cn(
                                "w-5 h-5 mb-3 transition-colors",
                                isActive
                                  ? "text-emerald-600 dark:text-emerald-400"
                                  : "text-slate-400 dark:text-slate-500 group-hover/card:text-emerald-500",
                              )}
                            />
                            <h4
                              className={cn(
                                "font-bold text-[13px] tracking-tight",
                                isActive
                                  ? "text-slate-900 dark:text-white"
                                  : "text-slate-700 dark:text-slate-200",
                              )}
                            >
                              {tpl.label}
                            </h4>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-1 leading-tight">
                              {tpl.desc}
                            </p>
                          </div>
                        );
                      })}
                    </div>

                    <div className="grid md:grid-cols-2 gap-6 pt-6 border-t border-slate-100 dark:border-[#2a2b2e]/60">
                      <div className="space-y-1.5">
                        <Label className="text-[11px] font-bold text-slate-900 dark:text-slate-300">
                          Display Scale (Font)
                        </Label>
                        <Select
                          value={formData.fontSize}
                          onValueChange={(v) => updateField("fontSize", v)}
                        >
                          <SelectTrigger className="h-10 border-slate-200/60 dark:border-[#2a2b2e]/60 bg-white/50 dark:bg-[#141518]/50 rounded-lg text-sm font-bold shadow-sm hover:bg-white dark:hover:bg-[#1a1b1e] transition-all">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent className="rounded-lg">
                            <SelectItem
                              value="xsmall"
                              className="font-bold text-xs"
                            >
                              X-Small (Compact)
                            </SelectItem>
                            <SelectItem
                              value="small"
                              className="font-bold text-xs"
                            >
                              Small (Condensed)
                            </SelectItem>
                            <SelectItem
                              value="medium"
                              className="font-bold text-xs"
                            >
                              Medium (Standard)
                            </SelectItem>
                            <SelectItem
                              value="large"
                              className="font-bold text-xs"
                            >
                              Large (High Vis)
                            </SelectItem>
                            <SelectItem
                              value="xlarge"
                              className="font-bold text-xs"
                            >
                              X-Large (Display)
                            </SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-1.5">
                        <Label className="text-[11px] font-bold text-slate-900 dark:text-slate-300">
                          Raw ESC/POS Printer Model
                        </Label>
                        <Select
                          value={formData.printerModel}
                          onValueChange={(v) => updateField("printerModel", v)}
                        >
                          <SelectTrigger className="h-10 border-slate-200/60 dark:border-[#2a2b2e]/60 bg-white/50 dark:bg-[#141518]/50 rounded-lg text-sm font-bold shadow-sm hover:bg-white dark:hover:bg-[#1a1b1e] transition-all">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent className="rounded-lg">
                            <SelectItem
                              value="xprinter"
                              className="font-bold text-xs"
                            >
                              Generic / XPrinter
                            </SelectItem>
                            <SelectItem
                              value="sam4s"
                              className="font-bold text-xs"
                            >
                              SAM4S Strict Alignment
                            </SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="flex flex-col justify-end xl:col-span-2">
                        <div className="p-3 rounded-xl border border-slate-100 dark:border-[#2a2b2e]/60 bg-slate-50/50 dark:bg-[#141518]/30">
                          <ToggleRow
                            label="Show Business Logo"
                            desc="Render corporate identifier automatically"
                            checked={formData.showLogo}
                            onCheckedChange={(c) => updateField("showLogo", c)}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Bento Box 2: Messaging & Information */}
                <div className="relative overflow-hidden rounded-2xl border border-[#e1e3e5] dark:border-[#2a2b2e] bg-white dark:bg-[#1a1b1e] shadow-xs hover:shadow-sm transition-all group">
                  <div className="absolute inset-0 bg-gradient-to-tr from-indigo-500/5 via-blue-500/5 to-cyan-500/5 opacity-0 group-hover:opacity-100 transition-opacity" />
                  <div className="relative z-10 p-6 border-b border-[#e1e3e5] dark:border-[#2a2b2e] flex items-start gap-4">
                    <div className="h-10 w-10 shrink-0 flex items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                      <AlignLeft className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 tracking-tight">
                        Messaging & Information
                      </h3>
                      <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                        Customize terminal headers and footer disclosure
                        statements
                      </p>
                    </div>
                  </div>

                  <div className="relative z-10 p-6 space-y-5">
                    <ToggleRow
                      label="Enable QR Code Display"
                      desc="Display the localized or ZATCA-compliant QR code"
                      checked={formData.showQrCode ?? true}
                      onCheckedChange={(c) => updateField("showQrCode", c)}
                    />
                    <ToggleRow
                      label="Invoice Builder Customer Selection"
                      desc="Show customer panel when building direct invoices"
                      checked={formData.showInvoiceCustomer ?? true}
                      onCheckedChange={(c) =>
                        updateField("showInvoiceCustomer", c)
                      }
                    />

                    <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-[#2a2b2e]/60">
                      <ToggleRow
                        label="Enable Custom Header"
                        desc="Render a localized title at the top of every receipt"
                        checked={formData.showHeader}
                        onCheckedChange={(c) => updateField("showHeader", c)}
                      />
                      {formData.showHeader && (
                        <div className="pl-4 ml-2 border-l-2 border-indigo-100 dark:border-indigo-500/20 animate-in fade-in slide-in-from-left-2">
                          <Label className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
                            Header Custom Title
                          </Label>
                          <Input
                            value={formData.headerText}
                            onChange={(e) =>
                              updateField("headerText", e.target.value)
                            }
                            className="mt-1 h-10 border-slate-200/60 dark:border-[#2a2b2e]/60 bg-white/50 dark:bg-[#141518]/50 rounded-lg text-sm font-bold shadow-sm focus-visible:ring-indigo-500"
                            placeholder="E.g. TAX INVOICE"
                          />
                        </div>
                      )}
                    </div>

                    <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-[#2a2b2e]/60">
                      <ToggleRow
                        label="Enable Footer Disclaimer"
                        desc="Render a custom message at the bottom of the receipt"
                        checked={formData.showFooter}
                        onCheckedChange={(c) => updateField("showFooter", c)}
                      />
                      {formData.showFooter && (
                        <div className="pl-4 ml-2 border-l-2 border-indigo-100 dark:border-indigo-500/20 animate-in fade-in slide-in-from-left-2">
                          <Label className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
                            Footer Disclaimer / Thank You
                          </Label>
                          <textarea
                            value={formData.footerText}
                            onChange={(e) =>
                              updateField("footerText", e.target.value)
                            }
                            className="mt-1 w-full min-h-[60px] p-3 border-slate-200/60 dark:border-[#2a2b2e]/60 bg-white/50 dark:bg-[#141518]/50 rounded-lg text-sm font-medium shadow-sm outline-none focus:ring-1 focus:ring-indigo-500 transition-all font-sans"
                            placeholder="E.g. Thank you for your business!"
                          />
                        </div>
                      )}
                    </div>

                    <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-[#2a2b2e]/60">
                      <ToggleRow
                        label="Enable Return Policy"
                        desc="Display store refund rules explicitly"
                        checked={formData.showRefundPolicy}
                        onCheckedChange={(c) =>
                          updateField("showRefundPolicy", c)
                        }
                      />
                      {formData.showRefundPolicy && (
                        <div className="pl-4 ml-2 border-l-2 border-rose-100 dark:border-rose-500/20 animate-in fade-in slide-in-from-left-2">
                          <Label className="text-[11px] font-bold text-rose-600 dark:text-rose-400">
                            Refund & Return Rules
                          </Label>
                          <textarea
                            value={formData.refundPolicy}
                            onChange={(e) =>
                              updateField("refundPolicy", e.target.value)
                            }
                            className="mt-1 w-full min-h-[80px] p-3 border-slate-200/60 dark:border-[#2a2b2e]/60 bg-rose-50/10 dark:bg-rose-500/5 rounded-lg text-sm font-medium shadow-sm outline-none focus:ring-1 focus:ring-rose-500 transition-all font-sans"
                            placeholder="E.g. Returns accepted within 7 days with original receipt..."
                          />
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Bento Box 3: Transaction Metadata */}
                <div className="relative overflow-hidden rounded-2xl border border-[#e1e3e5] dark:border-[#2a2b2e] bg-white dark:bg-[#1a1b1e] shadow-xs hover:shadow-sm transition-all group">
                  <div className="absolute inset-0 bg-gradient-to-bl from-violet-500/5 via-fuchsia-500/5 to-pink-500/5 opacity-0 group-hover:opacity-100 transition-opacity" />
                  <div className="relative z-10 p-6 border-b border-[#e1e3e5] dark:border-[#2a2b2e] flex items-start gap-4">
                    <div className="h-10 w-10 shrink-0 flex items-center justify-center rounded-xl bg-violet-500/10 text-violet-600 dark:text-violet-400">
                      <Fingerprint className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 tracking-tight">
                        Transaction Metadata
                      </h3>
                      <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                        Toggle structural fields for detailed terminal
                        traceability
                      </p>
                    </div>
                  </div>

                  <div className="relative z-10 p-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-1 bg-slate-50/50 dark:bg-[#141518]/30 p-2 rounded-xl border border-slate-100 dark:border-[#2a2b2e]/60 shadow-inner">
                      <ToggleRow
                        label="Date & Time"
                        desc="Official transaction timestamps"
                        checked={formData.showDateTime}
                        onCheckedChange={(c) => updateField("showDateTime", c)}
                      />
                      <ToggleRow
                        label="User ID"
                        desc="Active cashier attribution"
                        checked={formData.showUser}
                        onCheckedChange={(c) => updateField("showUser", c)}
                      />
                      <ToggleRow
                        label="Customer Info"
                        desc="Registered buyer identification"
                        checked={formData.showCustomer}
                        onCheckedChange={(c) => updateField("showCustomer", c)}
                      />
                      <ToggleRow
                        label="Sales Category"
                        desc="Wholesale vs Retail identifier"
                        checked={formData.showSalesType}
                        onCheckedChange={(c) => updateField("showSalesType", c)}
                      />
                      <ToggleRow
                        label="Tax Breakdown"
                        desc="Render fiscal tax identifiers"
                        checked={formData.showTax}
                        onCheckedChange={(c) => updateField("showTax", c)}
                      />
                      <ToggleRow
                        label="Discount Details"
                        desc="Line item and total adjustments"
                        checked={formData.showDiscount}
                        onCheckedChange={(c) => updateField("showDiscount", c)}
                      />
                      <ToggleRow
                        label="Show MRP Savings"
                        desc="Amount customer saved via MRP"
                        checked={formData.showMrpSavings ?? true}
                        onCheckedChange={(c) =>
                          updateField("showMrpSavings", c)
                        }
                      />
                      <ToggleRow
                        label="Print Barcode"
                        desc="Render scannable code for returns"
                        checked={formData.showBarcode ?? true}
                        onCheckedChange={(c) => updateField("showBarcode", c)}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Live Preview Panel */}
              <div className="xl:col-span-6 relative">
                <div className="sticky top-6">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <div className="p-1 rounded-md bg-amber-500/10 text-amber-600">
                        <Eye className="w-3.5 h-3.5" />
                      </div>
                      <h4 className="text-[11px] font-medium text-slate-500 ">
                        Live Terminal Preview
                      </h4>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="text-[10px] font-medium text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">
                        Draft Profile
                      </div>
                      <div className="flex items-center border rounded-md overflow-hidden bg-white dark:bg-[#1a1b1e] border-slate-200 dark:border-[#2a2b2e]">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-[10px] font-bold gap-1.5 border-r rounded-none hover:bg-emerald-50 dark:hover:bg-emerald-500/10 hover:text-emerald-600"
                          onClick={() => handleTestPrint()}
                        >
                          <Printer className="w-3 h-3" />
                          Test Print
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 w-7 p-0 rounded-none hover:bg-slate-100 dark:hover:bg-slate-800"
                          onClick={() => setIsPreviewMaximized(true)}
                        >
                          <Fullscreen className="w-3.5 h-3.5 text-slate-500" />
                        </Button>
                      </div>
                    </div>
                  </div>

                  <Dialog
                    open={isPreviewMaximized}
                    onOpenChange={setIsPreviewMaximized}
                  >
                    <DialogContent className="max-w-[90vw] w-[1000px] h-[90vh] p-0 bg-slate-100 dark:bg-[#141518] border-none overflow-hidden flex flex-col">
                      <DialogHeader className="p-4 bg-white dark:bg-[#1a1b1e] border-b shrink-0">
                        <DialogTitle className="text-sm font-bold flex items-center gap-2">
                          <FileText className="w-4 h-4 text-emerald-600" />
                          Full Scale Document Preview
                        </DialogTitle>
                        <DialogDescription className="text-[11px]">
                          Reviewing{" "}
                          {formData.invoiceTemplate === "a4_professional"
                            ? "Professional A4 Invoice"
                            : "Standard Receipt"}{" "}
                          layout at 1:1 scale
                        </DialogDescription>
                      </DialogHeader>
                      <div className="flex-1 overflow-auto p-4 md:p-8 flex justify-center bg-slate-200/50 dark:bg-[#1a1b1e]/50">
                        <div className="bg-white shadow-2xl h-fit">
                          {formData.invoiceTemplate === "a4_professional" ? (
                            <InvoiceA4Template
                              sale={mockSale}
                              settings={formData}
                              business={businessData}
                            />
                          ) : (
                            <ReceiptTemplate
                              sale={mockSale}
                              settings={formData}
                              business={businessData}
                            />
                          )}
                        </div>
                      </div>
                    </DialogContent>
                  </Dialog>

                  <div className="w-full h-[600px] bg-slate-200/50 dark:bg-[#141518]/40 rounded-3xl border border-slate-200/50 dark:border-[#2a2b2e]/50 overflow-hidden relative group">
                    <div className="absolute inset-0 overflow-y-auto p-8 scrollbar-hide">
                      {/* The "Paper" container */}
                      <div
                        ref={printRef}
                        className="bg-white text-black shadow-2xl mx-auto origin-top transition-all duration-500 rounded-sm"
                        style={{
                          width:
                            formData.paperWidth === "210mm" ? "100%" : "240px",
                        }}
                      >
                        {formData.invoiceTemplate === "a4_professional" ? (
                          <InvoiceA4Template
                            sale={mockSale}
                            settings={formData}
                            business={businessData}
                          />
                        ) : (
                          <ReceiptTemplate
                            sale={mockSale}
                            settings={formData}
                            business={businessData}
                          />
                        )}
                      </div>
                    </div>

                    {/* Texture Overlay */}
                    <div className="absolute inset-0 pointer-events-none border-12 border-slate-200/20 dark:border-slate-950/20 rounded-3xl"></div>
                  </div>

                  <div className="mt-4 p-4 rounded-md bg-emerald-500/5 border border-emerald-500/10 flex items-center gap-3">
                    <div className="p-1.5 rounded-md bg-emerald-500/10 text-emerald-600">
                      <RotateCcw className="w-3.5 h-3.5" />
                    </div>
                    <p className="text-[11px] text-emerald-800/60 dark:text-emerald-400/60 font-medium ">
                      Changes above will propagate to the preview canvas in
                      real-time.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </TabsContent>

        {/* TAB 3: HARDWARE CONTROL CENTER */}
        {/* TAB 3: HARDWARE CONTROL CENTER */}
        <TabsContent
          value="printer"
          className="mt-0 outline-none animate-in fade-in-0 duration-300"
        >
          <div className="space-y-12">
            {/* STAGE 1: System Connection */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 px-1">
                <div className="w-5 h-5 rounded-full bg-emerald-100 dark:bg-emerald-500/20 text-emerald-600 flex items-center justify-center text-[10px] font-bold">
                  1
                </div>
                <h3 className="text-[13px] font-semibold text-slate-800 dark:text-slate-200">
                  System Connection
                </h3>
              </div>
              <Card
                className={cn(
                  "border transition-all duration-500",
                  isHardwareReady
                    ? "border-emerald-500/20 bg-emerald-500/5"
                    : "border-amber-500/20 bg-amber-500/5",
                )}
              >
                <CardContent className="p-3 sm:px-4">
                  <div className="flex flex-col md:flex-row items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div
                        className={cn(
                          "p-2 rounded-xl shadow-lg transition-all",
                          isHardwareReady
                            ? "bg-emerald-600 text-white shadow-emerald-500/20"
                            : "bg-amber-500 text-white shadow-amber-500/20",
                        )}
                      >
                        {isConnecting ? (
                          <Loader2 className="w-5 h-5 animate-spin" />
                        ) : (
                          <Monitor className="w-5 h-5" />
                        )}
                      </div>
                      <div className="space-y-0.5 flex flex-col justify-center">
                        <h3 className="text-[13px] font-bold text-slate-900 dark:text-white uppercase tracking-tight leading-none mb-1">
                          Hardware Service:{" "}
                          {isHardwareReady ? "Operational" : "Disconnected"}
                        </h3>
                        <p className="text-[11px] text-slate-500 font-medium leading-none">
                          {isHardwareReady
                            ? "Linked to local hardware via QZ Tray WebSocket bridge"
                            : "QZ Tray not detected. Ensure the desktop application is running."}
                        </p>
                      </div>
                    </div>
                    {!isHardwareReady && (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={isConnecting}
                        className="h-8 px-4 border-amber-500/30 text-amber-600 dark:text-amber-500 bg-transparent hover:bg-amber-500/10 text-xs font-medium transition-all disabled:opacity-60"
                        onClick={handleRetryHardware}
                      >
                        {isConnecting ? (
                          <Loader2 className="w-3.5 h-3.5 mr-2 animate-spin" />
                        ) : (
                          <RotateCcw className="w-3.5 h-3.5 mr-2" />
                        )}
                        {isConnecting ? "Connecting..." : "Retry Connection"}
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* STAGE 2: Preparation & Setup Guide */}
            {!isHardwareReady && (
              <div className="space-y-4">
                <div className="flex items-center gap-2 px-1">
                  <div className="w-5 h-5 rounded-full bg-emerald-100 dark:bg-emerald-500/20 text-emerald-600 flex items-center justify-center text-[10px] font-bold">
                    2
                  </div>
                  <h3 className="text-[13px] font-semibold text-slate-800 dark:text-slate-200">
                    Preparation & Setup Guide
                  </h3>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="flex flex-col gap-3 p-4 rounded-2xl bg-slate-50/50 dark:bg-[#141518]/20 border border-slate-100 dark:border-[#2a2b2e]/50">
                    <div className="p-2 w-fit rounded-md bg-emerald-500/10 text-emerald-600 font-bold text-[10px] uppercase">
                      Step 01
                    </div>
                    <div className="space-y-1">
                      <h5 className="text-[13px] font-medium text-slate-900 dark:text-white">
                        Install QZ Tray
                      </h5>
                      <p className="text-[11px] text-slate-500 leading-relaxed font-medium">
                        Download and install QZ Tray from{" "}
                        <a
                          href="https://qz.io/download/"
                          target="_blank"
                          className="text-emerald-600 underline"
                          rel="noopener"
                        >
                          qz.io
                        </a>
                        . This is required for silent printing.
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col gap-3 p-4 rounded-2xl bg-slate-50/50 dark:bg-[#141518]/20 border border-slate-100 dark:border-[#2a2b2e]/50">
                    <div className="p-2 w-fit rounded-md bg-emerald-500/10 text-emerald-600 font-bold text-[10px] uppercase">
                      Step 02
                    </div>
                    <div className="space-y-1">
                      <h5 className="text-[13px] font-medium text-slate-900 dark:text-white">
                        Select System Printer
                      </h5>
                      <p className="text-[11px] text-slate-500 leading-relaxed font-medium">
                        Select your thermal printer from the dropdown menu
                        below. System will remember this for sales.
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col gap-3 p-4 rounded-2xl bg-amber-500/5 border border-amber-500/10">
                    <div className="p-2 w-fit rounded-md bg-amber-500/10 text-amber-600">
                      <ShieldCheck className="w-4 h-4" />
                    </div>
                    <div className="space-y-1">
                      <h5 className="text-[13px] font-medium text-amber-900 dark:text-amber-400">
                        Security Certificate
                      </h5>
                      <p className="text-[11px] text-amber-800/60 dark:text-amber-400/60 leading-relaxed font-medium">
                        First time printing, QZ Tray asks for permission. Click
                        **"Always Allow"** to prevent pop-ups.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* STAGE 3: Device Configuration */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 px-1">
                <div className="w-5 h-5 rounded-full bg-emerald-100 dark:bg-emerald-500/20 text-emerald-600 flex items-center justify-center text-[10px] font-bold">
                  {isHardwareReady ? "2" : "3"}
                </div>
                <h3 className="text-[13px] font-semibold text-slate-800 dark:text-slate-200">
                  Device Configuration
                </h3>
              </div>
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                <div className="xl:col-span-8 space-y-6">
                  <Card className="bg-white dark:bg-[#1a1b1e] border-slate-200 dark:border-[#2a2b2e] shadow-none rounded-md overflow-hidden">
                    <CardContent className="p-6">
                      <SectionHeader
                        icon={Printer}
                        title="Primary Receipt Printer"
                        description="Select and calibrate your physical thermal printer for silent checkout"
                      />

                      <div className="space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div className="space-y-1.5">
                            <Label className="text-[12px] font-medium text-slate-600 dark:text-slate-400 px-1">
                              Selected Device
                            </Label>
                            <Select
                              value={selectedPrinter || ""}
                              onValueChange={pickPrinter}
                              disabled={!isHardwareReady}
                            >
                              <SelectTrigger className="h-10 bg-slate-50/50 dark:bg-[#141518]/30 border-slate-200 dark:border-[#2a2b2e] text-[13px] font-medium shadow-none">
                                <SelectValue
                                  placeholder={
                                    isHardwareReady
                                      ? "Select a printer..."
                                      : "Waiting for service..."
                                  }
                                />
                              </SelectTrigger>
                              <SelectContent className="max-h-60">
                                {systemPrinters.length > 0 ? (
                                  systemPrinters.map((p) => (
                                    <SelectItem
                                      key={p}
                                      value={p}
                                      className="text-[13px] font-medium"
                                    >
                                      {p}
                                    </SelectItem>
                                  ))
                                ) : (
                                  <div className="p-4 text-center text-[12px] text-slate-500">
                                    No printers detected on this computer
                                  </div>
                                )}
                              </SelectContent>
                            </Select>
                          </div>

                          <div className="space-y-1.5">
                            <Label className="text-[12px] font-medium text-slate-600 dark:text-slate-400 px-1">
                              Device Identifier
                            </Label>
                            <div className="h-10 px-3 flex items-center bg-slate-50/50 dark:bg-[#141518]/30 rounded-md border border-dashed border-slate-200 dark:border-[#2a2b2e]">
                              <span className="text-[13px] font-mono font-medium text-slate-900 dark:text-slate-100">
                                {selectedPrinter || "UNBOUND"}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="pt-6 border-t border-slate-100 dark:border-[#2a2b2e]/50">
                          <SectionHeader
                            icon={Settings2}
                            title="Auto-Peripheral Actions"
                            description="Configure automatic structural triggers for physical hardware"
                          />
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-1">
                            <ToggleRow
                              label="Auto-Print Settlement"
                              desc="Trigger printer immediately after payment"
                              checked={formData.autoPrint}
                              onCheckedChange={(c) =>
                                updateField("autoPrint", c)
                              }
                            />
                            <ToggleRow
                              label="Kick Drawer Basis"
                              desc="Trigger cash drawer RJ11 pulse on sale"
                              checked={formData.openCashDrawer}
                              onCheckedChange={(c) =>
                                updateField("openCashDrawer", c)
                              }
                            />
                            <ToggleRow
                              label="Auto-Advance Feed"
                              desc="Perform paper feed after document cut"
                              checked={formData.autoFeed}
                              onCheckedChange={(c) =>
                                updateField("autoFeed", c)
                              }
                            />
                            <ToggleRow
                              label="Silent Receipt Basis"
                              desc="Skip system print dialog (Experimental)"
                              checked={formData.silentPrint}
                              onCheckedChange={(c) =>
                                updateField("silentPrint", c)
                              }
                            />
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  <Card className="bg-white dark:bg-[#1a1b1e] border-slate-200 dark:border-[#2a2b2e] shadow-none rounded-md overflow-hidden">
                    <CardContent className="p-6">
                      <SectionHeader
                        icon={Fullscreen}
                        title="Digital Weight Scale"
                        description="Connect an RS232/USB scale to automatically read item weights"
                      />

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-4">
                          <div className="space-y-1.5">
                            <Label className="text-[12px] font-medium text-slate-600 dark:text-slate-400 px-1">
                              Scale COM Port
                            </Label>
                            <Select
                              value={selectedScalePort || ""}
                              onValueChange={pickScalePort}
                              disabled={!isHardwareReady}
                            >
                              <SelectTrigger className="h-10 bg-slate-50/50 dark:bg-[#141518]/30 border-slate-200 dark:border-[#2a2b2e] text-[13px] font-medium shadow-none">
                                <SelectValue placeholder="Select COM port..." />
                              </SelectTrigger>
                              <SelectContent>
                                {serialPorts.length > 0 ? (
                                  serialPorts.map((port) => (
                                    <SelectItem
                                      key={port}
                                      value={port}
                                      className="text-[13px] font-medium"
                                    >
                                      {port}
                                    </SelectItem>
                                  ))
                                ) : (
                                  <div className="p-4 text-center text-[12px] text-slate-500">
                                    No COM ports detected
                                  </div>
                                )}
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="flex gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-10 flex-1 bg-white dark:bg-[#1a1b1e] border-slate-200 dark:border-[#2a2b2e] text-[12px] font-medium shadow-sm hover:bg-slate-50 dark:hover:bg-slate-800/50 disabled:opacity-100 disabled:pointer-events-auto disabled:cursor-not-allowed disabled:bg-slate-50 dark:disabled:bg-slate-900/50"
                              onClick={startScaleListening}
                              disabled={!selectedScalePort}
                            >
                              <Activity className="w-3.5 h-3.5 mr-2 text-emerald-600" />
                              Start Listening
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-10 flex-1 bg-white dark:bg-[#1a1b1e] border-slate-200 dark:border-[#2a2b2e] text-[12px] font-medium shadow-sm hover:bg-slate-50 dark:hover:bg-slate-800/50 disabled:opacity-100 disabled:pointer-events-auto disabled:cursor-not-allowed disabled:bg-slate-50 dark:disabled:bg-slate-900/50"
                              onClick={stopScaleListening}
                              disabled={!selectedScalePort}
                            >
                              <RotateCcw className="w-3.5 h-3.5 mr-2 text-red-500" />
                              Stop
                            </Button>
                          </div>
                        </div>

                        <div className="space-y-1.5 flex flex-col">
                          <Label className="text-[12px] font-medium text-slate-600 dark:text-slate-400 px-1">
                            Live Weight Reading
                          </Label>
                          <div className="flex-1 flex flex-col justify-center items-center bg-slate-50 dark:bg-[#1a1b1e]/60 rounded-xl border border-slate-200/80 dark:border-[#2a2b2e] shadow-inner min-h-[92px]">
                            <span
                              className={cn(
                                "text-3xl font-mono font-medium transition-all",
                                currentWeight > 0
                                  ? "text-emerald-600 dark:text-emerald-500"
                                  : "text-slate-800 dark:text-slate-200",
                              )}
                            >
                              {currentWeight.toFixed(3)}
                            </span>
                            <span className="text-[10px] font-medium text-slate-500 mt-1 uppercase tracking-wider">
                              Kilograms (KG)
                            </span>
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  <Card className="bg-white dark:bg-[#1a1b1e] border-slate-200 dark:border-[#2a2b2e] shadow-none rounded-md overflow-hidden">
                    <CardContent className="p-6">
                      <SectionHeader
                        icon={LayoutGrid}
                        title="Customer Pole Display"
                        description="Synchronize real-time cart totals to a physical VFD display"
                      />

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <Label className="text-[12px] font-medium text-slate-600 dark:text-slate-400 px-1">
                            Display COM Port
                          </Label>
                          <Select
                            value={selectedDisplayPort || ""}
                            onValueChange={pickDisplayPort}
                            disabled={!isHardwareReady}
                          >
                            <SelectTrigger className="h-10 bg-slate-50/50 dark:bg-[#141518]/30 border-slate-200 dark:border-[#2a2b2e] text-[13px] font-medium shadow-none">
                              <SelectValue placeholder="Select COM port..." />
                            </SelectTrigger>
                            <SelectContent>
                              {serialPorts.length > 0 ? (
                                serialPorts.map((port) => (
                                  <SelectItem
                                    key={port}
                                    value={port}
                                    className="text-[13px] font-medium"
                                  >
                                    {port}
                                  </SelectItem>
                                ))
                              ) : (
                                <div className="p-4 text-center text-[12px] text-slate-500">
                                  No COM ports detected
                                </div>
                              )}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="flex items-end">
                          <Button
                            variant="outline"
                            className="h-10 w-full border-dashed border-slate-200 dark:border-[#2a2b2e] text-[12px] font-medium hover:bg-emerald-50/50 dark:hover:bg-emerald-500/5 transition-all shadow-none disabled:opacity-100 disabled:pointer-events-auto disabled:cursor-not-allowed disabled:bg-slate-50 dark:disabled:bg-slate-900/50"
                            onClick={async () => {
                              toast.loading("Sending test message...");
                              await updateDisplay(
                                BRAND.name.toUpperCase(),
                                "READY TO SERVE",
                              );
                              toast.dismiss();
                              toast.success("Message sent to pole display");
                            }}
                            disabled={!selectedDisplayPort}
                          >
                            <Monitor className="w-3.5 h-3.5 mr-2 text-blue-600" />
                            Test Welcome Message
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {/* STAGE 4: Hardware Diagnostics */}
                <div className="xl:col-span-4 space-y-4">
                  <div className="flex items-center gap-2 mb-2 px-1">
                    <div className="w-5 h-5 rounded-full bg-emerald-100 dark:bg-emerald-500/20 text-emerald-600 flex items-center justify-center text-[10px] font-bold">
                      {isHardwareReady ? "3" : "4"}
                    </div>
                    <h4 className="text-[12px] font-medium text-slate-600 dark:text-slate-400">
                      Hardware Diagnostics
                    </h4>
                  </div>

                  <Button
                    onClick={async () => {
                      const html = printRef.current.innerHTML;
                      toast.loading("Sending test print pulse...");
                      const success = await printReceipt(html);
                      if (success)
                        toast.success("Test receipt printed successfully");
                    }}
                    disabled={!isHardwareReady || !selectedPrinter}
                    variant="outline"
                    className="w-full h-[52px] bg-white dark:bg-[#1a1b1e] border border-slate-200/80 dark:border-[#2a2b2e] hover:bg-slate-50 dark:hover:bg-slate-800/50 text-slate-700 dark:text-slate-300 rounded-xl flex items-center justify-between px-4 transition-all shadow-sm group disabled:opacity-100 disabled:pointer-events-auto disabled:cursor-not-allowed disabled:bg-slate-50 dark:disabled:bg-slate-900/50"
                  >
                    <div className="flex items-center gap-3">
                      <Printer className="w-4 h-4 text-slate-500 group-hover:text-emerald-600 transition-colors" />
                      <div className="text-left flex flex-col justify-center">
                        <span className="block text-[13px] font-medium text-slate-700 dark:text-slate-300 group-hover:text-emerald-600 transition-colors">
                          Print Test Page
                        </span>
                        <span className="block text-[11px] text-slate-500 font-medium mt-0.5">
                          Verify alignment & contrast
                        </span>
                      </div>
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-emerald-600 transition-colors" />
                  </Button>

                  <Button
                    onClick={async () => {
                      toast.loading("Sending drawer kick signal...");
                      await openDrawer();
                      toast.success("Cash drawer signal verified");
                    }}
                    disabled={!isHardwareReady || !selectedPrinter}
                    variant="outline"
                    className="w-full h-[52px] bg-white dark:bg-[#1a1b1e] border border-slate-200/80 dark:border-[#2a2b2e] hover:bg-slate-50 dark:hover:bg-slate-800/50 text-slate-700 dark:text-slate-300 rounded-xl flex items-center justify-between px-4 transition-all shadow-sm group disabled:opacity-100 disabled:pointer-events-auto disabled:cursor-not-allowed disabled:bg-slate-50 dark:disabled:bg-slate-900/50"
                  >
                    <div className="flex items-center gap-3">
                      <Zap className="w-4 h-4 text-slate-500 group-hover:text-amber-600 transition-colors" />
                      <div className="text-left flex flex-col justify-center">
                        <span className="block text-[13px] font-medium text-slate-700 dark:text-slate-300 group-hover:text-amber-600 transition-colors">
                          Pulse Cash Drawer
                        </span>
                        <span className="block text-[11px] text-slate-500 font-medium mt-0.5">
                          Test physical RJ11 trigger
                        </span>
                      </div>
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-amber-600 transition-colors" />
                  </Button>

                  <div className="mt-4 p-5 bg-slate-50 dark:bg-[#1a1b1e]/60 rounded-2xl border border-slate-100 dark:border-[#2a2b2e] relative overflow-hidden">
                    <div className="absolute top-0 right-0 p-3 opacity-5">
                      <ShieldCheck className="w-16 h-16 text-emerald-600" />
                    </div>
                    <h5 className="text-[12px] font-medium text-emerald-600 dark:text-emerald-500 mb-1.5">
                      Security: Hardware Locked
                    </h5>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed font-medium">
                      Hardware signals are encrypted and transmitted locally. No
                      data leaves your workstation during peripheral
                      communication.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </TabsContent>

        {/* TAB 4: PAYMENT PROTOCOL */}
        <TabsContent
          value="payments"
          className="mt-0 space-y-6 outline-none animate-in fade-in-0 duration-300"
        >
          {tier === "Essential" ? (
            <div className="py-12">
              <Card className="border-amber-200 bg-amber-50/20 overflow-hidden max-w-2xl mx-auto">
                <div className="h-1 bg-amber-500 w-full" />
                <CardContent className="p-5 flex flex-col items-center text-center space-y-3">
                  <div className="p-2 bg-amber-100 rounded-full">
                    <Lock className="w-5 h-5 text-amber-600" />
                  </div>
                  <div className="space-y-1">
                    <h2 className="text-base font-bold text-slate-900 leading-tight">
                      Settlement Protocol Restricted
                    </h2>
                    <p className="text-[11px] text-slate-500 max-w-sm mx-auto leading-relaxed">
                      Your organization is on the{" "}
                      <span className="font-bold text-amber-700 underline decoration-amber-300">
                        Essential Plan
                      </span>
                      . Advanced payment methodologies (QR, Wallets, Transfers)
                      are premium features.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-xl pt-1">
                    <div className="p-3 bg-white border border-slate-100 rounded-lg shadow-sm flex items-start gap-2 text-left">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                      <div>
                        <div className="text-[11px] font-bold text-slate-900 leading-none">
                          Professional
                        </div>
                        <p className="text-[9px] text-slate-400 mt-1 leading-tight">
                          Enable digital transfers and cheque settlements.
                        </p>
                      </div>
                    </div>
                    <div className="p-3 bg-white border border-slate-100 rounded-lg shadow-sm flex items-start gap-2 text-left">
                      <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 shrink-0 mt-0.5" />
                      <div>
                        <div className="text-[11px] font-bold text-slate-900 leading-none">
                          Enterprise
                        </div>
                        <p className="text-[9px] text-slate-400 mt-1 leading-tight">
                          Dynamic QR payments and digital wallet integration.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="pt-2">
                    <Button
                      size="sm"
                      className="h-8 px-5 bg-amber-600 hover:bg-amber-700 text-white shadow-md shadow-amber-600/10 text-[10px] font-bold"
                      onClick={() => router.push("/settings?tab=subscription")}
                    >
                      <ArrowUpCircle className="w-3.5 h-3.5 mr-2" /> Upgrade
                      Plan
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          ) : (
            <>
              <Card className="bg-white dark:bg-[#1a1b1e] border-slate-200 dark:border-[#2a2b2e] shadow-none rounded-md overflow-hidden">
                <CardContent className="p-6">
                  <SectionHeader
                    icon={ShieldCheck}
                    title="Active Settlement Protocols"
                    description="Configure sanctioned payment methodologies available at the workstation checkout"
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
                    {AVAILABLE_PAYMENTS.map((payment) => {
                      const isSelected = (
                        formData.activePaymentMethods || []
                      ).includes(payment.id);
                      return (
                        <div
                          key={payment.id}
                          onClick={() => togglePayment(payment.id)}
                          className={cn(
                            "relative flex items-start gap-4 p-4 rounded-md border transition-all cursor-pointer select-none outline-none",
                            isSelected
                              ? "border-emerald-600 bg-emerald-50/10 dark:bg-emerald-500/5 shadow-sm ring-1 ring-emerald-600/20"
                              : "border-slate-100 dark:border-[#2a2b2e] bg-white dark:bg-[#1a1b1e] hover:border-slate-200 dark:hover:border-slate-700 hover:bg-slate-50/50 dark:hover:bg-slate-800/40",
                          )}
                        >
                          <div
                            className={cn(
                              "h-10 w-10 shrink-0 rounded-md flex items-center justify-center transition-all shadow-sm",
                              isSelected
                                ? "bg-emerald-600 text-white"
                                : "bg-slate-50 dark:bg-slate-800 text-slate-400 dark:text-slate-500",
                            )}
                          >
                            <payment.icon className="w-5 h-5" />
                          </div>
                          <div className="flex-1 min-w-0 pt-0.5">
                            <div className="flex items-center justify-between">
                              <h4
                                className={cn(
                                  "font-medium text-[12px] leading-none",
                                  isSelected
                                    ? "text-slate-900 dark:text-white"
                                    : "text-slate-600 dark:text-slate-400",
                                )}
                              >
                                {payment.label}
                              </h4>
                              {isSelected && (
                                <div className="p-0.5 rounded-full bg-emerald-600 text-white shadow-sm">
                                  <CheckCircle2 className="w-2.5 h-2.5" />
                                </div>
                              )}
                            </div>
                            <p className="text-[10px] text-slate-400 dark:text-slate-500 font-medium mt-1.5 leading-none ">
                              {payment.desc}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="pt-6 border-t border-slate-50 dark:border-[#2a2b2e]/50 flex flex-col sm:flex-row items-center gap-4">
                    <div className="flex items-center gap-2 shrink-0">
                      <div className="p-1 rounded-md bg-slate-100 dark:bg-slate-800">
                        <Settings2 className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                      </div>
                      <Label className="text-[12px] font-medium text-slate-600 dark:text-slate-300 ">
                        Default Logical Basis:
                      </Label>
                    </div>
                    <Select
                      value={formData.defaultPaymentMethod}
                      onValueChange={(v) =>
                        updateField("defaultPaymentMethod", v)
                      }
                    >
                      <SelectTrigger className="w-full sm:w-[260px] h-9 bg-white dark:bg-[#1a1b1e] border-slate-200 dark:border-[#2a2b2e] rounded-md text-[13px] font-medium text-slate-900 dark:text-white transition-all shadow-none">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="rounded-md border-slate-200 dark:border-[#2a2b2e] bg-white dark:bg-[#1a1b1e]">
                        {AVAILABLE_PAYMENTS.filter((p) =>
                          (formData.activePaymentMethods || []).includes(p.id),
                        ).map((p) => (
                          <SelectItem
                            key={p.id}
                            value={p.id}
                            className="text-xs font-medium"
                          >
                            {p.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </CardContent>
              </Card>
            </>
          )}

          {/* ── EXCHANGE POLICY ─────────────────────────────────────────────
              Deliberately OUTSIDE the Essential-plan gate above: exchanges are
              a returns workflow, not a premium tender type, so every shop can
              run the counter and tune its own rules. */}
          <Card className="bg-white dark:bg-[#1a1b1e] border-slate-200 dark:border-[#2a2b2e] shadow-none rounded-md overflow-hidden">
            <CardContent className="p-6">
              <SectionHeader
                icon={Repeat}
                title="Exchange Counter"
                description="Rules the return screen enforces when goods are handed back against an exchange slip"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
                <div className="sm:col-span-2">
                  <ToggleRow
                    label="Enable Exchanges"
                    desc="Offer Refund / Exchange at the return counter and allow slip redemption at checkout"
                    checked={formData.exchangeEnabled !== false}
                    onCheckedChange={(c) => updateField("exchangeEnabled", c)}
                  />
                </div>

                <div className="space-y-2">
                  <Label className="text-[11px] font-bold text-slate-900 dark:text-slate-200">
                    Exchange Window (Days)
                  </Label>
                  <Input
                    type="number"
                    min="0"
                    value={formData.exchangeWindowDays ?? 14}
                    onChange={(e) =>
                      updateField("exchangeWindowDays", parseInt(e.target.value, 10) || 0)
                    }
                    disabled={formData.exchangeEnabled === false}
                    className="h-11 rounded-lg bg-white/50 dark:bg-[#141518]/50 text-sm font-bold"
                  />
                  <p className="text-[10px] text-slate-400 dark:text-slate-500">
                    Days from the bill date. 0 = no limit.
                  </p>
                </div>

                <div className="space-y-2">
                  <Label className="text-[11px] font-bold text-slate-900 dark:text-slate-200">
                    Slip Validity (Days)
                  </Label>
                  <Input
                    type="number"
                    min="0"
                    value={formData.exchangeSlipExpiryDays ?? 30}
                    onChange={(e) =>
                      updateField("exchangeSlipExpiryDays", parseInt(e.target.value, 10) || 0)
                    }
                    disabled={formData.exchangeEnabled === false}
                    className="h-11 rounded-lg bg-white/50 dark:bg-[#141518]/50 text-sm font-bold"
                  />
                  <p className="text-[10px] text-slate-400 dark:text-slate-500">
                    How long the issued slip can be redeemed. 0 = never expires.
                  </p>
                </div>
              </div>

              <div className="bg-slate-50/50 dark:bg-[#141518]/30 p-1 rounded-xl border border-slate-100 dark:border-[#2a2b2e]/60">
                <ToggleRow
                  label="Require Tag / Label Intact"
                  desc="Cashier must confirm the tag is still attached on every returned line"
                  checked={formData.exchangeRequireTags !== false}
                  onCheckedChange={(c) => updateField("exchangeRequireTags", c)}
                />
              </div>

              <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-4 leading-relaxed">
                Slips are redeemable at any branch of this shop and may be part-used;
                any remainder stays on the slip until it expires.
              </p>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 5: CUSTOMER DISPLAY */}
        <TabsContent
          value="display"
          className="mt-0 outline-none animate-in fade-in-0 duration-300"
        >
          <Card className="bg-white dark:bg-[#1a1b1e] border-slate-200 dark:border-[#2a2b2e] shadow-none rounded-md overflow-hidden">
            <CardContent className="p-6">
              <SectionHeader
                icon={Monitor}
                title="Customer Facing Display"
                description="Customize exactly what the customer sees on the secondary display"
              />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="space-y-4">
                  <h4 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-2">
                    Display Layout
                  </h4>
                  <ToggleRow
                    label="Show Checkout Panel"
                    desc="Display the live cart and itemized receipt"
                    checked={formData.cd_show_checkout ?? true}
                    onCheckedChange={(c) => updateField("cd_show_checkout", c)}
                  />
                  <ToggleRow
                    label="Show Payment QR"
                    desc="Show the dynamic QR code during payment"
                    checked={formData.cd_show_qr ?? true}
                    onCheckedChange={(c) => updateField("cd_show_qr", c)}
                  />
                  <ToggleRow
                    label="Show Date & Time"
                    desc="Display the live digital clock"
                    checked={formData.cd_show_time ?? true}
                    onCheckedChange={(c) => updateField("cd_show_time", c)}
                  />
                  <ToggleRow
                    label="Show Business Name"
                    desc="Display your brand header on the display"
                    checked={formData.cd_show_business ?? true}
                    onCheckedChange={(c) => updateField("cd_show_business", c)}
                  />
                </div>

                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-slate-500 uppercase tracking-widest">
                      Custom Media (Promos)
                    </h4>
                    <span className="text-[10px] font-bold text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full">
                      {cdMediaArray.length} Items Configured
                    </span>
                  </div>

                  <div className="space-y-4 pt-1">
                    {/* Image Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                      {cdMediaArray.map((url, idx) => (
                        <div
                          key={idx}
                          className="relative group aspect-video rounded-xl overflow-hidden border border-slate-200 dark:border-[#2a2b2e] bg-slate-50 dark:bg-[#1a1b1e]/50 shadow-sm"
                        >
                          <img
                            src={url}
                            alt={`Promo ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute inset-0 bg-slate-900/60 opacity-0 group-hover:opacity-100 transition-all flex items-center justify-center backdrop-blur-[2px]">
                            <Button
                              onClick={() => handleRemoveMedia(idx)}
                              variant="destructive"
                              size="sm"
                              className="h-7 text-[10px] px-3 max-w-[80%] font-bold shadow-xl scale-90 group-hover:scale-100 transition-transform"
                            >
                              Remove
                            </Button>
                          </div>
                        </div>
                      ))}

                      {/* Upload Button Block */}
                      <label
                        htmlFor="media-upload-web"
                        className={cn(
                          "relative aspect-video rounded-xl overflow-hidden border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-emerald-500 dark:hover:border-emerald-500 hover:bg-emerald-50 dark:hover:bg-emerald-500/10 transition-all cursor-pointer flex flex-col items-center justify-center gap-2 group shadow-sm bg-slate-50/50 dark:bg-[#1a1b1e]/20",
                          isUploadingMedia && "opacity-50 pointer-events-none",
                        )}
                      >
                        <input
                          type="file"
                          id="media-upload-web"
                          className="hidden"
                          accept="image/*,video/*"
                          multiple
                          onChange={handleMediaUpload}
                          disabled={isUploadingMedia}
                        />
                        {isUploadingMedia ? (
                          <Loader2 className="w-5 h-5 animate-spin text-emerald-500" />
                        ) : (
                          <div className="size-8 rounded-full bg-emerald-100 dark:bg-emerald-500/20 flex items-center justify-center group-hover:scale-110 transition-transform duration-300 shadow-sm border border-emerald-200 dark:border-emerald-500/30">
                            <Upload className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                          </div>
                        )}
                        <span className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                          {isUploadingMedia ? "Uploading..." : "Upload Media"}
                        </span>
                      </label>
                    </div>

                    <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium leading-relaxed bg-slate-50 dark:bg-[#1a1b1e]/50 p-2.5 rounded-lg border border-slate-100 dark:border-[#2a2b2e]">
                      Files supported: JPEG, PNG, WEBP, MP4. (Max 5MB each).
                      Adding custom media overrides the default placeholder
                      promos.
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Floating Action Hub */}
      <div className="fixed bottom-6 right-6 md:right-10 z-50 animate-in fade-in slide-in-from-bottom-6 duration-500">
        <div className="flex items-center gap-3 p-1.5 rounded-2xl bg-white/60 dark:bg-[#1a1b1e]/60 backdrop-blur-xl border border-white/20 dark:border-[#2a2b2e]/50 shadow-[0_20px_50px_rgba(0,0,0,0.15)] dark:shadow-[0_20px_50px_rgba(0,0,0,0.3)]">
          <Button
            onClick={handleSave}
            disabled={isSaving || !hasPermission(PERMISSIONS.SETTINGS_POS)}
            className="h-10 px-6 bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-sm gap-2 active:scale-95 transition-all shadow-sm rounded-xl"
          >
            {isSaving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            Save Configuration
          </Button>

          <div className="h-8 w-px bg-slate-200 dark:bg-slate-700/50 mx-1" />

          <Button
            variant="ghost"
            size="icon"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            className="h-10 w-10 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all"
          >
            <RotateCcw className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
