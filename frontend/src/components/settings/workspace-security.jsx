"use client";

import { useSession } from "next-auth/react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { useTranslation } from "@/hooks/useTranslation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ShieldCheck,
  ShieldAlert,
  KeyRound,
  Lock,
  Globe,
  Clock,
  Fingerprint,
  Plus,
  Trash2,
  CheckCircle2,
  ArrowRight,
  Loader2,
  Sparkles,
  Smartphone,
  Shield,
  Activity,
  Network,
  X,
  UserCheck,
} from "lucide-react";
import { cn } from "@/lib/utils";

const API = process.env.NEXT_PUBLIC_API_BASE_URL;

const chipColors = {
  emerald: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
  indigo: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/20",
  violet: "bg-violet-500/10 text-violet-600 dark:text-violet-400 border-violet-500/20",
  blue: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20",
  rose: "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20",
  amber: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20",
};

function SectionCard({
  icon: Icon,
  title,
  subtitle,
  children,
  accent = "emerald",
  headerAction,
}) {
  return (
    <div className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden transition-all duration-300 hover:shadow-md">
      <div className="px-6 py-5 border-b border-border flex items-center justify-between gap-4 bg-muted/20">
        <div className="flex items-center gap-3.5">
          <div className={cn("p-2.5 rounded-xl border", chipColors[accent])}>
            <Icon className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-foreground tracking-tight flex items-center gap-2">
              {title}
            </h3>
            {subtitle && (
              <p className="text-xs text-muted-foreground mt-0.5 font-medium">
                {subtitle}
              </p>
            )}
          </div>
        </div>
        {headerAction}
      </div>
      <div className="p-6">{children}</div>
    </div>
  );
}

function SettingRow({ title, desc, children, last }) {
  return (
    <div
      className={cn(
        "flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-4 transition-colors",
        !last && "border-b border-border/60"
      )}
    >
      <div className="space-y-0.5 flex-1 min-w-0">
        <p className="text-sm font-semibold text-foreground tracking-tight">
          {title}
        </p>
        {desc && (
          <p className="text-xs text-muted-foreground leading-relaxed">
            {desc}
          </p>
        )}
      </div>
      <div className="shrink-0 flex items-center">{children}</div>
    </div>
  );
}

