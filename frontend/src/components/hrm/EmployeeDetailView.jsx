"use client";
import {
  BadgeCheck,
  Briefcase,
  Building2,
  CalendarCheck,
  CalendarDays,
  Check,
  ClipboardList,
  FileText,
  FolderOpen,
  GraduationCap,
  Mail,
  Pencil,
  Phone,
  Plus,
  Receipt,
  ShieldCheck,
  Trash2,
  Upload,
  User,
  Wallet,
  X,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import useSWR from "swr";
import {
  ApproveFilesModal,
  UploadFilesModal,
} from "@/components/hrm/EmployeeFilesModals";
import {
  FormField,
  FormInput,
  FormSelect,
} from "@/components/hrm/HrmFormControls";
import { cn } from "@/lib/utils";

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

const DTABS = [
  { id: 0, label: "Personal", icon: User },
  { id: 1, label: "Qualifications & Experiences", icon: GraduationCap },
  { id: 2, label: "Dependents", icon: User },
  { id: 3, label: "Employee Files", icon: FolderOpen },
  { id: 4, label: "Organization", icon: Building2 },
  { id: 5, label: "Payroll", icon: Wallet },
  { id: 6, label: "Leaves", icon: CalendarDays },
  { id: 7, label: "History", icon: ClipboardList },
];

function initialsOf(name) {
  const p = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!p.length) return "?";
  if (p.length === 1) return p[0].slice(0, 2).toUpperCase();
  return (p[0][0] + p[p.length - 1][0]).toUpperCase();
}

const fmtDate = (d) => (d ? String(d).slice(0, 10) : "-");
const val = (v) =>
  v === null || v === undefined || v === "" ? "-" : String(v);

/* ── Small building blocks ── */

function Field({ label, value, icon: Icon }) {
  return (
    <div className="min-w-0 p-3 rounded-xl bg-muted/40 border border-border hover:border-input transition-colors">
      <div className="flex items-center gap-1.5 text-muted-foreground">
        {Icon && (
          <Icon className="size-3 text-muted-foreground shrink-0" />
        )}
        <p className="text-xs font-semibold">
          {label}
        </p>
      </div>
      <p className="mt-1 truncate text-[13px] font-semibold text-foreground">
        {value}
      </p>
    </div>
  );
}

function SectionCard({
  title,
  icon: Icon,
  onEdit,
  actions,
  children,
  wide,
  badge,
}) {
  return (
    <section
      className={cn(
        "rounded-xl border border-border bg-card p-4 sm:p-5 shadow-xs transition-all",
        wide && "sm:col-span-2",
      )}
    >
      <div className="mb-4 flex items-center justify-between gap-2 border-b border-border pb-3">
        <div className="flex items-center gap-2">
          {Icon && (
            <div className="flex size-7 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 shadow-2xs">
              <Icon className="size-3.5" />
            </div>
          )}
          <h3 className="text-sm font-bold text-foreground">
            {title}
          </h3>
        </div>
        <div className="flex items-center gap-2">
          {actions}
          {badge && (
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-muted text-muted-foreground border border-border">
              {badge}
            </span>
          )}
          {onEdit && (
            <button
              type="button"
              onClick={onEdit}
              title={`Edit ${title}`}
              aria-label={`Edit ${title}`}
              className="group/btn flex items-center gap-1.5 h-7.5 px-3 rounded-lg border border-emerald-500/25 bg-emerald-500/5 hover:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 hover:border-emerald-500/50 hover:shadow-xs transition-all text-xs font-bold cursor-pointer"
            >
              <Pencil className="size-3 text-emerald-600 dark:text-emerald-400 transition-transform group-hover/btn:scale-110 group-hover/btn:rotate-6" />
              <span>Edit</span>
            </button>
          )}
        </div>
      </div>
      {children}
    </section>
  );
}

function Empty({ text = "No records yet" }) {
  return (
    <p className="py-6 text-center text-xs font-medium text-muted-foreground">
      {text}
    </p>
  );
}

