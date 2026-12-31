"use client";

import {
  AlignLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  Eye,
  Globe,
  Hash,
  LayoutList,
  Loader2,
  Mail,
  Monitor,
  Phone,
  Plus,
  Send,
  ShieldCheck,
  Smartphone,
  Trash2,
  Type,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
  FORM_TEMPLATES,
  MAP_OPTIONS,
  newField,
  TYPE_OPTIONS,
  UNMAPPED_SENTINEL,
} from "./shared";

const BUILDER_STEPS = ["Details", "Fields", "Publish"];

let uidSeq = 1;
const withUid = (field) => ({
  ...field,
  _uid: field._uid || `wf_u_${uidSeq++}`,
});

function FieldTypeIcon({ type, className }) {
  if (type === "email") return <Mail className={className} />;
  if (type === "tel") return <Phone className={className} />;
  if (type === "number") return <Hash className={className} />;
  if (type === "textarea") return <AlignLeft className={className} />;
  return <Type className={className} />;
}

export default function WebFormBuilderModal({
  open,
  editing,
  template = null,
  apiBase,
  headers,
  onClose,
  onSaved,
}) {
  const [draft, setDraft] = useState({
    name: "",
    status: "active",
    success_message: "",
    redirect_url: "",
    fields: [],
  });
  const [step, setStep] = useState(0);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [previewDevice, setPreviewDevice] = useState("desktop");
  const [previewValues, setPreviewValues] = useState({});

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setDraft({
        name: editing.name || "",
        status: editing.status === "paused" ? "paused" : "active",
        success_message: editing.success_message || "",
        redirect_url: editing.redirect_url || "",
        fields: (editing.fields || []).map((f, i) =>
          withUid({
            ...f,
            key: f.key || `field_${i}`,
            type: f.type || "text",
            required: Boolean(f.required),
            mapTo: f.mapTo || "",
          }),
        ),
      });
    } else {
      setDraft({
        name: template?.name || "",
        status: "active",
        success_message: template?.success_message || "",
        redirect_url: template?.redirect_url || "",
        fields: template?.fields?.map((f) => withUid({ ...f })) || [
          withUid({
            ...newField(1),
            key: "name",
            label: "Full name",
            type: "text",
            required: true,
            mapTo: "name",
          }),
          withUid({
            ...newField(2),
            key: "email",
            label: "Email",
            type: "email",
            required: true,
            mapTo: "email",
          }),
          withUid({
            ...newField(3),
            key: "phone",
            label: "Phone",
            type: "tel",
            required: false,
            mapTo: "phone",
          }),
        ],
      });
    }
    setStep(0);
    setTried(false);
    setPreviewDevice("desktop");
    setPreviewValues({});
  }, [open, editing, template]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape" && !busy) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, busy, onClose]);

  if (!open) return null;

  const applyTemplate = (template) => {
    setTried(false);
    setDraft((d) => ({
      ...d,
      name: template.name,
      success_message: template.success_message,
      fields: template.fields.map((f) => withUid({ ...f })),
    }));
  };

  const setField = (index, patch) =>
    setDraft((d) => ({
      ...d,
      fields: d.fields.map((f, i) => (i === index ? { ...f, ...patch } : f)),
    }));

  const addField = () =>
    setDraft((d) => ({
      ...d,
      fields: [...d.fields, withUid(newField(d.fields.length + 1))],
    }));

  const removeField = (index) =>
    setDraft((d) => ({
      ...d,
      fields: d.fields.filter((_, i) => i !== index),
    }));

  const moveField = (index, dir) =>
    setDraft((d) => {
      const next = [...d.fields];
      const j = index + dir;
      if (j < 0 || j >= next.length) return d;
      [next[index], next[j]] = [next[j], next[index]];
      return { ...d, fields: next };
    });

  const validateStep = (targetStep) => {
    if (targetStep === 0 && !draft.name.trim()) {
      setTried(true);
      toast.error("Enter a form name");
      return false;
    }
    if (targetStep === 1) {
      if (draft.fields.length === 0) {
        toast.error("Add at least one field");
        return false;
      }
      if (draft.fields.some((f) => !f.label.trim() || !f.key.trim())) {
        setTried(true);
        toast.error("Every field needs a label and key");
        return false;
      }
      const keys = draft.fields.map((f) => f.key.trim());
      if (new Set(keys).size !== keys.length) {
        toast.error("Field keys must be unique");
        return false;
      }
    }
    return true;
  };

  const goNext = () => {
    if (!validateStep(step)) return;
    setTried(false);
    setStep((s) => Math.min(2, s + 1));
  };

  const handleSave = async () => {
    setTried(true);
    if (!validateStep(0) || !validateStep(1)) return;
    setBusy(true);
    try {
      const payload = {
        name: draft.name.trim(),
        status: draft.status,
        success_message: draft.success_message.trim(),
        redirect_url: draft.redirect_url.trim(),
        fields: draft.fields.map((f) => ({
          key: f.key.trim(),
          label: f.label.trim(),
          type: f.type,
          required: Boolean(f.required),
          mapTo: f.mapTo || "",
        })),
      };
      const url = editing
        ? `${apiBase}/crm/web-forms/${editing.id}`
        : `${apiBase}/crm/web-forms`;
      const res = await fetch(url, {
        method: editing ? "PATCH" : "POST",
        headers,
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.status !== "success") {
        throw new Error(data.message || "Failed to save form");
      }
      toast.success(editing ? "Form updated" : "Form created");
      onClose();
      onSaved?.(editing ? null : data.data);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const requiredCount = draft.fields.filter((f) => f.required).length;
  const previewSlug = (draft.name.trim() || "contact-form")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={editing ? "Edit web form" : "Create web form"}
    >
      <div className="w-full max-w-[1060px] h-[88vh] max-h-[820px] min-h-[540px] flex flex-col overflow-hidden bg-white dark:bg-[#141518] rounded-xl border border-slate-200 dark:border-[#23252a] shadow-2xl">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-[#23252a] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#248259]/10 text-[#248259] dark:text-emerald-400 flex items-center justify-center shrink-0">
              <LayoutList className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-[14px] font-semibold text-slate-900 dark:text-slate-100 truncate">
                {editing ? `Edit “${editing.name}”` : "New web form"}
              </h2>
              <p className="text-[11.5px] text-slate-500 dark:text-slate-400 truncate">
                Submissions create deduplicated leads and trigger CRM
                automations
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              className={cn(
                "px-2 py-0.5 rounded-md text-[11px] font-medium border",
                draft.status === "active"
                  ? "bg-emerald-500/10 text-[#248259] dark:text-emerald-400 border-emerald-500/20"
                  : "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20",
              )}
            >
              {draft.status === "active" ? "Active" : "Paused"}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close builder"
              className="w-7 h-7 rounded-md flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Stepper bar */}
        <div className="px-5 border-b border-slate-200 dark:border-[#23252a] bg-slate-50/70 dark:bg-[#0f0f11]/60 flex items-center gap-5 shrink-0">
          {BUILDER_STEPS.map((label, i) => {
            const done = i < step;
            const current = i === step;
            return (
              <button
                key={label}
                type="button"
                disabled={i > step}
                onClick={() => i < step && setStep(i)}
                className={cn(
                  "flex items-center gap-2 py-2.5 text-[12.5px] font-medium border-b-2 transition-colors whitespace-nowrap",
                  current
                    ? "border-[#248259] text-slate-900 dark:text-slate-100"
                    : done
                      ? "border-transparent text-[#248259] dark:text-emerald-400 hover:text-[#1e6f4a] cursor-pointer"
                      : "border-transparent text-slate-400 dark:text-slate-500 cursor-default",
                )}
              >
                <span
                  className={cn(
                    "w-4.5 h-4.5 rounded-full flex items-center justify-center text-[10px] font-semibold",
                    current
                      ? "bg-[#248259] text-white"
                      : done
                        ? "bg-[#248259]/15 text-[#248259] dark:text-emerald-400"
                        : "bg-slate-200 dark:bg-white/10 text-slate-500 dark:text-slate-400",
                  )}
                >
                  {done ? <Check className="w-3 h-3" /> : i + 1}
                </span>
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 grid md:grid-cols-[1fr_390px] lg:grid-cols-[1fr_430px]">
          {/* Left editor pane */}
          <div className="overflow-y-auto px-5 py-5 min-w-0">
            {step === 0 && (
              <div className="flex flex-col gap-5 max-w-xl">
                {!editing && (
                  <div>
                    <p className="text-[12px] font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Start with a ready-made form
                    </p>
                    <div className="grid sm:grid-cols-2 gap-2.5">
                      {FORM_TEMPLATES.map((template) => (
                        <button
                          key={template.id}
                          type="button"
                          onClick={() => applyTemplate(template)}
                          aria-pressed={draft.name === template.name}
                          className={cn(
                            "rounded-lg border p-3 text-left transition-colors cursor-pointer",
                            draft.name === template.name
                              ? "border-[#248259] bg-[#248259]/5"
                              : "border-slate-200 dark:border-[#2a2d33] hover:bg-slate-50 dark:hover:bg-white/[0.03]",
                          )}
                        >
                          <span className="block text-[12.5px] font-semibold text-slate-800 dark:text-slate-200">
                            {template.name}
                          </span>
                          <span className="block text-[11.5px] text-slate-500 dark:text-slate-400 mt-0.5">
                            {template.hint}
                          </span>
                        </button>
                      ))}
                    </div>
                    <p className="text-[11.5px] text-slate-500 dark:text-slate-400 mt-1.5">
                      You can change every field in the next step, or ignore
                      these and build your own.
                    </p>
                  </div>
                )}
                <div>
                  <label
                    htmlFor="wfName"
                    className="text-[12px] font-medium text-slate-700 dark:text-slate-300 block mb-1.5"
                  >
                    Form name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="wfName"
                    value={draft.name}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, name: e.target.value }))
                    }
                    placeholder="e.g. Request a quote"
                    className={cn(
                      "w-full h-9 bg-white dark:bg-[#0f0f11] border rounded-lg px-3 text-[13px] text-slate-900 dark:text-slate-100 outline-none focus:border-[#248259] placeholder:text-slate-400 transition-colors",
                      tried && !draft.name.trim()
                        ? "border-rose-500"
                        : "border-slate-200 dark:border-[#2a2d33]",
                    )}
                  />
                  {tried && !draft.name.trim() && (
                    <p className="text-[11.5px] text-rose-500 mt-1">
                      Form name is required.
                    </p>
                  )}
                </div>

                <div>
                  <p className="text-[12px] font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Status
                  </p>
                  <div className="grid grid-cols-2 gap-2.5">
                    {[
                      {
                        value: "active",
                        title: "Active",
                        hint: "Accepts public submissions immediately",
                      },
                      {
                        value: "paused",
                        title: "Paused",
                        hint: "Rejects submissions until re-enabled",
                      },
                    ].map((o) => {
                      const active = draft.status === o.value;
                      return (
                        <button
                          key={o.value}
                          type="button"
                          onClick={() =>
                            setDraft((d) => ({ ...d, status: o.value }))
                          }
                          aria-pressed={active}
                          className={cn(
                            "rounded-lg border p-3 text-left transition-colors cursor-pointer",
                            active
                              ? "border-[#248259] bg-[#248259]/5"
                              : "border-slate-200 dark:border-[#2a2d33] hover:bg-slate-50 dark:hover:bg-white/[0.03]",
                          )}
                        >
                          <p
                            className={cn(
                              "text-[12.5px] font-semibold",
                              active
                                ? "text-[#248259] dark:text-emerald-400"
                                : "text-slate-800 dark:text-slate-200",
                            )}
                          >
                            {o.title}
                          </p>
                          <p className="text-[11.5px] text-slate-500 dark:text-slate-400 mt-0.5">
                            {o.hint}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="rounded-lg bg-slate-50 dark:bg-[#0f0f11] border border-slate-200 dark:border-[#23252a] p-3.5 text-[12px] text-slate-600 dark:text-slate-400 leading-relaxed">
                  Incoming entries are automatically matched against existing
                  contacts by{" "}
                  <span className="font-medium text-slate-800 dark:text-slate-200">
                    phone, email, or name
                  </span>{" "}
                  to prevent duplicates, logged as a Web Form activity, and
                  linked to Web Visitors when a visitor session is present.
                </div>
              </div>
            )}

            {step === 1 && (
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <p className="text-[12px] font-medium text-slate-600 dark:text-slate-400">
                    {draft.fields.length} field
                    {draft.fields.length === 1 ? "" : "s"}
                    {requiredCount > 0 && ` · ${requiredCount} required`}
                  </p>
                  <button
                    type="button"
                    onClick={addField}
                    className="h-7 px-2.5 rounded-md border border-slate-200 dark:border-[#2a2d33] bg-white dark:bg-[#0f0f11] hover:border-[#248259] text-[12px] font-medium text-[#248259] dark:text-emerald-400 inline-flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add field</span>
                  </button>
                </div>

                {draft.fields.map((field, index) => {
                  const missingLabel = tried && !field.label.trim();
                  const missingKey = tried && !field.key.trim();
                  return (
                    <div
                      key={field._uid}
                      className={cn(
                        "rounded-lg border bg-white dark:bg-[#0f0f11] p-3.5 transition-colors",
                        missingLabel || missingKey
                          ? "border-rose-500"
                          : "border-slate-200 dark:border-[#23252a]",
                      )}
                    >
                      <div className="flex items-center justify-between gap-2 mb-2.5">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-5.5 h-5.5 rounded-md bg-slate-100 dark:bg-white/5 text-slate-500 dark:text-slate-400 flex items-center justify-center text-[10.5px] font-semibold shrink-0">
                            {index + 1}
                          </span>
                          <span className="text-[12.5px] font-medium text-slate-800 dark:text-slate-200 truncate">
                            {field.label.trim() || "Untitled field"}
                          </span>
                        </div>
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            title="Move up"
                            disabled={index === 0}
                            onClick={() => moveField(index, -1)}
                            className="w-6 h-6 rounded flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/5 disabled:opacity-30 cursor-pointer disabled:cursor-default"
                          >
                            <ChevronUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Move down"
                            disabled={index === draft.fields.length - 1}
                            onClick={() => moveField(index, 1)}
                            className="w-6 h-6 rounded flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/5 disabled:opacity-30 cursor-pointer disabled:cursor-default"
                          >
                            <ChevronDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeField(index)}
                            title="Remove field"
                            className="w-6 h-6 rounded flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-2.5">
                        <div>
                          <label
                            htmlFor={`f-label-${index}`}
                            className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block mb-1"
                          >
                            Label
                          </label>
                          <input
                            id={`f-label-${index}`}
                            value={field.label}
                            onChange={(e) =>
                              setField(index, { label: e.target.value })
                            }
                            placeholder="e.g. Work email"
                            className="w-full h-8 bg-slate-50 dark:bg-[#141518] border border-slate-200 dark:border-[#2a2d33] rounded-md px-2.5 text-[12.5px] text-slate-900 dark:text-slate-100 outline-none focus:border-[#248259] placeholder:text-slate-400"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor={`f-key-${index}`}
                            className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block mb-1"
                          >
                            Payload key
                          </label>
                          <input
                            id={`f-key-${index}`}
                            value={field.key}
                            onChange={(e) =>
                              setField(index, {
                                key: e.target.value.replace(/\s+/g, "_"),
                              })
                            }
                            placeholder="email"
                            className="w-full h-8 bg-slate-50 dark:bg-[#141518] border border-slate-200 dark:border-[#2a2d33] rounded-md px-2.5 text-[12px] font-mono text-slate-700 dark:text-slate-300 outline-none focus:border-[#248259] placeholder:text-slate-400"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2.5 items-end">
                        <div>
                          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block mb-1">
                            Input type
                          </span>
                          <Select
                            value={field.type || "text"}
                            onValueChange={(val) =>
                              setField(index, { type: val })
                            }
                          >
                            <SelectTrigger className="h-8 w-full text-[12.5px] bg-slate-50 dark:bg-[#141518] border-slate-200 dark:border-[#2a2d33] focus:ring-[#248259]/30">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {TYPE_OPTIONS.map((o) => (
                                <SelectItem key={o.value} value={o.value}>
                                  {o.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>

                        <div>
                          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block mb-1">
                            Map to CRM
                          </span>
                          <Select
                            value={field.mapTo || UNMAPPED_SENTINEL}
                            onValueChange={(val) =>
                              setField(index, {
                                mapTo: val === UNMAPPED_SENTINEL ? "" : val,
                              })
                            }
                          >
                            <SelectTrigger className="h-8 w-full text-[12.5px] bg-slate-50 dark:bg-[#141518] border-slate-200 dark:border-[#2a2d33] focus:ring-[#248259]/30">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {MAP_OPTIONS.map((o) => (
                                <SelectItem
                                  key={o.value || UNMAPPED_SENTINEL}
                                  value={o.value || UNMAPPED_SENTINEL}
                                >
                                  {o.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            setField(index, { required: !field.required })
                          }
                          aria-pressed={field.required}
                          className={cn(
                            "h-8 px-3 rounded-md text-[12px] font-medium border transition-colors cursor-pointer whitespace-nowrap",
                            field.required
                              ? "bg-[#248259] border-[#248259] text-white"
                              : "bg-slate-50 dark:bg-[#141518] border-slate-200 dark:border-[#2a2d33] text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200",
                          )}
                        >
                          {field.required ? "Required" : "Optional"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {step === 2 && (
              <div className="flex flex-col gap-4 max-w-xl">
                <div className="rounded-lg border border-slate-200 dark:border-[#23252a] overflow-hidden">
                  {[
                    { label: "Form name", value: draft.name || "—" },
                    {
                      label: "Status",
                      value:
                        draft.status === "active"
                          ? "Active — accepting submissions"
                          : "Paused — rejecting submissions",
                    },
                    {
                      label: "Fields",
                      value: `${draft.fields.length} total (${requiredCount} required)`,
                    },
                    {
                      label: "After submit",
                      value:
                        draft.redirect_url.trim() ||
                        draft.success_message.trim() ||
                        "Default confirmation message",
                    },
                  ].map((row, idx, arr) => (
                    <div
                      key={row.label}
                      className={cn(
                        "flex items-center justify-between gap-4 px-3.5 py-2.5 bg-slate-50/50 dark:bg-[#0f0f11]",
                        idx !== arr.length - 1 &&
                          "border-b border-slate-200 dark:border-[#23252a]",
                      )}
                    >
                      <span className="text-[12px] text-slate-500 dark:text-slate-400 shrink-0">
                        {row.label}
                      </span>
                      <span className="text-[12.5px] font-medium text-slate-900 dark:text-slate-100 truncate">
                        {row.value}
                      </span>
                    </div>
                  ))}
                </div>

                <div>
                  <label
                    htmlFor="wfSuccess"
                    className="text-[12px] font-medium text-slate-700 dark:text-slate-300 block mb-1.5"
                  >
                    Success message{" "}
                    <span className="text-slate-400 font-normal">
                      (optional)
                    </span>
                  </label>
                  <input
                    id="wfSuccess"
                    value={draft.success_message}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        success_message: e.target.value,
                      }))
                    }
                    placeholder="Thanks! We received your enquiry."
                    className="w-full h-9 bg-white dark:bg-[#0f0f11] border border-slate-200 dark:border-[#2a2d33] rounded-lg px-3 text-[13px] text-slate-900 dark:text-slate-100 outline-none focus:border-[#248259] placeholder:text-slate-400"
                  />
                </div>

                <div>
                  <label
                    htmlFor="wfRedirect"
                    className="text-[12px] font-medium text-slate-700 dark:text-slate-300 block mb-1.5"
                  >
                    Redirect URL{" "}
                    <span className="text-slate-400 font-normal">
                      (optional)
                    </span>
                  </label>
                  <input
                    id="wfRedirect"
                    value={draft.redirect_url}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        redirect_url: e.target.value,
                      }))
                    }
                    placeholder="https://yoursite.com/thank-you"
                    className="w-full h-9 bg-white dark:bg-[#0f0f11] border border-slate-200 dark:border-[#2a2d33] rounded-lg px-3 text-[13px] text-slate-900 dark:text-slate-100 outline-none focus:border-[#248259] placeholder:text-slate-400"
                  />
                  <p className="text-[11.5px] text-slate-500 dark:text-slate-400 mt-1">
                    When set, the JavaScript embed redirects visitors here after
                    a successful submission.
                  </p>
                </div>

                <div className="rounded-lg bg-slate-50 dark:bg-[#0f0f11] border border-slate-200 dark:border-[#23252a] p-3.5 flex items-start gap-2.5 text-[12px] text-slate-600 dark:text-slate-400">
                  <ShieldCheck className="w-4 h-4 text-[#248259] dark:text-emerald-400 shrink-0 mt-0.5" />
                  <span>
                    Embed snippets include a hidden{" "}
                    <code className="font-mono text-[11px]">_gotcha</code>{" "}
                    honeypot field for silent spam filtering.
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Right live preview pane */}
          <div className="hidden md:flex flex-col border-l border-slate-200 dark:border-[#23252a] bg-[#f6f6fc] dark:bg-[#0f0f11] min-h-0 min-w-0">
            <div className="px-4 py-2.5 border-b border-slate-200 dark:border-[#23252a] flex items-center justify-between bg-white dark:bg-[#141518] shrink-0">
              <div className="flex items-center gap-2 text-[12px] font-medium text-slate-600 dark:text-slate-300">
                <Eye className="w-3.5 h-3.5 text-slate-400" />
                <span>Live preview</span>
              </div>
              <div className="flex items-center gap-0.5 p-0.5 rounded-md bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-[#23252a]">
                <button
                  type="button"
                  onClick={() => setPreviewDevice("desktop")}
                  title="Desktop preview"
                  aria-label="Desktop preview"
                  className={cn(
                    "w-6.5 h-6.5 rounded flex items-center justify-center transition-colors cursor-pointer",
                    previewDevice === "desktop"
                      ? "bg-white dark:bg-[#23252a] text-slate-900 dark:text-slate-100 shadow-2xs"
                      : "text-slate-400 hover:text-slate-700 dark:hover:text-slate-200",
                  )}
                >
                  <Monitor className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDevice("mobile")}
                  title="Mobile preview"
                  aria-label="Mobile preview"
                  className={cn(
                    "w-6.5 h-6.5 rounded flex items-center justify-center transition-colors cursor-pointer",
                    previewDevice === "mobile"
                      ? "bg-white dark:bg-[#23252a] text-slate-900 dark:text-slate-100 shadow-2xs"
                      : "text-slate-400 hover:text-slate-700 dark:hover:text-slate-200",
                  )}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              <div
                className={cn(
                  "mx-auto transition-all duration-200",
                  previewDevice === "mobile" ? "max-w-[276px]" : "max-w-full",
                )}
              >
                <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-[#23252a] bg-white dark:bg-[#141518] shadow-sm">
                  {/* Minimal browser bar */}
                  <div className="flex items-center gap-2 px-3 py-2 border-b border-slate-200 dark:border-[#23252a] bg-slate-50 dark:bg-[#0f0f11]">
                    <div className="flex items-center gap-1 text-slate-400">
                      <Globe className="w-3 h-3" />
                    </div>
                    <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                      yoursite.com/{previewSlug}
                    </span>
                  </div>

                  <div className="p-4.5">
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span
                        className={cn(
                          "px-2 py-0.5 rounded text-[10.5px] font-medium border",
                          draft.status === "active"
                            ? "bg-emerald-500/10 text-[#248259] dark:text-emerald-400 border-emerald-500/20"
                            : "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20",
                        )}
                      >
                        {draft.status === "active" ? "Active" : "Paused"}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {draft.fields.length} field
                        {draft.fields.length === 1 ? "" : "s"}
                      </span>
                    </div>

                    <h3 className="text-[16px] font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                      {draft.name.trim() || "Untitled form"}
                    </h3>
                    <p className="text-[12px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Fill in your details and we&apos;ll get back to you
                      shortly.
                    </p>

                    <div className="flex flex-col gap-3 mt-4">
                      {draft.fields.length === 0 ? (
                        <div className="rounded-lg border border-dashed border-slate-300 dark:border-[#2a2d33] py-6 text-center text-[12px] text-slate-400">
                          Add fields to preview them here
                        </div>
                      ) : (
                        draft.fields.map((f) => {
                          const val = previewValues[f.key] || "";
                          return (
                            <div key={f._uid}>
                              <div className="flex items-center gap-1 text-[11.5px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                                <span className="truncate">
                                  {f.label.trim() || "Untitled field"}
                                </span>
                                {f.required && (
                                  <span className="text-rose-500">*</span>
                                )}
                                {f.mapTo && (
                                  <span className="ml-auto text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-100 dark:bg-white/5 text-slate-500 dark:text-slate-400 shrink-0">
                                    {f.mapTo}
                                  </span>
                                )}
                              </div>
                              <div className="relative">
                                <FieldTypeIcon
                                  type={f.type}
                                  className={cn(
                                    "w-3.5 h-3.5 absolute left-2.5 text-slate-400 pointer-events-none",
                                    f.type === "textarea"
                                      ? "top-2.5"
                                      : "top-1/2 -translate-y-1/2",
                                  )}
                                />
                                {f.type === "textarea" ? (
                                  <textarea
                                    rows={2}
                                    value={val}
                                    onChange={(e) =>
                                      setPreviewValues((v) => ({
                                        ...v,
                                        [f.key]: e.target.value,
                                      }))
                                    }
                                    placeholder={
                                      f.label.trim() || "Your message"
                                    }
                                    className="w-full rounded-lg border border-slate-200 dark:border-[#2a2d33] bg-slate-50 dark:bg-[#0f0f11] pl-8 pr-2.5 py-2 text-[12px] text-slate-800 dark:text-slate-100 outline-none focus:border-[#248259] resize-none placeholder:text-slate-400"
                                  />
                                ) : (
                                  <input
                                    type={f.type || "text"}
                                    value={val}
                                    onChange={(e) =>
                                      setPreviewValues((v) => ({
                                        ...v,
                                        [f.key]: e.target.value,
                                      }))
                                    }
                                    placeholder={f.label.trim() || f.type}
                                    className="w-full h-8.5 rounded-lg border border-slate-200 dark:border-[#2a2d33] bg-slate-50 dark:bg-[#0f0f11] pl-8 pr-2.5 text-[12px] text-slate-800 dark:text-slate-100 outline-none focus:border-[#248259] placeholder:text-slate-400"
                                  />
                                )}
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>

                    <button
                      type="button"
                      className="mt-4 w-full h-9 rounded-lg bg-[#248259] hover:bg-[#1e6f4a] text-white text-[12.5px] font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-default"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Submit enquiry</span>
                    </button>

                    {draft.success_message.trim() ? (
                      <div className="mt-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 px-3 py-2 flex items-start gap-2 text-[11.5px] text-[#248259] dark:text-emerald-400">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span>{draft.success_message.trim()}</span>
                      </div>
                    ) : (
                      <p className="mt-3 text-[11px] text-center text-slate-400">
                        Default confirmation shows after submit
                      </p>
                    )}

                    {draft.redirect_url.trim() && (
                      <p className="mt-1.5 text-[10.5px] font-mono text-slate-400 truncate text-center">
                        Redirect → {draft.redirect_url.trim()}
                      </p>
                    )}
                  </div>
                </div>
                <p className="mt-2.5 text-center text-[11px] text-slate-400">
                  {previewDevice === "mobile" ? "Mobile (276px)" : "Desktop"} ·
                  Non-submitting preview
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-200 dark:border-[#23252a] bg-slate-50/70 dark:bg-[#0f0f11]/60 flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="h-8 px-3.5 rounded-lg text-[12.5px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/5 transition-colors cursor-pointer"
          >
            Cancel
          </button>

          <div className="flex items-center gap-2">
            {step > 0 && (
              <button
                type="button"
                onClick={() => setStep((s) => s - 1)}
                disabled={busy}
                className="h-8 px-3 rounded-lg border border-slate-200 dark:border-[#2a2d33] bg-white dark:bg-[#141518] text-[12.5px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/5 inline-flex items-center gap-1 transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
            )}
            {step < 2 ? (
              <button
                type="button"
                onClick={goNext}
                className="h-8 px-4 rounded-lg bg-[#248259] hover:bg-[#1e6f4a] text-white text-[12.5px] font-medium transition-colors cursor-pointer"
              >
                Continue
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSave}
                disabled={busy}
                className="h-8 px-4 rounded-lg bg-[#248259] hover:bg-[#1e6f4a] text-white text-[12.5px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
              >
                {busy ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Check className="w-3.5 h-3.5" />
                )}
                <span>{editing ? "Save changes" : "Create form"}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
