"use client";

import { Calendar, ListTodo, Phone, X } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

const TYPE_META = {
  task: {
    apiType: "Task",
    icon: ListTodo,
    title: "Create a Task",
    verb: "Create task",
  },
  event: {
    apiType: "Meeting",
    icon: Calendar,
    title: "Create an Event",
    verb: "Create event",
  },
  call: { apiType: "Call", icon: Phone, title: "Log a Call", verb: "Log call" },
};

const todayInput = () => {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

/**
 * Compact Bigin-style quick-create dialog for activities against a contact.
 * Fields adapt per type; saving POSTs to /crm/activities.
 */
export default function ActivityQuickCreate({
  open,
  type = "task",
  contact,
  onClose,
  onSave,
}) {
  const meta = TYPE_META[type] || TYPE_META.task;
  const Icon = meta.icon;

  const [subject, setSubject] = useState("");
  const [dueDate, setDueDate] = useState(todayInput());
  const [dueTime, setDueTime] = useState("");
  const [location, setLocation] = useState("");
  const [duration, setDuration] = useState("");
  const [priority, setPriority] = useState("Medium");
  const [notes, setNotes] = useState("");
  const [completed, setCompleted] = useState(type === "call");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (open) {
      const name = contact?.name || "contact";
      setSubject(
        type === "call"
          ? `Call with ${name}`
          : type === "event"
            ? `Meeting with ${name}`
            : `Follow up with ${name}`,
      );
      setDueDate(todayInput());
      setDueTime("");
      setLocation("");
      setDuration("");
      setPriority("Medium");
      setNotes("");
      setCompleted(type === "call");
      setError("");
      setSaving(false);
    }
  }, [open, type, contact]);

  if (!open) return null;

  const save = async () => {
    if (!subject.trim()) {
      setError("Subject is required");
      return;
    }
    setError("");
    setSaving(true);
    try {
      await onSave({
        type: meta.apiType,
        subject: subject.trim(),
        contact_id: contact?.id || null,
        due_date: dueDate || null,
        due_time: dueTime || null,
        location: location.trim() || null,
        duration: duration.trim() || null,
        priority,
        description: notes.trim() || null,
        is_done: completed,
      });
    } catch (e) {
      setError(e.message || "Failed to save");
      setSaving(false);
    }
  };

  const inputCls =
    "w-full bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-[13px] text-slate-800 dark:text-slate-200 outline-none focus:border-emerald-500 transition-colors";
  const labelCls =
    "text-[12px] font-bold text-slate-700 dark:text-slate-300 block mb-1.5";

  return (
    <div className="fixed inset-0 z-[120] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div className="w-full max-w-md bg-white dark:bg-[#1a1b1e] rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden animate-in fade-in zoom-in-95 slide-in-from-bottom-4 duration-300">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-3">
          <span className="w-9 h-9 rounded-xl bg-emerald-600/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <Icon className="w-[18px] h-[18px]" />
          </span>
          <div className="flex-1 min-w-0">
            <h3 className="text-[15px] font-bold text-slate-900 dark:text-white tracking-tight">
              {meta.title}
            </h3>
            <p className="text-[12px] text-slate-500 dark:text-slate-400 truncate">
              For {contact?.name || "contact"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-4 space-y-3.5 max-h-[65vh] overflow-y-auto custom-scrollbar">
          <div>
            <label htmlFor="qc-subject" className={labelCls}>
              Subject <span className="text-rose-500">*</span>
            </label>
            <input
              id="qc-subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="What is this about?"
              className={cn(
                inputCls,
                error && !subject.trim() && "border-rose-500",
              )}
            />
          </div>

          {(type === "task" || type === "event") && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="qc-date" className={labelCls}>
                  {type === "event" ? "Date" : "Due date"}
                </label>
                <input
                  id="qc-date"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className={inputCls}
                />
              </div>
              {type === "event" ? (
                <div>
                  <label htmlFor="qc-time" className={labelCls}>
                    Time
                  </label>
                  <input
                    id="qc-time"
                    type="time"
                    value={dueTime}
                    onChange={(e) => setDueTime(e.target.value)}
                    className={inputCls}
                  />
                </div>
              ) : (
                <div>
                  <label htmlFor="qc-priority" className={labelCls}>
                    Priority
                  </label>
                  <select
                    id="qc-priority"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value)}
                    className={inputCls}
                  >
                    {["Low", "Medium", "High"].map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

          {type === "event" && (
            <div>
              <label htmlFor="qc-location" className={labelCls}>
                Location
              </label>
              <input
                id="qc-location"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Office, video link, address…"
                className={inputCls}
              />
            </div>
          )}

          {type === "call" && (
            <div>
              <label htmlFor="qc-duration" className={labelCls}>
                Duration
              </label>
              <input
                id="qc-duration"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                placeholder="e.g. 15m, 1h"
                className={inputCls}
              />
            </div>
          )}

          <div>
            <label htmlFor="qc-notes" className={labelCls}>
              {type === "call" ? "Call outcome" : "Notes"}
            </label>
            <textarea
              id="qc-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={
                type === "call"
                  ? "What was discussed and agreed…"
                  : "Extra details…"
              }
              className={cn(inputCls, "resize-y min-h-[76px]")}
            />
          </div>

          <label className="flex items-center gap-2.5 text-[13px] font-semibold text-slate-700 dark:text-slate-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={completed}
              onChange={(e) => setCompleted(e.target.checked)}
              className="w-4 h-4 rounded accent-emerald-600"
            />
            Mark as completed
          </label>

          {error && (
            <p className="text-[12px] font-semibold text-rose-500">{error}</p>
          )}
        </div>

        <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-800/40 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="px-4 py-2 rounded-lg text-[13px] font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={save}
            disabled={saving}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[13px] font-bold shadow-sm transition-colors disabled:opacity-60"
          >
            {saving ? "Saving…" : meta.verb}
          </button>
        </div>
      </div>
    </div>
  );
}
