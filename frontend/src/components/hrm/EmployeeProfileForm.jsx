"use client";

import {
  AlertCircle,
  ArrowLeft,
  Briefcase,
  Building2,
  Calendar,
  CalendarDays,
  Check,
  ChevronDown,
  Clock,
  CreditCard,
  ExternalLink,
  FileText,
  Globe,
  Percent,
  Phone,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  User,
  Wallet,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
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
  if (!r.ok) throw new Error(j?.message || "Failed");
  return j?.data ?? j;
};

const arr = (d) =>
  Array.isArray(d) ? d : d?.data && Array.isArray(d.data) ? d.data : [];

const TABS = [
  { id: 0, label: "Personal Details", icon: User },
  { id: 1, label: "Organization & Contract", icon: Building2 },
  { id: 2, label: "Payroll & Compensation", icon: Wallet },
];

import {
  FormField,
  FormInput,
  FormSelect,
  FormTextarea,
  FormCheckbox,
  inputBaseClass,
} from "@/components/hrm/HrmFormControls";


function SectionCard({ title, icon: Icon, badge, children, className }) {
  return (
    <div
      className={cn(
        "bg-card rounded-xl border border-border p-4 md:p-5 shadow-xs transition-shadow",
        className,
      )}
    >
      {(title || Icon) && (
        <div className="flex items-center justify-between pb-3 mb-4 border-b border-border">
          <div className="flex items-center gap-2.5">
            {Icon && (
              <div className="size-7 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center justify-center shrink-0">
                <Icon className="size-4" />
              </div>
            )}
            <h3 className="text-sm font-bold text-foreground">
              {title}
            </h3>
          </div>
          {badge && (
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-muted text-muted-foreground border border-border">
              {badge}
            </span>
          )}
        </div>
      )}
      {children}
    </div>
  );
}

function DocumentInput({
  value,
  placeholder = "URL: https://...",
  onChange,
  label,
}) {
  return (
    <FormField label={label || "Document link"}>
      <div className="flex gap-1.5">
        <input
          type="url"
          value={value ?? ""}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
          className={inputBaseClass}
        />
        {value && (
          <a
            href={value}
            target="_blank"
            rel="noopener noreferrer"
            className="h-8 px-2.5 rounded-lg border border-border bg-muted/60 text-foreground hover:bg-muted text-[11px] font-semibold flex items-center gap-1 transition-colors shrink-0"
            title="Open link"
          >
            <ExternalLink className="size-3" />
            <span>View</span>
          </a>
        )}
      </div>
    </FormField>
  );
}

/* ── Main Component ── */

