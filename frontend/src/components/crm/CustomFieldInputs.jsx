"use client";

import { cn } from "@/lib/utils";

const kindFor = (field) => {
  const t = String(field?.type || "").toLowerCase();
  if (t.includes("large")) return "textarea";
  if (t.includes("number") || t === "money" || t.includes("percent"))
    return "number";
  if (t.includes("date")) return "date";
  if (t.includes("phone")) return "tel";
  return "text";
};

export const customFieldValue = (customFields, field) => {
  if (!customFields || typeof customFields !== "object") return "";
  const v = customFields[field.id];
  return v === undefined || v === null ? "" : String(v);
};

/**
 * Renders the non-built-in fields configured in CRM Settings
 * (Person/Organization settings) as form inputs. Values are keyed by
 * field id and round-trip through each record's `custom_fields` JSON.
 */
const STANDARD_TERMS = [
  "name",
  "full_name",
  "fullname",
  "first_name",
  "last_name",
  "email",
  "email_address",
  "phone",
  "telephone",
  "mobile",
  "phone_number",
  "job_title",
  "jobtitle",
  "job title",
  "title",
  "company",
  "company_id",
  "organization",
  "organisation",
  "org",
  "industry",
  "sector",
  "website",
  "site",
  "web",
  "url",
  "address",
  "location",
  "street",
  "city"
];

export const isStandardField = (f) => {
  if (f?.builtin) return true;
  const check = (str) => {
    if (!str) return false;
    const s = String(str).toLowerCase().trim().replace(/[_-]+/g, " ");
    return (
      STANDARD_TERMS.includes(s) ||
      STANDARD_TERMS.some((t) => s === t || s === t + "s" || s.startsWith(t + " ") || s.endsWith(" " + t))
    );
  };
  return check(f?.id) || check(f?.name) || check(f?.key);
};

export default function CustomFieldInputs({
  fields,
  values,
  onChange,
  idPrefix = "cf",
}) {
  const defs = (fields || []).filter((f) => !isStandardField(f));
  if (defs.length === 0) return null;
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
      {defs.map((f) => {
        const kind = kindFor(f);
        const id = `${idPrefix}-${f.id}`;
        const value = customFieldValue(values, f);
        const set = (v) => onChange(f.id, v);
        const isFullWidth = kind === "textarea";
        return (
          <div key={f.id} className={cn("space-y-1.5", isFullWidth && "sm:col-span-2")}>
            <label
              htmlFor={id}
              className="text-[13px] font-semibold text-slate-800 dark:text-slate-200"
            >
              {f.name}
            </label>
            {kind === "textarea" ? (
              <textarea
                id={id}
                rows={2}
                value={value}
                onChange={(e) => set(e.target.value)}
                placeholder={`Enter ${String(f.name || "value").toLowerCase()}`}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 text-[13px] text-slate-800 dark:text-slate-200 outline-none focus:border-emerald-500 transition-all resize-y min-h-[72px]"
              />
            ) : (
              <input
                id={id}
                type={kind}
                value={value}
                onChange={(e) => set(e.target.value)}
                placeholder={`Enter ${String(f.name || "value").toLowerCase()}`}
                className="h-10 w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 text-[13px] text-slate-800 dark:text-slate-200 outline-none focus:border-emerald-500 transition-all"
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

