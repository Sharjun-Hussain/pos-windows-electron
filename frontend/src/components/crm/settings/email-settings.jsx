"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import { 
  Mail, 
  Send, 
  ShieldOff, 
  Plus, 
  Trash2, 
  Eye, 
  FileText, 
  Server
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Btn, Modal, TextField, Toggle } from "./ui";

const API = process.env.NEXT_PUBLIC_API_BASE_URL;

export default function EmailSettings() {
  const { data: session, status: authStatus } = useSession();
  const api = useMemo(
    () => ({
      Authorization: `Bearer ${session?.accessToken}`,
      "Content-Type": "application/json",
    }),
    [session?.accessToken]
  );
  const authed = authStatus === "authenticated" && !!session?.accessToken;

  const [loading, setLoading] = useState(true);
  const [senders, setSenders] = useState([]);
  const [defaultId, setDefaultId] = useState(null);
  const [tracking, setTracking] = useState({});
  const [blocked, setBlocked] = useState([]);
  const [signature, setSignature] = useState("");
  const [compose, setCompose] = useState({});
  const [notif, setNotif] = useState({});
  const [saving, setSaving] = useState(false);

  const [senderModal, setSenderModal] = useState(false);
  const [senderForm, setSenderForm] = useState({
    email: "",
    name: "",
    host: "",
    port: "587",
    user: "",
    pass: "",
    fromName: "",
  });
  const [testTo, setTestTo] = useState("");
  const [testingId, setTestingId] = useState(null);
  const [blockModal, setBlockModal] = useState(false);
  const [blockInput, setBlockInput] = useState("");
  const [sigDraft, setSigDraft] = useState("");

  const load = useCallback(async () => {
    if (!authed) return;
    setLoading(true);
    try {
      const [sRes, cRes] = await Promise.all([
        fetch(`${API}/crm/email/senders`, { headers: api }),
        fetch(`${API}/crm/settings`, { headers: api }),
      ]);
      const [s, c] = await Promise.all([
        sRes.json().catch(() => ({})),
        cRes.json().catch(() => ({})),
      ]);
      if (!sRes.ok) throw new Error(s.message || "Failed to load senders");
      setSenders(s?.data?.senders || []);
      setDefaultId(s?.data?.defaultId || null);
      if (cRes.ok) {
        const cfg = c?.data || {};
        setTracking(cfg.emailTracking || {});
        setBlocked(cfg.emailBlocked || []);
        setSignature(cfg.emailSignature || "");
        setSigDraft(cfg.emailSignature || "");
        setCompose(cfg.emailCompose || {});
        setNotif(cfg.emailNotif || {});
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [api, authed]);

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
        throw new Error(data.message || "Failed to save settings");
      const cfg = data.data || {};
      if (cfg.emailTracking) setTracking(cfg.emailTracking);
      if (cfg.emailBlocked) setBlocked(cfg.emailBlocked);
      if (cfg.emailSignature !== undefined) {
        setSignature(cfg.emailSignature);
        setSigDraft(cfg.emailSignature);
      }
      if (cfg.emailCompose) setCompose(cfg.emailCompose);
      if (cfg.emailNotif) setNotif(cfg.emailNotif);
      if (success) toast.success(success);
      return cfg;
    } catch (err) {
      toast.error(err.message);
      return null;
    } finally {
      setSaving(false);
    }
  };

  const refreshSenders = (payload) => {
    const d = payload?.data || payload;
    setSenders(d?.senders || []);
    setDefaultId(d?.defaultId || null);
  };

  const addSender = async () => {
    if (!senderForm.email.includes("@"))
      return toast.error("Enter a valid email address");
    if (!senderForm.host.trim() || !senderForm.user.trim())
      return toast.error("SMTP host and username are required");
    setSaving(true);
    try {
      const res = await fetch(`${API}/crm/email/senders`, {
        method: "POST",
        headers: api,
        body: JSON.stringify({
          ...senderForm,
          port: Number(senderForm.port) || 587,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.status !== "success")
        throw new Error(data.message || "Failed to connect sender");
      refreshSenders(data);
      setSenderModal(false);
      setSenderForm({
        email: "",
        name: "",
        host: "",
        port: "587",
        user: "",
        pass: "",
        fromName: "",
      });
      toast.success("Sender connected — send a test email to verify");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const removeSender = async (id) => {
    try {
      const res = await fetch(`${API}/crm/email/senders/${id}`, {
        method: "DELETE",
        headers: api,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.status !== "success")
        throw new Error(data.message || "Failed to remove sender");
      refreshSenders(data);
      toast.success("Sender removed");
    } catch (err) {
      toast.error(err.message);
    }
  };

  const makeDefault = async (id) => {
    try {
      const res = await fetch(`${API}/crm/email/senders/${id}/default`, {
        method: "POST",
        headers: api,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.status !== "success")
        throw new Error(data.message || "Failed to update default");
      refreshSenders(data);
      toast.success("Default sender updated");
    } catch (err) {
      toast.error(err.message);
    }
  };

  const sendTest = async (id) => {
    if (!testTo.includes("@")) return toast.error("Enter a recipient address");
    setTestingId(id);
    try {
      const res = await fetch(`${API}/crm/email/senders/${id}/test`, {
        method: "POST",
        headers: api,
        body: JSON.stringify({ to: testTo.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.status !== "success")
        throw new Error(data.message || "Test failed");
      toast.success(`Test email sent to ${testTo.trim()}`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setTestingId(null);
    }
  };

  const addBlocked = async () => {
    if (!blockInput.includes("@")) return toast.error("Enter a valid address");
    const val = blockInput.trim().toLowerCase();
    if (blocked.map((b) => b.toLowerCase()).includes(val))
      return toast.error("Already blocked");
    const saved = await saveConfig(
      { emailBlocked: [...blocked, val] },
      "Sender blocked — outbound mail to this address is now refused"
    );
    if (saved) {
      setBlockInput("");
      setBlockModal(false);
    }
  };

  const removeBlocked = async (val) => {
    await saveConfig(
      { emailBlocked: blocked.filter((b) => b !== val) },
      "Sender unblocked"
    );
  };

  const saveSignature = async () => {
    await saveConfig(
      { emailSignature: sigDraft },
      "Signature saved — appended to CRM emails"
    );
  };

  const defaultSenderObj = useMemo(
    () => senders.find((s) => s.id === defaultId) || senders[0],
    [senders, defaultId]
  );

  if (loading) {
    return (
      <div className="w-full py-16 flex flex-col items-center justify-center gap-3 text-slate-400">
        <div className="size-8 rounded-full border-2 border-emerald-500 border-t-transparent animate-spin" />
        <p className="text-xs font-semibold">Loading Email Configuration…</p>
      </div>
    );
  }

  return (
    <div className="w-full space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-500 pb-12">
      
      {/* Executive KPI Top Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Connected Senders", value: senders.length, sub: senders.length === 0 ? "(System Fallback)" : `(${senders.length} SMTP active)`, icon: Mail, iconCls: "bg-emerald-500/10 border-emerald-500/20 text-emerald-600" },
          { label: "Default Mailer", value: defaultSenderObj ? defaultSenderObj.email : "System SMTP", icon: Server, iconCls: "bg-emerald-500/10 border-emerald-500/20 text-emerald-600" },
          { label: "Open & Click Tracking", value: tracking.open !== false && tracking.click !== false ? "Active" : "Partial", icon: Eye, iconCls: "bg-amber-500/10 border-amber-500/20 text-amber-600" },
          { label: "Blocked Addresses", value: blocked.length, icon: ShieldOff, iconCls: "bg-rose-500/10 border-rose-500/20 text-rose-600" },
        ].map((card, idx) => (
          <div
            key={card.label}
            className="p-5 bg-white dark:bg-[#1a1b1e] border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs flex items-center justify-between transition-all duration-300 animate-in fade-in slide-in-from-bottom-2 fill-mode-both hover:shadow-md"
            style={{ animationDelay: `${idx * 60}ms` }}
          >
            <div className="min-w-0 pr-2">
              <p className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 uppercase">{card.label}</p>
              <p className="text-xl font-bold text-slate-900 dark:text-white tabular-nums mt-1 truncate">
                {card.value}
              </p>
              {card.sub && <p className="text-xs font-medium text-slate-400 truncate mt-0.5">{card.sub}</p>}
            </div>
            <div className={cn("p-3 border rounded-xl shrink-0", card.iconCls)}>
              <card.icon className="w-5 h-5" />
            </div>
          </div>
        ))}
      </div>

      {/* Toolbar / Actions Header */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 p-4 bg-white dark:bg-[#1a1b1e] border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs">
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">Outbound Email Engine</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Configure SMTP accounts, tracking pixels, signatures and delivery security</p>
        </div>
        <div className="flex items-center gap-2">
          <Btn
            variant="outline"
            className="!px-3.5 !py-2 !text-xs font-semibold shrink-0"
            onClick={() => setBlockModal(true)}
          >
            <ShieldOff className="w-3.5 h-3.5 mr-1.5" /> Block Sender
          </Btn>
          <Btn
            variant="outline"
            className="!px-3.5 !py-2 !text-xs font-semibold shrink-0"
            onClick={() => setSenderModal(true)}
          >
            <Plus className="w-3.5 h-3.5 mr-1.5" /> Add SMTP Sender
          </Btn>
        </div>
      </div>

      {/* Main 2-Column Responsive Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* Left Column (Span 7): SMTP Senders & Test Box */}
        <div className="lg:col-span-7 space-y-8">
          
          <div className="bg-white dark:bg-[#1a1b1e] border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
            <div className="p-6 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-emerald-500/10 text-emerald-600 rounded-xl">
                  <Mail className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">Connected SMTP Accounts</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Outbound email senders for CRM campaigns and sequences</p>
                </div>
              </div>
              <Btn
                variant="outline"
                className="!px-3 !py-1.5 !text-xs font-semibold"
                onClick={() => setSenderModal(true)}
              >
                <Plus className="w-3.5 h-3.5 mr-1" /> Add
              </Btn>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {senders.length === 0 && (
                <div className="p-8 text-center text-xs text-slate-400 font-medium">
                  No custom SMTP accounts connected yet. Outbound CRM email will use the system default mail server.
                </div>
              )}
              {senders.map((a, idx) => (
                <div
                  key={a.id}
                  style={{ animationDelay: `${idx * 40}ms` }}
                  className="p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 hover:bg-slate-50/50 dark:hover:bg-slate-900/30 transition-colors animate-in fade-in slide-in-from-left-2 fill-mode-both duration-300"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="p-2.5 bg-emerald-500/10 text-emerald-600 rounded-xl shrink-0 mt-0.5">
                      <Mail className="w-4.5 h-4.5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {a.email}
                        </p>
                        {defaultId === a.id && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[10px] font-semibold uppercase shrink-0">
                            Default Sender
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-400 dark:text-slate-500 font-medium mt-0.5 truncate">
                        Host: {a.host}:{a.port} · User: {a.user}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto justify-end">
                    {defaultId !== a.id && (
                      <Btn
                        variant="outline"
                        className="!px-3 !py-1.5 !text-xs font-semibold"
                        onClick={() => makeDefault(a.id)}
                      >
                        Make Default
                      </Btn>
                    )}
                    <Btn
                      variant="ghost"
                      className="!px-2.5 !py-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                      onClick={() => removeSender(a.id)}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Btn>
                  </div>
                </div>
              ))}
            </div>

            {senders.length > 0 && (
              <div className="p-6 border-t border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-900/30">
                <p className="text-xs font-semibold text-slate-900 dark:text-white mb-2 flex items-center gap-1.5">
                  <Send className="w-3.5 h-3.5 text-emerald-500" />
                  Test SMTP Delivery
                </p>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <input
                    aria-label="Test recipient"
                    value={testTo}
                    onChange={(e) => setTestTo(e.target.value)}
                    placeholder="Recipient email address (e.g. test@company.com)"
                    className="flex-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/60 rounded-xl px-3.5 py-2 text-xs font-medium outline-none focus:border-emerald-500 transition-colors text-slate-900 dark:text-white"
                  />
                  <Btn
                    variant="outline"
                    className="!px-4 !py-2 !text-xs font-semibold shrink-0"
                    onClick={() => sendTest(defaultId || senders[0]?.id)}
                    disabled={!testTo.includes("@") || testingId !== null}
                  >
                    {testingId ? "Sending Test…" : "Send Test Email"}
                  </Btn>
                </div>
              </div>
            )}
          </div>

        </div>

        {/* Right Column (Span 5): Signature, Tracking & Security */}
        <div className="lg:col-span-5 space-y-8">
          
          {/* Email Signature Card */}
          <div className="bg-white dark:bg-[#1a1b1e] border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
            <div className="p-6 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-emerald-500/10 text-emerald-600 rounded-xl">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">Global Email Signature</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Appended to outbound emails sent from CRM</p>
                </div>
              </div>
            </div>

            <div className="p-6 space-y-3">
              <textarea
                aria-label="Email signature"
                value={sigDraft}
                onChange={(e) => setSigDraft(e.target.value)}
                rows={4}
                placeholder={"Best regards,\n{first_name}\n{company}\n{phone}"}
                className="w-full bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700/60 rounded-xl p-3.5 text-xs font-medium text-slate-900 dark:text-slate-100 outline-none focus:border-emerald-500 transition-colors resize-none"
              />
              <p className="text-[11px] text-slate-400 dark:text-slate-500 font-medium">
                Dynamic placeholders supported: <code className="font-mono text-emerald-600 dark:text-emerald-400">{"{name}"}</code>, <code className="font-mono text-emerald-600 dark:text-emerald-400">{"{first_name}"}</code>, <code className="font-mono text-emerald-600 dark:text-emerald-400">{"{company}"}</code>, <code className="font-mono text-emerald-600 dark:text-emerald-400">{"{phone}"}</code>.
              </p>
              <div className="pt-2 flex justify-end">
                <Btn
                  onClick={saveSignature}
                  disabled={sigDraft === signature}
                  className="!px-4 !py-2 !text-xs font-semibold"
                >
                  Save Signature
                </Btn>
              </div>
            </div>
          </div>

          {/* Tracking & Preferences Card */}
          <div className="bg-white dark:bg-[#1a1b1e] border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
            <div className="p-6 border-b border-slate-100 dark:border-slate-800/80 flex items-center gap-3">
              <div className="p-2.5 bg-amber-500/10 text-amber-600 rounded-xl">
                <Eye className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">Email Open & Click Tracking</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Automated recipient analytics and compose rules</p>
              </div>
            </div>

            <div className="p-6 divide-y divide-slate-100 dark:divide-slate-800/60">
              <div className="py-3.5 flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">Open Tracking Pixel</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                    Embed invisible pixel to track when recipient opens your email.
                  </p>
                </div>
                <Toggle
                  on={tracking.open !== false}
                  onChange={(v) => saveConfig({ emailTracking: { ...tracking, open: v } }, "Tracking updated")}
                  ariaLabel="Open tracking"
                />
              </div>

              <div className="py-3.5 flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">Link (Click) Tracking</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                    Rewrite outbound links to measure recipient engagement.
                  </p>
                </div>
                <Toggle
                  on={tracking.click !== false}
                  onChange={(v) => saveConfig({ emailTracking: { ...tracking, click: v } }, "Tracking updated")}
                  ariaLabel="Link tracking"
                />
              </div>

              <div className="py-3.5 flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">Composer Intro Tip</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                    Display email composition tips for team members.
                  </p>
                </div>
                <Toggle
                  on={!!compose.introTip}
                  onChange={(v) => saveConfig({ emailCompose: { ...compose, introTip: v } }, "Compose setting updated")}
                  ariaLabel="Include intro tip"
                />
              </div>
            </div>
          </div>

          {/* Blocked Senders Security Card */}
          <div className="bg-white dark:bg-[#1a1b1e] border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
            <div className="p-6 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-rose-500/10 text-rose-600 rounded-xl">
                  <ShieldOff className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">Blocked Senders & Refusal</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Refuse outbound mail to specified addresses</p>
                </div>
              </div>
              <Btn variant="outline" className="!px-3 !py-1.5 !text-xs font-semibold" onClick={() => setBlockModal(true)}>
                <Plus className="w-3.5 h-3.5 mr-1" /> Add
              </Btn>
            </div>

            <div className="p-6 space-y-4">
              <div className="flex flex-wrap gap-2">
                {blocked.map((b, idx) => (
                  <span
                    key={b}
                    style={{ animationDelay: `${idx * 40}ms` }}
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-200/50 dark:border-rose-500/20 transition-all duration-300 hover:scale-105 animate-in fade-in zoom-in-95 fill-mode-both"
                  >
                    <ShieldOff className="w-3.5 h-3.5" />
                    {b}
                    <button
                      type="button"
                      aria-label={`Unblock ${b}`}
                      className="text-rose-400 hover:text-rose-600 transition-colors"
                      onClick={() => removeBlocked(b)}
                    >
                      ×
                    </button>
                  </span>
                ))}
                {blocked.length === 0 && (
                  <p className="text-xs text-slate-400 font-medium">No blocked addresses configured.</p>
                )}
              </div>
            </div>
          </div>

        </div>

      </div>

      {/* Modal: Add SMTP Sender */}
      <Modal
        open={senderModal}
        onClose={() => setSenderModal(false)}
        title="Add SMTP Sender Account"
        desc="Connect a corporate mailbox for CRM outreach. Passwords are encrypted at rest."
        footer={
          <>
            <Btn variant="ghost" onClick={() => setSenderModal(false)}>
              Cancel
            </Btn>
            <Btn onClick={addSender}>Connect Sender Account</Btn>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <div>
            <label htmlFor="sender-email" className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1.5">
              Sender Email Address
            </label>
            <TextField
              id="sender-email"
              value={senderForm.email}
              onChange={(v) => setSenderForm((f) => ({ ...f, email: v }))}
              placeholder="sales@company.com"
            />
          </div>

          <div>
            <label htmlFor="sender-name" className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1.5">
              Display Name
            </label>
            <TextField
              id="sender-name"
              value={senderForm.name}
              onChange={(v) => setSenderForm((f) => ({ ...f, name: v }))}
              placeholder="Acme Sales Team"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="sender-host" className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1.5">
                SMTP Host
              </label>
              <TextField
                id="sender-host"
                value={senderForm.host}
                onChange={(v) => setSenderForm((f) => ({ ...f, host: v }))}
                placeholder="smtp.gmail.com"
              />
            </div>
            <div>
              <label htmlFor="sender-port" className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1.5">
                Port
              </label>
              <TextField
                id="sender-port"
                value={senderForm.port}
                onChange={(v) => setSenderForm((f) => ({ ...f, port: v }))}
                placeholder="587"
              />
            </div>
          </div>

          <div>
            <label htmlFor="sender-user" className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1.5">
              SMTP Username
            </label>
            <TextField
              id="sender-user"
              value={senderForm.user}
              onChange={(v) => setSenderForm((f) => ({ ...f, user: v }))}
              placeholder="sales@company.com"
            />
          </div>

          <div>
            <label htmlFor="sender-pass" className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1.5">
              SMTP Password / App Password
            </label>
            <TextField
              id="sender-pass"
              type="password"
              value={senderForm.pass}
              onChange={(v) => setSenderForm((f) => ({ ...f, pass: v }))}
              placeholder="••••••••"
            />
          </div>

          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 text-[11px] text-amber-700 dark:text-amber-300 font-medium">
            Google Workspace and Outlook require generating an App Password from account security settings instead of your personal password.
          </div>
        </div>
      </Modal>

      {/* Modal: Block Sender */}
      <Modal
        open={blockModal}
        onClose={() => setBlockModal(false)}
        title="Block Address or Domain"
        desc="Outbound email to this recipient address will be refused automatically."
        footer={
          <>
            <Btn variant="ghost" onClick={() => setBlockModal(false)}>
              Cancel
            </Btn>
            <Btn onClick={addBlocked}>Block Address</Btn>
          </>
        }
      >
        <div>
          <label htmlFor="block-email" className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1.5">
            Email Address
          </label>
          <TextField
            id="block-email"
            value={blockInput}
            onChange={setBlockInput}
            placeholder="e.g. spammer@example.com"
          />
        </div>
      </Modal>

      {/* Floating Save Toast */}
      {saving && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold shadow-xl flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2">
          <div className="size-3 rounded-full border-2 border-emerald-400 border-t-transparent animate-spin" />
          Saving changes…
        </div>
      )}
    </div>
  );
}
