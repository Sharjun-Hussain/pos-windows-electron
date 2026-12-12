"use client";

import axios from "axios";
import {
  Building,
  Calendar,
  Clock,
  Coins,
  FileText,
  Landmark,
  Layers,
  Lock,
  Receipt,
  RotateCcw,
  Save,
  Scale,
  Settings,
  Wallet,
} from "lucide-react";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { useSettings } from "@/app/hooks/swr/useSettings";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const FISCAL_PRESETS = [
  {
    key: "03-31",
    label: "31 March (Sri Lanka & UK)",
    description: "Statutory fiscal period runs from 01 April to 31 March",
  },
  {
    key: "12-31",
    label: "31 December (Calendar Year)",
    description: "Standard calendar period runs from 01 January to 31 December",
  },
  {
    key: "06-30",
    label: "30 June (Australia & Mid-Year)",
    description: "Fiscal period runs from 01 July to 30 June",
  },
  {
    key: "09-30",
    label: "30 September (US Federal / Q3)",
    description: "Fiscal period runs from 01 October to 30 September",
  },
];

export function AccountingSettingsPage() {
  const { data: session } = useSession();
  const { localization } = useAppSettings();
  const currencySymbol = localization?.currency || "LKR";
  const { useModularSettings, updateModularSettings } = useSettings();

  // Fetch current finance settings from SWR
  const { data: financeSettingsRes, mutate: refreshSettings } =
    useModularSettings("finance");

  // Local state for configuration
  const [activeTab, setActiveTab] = useState("fiscal");
  const [isSaving, setIsSaving] = useState(false);
  const [accounts, setAccounts] = useState([]);
  const [_accountsLoading, setAccountsLoading] = useState(true);
  const [periods, setPeriods] = useState([]);
  const [currencies, setCurrencies] = useState([]);
  const [exchangeRates, setExchangeRates] = useState([]);
  const [baseCurrency, setBaseCurrency] = useState(currencySymbol);
  const [newRate, setNewRate] = useState({
    from_currency: "USD",
    to_currency: currencySymbol,
    rate: "",
    rate_date: new Date().toISOString().slice(0, 10),
  });
  const [rateSaving, setRateSaving] = useState(false);

  // Form state
  const [config, setConfig] = useState({
    fiscalYearEnd: "03-31",
    activeFiscalYear: "FY 2026 - 2027",
    lockDate: "",
    enableStrictLock: true,
    defaultAccounts: {
      ar: "",
      ap: "",
      retainedEarnings: "",
      cash: "",
      bank: "",
      vat: "",
      inventory: "",
    },
    vouchers: {
      jvPrefix: "JV-",
      autoNumbering: true,
      enforceDoubleEntry: true,
      requireRemarks: false,
    },
  });

  // Load COA accounts, periods, currencies, and exchange rates
  const fetchAccounts = useCallback(async () => {
    if (!session?.accessToken) return;
    const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL;
    const headers = { Authorization: `Bearer ${session.accessToken}` };
    try {
      setAccountsLoading(true);
      const [accRes, periodRes, currRes, rateRes, settingsRes] =
        await Promise.all([
          axios
            .get(`${baseUrl}/accounting/accounts`, { headers })
            .catch(() => axios.get(`${baseUrl}/accounts`, { headers })),
          axios
            .get(`${baseUrl}/accounting/periods`, { headers })
            .catch(() => null),
          axios
            .get(`${baseUrl}/accounting/currencies`, { headers })
            .catch(() => null),
          axios
            .get(`${baseUrl}/accounting/exchange-rates`, { headers })
            .catch(() => null),
          axios
            .get(`${baseUrl}/accounting/settings`, { headers })
            .catch(() => null),
        ]);
      const list = accRes.data?.data || accRes.data || [];
      setAccounts(Array.isArray(list) ? list : []);
      if (periodRes?.data?.data)
        setPeriods(
          Array.isArray(periodRes.data.data) ? periodRes.data.data : [],
        );
      if (currRes?.data?.data)
        setCurrencies(
          Array.isArray(currRes.data.data) ? currRes.data.data : [],
        );
      if (rateRes?.data?.data)
        setExchangeRates(
          Array.isArray(rateRes.data.data) ? rateRes.data.data : [],
        );
      const orgBase = settingsRes?.data?.data?.organization?.base_currency;
      if (orgBase) {
        setBaseCurrency(orgBase);
        setNewRate((prev) => ({ ...prev, to_currency: orgBase }));
      }
    } catch (err) {
      console.error("Failed to load accounting settings data:", err);
    } finally {
      setAccountsLoading(false);
    }
  }, [session?.accessToken]);

  const handleTogglePeriodLock = async (period) => {
    if (!session?.accessToken || !period?.id) return;
    const action = period.status === "locked" ? "unlock" : "lock";
    try {
      await axios.post(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/accounting/periods/${period.id}/${action}`,
        {},
        { headers: { Authorization: `Bearer ${session.accessToken}` } },
      );
      toast.success(`Period ${action}ed successfully`);
      fetchAccounts();
    } catch (err) {
      toast.error(err.response?.data?.message || `Failed to ${action} period`);
    }
  };

  const handleUpdateBaseCurrency = async (code) => {
    if (!session?.accessToken || !code) return;
    try {
      await axios.put(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/accounting/currencies/base`,
        { base_currency: code },
        { headers: { Authorization: `Bearer ${session.accessToken}` } },
      );
      setBaseCurrency(code);
      setNewRate((prev) => ({ ...prev, to_currency: code }));
      toast.success(`Base currency updated to ${code}`);
    } catch (err) {
      toast.error(
        err.response?.data?.message || "Failed to update base currency",
      );
    }
  };

  const handleAddExchangeRate = async (e) => {
    e.preventDefault();
    if (!session?.accessToken || !newRate.rate) {
      toast.error("Please enter a valid exchange rate");
      return;
    }
    try {
      setRateSaving(true);
      await axios.post(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/accounting/exchange-rates`,
        {
          from_currency: newRate.from_currency,
          to_currency: newRate.to_currency || baseCurrency,
          rate: Number(newRate.rate),
          rate_date: newRate.rate_date,
        },
        { headers: { Authorization: `Bearer ${session.accessToken}` } },
      );
      toast.success("Exchange rate saved");
      setNewRate((prev) => ({ ...prev, rate: "" }));
      fetchAccounts();
    } catch (err) {
      toast.error(
        err.response?.data?.message || "Failed to save exchange rate",
      );
    } finally {
      setRateSaving(false);
    }
  };

  useEffect(() => {
    fetchAccounts();
  }, [fetchAccounts]);

  // Synchronize incoming settings into form state
  useEffect(() => {
    if (financeSettingsRes?.data) {
      const data = financeSettingsRes.data;
      setConfig((prev) => ({
        ...prev,
        fiscalYearEnd: data.fiscalYearEnd || "03-31",
        activeFiscalYear: data.activeFiscalYear || "FY 2026 - 2027",
        lockDate: data.lockDate || "",
        enableStrictLock: data.enableStrictLock ?? true,
        defaultAccounts: {
          ar: data.defaultAccounts?.ar || "",
          ap: data.defaultAccounts?.ap || "",
          retainedEarnings: data.defaultAccounts?.retainedEarnings || "",
          cash: data.defaultAccounts?.cash || "",
          bank: data.defaultAccounts?.bank || "",
          vat: data.defaultAccounts?.vat || "",
          inventory: data.defaultAccounts?.inventory || "",
        },
        vouchers: {
          jvPrefix: data.vouchers?.jvPrefix || "JV-",
          autoNumbering: data.vouchers?.autoNumbering ?? true,
          enforceDoubleEntry: data.vouchers?.enforceDoubleEntry ?? true,
          requireRemarks: data.vouchers?.requireRemarks ?? false,
        },
      }));
    }
  }, [financeSettingsRes]);

  // Handle Save
  const handleSave = async () => {
    try {
      setIsSaving(true);
      const result = await updateModularSettings("finance", config);
      if (result.success) {
        toast.success("Accounting & fiscal settings saved successfully");
        refreshSettings();
      } else {
        toast.error(result.error || "Failed to save settings");
      }
    } catch (err) {
      toast.error(err.message || "An unexpected error occurred");
    } finally {
      setIsSaving(false);
    }
  };

  // Group accounts by category for select dropdowns
  const categorizedAccounts = useMemo(() => {
    const map = {
      asset: [],
      liability: [],
      equity: [],
      revenue: [],
      expense: [],
    };
    accounts.forEach((acc) => {
      const type = acc.type?.toLowerCase();
      if (map[type]) map[type].push(acc);
      else map.asset.push(acc);
    });
    return map;
  }, [accounts]);

  // Generate Quarters Schedule based on selected fiscalYearEnd
  const quartersSchedule = useMemo(() => {
    const isMarch = config.fiscalYearEnd === "03-31";
    if (isMarch) {
      return [
        { quarter: "Q1", range: "01 Apr - 30 Jun", label: "First Quarter" },
        { quarter: "Q2", range: "01 Jul - 30 Sep", label: "Second Quarter" },
        { quarter: "Q3", range: "01 Oct - 31 Dec", label: "Third Quarter" },
        {
          quarter: "Q4",
          range: "01 Jan - 31 Mar",
          label: "Fiscal Year-End Closing",
        },
      ];
    }
    // Default Calendar
    return [
      { quarter: "Q1", range: "01 Jan - 31 Mar", label: "First Quarter" },
      { quarter: "Q2", range: "01 Apr - 30 Jun", label: "Second Quarter" },
      { quarter: "Q3", range: "01 Jul - 30 Sep", label: "Third Quarter" },
      {
        quarter: "Q4",
        range: "01 Oct - 31 Dec",
        label: "Annual Year-End Closing",
      },
    ];
  }, [config.fiscalYearEnd]);

  return (
    <div className="space-y-6 animate-in fade-in duration-300 pb-12 font-sans">
      {/* 1. Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-border/70">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="size-9 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center justify-center font-bold shadow-2xs">
              <Settings className="size-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold tracking-tight text-foreground">
                  Accounting & Fiscal Settings
                </h1>
                <Badge
                  variant="outline"
                  className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20 text-[11px] font-medium flex items-center gap-1.5"
                >
                  <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  IFRS / GAAP Compliant
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                Manage statutory fiscal periods, book closing lock dates, and
                default ledger mappings.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            onClick={handleSave}
            disabled={isSaving}
            className="h-8.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-xs gap-1.5 shadow-2xs border-none cursor-pointer"
          >
            {isSaving ? (
              <>
                <RotateCcw className="size-3.5 animate-spin" />
                <span>Saving...</span>
              </>
            ) : (
              <>
                <Save className="size-3.5" />
                <span>Save Changes</span>
              </>
            )}
          </Button>
        </div>
      </div>

      {/* 2. Main Tabs Layout */}
      <Tabs
        value={activeTab}
        onValueChange={setActiveTab}
        className="space-y-6"
      >
        <div className="border-b border-border/80">
          <TabsList className="bg-transparent h-10 w-full justify-start p-0 border-b-0 space-x-6 rounded-none">
            <TabsTrigger
              value="fiscal"
              className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-blue-500 data-[state=active]:text-blue-500 dark:data-[state=active]:text-blue-400 rounded-none font-semibold text-xs h-full px-1 gap-2 transition-all cursor-pointer -mb-[1px]"
            >
              <Calendar className="size-3.5 text-blue-500" />
              <span>Fiscal Year & Lock</span>
            </TabsTrigger>
            <TabsTrigger
              value="mappings"
              className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-purple-500 data-[state=active]:text-purple-500 dark:data-[state=active]:text-purple-400 rounded-none font-semibold text-xs h-full px-1 gap-2 transition-all cursor-pointer -mb-[1px]"
            >
              <Scale className="size-3.5 text-purple-500" />
              <span>Default Accounts</span>
            </TabsTrigger>
            <TabsTrigger
              value="vouchers"
              className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-emerald-500 data-[state=active]:text-emerald-500 dark:data-[state=active]:text-emerald-400 rounded-none font-semibold text-xs h-full px-1 gap-2 transition-all cursor-pointer -mb-[1px]"
            >
              <FileText className="size-3.5 text-emerald-500" />
              <span>Voucher Rules</span>
            </TabsTrigger>
            <TabsTrigger
              value="currency"
              className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-amber-500 data-[state=active]:text-amber-500 dark:data-[state=active]:text-amber-400 rounded-none font-semibold text-xs h-full px-1 gap-2 transition-all cursor-pointer -mb-[1px]"
            >
              <Coins className="size-3.5 text-amber-500" />
              <span>Currency & Locale</span>
            </TabsTrigger>
          </TabsList>
        </div>

        {/* TAB 1: FISCAL YEAR & LOCK DATES */}
        <TabsContent
          value="fiscal"
          className="space-y-6 mt-0 focus-visible:ring-0"
        >
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left 2 Cols: Main Fiscal Inputs */}
            <div className="lg:col-span-2 space-y-6">
              <Card className="border-border/80 shadow-2xs bg-card">
                <CardHeader className="pb-4">
                  <div className="flex items-center gap-2">
                    <Calendar className="size-4 text-blue-500" />
                    <CardTitle className="text-sm font-bold">
                      Statutory Fiscal Calendar
                    </CardTitle>
                  </div>
                  <CardDescription className="text-xs">
                    Defines the beginning and ending boundaries of your official
                    financial accounting year.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-5">
                  <div className="space-y-2">
                    <Label className="text-xs font-semibold">
                      Fiscal Year End Date
                    </Label>
                    <Select
                      value={config.fiscalYearEnd}
                      onValueChange={(v) =>
                        setConfig({ ...config, fiscalYearEnd: v })
                      }
                    >
                      <SelectTrigger className="h-9 text-xs bg-background border-border">
                        <SelectValue placeholder="Select Fiscal End" />
                      </SelectTrigger>
                      <SelectContent>
                        {FISCAL_PRESETS.map((preset) => (
                          <SelectItem
                            key={preset.key}
                            value={preset.key}
                            className="text-xs"
                          >
                            <span className="font-semibold mr-2">
                              {preset.label}
                            </span>
                            <span className="text-muted-foreground text-[11px]">
                              — {preset.description}
                            </span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-xs font-semibold">
                      Active Fiscal Period Label
                    </Label>
                    <Input
                      value={config.activeFiscalYear}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          activeFiscalYear: e.target.value,
                        })
                      }
                      placeholder="e.g. FY 2026 - 2027"
                      className="h-9 text-xs bg-background border-border"
                    />
                    <p className="text-[11px] text-muted-foreground">
                      Shown across reports, trial balance headers, and the
                      topbar period switcher.
                    </p>
                  </div>
                </CardContent>
              </Card>

              {/* Hard Lock Date Card */}
              <Card className="border-border/80 shadow-2xs bg-card">
                <CardHeader className="pb-4">
                  <div className="flex items-center gap-2">
                    <Lock className="size-4 text-amber-500" />
                    <CardTitle className="text-sm font-bold">
                      Financial Books Lock Date
                    </CardTitle>
                  </div>
                  <CardDescription className="text-xs">
                    Audit security rule: prevents backdating or tampering with
                    transactions in closed periods.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between p-3 rounded-lg border border-border/70 bg-muted/20">
                    <div className="space-y-0.5">
                      <p className="text-xs font-semibold text-foreground">
                        Enforce Hard Lock
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        Block journal posting, payments, or ledger adjustments
                        on or before lock date.
                      </p>
                    </div>
                    <Switch
                      checked={config.enableStrictLock}
                      onCheckedChange={(checked) =>
                        setConfig({ ...config, enableStrictLock: checked })
                      }
                    />
                  </div>

                  <div className="space-y-2">
                    <Label className="text-xs font-semibold">
                      Closing Lock Date
                    </Label>
                    <Input
                      type="date"
                      value={config.lockDate}
                      onChange={(e) =>
                        setConfig({ ...config, lockDate: e.target.value })
                      }
                      disabled={!config.enableStrictLock}
                      className="h-9 text-xs bg-background border-border max-w-sm"
                    />
                    <p className="text-[11px] text-muted-foreground">
                      Auditors typically set this to the last date of the
                      finalized tax filing or audited annual accounts.
                    </p>
                  </div>

                  {periods.length > 0 && (
                    <div className="pt-3 border-t border-border/60 space-y-2.5">
                      <Label className="text-xs font-semibold">
                        Accounting Periods (Server Lock Control)
                      </Label>
                      <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                        {periods.map((p) => (
                          <div
                            key={p.id}
                            className="flex items-center justify-between gap-3 rounded-lg border border-border/60 bg-muted/15 px-3 py-2 text-xs"
                          >
                            <div>
                              <span className="font-semibold text-foreground">
                                {p.name}
                              </span>
                              <span className="text-[11px] text-muted-foreground ml-2 font-mono">
                                {p.start_date} → {p.end_date}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <Badge
                                variant={
                                  p.status === "locked"
                                    ? "destructive"
                                    : "success"
                                }
                                className="h-5 px-2 py-0 text-[10px] capitalize shadow-none"
                              >
                                {p.status || "open"}
                              </Badge>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className="h-7 px-2.5 text-[11px]"
                                onClick={() => handleTogglePeriodLock(p)}
                              >
                                {p.status === "locked" ? "Unlock" : "Lock"}
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Right Col: Quarters Schedule Preview */}
            <div className="space-y-6">
              <Card className="border-border/80 shadow-2xs bg-card">
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-2">
                    <Clock className="size-4 text-emerald-500" />
                    <CardTitle className="text-sm font-bold">
                      Calculated Quarter Schedule
                    </CardTitle>
                  </div>
                  <CardDescription className="text-xs">
                    Dynamic four-quarter breakdown generated from your fiscal
                    end.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {quartersSchedule.map((q) => (
                    <div
                      key={q.quarter}
                      className="p-3 rounded-lg border border-border/60 bg-muted/15 flex items-center justify-between"
                    >
                      <div className="space-y-0.5">
                        <span className="text-xs font-bold text-foreground font-mono">
                          {q.quarter}
                        </span>
                        <p className="text-[11px] text-muted-foreground">
                          {q.label}
                        </p>
                      </div>
                      <Badge
                        variant="outline"
                        className="text-[11px] font-mono bg-background"
                      >
                        {q.range}
                      </Badge>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        {/* TAB 2: DEFAULT SYSTEM ACCOUNTS */}
        <TabsContent
          value="mappings"
          className="space-y-6 mt-0 focus-visible:ring-0"
        >
          <Card className="border-border/80 shadow-2xs bg-card">
            <CardHeader className="pb-4">
              <div className="flex items-center gap-2">
                <Scale className="size-4 text-purple-500" />
                <CardTitle className="text-sm font-bold">
                  Automated Sub-Ledger Account Mappings
                </CardTitle>
              </div>
              <CardDescription className="text-xs">
                Select default General Ledger accounts used when operational
                modules post automatic double-entries.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Accounts Receivable */}
                <div className="space-y-2">
                  <Label className="text-xs font-semibold flex items-center gap-1.5">
                    <Wallet className="size-3.5 text-blue-500" />
                    Accounts Receivable (Customer Credit)
                  </Label>
                  <Select
                    value={config.defaultAccounts.ar}
                    onValueChange={(val) =>
                      setConfig({
                        ...config,
                        defaultAccounts: { ...config.defaultAccounts, ar: val },
                      })
                    }
                  >
                    <SelectTrigger className="h-9 text-xs bg-background border-border">
                      <SelectValue placeholder="Select AR ledger account..." />
                    </SelectTrigger>
                    <SelectContent>
                      {categorizedAccounts.asset.map((a) => (
                        <SelectItem key={a.id} value={a.id} className="text-xs">
                          <span className="font-mono font-bold mr-2">
                            {a.code}
                          </span>
                          <span>{a.name}</span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-[11px] text-muted-foreground">
                    Default: 1100 Accounts Receivable
                  </p>
                </div>

                {/* Accounts Payable */}
                <div className="space-y-2">
                  <Label className="text-xs font-semibold flex items-center gap-1.5">
                    <Building className="size-3.5 text-amber-500" />
                    Accounts Payable (Supplier Debt)
                  </Label>
                  <Select
                    value={config.defaultAccounts.ap}
                    onValueChange={(val) =>
                      setConfig({
                        ...config,
                        defaultAccounts: { ...config.defaultAccounts, ap: val },
                      })
                    }
                  >
                    <SelectTrigger className="h-9 text-xs bg-background border-border">
                      <SelectValue placeholder="Select AP ledger account..." />
                    </SelectTrigger>
                    <SelectContent>
                      {categorizedAccounts.liability.map((a) => (
                        <SelectItem key={a.id} value={a.id} className="text-xs">
                          <span className="font-mono font-bold mr-2">
                            {a.code}
                          </span>
                          <span>{a.name}</span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-[11px] text-muted-foreground">
                    Default: 2100 Accounts Payable
                  </p>
                </div>

                {/* Retained Earnings */}
                <div className="space-y-2">
                  <Label className="text-xs font-semibold flex items-center gap-1.5">
                    <Landmark className="size-3.5 text-purple-500" />
                    Retained Earnings / Closing Bridge
                  </Label>
                  <Select
                    value={config.defaultAccounts.retainedEarnings}
                    onValueChange={(val) =>
                      setConfig({
                        ...config,
                        defaultAccounts: {
                          ...config.defaultAccounts,
                          retainedEarnings: val,
                        },
                      })
                    }
                  >
                    <SelectTrigger className="h-9 text-xs bg-background border-border">
                      <SelectValue placeholder="Select Retained Earnings account..." />
                    </SelectTrigger>
                    <SelectContent>
                      {categorizedAccounts.equity.map((a) => (
                        <SelectItem key={a.id} value={a.id} className="text-xs">
                          <span className="font-mono font-bold mr-2">
                            {a.code}
                          </span>
                          <span>{a.name}</span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-[11px] text-muted-foreground">
                    Default: 3010 Retained Earnings
                  </p>
                </div>

                {/* Inventory Asset */}
                <div className="space-y-2">
                  <Label className="text-xs font-semibold flex items-center gap-1.5">
                    <Layers className="size-3.5 text-blue-500" />
                    Inventory Asset (Stock Valuation)
                  </Label>
                  <Select
                    value={config.defaultAccounts.inventory}
                    onValueChange={(val) =>
                      setConfig({
                        ...config,
                        defaultAccounts: {
                          ...config.defaultAccounts,
                          inventory: val,
                        },
                      })
                    }
                  >
                    <SelectTrigger className="h-9 text-xs bg-background border-border">
                      <SelectValue placeholder="Select Inventory account..." />
                    </SelectTrigger>
                    <SelectContent>
                      {categorizedAccounts.asset.map((a) => (
                        <SelectItem key={a.id} value={a.id} className="text-xs">
                          <span className="font-mono font-bold mr-2">
                            {a.code}
                          </span>
                          <span>{a.name}</span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-[11px] text-muted-foreground">
                    Default: 1200 Inventory Asset
                  </p>
                </div>

                {/* VAT / Sales Tax Payable */}
                <div className="space-y-2">
                  <Label className="text-xs font-semibold flex items-center gap-1.5">
                    <Receipt className="size-3.5 text-rose-500" />
                    VAT / Output Tax Payable
                  </Label>
                  <Select
                    value={config.defaultAccounts.vat}
                    onValueChange={(val) =>
                      setConfig({
                        ...config,
                        defaultAccounts: {
                          ...config.defaultAccounts,
                          vat: val,
                        },
                      })
                    }
                  >
                    <SelectTrigger className="h-9 text-xs bg-background border-border">
                      <SelectValue placeholder="Select Tax liability account..." />
                    </SelectTrigger>
                    <SelectContent>
                      {categorizedAccounts.liability.map((a) => (
                        <SelectItem key={a.id} value={a.id} className="text-xs">
                          <span className="font-mono font-bold mr-2">
                            {a.code}
                          </span>
                          <span>{a.name}</span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-[11px] text-muted-foreground">
                    Default: 2200 VAT Payable
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 3: VOUCHER RULES */}
        <TabsContent
          value="vouchers"
          className="space-y-6 mt-0 focus-visible:ring-0"
        >
          <Card className="border-border/80 shadow-2xs bg-card">
            <CardHeader className="pb-4">
              <div className="flex items-center gap-2">
                <FileText className="size-4 text-emerald-500" />
                <CardTitle className="text-sm font-bold">
                  Voucher Prefix & Balancing Controls
                </CardTitle>
              </div>
              <CardDescription className="text-xs">
                Configure formatting standards and validation constraints for
                double-entry ledger vouchers.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label className="text-xs font-semibold">
                    Manual Journal Prefix
                  </Label>
                  <Input
                    value={config.vouchers.jvPrefix}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        vouchers: {
                          ...config.vouchers,
                          jvPrefix: e.target.value,
                        },
                      })
                    }
                    placeholder="e.g. JV-"
                    className="h-9 text-xs bg-background border-border font-mono max-w-xs"
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Generates voucher numbers like: {config.vouchers.jvPrefix}
                    2026-0001
                  </p>
                </div>

                <div className="flex items-center justify-between p-3.5 rounded-lg border border-border/70 bg-muted/20">
                  <div className="space-y-0.5">
                    <p className="text-xs font-semibold text-foreground">
                      Strict Double-Entry Enforcement
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Prevent vouchers from posting if total Debits do not equal
                      total Credits.
                    </p>
                  </div>
                  <Switch
                    checked={config.vouchers.enforceDoubleEntry}
                    onCheckedChange={(checked) =>
                      setConfig({
                        ...config,
                        vouchers: {
                          ...config.vouchers,
                          enforceDoubleEntry: checked,
                        },
                      })
                    }
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 4: CURRENCY & LOCALE */}
        <TabsContent
          value="currency"
          className="space-y-6 mt-0 focus-visible:ring-0"
        >
          <Card className="border-border/80 shadow-2xs bg-card">
            <CardHeader className="pb-4">
              <div className="flex items-center gap-2">
                <Coins className="size-4 text-amber-500" />
                <CardTitle className="text-sm font-bold">
                  Base Currency & Exchange Rates
                </CardTitle>
              </div>
              <CardDescription className="text-xs">
                Manage your organization base currency and historical
                multi-currency exchange rates.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="p-4 rounded-xl border border-border/70 bg-muted/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <span className="text-xs font-semibold text-muted-foreground block">
                    Active Base Currency
                  </span>
                  <span className="text-2xl font-bold font-sans text-foreground mt-0.5 block">
                    {baseCurrency}
                  </span>
                  <p className="text-[11px] text-muted-foreground mt-1">
                    All ledger balances, trial balances, and financial
                    statements report in this base currency.
                  </p>
                </div>

                {currencies.length > 0 && (
                  <div className="w-full sm:w-56 space-y-1.5">
                    <Label className="text-[11px] font-medium text-muted-foreground">
                      Change Base Currency
                    </Label>
                    <Select
                      value={baseCurrency}
                      onValueChange={handleUpdateBaseCurrency}
                    >
                      <SelectTrigger className="h-9 text-xs bg-background border-border">
                        <SelectValue placeholder="Select currency" />
                      </SelectTrigger>
                      <SelectContent>
                        {currencies.map((c) => (
                          <SelectItem
                            key={c.code}
                            value={c.code}
                            className="text-xs"
                          >
                            <span className="font-mono font-semibold mr-2">
                              {c.code}
                            </span>
                            <span>{c.name}</span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>

              <form
                onSubmit={handleAddExchangeRate}
                className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end p-4 rounded-xl border border-border/60 bg-background"
              >
                <div className="space-y-1">
                  <Label className="text-[11px] font-medium">
                    From Currency
                  </Label>
                  <Select
                    value={newRate.from_currency}
                    onValueChange={(val) =>
                      setNewRate((prev) => ({ ...prev, from_currency: val }))
                    }
                  >
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(currencies.length
                        ? currencies
                        : [
                            { code: "USD", name: "US Dollar" },
                            { code: "EUR", name: "Euro" },
                            { code: "GBP", name: "Pound" },
                          ]
                      ).map((c) => (
                        <SelectItem
                          key={c.code}
                          value={c.code}
                          className="text-xs"
                        >
                          {c.code}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px] font-medium">
                    Rate (to {baseCurrency})
                  </Label>
                  <Input
                    type="number"
                    step="0.0001"
                    min="0"
                    placeholder="e.g. 300.50"
                    value={newRate.rate}
                    onChange={(e) =>
                      setNewRate((prev) => ({ ...prev, rate: e.target.value }))
                    }
                    className="h-8 text-xs tabular-nums"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px] font-medium">
                    Effective Date
                  </Label>
                  <Input
                    type="date"
                    value={newRate.rate_date}
                    onChange={(e) =>
                      setNewRate((prev) => ({
                        ...prev,
                        rate_date: e.target.value,
                      }))
                    }
                    className="h-8 text-xs"
                  />
                </div>
                <Button
                  type="submit"
                  size="sm"
                  disabled={rateSaving}
                  className="h-8 text-xs"
                >
                  {rateSaving ? "Saving..." : "Add Rate"}
                </Button>
              </form>

              {exchangeRates.length > 0 && (
                <div className="space-y-2">
                  <Label className="text-xs font-semibold">
                    Saved Exchange Rates
                  </Label>
                  <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                    {exchangeRates.map((r) => (
                      <div
                        key={r.id}
                        className="flex items-center justify-between rounded-lg border border-border/60 bg-muted/15 px-3 py-2 text-xs"
                      >
                        <span className="font-mono font-semibold">
                          1 {r.from_currency} = {Number(r.rate).toFixed(4)}{" "}
                          {r.to_currency}
                        </span>
                        <span className="text-[11px] text-muted-foreground font-mono">
                          {r.rate_date}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