function EditModal({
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

const inputCls =
  "h-10 w-full rounded-lg border border-input bg-background px-3 text-[13px] text-foreground font-medium outline-none transition-all placeholder:text-muted-foreground/60 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 hover:border-input/80 shadow-xs";

/* â”€â”€ Main 360 detail view â”€â”€ */

export default function EmployeeDetailView({
  bundle,
  base,
  token,
  mutate = () => {},
  deptData,
  desigData,
  empData,
  initialDtab = 0,
  onEditTab = () => {},
  onClose = () => {},
}) {
  const [dtab, setDtab] = useState(() =>
    Number.isInteger(initialDtab) && initialDtab >= 0 && initialDtab <= 7
      ? initialDtab
      : 0,
  );
  const emp = bundle?.employee || {};
  const contacts = bundle?.contacts || [];
  const addresses = bundle?.addresses || [];
  const contracts = bundle?.contracts || [];
  const qualifications = bundle?.qualifications || [];
  const experiences = bundle?.experiences || [];
  const dependents = bundle?.dependents || [];
  const history = bundle?.history || [];
  const latest = contracts[0] || {};

  const nameOf = (list, id) =>
    arr(list).find((d) => d.id === id)?.name || "-";
  const deptName = nameOf(deptData, emp.department_id);
  const desigName = nameOf(desigData, emp.designation_id);
  const reportTo = arr(empData).find(
    (e) => e.id === (latest.report_to || emp.reporting_to),
  );
  const reportToName = reportTo
    ? `${reportTo.employee_code ? `${reportTo.employee_code} ` : ""}${reportTo.name || ""}`.trim() ||
      "-"
    : "-";
  const displayName =
    emp.name ||
    `${emp.first_name || ""} ${emp.last_name || ""}`.trim() ||
    "Employee";
  const presentAddr =
    addresses.find((a) => a.kind === "present") || addresses[0];
  const homeAddr = addresses.find((a) => a.kind === "home");
  const emergency = contacts.filter(
    (c) => (c.kind || "emergency") === "emergency",
  );
  const addrLine = (a) =>
    a
      ? [a.building_no, a.city, a.country].filter(Boolean).join(", ") || "-"
      : "-";

  const { data: docsData } = useSWR(
    token ? [`${base}/hrm/documents`, token] : null,
    ([u, t]) => get(u, t),
  );
  const { data: balData } = useSWR(
    token ? [`${base}/hrm/leaves/balances`, token] : null,
    ([u, t]) => get(u, t),
  );
  const myDocs = arr(docsData).filter((d) => d.employee_id === emp.id);
  const myBals = arr(balData).filter((b) => b.employee_id === emp.id);

  const statFiles = [
    { label: "Contract file", url: latest.contract_file_url },
  ].filter((f) => f.url);

  /* Qual / Exp modal state */
  const [qualOpen, setQualOpen] = useState(false);
  const [expOpen, setExpOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [qf, setQf] = useState({});
  const [xf, setXf] = useState({});
  const postRow = async (path, body) => {
    setSaving(true);
    try {
      await get(`${base}/hrm/employees/${emp.id}/${path}`, token, "POST", body);
      mutate();
      return true;
    } catch (e) {
      alert(e.message);
      return false;
    } finally {
      setSaving(false);
    }
  };
  const delRow = async (path) => {
    if (!confirm("Delete this record?")) return;
    try {
      await get(`${base}/hrm/${path}`, token, "DELETE");
      mutate();
    } catch (e) {
      alert(e.message);
    }
  };

  /* Employee Files modals (shared components below) */
  const [uploadOpen, setUploadOpen] = useState(false);
  const [approveOpen, setApproveOpen] = useState(false);
  /* Dependent form state */
  const [df, setDf] = useState({ gender: "Male" });
  const addDependent = async () => {
    if (!df.first_name && !df.last_name) {
      alert("Enter at least a first or last name");
      return;
    }
    setSaving(true);
    try {
      await get(
        `${base}/hrm/employees/${emp.id}/dependents`,
        token,
        "POST",
        df,
      );
      setDf({ gender: "Male" });
      mutate();
    } catch (e) {
      alert(e.message);
    } finally {
      setSaving(false);
    }
  };

  /* History filters + timeline */
  const [hy, setHy] = useState("All");
  const [hm, setHm] = useState("All");
  const [ht, setHt] = useState("All");
  const timeline = useMemo(() => {
    const rows = [...history];
    if (emp.joined_date && !rows.some((h) => h.event_type === "joining")) {
      rows.push({
        id: "joining-fallback",
        event_type: "joining",
        title: "Employee Joining",
        detail: `${displayName} joined the organization.`,
        event_date: emp.joined_date,
      });
    }
    return rows
      .filter((h) =>
        hy === "All" ? true : String(h.event_date || "").startsWith(hy),
      )
      .filter((h) =>
        hm === "All" ? true : String(h.event_date || "").slice(5, 7) === hm,
      )
      .filter((h) => (ht === "All" ? true : h.event_type === ht))
      .sort((a, b) =>
        String(b.event_date || "").localeCompare(String(a.event_date || "")),
      );
  }, [history, emp.joined_date, displayName, hy, hm, ht]);
  const years = useMemo(() => {
    const s = new Set(
      history
        .map((h) => String(h.event_date || "").slice(0, 4))
        .filter(Boolean),
    );
    if (emp.joined_date) s.add(String(emp.joined_date).slice(0, 4));
    return ["All", ...[...s].sort().reverse()];
  }, [history, emp.joined_date]);
  const types = useMemo(
    () => ["All", ...new Set(history.map((h) => h.event_type).filter(Boolean))],
    [history],
  );
  const groups = useMemo(() => {
    const m = new Map();
    for (const h of timeline) {
      const k = String(h.event_date || "").slice(0, 7);
      if (!m.has(k)) m.set(k, []);
      m.get(k).push(h);
    }
    return [...m.entries()];
  }, [timeline]);
  const monthName = (ym) => {
    const [y, mo] = ym.split("-");
    const names = [
      "January",
      "February",
      "March",
      "April",
      "May",
      "June",
      "July",
      "August",
      "September",
      "October",
      "November",
      "December",
    ];
    return `${names[Number(mo) - 1] || ""} ${y}`;
  };

  return (
    <div className="w-full pb-12">
      {/* ── Profile header hero banner ── */}
      <div className="relative overflow-hidden border-b border-border bg-card/95 backdrop-blur-md px-4 pt-6 pb-5 md:px-8">
        <div className="absolute top-0 right-0 -mt-8 -mr-8 size-80 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-1/3 -mb-12 size-60 rounded-full bg-teal-500/5 blur-2xl pointer-events-none" />

        <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="flex items-start sm:items-center gap-4 md:gap-5 min-w-0">
            {/* Avatar squircle */}
            <div className="relative shrink-0">
              <div className="flex size-20 md:size-22 items-center justify-center rounded-2xl bg-linear-to-br from-emerald-500 to-teal-700 text-2xl md:text-3xl font-extrabold text-white shadow-lg shadow-emerald-500/25 ring-4 ring-card">
                {initialsOf(displayName)}
              </div>
              <span
                className="absolute -bottom-1 -right-1 flex size-5 items-center justify-center rounded-full bg-emerald-500 ring-2 ring-card"
                title="Active"
              >
                <span className="size-2 rounded-full bg-white animate-pulse" />
              </span>
            </div>

            {/* Profile Core Meta */}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-xl md:text-2xl font-black text-foreground truncate">
                  {displayName}
                </h1>
                {emp.employee_code && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/10 px-2 py-0.5 font-mono text-[11px] font-bold text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                    ID: {emp.employee_code}
                  </span>
                )}
                {emp.employment_status && (
                  <span className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-semibold text-foreground border border-border">
                    {emp.employment_status}
                  </span>
                )}
              </div>

              <div className="mt-1 flex flex-wrap items-center gap-2 text-[13px] font-medium text-muted-foreground">
                <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                  {desigName !== "—" ? desigName : "Designation Pending"}
                </span>
                <span className="text-border">•</span>
                <span>
                  {deptName !== "—" ? deptName : "Department Pending"}
                </span>
                {latest.site && (
                  <>
                    <span className="text-border">•</span>
                    <span className="inline-flex items-center gap-1 text-muted-foreground">
                      <Building2 className="size-3.5 text-muted-foreground" />
                      {latest.site}
                    </span>
                  </>
                )}
              </div>

              {/* Contact Pill Row */}
              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                {emp.phone && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-muted text-foreground border border-border">
                    <Phone className="size-3.5 text-emerald-500" />
                    <span>{emp.phone}</span>
                  </span>
                )}
                {emp.email && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-muted text-foreground border border-border">
                    <Mail className="size-3.5 text-emerald-500" />
                    <span className="truncate max-w-[220px]">{emp.email}</span>
                  </span>
                )}
                {emp.joined_date && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-muted text-foreground border border-border">
                    <CalendarCheck className="size-3.5 text-emerald-500" />
                    <span>Joined: {fmtDate(emp.joined_date)}</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Quick Actions & Header Buttons */}
          <div className="flex flex-wrap items-center gap-2 pt-2 md:pt-0 shrink-0">
            <Link
              href="/hrm/payroll"
              className="flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-input bg-background text-xs font-semibold text-foreground hover:bg-muted transition-all shadow-xs"
            >
              <Receipt className="size-3.5 text-emerald-500" />
              <span>Payslip</span>
            </Link>
            <Link
              href="/hrm/attendance"
              className="flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-input bg-background text-xs font-semibold text-foreground hover:bg-muted transition-all shadow-xs"
            >
              <CalendarCheck className="size-3.5 text-emerald-500" />
              <span>Attendance</span>
            </Link>
            <button
              type="button"
              onClick={() => onEditTab(dtab === 4 ? 1 : dtab === 5 ? 2 : 0)}
              className="flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-xs font-bold text-white transition-all shadow-xs cursor-pointer"
            >
              <Pencil className="size-3.5" />
              <span>Edit Profile</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              title="Back to directory"
              aria-label="Back to directory"
              className="flex size-9 items-center justify-center rounded-lg border border-input bg-background text-muted-foreground hover:text-foreground hover:bg-muted transition-all shadow-xs cursor-pointer"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>

        {/* ── Luxury Scrollable Pill Tabs ── */}
        <div className="mt-6 -mb-5 overflow-x-auto no-scrollbar">
          <div className="flex gap-1.5 border-b border-transparent pb-2 min-w-max">
            {DTABS.map((t, i) => {
              const TabIcon = t.icon;
              const isActive = dtab === i;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setDtab(i)}
                  className={cn(
                    "flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all select-none cursor-pointer",
                    isActive
                      ? "bg-emerald-600 text-white shadow-xs"
                      : "bg-transparent text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  {TabIcon && (
                    <TabIcon
                      className={cn(
                        "size-3.5 transition-transform",
                        isActive
                          ? "text-white scale-110"
                          : "text-muted-foreground",
                      )}
                    />
                  )}
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="px-4 py-5 md:px-6">
        {/* â•â•â• PERSONAL â•â•â• */}
        {dtab === 0 && (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-3">
              <SectionCard title="Employment">
                <div className="space-y-3">
                  <Field label="Employee code" value={val(emp.employee_code)} />
                  <Field label="Biometric PIN" value={val(emp.biometric_pin)} />
                  <Field label="Join date" value={fmtDate(emp.joined_date)} />
                  <Field label="Report to" value={reportToName} />
                  <Field
                    label="Employment status"
                    value={val(emp.employment_status)}
                  />
                </div>
              </SectionCard>
              <SectionCard title="Contact & Address">
                <div className="space-y-3">
                  <Field
                    label="Present address"
                    value={addrLine(presentAddr)}
                  />
                  <Field label="Home address" value={addrLine(homeAddr)} />
                </div>
              </SectionCard>
            </div>
            <div className="space-y-4 lg:col-span-9">
              <SectionCard
                title="Personal Details"
                icon={User}
                onEdit={() => onEditTab(0)}
              >
                <div className="grid grid-cols-2 gap-x-4 gap-y-3 md:grid-cols-3 xl:grid-cols-4">
                  <Field
                    label="Employee type"
                    value={val(emp.employment_type)}
                  />
                  <Field label="Nationality" value={val(emp.nationality)} />
                  <Field label="Gender" value={val(emp.gender)} />
                  <Field label="Country" value={val(emp.country || emp.city)} />
                  <Field
                    label="Date of birth"
                    value={fmtDate(emp.date_of_birth)}
                  />
                  <Field
                    label="Marital status"
                    value={val(emp.marital_status)}
                  />
                  <Field label="EPF no." value={val(emp.epf_no)} />
                  <Field label="ETF no." value={val(emp.etf_no)} />
                  <Field
                    label="Purchase order no."
                    value={val(latest.purchase_order_no)}
                  />
                </div>
              </SectionCard>
              <SectionCard title="Emergency Contacts" icon={Phone}>
                {emergency.length === 0 ? (
                  <Empty text="No emergency contacts on file" />
                ) : (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {emergency.map((c) => (
                      <div
                        key={c.id}
                        className="rounded-xl border border-border bg-muted/40 p-3"
                      >
                        <p className="text-[13px] font-bold text-foreground">
                          {val(c.name)}
                          {c.relation && (
                            <span className="ml-1.5 text-[11px] font-medium text-muted-foreground">
                              ({c.relation})
                            </span>
                          )}
                        </p>
                        <div className="mt-1 space-y-0.5 text-xs text-muted-foreground">
                          {c.mobile && <p>Mobile: {c.mobile}</p>}
                          {c.phone && <p>Phone: {c.phone}</p>}
                          {c.address && <p>{c.address}</p>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </SectionCard>
            </div>
          </div>
        )}

        {/* â•â•â• QUALIFICATIONS / EXPERIENCES â•â•â• */}
        {dtab === 1 && (
          <div className="space-y-4">
            <SectionCard
              title="Qualifications"
              icon={GraduationCap}
              onEdit={() => {
                setQf({});
                setQualOpen(true);
              }}
            >
              {qualifications.length === 0 ? (
                <Empty text="No qualifications recorded" />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[720px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-400 dark:border-slate-800">
                        {[
                          "Qualification",
                          "Authority of examination",
                          "% of marks",
                          "Year of passing",
                          "Remarks",
                        ].map((h) => (
                          <th key={h} className="px-2 py-2 font-medium">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {qualifications.map((q) => (
                        <tr
                          key={q.id}
                          className="border-b border-slate-100 last:border-0 dark:border-slate-800/60"
                        >
                          <td className="px-2 py-2 font-medium text-slate-700 dark:text-slate-200">
                            {val(q.qualification)}
                          </td>
                          <td className="px-2 py-2 text-slate-500 dark:text-slate-400">
                            {val(q.authority_of_examination)}
                          </td>
                          <td className="px-2 py-2 text-slate-500 dark:text-slate-400">
                            {val(q.percentage)}
                          </td>
                          <td className="px-2 py-2 text-slate-500 dark:text-slate-400">
                            {val(q.year_of_passing)}
                          </td>
                          <td className="px-2 py-2 text-slate-500 dark:text-slate-400">
                            {val(q.remarks)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </SectionCard>
            <SectionCard
              title="Experiences"
              icon={Briefcase}
              onEdit={() => {
                setXf({});
                setExpOpen(true);
              }}
            >
              {experiences.length === 0 ? (
                <Empty text="No work experience recorded" />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[720px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-400 dark:border-slate-800">
                        {[
                          "Company",
                          "Designation",
                          "Worked from",
                          "Worked to",
                          "Total exp. (months)",
                          "Remarks",
                        ].map((h) => (
                          <th key={h} className="px-2 py-2 font-medium">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {experiences.map((x) => (
                        <tr
                          key={x.id}
                          className="border-b border-slate-100 last:border-0 dark:border-slate-800/60"
                        >
                          <td className="px-2 py-2 font-medium text-slate-700 dark:text-slate-200">
                            {val(x.company_name)}
                          </td>
                          <td className="px-2 py-2 text-slate-500 dark:text-slate-400">
                            {val(x.designation)}
                          </td>
                          <td className="px-2 py-2 text-slate-500 dark:text-slate-400">
                            {fmtDate(x.worked_from)}
                          </td>
                          <td className="px-2 py-2 text-slate-500 dark:text-slate-400">
                            {fmtDate(x.worked_to)}
                          </td>
                          <td className="px-2 py-2 text-slate-500 dark:text-slate-400">
                            {val(x.total_experience_months)}
                          </td>
                          <td className="px-2 py-2 text-slate-500 dark:text-slate-400">
                            {val(x.remarks)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </SectionCard>
          </div>
        )}

        {/* â•â•â• DEPENDENTS â•â•â• */}
        {dtab === 2 && (
          <div className="space-y-4">
            <SectionCard title="Add Dependent" icon={Plus}>
              <div className="mb-3 flex flex-wrap gap-x-6 gap-y-2">
                {[
                  ["is_emergency_contact", "Emergency contact"],
                  ["is_medical_dependent", "Medical dependent"],
                ].map(([k, label]) => (
                  <label
                    key={k}
                    className="flex cursor-pointer items-center gap-2 text-xs text-slate-600 dark:text-slate-300"
                  >
                    <input
                      type="checkbox"
                      checked={!!df[k]}
                      onChange={(e) => setDf({ ...df, [k]: e.target.checked })}
                      className="size-3.5 accent-emerald-600"
                    />
                    {label}
                  </label>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                <FormField label="First Name">
                  <FormInput
                    placeholder="First name"
                    value={df.first_name || ""}
                    onChange={(val) => setDf({ ...df, first_name: val })}
                  />
                </FormField>
                <FormField label="Last Name">
                  <FormInput
                    placeholder="Last name"
                    value={df.last_name || ""}
                    onChange={(val) => setDf({ ...df, last_name: val })}
                  />
                </FormField>
                <FormField label="Relation">
                  <FormInput
                    placeholder="Relation"
                    value={df.relation || ""}
                    onChange={(val) => setDf({ ...df, relation: val })}
                  />
                </FormField>
                <FormField label="Gender">
                  <FormSelect
                    value={df.gender || "Male"}
                    onChange={(val) => setDf({ ...df, gender: val })}
                    options={[
                      { v: "Male", l: "Male" },
                      { v: "Female", l: "Female" },
                    ]}
                  />
                </FormField>
                <FormField label="Identification No.">
                  <FormInput
                    placeholder="Identification no."
                    value={df.identification_no || ""}
                    onChange={(val) => setDf({ ...df, identification_no: val })}
                  />
                </FormField>
                <FormField label="Passport No.">
                  <FormInput
                    placeholder="Passport no."
                    value={df.passport_no || ""}
                    onChange={(val) => setDf({ ...df, passport_no: val })}
                  />
                </FormField>
                <FormField label="Date of Birth">
                  <FormInput
                    type="date"
                    value={df.date_of_birth || ""}
                    onChange={(val) => setDf({ ...df, date_of_birth: val })}
                  />
                </FormField>
                <FormField label="Nationality">
                  <FormInput
                    placeholder="Nationality"
                    value={df.nationality || ""}
                    onChange={(val) => setDf({ ...df, nationality: val })}
                  />
                </FormField>
                <FormField label="Telephone">
                  <FormInput
                    placeholder="Telephone"
                    value={df.telephone || ""}
                    onChange={(val) => setDf({ ...df, telephone: val })}
                  />
                </FormField>
                <FormField label="Mobile">
                  <FormInput
                    placeholder="Mobile"
                    value={df.mobile || ""}
                    onChange={(val) => setDf({ ...df, mobile: val })}
                  />
                </FormField>
                <FormField label="Marital Status">
                  <FormInput
                    placeholder="Marital status"
                    value={df.marital_status || ""}
                    onChange={(val) => setDf({ ...df, marital_status: val })}
                  />
                </FormField>
                <FormField label="Remarks">
                  <FormInput
                    placeholder="Remarks"
                    value={df.remarks || ""}
                    onChange={(val) => setDf({ ...df, remarks: val })}
                  />
                </FormField>
              </div>
              <div className="mt-3 flex justify-end">
                <button
                  type="button"
                  disabled={saving}
                  onClick={addDependent}
                  className="flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
                >
                  <Plus className="size-3.5" />
                  Add
                </button>
              </div>
            </SectionCard>
            <SectionCard title={`Dependents (${dependents.length})`}>
              {dependents.length === 0 ? (
                <Empty text="No dependents added" />
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {dependents.map((d) => (
                    <div
                      key={d.id}
                      className="rounded-lg border border-slate-100 p-3 dark:border-slate-800"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-[13px] font-semibold text-slate-800 dark:text-slate-100">
                          {[d.first_name, d.last_name]
                            .filter(Boolean)
                            .join(" ") || "-"}
                          {d.relation && (
                            <span className="ml-1.5 text-[11px] font-medium text-slate-400">
                              {d.relation}
                            </span>
                          )}
                        </p>
                        <button
                          type="button"
                          onClick={() => delRow(`employee-dependents/${d.id}`)}
                          title="Delete dependent"
                          aria-label="Delete dependent"
                          className="flex size-6 shrink-0 items-center justify-center rounded-md text-slate-300 transition-colors hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-rose-500/10"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                      <div className="mt-1 grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                        {d.gender && <p>Gender: {d.gender}</p>}
                        {d.date_of_birth && (
                          <p>DOB: {fmtDate(d.date_of_birth)}</p>
                        )}
                        {d.nationality && <p>Nationality: {d.nationality}</p>}
                        {d.mobile && <p>Mobile: {d.mobile}</p>}
                        {d.passport_no && <p>Passport: {d.passport_no}</p>}
                        {d.identification_no && (
                          <p>ID: {d.identification_no}</p>
                        )}
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {d.is_emergency_contact && (
                          <span className="rounded bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-medium text-amber-600 dark:text-amber-400">
                            Emergency contact
                          </span>
                        )}
                        {d.is_medical_dependent && (
                          <span className="rounded bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                            Medical dependent
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>
          </div>
        )}

        {/* â•â•â• FILES â•â•â• */}
        {dtab === 3 && (
          <SectionCard
            title="Employee Files"
            icon={FolderOpen}
            actions={
              <>
                <button
                  type="button"
                  onClick={() => setUploadOpen(true)}
                  className="flex h-7 items-center gap-1.5 rounded-lg bg-emerald-600 px-2.5 text-[11px] font-semibold text-white shadow-2xs transition-colors hover:bg-emerald-700"
                >
                  <Upload className="size-3" />
                  <span>Upload File</span>
                </button>
                <button
                  type="button"
                  onClick={() => setApproveOpen(true)}
                  className="flex h-7 items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-2.5 text-[11px] font-semibold text-amber-700 transition-colors hover:bg-amber-100 dark:border-amber-700/50 dark:bg-amber-500/10 dark:text-amber-400 dark:hover:bg-amber-500/20"
                >
                  <BadgeCheck className="size-3" />
                  <span>Approve</span>
                </button>
              </>
            }
          >
            {myDocs.length === 0 && statFiles.length === 0 ? (
              <Empty text="No files uploaded for this employee" />
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {myDocs.map((d) => (
                  <div key={d.id} className="flex items-center gap-3 py-2.5">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-400 dark:bg-slate-800">
                      <FileText className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium text-slate-700 dark:text-slate-200">
                        {d.title}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {[
                          d.type,
                          d.expiry_date && `expires ${fmtDate(d.expiry_date)}`,
                        ]
                          .filter(Boolean)
                          .join(" Â· ")}
                      </p>
                    </div>
                    {d.status === "pending" ? (
                      <span className="shrink-0 rounded-full bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                        Pending approval
                      </span>
                    ) : d.status === "approved" ? (
                      <span className="shrink-0 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                        Approved
                      </span>
                    ) : null}
                    <a
                      href={d.file_url}
                      target="_blank"
                      rel="noreferrer"
                      className="shrink-0 text-xs font-medium text-emerald-600 hover:underline dark:text-emerald-400"
                    >
                      View
                    </a>
                  </div>
                ))}
                {statFiles.map((f) => (
                  <div key={f.label} className="flex items-center gap-3 py-2.5">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                      <ShieldCheck className="size-4" />
                    </span>
                    <p className="flex-1 text-[13px] font-medium text-slate-700 dark:text-slate-200">
                      {f.label}
                    </p>
                    <a
                      href={f.url}
                      target="_blank"
                      rel="noreferrer"
                      className="shrink-0 text-xs font-medium text-emerald-600 hover:underline dark:text-emerald-400"
                    >
                      View
                    </a>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>
        )}

        {/* â•â•â• ORGANIZATION â•â•â• */}
        {dtab === 4 && (
          <SectionCard
            title="Organization & Contract"
            icon={Building2}
            onEdit={() => onEditTab(1)}
          >
            <div className="grid grid-cols-2 gap-x-4 gap-y-3 md:grid-cols-3 xl:grid-cols-4">
              <Field label="Date of joining" value={fmtDate(emp.joined_date)} />
              <Field label="Department" value={deptName} />
              <Field label="Designation" value={desigName} />
              <Field label="Probation" value={val(latest.probation)} />
              <Field label="Site" value={val(latest.site)} />
              <Field label="Report to" value={reportToName} />
              <Field label="Contract no." value={val(latest.contract_no)} />
              <Field label="Contract type" value={val(latest.contract_type)} />
              <Field
                label="Contract from"
                value={fmtDate(latest.contract_from)}
              />
              <Field label="Contract to" value={fmtDate(latest.contract_to)} />
              <Field
                label="Notification date"
                value={fmtDate(latest.notification_date)}
              />
              <Field label="Accommodation" value={val(latest.accommodation)} />
              <Field
                label="Accommodation effective"
                value={fmtDate(latest.accommodation_effective)}
              />
              <Field label="Vehicle" value={val(latest.vehicle)} />
              <Field
                label="Vehicle effective"
                value={fmtDate(latest.vehicle_effective)}
              />
            </div>
            {latest.job_description && (
              <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">
                <p className="text-[11px] font-medium text-slate-400">
                  Job description
                </p>
                <p className="mt-0.5 whitespace-pre-wrap text-[13px] text-slate-700 dark:text-slate-200">
                  {latest.job_description}
                </p>
              </div>
            )}
          </SectionCard>
        )}

        {/* â•â•â• PAYROLL â•â•â• */}
        {dtab === 5 && (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <SectionCard
              title="Payment Setup"
              icon={Wallet}
              onEdit={() => onEditTab(2)}
            >
              <div className="grid grid-cols-2 gap-x-4 gap-y-3">
                <Field
                  label="Payment mode"
                  value={val(latest.pay_method || latest.pay_mode)}
                />
                <Field
                  label="Currency"
                  value={val(latest.pay_currency || emp.currency)}
                />
                <Field
                  label="Process mode"
                  value={val(latest.pay_process_mode)}
                />
                <Field label="Pay mode" value={val(latest.pay_mode)} />
                <Field
                  label="Effective date"
                  value={fmtDate(latest.pay_effective)}
                />
                <Field
                  label="Basic salary"
                  value={
                    emp.basic_salary
                      ? `${emp.currency || ""} ${emp.basic_salary}`.trim()
                      : "-"
                  }
                />
              </div>
            </SectionCard>
            <SectionCard
              title="Work Hours"
              icon={Check}
              onEdit={() => onEditTab(2)}
            >
              <div className="grid grid-cols-2 gap-x-4 gap-y-3">
                <Field label="In time" value={val(latest.pay_in_time)} />
                <Field label="Out time" value={val(latest.pay_out_time)} />
                <Field
                  label="Normal work hours"
                  value={val(latest.pay_normal_hours)}
                />
                <Field
                  label="Break hours"
                  value={val(latest.pay_break_hours)}
                />
              </div>
            </SectionCard>
          </div>
        )}

        {/* â•â•â• LEAVES â•â•â• */}
        {dtab === 6 && (
          <SectionCard title="Leave Balances" icon={CalendarDays}>
            {myBals.length === 0 ? (
              <Empty text="No leave balances for this employee yet" />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-400 dark:border-slate-800">
                      {[
                        "Leave type",
                        "Year",
                        "Accrued / year",
                        "Used",
                        "Balance",
                      ].map((h) => (
                        <th key={h} className="px-2 py-2 font-medium">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {myBals.map((b) => {
                      const bal = Number(b.accrued || 0) - Number(b.used || 0);
                      return (
                        <tr
                          key={b.id}
                          className="border-b border-slate-100 last:border-0 dark:border-slate-800/60"
                        >
                          <td className="px-2 py-2 font-medium text-slate-700 dark:text-slate-200">
                            {b.leave_type?.name || "Leave"}
                          </td>
                          <td className="px-2 py-2 text-slate-500 dark:text-slate-400">
                            {b.year}
                          </td>
                          <td className="px-2 py-2 tabular-nums text-slate-500 dark:text-slate-400">
                            {b.accrued}
                          </td>
                          <td className="px-2 py-2 tabular-nums text-slate-500 dark:text-slate-400">
                            {b.used}
                          </td>
                          <td
                            className={cn(
                              "px-2 py-2 font-semibold tabular-nums",
                              bal > 0
                                ? "text-emerald-600 dark:text-emerald-400"
                                : "text-slate-500",
                            )}
                          >
                            {bal}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </SectionCard>
        )}

        {/* â•â•â• HISTORY â•â•â• */}
        {dtab === 7 && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <FormField label="Year">
                <FormSelect
                  value={hy}
                  onChange={(val) => setHy(val)}
                  options={years.map((y) => ({ v: y, l: y }))}
                />
              </FormField>
              <FormField label="Month">
                <FormSelect
                  value={hm}
                  onChange={(val) => setHm(val)}
                  options={[
                    { v: "All", l: "All" },
                    ...[
                      "01",
                      "02",
                      "03",
                      "04",
                      "05",
                      "06",
                      "07",
                      "08",
                      "09",
                      "10",
                      "11",
                      "12",
                    ].map((m) => ({ v: m, l: m })),
                  ]}
                />
              </FormField>
              <FormField label="Type">
                <FormSelect
                  value={ht}
                  onChange={(val) => setHt(val)}
                  options={types.map((t) => ({ v: t, l: t }))}
                />
              </FormField>
            </div>
            {groups.length === 0 ? (
              <Empty text="No history for the selected filters" />
            ) : (
              groups.map(([ym, rows]) => (
                <div key={ym}>
                  <p className="mb-2 text-[13px] font-medium text-slate-400">
                    {monthName(ym)}
                  </p>
                  <div className="space-y-0 border-l-2 border-border pl-4">
                    {rows.map((h) => (
                      <div key={h.id} className="relative pb-4 last:pb-0">
                        <span className="absolute -left-[23px] top-1 size-2.5 rounded-full bg-rose-400 ring-4 ring-card" />
                        <p className="font-mono text-[11px] font-semibold text-muted-foreground">
                          {fmtDate(h.event_date)}
                        </p>
                        <p className="mt-0.5 text-[13px] font-bold text-foreground">
                          {h.title}
                        </p>
                        {h.detail && (
                          <p className="text-xs text-muted-foreground">
                            {h.detail}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* â”€â”€ Qualification editor modal â”€â”€ */}
      {qualOpen && (
        <EditModal
          title="Qualifications / Experiences"
          onClose={() => setQualOpen(false)}
          saving={saving}
          onSave={async () => {
            if (!qf.qualification) {
              alert("Enter the qualification");
              return;
            }
            const ok = await postRow("qualifications", qf);
            if (ok) {
              setQf({});
              setQualOpen(false);
            }
          }}
        >
          <p className="mb-2 text-[13px] font-semibold text-sky-600 dark:text-sky-400">
            Qualifications
          </p>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 items-end">
            <FormField label="Education Type">
              <FormInput
                placeholder="Education type"
                value={qf.education_type || ""}
                onChange={(val) => setQf({ ...qf, education_type: val })}
              />
            </FormField>
            <FormField label="Major Type">
              <FormInput
                placeholder="Major type"
                value={qf.major_type || ""}
                onChange={(val) => setQf({ ...qf, major_type: val })}
              />
            </FormField>
            <label className="flex items-center gap-2 text-xs font-semibold text-foreground py-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={!!qf.in_kingdom}
                onChange={(e) => setQf({ ...qf, in_kingdom: e.target.checked })}
                className="size-4 accent-emerald-600 rounded border-input cursor-pointer"
              />
              <span>In kingdom</span>
            </label>
          </div>
          <div className="mt-3 overflow-x-auto rounded-lg border border-border">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead>
                <tr className="bg-muted/50 text-muted-foreground border-b border-border">
                  {[
                    "Qualification",
                    "Authority",
                    "% marks",
                    "Year",
                    "Remarks",
                    "",
                  ].map((h) => (
                    <th key={h} className="px-2 py-2 font-medium">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {qualifications.map((q) => (
                  <tr
                    key={q.id}
                    className="border-t border-slate-100 dark:border-slate-800/60"
                  >
                    <td className="px-2 py-1.5">{val(q.qualification)}</td>
                    <td className="px-2 py-1.5">
                      {val(q.authority_of_examination)}
                    </td>
                    <td className="px-2 py-1.5">{val(q.percentage)}</td>
                    <td className="px-2 py-1.5">{val(q.year_of_passing)}</td>
                    <td className="px-2 py-1.5">{val(q.remarks)}</td>
                    <td className="px-2 py-1.5 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          delRow(`employee-qualifications/${q.id}`)
                        }
                        className="text-rose-400 hover:text-rose-600"
                        aria-label="Delete qualification"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
                <tr className="border-t border-slate-100 dark:border-slate-800/60">
                  <td className="px-1 py-1">
                    <input
                      className={cn(inputCls, "h-8 text-xs")}
                      value={qf.qualification || ""}
                      onChange={(e) =>
                        setQf({ ...qf, qualification: e.target.value })
                      }
                    />
                  </td>
                  <td className="px-1 py-1">
                    <input
                      className={cn(inputCls, "h-8 text-xs")}
                      value={qf.authority_of_examination || ""}
                      onChange={(e) =>
                        setQf({
                          ...qf,
                          authority_of_examination: e.target.value,
                        })
                      }
                    />
                  </td>
                  <td className="px-1 py-1">
                    <input
                      className={cn(inputCls, "h-8 text-xs")}
                      value={qf.percentage || ""}
                      onChange={(e) =>
                        setQf({ ...qf, percentage: e.target.value })
                      }
                    />
                  </td>
                  <td className="px-1 py-1">
                    <input
                      className={cn(inputCls, "h-8 text-xs")}
                      value={qf.year_of_passing || ""}
                      onChange={(e) =>
                        setQf({ ...qf, year_of_passing: e.target.value })
                      }
                    />
                  </td>
                  <td className="px-1 py-1">
                    <input
                      className={cn(inputCls, "h-8 text-xs")}
                      value={qf.remarks || ""}
                      onChange={(e) =>
                        setQf({ ...qf, remarks: e.target.value })
                      }
                    />
                  </td>
                  <td className="px-1 py-1" />
                </tr>
              </tbody>
            </table>
          </div>
          <p className="mt-1 text-[11px] text-slate-400">
            Fill the last row, then press Save to add. Use the trash icon to
            remove a row.
          </p>
        </EditModal>
      )}

      {/* â”€â”€ Experience editor modal â”€â”€ */}
      {expOpen && (
        <EditModal
          title="Work Experiences"
          onClose={() => setExpOpen(false)}
          saving={saving}
          onSave={async () => {
            if (!xf.company_name) {
              alert("Enter the company name");
              return;
            }
            const ok = await postRow("experiences", xf);
            if (ok) {
              setXf({});
              setExpOpen(false);
            }
          }}
        >
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead>
                <tr className="bg-muted/50 text-muted-foreground border-b border-border">
                  {[
                    "Company",
                    "Designation",
                    "From",
                    "To",
                    "Months",
                    "Remarks",
                    "",
                  ].map((h) => (
                    <th key={h} className="px-2 py-2 font-medium">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {experiences.map((x) => (
                  <tr
                    key={x.id}
                    className="border-t border-slate-100 dark:border-slate-800/60"
                  >
                    <td className="px-2 py-1.5">{val(x.company_name)}</td>
                    <td className="px-2 py-1.5">{val(x.designation)}</td>
                    <td className="px-2 py-1.5">{fmtDate(x.worked_from)}</td>
                    <td className="px-2 py-1.5">{fmtDate(x.worked_to)}</td>
                    <td className="px-2 py-1.5">
                      {val(x.total_experience_months)}
                    </td>
                    <td className="px-2 py-1.5">{val(x.remarks)}</td>
                    <td className="px-2 py-1.5 text-right">
                      <button
                        type="button"
                        onClick={() => delRow(`employee-experiences/${x.id}`)}
                        className="text-rose-400 hover:text-rose-600"
                        aria-label="Delete experience"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
                <tr className="border-t border-slate-100 dark:border-slate-800/60">
                  <td className="px-1 py-1">
                    <input
                      className={cn(inputCls, "h-8 text-xs")}
                      value={xf.company_name || ""}
                      onChange={(e) =>
                        setXf({ ...xf, company_name: e.target.value })
                      }
                    />
                  </td>
                  <td className="px-1 py-1">
                    <input
                      className={cn(inputCls, "h-8 text-xs")}
                      value={xf.designation || ""}
                      onChange={(e) =>
                        setXf({ ...xf, designation: e.target.value })
                      }
                    />
                  </td>
                  <td className="px-1 py-1">
                    <input
                      type="date"
                      className={cn(inputCls, "h-8 text-xs")}
                      value={xf.worked_from || ""}
                      onChange={(e) =>
                        setXf({ ...xf, worked_from: e.target.value })
                      }
                    />
                  </td>
                  <td className="px-1 py-1">
                    <input
                      type="date"
                      className={cn(inputCls, "h-8 text-xs")}
                      value={xf.worked_to || ""}
                      onChange={(e) =>
                        setXf({ ...xf, worked_to: e.target.value })
                      }
                    />
                  </td>
                  <td className="px-1 py-1">
                    <input
                      className={cn(inputCls, "h-8 text-xs")}
                      value={xf.total_experience_months || ""}
                      onChange={(e) =>
                        setXf({
                          ...xf,
                          total_experience_months: e.target.value,
                        })
                      }
                    />
                  </td>
                  <td className="px-1 py-1">
                    <input
                      className={cn(inputCls, "h-8 text-xs")}
                      value={xf.remarks || ""}
                      onChange={(e) =>
                        setXf({ ...xf, remarks: e.target.value })
                      }
                    />
                  </td>
                  <td className="px-1 py-1" />
                </tr>
              </tbody>
            </table>
          </div>
          <p className="mt-1 text-[11px] text-slate-400">
            Fill the last row, then press Save to add. Use the trash icon to
            remove a row.
          </p>
        </EditModal>
      )}

      {/* ── Employee Files modals (shared) ── */}
      <UploadFilesModal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        base={base}
        token={token}
        empData={empData}
        deptData={deptData}
        desigData={desigData}
        defaultEmployee={emp}
        defaultSite={latest.site}
        onSaved={() => mutate()}
      />
      <ApproveFilesModal
        open={approveOpen}
        onClose={() => setApproveOpen(false)}
        base={base}
        token={token}
        docs={myDocs}
        onApproved={() => mutate()}
      />
    </div>
  );
}
