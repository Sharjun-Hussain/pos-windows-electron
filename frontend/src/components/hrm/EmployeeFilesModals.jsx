"use client";
import { FileText, Plus, Search, Trash2, X } from "lucide-react";
import { useState } from "react";
import {
  FormField,
  FormInput,
  FormSelect,
} from "@/components/hrm/HrmFormControls";
import { cn } from "@/lib/utils";

export const DOC_TYPES = [
  "Passport",
  "Driving License",
  "Medical",
  "NIC",
  "Contract",
  "Certificate",
  "Photo",
  "Other",
];

const get = async (url, token, method = "GET", body) => {
  const r = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j?.message || "Request failed");
  return j?.data ?? j;
};

const arr = (d) =>
  Array.isArray(d) ? d : d?.data && Array.isArray(d.data) ? d.data : [];

const fmtDate = (d) => (d ? String(d).slice(0, 10) : "—");
const val = (v) =>
  v === null || v === undefined || v === "" ? "—" : String(v);

function initialsOf(name) {
  const p = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!p.length) return "?";
  if (p.length === 1) return p[0].slice(0, 2).toUpperCase();
  return (p[0][0] + p[p.length - 1][0]).toUpperCase();
}

const inputCls =
  "h-10 w-full rounded-lg border border-input bg-background px-3 text-[13px] text-foreground font-medium outline-none transition-all placeholder:text-muted-foreground/60 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 hover:border-input/80 shadow-xs";

