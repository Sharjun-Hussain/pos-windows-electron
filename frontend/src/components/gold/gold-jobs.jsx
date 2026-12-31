"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  Camera,
  Check,
  ChevronDown,
  Clock,
  CreditCard,
  Eye,
  Pencil,
  Plus,
  Printer,
  Search,
  SlidersHorizontal,
  Trash2,
  Upload,
  Wrench,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { usePermission } from "@/hooks/use-permission";
import { PERMISSIONS } from "@/lib/permissions";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { cn } from "@/lib/utils";
import {
  useGoldApi,
  fetchOrgList,
  today,
  printDocumentHtml,
} from "./gold-api";

const API = process.env.NEXT_PUBLIC_API_BASE_URL;

const STATUS_META = {
  received: {
    label: "Received",
    badge: "bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30",
  },
  in_progress: {
    label: "In Progress",
    badge: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
  },
  ready: {
    label: "Ready",
    badge: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30",
  },
  delivered: {
    label: "Delivered",
    badge: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  },
  cancelled: {
    label: "Cancelled",
    badge: "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30",
  },
};

const PAYMENT_METHODS = [
  { id: "cash", label: "Cash" },
  { id: "card", label: "Card" },
  { id: "bank", label: "Bank" },
  { id: "cheque", label: "Cheque" },
];

const emptyForm = (defaultTypeId = "") => ({
  job_type_id: defaultTypeId,
  customer_id: "",
  customer_name: "",
  customer_phone: "",
  item_description: "",
  weight_grams: "",
  problem_description: "",
  estimated_delivery_date: today(),
  charge_amount: "",
  advance_amount: "",
  payment_method: "cash",
  note: "",
  technician_name: "",
  technician_cost: "",
  status: "received",
});

