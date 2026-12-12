"use client";

import React, { useState, useEffect } from "react";
import {
  X,
  Paperclip,
  Calendar,
  Send,
  Sparkles,
  ChevronDown,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  AlignLeft,
  List,
  ListOrdered,
  Link2,
  Table,
  Code,
  Image as ImageIcon,
  Quote,
  Type,
  FileText,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export default function CrmSendMailModal({
  open,
  onClose,
  recipients = [], // Array of { id, name, email }
  onSend,
}) {
  const [sender, setSender] = useState("info@biginsender.com");
  const [replyTo, setReplyTo] = useState("info@biginsender.com");
  const [targetRecipients, setTargetRecipients] = useState([]);
  const [showCcBcc, setShowCcBcc] = useState(false);
  const [cc, setCc] = useState("");
  const [bcc, setBcc] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [attachments, setAttachments] = useState([]);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (open) {
      setTargetRecipients(
        Array.isArray(recipients)
          ? recipients.map((r) =>
              typeof r === "string"
                ? { name: r, email: r }
                : { id: r.id, name: r.name || r.email || "Contact", email: r.email || "" }
            )
          : []
      );
      setSubject("");
      setBody("");
      setAttachments([]);
    }
  }, [open, recipients]);

  if (!open) return null;

  const removeRecipient = (index) => {
    setTargetRecipients((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSend = async () => {
    if (!targetRecipients.length && !cc && !bcc) {
      toast.error("Please specify at least one recipient");
      return;
    }
    if (!subject.trim()) {
      toast.error("Please enter a subject");
      return;
    }

    setSending(true);
    try {
      if (onSend) {
        await onSend({
          sender,
          replyTo,
          recipients: targetRecipients,
          cc,
          bcc,
          subject,
          body,
          attachments,
        });
      } else {
        await new Promise((res) => setTimeout(res, 800));
        toast.success(`Mail sent successfully to ${targetRecipients.length} recipient(s)!`);
      }
      onClose();
    } catch (err) {
      toast.error(err.message || "Failed to send email");
    } finally {
      setSending(false);
    }
  };

  const handleFileAttach = (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length) {
      setAttachments((prev) => [...prev, ...files]);
      toast.success(`Attached ${files.length} file(s)`);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 animate-in fade-in duration-200">
      <div className="w-full max-w-5xl max-h-[92vh] bg-white dark:bg-[#1a1b1e] rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
        
        {/* Top Header Bar */}
        <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-900/60 shrink-0">
          <div className="flex items-center gap-3">
            {/* Sender Badge & Dropdown */}
            <div className="w-7 h-7 rounded-full bg-emerald-600 text-white font-extrabold text-[11px] flex items-center justify-center shrink-0">
              II
            </div>
            <div className="relative inline-flex items-center">
              <select
                value={sender}
                onChange={(e) => setSender(e.target.value)}
                className="appearance-none bg-transparent pr-6 text-[13.5px] font-semibold text-slate-800 dark:text-slate-100 outline-none cursor-pointer"
              >
                <option value="info@biginsender.com">info@biginsender.com</option>
                <option value="sales@erp.com">sales@erp.com</option>
                <option value="support@erp.com">support@erp.com</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-0 pointer-events-none" />
            </div>
          </div>

          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => toast.info("Email Template selection opened")}
              className="text-[13px] font-semibold text-sky-600 dark:text-sky-400 hover:underline inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>Choose Template</span>
              <FileText className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onClose}
              className="w-7 h-7 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Email Fields Area */}
        <div className="px-5 py-3 border-b border-slate-200/80 dark:border-slate-800/80 flex flex-col gap-2.5 shrink-0 bg-white dark:bg-[#1a1b1e]">
          
          {/* To Field */}
          <div className="flex items-center gap-3 min-h-[34px]">
            <span className="w-16 text-[13px] font-semibold text-slate-500 dark:text-slate-400">
              To<span className="text-rose-500">*</span>
            </span>
            <div className="flex-1 flex flex-wrap items-center gap-1.5">
              {targetRecipients.map((rcp, idx) => (
                <span
                  key={rcp.id || idx}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-100/90 dark:bg-sky-950/80 text-sky-900 dark:text-sky-200 text-[12.5px] font-medium border border-sky-200 dark:border-sky-800"
                >
                  <span>{rcp.name}</span>
                  <button
                    type="button"
                    onClick={() => removeRecipient(idx)}
                    className="w-3.5 h-3.5 rounded-full flex items-center justify-center text-sky-600 hover:text-sky-950 dark:hover:text-white transition-colors"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
              {targetRecipients.length === 0 && (
                <span className="text-[13px] text-slate-400 italic">No recipients selected</span>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowCcBcc(!showCcBcc)}
              className="text-[12.5px] font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer italic"
            >
              CC BCC
            </button>
          </div>

          {/* CC / BCC Fields */}
          {showCcBcc && (
            <div className="flex flex-col gap-2 pt-1 animate-in fade-in duration-150">
              <div className="flex items-center gap-3">
                <span className="w-16 text-[13px] font-semibold text-slate-500 dark:text-slate-400">CC</span>
                <input
                  type="email"
                  value={cc}
                  onChange={(e) => setCc(e.target.value)}
                  placeholder="Recipient CC emails..."
                  className="flex-1 outline-none text-[13px] text-slate-800 dark:text-slate-100 bg-transparent border-b border-slate-200 dark:border-slate-800 pb-1"
                />
              </div>
              <div className="flex items-center gap-3">
                <span className="w-16 text-[13px] font-semibold text-slate-500 dark:text-slate-400">BCC</span>
                <input
                  type="email"
                  value={bcc}
                  onChange={(e) => setBcc(e.target.value)}
                  placeholder="Recipient BCC emails..."
                  className="flex-1 outline-none text-[13px] text-slate-800 dark:text-slate-100 bg-transparent border-b border-slate-200 dark:border-slate-800 pb-1"
                />
              </div>
            </div>
          )}

          {/* Reply To Field */}
          <div className="flex items-center gap-3">
            <span className="w-16 text-[13px] font-semibold text-slate-500 dark:text-slate-400">Reply To</span>
            <div className="relative inline-flex items-center">
              <select
                value={replyTo}
                onChange={(e) => setReplyTo(e.target.value)}
                className="appearance-none bg-transparent pr-6 text-[13px] text-slate-700 dark:text-slate-300 outline-none cursor-pointer"
              >
                <option value="info@biginsender.com">info@biginsender.com</option>
                <option value="sales@erp.com">sales@erp.com</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-0 pointer-events-none" />
            </div>
          </div>

          {/* Subject Field */}
          <div className="flex items-center gap-3 pt-1 border-t border-slate-100 dark:border-slate-800/60">
            <span className="w-16 text-[13px] font-semibold text-slate-500 dark:text-slate-400">
              Subject<span className="text-rose-500">*</span>
            </span>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Enter subject line..."
              className="flex-1 outline-none text-[14px] font-medium text-slate-900 dark:text-white bg-transparent"
            />
          </div>
        </div>

        {/* Rich Text Formatting Bar */}
        <div className="px-5 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex flex-wrap items-center gap-1 text-slate-600 dark:text-slate-300">
            <button type="button" className="p-1.5 hover:bg-slate-200 dark:hover:bg-slate-800 rounded transition-colors" title="Bold"><Bold className="w-3.5 h-3.5" /></button>
            <button type="button" className="p-1.5 hover:bg-slate-200 dark:hover:bg-slate-800 rounded transition-colors" title="Italic"><Italic className="w-3.5 h-3.5" /></button>
            <button type="button" className="p-1.5 hover:bg-slate-200 dark:hover:bg-slate-800 rounded transition-colors" title="Underline"><Underline className="w-3.5 h-3.5" /></button>
            <button type="button" className="p-1.5 hover:bg-slate-200 dark:hover:bg-slate-800 rounded transition-colors" title="Strikethrough"><Strikethrough className="w-3.5 h-3.5" /></button>
            <span className="w-[1px] h-4 bg-slate-300 dark:bg-slate-700 mx-1" />
            <span className="text-[12px] font-medium px-1 flex items-center gap-0.5 cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-800 rounded">F <ChevronDown className="w-3 h-3" /></span>
            <span className="text-[12px] font-medium px-1 flex items-center gap-0.5 cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-800 rounded">10 <ChevronDown className="w-3 h-3" /></span>
            <span className="text-[12px] font-medium px-1 flex items-center gap-0.5 cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-800 rounded">A <ChevronDown className="w-3 h-3" /></span>
            <span className="w-[1px] h-4 bg-slate-300 dark:bg-slate-700 mx-1" />
            <button type="button" className="p-1.5 hover:bg-slate-200 dark:hover:bg-slate-800 rounded transition-colors" title="Align"><AlignLeft className="w-3.5 h-3.5" /></button>
            <button type="button" className="p-1.5 hover:bg-slate-200 dark:hover:bg-slate-800 rounded transition-colors" title="Bullet List"><List className="w-3.5 h-3.5" /></button>
            <button type="button" className="p-1.5 hover:bg-slate-200 dark:hover:bg-slate-800 rounded transition-colors" title="Numbered List"><ListOrdered className="w-3.5 h-3.5" /></button>
            <span className="w-[1px] h-4 bg-slate-300 dark:bg-slate-700 mx-1" />
            <button type="button" className="p-1.5 hover:bg-slate-200 dark:hover:bg-slate-800 rounded transition-colors" title="Link"><Link2 className="w-3.5 h-3.5" /></button>
            <button type="button" className="p-1.5 hover:bg-slate-200 dark:hover:bg-slate-800 rounded transition-colors" title="Table"><Table className="w-3.5 h-3.5" /></button>
            <button type="button" className="p-1.5 hover:bg-slate-200 dark:hover:bg-slate-800 rounded transition-colors" title="Code"><Code className="w-3.5 h-3.5" /></button>
            <button type="button" className="p-1.5 hover:bg-slate-200 dark:hover:bg-slate-800 rounded transition-colors" title="Image"><ImageIcon className="w-3.5 h-3.5" /></button>
            <button type="button" className="p-1.5 hover:bg-slate-200 dark:hover:bg-slate-800 rounded transition-colors" title="Quote"><Quote className="w-3.5 h-3.5" /></button>
          </div>

          <button
            type="button"
            onClick={() => toast.info("Booking Links menu opened")}
            className="text-[12.5px] font-semibold text-sky-600 dark:text-sky-400 hover:underline inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Calendar className="w-3.5 h-3.5 text-sky-600" />
            <span>Booking Links</span>
            <ChevronDown className="w-3 h-3" />
          </button>
        </div>

        {/* Email Content Text Body */}
        <div className="p-5 flex-1 overflow-y-auto min-h-[260px] bg-white dark:bg-[#1a1b1e]">
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Write your email message here..."
            className="w-full h-full min-h-[220px] bg-transparent outline-none resize-none text-[14px] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 leading-relaxed font-sans"
          />

          {attachments.length > 0 && (
            <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap gap-2">
              {attachments.map((file, i) => (
                <div key={i} className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[12.5px] font-medium text-slate-700 dark:text-slate-300">
                  <Paperclip className="w-3.5 h-3.5 text-slate-500" />
                  <span className="truncate max-w-[160px]">{file.name}</span>
                  <button
                    type="button"
                    onClick={() => setAttachments((prev) => prev.filter((_, idx) => idx !== i))}
                    className="text-slate-400 hover:text-rose-500 transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Bottom Footer Action Bar */}
        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => toast.info("AI Writing & Grammar check enabled")}
              className="text-slate-500 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors inline-flex items-center gap-1 cursor-pointer"
              title="AI Assistant"
            >
              <Sparkles className="w-4 h-4 text-emerald-600" />
              <ChevronDown className="w-3 h-3 text-slate-400" />
            </button>

            <label className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer">
              <Paperclip className="w-4 h-4 text-slate-500" />
              <span>Attach File</span>
              <input type="file" multiple onChange={handleFileAttach} className="hidden" />
            </label>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => toast.info("Schedule email feature opened")}
              className="px-4 py-2 text-[13px] font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800 rounded-full transition-colors inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Calendar className="w-3.5 h-3.5 text-slate-500" />
              <span>Schedule</span>
            </button>

            <button
              type="button"
              disabled={sending}
              onClick={handleSend}
              className="px-6 py-2 rounded-full bg-[#10b981] hover:bg-[#059669] text-white font-bold text-[13.5px] inline-flex items-center gap-2 transition-all shadow-md cursor-pointer disabled:opacity-50"
            >
              {sending ? (
                <span>Sending...</span>
              ) : (
                <>
                  <span>Send</span>
                </>
              )}
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
