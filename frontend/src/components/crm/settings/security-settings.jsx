"use client";

import { Fingerprint, KeyRound, Monitor, X } from "lucide-react";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Block, Btn, Chip, Modal, Row, TextField, Toggle } from "./ui";

const API = process.env.NEXT_PUBLIC_API_BASE_URL;

const relTime = (iso) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const mins = Math.floor((Date.now() - d.getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "Yesterday";
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
};

const strengthOf = (pw) => {
  const s = String(pw || "");
  let score = 0;
  if (s.length >= 8) score += 1;
  if (s.length >= 12) score += 1;
  if (/[0-9]/.test(s)) score += 1;
  if (/[^A-Za-z0-9]/.test(s)) score += 1;
  if (/[a-z]/.test(s) && /[A-Z]/.test(s)) score += 1;
  if (score <= 1) return { label: "Weak", color: "#ef4444", width: "25%" };
  if (score <= 3) return { label: "Fair", color: "#f59e0b", width: "60%" };
  return { label: "Strong", color: "#10b981", width: "100%" };
};

export default function SecuritySettings() {
  const { data: session, status: authStatus } = useSession();
  const api = useMemo(
    () => ({
      Authorization: `Bearer ${session?.accessToken}`,
      "Content-Type": "application/json",
    }),
    [session?.accessToken],
  );
  const authed = authStatus === "authenticated" && !!session?.accessToken;
  // Only the session endpoints get the caller's own refresh token — it lets
  // the API flag "This device" and keep it on "Sign out others".
  const sessionApi = useMemo(
    () => ({
      ...api,
      ...(session?.refreshToken
        ? { "X-Session-Token": session.refreshToken }
        : {}),
    }),
    [api, session?.refreshToken],
  );

  const [loading, setLoading] = useState(true);
  const [twoFA, setTwoFA] = useState(false);
  const [setup, setSetup] = useState(null);
  const [enableCode, setEnableCode] = useState("");
  const [disablePw, setDisablePw] = useState("");
  const [disableCode, setDisableCode] = useState("");
  const [busy2fa, setBusy2fa] = useState(false);
  const [policy, setPolicy] = useState({});
  const [sso, setSso] = useState({});
  const [lifetimes, setLifetimes] = useState({});
  const [sessions, setSessions] = useState([]);
  const [tokens, setTokens] = useState([]);
  const [activeTokens, setActiveTokens] = useState(0);
  const [ipInput, setIpInput] = useState("");
  const [saving, setSaving] = useState(false);

  const [pwModal, setPwModal] = useState(false);
  const [pwForm, setPwForm] = useState({ current: "", next: "", confirm: "" });
  const [pwBusy, setPwBusy] = useState(false);

  const load = useCallback(async () => {
    if (!authed) return;
    setLoading(true);
    try {
      const [faRes, cfgRes, ssoRes, sessRes, polRes] = await Promise.all([
        fetch(`${API}/auth/2fa/status`, { headers: api }),
        fetch(`${API}/crm/settings`, { headers: api }),
        fetch(`${API}/auth/sso-status`, { headers: api }),
        fetch(`${API}/auth/sessions?t=${Date.now()}`, { headers: sessionApi }),
        fetch(`${API}/auth/auth-policy`, { headers: api }),
      ]);
      const [fa, cfg, ssoData, sess, pol] = await Promise.all([
        faRes.json().catch(() => ({})),
        cfgRes.json().catch(() => ({})),
        ssoRes.json().catch(() => ({})),
        sessRes.json().catch(() => ({})),
        polRes.json().catch(() => ({})),
      ]);
      if (faRes.ok) setTwoFA(!!fa?.data?.enabled);
      if (cfgRes.ok) {
        const c = cfg?.data || {};
        setPolicy(c.securityPolicies || {});
        setSso(c.securitySso || {});
      }
      if (ssoRes.ok) setSso((s) => ({ ...s, ...(ssoData?.data || {}) }));
      if (sessRes.ok) {
        setSessions(sess?.data?.logins || []);
        setTokens(sess?.data?.tokens || []);
        setActiveTokens(sess?.data?.activeTokens ?? 0);
      }
      if (polRes.ok) setLifetimes(pol?.data || {});
    } catch (err) {
      toast.error(err.message || "Failed to load security settings");
    } finally {
      setLoading(false);
    }
  }, [api, sessionApi, authed]);

  useEffect(() => {
    load();
  }, [load]);

  const saveConfig = async (patch, success) => {
    setSaving(true);
    try {
      const res = await fetch(`${API}/crm/settings`, {
        method: "POST",
        headers: api,
        body: JSON.stringify(patch),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.status !== "success")
        throw new Error(data.message || "Failed to save");
      const c = data.data || {};
      if (c.securityPolicies) setPolicy(c.securityPolicies);
      if (c.securitySso) setSso((s) => ({ ...s, ...c.securitySso }));
      if (success) toast.success(success);
      return c;
    } catch (err) {
      toast.error(err.message);
      return null;
    } finally {
      setSaving(false);
    }
  };

  const startSetup = async () => {
    setBusy2fa(true);
    try {
      const res = await fetch(`${API}/auth/2fa/setup`, {
        method: "POST",
        headers: api,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.status !== "success")
        throw new Error(data.message || "Setup failed");
      setSetup(data.data);
      setEnableCode("");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy2fa(false);
    }
  };

  const confirmEnable = async () => {
    if (enableCode.replace(/\D/g, "").length !== 6)
      return toast.error("Enter the 6-digit code from your app");
    setBusy2fa(true);
    try {
      const res = await fetch(`${API}/auth/2fa/enable`, {
        method: "POST",
        headers: api,
        body: JSON.stringify({ code: enableCode }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.status !== "success")
        throw new Error(data.message || "Verification failed");
      setTwoFA(true);
      setSetup(null);
      toast.success("Two-factor authentication enabled");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy2fa(false);
    }
  };

  const disable2fa = async () => {
    if (!disablePw && disableCode.replace(/\D/g, "").length !== 6)
      return toast.error("Enter your password or a current code");
    setBusy2fa(true);
    try {
      const res = await fetch(`${API}/auth/2fa/disable`, {
        method: "POST",
        headers: api,
        body: JSON.stringify({
          password: disablePw || undefined,
          code: disableCode || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.status !== "success")
        throw new Error(data.message || "Failed to disable");
      setTwoFA(false);
      setDisablePw("");
      setDisableCode("");
      toast.success("Two-factor authentication disabled");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy2fa(false);
    }
  };

  const changePassword = async () => {
    if (!pwForm.current) return toast.error("Enter your current password");
    if (pwForm.next.length < (policy.minLength || 8))
      return toast.error(
        `New password must be at least ${policy.minLength || 8} characters`,
      );
    if (pwForm.next !== pwForm.confirm)
      return toast.error("New passwords do not match");
    setPwBusy(true);
    try {
      const fd = new FormData();
      fd.append("current_password", pwForm.current);
      fd.append("new_password", pwForm.next);
      const res = await fetch(`${API}/auth/me`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${session?.accessToken}` },
        body: fd,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.status !== "success")
        throw new Error(data.message || "Password change failed");
      setPwModal(false);
      setPwForm({ current: "", next: "", confirm: "" });
      toast.success("Password changed — a security email was sent to you");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setPwBusy(false);
    }
  };

  const revokeOthers = async () => {
    try {
      const res = await fetch(`${API}/auth/sessions/revoke-others`, {
        method: "POST",
        headers: sessionApi,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.status !== "success")
        throw new Error(data.message || "Failed");
      toast.success(data.message || "Done");
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const revokeOne = async (id) => {
    try {
      const res = await fetch(`${API}/auth/sessions/${id}/revoke`, {
        method: "POST",
        headers: api,
        cache: "no-store",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.status !== "success")
        throw new Error(data.message || "Failed");
      toast.success("Session signed out");
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const meter = strengthOf(pwForm.next);

  if (loading) {
    return (
      <div className="px-4 py-10 text-center text-[13px] text-slate-400">
        Loading security settings…
      </div>
    );
  }

  return (
    <div>
      <Block
        title="Two-factor authentication"
        desc="Time-based codes from Google Authenticator or any compatible app. Enforced at every sign-in once enabled."
        action={
          twoFA ? null : (
            <Btn variant="outline" onClick={startSetup} disabled={busy2fa}>
              <Fingerprint className="w-3.5 h-3.5" />
              {busy2fa ? "Preparing…" : "Enable 2FA"}
            </Btn>
          )
        }
      >
        <div className="px-4 py-4 flex items-center gap-2 text-[12px] text-slate-500 dark:text-slate-400">
          <span
            className={cn(
              "w-2.5 h-2.5 rounded-full",
              twoFA ? "bg-emerald-500" : "bg-slate-300 dark:bg-slate-600",
            )}
          />
          {twoFA
            ? "Your account is protected with two-factor authentication."
            : "2FA is currently off."}
        </div>

        {!twoFA && setup && (
          <div className="mx-4 mb-4 rounded-xl border border-emerald-200 dark:border-emerald-500/25 bg-emerald-50/60 dark:bg-emerald-500/5 p-4 space-y-3">
            <p className="text-[12.5px] font-bold text-slate-800 dark:text-slate-100">
              1. Enter this key in your authenticator app
            </p>
            <div className="flex items-center gap-2">
              <code className="flex-1 px-3 py-2 rounded-lg bg-white dark:bg-[#0f0f11] border border-slate-200 dark:border-slate-700 text-[13px] font-mono font-bold tracking-widest text-slate-800 dark:text-slate-100 break-all">
                {setup.secret}
              </code>
              <Btn
                variant="outline"
                className="!px-2.5 !py-1.5"
                onClick={() => {
                  navigator.clipboard?.writeText(setup.secret);
                  toast.success("Secret copied");
                }}
              >
                Copy
              </Btn>
            </div>
            <p className="text-[12.5px] font-bold text-slate-800 dark:text-slate-100">
              2. Enter the current 6-digit code to finish
            </p>
            <div className="flex items-center gap-2">
              <input
                aria-label="Authenticator code"
                value={enableCode}
                onChange={(e) =>
                  setEnableCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                }
                placeholder="123456"
                inputMode="numeric"
                maxLength={6}
                className="w-40 px-3 py-2 rounded-lg bg-white dark:bg-[#0f0f11] border border-slate-200 dark:border-slate-700 text-[14px] font-mono font-bold tracking-[0.3em] text-center outline-none focus:border-emerald-500"
              />
              <Btn onClick={confirmEnable} disabled={busy2fa}>
                Verify & enable
              </Btn>
              <Btn variant="ghost" onClick={() => setSetup(null)}>
                Cancel
              </Btn>
            </div>
          </div>
        )}

        {twoFA && (
          <div className="mx-4 mb-4 rounded-xl border border-slate-200 dark:border-slate-700 p-4 space-y-2.5">
            <p className="text-[12px] font-bold text-slate-700 dark:text-slate-300">
              Turn off 2FA — confirm with your password or a current code
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <input
                aria-label="Current password"
                type="password"
                value={disablePw}
                onChange={(e) => setDisablePw(e.target.value)}
                placeholder="Current password"
                className="flex-1 min-w-[160px] px-3 py-2 rounded-lg bg-white dark:bg-[#0f0f11] border border-slate-200 dark:border-slate-700 text-[12.5px] outline-none focus:border-emerald-500"
              />
              <input
                aria-label="Current authenticator code"
                value={disableCode}
                onChange={(e) =>
                  setDisableCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                }
                placeholder="or 6-digit code"
                inputMode="numeric"
                maxLength={6}
                className="w-36 px-3 py-2 rounded-lg bg-white dark:bg-[#0f0f11] border border-slate-200 dark:border-slate-700 text-[12.5px] font-mono text-center outline-none focus:border-emerald-500"
              />
              <Btn variant="danger" onClick={disable2fa} disabled={busy2fa}>
                Disable 2FA
              </Btn>
            </div>
          </div>
        )}
      </Block>

      <Block
        title="Passwords"
        desc="Organization password policy and self-service change."
      >
        <Row
          title="Password policy"
          desc={`Minimum ${policy.minLength || 8} characters${policy.requireNumber ? ", a number" : ""}${policy.requireSymbol ? ", a symbol" : ""}. Enforced for everyone.`}
        >
          <div className="flex items-center gap-2">
            <select
              aria-label="Minimum length"
              value={policy.minLength || 8}
              onChange={(e) =>
                saveConfig(
                  { securityPolicies: { minLength: Number(e.target.value) } },
                  "Policy updated",
                )
              }
              className="bg-white dark:bg-[#0f0f11] border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-[12px] outline-none focus:border-emerald-500"
            >
              {[6, 8, 10, 12, 14].map((n) => (
                <option key={n} value={n}>
                  Min {n}
                </option>
              ))}
            </select>
          </div>
        </Row>
        <Row title="Require number" desc="Passwords must contain 0-9.">
          <Toggle
            on={!!policy.requireNumber}
            onChange={(v) =>
              saveConfig(
                { securityPolicies: { requireNumber: v } },
                "Policy updated",
              )
            }
            ariaLabel="Require number"
          />
        </Row>
        <Row title="Require symbol" desc="Passwords must contain !@#$…." last>
          <Toggle
            on={!!policy.requireSymbol}
            onChange={(v) =>
              saveConfig(
                { securityPolicies: { requireSymbol: v } },
                "Policy updated",
              )
            }
            ariaLabel="Require symbol"
          />
        </Row>
        <Row
          title="Change password"
          desc="You'll be asked for your current password. A security email is sent after every change."
          last
        >
          <Btn
            variant="outline"
            className="!px-3 !py-1.5"
            onClick={() => {
              setPwForm({ current: "", next: "", confirm: "" });
              setPwModal(true);
            }}
          >
            <KeyRound className="w-3.5 h-3.5" /> Change
          </Btn>
        </Row>
      </Block>

      <Block
        title="Session"
        desc="How long a sign-in lasts (workspace-managed)."
      >
        <Row
          title="Access token lifetime"
          desc="API calls re-authenticate after this long."
        >
          <span className="text-[12.5px] font-bold text-slate-700 dark:text-slate-300">
            {lifetimes.accessTokenLifetime || "—"}
          </span>
        </Row>
        <Row
          title="Refresh token lifetime"
          desc="Remembered devices stay signed in this long."
          last
        >
          <span className="text-[12.5px] font-bold text-slate-700 dark:text-slate-300">
            {lifetimes.refreshTokenLifetime || "—"}
          </span>
        </Row>
      </Block>

      <Block
        title="Single sign-on (SSO)"
        desc="Google Workspace sign-in. Password logins can be blocked per organization."
      >
        <Row
          title="Require SSO"
          desc="Block password logins for all users once enabled. Super Admins always keep password access for recovery."
        >
          <Toggle
            on={!!sso.required}
            onChange={(v) =>
              saveConfig(
                { securitySso: { required: v } },
                v
                  ? "Password logins blocked — Google sign-in only"
                  : "Password logins allowed",
              )
            }
            ariaLabel="Require SSO"
          />
        </Row>
        <Row title="Identity provider" desc="The wired enterprise provider.">
          <span className="text-[12px] font-semibold text-slate-500 dark:text-slate-400">
            Google Workspace
          </span>
        </Row>
        <div className="px-4 py-3 border-t border-slate-100 dark:border-slate-800/60">
          <p className="text-[13px] font-semibold text-slate-800 dark:text-slate-200">
            Trusted networks
          </p>
          <p className="text-[11.5px] text-slate-400 mb-2">
            When set, password sign-ins outside these IPs/CIDR ranges are
            rejected. Empty = allow all.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {(sso.trustedIps || []).map((ip) => (
              <span
                key={ip}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11.5px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
              >
                {ip}
                <button
                  type="button"
                  aria-label={`Remove ${ip}`}
                  className="text-slate-400 hover:text-rose-500"
                  onClick={() =>
                    saveConfig(
                      {
                        securitySso: {
                          trustedIps: (sso.trustedIps || []).filter(
                            (x) => x !== ip,
                          ),
                        },
                      },
                      "Trusted network removed",
                    )
                  }
                >
                  ×
                </button>
              </span>
            ))}
            <input
              aria-label="Add trusted IP or CIDR"
              value={ipInput}
              onChange={(e) => setIpInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  const val = ipInput.trim();
                  if (val && !(sso.trustedIps || []).includes(val)) {
                    saveConfig(
                      {
                        securitySso: {
                          trustedIps: [...(sso.trustedIps || []), val],
                        },
                      },
                      "Trusted network added",
                    );
                    setIpInput("");
                  }
                }
              }}
              placeholder="112.134.0.0/16"
              className="w-40 bg-white dark:bg-[#0f0f11] border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-[12px] outline-none focus:border-emerald-500"
            />
          </div>
        </div>
      </Block>

      <Block
        title="Active sessions"
        desc="Devices holding a valid sign-in. Revoking ends that session."
        action={
          tokens.length > 1 && tokens.some((t) => !t.is_current) ? (
            <Btn
              variant="danger"
              className="!px-3 !py-1.5"
              onClick={revokeOthers}
            >
              Sign out others
            </Btn>
          ) : null
        }
      >
        <div className="divide-y divide-slate-100 dark:divide-slate-800/60">
          {tokens.length === 0 && (
            <p className="px-4 py-6 text-[12px] text-slate-400 text-center">
              No active sessions found.
            </p>
          )}
          {tokens.map((t) => (
            <div key={t.id} className="px-4 py-3.5 flex items-center gap-3">
              <span
                className={cn(
                  "w-9 h-9 rounded-lg flex items-center justify-center shrink-0",
                  t.is_current
                    ? "bg-emerald-100 dark:bg-emerald-500/10 text-emerald-600"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-400",
                )}
              >
                <Monitor className="w-4 h-4" />
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-[13px] font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                  {t.device || "Session"}
                  {t.is_current && (
                    <span className="text-[9.5px] font-bold uppercase px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-500/10 text-emerald-600">
                      This device
                    </span>
                  )}
                </p>
                <p className="text-[11px] text-slate-400">
                  {t.ip || "Unknown IP"} · Signed in{" "}
                  {relTime(t.signed_in_at || t.created_at)} · last active{" "}
                  {relTime(t.last_used_at || t.created_at)} · valid until{" "}
                  {t.expires_at
                    ? new Date(t.expires_at).toLocaleDateString(undefined, {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })
                    : "—"}
                </p>
              </div>
              {/* Current session: leave via the normal Sign out, not this list. */}
              {!t.is_current && (
                <button
                  type="button"
                  onClick={() => revokeOne(t.id)}
                  aria-label="Sign out session"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          ))}
        </div>
        {sessions.length > 0 && (
          <div className="px-4 py-3 border-t border-slate-100 dark:border-slate-800/60">
            <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
              Recent sign-in history
            </p>
            <div className="space-y-1">
              {sessions.slice(0, 5).map((s) => (
                <p key={s.id} className="text-[11px] text-slate-400">
                  {s.device} · {s.ip || "Unknown IP"} · {relTime(s.at)}
                </p>
              ))}
            </div>
          </div>
        )}
        {activeTokens > 0 && (
          <p className="px-4 py-2.5 border-t border-slate-100 dark:border-slate-800/60 text-[11.5px] text-slate-400">
            {activeTokens} remembered{" "}
            {activeTokens === 1 ? "device" : "devices"} (refresh tokens).
          </p>
        )}
      </Block>

      <Block title="Security posture" desc="Live summary.">
        <div className="px-4 py-4 flex flex-wrap gap-2">
          <Chip
            label={twoFA ? "2FA: On" : "2FA: Off"}
            color={twoFA ? "#10b981" : "#f59e0b"}
          />
          <Chip
            label={sso.required ? "SSO: Enforced" : "SSO: Off"}
            color={sso.required ? "#10b981" : "#f59e0b"}
          />
          <Chip
            label={`${sessions.length} recent sign-in${sessions.length === 1 ? "" : "s"}`}
            color="#0ea5e9"
          />
          <Chip
            label={`Min length: ${policy.minLength || 8}`}
            color="#8b5cf6"
          />
        </div>
      </Block>

      <Modal
        open={pwModal}
        onClose={() => setPwModal(false)}
        title="Change password"
        desc="A security email is sent to you after every change."
        footer={
          <>
            <Btn variant="ghost" onClick={() => setPwModal(false)}>
              Cancel
            </Btn>
            <Btn onClick={changePassword} disabled={pwBusy}>
              {pwBusy ? "Changing…" : "Change password"}
            </Btn>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          <label
            htmlFor="pw-current"
            className="text-[12px] font-bold text-slate-700 dark:text-slate-300"
          >
            Current password
          </label>
          <TextField
            id="pw-current"
            type="password"
            value={pwForm.current}
            onChange={(v) => setPwForm((f) => ({ ...f, current: v }))}
            placeholder="••••••••"
          />
          <label
            htmlFor="pw-next"
            className="text-[12px] font-bold text-slate-700 dark:text-slate-300"
          >
            New password
          </label>
          <TextField
            id="pw-next"
            type="password"
            value={pwForm.next}
            onChange={(v) => setPwForm((f) => ({ ...f, next: v }))}
            placeholder="At least 8 characters"
          />
          {pwForm.next && (
            <div className="flex items-center gap-2">
              <span className="flex-1 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <span
                  className="block h-full rounded-full transition-all"
                  style={{
                    width: meter.width,
                    backgroundColor: meter.color,
                  }}
                />
              </span>
              <span
                className="text-[11px] font-bold"
                style={{ color: meter.color }}
              >
                {meter.label}
              </span>
            </div>
          )}
          <label
            htmlFor="pw-confirm"
            className="text-[12px] font-bold text-slate-700 dark:text-slate-300"
          >
            Confirm new password
          </label>
          <TextField
            id="pw-confirm"
            type="password"
            value={pwForm.confirm}
            onChange={(v) => setPwForm((f) => ({ ...f, confirm: v }))}
            placeholder="Repeat new password"
          />
        </div>
      </Modal>

      {saving && (
        <div className="fixed bottom-6 right-6 z-50 px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-[12px] font-bold shadow-lg">
          Saving…
        </div>
      )}
    </div>
  );
}