function ModalShell({
  title,
  onClose,
  onSave,
  saving,
  saveLabel = "Save",
  children,
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="absolute inset-0 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150"
      />
      <div className="relative flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl animate-in zoom-in-95 duration-150">
        <div className="flex shrink-0 items-center justify-between border-b border-border px-6 py-4 bg-muted/20">
          <h2 className="text-sm font-bold text-foreground">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
        <div className="flex shrink-0 items-center justify-end gap-2.5 border-t border-border px-6 py-3.5 bg-muted/20">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 rounded-lg border border-input bg-background text-xs font-semibold text-foreground transition-colors hover:bg-muted cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={onSave}
            className="h-9 px-5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-xs font-bold text-white transition-colors disabled:opacity-50 flex items-center gap-1.5 shadow-xs cursor-pointer"
          >
            {saving ? (
              <div className="size-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : null}
            <span>{saving ? "Saving..." : saveLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── Upload Files modal (legacy Employee Files flow) ── */

export function UploadFilesModal({
  open,
  onClose,
  base,
  token,
  empData,
  deptData,
  desigData,
  defaultEmployee,
  defaultSite,
  onSaved = () => {},
}) {
  const [fileEmpId, setFileEmpId] = useState(null);
  const [empSearch, setEmpSearch] = useState("");
  const [uf, setUf] = useState({ type: "Passport" });
  const [staged, setStaged] = useState([]);
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const nameOf = (list, id) => arr(list).find((d) => d.id === id)?.name || "—";
  const fileEmp =
    arr(empData).find((e) => e.id === (fileEmpId || defaultEmployee?.id)) ||
    defaultEmployee ||
    {};
  const fileEmpName =
    fileEmp.name ||
    `${fileEmp.first_name || ""} ${fileEmp.last_name || ""}`.trim() ||
    "Employee";
  const fileEmpMatches = empSearch.trim()
    ? arr(empData)
        .filter((e) => {
          const n = (
            e.name || `${e.first_name || ""} ${e.last_name || ""}`
          ).toLowerCase();
          const q = empSearch.toLowerCase();
          return (
            n.includes(q) ||
            String(e.employee_code || "")
              .toLowerCase()
              .includes(q)
          );
        })
        .slice(0, 6)
    : [];
  const close = () => {
    setStaged([]);
    onClose();
  };

  const uploadOneFile = async (file) => {
    const fd = new FormData();
    fd.append("file", file);
    const r = await fetch(`${base}/hrm/documents/upload`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: fd,
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j?.message || "Upload failed");
    const url = (j?.data ?? j)?.file_url;
    if (!url) throw new Error("Upload failed");
    return url;
  };

  const stageFile = () => {
    const type = uf.type === "Other" ? uf.custom_type?.trim() : uf.type;
    if (!type) {
      alert("Select a document type");
      return;
    }
    if (!uf.title?.trim()) {
      alert("Enter the document name");
      return;
    }
    if (!uf.file) {
      alert("Choose a file");
      return;
    }
    setStaged((s) => [...s, { ...uf, type, key: Date.now() }]);
    setUf({ type: uf.type === "Other" ? "Other" : uf.type });
  };

  const saveStagedFiles = async () => {
    if (!fileEmp.id) {
      alert("Select an employee first");
      return;
    }
    if (staged.length === 0) {
      close();
      return;
    }
    setSaving(true);
    try {
      for (const row of staged) {
        const file_url = await uploadOneFile(row.file);
        await get(`${base}/hrm/documents`, token, "POST", {
          employee_id: fileEmp.id,
          title: row.title.trim(),
          type: row.type,
          file_url,
          document_date: row.document_date || undefined,
          expiry_date: row.expiry_date || undefined,
          detail: row.detail?.trim() || undefined,
          status: "pending",
        });
      }
      setStaged([]);
      setUf({ type: "Passport" });
      onSaved();
      close();
    } catch (e) {
      alert(e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      title="Employee Files"
      onClose={close}
      saving={saving}
      saveLabel={`Save${staged.length > 0 ? ` (${staged.length})` : ""}`}
      onSave={saveStagedFiles}
    >
      <div className="relative mb-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-slate-400" />
          <input
            className={cn(inputCls, "pl-8")}
            placeholder="Search employee by name or code…"
            value={empSearch}
            onChange={(e) => setEmpSearch(e.target.value)}
          />
        </div>
        {fileEmpMatches.length > 0 && (
          <div className="absolute z-10 mt-1 max-h-44 w-full overflow-y-auto rounded-xl border border-border bg-card shadow-lg">
            {fileEmpMatches.map((e) => (
              <button
                key={e.id}
                type="button"
                onClick={() => {
                  setFileEmpId(e.id);
                  setEmpSearch("");
                }}
                className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs hover:bg-muted transition-colors cursor-pointer"
              >
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-emerald-500/10 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                  {initialsOf(
                    e.name || `${e.first_name || ""} ${e.last_name || ""}`,
                  )}
                </span>
                <span className="font-semibold text-foreground">
                  {e.employee_code ? `${e.employee_code} - ` : ""}
                  {e.name ||
                    `${e.first_name || ""} ${e.last_name || ""}`.trim()}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="mb-4 flex items-center gap-3 rounded-xl border border-border bg-muted/30 p-3.5">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-sm font-bold text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
          {initialsOf(fileEmpName)}
        </span>
        <div className="min-w-0 text-xs">
          <p className="truncate text-sm font-bold text-emerald-600 dark:text-emerald-400">
            {fileEmp.employee_code ? `${fileEmp.employee_code} - ` : ""}
            {fileEmpName}
          </p>
          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-muted-foreground">
            <span>
              Department:{" "}
              <span className="font-semibold text-foreground">
                {nameOf(deptData, fileEmp.department_id)}
              </span>
            </span>
            <span>
              Designation:{" "}
              <span className="font-semibold text-foreground">
                {nameOf(desigData, fileEmp.designation_id)}
              </span>
            </span>
            {defaultSite &&
              (!fileEmpId || fileEmp.id === defaultEmployee?.id) && (
                <span>
                  Site:{" "}
                  <span className="font-semibold text-foreground">
                    {defaultSite}
                  </span>
                </span>
              )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        <FormField label="Type">
          <FormSelect
            value={uf.type || "Passport"}
            onChange={(val) => setUf({ ...uf, type: val })}
            options={DOC_TYPES.map((t) => ({ v: t, l: t }))}
          />
          {uf.type === "Other" && (
            <FormInput
              className="mt-2"
              placeholder="Custom type"
              value={uf.custom_type || ""}
              onChange={(val) => setUf({ ...uf, custom_type: val })}
            />
          )}
        </FormField>
        <FormField label="Document Name">
          <FormInput
            placeholder="Document name"
            value={uf.title || ""}
            onChange={(val) => setUf({ ...uf, title: val })}
          />
        </FormField>
        <FormField label="Document Date">
          <FormInput
            type="date"
            value={uf.document_date || ""}
            onChange={(val) => setUf({ ...uf, document_date: val })}
          />
        </FormField>
        <FormField label="Expiry Date">
          <FormInput
            type="date"
            value={uf.expiry_date || ""}
            onChange={(val) => setUf({ ...uf, expiry_date: val })}
          />
        </FormField>
        <div className="sm:col-span-2">
          <FormField label="Choose File">
            <label
              className={cn(
                inputCls,
                "flex h-10 cursor-pointer items-center gap-2 overflow-hidden",
              )}
            >
              <span className="shrink-0 rounded-md bg-muted px-2.5 py-1 text-xs font-semibold text-foreground border border-border">
                Choose File
              </span>
              <span className="truncate text-xs text-muted-foreground">
                {uf.file ? uf.file.name : "No file chosen"}
              </span>
              <input
                key={staged.length}
                type="file"
                className="hidden"
                onChange={(e) =>
                  setUf({ ...uf, file: e.target.files?.[0] || null })
                }
              />
            </label>
          </FormField>
        </div>
      </div>
      <div className="mt-3.5 flex items-end gap-3">
        <div className="flex-1">
          <FormField label="Notes / Detail">
            <FormInput
              placeholder="Add file description / notes"
              value={uf.detail || ""}
              onChange={(val) => setUf({ ...uf, detail: val })}
            />
          </FormField>
        </div>
        <button
          type="button"
          onClick={stageFile}
          className="flex h-10 shrink-0 items-center gap-1.5 rounded-lg bg-emerald-600 px-4 text-xs font-bold text-white transition-colors hover:bg-emerald-700 shadow-xs cursor-pointer"
        >
          <Plus className="size-3.5" />
          <span>Add</span>
        </button>
      </div>

      {staged.length > 0 && (
        <div className="mt-4 overflow-x-auto rounded-xl border border-border">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead>
              <tr className="bg-muted/50 text-muted-foreground border-b border-border">
                {[
                  "Type",
                  "Name",
                  "Detail",
                  "Document date",
                  "Expiry date",
                  "",
                ].map((h) => (
                  <th key={h} className="px-3 py-2.5 font-semibold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {staged.map((row) => (
                <tr
                  key={row.key}
                  className="border-t border-border hover:bg-muted/40 transition-colors"
                >
                  <td className="px-3 py-2 font-semibold text-foreground">
                    {row.type}
                  </td>
                  <td className="px-3 py-2 text-foreground/90">
                    {row.title}
                  </td>
                  <td className="px-3 py-2 text-muted-foreground">
                    {val(row.detail)}
                  </td>
                  <td className="px-3 py-2 text-muted-foreground">
                    {val(row.document_date)}
                  </td>
                  <td className="px-3 py-2 text-muted-foreground">
                    {val(row.expiry_date)}
                  </td>
                  <td className="px-2 py-1.5 text-right">
                    <button
                      type="button"
                      onClick={() =>
                        setStaged((s) => s.filter((r) => r.key !== row.key))
                      }
                      className="text-rose-400 hover:text-rose-600"
                      aria-label="Remove staged file"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </ModalShell>
  );
}

/* ── Approve Files modal (legacy Tranquil flow) ── */

export function ApproveFilesModal({
  open,
  onClose,
  base,
  token,
  docs = [],
  onApproved = () => {},
}) {
  const [approveSel, setApproveSel] = useState([]);
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const pending = docs.filter((d) => d.status === "pending");

  const approveSelected = async () => {
    if (approveSel.length === 0) return;
    setSaving(true);
    try {
      for (const id of approveSel) {
        await get(`${base}/hrm/documents/${id}/approve`, token, "PUT");
      }
      setApproveSel([]);
      onApproved();
      onClose();
    } catch (e) {
      alert(e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      title="Approve Employee Files"
      onClose={onClose}
      saving={saving}
      saveLabel={`Approve${approveSel.length > 0 ? ` (${approveSel.length})` : ""}`}
      onSave={approveSelected}
    >
      {pending.length === 0 ? (
        <p className="py-6 text-center text-xs font-medium text-slate-400 dark:text-slate-500">
          No pending files
        </p>
      ) : (
        <div className="divide-y divide-slate-100 dark:divide-slate-800/60">
          {pending.map((d) => (
            <label
              key={d.id}
              className="flex cursor-pointer items-center gap-3 py-2.5"
            >
              <input
                type="checkbox"
                checked={approveSel.includes(d.id)}
                onChange={(e) =>
                  setApproveSel((s) =>
                    e.target.checked
                      ? [...s, d.id]
                      : s.filter((x) => x !== d.id),
                  )
                }
                className="size-4 shrink-0 accent-emerald-600"
              />
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
                <FileText className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-medium text-slate-700 dark:text-slate-200">
                  {d.title}
                </p>
                <p className="text-[11px] text-slate-400">
                  {[
                    d.type,
                    d.document_date && `doc ${fmtDate(d.document_date)}`,
                    d.expiry_date && `exp ${fmtDate(d.expiry_date)}`,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
              <a
                href={d.file_url}
                target="_blank"
                rel="noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="shrink-0 text-xs font-medium text-emerald-600 hover:underline dark:text-emerald-400"
              >
                View
              </a>
            </label>
          ))}
        </div>
      )}
    </ModalShell>
  );
}
