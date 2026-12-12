"use client";

import { useState, useEffect } from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { 
  Brain, 
  Sparkles, 
  Zap, 
  Eye, 
  EyeOff, 
  CheckCircle2, 
  AlertCircle,
  Save,
  Network,
  ShieldCheck,
  ChevronRight,
  Lock,
  ArrowUpCircle,
  Cpu,
  BarChart3,
  Key,
  Building2,
  User,
  Clock,
  Activity,
  FileText,
  History
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { useSession } from "next-auth/react";
import { usePermission } from "@/hooks/use-permission";
import { PERMISSIONS } from "@/lib/permissions";
import { useAppSettings } from "@/app/hooks/useAppSettings";

const SectionHeader = ({ icon: Icon, title, description }) => (
  <div className="flex items-center gap-3 mb-5">
    <div className="p-2 rounded-lg bg-emerald-500/10 shrink-0">
      <Icon className="w-4 h-4 text-emerald-500" />
    </div>
    <div className="flex flex-col gap-0.5">
      <h3 className="text-sm font-semibold text-slate-900 dark:text-white leading-tight">{title}</h3>
      {description && <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">{description}</p>}
    </div>
  </div>
);

export function AiSettings() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();

  const { business, isLoading: isSettingsLoading } = useAppSettings();
  const isEssential = business?.subscription_tier === 'Essential';

  const { data: session } = useSession();
  const { hasPermission } = usePermission();
  const [loading, setLoading] = useState(false);
  const [testing, setTesting] = useState(null); // 'openai' | 'claude'
  const [verified, setVerified] = useState({ openai: false, claude: false });
  const [showKey, setShowKey] = useState(false);
  const [activeProvider, setActiveProvider] = useState("openai");
  const [activeTab, setActiveTab] = useState(searchParams.get("subtab") || "config"); // "config" | "usage"

  useEffect(() => {
    const subtab = searchParams.get("subtab");
    if (subtab && (subtab === "config" || subtab === "usage")) {
      setActiveTab(subtab);
    }
  }, [searchParams]);

  useEffect(() => {
    const subTitle = activeTab === "usage" ? "Organization Usage & History - AI" : "AI Intelligence Configuration";
    document.title = `${subTitle} | Settings`;
  }, [activeTab]);

  const handleSubTabChange = (tabKey) => {
    setActiveTab(tabKey);
    const params = new URLSearchParams(searchParams.toString());
    params.set("tab", "ai");
    params.set("subtab", tabKey);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };
  const [settings, setSettings] = useState({
    openai_key: "",
    claude_key: "",
    active_model: "gpt-4o",
    enabled_features: ["ocr", "predictions"]
  });

  const [aiUsageStats, setAiUsageStats] = useState(null);
  const [orgSummaries, setOrgSummaries] = useState([]);
  const [aiLogs, setAiLogs] = useState([]);

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const token = session?.user?.accessToken || session?.accessToken;
        const [settingsRes, usageRes] = await Promise.all([
          fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/settings/ai`, {
            headers: { Authorization: `Bearer ${token}` }
          }),
          fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/ai/usage`, {
            headers: { Authorization: `Bearer ${token}` }
          })
        ]);

        const result = await settingsRes.json();
        if (settingsRes.ok && result.data) {
          setSettings(prev => ({ ...prev, ...result.data }));
          if (result.data.openai_key) setVerified(v => ({ ...v, openai: true }));
          if (result.data.claude_key) setVerified(v => ({ ...v, claude: true }));
        }

        const usageResult = await usageRes.json();
        if (usageRes.ok && usageResult.data) {
          setAiUsageStats(usageResult.data.stats);
          setOrgSummaries(usageResult.data.org_summaries || []);
          setAiLogs(usageResult.data.logs || []);
        }
      } catch (err) {
        console.error("Failed to fetch AI settings & usage", err);
      }
    };
    if (session) fetchSettings();
  }, [session]);

  if (isSettingsLoading) return (
    <div className="flex flex-col items-center justify-center p-12 gap-3">
      <Zap className="w-6 h-6 animate-spin text-emerald-500" />
      <p className="text-xs text-slate-500 font-medium">Loading AI settings...</p>
    </div>
  );

  if (isEssential) {
    return (
      <div className="space-y-6">
        <Card className="bg-white dark:bg-[#1a1b1e] border-slate-200 dark:border-[#2a2b2e] shadow-none rounded-md overflow-hidden">
          <CardContent className="p-8 flex flex-col items-center text-center space-y-5">
            <div className="p-3 bg-amber-500/10 rounded-full">
              <Lock className="w-8 h-8 text-amber-600 dark:text-amber-500" />
            </div>
            <div className="space-y-1.5 max-w-lg">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">AI Capabilities Restricted</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed font-medium">
                Your organization is currently on the <span className="font-semibold text-amber-600 dark:text-amber-500">Essential Plan</span>. 
                Upgrade to Professional to unlock cognitive AI product generation, predictive analytics, and invoice OCR scanning.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full max-w-xl pt-2 text-left">
              <div className="p-4 bg-slate-50 dark:bg-[#141518]/50 border border-slate-200/60 dark:border-[#2a2b2e] rounded-md flex items-start gap-3">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-white">Neural OCR Vision</div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed font-medium">Extract structured product data and supplier details from physical invoices automatically.</p>
                </div>
              </div>
              <div className="p-4 bg-slate-50 dark:bg-[#141518]/50 border border-slate-200/60 dark:border-[#2a2b2e] rounded-md flex items-start gap-3">
                <CheckCircle2 className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-white">Predictive Analytics</div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed font-medium">Leverage AI for inventory demand forecasting and automated product categorization.</p>
                </div>
              </div>
            </div>

            <div className="pt-2">
              <Button 
                size="sm"
                className="h-9 px-5 bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-xs gap-2 rounded-md transition-all" 
                onClick={() => (window.location.href = '/settings?tab=subscription')}
              >
                <ArrowUpCircle className="w-4 h-4" /> Upgrade To Professional
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const testConnection = async (provider) => {
    setTesting(provider);
    try {
      const token = session?.user?.accessToken || session?.accessToken;
      const key = provider === 'openai' ? settings.openai_key : settings.claude_key;
      
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/settings/test-connection`, {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}` 
        },
        body: JSON.stringify({
          type: "ai",
          provider,
          config: { apiKey: key }
        })
      });

      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Connection failed");

      setVerified(v => ({ ...v, [provider]: true }));
      toast.success(`${provider.toUpperCase()} Connection Verified`, {
        description: "API key is valid and operational.",
        icon: <CheckCircle2 className="w-4 h-4 text-emerald-500" />
      });
    } catch (err) {
      setVerified(v => ({ ...v, [provider]: false }));
      toast.error("AI Connection Failed", {
        description: err.message,
        icon: <AlertCircle className="w-4 h-4 text-rose-500" />
      });
    } finally {
      setTesting(null);
    }
  };

  const handleSave = async () => {
    setLoading(true);
    try {
      const token = session?.user?.accessToken || session?.accessToken;
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/settings/ai`, {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}` 
        },
        body: JSON.stringify({
          category: "ai",
          settings_data: settings
        })
      });

      if (!response.ok) throw new Error("Failed to save AI configuration");
      
      const result = await response.json();
      if (result.data) {
        setSettings(prev => ({ ...prev, ...result.data }));
      }

      toast.success("AI Settings Saved Successfully");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const providers = [
    { 
      id: "openai", 
      name: "OpenAI", 
      desc: "GPT-4o & Vision models", 
      icon: Sparkles,
      models: ["gpt-4o", "gpt-4o-mini"]
    },
    { 
      id: "claude", 
      name: "Anthropic", 
      desc: "Claude 3.5 Sonnet & Haiku", 
      icon: Brain,
      models: ["claude-3-5-sonnet-20240620", "claude-3-haiku-20240307"]
    }
  ];

  const currentProvider = providers.find(p => p.id === activeProvider);

  // Compute overall fallback org summary if stats are zero
  const activeOrgName = session?.user?.organization_name || session?.user?.organization?.name || "Main Enterprise";
  const displayOrgSummaries = (orgSummaries && orgSummaries.length > 0) ? orgSummaries : [
    {
      organization_id: session?.user?.organization_id || "default",
      organization_name: activeOrgName,
      total_tokens: aiUsageStats?.total_tokens || 0,
      prompt_tokens: aiUsageStats?.prompt_tokens || 0,
      completion_tokens: aiUsageStats?.completion_tokens || 0,
      total_requests: aiUsageStats?.total_requests || (aiLogs?.length || 0),
      last_used_at: aiUsageStats?.last_used_at || (aiLogs && aiLogs[0]?.created_at) || new Date()
    }
  ];

  return (
    <div className="space-y-6">
      
      {/* ─── STYLED TAB HEADER BANNER ─── */}
      <div className="bg-white dark:bg-[#1a1b1e] border border-[#e1e3e5] dark:border-[#2a2b2e] rounded-2xl p-5 shadow-xs flex items-center justify-between">
        <div className="flex items-center gap-3.5">
          <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400">
            <Brain className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-gray-900 dark:text-[#f3f4f6] tracking-tight">AI Intelligence & Usage Tracking</h2>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20 uppercase tracking-wider">
                Organization Level
              </span>
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 font-medium">
              Global report styles, neural API key configuration, and detailed per-organization audit logs.
            </p>
          </div>
        </div>
        <Button 
          onClick={handleSave} 
          disabled={loading || !hasPermission(PERMISSIONS.SETTINGS_AI)} 
          className="h-9 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs gap-2 rounded-lg transition-all shrink-0 shadow-xs"
        >
          {loading ? <Zap className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
          Save Configuration
        </Button>
      </div>

      {/* ─── SUB-TABS NAVIGATION ─── */}
      <div className="flex items-center gap-2 border-b border-[#e1e3e5] dark:border-[#2a2b2e] pb-3">
        <button
          type="button"
          onClick={() => handleSubTabChange("config")}
          className={cn(
            "px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2",
            activeTab === "config"
              ? "bg-emerald-600 text-white shadow-xs"
              : "bg-white dark:bg-[#1a1b1e] border border-[#e1e3e5] dark:border-[#2a2b2e] text-gray-600 dark:text-gray-400 hover:bg-[#e8eaec]/60 dark:hover:bg-[#25272c]/50"
          )}
        >
          <Cpu className="w-4 h-4" />
          AI Engine Configuration
        </button>
        <button
          type="button"
          onClick={() => handleSubTabChange("usage")}
          className={cn(
            "px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2",
            activeTab === "usage"
              ? "bg-emerald-600 text-white shadow-xs"
              : "bg-white dark:bg-[#1a1b1e] border border-[#e1e3e5] dark:border-[#2a2b2e] text-gray-600 dark:text-gray-400 hover:bg-[#e8eaec]/60 dark:hover:bg-[#25272c]/50"
          )}
        >
          <BarChart3 className="w-4 h-4" />
          Organization Usage & History
          {aiLogs && aiLogs.length > 0 && (
            <span className="ml-1 bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded-full text-[10px]">
              {aiLogs.length}
            </span>
          )}
        </button>
      </div>

      {activeTab === "config" ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* LEFT COLUMN: PROVIDER SELECTOR & METRICS */}
          <div className="space-y-6">
            <Card className="bg-white dark:bg-[#1a1b1e] border-[#e1e3e5] dark:border-[#2a2b2e] shadow-none rounded-xl">
              <CardContent className="p-5">
                <SectionHeader icon={Cpu} title="Select AI Provider" description="Choose provider to configure credentials" />
                <div className="space-y-2">
                  {providers.map((p) => {
                    const ProviderIcon = p.icon;
                    return (
                      <button
                        key={p.id}
                        onClick={() => setActiveProvider(p.id)}
                        className={cn(
                          "w-full py-2.5 px-3 rounded-lg text-left border transition-all flex items-center justify-between group",
                          activeProvider === p.id 
                            ? "border-emerald-500/50 bg-emerald-50/50 dark:bg-emerald-950/20 text-emerald-700 dark:text-emerald-400 font-medium" 
                            : "border-[#e1e3e5] dark:border-[#2a2b2e] bg-slate-50/50 dark:bg-[#141518]/60 hover:bg-slate-100 dark:hover:bg-[#202226] text-slate-700 dark:text-slate-300"
                        )}
                      >
                        <div className="flex items-center gap-3">
                          <ProviderIcon className={cn("w-4 h-4 shrink-0", activeProvider === p.id ? "text-emerald-600 dark:text-emerald-400" : "text-slate-400")} />
                          <div>
                            <div className="flex items-center gap-1.5">
                              <p className="text-xs font-semibold">{p.name}</p>
                              {verified[p.id] && <CheckCircle2 className="w-3 h-3 text-emerald-500" />}
                            </div>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">{p.desc}</p>
                          </div>
                        </div>
                        <ChevronRight className={cn("w-4 h-4 transition-transform shrink-0", activeProvider === p.id ? "text-emerald-600 dark:text-emerald-400 translate-x-0.5" : "text-slate-400 opacity-0 group-hover:opacity-100")} />
                      </button>
                    );
                  })}
                </div>
              </CardContent>
            </Card>

            {/* USAGE METRICS */}
            <Card className="bg-white dark:bg-[#1a1b1e] border-[#e1e3e5] dark:border-[#2a2b2e] shadow-none rounded-xl">
              <CardContent className="p-5">
                <SectionHeader icon={BarChart3} title="Usage Metrics" description="Token consumption for current organization" />
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 bg-slate-50/60 dark:bg-[#141518]/60 border border-[#e1e3e5] dark:border-[#2a2b2e] rounded-lg">
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Total Tokens</p>
                    <p className="text-sm font-semibold text-emerald-600 dark:text-emerald-400 mt-0.5">
                      {((aiUsageStats?.total_tokens ?? settings.usage_stats?.total_tokens) || 0).toLocaleString()}
                    </p>
                  </div>
                  <div className="p-3 bg-slate-50 dark:bg-[#141518]/40 border border-slate-100 dark:border-[#2a2b2e]/60 rounded-md">
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Requests</p>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">
                      {((aiUsageStats?.total_requests ?? settings.usage_stats?.total_requests) || (aiLogs?.length || 0)).toLocaleString()}
                    </p>
                  </div>
                </div>
                <div className="mt-3 pt-3 border-t border-slate-100 dark:border-[#2a2b2e] space-y-1.5">
                  <div className="flex justify-between items-center text-[11px]">
                    <span className="text-slate-500 dark:text-slate-400 font-medium">Input Tokens</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {((aiUsageStats?.prompt_tokens ?? settings.usage_stats?.prompt_tokens) || 0).toLocaleString()}
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-[11px]">
                    <span className="text-slate-500 dark:text-slate-400 font-medium">Output Tokens</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {((aiUsageStats?.completion_tokens ?? settings.usage_stats?.completion_tokens) || 0).toLocaleString()}
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* RIGHT COLUMN: PROVIDER CONFIG & MODELS */}
          <div className="md:col-span-2 space-y-6">
            <Card className="bg-white dark:bg-[#1a1b1e] border-slate-200 dark:border-[#2a2b2e] shadow-none rounded-md">
              <CardContent className="p-6 space-y-6">
                <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-[#2a2b2e]">
                  <SectionHeader icon={Key} title={`${currentProvider.name} Credentials`} description={`Manage API key for ${currentProvider.name}`} />
                  {verified[activeProvider] && (
                    <Badge variant="outline" className="border-emerald-500/30 text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/30 text-[10px] font-semibold">
                      Verified
                    </Badge>
                  )}
                </div>

                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <div className="flex justify-between items-center">
                      <label className="text-xs font-medium text-slate-700 dark:text-slate-300">API Secret Key</label>
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        onClick={() => setShowKey(!showKey)}
                        className="h-7 text-[11px] font-medium gap-1.5 text-slate-500 hover:text-slate-800 dark:hover:text-white"
                      >
                        {showKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        {showKey ? "Hide" : "Show Key"}
                      </Button>
                    </div>
                    <div className="flex gap-2">
                      <Input 
                        type={showKey ? "text" : "password"}
                        placeholder={activeProvider === 'openai' ? "sk-..." : "sk-ant-..."}
                        value={activeProvider === 'openai' ? settings.openai_key : settings.claude_key}
                        onChange={(e) => setSettings(s => ({ ...s, [`${activeProvider}_key`]: e.target.value }))}
                        className="h-9 bg-white dark:bg-[#141518] border-slate-200 dark:border-[#2a2b2e] font-mono text-xs focus-visible:ring-emerald-500/20"
                      />
                      <Button 
                        variant="outline" 
                        className="h-9 border-slate-200 dark:border-[#2a2b2e] text-slate-700 dark:text-slate-300 font-medium text-xs px-4 shrink-0 gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
                        onClick={() => testConnection(activeProvider)}
                        disabled={testing === activeProvider || !hasPermission(PERMISSIONS.SETTINGS_AI)}
                      >
                        {testing === activeProvider ? <Zap className="w-3.5 h-3.5 animate-spin text-emerald-500" /> : <Network className="w-3.5 h-3.5 text-emerald-600" />}
                        Test
                      </Button>
                    </div>
                  </div>

                  {!verified[activeProvider] && (
                    <div className="p-3 bg-amber-50/50 dark:bg-amber-950/20 rounded-md border border-amber-200/60 dark:border-amber-900/40 flex items-start gap-2.5">
                      <ShieldCheck className="w-4 h-4 text-amber-600 dark:text-amber-500 shrink-0 mt-0.5" />
                      <p className="text-[11px] text-amber-800 dark:text-amber-400 font-medium leading-relaxed">
                        Enter your API key and click "Test" to verify connectivity and enable model selection.
                      </p>
                    </div>
                  )}

                  {/* MODEL SELECTION */}
                  {verified[activeProvider] && (
                    <div className="space-y-3 pt-4 border-t border-slate-100 dark:border-[#2a2b2e]">
                      <div className="space-y-0.5">
                        <h4 className="text-xs font-semibold text-slate-900 dark:text-white">Active Cognitive Model</h4>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">Select the default model for product generation & processing</p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {currentProvider.models.map((model) => (
                          <button
                            key={model}
                            onClick={() => setSettings(s => ({ ...s, active_model: model }))}
                            className={cn(
                              "flex items-center justify-between p-3 rounded-md border text-left transition-all",
                              settings.active_model === model 
                                ? "border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/20 text-slate-900 dark:text-white" 
                                : "border-slate-200 dark:border-[#2a2b2e] bg-white dark:bg-[#141518] hover:bg-slate-50 dark:hover:bg-slate-800/40 text-slate-700 dark:text-slate-300"
                            )}
                          >
                            <div className="space-y-1">
                              <p className="text-xs font-semibold">{model}</p>
                              <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">
                                {model.includes('mini') || model.includes('haiku') ? 'Fast & Economical' : 'High Performance'}
                              </p>
                            </div>
                            {settings.active_model === model && <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      ) : (
        /* ORGANIZATION USAGE & AUDIT ANALYTICS TAB */
        <div className="space-y-6">
          {/* ORG SUMMARIES CARDS */}
          <div className="space-y-3">
            <SectionHeader icon={Building2} title="Organization Usage Summaries" description="Token consumption aggregated per tenant organization" />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {displayOrgSummaries.map((org, idx) => {
                const lastUsedStr = org.last_used_at 
                  ? new Date(org.last_used_at).toLocaleString() 
                  : (aiLogs && aiLogs[0]?.created_at ? new Date(aiLogs[0].created_at).toLocaleString() : 'Never');

                return (
                  <Card key={org.organization_id || idx} className="bg-white dark:bg-[#1a1b1e] border-slate-200 dark:border-[#2a2b2e] shadow-none rounded-lg overflow-hidden">
                    <CardContent className="p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Building2 className="w-4 h-4 text-emerald-500 shrink-0" />
                          <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{org.organization_name}</p>
                        </div>
                        <Badge variant="outline" className="text-[10px] border-emerald-500/30 text-emerald-600 dark:text-emerald-400 bg-emerald-50/50 dark:bg-emerald-950/30">
                          {org.total_requests || 0} Requests
                        </Badge>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t border-slate-100 dark:border-[#2a2b2e]">
                        <div>
                          <p className="text-[10px] text-slate-500 font-medium">Total Tokens</p>
                          <p className="font-bold text-emerald-600 dark:text-emerald-400">{org.total_tokens.toLocaleString()}</p>
                        </div>
                        <div>
                          <p className="text-[10px] text-slate-500 font-medium">Last Usage Date & Time</p>
                          <p className="font-semibold text-slate-700 dark:text-slate-300 text-[10px] flex items-center gap-1 mt-0.5">
                            <Clock className="w-3 h-3 text-slate-400 shrink-0" />
                            {lastUsedStr}
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>

          {/* DETAILED AUDIT LOG TABLE */}
          <Card className="bg-white dark:bg-[#1a1b1e] border-slate-200 dark:border-[#2a2b2e] shadow-none rounded-lg overflow-hidden">
            <CardContent className="p-5 space-y-4">
              <SectionHeader icon={Activity} title="AI Request History & Audit Logs" description="Real-time request trace including organization, user, timestamp, and token usage" />
              
              <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-[#2a2b2e]">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-[#141518] border-b border-slate-200 dark:border-[#2a2b2e] text-slate-500 dark:text-slate-400 font-semibold">
                      <th className="py-2.5 px-3">Date & Time</th>
                      <th className="py-2.5 px-3">Organization</th>
                      <th className="py-2.5 px-3">User</th>
                      <th className="py-2.5 px-3">Action / Feature</th>
                      <th className="py-2.5 px-3">Model</th>
                      <th className="py-2.5 px-3 text-right">Tokens (Prompt / Comp / Total)</th>
                      <th className="py-2.5 px-3 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {aiLogs && aiLogs.length > 0 ? (
                      aiLogs.map((log, idx) => {
                        const dateStr = log.created_at ? new Date(log.created_at).toLocaleString() : '-';
                        const orgName = log.organization?.name || activeOrgName;
                        const userName = log.user ? (log.user.name || `${log.user.first_name || ''} ${log.user.last_name || ''}`.trim() || log.user.email) : 'System Admin';
                        const actionName = log.metadata?.feature || log.action || 'AI Request';
                        const modelName = log.metadata?.model || 'gpt-4o-mini';
                        const usageInfo = log.metadata?.usage || {};
                        const promptTokens = usageInfo.prompt_tokens || 0;
                        const compTokens = usageInfo.completion_tokens || 0;
                        const totalTokens = usageInfo.total_tokens || 0;

                        return (
                          <tr key={log.id || idx} className="hover:bg-slate-50/50 dark:hover:bg-slate-950/50 transition-colors">
                            <td className="py-2.5 px-3 font-medium text-slate-600 dark:text-slate-400 flex items-center gap-1.5 whitespace-nowrap">
                              <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              {dateStr}
                            </td>
                            <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                              <div className="flex items-center gap-1.5">
                                <Building2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                                {orgName}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                              <div className="flex items-center gap-1.5">
                                <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                {userName}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <Badge variant="outline" className="text-[10px] border-emerald-500/30 text-emerald-700 dark:text-emerald-300 bg-emerald-50/50 dark:bg-emerald-950/30">
                                {actionName}
                              </Badge>
                            </td>
                            <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600 dark:text-slate-400 whitespace-nowrap">
                              {modelName}
                            </td>
                            <td className="py-2.5 px-3 text-right font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                              <span className="text-slate-400 font-normal">{promptTokens} / {compTokens} = </span>
                              <span className="text-emerald-600 dark:text-emerald-400 font-bold">{totalTokens}</span>
                            </td>
                            <td className="py-2.5 px-3 text-center whitespace-nowrap">
                              <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-none text-[10px]">
                                Success
                              </Badge>
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={7} className="py-8 text-center text-slate-400 font-medium text-xs">
                          No AI activity logs recorded yet. Run AI Autofill or AI Translation to populate activity traces.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
