"use client";

import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Fingerprint,
  Globe,
  KeyRound,
  Loader2,
  Network,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  UserCheck,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useTranslation } from "@/hooks/useTranslation";
import { cn } from "@/lib/utils";
import {
  hintCls,
  inputCls,
  SettingRow,
  SettingsCard,
  saveButtonCls,
  selectTriggerCls,
  switchCls,
} from "./settings-primitives";

const API = process.env.NEXT_PUBLIC_API_BASE_URL;

const _header =
  "flex-wrap items-center gap-2 px-4 @lg:px-5 [&_h3]:font-normal [&_h3]:[letter-spacing:normal] [&>div:first-child]:basis-48";
const _body = "px-4 @lg:px-5";
const _stackedRow =
  "flex-col items-stretch gap-2 py-4 sm:flex-col sm:items-stretch @lg:flex-row @lg:items-center @lg:justify-between";
const _toggleRow = "flex-row items-center justify-between gap-4 py-4";
const overviewItem = "min-w-0 space-y-1 px-4 py-3 @lg:px-5";
const _policyItem = "inline-flex items-center gap-1.5 text-xs";

export function WorkspaceSecuritySettings() {
  const { data: session, status } = useSession();
  const { t } = useTranslation();
  const router = useRouter();

  const api = useMemo(
    () => ({
      Authorization: `Bearer ${session?.accessToken}`,
      "Content-Type": "application/json",
    }),
    [session?.accessToken],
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
      "add_ip",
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
      `remove_ip_${ip}`,
    );
  };

  if (loading) {
    return (
      <output
        className="flex items-center justify-center gap-2 py-12"
      >
        <Loader2 className="size-4 text-emerald-600 animate-spin" />
        <p className="text-[13px] text-muted-foreground">
          {t("common.loading") || "Loading security settings…"}
        </p>
      </output>
    );
  }

  const isStrictPolicy =
    policy.minLength >= 10 && policy.requireNumber && policy.requireSymbol;
  const trustedIpCount = (sso.trustedIps || []).length;

  return (
    <div className="@container min-w-0 space-y-4 text-[13px] font-normal text-foreground [overflow-wrap:anywhere]">
      <SettingsCard bodyClassName="p-0">
        <dl
          aria-label={t("security.title") || "Workspace Security"}
          className="grid grid-cols-2 @2xl:grid-cols-4 [&>div:nth-child(even)]:border-l @2xl:divide-x [&>div:nth-child(n+3)]:border-t @2xl:[&>div:nth-child(n+3)]:border-t-0"
        >
          <div className={overviewItem}>
            <dt className={hintCls}>Password policy</dt>
            <dd>
              {isStrictPolicy
                ? t("security.status_strict") || "Strict Enforced"
                : t("security.status_standard") || "Standard Policy"}
            </dd>
          </div>

          <div className={overviewItem}>
            <dt className={hintCls}>Google SSO</dt>
            <dd>
              {sso.required
                ? t("security.status_sso_enforced") || "SSO Required"
                : t("security.status_sso_optional") || "SSO Optional"}
            </dd>
          </div>

          <div className={overviewItem}>
            <dt className={hintCls}>Trusted IPs</dt>
            <dd>
              {trustedIpCount > 0
                ? `${trustedIpCount} IP${trustedIpCount > 1 ? "s" : ""}`
                : t("security.ip_unrestricted") || "Unrestricted"}
            </dd>
          </div>

          <div className={overviewItem}>
            <dt className={hintCls}>Token expiry</dt>
            <dd className="tabular-nums">
              {lifetimes.accessTokenLifetime || "15m"} /{" "}
              {lifetimes.refreshTokenLifetime || "7d"}
            </dd>
          </div>
        </dl>
      </SettingsCard>

      {/* 1. Password Policy */}
      <SettingsCard
        icon={KeyRound}
        title={t("security.password_policy") || "Password Policy"}
        description={
          t("security.password_policy_desc") ||
          "Enforced automatically on every user when creating or changing passwords."
        }
        tint="emerald"
        action={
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
            className="flex-col items-start sm:flex-row sm:items-center"
            label={t("security.min_length") || "Minimum Password Length"}
            description={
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
                  "minLength",
                )
              }
            >
              <SelectTrigger className={cn(selectTriggerCls, "w-32")}>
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
            className="flex-col items-start sm:flex-row sm:items-center"
            label={t("security.require_number") || "Require Numbers (0-9)"}
            description={
              t("security.require_number_desc") ||
              "Passwords must contain at least one numeric digit."
            }
          >
            <Switch
              className={switchCls}
              checked={!!policy.requireNumber}
              onCheckedChange={(v) =>
                save(
                  { securityPolicies: { requireNumber: v } },
                  "Number requirement updated",
                  "requireNumber",
                )
              }
            />
          </SettingRow>

          <SettingRow
            className="flex-col items-start sm:flex-row sm:items-center"
            label={
              t("security.require_symbol") ||
              "Require Special Symbols (!@#$%^&*)"
            }
            description={
              t("security.require_symbol_desc") ||
              "Passwords must contain at least one non-alphanumeric special character."
            }
          >
            <Switch
              className={switchCls}
              checked={!!policy.requireSymbol}
              onCheckedChange={(v) =>
                save(
                  { securityPolicies: { requireSymbol: v } },
                  "Symbol requirement updated",
                  "requireSymbol",
                )
              }
            />
          </SettingRow>

          {/* Policy Compliance Matrix Box */}
          <div className="mt-4 p-4 rounded-lg bg-gray-50/70 dark:bg-white/[0.03] border border-gray-200/80 dark:border-white/[0.07] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-gray-400 dark:text-gray-500">
              <ShieldCheck className="w-4 h-4 text-emerald-500" />
              <span>Active Password Policy Summary</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  "inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium border",
                  policy.minLength >= 8
                    ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                    : "bg-white dark:bg-[#16171a] text-gray-500 dark:text-gray-400 border-gray-200/80 dark:border-white/[0.08]",
                )}
              >
                <CheckCircle2 className="w-3 h-3" /> Min {policy.minLength || 8}{" "}
                characters
              </span>
              <span
                className={cn(
                  "inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium border",
                  policy.requireNumber
                    ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                    : "bg-white dark:bg-[#16171a] text-gray-500 dark:text-gray-400 border-gray-200/80 dark:border-white/[0.08]",
                )}
              >
                {policy.requireNumber ? "✓" : "○"} Numbers (0-9)
              </span>
              <span
                className={cn(
                  "inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium border",
                  policy.requireSymbol
                    ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                    : "bg-white dark:bg-[#16171a] text-gray-500 dark:text-gray-400 border-gray-200/80 dark:border-white/[0.08]",
                )}
              >
                {policy.requireSymbol ? "✓" : "○"} Special Symbols
              </span>
            </div>
          </div>
        </div>
      </SettingsCard>

      {/* 2. Single Sign-On (SSO) */}
      <SettingsCard
        icon={Fingerprint}
        title={t("security.sso_title") || "Single Sign-On (SSO)"}
        description={
          t("security.sso_desc") ||
          "Google Workspace sign-in integration for enterprise users."
        }
        tint="indigo"
      >
        <div className="space-y-4">
          <SettingRow
            className="flex-col items-start sm:flex-row sm:items-center"
            label={t("security.require_sso") || "Enforce Google SSO Sign-in"}
            description={
              t("security.require_sso_desc") ||
              "Block standard password logins for all non-admin users once enabled."
            }
          >
            <Switch
              className={switchCls}
              checked={!!sso.required}
              onCheckedChange={(v) =>
                save(
                  { securitySso: { required: v } },
                  v
                    ? "Google SSO enforced — Password logins restricted"
                    : "Password logins allowed",
                  "sso_required",
                )
              }
            />
          </SettingRow>

          <SettingRow
            className="flex-col items-start sm:flex-row sm:items-center"
            label={t("security.identity_provider") || "Identity Provider"}
            description={
              t("security.identity_provider_desc") ||
              "Connected enterprise authentication provider."
            }
          >
            <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-lg border border-gray-200/80 dark:border-white/[0.07] bg-gray-50/70 dark:bg-white/[0.03]">
              <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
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
              <span className="text-[13px] font-semibold text-gray-900 dark:text-gray-100">
                Google Workspace
              </span>
              <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[10px] px-1.5 py-0 h-4 border-0">
                Connected
              </Badge>
            </div>
          </SettingRow>

          <div className="p-3.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-400 flex items-start gap-3">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <p className="text-[11.5px] font-medium leading-relaxed">
              <strong>Emergency Recovery:</strong> Super Admins always retain
              password access for system recovery, even when SSO enforcement is
              enabled.
            </p>
          </div>
        </div>
      </SettingsCard>

      {/* 3. Trusted Networks / IP Whitelist */}
      <SettingsCard
        icon={Globe}
        title={t("security.trusted_networks") || "Trusted IP Whitelist"}
        description={
          t("security.trusted_networks_desc") ||
          "Reject password sign-ins outside these IP/CIDR subnet ranges. Empty allows all locations."
        }
        tint="violet"
        action={
          <Badge variant="outline" className="text-xs font-mono">
            {trustedIpCount} Whitelisted
          </Badge>
        }
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {(sso.trustedIps || []).length === 0 ? (
              <div className="w-full p-4 rounded-lg border border-dashed border-gray-200/80 dark:border-white/[0.07] text-center bg-gray-50/50 dark:bg-white/[0.02]">
                <Network className="w-6 h-6 text-gray-400 dark:text-gray-500 mx-auto mb-1 opacity-60" />
                <p className="text-[12.5px] font-semibold text-gray-800 dark:text-gray-200">
                  {t("security.ip_unrestricted") ||
                    "No IP restrictions set — All network locations allowed"}
                </p>
                <p className="text-[11.5px] font-medium text-gray-500 dark:text-gray-400 mt-0.5">
                  Enter an IP address or CIDR range below to restrict password
                  access to corporate networks.
                </p>
              </div>
            ) : (
              (sso.trustedIps || []).map((ip) => (
                <span
                  key={ip}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-mono font-semibold bg-violet-500/10 text-violet-700 dark:text-violet-300 border border-violet-500/20 transition-all hover:bg-violet-500/20"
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
                  t("security.add_ip_placeholder") ||
                  "e.g. 112.134.0.0/16 or 192.168.1.1"
                }
                className={cn(inputCls, "font-mono pr-10")}
              />
              {ipInput && (
                <button
                  type="button"
                  onClick={() => setIpInput("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[11.5px] font-medium text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200"
                >
                  Clear
                </button>
              )}
            </div>
            <Button
              type="button"
              onClick={handleAddIp}
              disabled={!ipInput.trim() || savingField === "add_ip"}
              className={cn(saveButtonCls, "h-10 px-5")}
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
      </SettingsCard>

      {/* 4. Session Lifetimes */}
      <SettingsCard
        icon={Clock}
        title={t("security.session_lifetimes") || "Session Token Lifetimes"}
        description={
          t("security.session_lifetimes_desc") ||
          "Workspace-managed security token expiration windows."
        }
        tint="blue"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-4 rounded-lg border border-gray-200/80 dark:border-white/[0.07] bg-gray-50/70 dark:bg-white/[0.03] space-y-1">
            <span className="text-[11.5px] font-medium text-gray-500 dark:text-gray-400">
              {t("security.access_token_lifetime") || "Access Token Lifetime"}
            </span>
            <div className="flex items-center justify-between pt-1">
              <span className="text-lg font-semibold text-gray-900 dark:text-gray-100 font-mono">
                {lifetimes.accessTokenLifetime || "15 Minutes"}
              </span>
              <Badge
                variant="outline"
                className="text-[10px] uppercase font-mono"
              >
                Bearer Token
              </Badge>
            </div>
            <p className="text-[11.5px] font-medium text-gray-500 dark:text-gray-400 pt-1">
              API authorization tokens are renewed automatically with standard
              HTTP headers.
            </p>
          </div>

          <div className="p-4 rounded-lg border border-gray-200/80 dark:border-white/[0.07] bg-gray-50/70 dark:bg-white/[0.03] space-y-1">
            <span className="text-[11.5px] font-medium text-gray-500 dark:text-gray-400">
              {t("security.refresh_token_lifetime") || "Refresh Token Lifetime"}
            </span>
            <div className="flex items-center justify-between pt-1">
              <span className="text-lg font-semibold text-gray-900 dark:text-gray-100 font-mono">
                {lifetimes.refreshTokenLifetime || "7 Days"}
              </span>
              <Badge
                variant="outline"
                className="text-[10px] uppercase font-mono"
              >
                HttpOnly Cookie
              </Badge>
            </div>
            <p className="text-[11.5px] font-medium text-gray-500 dark:text-gray-400 pt-1">
              Remembered browser sessions remain authenticated up to this
              duration.
            </p>
          </div>
        </div>
      </SettingsCard>

      {/* 5. Personal Security & 2FA */}
      <SettingsCard
        icon={Smartphone}
        title={t("security.personal_security") || "Personal Security & 2FA"}
        description={
          t("security.personal_security_desc") ||
          "Every user configures two-factor authenticator apps, password changes, and active sessions on their profile."
        }
        tint="rose"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-lg border border-gray-200/80 dark:border-white/[0.07] bg-rose-500/[0.04]">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-rose-500" />
              <h4 className="text-[13px] font-semibold text-gray-900 dark:text-gray-100">
                Two-Factor Authentication & Passwords
              </h4>
            </div>
            <p className="text-[11.5px] font-medium text-gray-500 dark:text-gray-400 max-w-xl leading-relaxed">
              Set up Google Authenticator or Authy 2FA codes, update your
              password, or review signed-in device sessions on your profile.
            </p>
          </div>
          <Button
            type="button"
            variant="default"
            size="sm"
            onClick={() => router.push("/profile#profile-security")}
            className={saveButtonCls}
          >
            <span>{t("security.open_my_profile") || "Open My Profile"}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Button>
        </div>
      </SettingsCard>
    </div>
  );
}
