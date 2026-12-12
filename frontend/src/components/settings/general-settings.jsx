"use client";

import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import axios from "axios";

import { useSettingsStore } from "@/store/useSettingsStore";
import { useTranslation } from "@/hooks/useTranslation";
import { useSettings } from "@/app/hooks/swr/useSettings";
import { toast } from "sonner";
import { useTheme } from "next-themes";
import { useEffect, useState, useMemo, useCallback } from "react";
import {
  Globe,
  Palette,
  Hash,
  Save,
  CreditCard,
  Search,
  Check,
  Plus,
  Trash2,
  Loader2,
  Calendar,
  Clock,
  DollarSign,
  Activity,
  Settings2,
  Sparkles,
  Command,
  ShoppingBag,
  FileText,
  Users,
  MapPin,
  Monitor,
  Package,
  ChevronRight,
  ChevronDown,
  Languages,
  Coins,
  ArrowRight,
  Sun,
  Moon,
  Laptop,
  UserCheck,
  Brain,
  Gift,
  Zap,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";

// --- CONSTANTS: Time Zones & Currencies ---
const DEFAULT_TIMEZONES = [
  "Etc/UTC", "Pacific/Midway", "Pacific/Honolulu", "America/Anchorage",
  "America/Los_Angeles", "America/Denver", "America/Chicago", "America/New_York",
  "America/Sao_Paulo", "Europe/London", "Europe/Paris", "Europe/Berlin",
  "Europe/Moscow", "Africa/Cairo", "Africa/Johannesburg", "Asia/Dubai",
  "Asia/Riyadh", "Asia/Amman", "Asia/Beirut", "Asia/Damascus", "Asia/Baghdad", "Asia/Qatar",
  "Asia/Karachi", "Asia/Kolkata", "Asia/Bangkok", "Asia/Shanghai",
  "Asia/Tokyo", "Australia/Sydney", "Pacific/Auckland"
];

const TIMEZONES = typeof Intl !== 'undefined' && Intl.supportedValuesOf 
  ? Intl.supportedValuesOf('timeZone') 
  : DEFAULT_TIMEZONES;

const CURRENCIES = [
  { code: "USD", symbol: "$", name: "US Dollar" },
  { code: "EUR", symbol: "€", name: "Euro" },
  { code: "GBP", symbol: "£", name: "British Pound" },
  { code: "INR", symbol: "₹", name: "Indian Rupee" },
  { code: "LKR", symbol: "Rs", name: "Sri Lankan Rupee" },
  { code: "JPY", symbol: "¥", name: "Japanese Yen" },
  { code: "QAR", symbol: "QR", name: "Qatari Riyal" },
  { code: "SAR", symbol: "SR", name: "Saudi Riyal" },
];

import { usePermission } from "@/hooks/use-permission";
import { PERMISSIONS } from "@/lib/permissions";

const LiveTime = ({ tz, showSeconds = false }) => {
  const [time, setTime] = useState("");
  useEffect(() => {
    let formatter;
    try {
      formatter = new Intl.DateTimeFormat('en-US', {
        timeZone: tz,
        hour: 'numeric',
        minute: 'numeric',
        ...(showSeconds ? { second: 'numeric' } : {}),
        hour12: true
      });
    } catch (e) {
      return;
    }
    const update = () => setTime(formatter.format(new Date()));
    update();
    const interval = setInterval(update, showSeconds ? 1000 : 60000);
    return () => clearInterval(interval);
  }, [tz, showSeconds]);
  return <>{time}</>;
};

const TimezoneOffset = ({ tz }) => {
  const offset = useMemo(() => {
    try {
      return new Intl.DateTimeFormat('en-US', {
        timeZone: tz,
        timeZoneName: 'shortOffset'
      }).format(new Date()).split(', ')[1] || 'GMT';
    } catch (e) {
      return "GMT";
    }
  }, [tz]);
  return <>{offset}</>;
};

export function GeneralSettings() {
  const { hasPermission } = usePermission();
  const { useModularSettings, updateModularSettings, useGlobalSettings } =
    useSettings();
  const { data: response, isLoading } = useModularSettings("general");
  const { data: loyaltyResponse, isLoading: isLoyaltyLoading } =
    useModularSettings("loyalty");
  const { data: globalData } = useGlobalSettings();
  const { setTheme } = useTheme();
  const { setGlobalSettings } = useSettingsStore();
  const { t } = useTranslation();

  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();

  const { data: session } = useSession();
  const isSuperAdmin = session?.user?.roles?.includes("Super Admin");
  const [ledgerAccounts, setLedgerAccounts] = useState([]);
  const [activeTab, setActiveTab] = useState(
    searchParams.get("config") || "localization",
  );
  const [searchTerm, setSearchTerm] = useState("");
  const [isTimezoneOpen, setIsTimezoneOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isApplyingThreshold, setIsApplyingThreshold] = useState(false);
  const [isCreatingLedger, setIsCreatingLedger] = useState(false);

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

  const [settings, setSettings] = useState({
    localization: {
      currency: "LKR",
      timeZone: "Asia/Kolkata",
      dateFormat: "ymd",
      timeFormat: "12",
      language: "en",
    },
    finance: {
      fyStart: "jan",
      precision: "2",
      currencyPos: "before",
      taxRate: "8",
    },
    interface: {
      theme: "system",
      color: "blue",
      fontSize: 14,
      sidebar: "fixed",
    },
    modules: {
      inventory: true,
      pos: true,
      accounting: true,
      hrm: false,
      crm: false,
    },
    prefixes: {
      sale: "INV",
      purchase: "PO",
      estimate: "EST",
      customer: "CUS",
      supplier: "SUP",
      employee: "EMP",
    },
    inventory: {
      default_low_stock_threshold: 10,
    },
    bankAccounts: [],
    force_onboarding: false,
    personal_onboarding_enabled: true,
    loyalty: {
      points_per_currency: 1,
      redemption_rate: 0.01,
      min_redemption_points: 0,
    },
  });

  useEffect(() => {
    const fetchOnboarding = async () => {
      if (!session?.accessToken) return;
      try {
        const res = await axios.get(
          `${process.env.NEXT_PUBLIC_API_BASE_URL}/organizations/onboarding`,
          {
            headers: { Authorization: `Bearer ${session.accessToken}` },
          },
        );
        if (res.data.status === "success") {
          setSettings((prev) => ({
            ...prev,
            force_onboarding: res.data.data.force_onboarding,
          }));
        }
      } catch (err) {
        console.error("Failed to fetch onboarding policy", err);
      }
    };

    if (response?.data) {
      setSettings((prev) => ({
        ...prev,
        ...response.data,
        prefixes: response.data.prefixes || prev.prefixes,
        inventory: { ...prev.inventory, ...(response.data.inventory || {}) },
        bankAccounts: response.data.bankAccounts || prev.bankAccounts,
        personal_onboarding_enabled:
          localStorage.getItem("onboarding_disabled") === "false",
      }));
      fetchOnboarding();
    }
  }, [response, session?.accessToken, session?.user?.id]);

  useEffect(() => {
    if (loyaltyResponse?.data) {
      setSettings((prev) => ({
        ...prev,
        loyalty: {
          ...prev.loyalty,
          ...loyaltyResponse.data,
        },
      }));
    }
  }, [loyaltyResponse]);

  const updateSetting = (section, key, value) => {
    setSettings((prev) => ({
      ...prev,
      [section]: { ...prev[section], [key]: value },
    }));

    // Instant Feedback: Language
    if (section === "localization" && key === "language") {
      setGlobalSettings({ language: value });
    }

    // Instant Feedback: Personal Onboarding
    if (key === "personal_onboarding_enabled") {
      localStorage.setItem("onboarding_disabled", value ? "false" : "true");
    }

    // Instant Feedback: Theme
    if (section === "interface" && key === "theme") {
      setTheme(value);
    }

    // Instant Feedback: Font Size
    if (section === "interface" && key === "fontSize") {
      document.documentElement.style.fontSize = `${value}px`;
    }
  };

  const handleSave = async () => {
    if (!hasPermission(PERMISSIONS.SETTINGS_GENERAL)) {
      toast.error("You do not have permission to modify general settings");
      return;
    }
    setIsSaving(true);

    // Save General Settings
    const result = await updateModularSettings("general", {
      localization: settings.localization,
      finance: settings.finance,
      interface: settings.interface,
      modules: settings.modules,
      prefixes: settings.prefixes,
      inventory: settings.inventory,
      bankAccounts: settings.bankAccounts,
    });

    // Save Loyalty Settings if active or enabled
    if (globalData?.data?.business?.loyalty_enabled) {
      await updateModularSettings("loyalty", settings.loyalty);
    }

    // Also save onboarding policy
    try {
      await axios.post(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/organizations/onboarding/policy`,
        { force_onboarding: settings.force_onboarding },
        { headers: { Authorization: `Bearer ${session.accessToken}` } },
      );
    } catch (err) {
      console.error("Failed to update onboarding policy", err);
    }

    if (result.success) {
      // Save personal preference to localStorage
      localStorage.setItem(
        "onboarding_disabled",
        settings.personal_onboarding_enabled ? "false" : "true",
      );
      toast.success("General settings saved successfully");
    } else {
      toast.error(result.error || "Failed to save settings");
    }
    setIsSaving(false);
  };

  const handleApplyThresholdToAll = async () => {
    if (!hasPermission(PERMISSIONS.SETTINGS_GENERAL)) {
      toast.error("You do not have permission to modify inventory settings");
      return;
    }
    const raw = settings.inventory?.default_low_stock_threshold;
    const threshold = parseFloat(raw);
    if (!Number.isFinite(threshold) || threshold < 0) {
      toast.error("Enter a valid threshold (0 or more) first, then Save");
      return;
    }
    if (
      !window.confirm(
        `Overwrite EVERY product's low-stock threshold with ${threshold}? This cannot be undone.`
      )
    ) {
      return;
    }
    setIsApplyingThreshold(true);
    try {
      const res = await axios.post(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/products/apply-global-threshold`,
        { threshold },
        { headers: { Authorization: `Bearer ${session.accessToken}` } },
      );
      if (res.data?.status === "success") {
        toast.success(
          res.data.message || `Applied threshold to ${res.data.data?.updated ?? 0} variant(s)`
        );
      } else {
        toast.error(res.data?.message || "Bulk apply failed");
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "Bulk apply failed");
    }
    setIsApplyingThreshold(false);
  };

  const filteredTimezones = useMemo(() => {
    let term = searchTerm.toLowerCase().replace(/\s/g, '');
    if (term.includes('srilanka')) term = 'colombo';
    
    return TIMEZONES.filter((tz) =>
      tz.toLowerCase().replace(/_/g, '').includes(term),
    );
  }, [searchTerm]);

  const fetchLedgerAccounts = useCallback(async () => {
    if (!session?.accessToken) return;
    try {
      const response = await axios.get(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/accounts`,
        {
          headers: { Authorization: `Bearer ${session.accessToken}` },
        },
      );
      setLedgerAccounts(response.data.data || []);
    } catch (error) {
      console.error("Failed to fetch ledger accounts:", error);
    }
  }, [session?.accessToken]);

  useEffect(() => {
    if (activeTab === "localization") {
      fetchLedgerAccounts();
    }
  }, [activeTab, fetchLedgerAccounts]);

  const generateNextAccountCode = () => {
    const assetAccounts = ledgerAccounts.filter((acc) => acc.type === "asset");
    const codes = assetAccounts
      .map((acc) => parseInt(acc.code))
      .filter((c) => !isNaN(c));
    const nextCode = codes.length > 0 ? Math.max(...codes) + 1 : 1010;
    return nextCode.toString();
  };

  if (isLoading)
    return (
      <div className="flex flex-col items-center justify-center p-12 gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-emerald-500/50" />
        <p className="text-sm font-medium text-muted-foreground">
          Fetching workspace config...
        </p>
      </div>
    );

  return (
    <div className="space-y-6">
      <Tabs
        defaultValue="localization"
        value={activeTab}
        onValueChange={handleTabChange}
        className="w-full"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-100 dark:border-[#2a2b2e]">
          <TabsList className="bg-transparent h-auto p-0 flex gap-8 justify-start rounded-none">
            {[
              {
                id: "localization",
                label: t("settings.localization"),
                icon: Globe,
              },
              {
                id: "interface",
                label: t("settings.look_feel"),
                icon: Palette,
              },
              { id: "prefixes", label: t("settings.prefixes"), icon: Hash },
              { id: "inventory", label: "Inventory", icon: Package },
            ]
              .filter(Boolean)
              .map((tab) => (
                <TabsTrigger
                  key={tab.id}
                  value={tab.id}
                  className="flex items-center gap-2 rounded-none bg-transparent data-[state=active]:bg-transparent data-[state=active]:text-emerald-600 dark:data-[state=active]:text-emerald-500 data-[state=active]:border-b-2 data-[state=active]:border-emerald-600 dark:data-[state=active]:border-emerald-500 data-[state=active]:shadow-none font-semibold text-sm h-12 px-0 transition-all border-b-2 border-transparent text-muted-foreground hover:text-foreground"
                >
                  <tab.icon className="w-4 h-4 transition-colors" />
                  {tab.label}
                </TabsTrigger>
              ))}
          </TabsList>

          <Button
            onClick={handleSave}
            disabled={isSaving || !hasPermission(PERMISSIONS.SETTINGS_GENERAL)}
            className="bg-emerald-600 hover:bg-emerald-700 text-white h-9 px-5 rounded-md font-semibold text-xs transition-all active:scale-95 gap-2 mb-2 sm:mb-0"
          >
            {isSaving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            {isSaving ? t("common.saving") : t("common.save")}
          </Button>
        </div>

        {/* 1. REGION & FINANCE */}
        <TabsContent
          value="localization"
          className="mt-6 space-y-6 outline-none animate-in fade-in slide-in-from-bottom-2"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Bento Box 1: Operational Basis */}
            <div className="relative overflow-hidden rounded-2xl border border-[#e1e3e5] dark:border-[#2a2b2e] bg-white dark:bg-[#1a1b1e] shadow-xs transition-all">
              
              <div className="p-6 border-b border-[#e1e3e5] dark:border-[#2a2b2e] flex items-start gap-4">
                <div className="h-10 w-10 flex-shrink-0 flex items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                  <Globe className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 tracking-tight">
                    {t("settings.operational_basis") || "Operational Basis"}
                  </h3>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                    {t("settings.language_time_formats") || "Language, Time & Formats"}
                  </p>
                </div>
              </div>
              
              <div className="p-6 space-y-5 relative z-10">
                <div className="space-y-2">
                  <Label className="text-[11px] font-bold text-slate-900 dark:text-slate-300">
                    {t("settings.language") || "System Language"}
                  </Label>
                  <Select
                    value={settings.localization.language}
                    onValueChange={(v) =>
                      updateSetting("localization", "language", v)
                    }
                  >
                    <SelectTrigger className="h-11 border-slate-200/60 dark:border-[#2a2b2e]/60 bg-white/50 dark:bg-[#141518]/50 rounded-lg font-medium text-sm text-foreground focus:ring-emerald-500/20 shadow-sm transition-all hover:bg-white dark:hover:bg-[#1a1b1e]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="rounded-lg">
                      <SelectItem value="en">English (US)</SelectItem>
                      <SelectItem value="ta">Tamil (தமிழ்)</SelectItem>
                      <SelectItem value="ar">Arabic (العربية)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label className="text-[11px] font-bold text-slate-900 dark:text-slate-300">
                    {t("settings.timezone") || "System Time Zone"}
                  </Label>
                  <Dialog open={isTimezoneOpen} onOpenChange={setIsTimezoneOpen}>
                    <DialogTrigger asChild>
                      <Button
                        variant="outline"
                        className="w-full justify-between h-11 px-3 border-slate-200/60 dark:border-[#2a2b2e]/60 bg-white/50 dark:bg-[#141518]/50 rounded-lg font-medium text-sm text-foreground hover:bg-white dark:hover:bg-[#1a1b1e] transition-all shadow-sm flex items-center group"
                      >
                        <div className="flex items-center gap-2 truncate">
                          <span className="truncate">{settings.localization.timeZone}</span>
                          <span className="text-[10px] text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/10 px-1.5 py-0.5 rounded font-bold tabular-nums whitespace-nowrap shadow-sm">
                            <LiveTime tz={settings.localization.timeZone} showSeconds={true} />
                          </span>
                        </div>
                        <Search className="w-4 h-4 text-slate-400 group-hover:text-emerald-500 shrink-0 transition-colors" />
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="rounded-2xl border-slate-200 dark:border-[#2a2b2e] bg-white dark:bg-[#141518] shadow-2xl p-0 overflow-hidden max-w-md">
                      <DialogHeader className="p-6 pb-0">
                        <DialogTitle className="text-lg font-bold text-slate-900 dark:text-white">
                          Time Zone Basis
                        </DialogTitle>
                        <DialogDescription className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1">
                          Search the global registry
                        </DialogDescription>
                      </DialogHeader>
                      <div className="p-6 pt-4">
                        <div className="relative group">
                          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 group-focus-within:text-emerald-500 transition-colors" />
                          <Input
                            placeholder="Search timezones..."
                            className="h-11 pl-11 rounded-lg border-slate-200 dark:border-[#2a2b2e] bg-slate-50 dark:bg-[#1a1b1e] text-sm font-medium focus-visible:ring-emerald-500"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                          />
                        </div>
                        <ScrollArea className="h-80 mt-4 rounded-lg border border-slate-100 dark:border-[#2a2b2e] p-2 bg-slate-50/50 dark:bg-[#1a1b1e]/50">
                          {filteredTimezones.map((tz) => (
                            <div
                              key={tz}
                              className={cn(
                                "p-3 hover:bg-white dark:hover:bg-slate-950 cursor-pointer rounded-lg transition-all flex flex-col gap-1 border border-transparent shadow-sm mb-1",
                                settings.localization.timeZone === tz 
                                  ? "bg-emerald-50/80 dark:bg-emerald-500/10 border-emerald-200/50 dark:border-emerald-500/20 shadow-none" 
                                  : "hover:border-slate-200/50 dark:hover:border-slate-800"
                              )}
                              onClick={() => {
                                updateSetting("localization", "timeZone", tz);
                                setIsTimezoneOpen(false);
                              }}
                            >
                              <div className="flex justify-between items-center">
                                <div className="flex items-center gap-2">
                                  <span className={cn("text-sm font-bold", settings.localization.timeZone === tz ? "text-emerald-700 dark:text-emerald-400" : "text-slate-700 dark:text-slate-200")}>
                                    {tz.replace(/_/g, ' ')}
                                  </span>
                                  <span className="text-[10px] font-medium text-slate-400 dark:text-slate-500 tabular-nums">
                                    (<TimezoneOffset tz={tz} />)
                                  </span>
                                </div>
                                {settings.localization.timeZone === tz && <Check className="w-5 h-5 text-emerald-600 dark:text-emerald-500 drop-shadow-sm" />}
                              </div>
                              <div className={cn("text-[11px] font-bold tabular-nums tracking-tight", settings.localization.timeZone === tz ? "text-emerald-600/80 dark:text-emerald-400/80" : "text-slate-500 dark:text-slate-400")}>
                                <LiveTime tz={tz} showSeconds={false} />
                              </div>
                            </div>
                          ))}
                        </ScrollArea>
                      </div>
                    </DialogContent>
                  </Dialog>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className="text-[11px] font-bold text-slate-900 dark:text-slate-300">
                      {t("settings.date_format") || "Date Format"}
                    </Label>
                    <Select
                      value={settings.localization.dateFormat}
                      onValueChange={(v) =>
                        updateSetting("localization", "dateFormat", v)
                      }
                    >
                      <SelectTrigger className="h-11 border-slate-200/60 dark:border-[#2a2b2e]/60 bg-white/50 dark:bg-[#141518]/50 rounded-lg font-medium text-sm text-foreground shadow-sm transition-all hover:bg-white dark:hover:bg-[#1a1b1e]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="rounded-lg">
                        <SelectItem value="dmy">DD/MM/YYYY</SelectItem>
                        <SelectItem value="mdy">MM/DD/YYYY</SelectItem>
                        <SelectItem value="ymd">YYYY/MM/DD</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-[11px] font-bold text-slate-900 dark:text-slate-300">
                      {t("settings.time_format") || "Time Format"}
                    </Label>
                    <Select
                      value={settings.localization.timeFormat}
                      onValueChange={(v) =>
                        updateSetting("localization", "timeFormat", v)
                      }
                    >
                      <SelectTrigger className="h-11 border-slate-200/60 dark:border-[#2a2b2e]/60 bg-white/50 dark:bg-[#141518]/50 rounded-lg font-medium text-sm text-foreground shadow-sm transition-all hover:bg-white dark:hover:bg-[#1a1b1e]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="rounded-lg">
                        <SelectItem value="12">12 Hour (AM/PM)</SelectItem>
                        <SelectItem value="24">24 Hour (ISO)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
            </div>

            {/* Bento Box 2: Fiscal Nexus */}
            <div className="relative overflow-hidden rounded-2xl border border-[#e1e3e5] dark:border-[#2a2b2e] bg-white dark:bg-[#1a1b1e] shadow-xs transition-all">
              
              <div className="p-6 border-b border-[#e1e3e5] dark:border-[#2a2b2e] flex items-start gap-4">
                <div className="h-10 w-10 flex-shrink-0 flex items-center justify-center rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-500">
                  <Coins className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 tracking-tight">
                    {t("settings.fiscal_nexus") || "Fiscal Nexus"}
                  </h3>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                    {t("settings.currency_tax_protocols") || "Currency & Tax Protocols"}
                  </p>
                </div>
              </div>

              <div className="p-6 space-y-5 relative z-10">
                <div className="space-y-2">
                  <Label className="text-[11px] font-bold text-slate-900 dark:text-slate-300">
                    {t("settings.trading_currency") || "Trading Currency"}
                  </Label>
                  <Select
                    value={settings.localization.currency}
                    onValueChange={(v) =>
                      updateSetting("localization", "currency", v)
                    }
                  >
                    <SelectTrigger className="h-11 border-slate-200/60 dark:border-[#2a2b2e]/60 bg-white/50 dark:bg-[#141518]/50 rounded-lg font-medium text-sm text-foreground shadow-sm transition-all hover:bg-white dark:hover:bg-[#1a1b1e]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="rounded-lg">
                      {CURRENCIES.map((c) => (
                        <SelectItem key={c.code} value={c.code}>
                          {c.code} — {c.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className="text-[11px] font-bold text-slate-900 dark:text-slate-300">
                      {t("settings.placement") || "Placement"}
                    </Label>
                    <Select
                      value={settings.finance.currencyPos}
                      onValueChange={(v) =>
                        updateSetting("finance", "currencyPos", v)
                      }
                    >
                      <SelectTrigger className="h-11 border-slate-200/60 dark:border-[#2a2b2e]/60 bg-white/50 dark:bg-[#141518]/50 rounded-lg font-medium text-sm text-foreground shadow-sm transition-all hover:bg-white dark:hover:bg-[#1a1b1e]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="rounded-lg">
                        <SelectItem value="before">Leading ($XXX)</SelectItem>
                        <SelectItem value="after">Trailing (XXX$)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-[11px] font-bold text-slate-900 dark:text-slate-300">
                      {t("settings.fy_start") || "FY Start"}
                    </Label>
                    <Select
                      value={settings.finance.fyStart}
                      onValueChange={(v) =>
                        updateSetting("finance", "fyStart", v)
                      }
                    >
                      <SelectTrigger className="h-11 border-slate-200/60 dark:border-[#2a2b2e]/60 bg-white/50 dark:bg-[#141518]/50 rounded-lg font-medium text-sm text-foreground shadow-sm transition-all hover:bg-white dark:hover:bg-[#1a1b1e]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="rounded-lg">
                        <SelectItem value="jan">January 01</SelectItem>
                        <SelectItem value="apr">April 01</SelectItem>
                        <SelectItem value="jul">July 01</SelectItem>
                        <SelectItem value="oct">October 01</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="pt-5 border-t border-slate-100 dark:border-[#2a2b2e]/60 space-y-5">
                  <div className="flex items-center justify-between">
                    <div className="space-y-1">
                      <Label className="text-sm font-semibold text-slate-900 dark:text-slate-200 leading-none">
                        {t("settings.tax_calculation") || "Tax Calculation"}
                      </Label>
                      <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        {t("settings.apply_global_tax") || "Apply global tax to all sales"}
                      </p>
                    </div>
                    <Switch
                      checked={settings.finance.enableTax !== false}
                      onCheckedChange={(c) =>
                        updateSetting("finance", "enableTax", c)
                      }
                      className="data-[state=checked]:bg-amber-500 shadow-sm"
                    />
                  </div>
                  {settings.finance.enableTax !== false && (
                    <div className="space-y-2 animate-in slide-in-from-top-2 fade-in">
                      <Label className="text-[11px] font-bold text-slate-900 dark:text-slate-300">
                        Global Tax Rate (%)
                      </Label>
                      <Input
                        type="number"
                        className="h-11 border-slate-200/60 dark:border-[#2a2b2e]/60 bg-white/50 dark:bg-[#141518]/50 font-medium text-sm text-foreground focus-visible:ring-amber-500 shadow-sm transition-all rounded-lg"
                        value={settings.finance.taxRate}
                        onChange={(e) =>
                          updateSetting("finance", "taxRate", e.target.value)
                        }
                        placeholder="e.g. 8"
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* THE "REFERENCE" TOGGLE BOX */}
            <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-6 p-6 bg-slate-50/60 dark:bg-[#141518]/70 border border-[#e1e3e5] dark:border-[#2a2b2e] rounded-xl shadow-xs">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div
                    className={cn(
                      "h-10 w-10 rounded-lg flex items-center justify-center transition-all shrink-0",
                      settings.personal_onboarding_enabled
                        ? "bg-emerald-600 text-white"
                        : "bg-slate-200 text-slate-400 dark:bg-slate-800",
                    )}
                  >
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div className="flex flex-col">
                    <span className="text-[13px] font-medium text-slate-900 dark:text-white  ">
                      Personal Guidance
                    </span>
                    <p className="text-[10px] text-slate-400 font-medium mt-0.5">
                      Interactive tour for this session
                    </p>
                  </div>
                </div>
                <Switch
                  checked={settings.personal_onboarding_enabled}
                  onCheckedChange={(v) => {
                    updateSetting("personal", "personal_onboarding_enabled", v);
                    setSettings((prev) => ({
                      ...prev,
                      personal_onboarding_enabled: v,
                    }));
                  }}
                  className="data-[state=checked]:bg-emerald-600"
                />
              </div>

              {isSuperAdmin && (
                <div className="flex items-center justify-between md:pl-6 md:border-l border-slate-200 dark:border-[#2a2b2e]">
                  <div className="flex items-center gap-4">
                    <div
                      className={cn(
                        "h-10 w-10 rounded-lg flex items-center justify-center transition-all shrink-0",
                        settings.force_onboarding
                          ? "bg-emerald-600 text-white"
                          : "bg-slate-200 text-slate-400 dark:bg-slate-800",
                      )}
                    >
                      <Monitor className="w-5 h-5" />
                    </div>
                    <div className="flex flex-col">
                      <div className="flex items-center gap-2">
                        <span className="text-[13px] font-medium text-slate-900 dark:text-white  ">
                          Global Force
                        </span>
                        <Badge className="text-[9px] h-4 px-1.5 bg-emerald-500 text-white border-none font-medium ">
                          Admin
                        </Badge>
                      </div>
                      <p className="text-[10px] text-slate-400 font-medium mt-0.5">
                        Override all system members
                      </p>
                    </div>
                  </div>
                  <Switch
                    checked={settings.force_onboarding}
                    onCheckedChange={(v) =>
                      setSettings((prev) => ({ ...prev, force_onboarding: v }))
                    }
                    className="data-[state=checked]:bg-emerald-600"
                  />
                </div>
              )}
            </div>
          </div>

          <Card className="border-slate-200 dark:border-[#2a2b2e] shadow-sm rounded-lg overflow-hidden bg-card">
            <CardHeader className="py-3 px-6 border-b border-slate-50 dark:border-[#2a2b2e]/50 bg-gray-50/50 dark:bg-[#1a1b1e]/50 flex flex-row items-center justify-between space-y-0">
              <div className="flex items-center gap-3">
                <CreditCard className="h-4 w-4 text-emerald-600" />
                <div>
                  <CardTitle className="text-sm font-medium text-foreground  ">
                    {t("settings.bank_payment_accounts") || "Bank & Payment Accounts"}
                  </CardTitle>
                  <CardDescription className="text-[10px] font-medium text-slate-400 mt-0.5  ">
                    {t("settings.financial_settlements") || "Financial settlements registry"}
                  </CardDescription>
                </div>
              </div>
              <Dialog>
                <DialogTrigger asChild>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 px-3 border-emerald-600/20 text-emerald-600 hover:bg-emerald-50 transition-all font-medium text-[11px] gap-1.5  "
                  >
                    <Plus className="w-3.5 h-3.5" /> {t("settings.register_account") || "Register Account"}
                  </Button>
                </DialogTrigger>
                <DialogContent className="rounded-xl border-slate-200 dark:border-[#2a2b2e] bg-white dark:bg-[#141518] shadow-2xl p-0 overflow-hidden max-w-md">
                  <DialogHeader className="p-6 pb-0">
                    <DialogTitle className="text-base font-medium text-foreground  ">
                      {t("settings.register_new_account") || "Register New Account"}
                    </DialogTitle>
                    <DialogDescription className="text-[10px] font-medium   text-slate-400 mt-1">
                      {t("settings.automatic_link_ledger") || "Automatic link to financial ledger"}
                    </DialogDescription>
                  </DialogHeader>
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const formData = new FormData(e.currentTarget);
                      const name = formData.get("name");
                      const accountNo = formData.get("accountNo");
                      const currency = formData.get("currency");

                      setIsCreatingLedger(true);
                      try {
                        // 1. Create Ledger Account automatically (Appending Account No for clarity)
                        const ledgerResponse = await axios.post(
                          `${process.env.NEXT_PUBLIC_API_BASE_URL}/accounts`,
                          {
                            name: `${name} - ${accountNo}`,
                            code: generateNextAccountCode(),
                            type: "asset",
                            balance: 0,
                          },
                          {
                            headers: {
                              Authorization: `Bearer ${session.accessToken}`,
                            },
                          },
                        );

                        if (
                          ledgerResponse.status === 201 ||
                          ledgerResponse.status === 200
                        ) {
                          // 2. Add to Local Settings State
                          const newAccount = {
                            id: Math.random().toString(36).substr(2, 9),
                            name: name,
                            accountNo: accountNo,
                            currency: currency,
                            status: "active",
                            ledgerId: ledgerResponse.data.data.id, // Link them
                          };

                          setSettings((prev) => ({
                            ...prev,
                            bankAccounts: [
                              ...(prev.bankAccounts || []),
                              newAccount,
                            ],
                          }));

                          toast.success(
                            "Bank account & Ledger entry created successfully.",
                          );
                          e.target.reset();
                          fetchLedgerAccounts(); // Refresh codes
                        }
                      } catch (error) {
                        console.error("Ledger creation failed:", error);
                        toast.error(
                          error.response?.data?.message ||
                            "Failed to create ledger entry. Bank registration cancelled.",
                        );
                      } finally {
                        setIsCreatingLedger(false);
                      }
                    }}
                    className="p-6 space-y-4"
                  >
                    <div className="space-y-1.5">
                      <Label className="text-[11px] font-medium text-slate-400  ">
                        {t("settings.institutional_title") || "Institutional Title"}
                      </Label>
                      <Input
                        name="name"
                        placeholder="e.g. Primary Savings"
                        className="h-10 rounded-md border-slate-200 dark:border-[#2a2b2e] bg-white dark:bg-[#1a1b1e] font-medium focus-visible:ring-emerald-500"
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-[11px] font-medium text-slate-400  ">
                        {t("settings.account_no") || "Account No"}
                      </Label>
                      <Input
                        name="accountNo"
                        placeholder="**** 4242"
                        className="h-10 rounded-md border-slate-200 dark:border-[#2a2b2e] bg-white dark:bg-[#1a1b1e] font-medium focus-visible:ring-emerald-500"
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-[11px] font-medium text-slate-400  ">
                        {t("settings.currency") || "Currency"}
                      </Label>
                      <Select name="currency" defaultValue="LKR">
                        <SelectTrigger className="h-10 border-slate-200 dark:border-[#2a2b2e] bg-white dark:bg-[#1a1b1e] rounded-md font-medium text-sm text-foreground">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="rounded-md">
                          {CURRENCIES.map((c) => (
                            <SelectItem key={c.code} value={c.code}>
                              {c.code}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <DialogFooter className="mt-2">
                      <Button
                        type="submit"
                        disabled={isCreatingLedger}
                        className="w-full bg-emerald-600 hover:bg-emerald-700 font-medium h-10 rounded-md text-white   text-xs"
                      >
                        {isCreatingLedger ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin mr-2" />
                            {t("common.saving") || "Syncing..."}
                          </>
                        ) : (
                          t("settings.register_bank_account") || "Register Bank Account"
                        )}
                      </Button>
                    </DialogFooter>
                  </form>
                </DialogContent>
              </Dialog>
            </CardHeader>
            <CardContent className="p-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {!settings.bankAccounts ||
                settings.bankAccounts.length === 0 ? (
                  <div className="md:col-span-2 flex flex-col items-center justify-center py-10 rounded-md border border-dashed border-slate-200 dark:border-[#2a2b2e] bg-slate-50/50 dark:bg-[#1a1b1e]/50">
                    <p className="text-[11px] font-medium text-slate-400  ">
                      {t("settings.no_accounts_discovered") || "No operational accounts discovered"}
                    </p>
                  </div>
                ) : (
                  settings.bankAccounts.map((acc) => (
                    <div
                      key={acc.id}
                      className="flex items-center justify-between p-3 border border-slate-100 dark:border-[#2a2b2e] rounded-lg bg-white dark:bg-[#1a1b1e]/50 hover:bg-slate-50 transition-all group"
                    >
                      <div className="flex items-center gap-3">
                        <div className="h-9 w-9 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 rounded-lg flex items-center justify-center shrink-0">
                          <CreditCard className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="font-medium text-xs text-slate-900 dark:text-white leading-none">
                            {acc.name}
                          </div>
                          <div className="text-[10px] font-medium text-slate-400 mt-1.5 flex items-center gap-2">
                            <span className="font-mono">{acc.accountNo}</span>
                            <span className="text-emerald-600/50">•</span>
                            <span className="text-emerald-600">
                              {acc.currency}
                            </span>
                          </div>
                        </div>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-slate-300 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-all"
                        onClick={() => {
                          setSettings((prev) => ({
                            ...prev,
                            bankAccounts: prev.bankAccounts.filter(
                              (a) => a.id !== acc.id,
                            ),
                          }));
                        }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 2. INTERFACE */}
        <TabsContent
          value="interface"
          className="mt-6 space-y-6 outline-none animate-in fade-in slide-in-from-bottom-2"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Bento Box 1: Look & Feel */}
            <div className="relative overflow-hidden rounded-2xl border border-[#e1e3e5] dark:border-[#2a2b2e] bg-white dark:bg-[#1a1b1e] shadow-xs transition-all">
              
              <div className="p-6 border-b border-[#e1e3e5] dark:border-[#2a2b2e] flex items-start gap-4">
                <div className="h-10 w-10 flex-shrink-0 flex items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                  <Palette className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 tracking-tight">Look & Feel</h3>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                    Environmental appearance and scaling
                  </p>
                </div>
              </div>

              <div className="p-6 space-y-8 relative z-10">
                {/* Appearance Mode */}
                <div className="space-y-3">
                  <Label className="text-xs font-semibold text-slate-900 dark:text-slate-200">
                    Appearance Mode
                  </Label>
                  <div className="grid grid-cols-3 gap-2 p-1.5 bg-slate-100/60 dark:bg-[#141518]/70 backdrop-blur-md rounded-xl border border-[#e1e3e5] dark:border-[#2a2b2e] shadow-xs">
                    {[
                      { id: "light", label: "Light", icon: Sun },
                      { id: "dark", label: "Dark", icon: Moon },
                      { id: "system", label: "System", icon: Laptop },
                    ].map((mode) => {
                      const Icon = mode.icon;
                      const isActive = settings.interface.theme === mode.id;
                      return (
                        <button
                          key={mode.id}
                          onClick={() => updateSetting("interface", "theme", mode.id)}
                          className={cn(
                            "flex items-center justify-center gap-2 py-4 rounded-lg text-xs font-bold transition-all border outline-none",
                            isActive
                              ? "bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-sm border-slate-200/60 dark:border-slate-700 ring-1 ring-black/5 dark:ring-white/5"
                              : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 border-transparent hover:bg-slate-200/30 dark:hover:bg-slate-800/30",
                          )}
                        >
                          <Icon
                            className={cn(
                              "h-4 w-4",
                              isActive
                                ? "text-emerald-600 dark:text-emerald-400"
                                : "text-slate-400",
                            )}
                          />
                          {mode.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Universal Scaling */}
                <div className="space-y-4 pt-4 border-t border-slate-100 dark:border-[#2a2b2e]/60">
                  <div className="flex justify-between items-start">
                    <div className="space-y-1">
                      <Label className="text-xs font-semibold text-slate-900 dark:text-slate-200">
                        Universal Scaling
                      </Label>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                        Global typography size adjustment
                      </p>
                    </div>
                    <span className="font-bold tabular-nums text-xs text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/10 px-2.5 py-1 rounded-md border border-emerald-200/50 dark:border-emerald-500/20 shadow-sm">
                      {settings.interface.fontSize}px
                    </span>
                  </div>
                  <Slider
                    value={[settings.interface.fontSize]}
                    max={18}
                    min={12}
                    step={1}
                    onValueChange={(val) =>
                      updateSetting("interface", "fontSize", val[0])
                    }
                    className="py-2 cursor-grab active:cursor-grabbing"
                  />
                </div>
              </div>
            </div>

            {/* Bento Box 2: Workspace Experience */}
            <div className="relative overflow-hidden rounded-2xl border border-slate-200/60 dark:border-[#2a2b2e]/60 bg-white/40 dark:bg-[#1a1b1e]/40 backdrop-blur-xl shadow-xs transition-all">
              
              <div className="p-6 border-b border-slate-100 dark:border-[#2a2b2e]/60 flex items-start gap-4">
                <div className="h-10 w-10 flex-shrink-0 flex items-center justify-center rounded-xl bg-gradient-to-br from-rose-500/10 to-orange-500/10 text-rose-600 dark:text-rose-400 shadow-inner">
                  <Zap className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 tracking-tight">Workspace Experience</h3>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                    Performance & interaction feedback
                  </p>
                </div>
              </div>

              <div className="p-6 space-y-0 relative z-10">
                <div className="flex items-center justify-between py-4">
                  <div className="space-y-1">
                    <Label className="text-sm font-semibold text-slate-900 dark:text-slate-200 leading-none">
                      Compact Workspace
                    </Label>
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Minimize sidebars automatically
                    </p>
                  </div>
                  <Switch
                    checked={settings.interface.sidebar === "collapsed"}
                    onCheckedChange={(c) =>
                      updateSetting(
                        "interface",
                        "sidebar",
                        c ? "collapsed" : "fixed",
                      )
                    }
                    className="data-[state=checked]:bg-emerald-600 shadow-sm"
                  />
                </div>

                <div className="flex items-center justify-between py-4 border-t border-slate-100 dark:border-[#2a2b2e]/60">
                  <div className="space-y-1">
                    <Label className="text-sm font-semibold text-slate-900 dark:text-slate-200 leading-none">
                      Visual Density
                    </Label>
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Tighten spacing in tables and lists
                    </p>
                  </div>
                  <Switch
                    checked={settings.interface.density === "compact"}
                    onCheckedChange={(c) =>
                      updateSetting(
                        "interface",
                        "density",
                        c ? "compact" : "comfortable",
                      )
                    }
                    className="data-[state=checked]:bg-emerald-600 shadow-sm"
                  />
                </div>

                <div className="flex items-center justify-between py-4 border-t border-slate-100 dark:border-[#2a2b2e]/60">
                  <div className="space-y-1">
                    <Label className="text-sm font-semibold text-slate-900 dark:text-slate-200 leading-none">
                      High Performance
                    </Label>
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Reduce animations for speed
                    </p>
                  </div>
                  <Switch
                    checked={settings.interface.performance === "high"}
                    onCheckedChange={(c) =>
                      updateSetting(
                        "interface",
                        "performance",
                        c ? "high" : "standard",
                      )
                    }
                    className="data-[state=checked]:bg-emerald-600 shadow-sm"
                  />
                </div>
              </div>
            </div>
          </div>
        </TabsContent>

        {/* 3. PREFIXES */}
        <TabsContent
          value="prefixes"
          className="mt-6 outline-none animate-in fade-in slide-in-from-bottom-2"
        >
          {/* Bento Box 3: Document Prefix Registry */}
          <div className="relative overflow-hidden rounded-2xl border border-[#e1e3e5] dark:border-[#2a2b2e] bg-white dark:bg-[#1a1b1e] shadow-xs transition-all">
            
            <div className="p-6 border-b border-[#e1e3e5] dark:border-[#2a2b2e] flex items-start gap-4">
              <div className="h-10 w-10 flex-shrink-0 flex items-center justify-center rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400">
                <Hash className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 tracking-tight">
                  Document Prefix Registry
                </h3>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                  Logical identifiers for transactional documents
                </p>
              </div>
            </div>

            <div className="p-6 relative z-10">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {[
                  {
                    label: "Sales Invoicing",
                    key: "sale",
                    placeholder: "INV",
                    icon: DollarSign,
                  },
                  {
                    label: "Purchase Orders",
                    key: "purchase",
                    placeholder: "PO",
                    icon: ShoppingBag,
                  },
                  {
                    label: "Estimates",
                    key: "estimate",
                    placeholder: "EST",
                    icon: FileText,
                  },
                  {
                    label: "Customer ID",
                    key: "customer",
                    placeholder: "CUS",
                    icon: Users,
                  },
                  {
                    label: "Supplier Descriptor",
                    key: "supplier",
                    placeholder: "SUP",
                    icon: Settings2,
                  },
                  {
                    label: "Personnel Logical",
                    key: "employee",
                    placeholder: "EMP",
                    icon: Command,
                  },
                ].map((item) => (
                  <div key={item.key} className="space-y-2">
                    <Label className="text-[11px] font-bold text-slate-900 dark:text-slate-300 flex items-center gap-2">
                      <item.icon className="w-3.5 h-3.5 text-blue-500/70" />
                      {item.label}
                    </Label>
                    <div className="group flex transition-all shadow-sm rounded-lg hover:shadow-md">
                      <div className="bg-slate-100 dark:bg-[#1a1b1e] border-slate-200/60 dark:border-[#2a2b2e]/60 border border-r-0 rounded-l-lg px-3 flex items-center text-slate-400 dark:text-slate-500 text-[10px] font-bold">
                        #
                      </div>
                      <Input
                        className="h-11 rounded-lg rounded-l-none font-bold text-sm text-foreground border-slate-200/60 dark:border-[#2a2b2e]/60 bg-white/50 dark:bg-[#141518]/50 focus-visible:ring-blue-500 placeholder:text-slate-300 dark:placeholder:text-slate-700 transition-all hover:bg-white dark:hover:bg-[#1a1b1e] focus:bg-white dark:focus:bg-slate-900"
                        placeholder={item.placeholder}
                        value={settings.prefixes?.[item.key] || ""}
                        onChange={(e) =>
                          updateSetting("prefixes", item.key, e.target.value)
                        }
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </TabsContent>

        {/* 4. INVENTORY DEFAULTS */}
        <TabsContent
          value="inventory"
          className="mt-6 outline-none animate-in fade-in slide-in-from-bottom-2"
        >
          <div className="relative overflow-hidden rounded-2xl border border-[#e1e3e5] dark:border-[#2a2b2e] bg-white dark:bg-[#1a1b1e] shadow-xs transition-all">

            <div className="p-6 border-b border-[#e1e3e5] dark:border-[#2a2b2e] flex items-start gap-4">
              <div className="h-10 w-10 flex-shrink-0 flex items-center justify-center rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
                <Package className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 tracking-tight">
                  Inventory Defaults
                </h3>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                  Global fallback used when a product has no own low-stock threshold
                </p>
              </div>
            </div>

            <div className="p-6 relative z-10 space-y-6">
              <div className="max-w-sm space-y-2">
                <Label className="text-[11px] font-bold text-slate-900 dark:text-slate-300 flex items-center gap-2">
                  <Package className="w-3.5 h-3.5 text-amber-500/70" />
                  Default Low-Stock Threshold
                </Label>
                <Input
                  type="number"
                  min="0"
                  step="any"
                  className="h-11 rounded-lg font-bold text-sm"
                  placeholder="10"
                  value={settings.inventory?.default_low_stock_threshold ?? 10}
                  onChange={(e) =>
                    updateSetting("inventory", "default_low_stock_threshold", e.target.value)
                  }
                />
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  Applies to new products and any product whose own threshold is empty.
                  Products with an explicit threshold keep their own value. Press Save above to persist.
                </p>
              </div>

              <div className="rounded-xl border border-amber-200/60 dark:border-amber-500/20 bg-amber-50/60 dark:bg-amber-500/5 p-4 flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
                <div className="text-xs text-slate-600 dark:text-slate-300">
                  <span className="font-bold">Bulk apply:</span> overwrite every existing
                  product&apos;s threshold with the value above.
                </div>
                <Button
                  variant="outline"
                  disabled={isApplyingThreshold || !hasPermission(PERMISSIONS.SETTINGS_GENERAL)}
                  onClick={handleApplyThresholdToAll}
                  className="h-9 px-4 rounded-md font-semibold text-xs gap-2"
                >
                  {isApplyingThreshold ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Package className="w-3.5 h-3.5" />
                  )}
                  {isApplyingThreshold ? "Applying..." : "Apply to all products"}
                </Button>
              </div>
            </div>
          </div>
        </TabsContent>

        {/* 5. LOYALTY SETTINGS */}
      </Tabs>
    </div>
  );
}
