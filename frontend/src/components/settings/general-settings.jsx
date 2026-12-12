"use client";

import axios from "axios";
import {
  Check,
  Coins,
  Command,
  CreditCard,
  DollarSign,
  FileText,
  Globe,
  Hash,
  Laptop,
  Loader2,
  Monitor,
  Moon,
  Package,
  Palette,
  Plus,
  Search,
  Settings2,
  ShoppingBag,
  Sparkles,
  Sun,
  Trash2,
  Users,
  Zap,
} from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { useTheme } from "next-themes";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { useSettings } from "@/app/hooks/swr/useSettings";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList } from "@/components/ui/tabs";
import { useTranslation } from "@/hooks/useTranslation";
import { cn } from "@/lib/utils";
import { useSettingsStore } from "@/store/useSettingsStore";
import {
  fieldLabelCls,
  hintCls,
  inputCls,
  SaveBar,
  SettingsCard,
  SettingsTabTrigger,
  selectTriggerCls,
  switchCls,
  tabListCls,
} from "./settings-primitives";

// --- CONSTANTS: Time Zones & Currencies ---
const DEFAULT_TIMEZONES = [
  "Etc/UTC",
  "Pacific/Midway",
  "Pacific/Honolulu",
  "America/Anchorage",
  "America/Los_Angeles",
  "America/Denver",
  "America/Chicago",
  "America/New_York",
  "America/Sao_Paulo",
  "Europe/London",
  "Europe/Paris",
  "Europe/Berlin",
  "Europe/Moscow",
  "Africa/Cairo",
  "Africa/Johannesburg",
  "Asia/Dubai",
  "Asia/Riyadh",
  "Asia/Amman",
  "Asia/Beirut",
  "Asia/Damascus",
  "Asia/Baghdad",
  "Asia/Qatar",
  "Asia/Karachi",
  "Asia/Kolkata",
  "Asia/Bangkok",
  "Asia/Shanghai",
  "Asia/Tokyo",
  "Australia/Sydney",
  "Pacific/Auckland",
];