function JobPhotoPreview({ jobId, hasPhoto, fetchBlob, className = "h-48 w-full" }) {
  const [url, setUrl] = useState(null);
  const [err, setErr] = useState(false);

  useEffect(() => {
    if (!jobId || !hasPhoto) {
      setUrl(null);
      return;
    }
    let alive = true;
    let objectUrl = null;
    fetchBlob(`/jobs/${jobId}/photo`)
      .then((blob) => {
        if (!alive) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch(() => {
        if (alive) setErr(true);
      });
    return () => {
      alive = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jobId, hasPhoto]);

  if (!hasPhoto) return null;
  if (err) {
    return (
      <div className={cn("flex items-center justify-center rounded-lg border border-dashed text-xs text-muted-foreground", className)}>
        Photo unavailable
      </div>
    );
  }
  if (!url) {
    return (
      <div className={cn("animate-pulse rounded-lg bg-muted", className)} />
    );
  }
  return (
    <img
      src={url}
      alt="Uploaded job item"
      className={cn("rounded-lg border object-cover", className)}
    />
  );
}

export default function GoldJobs() {
  const { request, fetchBlob, branchId, token, ready } = useGoldApi();
  const { hasPermission } = usePermission();
  const { formatCurrency } = useAppSettings();
  const canManage = hasPermission(PERMISSIONS.GOLD_MANAGE);

  const [jobs, setJobs] = useState([]);
  const [summary, setSummary] = useState({});
  const [jobTypes, setJobTypes] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);

  const [statusFilter, setStatusFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [search, setSearch] = useState("");

  // Create/Edit job dialog
  const [modalOpen, setModalOpen] = useState(false);
  const [editingJob, setEditingJob] = useState(null);
  const [form, setForm] = useState(emptyForm());
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [saving, setSaving] = useState(false);

  // Customer searchable combobox state
  const [custQuery, setCustQuery] = useState("");
  const [custOpen, setCustOpen] = useState(false);
  const custBoxRef = useRef(null);

  // Quick-add customer dialog
  const [newCustOpen, setNewCustOpen] = useState(false);
  const [newCust, setNewCust] = useState({ name: "", phone: "" });
  const [savingCust, setSavingCust] = useState(false);

  // Job type add / manage dialogs
  const [addTypeOpen, setAddTypeOpen] = useState(false);
  const [manageTypesOpen, setManageTypesOpen] = useState(false);
  const [newType, setNewType] = useState({ name: "", default_charge: "", default_days: "3" });
  const [savingType, setSavingType] = useState(false);

  // Detail drawer + payment modal
  const [detail, setDetail] = useState(null);
  const [payOpen, setPayOpen] = useState(false);
  const [payForm, setPayForm] = useState({
    payment_type: "settlement",
    amount: "",
    payment_method: "cash",
    reference_no: "",
    bank_name: "",
    cheque_date: "",
    notes: "",
  });
  const [savingPay, setSavingPay] = useState(false);

  const cameraRef = useRef(null);
  const uploadRef = useRef(null);

  const loadAll = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ limit: "200" });
      if (statusFilter !== "all") qs.set("status", statusFilter);
      if (typeFilter !== "all") qs.set("job_type_id", typeFilter);
      if (search.trim()) qs.set("q", search.trim());

      const [jRes, tRes] = await Promise.all([
        request(`/jobs?${qs.toString()}`),
        request("/job-types?include_inactive=true"),
      ]);
      setJobs(jRes.jobs || []);
      setSummary(jRes.summary || {});
      setJobTypes(tRes.job_types || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!ready) return;
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, statusFilter, typeFilter]);

  useEffect(() => {
    if (!token) return;
    fetchOrgList(token, "/customers?size=250").then(setCustomers);
  }, [token]);

  useEffect(() => {
    const handler = (e) => {
      if (custBoxRef.current && !custBoxRef.current.contains(e.target)) {
        setCustOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  useEffect(() => {
    return () => {
      if (photoPreview) URL.revokeObjectURL(photoPreview);
    };
  }, [photoPreview]);

  const activeJobTypes = useMemo(
    () => jobTypes.filter((t) => t.is_active),
    [jobTypes]
  );

  const filteredCustomers = useMemo(() => {
    const q = custQuery.trim().toLowerCase();
    if (!q) return customers.slice(0, 30);
    return customers
      .filter(
        (c) =>
          String(c.name || "").toLowerCase().includes(q) ||
          String(c.phone || "").toLowerCase().includes(q)
      )
      .slice(0, 30);
  }, [customers, custQuery]);

  const openNewJob = () => {
    const firstType = activeJobTypes[0]?.id || "";
    setEditingJob(null);
    setForm(emptyForm(firstType));
    setCustQuery("");
    setPhotoFile(null);
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    setPhotoPreview(null);
    setRemovePhoto(false);
    setModalOpen(true);
  };

  const openEditJob = (job) => {
    setEditingJob(job);
    setForm({
      job_type_id: job.job_type_id || "",
      customer_id: job.customer_id || "",
      customer_name: job.customer_name || "",
      customer_phone: job.customer_phone || "",
      item_description: job.item_description || "",
      weight_grams: job.weight_grams ? String(Number(job.weight_grams)) : "",
      problem_description: job.problem_description || "",
      estimated_delivery_date: job.estimated_delivery_date
        ? String(job.estimated_delivery_date).slice(0, 10)
        : "",
      charge_amount: job.charge_amount ? String(Number(job.charge_amount)) : "",
      advance_amount: job.advance_amount ? String(Number(job.advance_amount)) : "",
      payment_method: "cash",
      note: job.note || "",
      technician_name: job.technician_name || "",
      technician_cost: job.technician_cost ? String(Number(job.technician_cost)) : "",
      status: job.status || "received",
    });
    setCustQuery(
      job.customer_name
        ? `${job.customer_name}${job.customer_phone ? ` (${job.customer_phone})` : ""}`
        : ""
    );
    setPhotoFile(null);
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    setPhotoPreview(null);
    setRemovePhoto(false);
    setModalOpen(true);
  };

  const handlePhotoPicked = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!["image/jpeg", "image/jpg", "image/png", "image/webp"].includes(file.type)) {
      toast.error("Only JPG, PNG, or WebP images are allowed.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Photo must be 5 MB or smaller.");
      return;
    }
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
    setRemovePhoto(false);
  };

  const saveJob = async (e) => {
    e.preventDefault();
    if (!form.item_description.trim()) {
      toast.error("Please enter the item description.");
      return;
    }
    if (!editingJob && !branchId) {
      toast.error("Select a branch first.");
      return;
    }

    setSaving(true);
    try {
      const fd = new FormData();
      if (!editingJob) fd.append("branch_id", branchId);
      if (form.job_type_id) fd.append("job_type_id", form.job_type_id);
      fd.append("customer_id", form.customer_id || "");
      if (!form.customer_id && custQuery.trim()) {
        fd.append("customer_name", custQuery.trim());
      } else {
        fd.append("customer_name", form.customer_name || "");
      }
      fd.append("customer_phone", form.customer_phone || "");
      fd.append("item_description", form.item_description.trim());
      fd.append("weight_grams", form.weight_grams || "");
      fd.append("problem_description", form.problem_description || "");
      fd.append("estimated_delivery_date", form.estimated_delivery_date || "");
      fd.append("charge_amount", form.charge_amount || "0");
      fd.append("note", form.note || "");

      if (!editingJob) {
        fd.append("advance_amount", form.advance_amount || "0");
        fd.append("payment_method", form.payment_method || "cash");
      } else {
        fd.append("technician_name", form.technician_name || "");
        fd.append("technician_cost", form.technician_cost || "0");
        fd.append("status", form.status || "received");
        if (removePhoto) fd.append("remove_photo", "true");
      }

      if (photoFile) {
        fd.append("photo", photoFile);
      }

      const res = editingJob
        ? await request(`/jobs/${editingJob.id}`, { method: "PUT", body: fd })
        : await request("/jobs", { method: "POST", body: fd });

      toast.success(editingJob ? "Job updated" : `Job ${res.job.job_number} created`);
      setModalOpen(false);
      await loadAll();
      if (detail && detail.id === res.job.id) setDetail(res.job);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const openDetail = async (job) => {
    setDetail(job);
    try {
      const res = await request(`/jobs/${job.id}`);
      setDetail(res.job);
    } catch (_) {}
  };

  const quickStatus = async (job, status) => {
    try {
      const res = await request(`/jobs/${job.id}`, {
        method: "PUT",
        body: { status },
      });
      toast.success(`Status updated to ${STATUS_META[status]?.label || status}`);
      setDetail(res.job);
      loadAll();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const openPayDialog = (job) => {
    const due = Math.max(0, Number(job.charge_amount || 0) - Number(job.paid_amount || 0));
    setDetail(job);
    setPayForm({
      payment_type: "settlement",
      amount: due > 0 ? due.toFixed(2) : "",
      payment_method: "cash",
      reference_no: "",
      bank_name: "",
      cheque_date: "",
      notes: "",
    });
    setPayOpen(true);
  };

  const submitPayment = async (e) => {
    e.preventDefault();
    if (!detail) return;
    setSavingPay(true);
    try {
      const res = await request(`/jobs/${detail.id}/payments`, {
        method: "POST",
        body: {
          ...payForm,
          amount: Number(payForm.amount),
        },
      });
      toast.success("Payment recorded");
      setPayOpen(false);
      setDetail(res.job);
      loadAll();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingPay(false);
    }
  };

  const handleDeleteJob = async (job) => {
    if (!confirm(`Delete job ${job.job_number}?`)) return;
    try {
      await request(`/jobs/${job.id}`, { method: "DELETE" });
      toast.success("Job deleted");
      if (detail?.id === job.id) setDetail(null);
      loadAll();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const createQuickType = async (e) => {
    e.preventDefault();
    if (!newType.name.trim()) return;
    setSavingType(true);
    try {
      const res = await request("/job-types", {
        method: "POST",
        body: {
          name: newType.name.trim(),
          default_charge: Number(newType.default_charge || 0),
          default_days: Number(newType.default_days || 3),
        },
      });
      toast.success("Job type added");
      const tRes = await request("/job-types?include_inactive=true");
      setJobTypes(tRes.job_types || []);
      setForm((f) => ({ ...f, job_type_id: res.job_type.id }));
      setNewType({ name: "", default_charge: "", default_days: "3" });
      setAddTypeOpen(false);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingType(false);
    }
  };

  const toggleTypeActive = async (jt) => {
    try {
      await request(`/job-types/${jt.id}`, {
        method: "PUT",
        body: { is_active: !jt.is_active },
      });
      const tRes = await request("/job-types?include_inactive=true");
      setJobTypes(tRes.job_types || []);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const createQuickCustomer = async (e) => {
    e.preventDefault();
    if (!newCust.name.trim()) return;
    setSavingCust(true);
    try {
      const res = await fetch(`${API}/customers`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: newCust.name.trim(),
          phone: newCust.phone.trim() || undefined,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.message || "Failed to create customer");
      const created = json.data?.customer || json.data;
      if (created?.id) {
        setCustomers((prev) => [created, ...prev]);
        setForm((f) => ({
          ...f,
          customer_id: created.id,
          customer_name: created.name,
          customer_phone: created.phone || "",
        }));
        setCustQuery(`${created.name}${created.phone ? ` (${created.phone})` : ""}`);
      }
      toast.success("Customer created");
      setNewCust({ name: "", phone: "" });
      setNewCustOpen(false);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingCust(false);
    }
  };

  const printTicket = (job) => {
    const esc = (s) =>
      String(s ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    const due = Math.max(0, Number(job.charge_amount || 0) - Number(job.paid_amount || 0));
    printDocumentHtml(
      `Job Ticket ${esc(job.job_number)}`,
      `
        <h1>Job Ticket · ${esc(job.job_number)}</h1>
        <p class="meta">${esc(job.job_type_name)} &middot; ${esc(STATUS_META[job.status]?.label || job.status)}</p>
        <table>
          <tr><td>Customer</td><td class="r"><b>${esc(job.customer_name || "Walk-in")}</b> ${esc(job.customer_phone || "")}</td></tr>
          <tr><td>Item</td><td class="r">${esc(job.item_description)}</td></tr>
          ${job.weight_grams ? `<tr><td>Weight</td><td class="r">${Number(job.weight_grams).toFixed(3)} g</td></tr>` : ""}
          ${job.problem_description ? `<tr><td>Work Needed</td><td class="r">${esc(job.problem_description)}</td></tr>` : ""}
          ${job.estimated_delivery_date ? `<tr><td>Est. Delivery</td><td class="r">${esc(String(job.estimated_delivery_date).slice(0, 10))}</td></tr>` : ""}
          ${job.note ? `<tr><td>Note</td><td class="r">${esc(job.note)}</td></tr>` : ""}
        </table>
        <div class="summary">
          <div><span>Charge</span><span>${esc(formatCurrency(job.charge_amount))}</span></div>
          <div><span>Paid / Advance</span><span>${esc(formatCurrency(job.paid_amount))}</span></div>
          <div class="total"><span>Balance Due</span><span>${esc(formatCurrency(due))}</span></div>
        </div>
      `
    );
  };

  const todayStr = today();

  return (
    <div className="space-y-5 p-4 md:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600">
            <Wrench className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-semibold tracking-tight">Jobs &amp; Repairs</h1>
            <p className="text-sm text-muted-foreground">
              Track repairs, custom orders, resizing, advances and delivery dates.
            </p>
          </div>
        </div>
        {canManage && (
          <Button onClick={openNewJob} className="bg-emerald-600 hover:bg-emerald-700 text-white shrink-0">
            <Plus className="mr-1.5 h-4 w-4" />
            New job
          </Button>
        )}
      </div>
      {/* KPI summary */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6 mb-5">
        {[
          { label: "Received", value: summary.received || 0, cls: "text-slate-600 dark:text-slate-300" },
          { label: "In Progress", value: summary.in_progress || 0, cls: "text-amber-600 dark:text-amber-400" },
          { label: "Ready", value: summary.ready || 0, cls: "text-sky-600 dark:text-sky-400" },
          { label: "Delivered", value: summary.delivered || 0, cls: "text-emerald-600 dark:text-emerald-400" },
          { label: "Overdue", value: summary.overdue || 0, cls: "text-rose-600 dark:text-rose-400" },
          { label: "Balance Due", value: formatCurrency(summary.balance_due || 0), cls: "text-foreground" },
        ].map((k) => (
          <div key={k.label} className="rounded-xl border bg-card px-4 py-3">
            <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              {k.label}
            </p>
            <p className={cn("mt-1 text-lg font-semibold tabular-nums", k.cls)}>
              {k.value}
            </p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between mb-4">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: "all", label: "All" },
            { id: "received", label: "Received" },
            { id: "in_progress", label: "In Progress" },
            { id: "ready", label: "Ready" },
            { id: "delivered", label: "Delivered" },
            { id: "cancelled", label: "Cancelled" },
          ].map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setStatusFilter(s.id)}
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                statusFilter === s.id
                  ? "bg-emerald-600 text-white border-emerald-600"
                  : "bg-card text-muted-foreground hover:text-foreground"
              )}
            >
              {s.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 md:w-64">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && loadAll()}
              placeholder="Search job #, item, customer..."
              className="pl-8 h-9"
            />
          </div>
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="w-[150px] h-9">
              <SelectValue placeholder="All types" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All types</SelectItem>
              {activeJobTypes.map((jt) => (
                <SelectItem key={jt.id} value={jt.id}>
                  {jt.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {canManage && (
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="h-9 w-9 shrink-0"
              title="Manage job types"
              onClick={() => setManageTypesOpen(true)}
            >
              <SlidersHorizontal className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="rounded-xl border bg-card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/40 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">
              <th className="px-4 py-3">Job</th>
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3">Item & Work</th>
              <th className="px-4 py-3">Due</th>
              <th className="px-4 py-3 text-right">Charge</th>
              <th className="px-4 py-3 text-right">Paid</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {loading ? (
              <tr>
                <td colSpan={8} className="px-4 py-10 text-center text-muted-foreground">
                  Loading jobs...
                </td>
              </tr>
            ) : jobs.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-12 text-center text-muted-foreground">
                  No jobs found. Click &ldquo;New job&rdquo; to create one.
                </td>
              </tr>
            ) : (
              jobs.map((job) => {
                const dueDate = job.estimated_delivery_date
                  ? String(job.estimated_delivery_date).slice(0, 10)
                  : null;
                const overdue =
                  dueDate &&
                  dueDate < todayStr &&
                  job.status !== "delivered" &&
                  job.status !== "cancelled";
                const balance = Math.max(
                  0,
                  Number(job.charge_amount || 0) - Number(job.paid_amount || 0)
                );
                return (
                  <tr key={job.id} className="hover:bg-muted/30 transition-colors">
                    <td className="px-4 py-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openDetail(job)}
                        className="font-semibold text-foreground hover:text-emerald-600 text-left"
                      >
                        {job.job_number}
                      </button>
                      <div className="text-xs text-muted-foreground">{job.job_type_name}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium">{job.customer_name || "Walk-in"}</div>
                      {job.customer_phone && (
                        <div className="text-xs text-muted-foreground tabular-nums">
                          {job.customer_phone}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 max-w-[260px]">
                      <div className="font-medium truncate">
                        {job.item_description}
                        {job.weight_grams ? (
                          <span className="ml-1.5 text-xs font-normal text-muted-foreground tabular-nums">
                            ({Number(job.weight_grams).toFixed(3)}g)
                          </span>
                        ) : null}
                      </div>
                      {job.problem_description && (
                        <div className="text-xs text-muted-foreground truncate">
                          {job.problem_description}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap tabular-nums">
                      {dueDate ? (
                        <span className={cn("inline-flex items-center gap-1 text-xs", overdue && "text-rose-600 font-semibold")}>
                          {overdue && <Clock className="h-3.5 w-3.5" />}
                          {dueDate}
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums font-medium">
                      {formatCurrency(job.charge_amount)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      <div>{formatCurrency(job.paid_amount)}</div>
                      {balance > 0 && (
                        <div className="text-[11px] text-rose-600">
                          Due {formatCurrency(balance)}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <Badge variant="outline" className={cn("text-[11px]", STATUS_META[job.status]?.badge)}>
                        {STATUS_META[job.status]?.label || job.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openDetail(job)} title="View">
                          <Eye className="h-4 w-4" />
                        </Button>
                        {canManage && (
                          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEditJob(job)} title="Edit">
                            <Pencil className="h-4 w-4" />
                          </Button>
                        )}
                        {canManage && balance > 0 && job.status !== "cancelled" && (
                          <Button variant="ghost" size="icon" className="h-8 w-8 text-emerald-600" onClick={() => openPayDialog(job)} title="Collect payment">
                            <CreditCard className="h-4 w-4" />
                          </Button>
                        )}
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => printTicket(job)} title="Print ticket">
                          <Printer className="h-4 w-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* New / Edit Job Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="sm:max-w-[580px] max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold">
              {editingJob ? `Edit job ${editingJob.job_number}` : "New job"}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={saveJob} className="space-y-4 pt-1">
            {/* Row 1: Job type + Customer */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Job type</Label>
                <div className="flex items-center gap-1.5">
                  <Select
                    value={form.job_type_id}
                    onValueChange={(v) => {
                      const jt = activeJobTypes.find((t) => t.id === v);
                      setForm((f) => ({
                        ...f,
                        job_type_id: v,
                        charge_amount:
                          !f.charge_amount && jt && Number(jt.default_charge) > 0
                            ? String(Number(jt.default_charge))
                            : f.charge_amount,
                      }));
                    }}
                  >
                    <SelectTrigger className="flex-1">
                      <SelectValue placeholder="Select type" />
                    </SelectTrigger>
                    <SelectContent>
                      {activeJobTypes.map((jt) => (
                        <SelectItem key={jt.id} value={jt.id}>
                          {jt.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-10 w-10 shrink-0"
                    title="Add job type"
                    onClick={() => setAddTypeOpen(true)}
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-10 w-10 shrink-0"
                    title="Manage job types"
                    onClick={() => setManageTypesOpen(true)}
                  >
                    <SlidersHorizontal className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <div className="space-y-1.5" ref={custBoxRef}>
                <Label>Customer</Label>
                <div className="relative flex items-center gap-1.5">
                  <Input
                    value={custQuery}
                    placeholder="Search or choose..."
                    onFocus={() => setCustOpen(true)}
                    onChange={(e) => {
                      setCustQuery(e.target.value);
                      setCustOpen(true);
                      if (form.customer_id) {
                        setForm((f) => ({ ...f, customer_id: "" }));
                      }
                    }}
                    className="flex-1"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-10 w-10 shrink-0"
                    onClick={() => setCustOpen((o) => !o)}
                  >
                    <ChevronDown className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-10 w-10 shrink-0"
                    title="New customer"
                    onClick={() => setNewCustOpen(true)}
                  >
                    <Plus className="h-4 w-4" />
                  </Button>

                  {custOpen && (
                    <div className="absolute left-0 right-12 top-11 z-50 max-h-56 overflow-y-auto rounded-lg border bg-popover p-1 shadow-lg">
                      <button
                        type="button"
                        className="flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-sm hover:bg-accent"
                        onClick={() => {
                          setForm((f) => ({ ...f, customer_id: "", customer_name: "", customer_phone: "" }));
                          setCustQuery("");
                          setCustOpen(false);
                        }}
                      >
                        <span className="text-muted-foreground">Walk-in customer</span>
                        {!form.customer_id && <Check className="h-3.5 w-3.5" />}
                      </button>
                      {filteredCustomers.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          className="flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-sm hover:bg-accent"
                          onClick={() => {
                            setForm((f) => ({
                              ...f,
                              customer_id: c.id,
                              customer_name: c.name,
                              customer_phone: c.phone || "",
                            }));
                            setCustQuery(`${c.name}${c.phone ? ` (${c.phone})` : ""}`);
                            setCustOpen(false);
                          }}
                        >
                          <div className="min-w-0">
                            <div className="font-medium truncate">{c.name}</div>
                            {c.phone && <div className="text-xs text-muted-foreground">{c.phone}</div>}
                          </div>
                          {form.customer_id === c.id && <Check className="h-3.5 w-3.5 text-emerald-600 shrink-0" />}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Row 2: Item + Weight */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Item</Label>
                <Input
                  value={form.item_description}
                  onChange={(e) => setForm((f) => ({ ...f, item_description: e.target.value }))}
                  placeholder="e.g. Gold chain 22K"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>Weight (g, optional)</Label>
                <Input
                  type="number"
                  step="0.001"
                  min="0"
                  value={form.weight_grams}
                  onChange={(e) => setForm((f) => ({ ...f, weight_grams: e.target.value }))}
                  placeholder="0.000"
                />
              </div>
            </div>

            {/* Row 3: Problem + Delivery date */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Problem / work needed</Label>
                <Input
                  value={form.problem_description}
                  onChange={(e) => setForm((f) => ({ ...f, problem_description: e.target.value }))}
                  placeholder="e.g. Broken clasp"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Estimated delivery date</Label>
                <Input
                  type="date"
                  value={form.estimated_delivery_date}
                  onChange={(e) => setForm((f) => ({ ...f, estimated_delivery_date: e.target.value }))}
                />
              </div>
            </div>

            {/* Row 4: Charge + Advance */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Charge to customer</Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  value={form.charge_amount}
                  onChange={(e) => setForm((f) => ({ ...f, charge_amount: e.target.value }))}
                  placeholder="0.00"
                />
              </div>
              {!editingJob ? (
                <div className="space-y-1.5">
                  <Label>Advance received</Label>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.advance_amount}
                    onChange={(e) => setForm((f) => ({ ...f, advance_amount: e.target.value }))}
                    placeholder="0.00"
                  />
                </div>
              ) : (
                <div className="space-y-1.5">
                  <Label>Status</Label>
                  <Select value={form.status} onValueChange={(v) => setForm((f) => ({ ...f, status: v }))}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(STATUS_META).map(([k, v]) => (
                        <SelectItem key={k} value={k}>
                          {v.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>

            {/* Advance payment method when advance > 0 */}
            {!editingJob && Number(form.advance_amount) > 0 && (
              <div className="space-y-1.5">
                <Label>Advance payment method</Label>
                <div className="flex flex-wrap gap-2">
                  {PAYMENT_METHODS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, payment_method: m.id }))}
                      className={cn(
                        "rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors",
                        form.payment_method === m.id
                          ? "bg-emerald-600 text-white border-emerald-600"
                          : "bg-card text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Edit-only technician section */}
            {editingJob && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 rounded-lg border bg-muted/30 p-3">
                <div className="space-y-1.5">
                  <Label>Technician name</Label>
                  <Input
                    value={form.technician_name}
                    onChange={(e) => setForm((f) => ({ ...f, technician_name: e.target.value }))}
                    placeholder="Goldsmith / workshop"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Technician cost</Label>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.technician_cost}
                    onChange={(e) => setForm((f) => ({ ...f, technician_cost: e.target.value }))}
                    placeholder="0.00"
                  />
                </div>
              </div>
            )}

            {/* Note */}
            <div className="space-y-1.5">
              <Label>Note</Label>
              <Input
                value={form.note}
                onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))}
                placeholder="Optional internal note"
              />
            </div>

            {/* Photo */}
            <div className="space-y-2">
              <Label>Photo</Label>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={cameraRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  capture="environment"
                  className="hidden"
                  onChange={handlePhotoPicked}
                />
                <input
                  ref={uploadRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={handlePhotoPicked}
                />
                <Button type="button" variant="outline" size="sm" onClick={() => cameraRef.current?.click()}>
                  <Camera className="mr-1.5 h-4 w-4" />
                  Take photo
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={() => uploadRef.current?.click()}>
                  <Upload className="mr-1.5 h-4 w-4" />
                  Upload photo
                </Button>
                {(photoPreview || (editingJob?.photo_path && !removePhoto)) && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-rose-600"
                    onClick={() => {
                      if (photoPreview) URL.revokeObjectURL(photoPreview);
                      setPhotoFile(null);
                      setPhotoPreview(null);
                      setRemovePhoto(true);
                    }}
                  >
                    <X className="mr-1 h-4 w-4" />
                    Remove
                  </Button>
                )}
              </div>
              {photoPreview ? (
                <img src={photoPreview} alt="Preview" className="h-32 w-32 rounded-lg border object-cover" />
              ) : editingJob?.photo_path && !removePhoto ? (
                <JobPhotoPreview jobId={editingJob.id} hasPhoto fetchBlob={fetchBlob} className="h-32 w-32" />
              ) : null}
              <p className="text-xs text-muted-foreground">
                Jpg, png or webp up to 5 MB. Only staff can see job photos.
              </p>
            </div>

            {!editingJob && (
              <p className="text-xs text-muted-foreground border-t pt-3">
                Add the technician cost later, with Edit. A cash advance goes to main cash; card, bank and cheque go to this branch&apos;s own accounts.
              </p>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving} className="bg-emerald-600 hover:bg-emerald-700 text-white">
                {saving ? "Saving..." : editingJob ? "Update job" : "Save job"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Detail Sheet */}
      <Sheet open={Boolean(detail)} onOpenChange={(o) => !o && setDetail(null)}>
        <SheetContent className="sm:max-w-[460px] overflow-y-auto">
          {detail && (
            <div className="space-y-5">
              <SheetHeader>
                <SheetTitle className="flex items-center justify-between pr-6">
                  <span>{detail.job_number}</span>
                  <Badge variant="outline" className={STATUS_META[detail.status]?.badge}>
                    {STATUS_META[detail.status]?.label || detail.status}
                  </Badge>
                </SheetTitle>
                <p className="text-sm text-muted-foreground">{detail.job_type_name}</p>
              </SheetHeader>

              {detail.photo_path && (
                <JobPhotoPreview jobId={detail.id} hasPhoto fetchBlob={fetchBlob} className="h-52 w-full" />
              )}

              {/* Status quick actions */}
              {canManage && detail.status !== "cancelled" && (
                <div className="flex flex-wrap gap-1.5">
                  {["received", "in_progress", "ready", "delivered"].map((st) => (
                    <Button
                      key={st}
                      type="button"
                      size="sm"
                      variant={detail.status === st ? "default" : "outline"}
                      className={cn(detail.status === st && "bg-emerald-600 hover:bg-emerald-700 text-white")}
                      onClick={() => quickStatus(detail, st)}
                    >
                      {STATUS_META[st].label}
                    </Button>
                  ))}
                </div>
              )}

              {/* Info card */}
              <div className="rounded-xl border p-4 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Customer</span>
                  <span className="font-medium">{detail.customer_name || "Walk-in"}</span>
                </div>
                {detail.customer_phone && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Phone</span>
                    <span className="tabular-nums">{detail.customer_phone}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Item</span>
                  <span className="font-medium text-right">{detail.item_description}</span>
                </div>
                {detail.weight_grams && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Weight</span>
                    <span className="tabular-nums">{Number(detail.weight_grams).toFixed(3)} g</span>
                  </div>
                )}
                {detail.problem_description && (
                  <div className="flex justify-between gap-4">
                    <span className="text-muted-foreground shrink-0">Work needed</span>
                    <span className="text-right">{detail.problem_description}</span>
                  </div>
                )}
                {detail.estimated_delivery_date && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Est. delivery</span>
                    <span className="tabular-nums">{String(detail.estimated_delivery_date).slice(0, 10)}</span>
                  </div>
                )}
                {detail.technician_name && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Technician</span>
                    <span>{detail.technician_name}</span>
                  </div>
                )}
                {detail.note && (
                  <div className="pt-2 border-t text-xs text-muted-foreground">{detail.note}</div>
                )}
              </div>

              {/* Financial summary */}
              <div className="rounded-xl border p-4 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Charge to customer</span>
                  <span className="font-semibold tabular-nums">{formatCurrency(detail.charge_amount)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Paid / Advance</span>
                  <span className="tabular-nums text-emerald-600">{formatCurrency(detail.paid_amount)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Balance due</span>
                  <span className="font-semibold tabular-nums text-rose-600">
                    {formatCurrency(Math.max(0, Number(detail.charge_amount || 0) - Number(detail.paid_amount || 0)))}
                  </span>
                </div>
                {Number(detail.technician_cost) > 0 && (
                  <>
                    <div className="border-t pt-2 flex justify-between">
                      <span className="text-muted-foreground">Technician cost</span>
                      <span className="tabular-nums">{formatCurrency(detail.technician_cost)}</span>
                    </div>
                    <div className="flex justify-between font-medium">
                      <span className="text-muted-foreground">Margin</span>
                      <span className="tabular-nums">
                        {formatCurrency(Number(detail.charge_amount || 0) - Number(detail.technician_cost || 0))}
                      </span>
                    </div>
                  </>
                )}
              </div>

              {/* Payments */}
              {Array.isArray(detail.payments) && detail.payments.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Payment History
                  </h4>
                  <div className="rounded-xl border divide-y text-sm">
                    {detail.payments.map((p) => (
                      <div key={p.id} className="flex items-center justify-between px-3 py-2.5">
                        <div>
                          <div className="font-medium capitalize">
                            {p.payment_type} &middot; {p.payment_method}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {p.payment_date ? new Date(p.payment_date).toLocaleString() : ""}
                            {p.reference_no ? ` · Ref ${p.reference_no}` : ""}
                          </div>
                        </div>
                        <div className={cn("font-semibold tabular-nums", p.payment_type === "refund" && "text-rose-600")}>
                          {p.payment_type === "refund" ? "-" : ""}
                          {formatCurrency(p.amount)}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Actions */}
              <div className="flex flex-wrap gap-2 pt-2">
                {canManage &&
                  Number(detail.charge_amount || 0) - Number(detail.paid_amount || 0) > 0 &&
                  detail.status !== "cancelled" && (
                    <Button className="bg-emerald-600 hover:bg-emerald-700 text-white" onClick={() => openPayDialog(detail)}>
                      <CreditCard className="mr-1.5 h-4 w-4" />
                      Collect payment
                    </Button>
                  )}
                {canManage && (
                  <Button variant="outline" onClick={() => openEditJob(detail)}>
                    <Pencil className="mr-1.5 h-4 w-4" />
                    Edit
                  </Button>
                )}
                <Button variant="outline" onClick={() => printTicket(detail)}>
                  <Printer className="mr-1.5 h-4 w-4" />
                  Print
                </Button>
                {canManage && Number(detail.paid_amount || 0) === 0 && (detail.status === "received" || detail.status === "cancelled") && (
                  <Button variant="outline" className="text-rose-600" onClick={() => handleDeleteJob(detail)}>
                    <Trash2 className="mr-1.5 h-4 w-4" />
                    Delete
                  </Button>
                )}
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      {/* Collect Payment Dialog */}
      <Dialog open={payOpen} onOpenChange={setPayOpen}>
        <DialogContent className="sm:max-w-[420px]">
          <DialogHeader>
            <DialogTitle>Record payment · {detail?.job_number}</DialogTitle>
          </DialogHeader>
          <form onSubmit={submitPayment} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Amount</Label>
              <Input
                type="number"
                step="0.01"
                min="0.01"
                value={payForm.amount}
                onChange={(e) => setPayForm((f) => ({ ...f, amount: e.target.value }))}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>Method</Label>
              <div className="flex flex-wrap gap-2">
                {PAYMENT_METHODS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPayForm((f) => ({ ...f, payment_method: m.id }))}
                    className={cn(
                      "rounded-lg border px-3 py-1.5 text-xs font-medium",
                      payForm.payment_method === m.id
                        ? "bg-emerald-600 text-white border-emerald-600"
                        : "bg-card text-muted-foreground"
                    )}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>
            {payForm.payment_method === "cheque" && (
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Bank name</Label>
                  <Input
                    value={payForm.bank_name}
                    onChange={(e) => setPayForm((f) => ({ ...f, bank_name: e.target.value }))}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Cheque date</Label>
                  <Input
                    type="date"
                    value={payForm.cheque_date}
                    onChange={(e) => setPayForm((f) => ({ ...f, cheque_date: e.target.value }))}
                  />
                </div>
              </div>
            )}
            <div className="space-y-1.5">
              <Label>Reference # (optional)</Label>
              <Input
                value={payForm.reference_no}
                onChange={(e) => setPayForm((f) => ({ ...f, reference_no: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Notes (optional)</Label>
              <Textarea
                rows={2}
                value={payForm.notes}
                onChange={(e) => setPayForm((f) => ({ ...f, notes: e.target.value }))}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setPayOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={savingPay} className="bg-emerald-600 hover:bg-emerald-700 text-white">
                {savingPay ? "Saving..." : "Save payment"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Quick Add Job Type */}
      <Dialog open={addTypeOpen} onOpenChange={setAddTypeOpen}>
        <DialogContent className="sm:max-w-[380px]">
          <DialogHeader>
            <DialogTitle>Add job type</DialogTitle>
          </DialogHeader>
          <form onSubmit={createQuickType} className="space-y-3">
            <div className="space-y-1.5">
              <Label>Name</Label>
              <Input
                value={newType.name}
                onChange={(e) => setNewType((t) => ({ ...t, name: e.target.value }))}
                placeholder="e.g. Engraving"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Default charge</Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  value={newType.default_charge}
                  onChange={(e) => setNewType((t) => ({ ...t, default_charge: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Est. days</Label>
                <Input
                  type="number"
                  min="0"
                  value={newType.default_days}
                  onChange={(e) => setNewType((t) => ({ ...t, default_days: e.target.value }))}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <Button type="button" variant="outline" onClick={() => setAddTypeOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={savingType} className="bg-emerald-600 hover:bg-emerald-700 text-white">
                Save
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Manage Job Types */}
      <Dialog open={manageTypesOpen} onOpenChange={setManageTypesOpen}>
        <DialogContent className="sm:max-w-[420px]">
          <DialogHeader>
            <DialogTitle>Manage job types</DialogTitle>
          </DialogHeader>
          <div className="divide-y max-h-72 overflow-y-auto">
            {jobTypes.map((jt) => (
              <div key={jt.id} className="flex items-center justify-between py-2.5">
                <div>
                  <div className={cn("font-medium text-sm", !jt.is_active && "line-through text-muted-foreground")}>
                    {jt.name}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Default {formatCurrency(jt.default_charge || 0)} &middot; {jt.default_days || 0}d
                  </div>
                </div>
                <Button variant="outline" size="sm" onClick={() => toggleTypeActive(jt)}>
                  {jt.is_active ? "Disable" : "Enable"}
                </Button>
              </div>
            ))}
          </div>
          <div className="flex justify-between pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => { setManageTypesOpen(false); setAddTypeOpen(true); }}>
              <Plus className="mr-1 h-4 w-4" />
              Add type
            </Button>
            <Button type="button" onClick={() => setManageTypesOpen(false)}>
              Done
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Quick Add Customer */}
      <Dialog open={newCustOpen} onOpenChange={setNewCustOpen}>
        <DialogContent className="sm:max-w-[380px]">
          <DialogHeader>
            <DialogTitle>Quick add customer</DialogTitle>
          </DialogHeader>
          <form onSubmit={createQuickCustomer} className="space-y-3">
            <div className="space-y-1.5">
              <Label>Name</Label>
              <Input
                value={newCust.name}
                onChange={(e) => setNewCust((c) => ({ ...c, name: e.target.value }))}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>Phone</Label>
              <Input
                value={newCust.phone}
                onChange={(e) => setNewCust((c) => ({ ...c, phone: e.target.value.replace(/[^0-9]/g, "") }))}
                placeholder="Digits only"
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <Button type="button" variant="outline" onClick={() => setNewCustOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={savingCust} className="bg-emerald-600 hover:bg-emerald-700 text-white">
                Save customer
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
