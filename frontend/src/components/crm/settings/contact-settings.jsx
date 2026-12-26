"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import { 
  Users, 
  Building2, 
  Plus, 
  Trash2, 
  Tag, 
  GripVertical, 
  Search, 
  Sliders,
  FolderTree,
  Hash,
  CheckCircle2
} from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Btn, Modal, TextField, Toggle } from "./ui";
import { cn } from "@/lib/utils";

const API = process.env.NEXT_PUBLIC_API_BASE_URL;

const COLOR_PALETTE = [
  { name: "Indigo", hex: "#6366f1" },
  { name: "Emerald", hex: "#10b981" },
  { name: "Amber", hex: "#f59e0b" },
  { name: "Rose", hex: "#ef4444" },
  { name: "Sky", hex: "#0ea5e9" },
  { name: "Purple", hex: "#8b5cf6" },
  { name: "Pink", hex: "#ec4899" },
  { name: "Teal", hex: "#14b8a6" },
];

export default function ContactSettings() {
  const { data: session, status: authStatus } = useSession();
  const api = useMemo(
    () => ({
      Authorization: `Bearer ${session?.accessToken}`,
      "Content-Type": "application/json",
    }),
    [session?.accessToken]
  );
  const authed = authStatus === "authenticated" && !!session?.accessToken;

  const [loading, setLoading] = useState(true);
  const [pFields, setPFields] = useState([]);
  const [oFields, setOFields] = useState([]);
  const [labels, setLabels] = useState([]);
  const [orgTypes, setOrgTypes] = useState([]);
  const [defaults, setDefaults] = useState({});
  const [counts, setCounts] = useState({ people: null, orgs: null });
  const [saving, setSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const [dragging, setDragging] = useState(null);
  const [dropAt, setDropAt] = useState(null);

  const searching = searchQuery.trim().length > 0;

  const moveField = async (target, from, to) => {
    if (from === to) return;
    const key = target === "person" ? "personFields" : "orgFields";
    const list = target === "person" ? pFields : oFields;
    const next = [...list];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    await saveConfig({ [key]: next }, "Field order saved");
  };

  // Native HTML5 drag handles (no extra deps). Reordering is disabled while
  // a search filter is active because visible indexes stop matching reality.
  const dragHandlers = (target, idx) => ({
    draggable: !searching,
    onDragStart: (e) => {
      if (searching) {
        e.preventDefault();
        return;
      }
      e.dataTransfer.effectAllowed = "move";
      try {
        e.dataTransfer.setData("text/plain", String(idx));
      } catch {}
      setDragging({ target, index: idx });
    },
    onDragOver: (e) => {
      if (!dragging || dragging.target !== target || dragging.index === idx)
        return;
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      if (dropAt !== idx) setDropAt(idx);
    },
    onDragLeave: () => {
      setDropAt((cur) => (cur === idx ? null : cur));
    },
    onDrop: (e) => {
      e.preventDefault();
      if (dragging && dragging.target === target && dragging.index !== idx) {
        moveField(target, dragging.index, idx);
      }
      setDragging(null);
      setDropAt(null);
    },
    onDragEnd: () => {
      setDragging(null);
      setDropAt(null);
    },
  });

  const [fieldType, setFieldType] = useState("person");
  const [fieldModal, setFieldModal] = useState(false);
  const [fieldName, setFieldName] = useState("");
  const [fieldKind, setFieldKind] = useState("Text");
  const [labelName, setLabelName] = useState("");
  const [labelColor, setLabelColor] = useState(COLOR_PALETTE[0].hex);
  const [labelModal, setLabelModal] = useState(false);
  const [orgModal, setOrgModal] = useState(false);
  const [orgName, setOrgName] = useState("");

  const load = useCallback(async () => {
    if (!authed) return;
    setLoading(true);
    try {
      const [cfgRes, peopleRes, orgsRes] = await Promise.all([
        fetch(`${API}/crm/settings`, { headers: api }),
        fetch(`${API}/crm/contacts?count_only=1`, { headers: api }),
        fetch(`${API}/crm/companies?count_only=1`, { headers: api }),
      ]);
      const [cfg, people, orgs] = await Promise.all([
        cfgRes.json().catch(() => ({})),
        peopleRes.json().catch(() => ({})),
        orgsRes.json().catch(() => ({})),
      ]);
      if (!cfgRes.ok) throw new Error(cfg.message || "Failed to load settings");
      const c = cfg?.data || {};
      setPFields(c.personFields || []);
      setOFields(c.orgFields || []);
      setLabels(c.personLabels || []);
      setOrgTypes(c.orgTypes || []);
      setDefaults(c.contactDefaults || {});
      setCounts({
        people: peopleRes.ok ? (people?.data?.count ?? null) : null,
        orgs: orgsRes.ok ? (orgs?.data?.count ?? null) : null,
      });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [api, authed]);

  useEffect(() => {
    load();
  }, [load]);

  const saveConfig = async (patch, successMessage) => {
    setSaving(true);
    try {
      const res = await fetch(`${API}/crm/settings`, {
        method: "POST",
        headers: api,
        body: JSON.stringify(patch),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.status !== "success")
        throw new Error(data.message || "Failed to save settings");
      const c = data.data || {};
      if (c.personFields) setPFields(c.personFields);
      if (c.orgFields) setOFields(c.orgFields);
      if (c.personLabels) setLabels(c.personLabels);
      if (c.orgTypes) setOrgTypes(c.orgTypes);
      if (c.contactDefaults) setDefaults(c.contactDefaults);
      if (successMessage) toast.success(successMessage);
      return c;
    } catch (err) {
      toast.error(err.message);
      return null;
    } finally {
      setSaving(false);
    }
  };

  const addField = async () => {
    if (!fieldName.trim()) return;
    const entry = {
      id: `${fieldType === "person" ? "pf" : "of"}_${Date.now()}`,
      name: fieldName.trim(),
      type: fieldKind,
      builtin: false,
    };
    const key = fieldType === "person" ? "personFields" : "orgFields";
    const list = fieldType === "person" ? pFields : oFields;
    const saved = await saveConfig({ [key]: [...list, entry] }, "Custom field created");
    if (saved) {
      setFieldName("");
      setFieldModal(false);
    }
  };

  const deleteField = async (target, field) => {
    if (field.builtin) return;
    const key = target === "person" ? "personFields" : "orgFields";
    const list = target === "person" ? pFields : oFields;
    await saveConfig(
      { [key]: list.filter((x) => x.id !== field.id) },
      "Field deleted"
    );
  };

  const addLabel = async () => {
    if (!labelName.trim()) return;
    if (
      labels.some(
        (l) => l.name.toLowerCase() === labelName.trim().toLowerCase()
      )
    )
      return toast.error("Label name already exists");
    
    const saved = await saveConfig(
      {
        personLabels: [
          ...labels,
          {
            name: labelName.trim(),
            color: labelColor || COLOR_PALETTE[labels.length % COLOR_PALETTE.length].hex,
          },
        ],
      },
      "Label created"
    );
    if (saved) {
      setLabelName("");
      setLabelModal(false);
    }
  };

  const deleteLabel = async (name) => {
    await saveConfig(
      { personLabels: labels.filter((l) => l.name !== name) },
      "Label deleted"
    );
  };

  const addOrgType = async () => {
    if (!orgName.trim()) return;
    if (orgTypes.includes(orgName.trim()))
      return toast.error("Organization type already exists");
    const saved = await saveConfig(
      { orgTypes: [...orgTypes, orgName.trim()] },
      "Organization type added"
    );
    if (saved) {
      setOrgName("");
      setOrgModal(false);
    }
  };

  const deleteOrgType = async (name) => {
    await saveConfig(
      { orgTypes: orgTypes.filter((x) => x !== name) },
      "Organization type removed"
    );
  };

  const filteredPersonFields = useMemo(() => {
    if (!searchQuery.trim()) return pFields;
    const q = searchQuery.toLowerCase();
    return pFields.filter((f) => f.name.toLowerCase().includes(q) || f.type.toLowerCase().includes(q));
  }, [pFields, searchQuery]);

  const filteredOrgFields = useMemo(() => {
    if (!searchQuery.trim()) return oFields;
    const q = searchQuery.toLowerCase();
    return oFields.filter((f) => f.name.toLowerCase().includes(q) || f.type.toLowerCase().includes(q));
  }, [oFields, searchQuery]);

  if (loading) {
    return (
      <div className="w-full py-16 flex flex-col items-center justify-center gap-3 text-slate-400">
        <div className="size-8 rounded-full border-2 border-emerald-500 border-t-transparent animate-spin" />
        <p className="text-xs font-semibold">Loading Contact Configuration…</p>
      </div>
    );
  }

  return (
    <div className="w-full space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-500 pb-12">
      {/* Vibrant KPI Top Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "People Contacts", value: counts.people === null ? "—" : counts.people.toLocaleString(), icon: Users, iconCls: "bg-emerald-500/10 border-emerald-500/20 text-emerald-600" },
          { label: "Organizations", value: counts.orgs === null ? "—" : counts.orgs.toLocaleString(), icon: Building2, iconCls: "bg-emerald-500/10 border-emerald-500/20 text-emerald-600" },
          { label: "Person Fields", value: pFields.length, sub: `(${pFields.filter(f => !f.builtin).length} custom)`, icon: Hash, iconCls: "bg-amber-500/10 border-amber-500/20 text-amber-600" },
          { label: "Active Labels", value: labels.length, sub: "tags", icon: Tag, iconCls: "bg-rose-500/10 border-rose-500/20 text-rose-600" },
        ].map((card, idx) => (
          <div
            key={card.label}
            className="p-5 bg-white dark:bg-[#1a1b1e] border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs flex items-center justify-between transition-all duration-300 animate-in fade-in slide-in-from-bottom-2 fill-mode-both hover:shadow-md"
            style={{ animationDelay: `${idx * 60}ms` }}
          >
            <div>
              <p className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 uppercase">{card.label}</p>
              <p className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums mt-1">
                {card.value} {card.sub && <span className="text-xs font-medium text-slate-400">{card.sub}</span>}
              </p>
            </div>
            <div className={cn("p-3 border rounded-xl shrink-0", card.iconCls)}>
              <card.icon className="w-5 h-5" />
            </div>
          </div>
        ))}
      </div>

      {/* Toolbar / Search Header */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 p-4 bg-white dark:bg-[#1a1b1e] border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search custom fields by name or data type..."
            className="w-full pl-10 pr-4 py-2 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700/60 rounded-xl text-xs font-medium outline-none focus:border-emerald-500 transition-colors text-slate-900 dark:text-white"
          />
        </div>
        <div className="flex items-center gap-2">
          <Btn
            variant="outline"
            className="!px-3.5 !py-2 !text-xs font-semibold"
            onClick={() => {
              setFieldType("person");
              setFieldModal(true);
            }}
          >
            <Plus className="w-3.5 h-3.5 mr-1.5" /> Person Field
          </Btn>
          <Btn
            variant="outline"
            className="!px-3.5 !py-2 !text-xs font-semibold"
            onClick={() => {
              setFieldType("org");
              setFieldModal(true);
            }}
          >
            <Plus className="w-3.5 h-3.5 mr-1.5" /> Org Field
          </Btn>
        </div>
      </div>

      {/* Main 2-Column Responsive Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* Left Column (Span 7): Fields Management */}
        <div className="lg:col-span-7 space-y-8">
          
          {/* Person Fields Card */}
          <div className="bg-white dark:bg-[#1a1b1e] border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
            <div className="p-6 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-emerald-500/10 text-emerald-600 rounded-xl">
                  <Users className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">Person Record Fields</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Form fields shown on individual contact profiles</p>
                </div>
              </div>
              <Btn
                variant="outline"
                className="!px-3 !py-1.5 !text-xs font-semibold"
                onClick={() => {
                  setFieldType("person");
                  setFieldModal(true);
                }}
              >
                <Plus className="w-3.5 h-3.5 mr-1" /> Add
              </Btn>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {filteredPersonFields.map((f, idx) => (
                <div
                  key={f.id}
                  {...dragHandlers("person", idx)}
                  style={{ animationDelay: `${idx * 30}ms` }}
                  className={`px-6 py-3.5 flex items-center gap-3.5 hover:bg-slate-50/50 dark:hover:bg-slate-900/30 transition-colors group animate-in fade-in slide-in-from-left-2 fill-mode-both duration-300 ${
                    dragging?.target === "person" && dragging.index === idx
                      ? "opacity-40"
                      : ""
                  } ${
                    dropAt === idx &&
                    dragging?.target === "person" &&
                    dragging.index !== idx
                      ? "ring-1 ring-inset ring-emerald-500 bg-emerald-50/50 dark:bg-emerald-500/5"
                      : ""
                  }`}
                >
                  <GripVertical
                    title={
                      searching
                        ? "Clear search to reorder"
                        : "Drag to reorder"
                    }
                    className="w-4 h-4 text-slate-300 dark:text-slate-600 shrink-0 cursor-grab active:cursor-grabbing"
                  />
                  <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 flex items-center justify-center text-[11px] font-bold uppercase shrink-0">
                    {String(f.type || "?").slice(0, 2)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[13px] font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {f.name}
                    </p>
                    <p className="text-[11px] text-slate-400 dark:text-slate-500 font-medium">
                      Type: <span className="text-slate-600 dark:text-slate-400 font-semibold">{f.type}</span>
                    </p>
                  </div>
                  {f.builtin ? (
                    <span className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 text-[10px] font-semibold uppercase shrink-0">
                      Built-in
                    </span>
                  ) : (
                    <button
                      type="button"
                      aria-label={`Delete ${f.name}`}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors shrink-0"
                      onClick={() => deleteField("person", f)}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
              {filteredPersonFields.length === 0 && (
                <div className="p-8 text-center text-xs text-slate-400 font-medium">
                  No person fields match your search filter.
                </div>
              )}
            </div>
          </div>

          {/* Organization Fields Card */}
          <div className="bg-white dark:bg-[#1a1b1e] border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
            <div className="p-6 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-emerald-500/10 text-emerald-600 rounded-xl">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">Organization Record Fields</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Fields displayed on company and business entity profiles</p>
                </div>
              </div>
              <Btn
                variant="outline"
                className="!px-3 !py-1.5 !text-xs font-semibold"
                onClick={() => {
                  setFieldType("org");
                  setFieldModal(true);
                }}
              >
                <Plus className="w-3.5 h-3.5 mr-1" /> Add
              </Btn>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {filteredOrgFields.map((f, idx) => (
                <div
                  key={f.id}
                  {...dragHandlers("org", idx)}
                  style={{ animationDelay: `${idx * 30}ms` }}
                  className={`px-6 py-3.5 flex items-center gap-3.5 hover:bg-slate-50/50 dark:hover:bg-slate-900/30 transition-colors group animate-in fade-in slide-in-from-left-2 fill-mode-both duration-300 ${
                    dragging?.target === "org" && dragging.index === idx
                      ? "opacity-40"
                      : ""
                  } ${
                    dropAt === idx &&
                    dragging?.target === "org" &&
                    dragging.index !== idx
                      ? "ring-1 ring-inset ring-emerald-500 bg-emerald-50/50 dark:bg-emerald-500/5"
                      : ""
                  }`}
                >
                  <GripVertical
                    title={
                      searching
                        ? "Clear search to reorder"
                        : "Drag to reorder"
                    }
                    className="w-4 h-4 text-slate-300 dark:text-slate-600 shrink-0 cursor-grab active:cursor-grabbing"
                  />
                  <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 flex items-center justify-center text-[11px] font-bold uppercase shrink-0">
                    {String(f.type || "?").slice(0, 2)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[13px] font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {f.name}
                    </p>
                    <p className="text-[11px] text-slate-400 dark:text-slate-500 font-medium">
                      Type: <span className="text-slate-600 dark:text-slate-400 font-semibold">{f.type}</span>
                    </p>
                  </div>
                  {f.builtin ? (
                    <span className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 text-[10px] font-semibold uppercase shrink-0">
                      Built-in
                    </span>
                  ) : (
                    <button
                      type="button"
                      aria-label={`Delete ${f.name}`}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors shrink-0"
                      onClick={() => deleteField("org", f)}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
              {filteredOrgFields.length === 0 && (
                <div className="p-8 text-center text-xs text-slate-400 font-medium">
                  No organization fields match your search filter.
                </div>
              )}
            </div>
          </div>

        </div>

        {/* Right Column (Span 5): Labels, Types & Defaults */}
        <div className="lg:col-span-5 space-y-8">
          
          {/* Person Labels Card */}
          <div className="bg-white dark:bg-[#1a1b1e] border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
            <div className="p-6 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-rose-500/10 text-rose-600 rounded-xl">
                  <Tag className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">Person Labels</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Categorization badges for filtering people</p>
                </div>
              </div>
              <Btn variant="outline" className="!px-3 !py-1.5 !text-xs font-semibold" onClick={() => setLabelModal(true)}>
                <Plus className="w-3.5 h-3.5 mr-1" /> Add Label
              </Btn>
            </div>

            <div className="p-6 flex flex-wrap gap-2.5">
              {labels.map((l, idx) => (
                <span
                  key={l.name}
                  style={{ backgroundColor: l.color || "#6366f1", animationDelay: `${idx * 40}ms` }}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold text-white shadow-xs transition-all duration-300 hover:scale-105 animate-in fade-in zoom-in-95 fill-mode-both"
                >
                  <Tag className="w-3.5 h-3.5" />
                  {l.name}
                  <button
                    type="button"
                    aria-label={`Delete label ${l.name}`}
                    className="ml-1 text-white/70 hover:text-white transition-colors"
                    onClick={() => deleteLabel(l.name)}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </span>
              ))}
              {labels.length === 0 && (
                <p className="text-xs text-slate-400 font-medium">No contact labels configured yet.</p>
              )}
            </div>
          </div>

          {/* Organization Types Card */}
          <div className="bg-white dark:bg-[#1a1b1e] border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
            <div className="p-6 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-amber-500/10 text-amber-600 rounded-xl">
                  <FolderTree className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">Organization Types</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Business entity classification categories</p>
                </div>
              </div>
              <Btn variant="outline" className="!px-3 !py-1.5 !text-xs font-semibold" onClick={() => setOrgModal(true)}>
                <Plus className="w-3.5 h-3.5 mr-1" /> Add Type
              </Btn>
            </div>

            <div className="p-6 flex flex-wrap gap-2.5">
              {orgTypes.map((t, idx) => (
                <span
                  key={t}
                  style={{ animationDelay: `${idx * 40}ms` }}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200/50 dark:border-slate-700/50 transition-all duration-300 hover:scale-105 animate-in fade-in zoom-in-95 fill-mode-both"
                >
                  {t}
                  <button
                    type="button"
                    aria-label={`Delete type ${t}`}
                    className="text-slate-400 hover:text-rose-500 transition-colors"
                    onClick={() => deleteOrgType(t)}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </span>
              ))}
              {orgTypes.length === 0 && (
                <p className="text-xs text-slate-400 font-medium">No organization types configured yet.</p>
              )}
            </div>
          </div>

          {/* Contact Automation Defaults Card */}
          <div className="bg-white dark:bg-[#1a1b1e] border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
            <div className="p-6 border-b border-slate-100 dark:border-slate-800/80 flex items-center gap-3">
              <div className="p-2.5 bg-sky-500/10 text-sky-600 rounded-xl">
                <Sliders className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">Contact Behaviors & Defaults</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Automated pipeline and contact data handling</p>
              </div>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800/60 p-2">
              {/* Row 1: Auto-merge */}
              <div className="p-4 flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">Auto-suggest Duplicate Merges</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                    Suggest merging existing people records when matching email addresses are detected.
                  </p>
                </div>
                <Toggle
                  on={defaults.autoMerge !== false}
                  onChange={(v) => saveConfig({ contactDefaults: { ...defaults, autoMerge: v } }, "Defaults updated")}
                  ariaLabel="Auto-merge duplicates"
                />
              </div>

              {/* Row 2: Location guessing */}
              <div className="p-4 flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">Auto-fill Location & Country Code</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                    Infer geographic region and country from phone number dial codes.
                  </p>
                </div>
                <Toggle
                  on={defaults.autoFillLocation !== false}
                  onChange={(v) => saveConfig({ contactDefaults: { ...defaults, autoFillLocation: v } }, "Defaults updated")}
                  ariaLabel="Auto-fill location"
                />
              </div>
            </div>
          </div>

        </div>

      </div>

      {/* Modal: Add Field with shadcn Select Dropdown */}
      <Modal
        open={fieldModal}
        onClose={() => setFieldModal(false)}
        title={fieldType === "person" ? "Add Person Custom Field" : "Add Organization Custom Field"}
        desc="Custom fields appear automatically on contact forms and detail views."
        footer={
          <>
            <Btn variant="ghost" onClick={() => setFieldModal(false)}>
              Cancel
            </Btn>
            <Btn onClick={addField}>Create Field</Btn>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <div>
            <label htmlFor="cFieldName" className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1.5">
              Field Display Name
            </label>
            <TextField
              id="cFieldName"
              value={fieldName}
              onChange={setFieldName}
              placeholder={fieldType === "person" ? "e.g. Payment terms or Passport ID" : "e.g. VAT / Tax Registration Number"}
            />
          </div>
          <div>
            <label htmlFor="cFieldKind" className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1.5">
              Data Type
            </label>
            <Select value={fieldKind} onValueChange={setFieldKind}>
              <SelectTrigger id="cFieldKind" className="w-full text-xs">
                <SelectValue placeholder="Select type" />
              </SelectTrigger>
              <SelectContent>
                {["Text", "Large text", "Number", "Date", "Dropdown (enum)", "Phone", "Money", "Multiple values"].map((k) => (
                  <SelectItem key={k} value={k} className="text-xs">{k}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </Modal>

      {/* Modal: Add Label */}
      <Modal
        open={labelModal}
        onClose={() => setLabelModal(false)}
        title="Create Person Label"
        desc="Choose a label name and custom accent color."
        footer={
          <>
            <Btn variant="ghost" onClick={() => setLabelModal(false)}>
              Cancel
            </Btn>
            <Btn onClick={addLabel}>Create Label</Btn>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <div>
            <label htmlFor="cLabelName" className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1.5">
              Label Name
            </label>
            <TextField
              id="cLabelName"
              value={labelName}
              onChange={setLabelName}
              placeholder="e.g. VIP Client or Wholesale"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-2">
              Color Palette Accent
            </label>
            <div className="flex flex-wrap items-center gap-2">
              {COLOR_PALETTE.map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  onClick={() => setLabelColor(c.hex)}
                  className={`size-7 rounded-full transition-transform flex items-center justify-center ${
                    labelColor === c.hex ? "scale-110 ring-2 ring-offset-2 ring-emerald-500" : "hover:scale-105 opacity-80 hover:opacity-100"
                  }`}
                  style={{ backgroundColor: c.hex }}
                  title={c.name}
                >
                  {labelColor === c.hex && <CheckCircle2 className="w-4 h-4 text-white" />}
                </button>
              ))}
            </div>
          </div>
        </div>
      </Modal>

      {/* Modal: Add Org Type */}
      <Modal
        open={orgModal}
        onClose={() => setOrgModal(false)}
        title="Add Organization Type"
        desc="Categorize companies for filtering and pipeline segmentation."
        footer={
          <>
            <Btn variant="ghost" onClick={() => setOrgModal(false)}>
              Cancel
            </Btn>
            <Btn onClick={addOrgType}>Create Type</Btn>
          </>
        }
      >
        <div>
          <label htmlFor="cOrgName" className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1.5">
            Organization Type Name
          </label>
          <TextField
            id="cOrgName"
            value={orgName}
            onChange={setOrgName}
            placeholder="e.g. Government, Vendor, Distributor, Enterprise"
          />
        </div>
      </Modal>

      {/* Floating Save Status Toast */}
      {saving && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold shadow-xl flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2">
          <div className="size-3 rounded-full border-2 border-emerald-400 border-t-transparent animate-spin" />
          Saving changes…
        </div>
      )}
    </div>
  );
}