const TIMEZONES =
  typeof Intl !== "undefined" && Intl.supportedValuesOf
    ? Intl.supportedValuesOf("timeZone")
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
      formatter = new Intl.DateTimeFormat("en-US", {
        timeZone: tz,
        hour: "numeric",
        minute: "numeric",
        ...(showSeconds ? { second: "numeric" } : {}),
        hour12: true,
      });
    } catch (_e) {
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
      return (
        new Intl.DateTimeFormat("en-US", {
          timeZone: tz,
          timeZoneName: "shortOffset",
        })
          .format(new Date())
          .split(", ")[1] || "GMT"
      );
    } catch (_e) {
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
  const { data: loyaltyResponse } =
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
  const VALID_TABS = ["localization", "interface", "prefixes", "inventory"];
  const rawConfig = searchParams.get("config");
  const [activeTab, setActiveTab] = useState(
    VALID_TABS.includes(rawConfig) ? rawConfig : "localization",
  );
  const [searchTerm, setSearchTerm] = useState("");
  const [isTimezoneOpen, setIsTimezoneOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isApplyingThreshold, setIsApplyingThreshold] = useState(false);
  const [isCreatingLedger, setIsCreatingLedger] = useState(false);

  useEffect(() => {
    const config = searchParams.get("config");
    if (config && VALID_TABS.includes(config)) setActiveTab(config);
  }, [searchParams]);

  const handleTabChange = (value) => {
    setActiveTab(value);
    const params = new URLSearchParams(window.location.search);
    params.set("config", value);
    window.history.replaceState(null, "", `${pathname}?${params.toString()}`);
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
  }, [response, session?.accessToken]);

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
        `Overwrite EVERY product's low-stock threshold with ${threshold}? This cannot be undone.`,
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
          res.data.message ||
            `Applied threshold to ${res.data.data?.updated ?? 0} variant(s)`,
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
    let term = searchTerm.toLowerCase().replace(/\s/g, "");
    if (term.includes("srilanka")) term = "colombo";

    return TIMEZONES.filter((tz) =>
      tz.toLowerCase().replace(/_/g, "").includes(term),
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
      .map((acc) => parseInt(acc.code, 10))
      .filter((c) => !Number.isNaN(c));
    const nextCode = codes.length > 0 ? Math.max(...codes) + 1 : 1010;
    return nextCode.toString();
  };

  if (isLoading)
    return (
      <div className="flex flex-col items-center justify-center py-16 gap-3">
        <Loader2 className="h-6 w-6 animate-spin text-emerald-600/70" />
        <p className="text-[13px] font-medium text-gray-500 dark:text-gray-400">
          Loading settings…
        </p>
      </div>
    );

  return (
    <div className="space-y-4">
      <Tabs
        defaultValue="localization"
        value={activeTab}
        onValueChange={handleTabChange}
        className="w-full"
      >
        <div className="flex items-center justify-between gap-4 border-b border-gray-200/70 dark:border-white/[0.07]">
          <TabsList className={tabListCls}>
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
                <SettingsTabTrigger key={tab.id} value={tab.id} icon={tab.icon}>
                  {tab.label}
                </SettingsTabTrigger>
              ))}
          </TabsList>

          <SaveBar
            onSave={handleSave}
            isSaving={isSaving}
            disabled={!hasPermission(PERMISSIONS.SETTINGS_GENERAL)}
            saveLabel={t("common.save")}
            savingLabel={t("common.saving")}
            className="pt-0"
          />
        </div>

        {/* 1. REGION & FINANCE */}
        <TabsContent
          value="localization"
          className="mt-4 space-y-3 outline-none animate-in fade-in slide-in-from-bottom-2"
        >
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {/* Language, Date & Time */}
            <SettingsCard
              icon={Globe}
              title={t("settings.operational_basis") || "Language, Date & Time"}
              description={
                t("settings.language_time_formats") ||
                "Language, Time & Formats"
              }
              bodyClassName="p-4 sm:p-5 space-y-4 relative z-10"
            >
              <div className="space-y-2">
                <Label className={fieldLabelCls}>
                  {t("settings.language") || "System Language"}
                </Label>
                <Select
                  value={settings.localization.language}
                  onValueChange={(v) =>
                    updateSetting("localization", "language", v)
                  }
                >
                  <SelectTrigger
                    className={cn(
                      selectTriggerCls,
                      "focus:ring-emerald-500/20",
                    )}
                  >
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
                <Label className={fieldLabelCls}>
                  {t("settings.timezone") || "System Time Zone"}
                </Label>
                <Dialog open={isTimezoneOpen} onOpenChange={setIsTimezoneOpen}>
                  <DialogTrigger asChild>
                    <Button
                      variant="outline"
                      className="w-full justify-between h-10 px-3 border-gray-200/80 dark:border-white/[0.08] bg-white dark:bg-[#16171a] rounded-md font-medium text-sm text-foreground hover:bg-gray-50 dark:hover:bg-white/[0.03] transition-colors flex items-center group"
                    >
                      <div className="flex items-center gap-2 truncate">
                        <span className="truncate">
                          {settings.localization.timeZone}
                        </span>
                        <span className="text-[10px] text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/10 px-1.5 py-0.5 rounded font-bold tabular-nums whitespace-nowrap shadow-sm">
                          <LiveTime
                            tz={settings.localization.timeZone}
                            showSeconds={true}
                          />
                        </span>
                      </div>
                      <Search className="w-4 h-4 text-gray-400 group-hover:text-emerald-500 shrink-0 transition-colors" />
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="rounded-lg border-gray-200 dark:border-[#2a2b2e] bg-white dark:bg-[#141518] shadow-2xl p-0 overflow-hidden max-w-md">
                    <DialogHeader className="p-4 sm:p-5 pb-0">
                      <DialogTitle className="text-lg font-bold text-gray-900 dark:text-white">
                        Time Zone
                      </DialogTitle>
                      <DialogDescription className="text-xs font-medium text-gray-500 dark:text-gray-400 mt-1">
                        Search by city, region or UTC offset
                      </DialogDescription>
                    </DialogHeader>
                    <div className="p-4 sm:p-5 pt-4">
                      <div className="relative group">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 group-focus-within:text-emerald-500 transition-colors" />
                        <Input
                          placeholder="Search time zones..."
                          className="h-10 pl-10 rounded-md border-gray-200/80 dark:border-white/[0.08] bg-white dark:bg-[#16171a] text-sm font-medium focus-visible:ring-emerald-500/30"
                          value={searchTerm}
                          onChange={(e) => setSearchTerm(e.target.value)}
                        />
                      </div>
                      <ScrollArea className="h-80 mt-4 rounded-lg border border-gray-100 dark:border-[#2a2b2e] p-2 bg-gray-50/50 dark:bg-[#1a1b1e]/50">
                        {filteredTimezones.map((tz) => (
                          <div
                            key={tz}
                            className={cn(
                              "p-3 hover:bg-white dark:hover:bg-gray-950 cursor-pointer rounded-lg transition-all flex flex-col gap-1 border border-transparent shadow-sm mb-1",
                              settings.localization.timeZone === tz
                                ? "bg-emerald-50/80 dark:bg-emerald-500/10 border-emerald-200/50 dark:border-emerald-500/20 shadow-none"
                                : "hover:border-gray-200/50 dark:hover:border-gray-800",
                            )}
                            onClick={() => {
                              updateSetting("localization", "timeZone", tz);
                              setIsTimezoneOpen(false);
                            }}
                          >
                            <div className="flex justify-between items-center">
                              <div className="flex items-center gap-2">
                                <span
                                  className={cn(
                                    "text-sm font-bold",
                                    settings.localization.timeZone === tz
                                      ? "text-emerald-700 dark:text-emerald-400"
                                      : "text-gray-700 dark:text-gray-200",
                                  )}
                                >
                                  {tz.replace(/_/g, " ")}
                                </span>
                                <span className="text-[10px] font-medium text-gray-400 dark:text-gray-500 tabular-nums">
                                  (<TimezoneOffset tz={tz} />)
                                </span>
                              </div>
                              {settings.localization.timeZone === tz && (
                                <Check className="w-5 h-5 text-emerald-600 dark:text-emerald-500 drop-shadow-sm" />
                              )}
                            </div>
                            <div
                              className={cn(
                                "text-[11px] font-bold tabular-nums tracking-tight",
                                settings.localization.timeZone === tz
                                  ? "text-emerald-600/80 dark:text-emerald-400/80"
                                  : "text-gray-500 dark:text-gray-400",
                              )}
                            >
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
                  <Label className={fieldLabelCls}>
                    {t("settings.date_format") || "Date Format"}
                  </Label>
                  <Select
                    value={settings.localization.dateFormat}
                    onValueChange={(v) =>
                      updateSetting("localization", "dateFormat", v)
                    }
                  >
                    <SelectTrigger className={selectTriggerCls}>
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
                  <Label className={fieldLabelCls}>
                    {t("settings.time_format") || "Time Format"}
                  </Label>
                  <Select
                    value={settings.localization.timeFormat}
                    onValueChange={(v) =>
                      updateSetting("localization", "timeFormat", v)
                    }
                  >
                    <SelectTrigger className={selectTriggerCls}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="rounded-lg">
                      <SelectItem value="12">12 Hour (AM/PM)</SelectItem>
                      <SelectItem value="24">24 Hour (ISO)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </SettingsCard>

            {/* Currency & Taxes */}
            <SettingsCard
              icon={Coins}
              tint="amber"
              title={t("settings.fiscal_nexus") || "Currency & Taxes"}
              description={
                t("settings.currency_tax_protocols") ||
                "Currency & Tax Protocols"
              }
              bodyClassName="p-4 sm:p-5 space-y-4 relative z-10"
            >
              <div className="space-y-2">
                <Label className={fieldLabelCls}>
                  {t("settings.trading_currency") || "Trading Currency"}
                </Label>
                <Select
                  value={settings.localization.currency}
                  onValueChange={(v) =>
                    updateSetting("localization", "currency", v)
                  }
                >
                  <SelectTrigger className={selectTriggerCls}>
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
                  <Label className={fieldLabelCls}>
                    {t("settings.placement") || "Placement"}
                  </Label>
                  <Select
                    value={settings.finance.currencyPos}
                    onValueChange={(v) =>
                      updateSetting("finance", "currencyPos", v)
                    }
                  >
                    <SelectTrigger className={selectTriggerCls}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="rounded-lg">
                      <SelectItem value="before">Leading ($XXX)</SelectItem>
                      <SelectItem value="after">Trailing (XXX$)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label className={fieldLabelCls}>
                    {t("settings.fy_start") || "FY Start"}
                  </Label>
                  <Select
                    value={settings.finance.fyStart}
                    onValueChange={(v) =>
                      updateSetting("finance", "fyStart", v)
                    }
                  >
                    <SelectTrigger className={selectTriggerCls}>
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

              <div className="pt-5 border-t border-gray-100 dark:border-[#2a2b2e]/60 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <Label className="text-[13px] font-semibold text-gray-800 dark:text-gray-200 leading-none">
                      {t("settings.tax_calculation") || "Tax Calculation"}
                    </Label>
                    <p className={hintCls}>
                      {t("settings.apply_global_tax") ||
                        "Apply global tax to all sales"}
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
                    <Label className={fieldLabelCls}>Global Tax Rate (%)</Label>
                    <Input
                      type="number"
                      className="h-10 border-gray-200/80 dark:border-white/[0.08] bg-white dark:bg-[#16171a] font-medium text-sm text-foreground focus-visible:ring-amber-500/30 shadow-none transition-colors rounded-md"
                      value={settings.finance.taxRate}
                      onChange={(e) =>
                        updateSetting("finance", "taxRate", e.target.value)
                      }
                      placeholder="e.g. 8"
                    />
                  </div>
                )}
              </div>
            </SettingsCard>

            {/* THE "REFERENCE" TOGGLE BOX */}
            <div className="col-span-full grid grid-cols-1 lg:grid-cols-2 gap-3 p-4 bg-gray-50/70 dark:bg-white/[0.03] border border-gray-200/80 dark:border-white/[0.07] rounded-lg">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div
                    className={cn(
                      "h-10 w-10 rounded-lg flex items-center justify-center transition-all shrink-0",
                      settings.personal_onboarding_enabled
                        ? "bg-emerald-600 text-white"
                        : "bg-gray-200 text-gray-400 dark:bg-gray-800",
                    )}
                  >
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div className="flex flex-col">
                    <span className="text-[13px] font-medium text-gray-900 dark:text-white">
                      Personal Guidance
                    </span>
                    <p className="text-[11px] text-gray-500 font-medium mt-0.5">
                      Interactive product tour for this session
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
                  className={switchCls}
                />
              </div>

              {isSuperAdmin && (
                <div className="flex items-center justify-between md:pl-6 md:border-l border-gray-200 dark:border-[#2a2b2e]">
                  <div className="flex items-center gap-4">
                    <div
                      className={cn(
                        "h-10 w-10 rounded-lg flex items-center justify-center transition-all shrink-0",
                        settings.force_onboarding
                          ? "bg-emerald-600 text-white"
                          : "bg-gray-200 text-gray-400 dark:bg-gray-800",
                      )}
                    >
                      <Monitor className="w-5 h-5" />
                    </div>
                    <div className="flex flex-col">
                      <div className="flex items-center gap-2">
                        <span className="text-[13px] font-medium text-gray-900 dark:text-white">
                          Global Force
                        </span>
                        <Badge className="text-[9px] h-4 px-1.5 bg-emerald-500 text-white border-none font-medium ">
                          Admin
                        </Badge>
                      </div>
                      <p className="text-[11px] text-gray-500 font-medium mt-0.5">
                        Override the setting for every workspace member
                      </p>
                    </div>
                  </div>
                  <Switch
                    checked={settings.force_onboarding}
                    onCheckedChange={(v) =>
                      setSettings((prev) => ({ ...prev, force_onboarding: v }))
                    }
                    className={switchCls}
                  />
                </div>
              )}
            </div>
          </div>

          <SettingsCard
            className="bg-card"
            headerClassName="py-3.5 bg-gray-50/70 dark:bg-white/[0.03] items-center justify-between space-y-0"
            title={
              <span className="flex items-center gap-3">
                <CreditCard className="h-4 w-4 text-emerald-600" />
                <span className="text-sm font-medium text-foreground">
                  {t("settings.bank_payment_accounts") ||
                    "Bank & Payment Accounts"}
                </span>
              </span>
            }
            description={
              <span className="text-[10px] font-medium text-gray-400">
                {t("settings.financial_settlements") ||
                  "Bank accounts for payments"}
              </span>
            }
            bodyClassName="p-4 sm:p-5"
            action={
              <Dialog>
                <DialogTrigger asChild>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 px-3 border-emerald-600/20 text-emerald-600 hover:bg-emerald-50 transition-all font-medium text-[11px] gap-1.5  "
                  >
                    <Plus className="w-3.5 h-3.5" />{" "}
                    {t("settings.register_account") || "Register Account"}
                  </Button>
                </DialogTrigger>
                <DialogContent className="rounded-lg border-gray-200 dark:border-[#2a2b2e] bg-white dark:bg-[#141518] shadow-2xl p-0 overflow-hidden max-w-md">
                  <DialogHeader className="p-4 sm:p-5 pb-0">
                    <DialogTitle className="text-base font-medium text-foreground  ">
                      {t("settings.register_new_account") ||
                        "Register New Account"}
                    </DialogTitle>
                    <DialogDescription className="text-[10px] font-medium   text-gray-400 mt-1">
                      {t("settings.automatic_link_ledger") ||
                        "Automatic link to financial ledger"}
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
                    className="p-4 sm:p-5 space-y-4"
                  >
                    <div className="space-y-1.5">
                      <Label className="text-[12px] font-medium text-gray-500 dark:text-gray-400 ">
                        {t("settings.institutional_title") || "Account name"}
                      </Label>
                      <Input
                        name="name"
                        placeholder="e.g. Primary Savings"
                        className={cn(
                          inputCls,
                          "focus-visible:ring-emerald-500/30",
                        )}
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-[12px] font-medium text-gray-500 dark:text-gray-400 ">
                        {t("settings.account_no") || "Account No"}
                      </Label>
                      <Input
                        name="accountNo"
                        placeholder="**** 4242"
                        className={cn(
                          inputCls,
                          "focus-visible:ring-emerald-500/30",
                        )}
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-[12px] font-medium text-gray-500 dark:text-gray-400 ">
                        {t("settings.currency") || "Currency"}
                      </Label>
                      <Select name="currency" defaultValue="LKR">
                        <SelectTrigger className={selectTriggerCls}>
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
                          t("settings.register_bank_account") ||
                          "Register Bank Account"
                        )}
                      </Button>
                    </DialogFooter>
                  </form>
                </DialogContent>
              </Dialog>
            }
          >
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {!settings.bankAccounts || settings.bankAccounts.length === 0 ? (
                <div className="col-span-full flex flex-col items-center justify-center py-10 rounded-md border border-dashed border-gray-200 dark:border-[#2a2b2e] bg-gray-50/50 dark:bg-[#1a1b1e]/50">
                  <p className="text-[12px] font-medium text-gray-500 dark:text-gray-400 ">
                    {t("settings.no_accounts_discovered") ||
                      "No bank accounts added yet"}
                  </p>
                </div>
              ) : (
                settings.bankAccounts.map((acc) => (
                  <div
                    key={acc.id}
                    className="flex items-center justify-between p-3 border border-gray-100 dark:border-[#2a2b2e] rounded-lg bg-white dark:bg-[#1a1b1e]/50 hover:bg-gray-50 transition-all group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="h-9 w-9 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 rounded-lg flex items-center justify-center shrink-0">
                        <CreditCard className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="font-medium text-xs text-gray-900 dark:text-white leading-none">
                          {acc.name}
                        </div>
                        <div className="text-[10px] font-medium text-gray-400 mt-1.5 flex items-center gap-2">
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
                      className="h-8 w-8 text-gray-300 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-all"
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
          </SettingsCard>
        </TabsContent>

        {/* 2. INTERFACE */}
        <TabsContent
          value="interface"
          className="mt-4 space-y-3 outline-none animate-in fade-in slide-in-from-bottom-2"
        >
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {/* Look & Feel */}
            <SettingsCard
              icon={Palette}
              title="Look & Feel"
              description="Theme, appearance & text size"
              bodyClassName="p-4 sm:p-5 space-y-4 relative z-10"
            >
              {/* Appearance Mode */}
              <div className="space-y-3">
                <Label className="text-[13px] font-semibold text-gray-800 dark:text-gray-200">
                  Appearance Mode
                </Label>
                <div className="grid grid-cols-3 gap-2 p-1.5 bg-gray-100/60 dark:bg-[#141518]/70 backdrop-blur-md rounded-lg border border-[#e1e3e5] dark:border-[#2a2b2e] shadow-none">
                  {[
                    { id: "light", label: "Light", icon: Sun },
                    { id: "dark", label: "Dark", icon: Moon },
                    { id: "system", label: "System", icon: Laptop },
                  ].map((mode) => {
                    const Icon = mode.icon;
                    const isActive = settings.interface.theme === mode.id;
                    return (
                      <button
                        type="button"
                        key={mode.id}
                        onClick={() =>
                          updateSetting("interface", "theme", mode.id)
                        }
                        className={cn(
                          "flex items-center justify-center gap-2 py-4 rounded-lg text-xs font-bold transition-all border outline-none",
                          isActive
                            ? "bg-white dark:bg-gray-800 text-emerald-600 dark:text-emerald-400 shadow-sm border-gray-200/60 dark:border-gray-700 ring-1 ring-black/5 dark:ring-white/5"
                            : "text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 border-transparent hover:bg-gray-200/30 dark:hover:bg-gray-800/30",
                        )}
                      >
                        <Icon
                          className={cn(
                            "h-4 w-4",
                            isActive
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-gray-400",
                          )}
                        />
                        {mode.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Universal Scaling */}
              <div className="space-y-4 pt-4 border-t border-gray-100 dark:border-[#2a2b2e]/60">
                <div className="flex justify-between items-start">
                  <div className="space-y-1">
                    <Label className="text-[13px] font-semibold text-gray-800 dark:text-gray-200">
                      Universal Scaling
                    </Label>
                    <p className="text-[11px] text-gray-500 dark:text-gray-400 font-medium">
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
            </SettingsCard>

            {/* Workspace Experience */}
            <SettingsCard
              icon={Zap}
              tint="sunset"
              title="Workspace Experience"
              description="Performance & interaction feedback"
              bodyClassName="p-4 sm:p-5 space-y-0 relative z-10"
            >
              <div className="flex items-center justify-between py-4">
                <div className="space-y-1">
                  <Label className="text-[13px] font-semibold text-gray-800 dark:text-gray-200 leading-none">
                    Compact Workspace
                  </Label>
                  <p className={hintCls}>Minimize sidebars automatically</p>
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
                  className={cn(switchCls, "shadow-sm")}
                />
              </div>

              <div className="flex items-center justify-between py-4 border-t border-gray-100 dark:border-[#2a2b2e]/60">
                <div className="space-y-1">
                  <Label className="text-[13px] font-semibold text-gray-800 dark:text-gray-200 leading-none">
                    Visual Density
                  </Label>
                  <p className={hintCls}>Tighten spacing in tables and lists</p>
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
                  className={cn(switchCls, "shadow-sm")}
                />
              </div>

              <div className="flex items-center justify-between py-4 border-t border-gray-100 dark:border-[#2a2b2e]/60">
                <div className="space-y-1">
                  <Label className="text-[13px] font-semibold text-gray-800 dark:text-gray-200 leading-none">
                    High Performance
                  </Label>
                  <p className={hintCls}>Reduce animations for speed</p>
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
                  className={cn(switchCls, "shadow-sm")}
                />
              </div>
            </SettingsCard>
          </div>
        </TabsContent>

        {/* 3. PREFIXES */}
        <TabsContent
          value="prefixes"
          className="mt-4 outline-none animate-in fade-in slide-in-from-bottom-2"
        >
          {/* Document Prefixes */}
          <SettingsCard
            icon={Hash}
            tint="blue"
            title="Document Numbering"
            description="Prefixes applied to invoices, orders & master records"
            bodyClassName="p-4 sm:p-5 relative z-10"
          >
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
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
                  label: "Supplier ID",
                  key: "supplier",
                  placeholder: "SUP",
                  icon: Settings2,
                },
                {
                  label: "Employee ID",
                  key: "employee",
                  placeholder: "EMP",
                  icon: Command,
                },
              ].map((item) => (
                <div key={item.key} className="space-y-2">
                  <Label
                    className={cn(fieldLabelCls, "flex items-center gap-2")}
                  >
                    <item.icon className="w-3.5 h-3.5 text-blue-500/70" />
                    {item.label}
                  </Label>
                  <div className="group flex transition-all rounded-md overflow-hidden">
                    <div className="bg-gray-50 dark:bg-white/[0.03] border-gray-200/80 dark:border-white/[0.08] border border-r-0 rounded-l-md px-3 flex items-center text-gray-400 dark:text-gray-500 text-[12px] font-medium">
                      #
                    </div>
                    <Input
                      className="h-10 rounded-r-md rounded-l-none font-semibold text-sm text-foreground border-gray-200/80 dark:border-white/[0.08] bg-white dark:bg-[#16171a] focus-visible:ring-blue-500/30 placeholder:text-gray-300 dark:placeholder:text-gray-700 transition-colors hover:bg-gray-50 dark:hover:bg-white/[0.03] focus:bg-white dark:focus:bg-gray-900"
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
          </SettingsCard>
        </TabsContent>

        {/* 4. INVENTORY DEFAULTS */}
        <TabsContent
          value="inventory"
          className="mt-4 outline-none animate-in fade-in slide-in-from-bottom-2"
        >
          <SettingsCard
            icon={Package}
            tint="amber"
            title="Inventory Defaults"
            description="Global fallback used when a product has no own low-stock threshold"
            bodyClassName="p-4 sm:p-5 relative z-10 space-y-4"
          >
            <div className="max-w-sm space-y-2">
              <Label className={cn(fieldLabelCls, "flex items-center gap-2")}>
                <Package className="w-3.5 h-3.5 text-amber-500/70" />
                Default Low-Stock Threshold
              </Label>
              <Input
                type="number"
                min="0"
                step="any"
                className="h-10 rounded-md font-medium text-sm"
                placeholder="10"
                value={settings.inventory?.default_low_stock_threshold ?? 10}
                onChange={(e) =>
                  updateSetting(
                    "inventory",
                    "default_low_stock_threshold",
                    e.target.value,
                  )
                }
              />
              <p className="text-[12.5px] text-muted-foreground leading-relaxed">
                Applies to new products and any product whose own threshold is
                empty. Products with an explicit threshold keep their own value.
                Press Save above to persist.
              </p>
            </div>

            <div className="rounded-lg border border-amber-200/60 dark:border-amber-500/20 bg-amber-50/60 dark:bg-amber-500/5 p-4 flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
              <div className="text-xs text-gray-600 dark:text-gray-300">
                <span className="font-bold">Bulk apply:</span> overwrite every
                existing product&apos;s threshold with the value above.
              </div>
              <Button
                variant="outline"
                disabled={
                  isApplyingThreshold ||
                  !hasPermission(PERMISSIONS.SETTINGS_GENERAL)
                }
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
          </SettingsCard>
        </TabsContent>

        {/* 5. LOYALTY SETTINGS */}
      </Tabs>
    </div>
  );
}
