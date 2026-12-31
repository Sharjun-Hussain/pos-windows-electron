"use client";

import { Check, Clipboard, Code2, Copy, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  buildFetchSnippet,
  buildJsEmbed,
  buildPayload,
  buildPlainEmbed,
  captureUrl,
} from "./shared";

const TABS = [
  {
    id: "own",
    label: "My own form",
    text: "Keep your website's design. When the visitor presses send, run this code with their answers.",
  },
  {
    id: "json",
    label: "Payload only",
    text: "For a developer, a server or another tool. Send this JSON with a POST request to the link.",
  },
  {
    id: "js",
    label: "Ready HTML form",
    text: "No form on your website yet? Paste this one. It has no styling, so your website's styles apply.",
  },
  {
    id: "html",
    label: "Without JavaScript",
    text: "For very simple websites. The visitor lands on a plain reply page after sending.",
  },
];

export default function WebFormEmbedModal({ form, apiBase, onClose }) {
  const [tab, setTab] = useState("own");
  const [copiedKey, setCopiedKey] = useState(null);

  useEffect(() => {
    if (!form) return;
    setTab("own");
    setCopiedKey(null);
  }, [form]);

  useEffect(() => {
    if (!form) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [form, onClose]);

  if (!form) return null;

  const endpoint = captureUrl(apiBase, form);
  const code = {
    own: buildFetchSnippet,
    json: (_base, f) => buildPayload(f),
    js: buildJsEmbed,
    html: buildPlainEmbed,
  }[tab](apiBase, form);

  const copy = async (text, key = "main") => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      toast.success("Copied to clipboard");
      setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      toast.error("Copy failed — copy manually");
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Integrate ${form.name}`}
    >
      <div className="w-full max-w-[660px] max-h-[88vh] flex flex-col bg-white dark:bg-[#141518] rounded-xl border border-slate-200 dark:border-[#23252a] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-[#23252a] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#248259]/10 text-[#248259] dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Code2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-[14px] font-semibold text-slate-900 dark:text-slate-100 truncate">
                Integrate “{form.name}”
              </h2>
              <p className="text-[11.5px] text-slate-500 dark:text-slate-400">
                Works from any website, with any design
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-7 h-7 rounded-md flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div
          className="px-5 border-b border-slate-200 dark:border-[#23252a] bg-slate-50/70 dark:bg-[#0f0f11]/60 flex items-center gap-5 shrink-0"
          role="tablist"
          aria-label="Ways to integrate"
        >
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => {
                setTab(t.id);
                setCopiedKey(null);
              }}
              className={cn(
                "py-2.5 text-[12.5px] font-medium border-b-2 transition-colors cursor-pointer",
                tab === t.id
                  ? "border-[#248259] text-slate-900 dark:text-slate-100"
                  : "border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200",
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="p-5 overflow-y-auto flex-1 space-y-3.5">
          <p className="text-[12px] text-slate-600 dark:text-slate-400">
            {TABS.find((t) => t.id === tab).text}
          </p>

          {tab === "json" && (
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-[#23252a] dark:bg-[#0f0f11]">
              <span className="text-[11px] font-semibold text-[#248259] dark:text-emerald-400">
                POST
              </span>
              <span className="min-w-0 flex-1 break-all font-mono text-[11.5px] text-slate-700 dark:text-slate-300">
                {endpoint}
              </span>
              <button
                type="button"
                onClick={() => copy(endpoint, "link")}
                className="shrink-0 cursor-pointer text-[11.5px] font-medium text-[#248259] hover:underline dark:text-emerald-400"
              >
                {copiedKey === "link" ? "Copied" : "Copy link"}
              </button>
            </div>
          )}

          <pre className="bg-[#0f0f11] border border-slate-800 text-emerald-300 text-[12px] leading-relaxed rounded-lg p-3.5 overflow-x-auto whitespace-pre-wrap break-all font-mono">
            {code}
          </pre>

          {(tab === "own" || tab === "json") &&
            (form.fields || []).length > 0 && (
              <div className="rounded-lg border border-slate-200 dark:border-[#23252a] overflow-hidden">
                <div className="px-3.5 py-2 bg-slate-50 dark:bg-[#0f0f11] border-b border-slate-200 dark:border-[#23252a] text-[12px] font-medium text-slate-700 dark:text-slate-300">
                  Field names to send
                </div>
                {(form.fields || []).map((f) => (
                  <div
                    key={f.key}
                    className="flex items-center justify-between gap-3 px-3.5 py-2 border-b border-slate-100 dark:border-[#23252a] last:border-0 text-[12.5px]"
                  >
                    <span className="text-slate-800 dark:text-slate-200 truncate">
                      {f.label || f.key}
                      {f.required && <span className="text-rose-500"> *</span>}
                    </span>
                    <button
                      type="button"
                      onClick={() => copy(f.key, f.key)}
                      className="inline-flex items-center gap-1.5 font-mono text-[11.5px] text-[#248259] dark:text-emerald-400 hover:underline cursor-pointer shrink-0"
                      title="Copy field key"
                    >
                      <span>{f.key}</span>
                      {copiedKey === f.key ? (
                        <Check className="w-3 h-3" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                    </button>
                  </div>
                ))}
              </div>
            )}

          <p className="text-[12px] text-slate-600 dark:text-slate-400">
            Every submission becomes a new lead in{" "}
            <Link
              href="/crm/leads/inbox"
              className="font-medium text-[#248259] hover:underline dark:text-emerald-400"
            >
              Leads Inbox
            </Link>
            . Open the lead to read all the answers.
          </p>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-200 dark:border-[#23252a] bg-slate-50/70 dark:bg-[#0f0f11]/60 flex items-center justify-between shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="h-8 px-3.5 rounded-lg text-[12.5px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/5 transition-colors cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => copy(code, "main")}
            className="h-8 px-4 rounded-lg bg-[#248259] hover:bg-[#1e6f4a] text-white text-[12.5px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            {copiedKey === "main" ? (
              <Check className="w-3.5 h-3.5" />
            ) : (
              <Clipboard className="w-3.5 h-3.5" />
            )}
            <span>
              {copiedKey === "main"
                ? "Copied"
                : tab === "json"
                  ? "Copy payload"
                  : "Copy code"}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