export default function EmployeeProfileForm({
  employeeId = null,
  bundle = null,
  deptData = null,
  desigData = null,
  empData = null,
  base,
  token,
  mutate = () => {},
  onCreated = null,
  onClose = null,
  initialTab = 0,
}) {
  const router = useRouter();
  const id = employeeId;
  const isCreate = !id;

  const handleClose = () => {
    if (onClose) onClose();
    else router.push("/hrm/employees");
  };

  const [tab, setTab] = useState(initialTab || 0);
  const [emp, setEmp] = useState({});
  const [contract, setContract] = useState({});
  const [contacts, setContacts] = useState([]);
  const [addresses, setAddresses] = useState([]);
  const [msg, setMsg] = useState("");
  const [saving, setSaving] = useState(false);
  const [homeSame, setHomeSame] = useState(false);
  const [createdId, setCreatedId] = useState(null);
  const eid = createdId || id;

  const { data: rolesData } = useSWR(
    token ? [`${base}/roles`, token] : null,
    ([u, t]) => get(u, t),
  );

  const { data: branchesData } = useSWR(
    token ? [`${base}/branches`, token] : null,
    ([u, t]) => get(u, t).catch(() => []),
  );

  const { data: shiftsData } = useSWR(
    token ? [`${base}/hrm/attendance/shifts`, token] : null,
    ([u, t]) => get(u, t).catch(() => []),
  );

  /* System access + optimistic contacts (create flow) */
  const [grantLogin, setGrantLogin] = useState(false);
  const [password, setPassword] = useState("");
  const [roleIds, setRoleIds] = useState([]);
  const [branchId, setBranchId] = useState("");
  const [pendingContacts, setPendingContacts] = useState([]);

  useEffect(() => {
    if (!bundle?.employee) return;
    setEmp(bundle.employee);
    setContacts(bundle.contacts || []);
    setAddresses(bundle.addresses || []);
    setContract(bundle.contracts?.[0] || {});
  }, [bundle]);

  if (!isCreate && !bundle) {
    return (
      <div className="min-h-[300px] flex flex-col items-center justify-center p-6 text-center">
        <div className="size-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin mb-3" />
        <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
          Loading 360° employee profile...
        </p>
      </div>
    );
  }

  const E = (k, v) => setEmp((p) => ({ ...p, [k]: v }));
  const C = (k, v) => setContract((p) => ({ ...p, [k]: v }));

  const present = addresses.find((a) => a.kind === "present") || {};
  const home = addresses.find((a) => a.kind === "home") || {};
  const setAddr = (kind, k, v) =>
    setAddresses((prev) => {
      const ex = prev.find((a) => a.kind === kind);
      if (ex)
        return prev.map((a) =>
          a.kind === kind ? { ...a, [k]: v, _dirty: true } : a,
        );
      return [...prev, { kind, [k]: v, _new: true }];
    });

  const saveAll = async (goNext = false) => {
    setSaving(true);
    setMsg("");
    try {
      /* ── Client-side validation ── */
      if (!emp.first_name?.trim() && !emp.last_name?.trim()) {
        setMsg("First or last name is required.");
        toast.error("Please provide first and last name.");
        setSaving(false);
        setTab(0);
        return;
      }
      if (tab >= 1 && !emp.join_date) {
        setMsg("Date of Joining is required (Organization & Contract tab).");
        toast.error("Please set Date of Joining.");
        setSaving(false);
        setTab(1);
        return;
      }
      if (!emp.phone?.trim()) {
        setMsg("Primary Mobile Phone is required.");
        toast.error("Please provide a phone number.");
        setSaving(false);
        setTab(0);
        return;
      }
      if (tab === TABS.length - 1 && !emp.basic_salary) {
        setMsg("Basic Salary is required (Payroll & Compensation tab).");
        toast.error("Please enter Basic Salary.");
        setSaving(false);
        setTab(2);
        return;
      }
      if (grantLogin && (!emp.email?.trim() || !password)) {
        setMsg("Email and password are required to grant system access.");
        toast.error("Please provide email and password for system access.");
        setSaving(false);
        setTab(1);
        return;
      }

      const fullName = `${emp.first_name || ""} ${emp.last_name || ""}`.trim();
      let saveId = eid;

      /* ── CREATE: single atomic POST with ALL master + HRM fields ── */
      if (isCreate && !saveId) {
        const created = await get(`${base}/employees`, token, "POST", {
          first_name: emp.first_name,
          last_name: emp.last_name,
          name: fullName || emp.name,
          email: emp.email || undefined,
          phone: emp.phone,
          nic: emp.nic || undefined,
          address: present.line1 || undefined,
          joined_date: emp.join_date || new Date().toISOString().slice(0, 10),
          designation: emp.designation || undefined,
          branch_id: branchId || undefined,
          additional_branch_ids: undefined,
          grant_login: grantLogin,
          password: grantLogin ? password : undefined,
          role_ids: grantLogin && roleIds.length ? roleIds : undefined,
          // HRM extension fields (employees table)
          employee_code: emp.employee_code || undefined,
          gender: emp.gender || undefined,
          date_of_birth: emp.date_of_birth || undefined,
          nationality: emp.nationality || undefined,
          marital_status: emp.marital_status || undefined,
          city: emp.city || undefined,
          country: emp.country || "Sri Lanka",
          employment_type: emp.employment_type || "full-time",
          employment_status: emp.employment_status || "active",
          reporting_to: contract.report_to || undefined,
          basic_salary: emp.basic_salary ? Number(emp.basic_salary) : 0,
          currency: contract.pay_currency || "LKR",
          department_id: emp.department_id || null,
          designation_id: emp.designation_id || null,
          work_shift_id: emp.work_shift_id || undefined,
          biometric_pin: emp.biometric_pin || undefined,
          epf_no: emp.epf_no || undefined,
          etf_no: emp.etf_no || undefined,
          bank_account: emp.bank_account || undefined,
          bank_branch: undefined,
        });

        saveId = created?.id;
        if (!saveId)
          throw new Error(
            "Creation failed — no identifier returned from server.",
          );
        setCreatedId(saveId);
        toast.success("Employee record initialized successfully!");
      }

      /* ── UPDATE: full master profile (create + edit flows) ── */
      await get(`${base}/employees/${saveId}`, token, "PUT", {
        first_name: emp.first_name,
        last_name: emp.last_name,
        name:
          `${emp.first_name || ""} ${emp.last_name || ""}`.trim() || emp.name,
        email: emp.email,
        phone: emp.phone,
        nic: emp.nic,
        gender: emp.gender,
        date_of_birth: emp.date_of_birth,
        nationality: emp.nationality,
        marital_status: emp.marital_status,
        city: emp.city,
        country: emp.country,
        join_date: emp.join_date,
        designation: emp.designation,
        department_id: emp.department_id || null,
        designation_id: emp.designation_id || null,
        employment_type: emp.employment_type,
        basic_salary: emp.basic_salary ? Number(emp.basic_salary) : 0,
        work_shift_id: emp.work_shift_id || null,
        biometric_pin: emp.biometric_pin || null,
        epf_no: emp.epf_no,
        etf_no: emp.etf_no,
        bank_account: emp.bank_account,
      });

      /* ── Addresses ── */
      for (const a of addresses) {
        if (a._new) {
          const { _new: _n, _dirty: _d, id: _aid, ...body } = a;
          await get(
            `${base}/hrm/employees/${saveId}/addresses`,
            token,
            "POST",
            body,
          );
        }
      }

      if (homeSame && present.line1) {
        await get(`${base}/hrm/employees/${saveId}/addresses`, token, "POST", {
          kind: "home",
          line1: present.line1,
          building_no: present.building_no,
          zip_code: present.zip_code,
        });
      }

      /* ── Contract ── */
      if (
        contract &&
        (contract.contract_no ||
          contract.id ||
          contract.contract_type ||
          contract.pay_mode ||
          contract.pay_currency ||
          contract.site)
      ) {
        const {
          id: _cid,
          employee_id: _ce,
          organization_id: _co,
          created_at: _cc,
          updated_at: _cu,
          ...cBody
        } = contract;
        if (contract.id) {
          await get(
            `${base}/hrm/employee-contracts/${contract.id}`,
            token,
            "PUT",
            cBody,
          );
        } else {
          await get(
            `${base}/hrm/employees/${saveId}/contracts`,
            token,
            "POST",
            cBody,
          );
        }
      }

      /* ── Optimistic / deferred contacts ── */
      for (const c of pendingContacts) {
        await get(`${base}/hrm/employees/${saveId}/contacts`, token, "POST", {
          ...c,
          kind: "emergency",
        });
      }
      setPendingContacts([]);

      mutate();
      toast.success(
        isCreate && !createdId
          ? "Employee created successfully!"
          : "Profile changes saved!",
      );

      if (goNext && tab < TABS.length - 1) {
        setTab(tab + 1);
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else if (onCreated) {
        onCreated(saveId);
      }
    } catch (e) {
      if (
        e.message?.includes("Email verification") ||
        e.message?.includes("403")
      ) {
        setMsg(
          "Email verification required: please verify the staff email before enrollment.",
        );
        toast.error(
          "Email not verified — verify the address first, then retry.",
        );
      } else {
        setMsg(e.message || "An unexpected error occurred while saving.");
        toast.error(e.message || "Failed to save profile.");
      }
    } finally {
      setSaving(false);
    }
  };

  const displayName =
    `${emp.first_name || ""} ${emp.last_name || ""}`.trim() ||
    emp.name ||
    (isCreate && !eid ? "New Employee" : "Employee Profile");

  const initials =
    displayName
      .split(" ")
      .map((w) => w[0])
      .filter(Boolean)
      .slice(0, 2)
      .join("")
      .toUpperCase() || "NE";

  return (
    <div className="min-h-full flex flex-col justify-between">
      {/* ── Compact Header Bar ── */}
      <div className="bg-card/90 backdrop-blur-md sticky top-0 z-20 border-b border-border">
        <div className="px-4 py-2.5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              {!(isCreate && !eid) && (
                <button
                  type="button"
                  onClick={handleClose}
                  className="size-7 rounded-lg border border-border hover:bg-muted text-muted-foreground hover:text-foreground flex items-center justify-center transition-colors shrink-0"
                  title="Back to Employees"
                >
                  <ArrowLeft className="size-3.5" />
                </button>
              )}

              <div className="size-7 rounded-lg bg-emerald-600 text-white font-bold flex items-center justify-center text-xs shrink-0">
                {initials}
              </div>

              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="text-xs font-bold text-foreground truncate">
                    {displayName}
                  </h1>
                  <span className="text-[10px] font-semibold px-1.5 py-0.2 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                    {emp.employee_code || "New Registration"}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleClose}
                title="Close"
                aria-label="Close"
                className="size-9 rounded-lg border border-border hover:bg-muted text-muted-foreground hover:text-foreground flex items-center justify-center transition-colors shrink-0"
              >
                <X className="size-4" />
              </button>
            </div>
          </div>
        </div>

        {/* ── Underline Tabs ── */}
        <div className="px-4 overflow-x-auto no-scrollbar">
          <div className="flex gap-5 border-t border-border/40">
            {TABS.map((t, i) => {
              const TabIcon = t.icon;
              const isActive = tab === i;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(i)}
                  className={cn(
                    "flex items-center gap-1.5 px-0.5 py-2.5 -mb-px text-[13px] font-medium whitespace-nowrap border-b-2 transition-colors cursor-pointer",
                    isActive
                      ? "border-emerald-500 text-emerald-600 dark:text-emerald-400"
                      : "border-transparent text-muted-foreground hover:text-foreground hover:border-border",
                  )}
                >
                  <TabIcon className="size-4 shrink-0" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* ── Main Compact Form Body ── */}
      <div className="px-4 py-3.5 space-y-3.5">
        {msg && (
          <div className="p-2.5 rounded-lg border border-rose-200 dark:border-rose-900/40 bg-rose-50/70 dark:bg-rose-950/20 text-rose-700 dark:text-rose-400 text-xs font-medium flex items-center gap-2">
            <AlertCircle className="size-3.5 shrink-0" />
            <span>{msg}</span>
          </div>
        )}

        {/* ── Tab 0: Personal Details ── */}
        {tab === 0 && (
          <div className="space-y-3.5">
            <SectionCard title="Personal Identity & Demographics" icon={User}>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-3.5 gap-y-3.5">
                <FormField label="First Name" required hint="Required">
                  <FormInput
                    value={emp.first_name}
                    placeholder="e.g. John"
                    onChange={(v) => E("first_name", v)}
                  />
                </FormField>

                <FormField label="Last Name" required hint="Required">
                  <FormInput
                    value={emp.last_name}
                    placeholder="e.g. Doe"
                    onChange={(v) => E("last_name", v)}
                  />
                </FormField>

                <FormField label="National ID (NIC / Civil ID)">
                  <FormInput
                    value={emp.nic}
                    placeholder="e.g. 199023456789"
                    onChange={(v) => E("nic", v)}
                  />
                </FormField>

                <FormField label="Date of Birth">
                  <FormInput
                    type="date"
                    value={emp.date_of_birth}
                    onChange={(v) => E("date_of_birth", v)}
                  />
                </FormField>

                <FormField label="Gender">
                  <FormSelect
                    value={emp.gender}
                    onChange={(v) => E("gender", v)}
                    options={[
                      { v: "Male", l: "Male" },
                      { v: "Female", l: "Female" },
                      { v: "Other", l: "Other" },
                    ]}
                  />
                </FormField>

                <FormField label="Marital Status">
                  <FormSelect
                    value={emp.marital_status}
                    onChange={(v) => E("marital_status", v)}
                    options={[
                      { v: "Single", l: "Single" },
                      { v: "Married", l: "Married" },
                      { v: "Divorced", l: "Divorced" },
                      { v: "Widowed", l: "Widowed" },
                    ]}
                  />
                </FormField>

                <FormField label="Nationality">
                  <FormInput
                    value={emp.nationality}
                    placeholder="e.g. Sri Lankan"
                    onChange={(v) => E("nationality", v)}
                  />
                </FormField>

                <FormField label="Country of Origin">
                  <FormInput
                    value={emp.country}
                    placeholder="e.g. Sri Lanka"
                    onChange={(v) => E("country", v)}
                  />
                </FormField>

                <FormField label="Employee Code / Badge ID">
                  <FormInput
                    value={emp.employee_code}
                    placeholder="e.g. EMP-1048"
                    onChange={(v) => E("employee_code", v)}
                  />
                </FormField>

                <FormField label="Biometric Device PIN / Machine ID">
                  <FormInput
                    value={emp.biometric_pin}
                    placeholder="e.g. 1048 (ZKTeco/Hikvision User ID)"
                    onChange={(v) => E("biometric_pin", v)}
                  />
                </FormField>
              </div>
            </SectionCard>

            <SectionCard title="Contact & Communications" icon={Phone}>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-3.5 gap-y-3.5">
                <FormField label="Primary Mobile Phone" required>
                  <FormInput
                    value={emp.phone}
                    placeholder="+1 234 567 890"
                    onChange={(v) => E("phone", v)}
                  />
                </FormField>

                <FormField label="Work / Business Email">
                  <FormInput
                    type="email"
                    value={emp.email}
                    placeholder="john.doe@company.com"
                    onChange={(v) => E("email", v)}
                  />
                </FormField>
              </div>
            </SectionCard>

            <SectionCard title="Residential & Home Address" icon={Globe}>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <span className="text-[11px] font-bold text-foreground block">
                    Present Residential Address
                  </span>
                  <FormField label="Street Address Line 1">
                    <FormInput
                      value={present.line1}
                      placeholder="Street name, flat / building number"
                      onChange={(v) => setAddr("present", "line1", v)}
                    />
                  </FormField>
                  <div className="grid grid-cols-2 gap-2">
                    <FormField label="Building Number">
                      <FormInput
                        value={present.building_no}
                        placeholder="e.g. Bldg 42"
                        onChange={(v) => setAddr("present", "building_no", v)}
                      />
                    </FormField>
                    <FormField label="Postal / Zip Code">
                      <FormInput
                        value={present.zip_code}
                        placeholder="e.g. 11500"
                        onChange={(v) => setAddr("present", "zip_code", v)}
                      />
                    </FormField>
                  </div>
                </div>

                <div className="space-y-2 border-t md:border-t-0 md:border-l border-border md:pl-4 pt-3 md:pt-0">
                  <span className="text-[11px] font-bold text-foreground block">
                    Home Country Address
                  </span>
                  <div className="p-2 rounded-lg bg-muted/50 border border-border">
                    <FormCheckbox
                      checked={homeSame}
                      onChange={(val) => setHomeSame(val)}
                      label="Same as present residential address"
                    />
                  </div>
                  {!homeSame && (
                    <FormField label="Home Country Address Line 1">
                      <FormInput
                        value={home.line1}
                        placeholder="Permanent home address"
                        onChange={(v) => setAddr("home", "line1", v)}
                      />
                    </FormField>
                  )}
                </div>
              </div>
            </SectionCard>

            <SectionCard title="Emergency Contacts" icon={Phone}>
              <div className="space-y-2.5">
                {contacts.length > 0 || pendingContacts.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                    {contacts.map((c) => (
                      <div
                        key={c.id}
                        className="p-2.5 rounded-lg border border-border bg-muted/40 flex items-center justify-between"
                      >
                        <div className="min-w-0 pr-2">
                          <p className="text-xs font-bold text-foreground truncate">
                            {c.name || "Unnamed"} ({c.relation || "Contact"})
                          </p>
                          <p className="text-[11px] text-muted-foreground truncate">
                            {c.phone || c.mobile || "No telephone"}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await get(
                                `${base}/hrm/employee-contacts/${c.id}`,
                                token,
                                "DELETE",
                              );
                              setContacts((prev) =>
                                prev.filter((x) => x.id !== c.id),
                              );
                              mutate();
                              toast.success("Contact removed.");
                            } catch (err) {
                              toast.error(err.message || "Failed to remove.");
                            }
                          }}
                          className="text-rose-600 hover:text-rose-700 p-1 rounded transition-colors shrink-0"
                          title="Remove contact"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    ))}
                    {pendingContacts.map((c, i) => (
                      <div
                        key={`pending-${c.name || "contact"}-${i}`}
                        className="p-2.5 rounded-lg border border-dashed border-emerald-500/40 bg-emerald-500/10 flex items-center justify-between"
                      >
                        <div className="min-w-0 pr-2">
                          <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400 truncate">
                            {c.name} ({c.relation})
                          </p>
                          <p className="text-[11px] text-muted-foreground truncate">
                            {c.phone || c.mobile || "No telephone"} ·
                            <span className="text-emerald-600 dark:text-emerald-400 font-bold text-[10px]">
                              Pending (save employee first)
                            </span>
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setPendingContacts((prev) =>
                              prev.filter((_, idx) => idx !== i),
                            )
                          }
                          className="text-rose-600 hover:text-rose-700 p-1 rounded transition-colors shrink-0"
                          title="Remove pending contact"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] text-muted-foreground italic">
                    No emergency contacts added yet.
                  </p>
                )}

                <AddContactForm
                  employeeId={eid}
                  base={base}
                  token={token}
                  onAdded={() => mutate()}
                  onPendingAdded={(c) =>
                    setPendingContacts((prev) => [...prev, c])
                  }
                />
              </div>
            </SectionCard>
          </div>
        )}

        {/* ── Tab 1: Organization & Contract ── */}
        {tab === 1 && (
          <div className="space-y-3.5">
            <SectionCard title="Employment & Placement" icon={Briefcase}>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-x-3.5 gap-y-3.5">
                <FormField label="Date of Joining" required>
                  <FormInput
                    type="date"
                    value={emp.join_date}
                    onChange={(v) => E("join_date", v)}
                  />
                </FormField>

                <FormField label="Department">
                  <FormSelect
                    value={emp.department_id}
                    onChange={(v) => E("department_id", v)}
                    placeholder="Select department"
                    options={arr(deptData).map((d) => ({ v: d.id, l: d.name }))}
                  />
                </FormField>

                <FormField label="Designation">
                  <FormSelect
                    value={emp.designation_id}
                    onChange={(v) => {
                      E("designation_id", v);
                      const sel = arr(desigData).find((d) => d.id === v);
                      if (sel) E("designation", sel.title || sel.name);
                    }}
                    placeholder="Select designation"
                    options={arr(desigData).map((d) => ({
                      v: d.id,
                      l: d.title || d.name,
                    }))}
                  />
                </FormField>

                <FormField label="Employment Type">
                  <FormSelect
                    value={emp.employment_type}
                    onChange={(v) => E("employment_type", v)}
                    options={[
                      { v: "full-time", l: "Full Time" },
                      { v: "part-time", l: "Part Time" },
                      { v: "contract", l: "Contract" },
                      { v: "intern", l: "Intern" },
                    ]}
                  />
                </FormField>

                <FormField label="Work Shift / Roster">
                  <FormSelect
                    value={emp.work_shift_id}
                    onChange={(v) => E("work_shift_id", v)}
                    placeholder="Select Work Shift..."
                    options={arr(shiftsData).map((s) => ({
                      v: s.id,
                      l: `${s.name} (${s.start_time?.slice(0, 5)} - ${s.end_time?.slice(0, 5)})`,
                    }))}
                  />
                </FormField>

                <FormField label="Work Site / Location">
                  <FormInput
                    value={contract.site}
                    placeholder="e.g. Headquarters"
                    onChange={(v) => C("site", v)}
                  />
                </FormField>

                <FormField label="Probation Status">
                  <FormSelect
                    value={contract.probation}
                    onChange={(v) => C("probation", v)}
                    options={[
                      { v: "3 months", l: "3 Months" },
                      { v: "6 months", l: "6 Months" },
                      { v: "Confirmed", l: "Confirmed" },
                    ]}
                  />
                </FormField>

                <div className="md:col-span-3">
                  <FormField label="Reporting Manager">
                    <div className="flex flex-col sm:flex-row gap-2">
                      <div className="flex-1">
                        <FormSelect
                          value={contract.report_to}
                          disabled={contract.report_to_self}
                          onChange={(v) => C("report_to", v)}
                          placeholder="Select manager"
                          options={arr(empData)
                            .filter((x) => x.id !== id)
                            .map((x) => ({
                              v: x.id,
                              l: `${x.name || x.first_name || ""} (${x.designation || "Staff"})`,
                            }))}
                        />
                      </div>
                      <div className="flex items-center px-2 py-1 rounded-lg bg-muted border border-border shrink-0">
                        <FormCheckbox
                          checked={contract.report_to_self}
                          onChange={(val) => C("report_to_self", val)}
                          label="Reports to self"
                        />
                      </div>
                    </div>
                  </FormField>
                </div>
              </div>
            </SectionCard>

            {/* ── System Access & Branch ── */}
            <SectionCard title="System Access & Branch Assignment" icon={ShieldCheck}>
              <div className="space-y-4">
                {/* Clean Toggle Card for System Access */}
                <div className="p-3.5 rounded-xl border border-border bg-muted/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <label className="flex items-center gap-2.5 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={grantLogin}
                        onChange={(e) => {
                          const val = e.target.checked;
                          setGrantLogin(val);
                          if (!val) setPassword("");
                        }}
                        className="size-4.5 rounded border-input text-emerald-600 focus:ring-emerald-500/20 cursor-pointer accent-emerald-600 shrink-0"
                      />
                      <span className="text-xs sm:text-sm font-bold text-foreground">
                        Grant System Login Access
                      </span>
                    </label>
                    <p className="text-[11px] text-muted-foreground mt-0.5 sm:ml-7">
                      Create an ERP user account to allow this employee to sign in to the web and mobile portals.
                    </p>
                  </div>

                  {grantLogin && (
                    <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-full border border-emerald-500/20 shrink-0 self-start sm:self-center">
                      Login Enabled
                    </span>
                  )}
                </div>

                {/* Conditional Login Credentials */}
                {grantLogin && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 p-3.5 rounded-xl border border-emerald-500/20 bg-emerald-500/5">
                    <FormField label="Initial Password" required>
                      <FormInput
                        type="password"
                        value={password}
                        placeholder="Min 8 characters"
                        onChange={(v) => setPassword(v)}
                      />
                    </FormField>

                    <div className="space-y-1.5 pt-1">
                      <div className="flex items-center justify-between">
                        <label className="text-[11px] font-semibold text-foreground">
                          Assigned System Roles <span className="text-rose-500 font-bold">*</span>
                        </label>
                        <span className="text-[10px] text-muted-foreground">
                          Click to toggle roles
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-1.5 p-2 rounded-lg border border-input bg-background min-h-[46px]">
                        {(Array.isArray(rolesData) && rolesData.length > 0
                          ? rolesData
                          : [
                              { id: "admin", name: "Administrator" },
                              { id: "manager", name: "Manager" },
                              { id: "staff", name: "Staff" },
                              { id: "accountant", name: "Accountant" },
                            ]
                        ).map((r) => {
                          const isSelected = roleIds.includes(r.id);
                          return (
                            <button
                              key={r.id}
                              type="button"
                              onClick={() => {
                                setRoleIds((prev) =>
                                  isSelected
                                    ? prev.filter((id) => id !== r.id)
                                    : [...prev, r.id],
                                );
                              }}
                              className={cn(
                                "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer border select-none",
                                isSelected
                                  ? "bg-emerald-600 text-white border-emerald-600 shadow-xs shadow-emerald-600/30"
                                  : "bg-muted/60 text-muted-foreground border-border hover:bg-muted hover:text-foreground",
                              )}
                            >
                              <span
                                className={cn(
                                  "size-1.5 rounded-full",
                                  isSelected ? "bg-white" : "bg-muted-foreground",
                                )}
                              />
                              <span>{r.name}</span>
                              {isSelected && <Check className="size-3 ml-0.5" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {/* Branch Selection */}
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3.5">
                  <FormField label="Primary Branch">
                    {Array.isArray(branchesData) && branchesData.length > 0 ? (
                      <FormSelect
                        value={branchId}
                        onChange={(v) => setBranchId(v)}
                        placeholder="Select Primary Branch"
                        options={branchesData.map((b) => ({
                          v: b.id,
                          l: b.name + (b.city ? ` (${b.city})` : ""),
                        }))}
                      />
                    ) : (
                      <FormInput
                        value={branchId}
                        placeholder="Primary branch (optional)"
                        onChange={(v) => setBranchId(v)}
                      />
                    )}
                  </FormField>
                </div>
              </div>
            </SectionCard>

            <SectionCard title="Contract Agreement" icon={FileText}>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-x-3.5 gap-y-3.5">
                <FormField label="Contract Number">
                  <FormInput
                    value={contract.contract_no}
                    placeholder="e.g. CNT-2026-0042"
                    onChange={(v) => C("contract_no", v)}
                  />
                </FormField>

                <FormField label="Contract Type">
                  <FormSelect
                    value={contract.contract_type}
                    onChange={(v) => C("contract_type", v)}
                    options={[
                      { v: "Fixed", l: "Fixed Term" },
                      { v: "Unlimited", l: "Unlimited" },
                      { v: "Project", l: "Project Based" },
                    ]}
                  />
                </FormField>

                <FormField label="Contract From Date">
                  <FormInput
                    type="date"
                    value={contract.contract_from}
                    onChange={(v) => C("contract_from", v)}
                  />
                </FormField>

                <FormField label="Contract To Date">
                  <FormInput
                    type="date"
                    value={contract.contract_to}
                    onChange={(v) => C("contract_to", v)}
                  />
                </FormField>

                <FormField label="Renewal Notification">
                  <FormInput
                    type="date"
                    value={contract.notification_date}
                    onChange={(v) => C("notification_date", v)}
                  />
                </FormField>

                <FormField label="Purchase Order (PO)">
                  <FormInput
                    value={contract.purchase_order_no}
                    placeholder="PO number"
                    onChange={(v) => C("purchase_order_no", v)}
                  />
                </FormField>

                <div className="md:col-span-2">
                  <DocumentInput
                    label="Contract Document Link"
                    value={contract.contract_file_url}
                    onChange={(v) => C("contract_file_url", v)}
                  />
                </div>
              </div>
            </SectionCard>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <SectionCard title="Company Facilities" icon={Building2}>
                <div className="grid grid-cols-2 gap-x-3.5 gap-y-3.5">
                  <FormField label="Accommodation">
                    <FormInput
                      value={contract.accommodation}
                      placeholder="e.g. Provided, Self"
                      onChange={(v) => C("accommodation", v)}
                    />
                  </FormField>
                  <FormField label="Effective Date">
                    <FormInput
                      type="date"
                      value={contract.accommodation_effective}
                      onChange={(v) => C("accommodation_effective", v)}
                    />
                  </FormField>
                  <FormField label="Vehicle">
                    <FormInput
                      value={contract.vehicle}
                      placeholder="e.g. Fleet Sedan"
                      onChange={(v) => C("vehicle", v)}
                    />
                  </FormField>
                  <FormField label="Effective Date">
                    <FormInput
                      type="date"
                      value={contract.vehicle_effective}
                      onChange={(v) => C("vehicle_effective", v)}
                    />
                  </FormField>
                </div>
              </SectionCard>

              <SectionCard title="Job Description" icon={FileText}>
                <div className="space-y-2">
                  <FormField label="Job Description">
                    <FormTextarea
                      value={contract.job_description}
                      placeholder="Role responsibilities..."
                      rows={2}
                      onChange={(v) => C("job_description", v)}
                    />
                  </FormField>
                </div>
              </SectionCard>
            </div>
          </div>
        )}

        {/* ── Tab 2: Payroll & Compensation ── */}
        {tab === 2 && (
          <div className="space-y-3.5">
            <SectionCard
              title="Salary Calculation & Processing Setup"
              icon={Wallet}
            >
              <div className="space-y-3">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-x-3.5 gap-y-3.5">
                  <FormField label="Basic Salary (Base Rate)" required>
                    <FormInput
                      type="number"
                      value={emp.basic_salary}
                      placeholder="0.00"
                      onChange={(v) => E("basic_salary", v)}
                    />
                  </FormField>

                  <FormField label="Payment Currency">
                    <FormSelect
                      value={contract.pay_currency || "LKR"}
                      onChange={(v) => C("pay_currency", v)}
                      options={[
                        { v: "LKR", l: "LKR — Sri Lankan Rupee" },
                        { v: "USD", l: "USD — US Dollar" },
                        { v: "GBP", l: "GBP — British Pound" },
                        { v: "EUR", l: "EUR — Euro" },
                      ]}
                    />
                  </FormField>

                  <FormField label="Process Mode">
                    <FormSelect
                      value={contract.pay_process_mode || "Salary"}
                      onChange={(v) => C("pay_process_mode", v)}
                      options={[
                        { v: "Salary", l: "Salary" },
                        { v: "Wages", l: "Wages" },
                      ]}
                    />
                  </FormField>

                  <FormField label="Calculation Period">
                    <FormSelect
                      value={contract.pay_calc_period || "Thirty Days"}
                      onChange={(v) => C("pay_calc_period", v)}
                      options={[
                        { v: "Thirty Days", l: "30 Days" },
                        { v: "Calendar Month", l: "Calendar Month" },
                      ]}
                    />
                  </FormField>
                </div>

                {/* Intuitive Pay Mode Choice Cards */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[11px] font-semibold text-foreground">
                      Pay Frequency & Accrual Model
                    </span>
                    <span className="text-[10px] text-muted-foreground">
                      Select how salary and wages are computed
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      {
                        key: "Monthly",
                        label: "Monthly Fixed",
                        desc: "Standard recurring monthly salary",
                        icon: Calendar,
                      },
                      {
                        key: "Days",
                        label: "Days Worked",
                        desc: "Calculated per day attended",
                        icon: CalendarDays,
                      },
                      {
                        key: "Hours",
                        label: "Hours Worked",
                        desc: "Timesheet & hourly rate",
                        icon: Clock,
                      },
                      {
                        key: "Percentage",
                        label: "Percentage",
                        desc: "Commission / revenue cut",
                        icon: Percent,
                      },
                    ].map((m) => {
                      const current = contract.pay_mode || "Monthly";
                      const isSel = current === m.key;
                      const Icon = m.icon;
                      return (
                        <button
                          key={m.key}
                          type="button"
                          onClick={() => C("pay_mode", m.key)}
                          className={cn(
                            "relative flex flex-col items-start p-2.5 rounded-lg border text-left transition-all cursor-pointer group",
                            isSel
                              ? "bg-emerald-500/10 border-emerald-500 text-foreground shadow-xs"
                              : "bg-muted/40 border-border text-foreground/80 hover:border-input hover:text-foreground",
                          )}
                        >
                          <div className="flex items-center justify-between w-full mb-1">
                            <div
                              className={cn(
                                "size-6 rounded-md flex items-center justify-center transition-colors",
                                isSel
                                  ? "bg-emerald-600 text-white"
                                  : "bg-muted text-muted-foreground group-hover:text-foreground",
                              )}
                            >
                              <Icon className="size-3.5" />
                            </div>
                            <div
                              className={cn(
                                "size-3.5 rounded-full border flex items-center justify-center transition-colors",
                                isSel
                                  ? "border-emerald-500 bg-emerald-500"
                                  : "border-input",
                              )}
                            >
                              {isSel && (
                                <div className="size-1.5 rounded-full bg-white" />
                              )}
                            </div>
                          </div>
                          <span className="text-xs font-bold leading-tight">
                            {m.label}
                          </span>
                          <span className="text-[10px] text-muted-foreground mt-0.5 line-clamp-1">
                            {m.desc}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-x-3.5 gap-y-3.5">
                  <FormField label="Deduction Basis">
                    <FormSelect
                      value={contract.pay_deduction_basis || "Month(s)"}
                      onChange={(v) => C("pay_deduction_basis", v)}
                      options={[
                        { v: "Month(s)", l: "Month(s)" },
                        { v: "Day(s)", l: "Day(s)" },
                      ]}
                    />
                  </FormField>

                  <FormField label="Disbursement Method">
                    <FormSelect
                      value={contract.pay_method || "Bank"}
                      onChange={(v) => C("pay_method", v)}
                      options={[
                        { v: "Bank", l: "Bank Transfer" },
                        { v: "Cash", l: "Cash" },
                        { v: "Cheque", l: "Cheque" },
                      ]}
                    />
                  </FormField>

                  <FormField label="Effective Date">
                    <FormInput
                      type="date"
                      value={contract.pay_effective}
                      onChange={(v) => C("pay_effective", v)}
                    />
                  </FormField>

                  <FormField label="Salary Structure">
                    <FormInput
                      value={contract.pay_structure}
                      placeholder="e.g. Standard Executive"
                      onChange={(v) => C("pay_structure", v)}
                    />
                  </FormField>
                </div>
              </div>
            </SectionCard>

            <SectionCard title="Work Shift & Working Hours" icon={Clock}>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-x-3.5 gap-y-3.5">
                <FormField label="In Time">
                  <FormInput
                    type="time"
                    value={contract.pay_in_time}
                    onChange={(v) => C("pay_in_time", v)}
                  />
                </FormField>
                <FormField label="Out Time">
                  <FormInput
                    type="time"
                    value={contract.pay_out_time}
                    onChange={(v) => C("pay_out_time", v)}
                  />
                </FormField>
                <FormField label="Normal Hours">
                  <FormInput
                    type="number"
                    value={contract.pay_normal_hours || "8"}
                    placeholder="8"
                    onChange={(v) => C("pay_normal_hours", v)}
                  />
                </FormField>
                <FormField label="Break Hours">
                  <FormInput
                    type="number"
                    value={contract.pay_break_hours || "1"}
                    placeholder="1"
                    onChange={(v) => C("pay_break_hours", v)}
                  />
                </FormField>
              </div>
            </SectionCard>

            <SectionCard
              title="Banking & Statutory Identifiers"
              icon={CreditCard}
            >
              <div className="grid grid-cols-1 md:grid-cols-3 gap-x-3.5 gap-y-3.5">
                <FormField label="Bank Account / IBAN">
                  <FormInput
                    value={emp.bank_account}
                    placeholder="IBAN or account number"
                    onChange={(v) => E("bank_account", v)}
                  />
                </FormField>
                <FormField label="EPF Number">
                  <FormInput
                    value={emp.epf_no}
                    placeholder="EPF identifier"
                    onChange={(v) => E("epf_no", v)}
                  />
                </FormField>
                <FormField label="ETF Number">
                  <FormInput
                    value={emp.etf_no}
                    placeholder="ETF identifier"
                    onChange={(v) => E("etf_no", v)}
                  />
                </FormField>
              </div>

              <div className="mt-3 p-2.5 rounded-lg bg-muted/50 border border-border flex items-start gap-2">
                <Sparkles className="size-4 text-emerald-500 shrink-0 mt-0.5" />
                <div className="text-[11px] text-muted-foreground">
                  <strong className="text-foreground">
                    Salary Components:
                  </strong>{" "}
                  Earnings & deductions are configured under{" "}
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                    Payroll → Salary Components
                  </span>
                  .
                </div>
              </div>
            </SectionCard>
          </div>
        )}
      </div>

      {/* ── Compact Sticky Bottom Bar ── */}
      <div className="sticky bottom-0 bg-card/95 backdrop-blur-md border-t border-border py-2.5 px-4 z-10 shadow-lg mt-auto">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {tab > 0 ? (
              <button
                type="button"
                onClick={() => {
                  setTab(tab - 1);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className="h-8.5 px-3 rounded-lg border border-border hover:bg-muted text-foreground text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer"
              >
                <ArrowLeft className="size-3" />
                <span>Previous</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleClose}
                className="h-8.5 px-3 rounded-lg border border-border hover:bg-muted text-foreground text-xs font-semibold transition-colors cursor-pointer"
              >
                Discard
              </button>
            )}

            <span className="text-[11px] text-muted-foreground hidden sm:inline-block ml-1">
              Step {tab + 1} of {TABS.length}: {TABS[tab].label}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => saveAll(false)}
              className="h-8.5 px-3.5 rounded-lg border border-input bg-background hover:bg-muted text-foreground text-xs font-semibold shadow-xs disabled:opacity-50 transition-all cursor-pointer"
            >
              {saving ? "Saving..." : "Draft"}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => saveAll(true)}
              className="h-8.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs disabled:opacity-50 transition-all flex items-center gap-1.5 cursor-pointer"
            >
              {saving ? (
                <div className="size-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <Check className="size-3" />
              )}
              <span>
                {tab === TABS.length - 1 ? "Save & Finish" : "Save & Continue"}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── Compact Add Contact Component ── */

function AddContactForm({ employeeId, base, token, onAdded, onPendingAdded }) {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({
    name: "",
    relation: "",
    phone: "",
    mobile: "",
    address: "",
  });
  const [adding, setAdding] = useState(false);

  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));

  const submit = async () => {
    if (!f.name?.trim()) {
      toast.error("Contact name is required");
      return;
    }

    const contact = {
      name: f.name.trim(),
      relation: f.relation || "",
      phone: f.phone || "",
      mobile: f.mobile || "",
      address: f.address || "",
      kind: "emergency",
    };

    if (!employeeId) {
      // Optimistic: store locally until employee exists
      onPendingAdded(contact);
      setF({ name: "", relation: "", phone: "", mobile: "", address: "" });
      setOpen(false);
      toast.success("Contact added (will sync on save).");
      return;
    }

    setAdding(true);
    try {
      await get(
        `${base}/hrm/employees/${employeeId}/contacts`,
        token,
        "POST",
        contact,
      );
      setF({ name: "", relation: "", phone: "", mobile: "", address: "" });
      setOpen(false);
      onAdded();
      toast.success("Emergency contact saved.");
    } catch (err) {
      toast.error(err.message || "Failed to add emergency contact.");
    } finally {
      setAdding(false);
    }
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="h-8 px-3 rounded-lg border border-dashed border-emerald-500/50 hover:border-emerald-500 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer"
      >
        <Plus className="size-3.5" />
        <span>Add Emergency Contact</span>
      </button>
    );
  }

  return (
    <div className="p-3.5 rounded-xl border border-border bg-muted/40 space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
          <Phone className="size-3.5 text-emerald-600" />
          <span>New Emergency Contact</span>
        </span>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="text-xs text-muted-foreground hover:text-foreground cursor-pointer"
        >
          Cancel
        </button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
        <FormField label="Full Name" required>
          <FormInput
            value={f.name}
            placeholder="e.g. Jane Doe"
            onChange={(v) => set("name", v)}
          />
        </FormField>
        <FormField label="Relationship">
          <FormInput
            value={f.relation}
            placeholder="e.g. Spouse"
            onChange={(v) => set("relation", v)}
          />
        </FormField>
        <FormField label="Phone Number">
          <FormInput
            value={f.phone}
            placeholder="Phone number"
            onChange={(v) => set("phone", v)}
          />
        </FormField>
        <FormField label="Mobile Number">
          <FormInput
            value={f.mobile}
            placeholder="Mobile number"
            onChange={(v) => set("mobile", v)}
          />
        </FormField>
      </div>

      <div className="flex justify-end gap-2 pt-1">
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="h-7.5 px-3 rounded-lg border border-input text-xs font-semibold text-foreground hover:bg-muted transition-colors cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={adding}
          onClick={submit}
          className="h-7.5 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-50 flex items-center gap-1 transition-colors cursor-pointer"
        >
          {adding ? "Saving..." : "Add"}
        </button>
      </div>
    </div>
  );
}