export function WorkspaceSecuritySettings() {
  const { data: session, status } = useSession();
  const { t } = useTranslation();
  const router = useRouter();

  const api = useMemo(
    () => ({
      Authorization: `Bearer ${session?.accessToken}`,
      "Content-Type": "application/json",
    }),
    [session?.accessToken]
  );
  const authed = status === "authenticated" && !!session?.accessToken;

  const [loading, setLoading] = useState(true);
  const [savingField, setSavingField] = useState(null);
  const [policy, setPolicy] = useState({});
  const [sso, setSso] = useState({});
  const [lifetimes, setLifetimes] = useState({});
  const [ipInput, setIpInput] = useState("");

  const load = useCallback(async () => {
    if (!authed) return;
    setLoading(true);
    try {
      const [secRes, polRes] = await Promise.all([
        fetch(`${API}/settings/security`, { headers: api }),
        fetch(`${API}/auth/auth-policy`, { headers: api }),
      ]);
      const [sec, pol] = await Promise.all([
        secRes.json().catch(() => ({})),
        polRes.json().catch(() => ({})),
      ]);
      if (secRes.ok && sec?.data) {
        setPolicy(sec.data.securityPolicies || {});
        setSso(sec.data.securitySso || {});
      }
      if (polRes.ok) setLifetimes(pol?.data || {});
    } catch (err) {
      toast.error(err.message || "Failed to load security settings");
    } finally {
      setLoading(false);
    }
  }, [api, authed]);

  useEffect(() => {
    load();
  }, [load]);

  const save = async (patch, successMsg, keyName) => {
    if (keyName) setSavingField(keyName);
    try {
      const res = await fetch(`${API}/settings/security`, {
        method: "POST",
        headers: api,
        body: JSON.stringify(patch),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.status !== "success")
        throw new Error(data.message || "Failed to save settings");
      const c = data.data || {};
      if (c.securityPolicies) setPolicy(c.securityPolicies);
      if (c.securitySso) setSso(c.securitySso);
      if (successMsg) toast.success(successMsg);
    } catch (err) {
      toast.error(err.message || "Save failed");
    } finally {
      setSavingField(null);
    }
  };

  const handleAddIp = () => {
    const val = ipInput.trim();
    if (!val) return;
    if ((sso.trustedIps || []).includes(val)) {
      toast.error("This IP or subnet is already in your trusted list");
      return;
    }
    save(
      {
        securitySso: {
          trustedIps: [...(sso.trustedIps || []), val],
        },
      },
      t("security.trusted_networks_desc") || "Trusted network IP added",
      "add_ip"
    );
    setIpInput("");
  };

  const handleRemoveIp = (ip) => {
    save(
      {
        securitySso: {
          trustedIps: (sso.trustedIps || []).filter((x) => x !== ip),
        },
      },
      "Trusted network IP removed",
      `remove_ip_${ip}`
    );
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 space-y-4">
        <Loader2 className="w-8 h-8 text-emerald-500 animate-spin" />
        <p className="text-sm font-medium text-muted-foreground animate-pulse">
          {t("common.loading") || "Loading workspace security specifications…"}
        </p>
      </div>
    );
  }

  const isStrictPolicy = policy.minLength >= 10 && policy.requireNumber && policy.requireSymbol;
  const trustedIpCount = (sso.trustedIps || []).length;

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-300">
      {/* Hero Overview Header */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 border border-slate-800 p-6 md:p-8 text-white shadow-xl">
        <div className="absolute top-0 right-0 -mt-8 -mr-8 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-1/3 -mb-8 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{t("security.title") || "Workspace Security Nexus"}</span>
            </div>
            <h2 className="text-2xl md:text-3xl font-extrabold tracking-tight text-white">
              Enterprise Authentication & Protection
            </h2>
            <p className="text-sm text-slate-300 max-w-2xl leading-relaxed">
              {t("security.subtitle") ||
                "Configure password complexity rules, Single Sign-On (SSO) enforcement, trusted network subnets, and security token lifetimes across your organization."}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 shrink-0">
            <div className="bg-slate-950/60 backdrop-blur border border-slate-800 rounded-xl p-3 flex flex-col items-start min-w-[130px]">
              <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-400">
                Password Policy
              </span>
              <span className="text-sm font-bold text-emerald-400 mt-1 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5" />
                {isStrictPolicy
                  ? (t("security.status_strict") || "Strict Enforced")
                  : (t("security.status_standard") || "Standard Policy")}
              </span>
            </div>

            <div className="bg-slate-950/60 backdrop-blur border border-slate-800 rounded-xl p-3 flex flex-col items-start min-w-[130px]">
              <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-400">
                Google SSO
              </span>
              <span className="text-sm font-bold text-indigo-400 mt-1 flex items-center gap-1.5">
                <Fingerprint className="w-3.5 h-3.5" />
                {sso.required
                  ? (t("security.status_sso_enforced") || "SSO Required")
                  : (t("security.status_sso_optional") || "SSO Optional")}
              </span>
            </div>

            <div className="bg-slate-950/60 backdrop-blur border border-slate-800 rounded-xl p-3 flex flex-col items-start min-w-[130px]">
              <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-400">
                IP Whitelist
              </span>
              <span className="text-sm font-bold text-violet-400 mt-1 flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5" />
                {trustedIpCount > 0
                  ? `${trustedIpCount} IP${trustedIpCount > 1 ? "s" : ""}`
                  : (t("security.ip_unrestricted") || "Unrestricted")}
              </span>
            </div>

            <div className="bg-slate-950/60 backdrop-blur border border-slate-800 rounded-xl p-3 flex flex-col items-start min-w-[130px]">
              <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-400">
                Token Expiry
              </span>
              <span className="text-sm font-bold text-blue-400 mt-1 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                {lifetimes.accessTokenLifetime || "15m"} / {lifetimes.refreshTokenLifetime || "7d"}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 1. Password Policy */}
      <SectionCard
        icon={KeyRound}
        title={t("security.password_policy") || "Password Policy"}
        subtitle={
          t("security.password_policy_desc") ||
          "Enforced automatically on every user when creating or changing passwords."
        }
        accent="emerald"
        headerAction={
          isStrictPolicy ? (
            <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 gap-1">
              <CheckCircle2 className="w-3 h-3" /> Strict Security
            </Badge>
          ) : (
            <Badge variant="outline" className="text-xs">
              Standard Security
            </Badge>
          )
        }
      >
        <div className="space-y-4">
          <SettingRow
            title={t("security.min_length") || "Minimum Password Length"}
            desc={
              t("security.min_length_desc") ||
              "Shortest accepted character count for user passwords."
            }
          >
            <Select
              value={String(policy.minLength || 8)}
              onValueChange={(v) =>
                save(
                  { securityPolicies: { minLength: Number(v) } },
                  "Minimum password length updated",
                  "minLength"
                )
              }
            >
              <SelectTrigger className="w-32 h-9 text-xs font-semibold">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[6, 8, 10, 12, 14].map((n) => (
                  <SelectItem key={n} value={String(n)}>
                    Min {n} characters
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </SettingRow>

          <SettingRow
            title={t("security.require_number") || "Require Numbers (0-9)"}
            desc={
              t("security.require_number_desc") ||
              "Passwords must contain at least one numeric digit."
            }
          >
            <Switch
              checked={!!policy.requireNumber}
              onCheckedChange={(v) =>
                save(
                  { securityPolicies: { requireNumber: v } },
                  "Number requirement updated",
                  "requireNumber"
                )
              }
            />
          </SettingRow>

          <SettingRow
            title={
              t("security.require_symbol") ||
              "Require Special Symbols (!@#$%^&*)"
            }
            desc={
              t("security.require_symbol_desc") ||
              "Passwords must contain at least one non-alphanumeric special character."
            }
            last
          >
            <Switch
              checked={!!policy.requireSymbol}
              onCheckedChange={(v) =>
                save(
                  { securityPolicies: { requireSymbol: v } },
                  "Symbol requirement updated",
                  "requireSymbol"
                )
              }
            />
          </SettingRow>

          {/* Policy Compliance Matrix Box */}
          <div className="mt-4 p-4 rounded-xl bg-muted/30 border border-border/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              <ShieldCheck className="w-4 h-4 text-emerald-500" />
              <span>Active Password Policy Summary</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  "inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium border",
                  policy.minLength >= 8
                    ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                    : "bg-muted text-muted-foreground"
                )}
              >
                <CheckCircle2 className="w-3 h-3" /> Min {policy.minLength || 8} Chars
              </span>
              <span
                className={cn(
                  "inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium border",
                  policy.requireNumber
                    ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                    : "bg-muted text-muted-foreground"
                )}
              >
                {policy.requireNumber ? "✓" : "○"} Numbers (0-9)
              </span>
              <span
                className={cn(
                  "inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium border",
                  policy.requireSymbol
                    ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                    : "bg-muted text-muted-foreground"
                )}
              >
                {policy.requireSymbol ? "✓" : "○"} Special Symbols
              </span>
            </div>
          </div>
        </div>
      </SectionCard>

      {/* 2. Single Sign-On (SSO) */}
      <SectionCard
        icon={Fingerprint}
        title={t("security.sso_title") || "Single Sign-On (SSO)"}
        subtitle={
          t("security.sso_desc") ||
          "Google Workspace sign-in integration for enterprise users."
        }
        accent="indigo"
      >
        <div className="space-y-4">
          <SettingRow
            title={t("security.require_sso") || "Enforce Google SSO Sign-in"}
            desc={
              t("security.require_sso_desc") ||
              "Block standard password logins for all non-admin users once enabled."
            }
          >
            <Switch
              checked={!!sso.required}
              onCheckedChange={(v) =>
                save(
                  { securitySso: { required: v } },
                  v
                    ? "Google SSO enforced — Password logins restricted"
                    : "Password logins allowed",
                  "sso_required"
                )
              }
            />
          </SettingRow>

          <SettingRow
            title={t("security.identity_provider") || "Identity Provider"}
            desc={
              t("security.identity_provider_desc") ||
              "Connected enterprise authentication provider."
            }
            last
          >
            <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-lg border border-border bg-muted/30">
              <svg className="w-4 h-4" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                />
              </svg>
              <span className="text-xs font-bold text-foreground">
                Google Workspace
              </span>
              <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[10px] px-1.5 py-0 h-4 border-0">
                Connected
              </Badge>
            </div>
          </SettingRow>

          <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-400 flex items-start gap-3">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <p className="text-xs leading-relaxed font-medium">
              <strong>Emergency Recovery:</strong> Super Admins always retain password access for system recovery, even when SSO enforcement is enabled.
            </p>
          </div>
        </div>
      </SectionCard>

      {/* 3. Trusted Networks / IP Whitelist */}
      <SectionCard
        icon={Globe}
        title={t("security.trusted_networks") || "Trusted IP Whitelist"}
        subtitle={
          t("security.trusted_networks_desc") ||
          "Reject password sign-ins outside these IP/CIDR subnet ranges. Empty allows all locations."
        }
        accent="violet"
        headerAction={
          <Badge variant="outline" className="text-xs font-mono">
            {trustedIpCount} Whitelisted
          </Badge>
        }
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {(sso.trustedIps || []).length === 0 ? (
              <div className="w-full p-4 rounded-xl border border-dashed border-border text-center bg-muted/20">
                <Network className="w-6 h-6 text-muted-foreground mx-auto mb-1 opacity-60" />
                <p className="text-xs font-semibold text-muted-foreground">
                  {t("security.ip_unrestricted") || "No IP restrictions set — All network locations allowed"}
                </p>
                <p className="text-[11px] text-muted-foreground/70 mt-0.5">
                  Enter an IP address or CIDR range below to restrict password access to corporate networks.
                </p>
              </div>
            ) : (
              (sso.trustedIps || []).map((ip) => (
                <span
                  key={ip}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-mono font-semibold bg-violet-500/10 text-violet-700 dark:text-violet-300 border border-violet-500/20 transition-all hover:bg-violet-500/20"
                >
                  <Globe className="w-3.5 h-3.5 text-violet-500" />
                  {ip}
                  <button
                    type="button"
                    aria-label={`Remove IP ${ip}`}
                    onClick={() => handleRemoveIp(ip)}
                    className="text-violet-400 hover:text-rose-500 transition-colors p-0.5 rounded-full hover:bg-rose-500/10"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              ))
            )}
          </div>

          <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="relative flex-1">
              <Input
                aria-label="Add trusted IP address or CIDR subnet"
                value={ipInput}
                onChange={(e) => setIpInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddIp();
                  }
                }}
                placeholder={
                  t("security.add_ip_placeholder") || "e.g. 112.134.0.0/16 or 192.168.1.1"
                }
                className="h-10 text-xs font-mono pr-10"
              />
              {ipInput && (
                <button
                  type="button"
                  onClick={() => setIpInput("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground text-xs"
                >
                  Clear
                </button>
              )}
            </div>
            <Button
              type="button"
              onClick={handleAddIp}
              disabled={!ipInput.trim() || savingField === "add_ip"}
              className="h-10 px-5 text-xs font-semibold bg-violet-600 hover:bg-violet-700 text-white shrink-0 gap-1.5"
            >
              {savingField === "add_ip" ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Plus className="w-3.5 h-3.5" />
              )}
              {t("security.add_ip_btn") || "Add IP Subnet"}
            </Button>
          </div>
        </div>
      </SectionCard>

      {/* 4. Session Lifetimes */}
      <SectionCard
        icon={Clock}
        title={t("security.session_lifetimes") || "Session Token Lifetimes"}
        subtitle={
          t("security.session_lifetimes_desc") ||
          "Workspace-managed security token expiration windows."
        }
        accent="blue"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-4 rounded-xl border border-border bg-muted/20 space-y-1">
            <span className="text-xs font-medium text-muted-foreground">
              {t("security.access_token_lifetime") || "Access Token Lifetime"}
            </span>
            <div className="flex items-center justify-between pt-1">
              <span className="text-lg font-extrabold text-foreground font-mono">
                {lifetimes.accessTokenLifetime || "15 Minutes"}
              </span>
              <Badge variant="outline" className="text-[10px] uppercase font-mono">
                Bearer Token
              </Badge>
            </div>
            <p className="text-[11px] text-muted-foreground pt-1">
              API authorization tokens auto-renew seamlessly via standard HTTP headers.
            </p>
          </div>

          <div className="p-4 rounded-xl border border-border bg-muted/20 space-y-1">
            <span className="text-xs font-medium text-muted-foreground">
              {t("security.refresh_token_lifetime") || "Refresh Token Lifetime"}
            </span>
            <div className="flex items-center justify-between pt-1">
              <span className="text-lg font-extrabold text-foreground font-mono">
                {lifetimes.refreshTokenLifetime || "7 Days"}
              </span>
              <Badge variant="outline" className="text-[10px] uppercase font-mono">
                HttpOnly Cookie
              </Badge>
            </div>
            <p className="text-[11px] text-muted-foreground pt-1">
              Remembered browser sessions remain authenticated up to this duration.
            </p>
          </div>
        </div>
      </SectionCard>

      {/* 5. Personal Security & 2FA */}
      <SectionCard
        icon={Smartphone}
        title={t("security.personal_security") || "Personal Security & 2FA"}
        subtitle={
          t("security.personal_security_desc") ||
          "Every user configures two-factor authenticator apps, password changes, and active sessions on their profile."
        }
        accent="rose"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl border border-border bg-gradient-to-r from-rose-500/5 via-transparent to-transparent">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-rose-500" />
              <h4 className="text-sm font-bold text-foreground">
                Your Personal Authenticator & Passwords
              </h4>
            </div>
            <p className="text-xs text-muted-foreground max-w-xl leading-relaxed">
              Set up Google Authenticator or Authy 2FA codes, update your password, or review signed-in device sessions on your profile.
            </p>
          </div>
          <Button
            type="button"
            variant="default"
            size="sm"
            onClick={() => router.push("/profile#profile-security")}
            className="shrink-0 gap-2 bg-rose-600 hover:bg-rose-700 text-white shadow-sm"
          >
            <span>{t("security.open_my_profile") || "Open My Profile"}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Button>
        </div>
      </SectionCard>
    </div>
  );
}
