"use client";

import { KeyRound, Loader2, Save, Settings2, Shield, X } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { API } from "./visitorUtils";

export default function VisitorSettingsModal({
  open,
  onClose,
  token,
  initialSettings,
  onSaved,
}) {
  const [allowedDomains, setAllowedDomains] = useState("");
  const [highIntentPaths, setHighIntentPaths] = useState("");
  const [hideBotsByDefault, setHideBotsByDefault] = useState(true);
  const [anonymizeIp, setAnonymizeIp] = useState(false);
  const [requireConsent, setRequireConsent] = useState(false);
  const [respectDnt, setRespectDnt] = useState(false);
  const [captureForms, setCaptureForms] = useState(false);
  const [retentionDays, setRetentionDays] = useState(90);
  const [enrichmentProvider, setEnrichmentProvider] = useState("none");
  const [ipinfoToken, setIpinfoToken] = useState("");
  const [clearbitApiKey, setClearbitApiKey] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !initialSettings) return;
    setAllowedDomains((initialSettings.allowedDomains || []).join("\n"));
    setHighIntentPaths((initialSettings.highIntentPaths || []).join("\n"));
    setHideBotsByDefault(initialSettings.hideBotsByDefault !== false);
    setAnonymizeIp(initialSettings.anonymizeIp === true);
    setRequireConsent(initialSettings.requireConsent === true);
    setRespectDnt(initialSettings.respectDnt === true);
    setCaptureForms(initialSettings.captureForms === true);
    setRetentionDays(initialSettings.retentionDays || 90);
    setEnrichmentProvider(initialSettings.enrichmentProvider || "none");
    setIpinfoToken("");
    setClearbitApiKey("");
  }, [open, initialSettings]);

  if (!open) return null;

  const save = async (e) => {
    e.preventDefault();
    if (!token || saving) return;
    setSaving(true);
    try {
      const payload = {
        allowedDomains,
        highIntentPaths,
        hideBotsByDefault,
        anonymizeIp,
        requireConsent,
        respectDnt,
        captureForms,
        retentionDays: Number(retentionDays) || 90,
        enrichmentProvider,
      };
      if (ipinfoToken.trim()) payload.ipinfoToken = ipinfoToken.trim();
      if (clearbitApiKey.trim()) payload.clearbitApiKey = clearbitApiKey.trim();

      const res = await fetch(`${API}/crm/visitors/settings`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || "Failed to save settings");
      toast.success("Web Visitor settings saved");
      onSaved?.(json?.data);
      onClose();
    } catch (err) {
      toast.error(err.message || "Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  const clearKey = async (field) => {
    if (!token || saving) return;
    setSaving(true);
    try {
      const res = await fetch(`${API}/crm/visitors/settings`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ [field]: true }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || "Could not remove key");
      toast.success("API key removed");
      onSaved?.(json?.data);
    } catch (err) {
      toast.error(err.message || "Could not remove key");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <form
        onSubmit={save}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl bg-white dark:bg-[#1a1b1e] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
      >
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-[15.5px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Settings2 className="w-4 h-4 text-[#248259]" />
              Web Visitors Settings
            </h2>
            <p className="text-[12px] text-slate-500 dark:text-slate-400 mt-0.5">
              Configure domain security, intent scoring paths, privacy, and IP
              company enrichment.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto custom-scrollbar space-y-5">
          {/* Domain allowlist */}
          <div>
            <label className="text-[12px] font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5 mb-1">
              <Shield className="w-3.5 h-3.5 text-emerald-600" />
              Allowed domains (one per line)
            </label>
            <textarea
              rows={3}
              value={allowedDomains}
              onChange={(e) => setAllowedDomains(e.target.value)}
              placeholder={"example.com\n*.example.com"}
              className="w-full bg-white dark:bg-[#0f0f11] border border-slate-300 dark:border-slate-700 focus:border-[#248259] rounded-lg px-3 py-2 text-[12.5px] text-slate-700 dark:text-slate-200 outline-none font-mono"
            />
            <p className="text-[11px] text-slate-400 mt-1">
              Leave blank to accept tracking hits from any domain. Recommended
              for production to block spoofed traffic.
            </p>
          </div>

          {/* High-intent paths */}
          <div>
            <label className="text-[12px] font-bold text-slate-800 dark:text-slate-200 block mb-1">
              High-intent page paths (one per line)
            </label>
            <textarea
              rows={4}
              value={highIntentPaths}
              onChange={(e) => setHighIntentPaths(e.target.value)}
              placeholder={"/pricing\n/demo\n/contact\n/checkout"}
              className="w-full bg-white dark:bg-[#0f0f11] border border-slate-300 dark:border-slate-700 focus:border-[#248259] rounded-lg px-3 py-2 text-[12.5px] text-slate-700 dark:text-slate-200 outline-none font-mono"
            />
            <p className="text-[11px] text-slate-400 mt-1">
              Visitors hitting these URLs automatically earn higher intent
              scores (Warm / Hot).
            </p>
          </div>

          {/* Enrichment */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-4 space-y-3 bg-slate-50/70 dark:bg-slate-800/30">
            <div className="flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-violet-500" />
              <h3 className="text-[12.5px] font-bold text-slate-800 dark:text-slate-200">
                IP &amp; Company Enrichment (Optional)
              </h3>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              CRM matching, Live Chat, and Web Forms always run automatically.
              Optionally add an API key to enrich anonymous IPs with country,
              city, and company info.
            </p>
            <select
              value={enrichmentProvider}
              onChange={(e) => setEnrichmentProvider(e.target.value)}
              className="w-full bg-white dark:bg-[#0f0f11] border border-slate-300 dark:border-slate-700 focus:border-[#248259] rounded-lg px-3 py-2 text-[12.5px] text-slate-700 dark:text-slate-200 outline-none"
            >
              <option value="none">None (CRM, forms &amp; chat only)</option>
              <option value="ipinfo">IPinfo (Geo + Company)</option>
              <option value="clearbit">Clearbit Reveal (Company + Geo)</option>
            </select>

            {enrichmentProvider === "ipinfo" && (
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11.5px] font-bold text-slate-600 dark:text-slate-300">
                    IPinfo Token
                  </label>
                  {initialSettings?.has_ipinfo_token && (
                    <button
                      type="button"
                      onClick={() => clearKey("clearIpinfoToken")}
                      className="text-[11px] font-bold text-rose-500 hover:underline"
                    >
                      Remove saved token
                    </button>
                  )}
                </div>
                <input
                  type="password"
                  value={ipinfoToken}
                  onChange={(e) => setIpinfoToken(e.target.value)}
                  placeholder={
                    initialSettings?.has_ipinfo_token
                      ? "•••••••• (saved — enter new to replace)"
                      : "Paste IPinfo API token"
                  }
                  className="w-full bg-white dark:bg-[#0f0f11] border border-slate-300 dark:border-slate-700 focus:border-[#248259] rounded-lg px-3 py-2 text-[12.5px] text-slate-700 dark:text-slate-200 outline-none"
                />
              </div>
            )}

            {enrichmentProvider === "clearbit" && (
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11.5px] font-bold text-slate-600 dark:text-slate-300">
                    Clearbit Reveal API Key
                  </label>
                  {initialSettings?.has_clearbit_key && (
                    <button
                      type="button"
                      onClick={() => clearKey("clearClearbitApiKey")}
                      className="text-[11px] font-bold text-rose-500 hover:underline"
                    >
                      Remove saved key
                    </button>
                  )}
                </div>
                <input
                  type="password"
                  value={clearbitApiKey}
                  onChange={(e) => setClearbitApiKey(e.target.value)}
                  placeholder={
                    initialSettings?.has_clearbit_key
                      ? "•••••••• (saved — enter new to replace)"
                      : "sk_..."
                  }
                  className="w-full bg-white dark:bg-[#0f0f11] border border-slate-300 dark:border-slate-700 focus:border-[#248259] rounded-lg px-3 py-2 text-[12.5px] text-slate-700 dark:text-slate-200 outline-none"
                />
              </div>
            )}
          </div>

          {/* Toggles */}
          <div className="grid sm:grid-cols-2 gap-3">
            {[
              {
                label: "Hide bots by default",
                desc: "Filter crawlers out of the main feed",
                checked: hideBotsByDefault,
                set: setHideBotsByDefault,
              },
              {
                label: "Anonymize IP addresses",
                desc: "Mask last octet before saving to DB",
                checked: anonymizeIp,
                set: setAnonymizeIp,
              },
              {
                label: "Default auto-capture forms",
                desc: "Pre-toggle option in snippet builder",
                checked: captureForms,
                set: setCaptureForms,
              },
              {
                label: "Default consent gate",
                desc: "Pre-toggle GDPR consent in snippet",
                checked: requireConsent,
                set: setRequireConsent,
              },
              {
                label: "Default Respect DNT",
                desc: "Pre-toggle Do Not Track in snippet",
                checked: respectDnt,
                set: setRespectDnt,
              },
            ].map((item) => (
              <label
                key={item.label}
                className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40"
              >
                <input
                  type="checkbox"
                  checked={item.checked}
                  onChange={(e) => item.set(e.target.checked)}
                  className="mt-0.5 accent-[#248259]"
                />
                <div>
                  <p className="text-[12px] font-bold text-slate-800 dark:text-slate-200">
                    {item.label}
                  </p>
                  <p className="text-[10.5px] text-slate-400">{item.desc}</p>
                </div>
              </label>
            ))}

            <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-700">
              <label className="text-[12px] font-bold text-slate-800 dark:text-slate-200 block mb-1">
                Data retention (days)
              </label>
              <input
                type="number"
                min={7}
                max={730}
                value={retentionDays}
                onChange={(e) => setRetentionDays(e.target.value)}
                className="w-full bg-white dark:bg-[#0f0f11] border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1 text-[12px] text-slate-700 dark:text-slate-200 outline-none"
              />
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2 bg-slate-50/50 dark:bg-slate-900/30">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-lg text-[12.5px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-[12.5px] font-bold bg-[#248259] hover:bg-[#1e6f4a] text-white disabled:opacity-60 transition-colors"
          >
            {saving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            Save settings
          </button>
        </div>
      </form>
    </div>
  );
}

