"use client";

import { Check, Clipboard, Code2, Shield, Sparkles, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { buildInlineSnippet, buildSdkSnippet } from "./visitorUtils";

export default function VisitorSnippetModal({
  open,
  onClose,
  organizationId,
  settings,
}) {
  const [tab, setTab] = useState("sdk");
  const [captureForms, setCaptureForms] = useState(
    settings?.captureForms === true,
  );
  const [requireConsent, setRequireConsent] = useState(
    settings?.requireConsent === true,
  );
  const [respectDnt, setRespectDnt] = useState(settings?.respectDnt === true);
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const snippet =
    tab === "sdk"
      ? organizationId
        ? buildSdkSnippet(organizationId, {
            captureForms,
            requireConsent,
            respectDnt,
          })
        : "Loading workspace…"
      : organizationId
        ? buildInlineSnippet(organizationId)
        : "Loading workspace…";

  const jsApiExample = `// Identify a visitor after login or form submission
window.CoDeskTracker?.identify({
  name: "Ayesha Perera",
  email: "ayesha@acme.lk",
  company: "Acme Holdings"
});

// Track a custom high-intent event
window.CoDeskTracker?.track("requested_demo", { plan: "Enterprise" });

// If consent mode is enabled, call when the user clicks "Accept"
window.CoDeskTracker?.grantConsent();`;

  const copyText = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast.success("Snippet copied");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Copy failed — select the code manually");
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white dark:bg-[#1a1b1e] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-[15.5px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Code2 className="w-4 h-4 text-[#248259]" />
              Install Tracking Script
            </h2>
            <p className="text-[12px] text-slate-500 dark:text-slate-400 mt-0.5">
              Tracks pageviews, SPA routes, engagement time, scroll depth, and
              CTA clicks — cookie-free.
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

        <div className="p-5 overflow-y-auto custom-scrollbar space-y-4">
          <div className="flex gap-2">
            {[
              { id: "sdk", label: "Recommended SDK" },
              { id: "inline", label: "Minimal Inline Snippet" },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-[12px] font-bold transition-colors",
                  tab === item.id
                    ? "bg-[#248259] text-white"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700",
                )}
              >
                {item.label}
              </button>
            ))}
          </div>

          {tab === "sdk" && (
            <div className="grid sm:grid-cols-3 gap-2.5">
              <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40">
                <input
                  type="checkbox"
                  checked={captureForms}
                  onChange={(e) => setCaptureForms(e.target.checked)}
                  className="mt-0.5 accent-[#248259]"
                />
                <div>
                  <p className="text-[12px] font-bold text-slate-800 dark:text-slate-200">
                    Auto-capture forms
                  </p>
                  <p className="text-[10.5px] text-slate-400">
                    Identify from email/name inputs
                  </p>
                </div>
              </label>

              <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40">
                <input
                  type="checkbox"
                  checked={requireConsent}
                  onChange={(e) => setRequireConsent(e.target.checked)}
                  className="mt-0.5 accent-[#248259]"
                />
                <div>
                  <p className="text-[12px] font-bold text-slate-800 dark:text-slate-200">
                    Consent gate
                  </p>
                  <p className="text-[10.5px] text-slate-400">
                    Wait for GDPR grantConsent()
                  </p>
                </div>
              </label>

              <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40">
                <input
                  type="checkbox"
                  checked={respectDnt}
                  onChange={(e) => setRespectDnt(e.target.checked)}
                  className="mt-0.5 accent-[#248259]"
                />
                <div>
                  <p className="text-[12px] font-bold text-slate-800 dark:text-slate-200">
                    Respect DNT
                  </p>
                  <p className="text-[10.5px] text-slate-400">
                    Skip browser Do Not Track
                  </p>
                </div>
              </label>
            </div>
          )}

          <div className="bg-slate-950 rounded-xl p-4 relative">
            <button
              type="button"
              onClick={() => copyText(snippet)}
              disabled={!organizationId}
              className="absolute top-3 right-3 flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/20 text-[11px] font-bold text-white transition-colors"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <Clipboard className="w-3.5 h-3.5" />
              )}
              {copied ? "Copied" : "Copy"}
            </button>
            <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 mb-2">
              Paste before &lt;/head&gt; or &lt;/body&gt; on your website
            </p>
            <pre className="text-[11.5px] leading-relaxed text-emerald-300 overflow-x-auto custom-scrollbar whitespace-pre-wrap break-all">
              {snippet}
            </pre>
          </div>

          {tab === "sdk" && (
            <div className="space-y-2">
              <p className="text-[11.5px] font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-violet-500" />
                JavaScript API (optional)
              </p>
              <div className="bg-slate-900 rounded-xl p-3.5 relative">
                <button
                  type="button"
                  onClick={() => copyText(jsApiExample)}
                  className="absolute top-2.5 right-2.5 text-[10.5px] font-bold text-slate-300 hover:text-white"
                >
                  Copy
                </button>
                <pre className="text-[11px] leading-relaxed text-sky-200 overflow-x-auto custom-scrollbar">
                  {jsApiExample}
                </pre>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                Automatically shares visitor IDs with the CoDesk Live Chat
                widget when both are installed on your site.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

