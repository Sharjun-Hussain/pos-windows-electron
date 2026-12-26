"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import { 
  CalendarClock, 
  Check, 
  GripVertical, 
  Inbox, 
  Pencil, 
  Phone, 
  Plus, 
  Users, 
  Video, 
  Search, 
  MapPin, 
  MessageSquare,
  Clock,
  Globe,
  Sparkles,
  Trash2,
  CheckCircle2
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Btn, Modal, TextField, Toggle } from "./ui";

const API = process.env.NEXT_PUBLIC_API_BASE_URL;

const ICONS = {
  call: Phone,
  email: Inbox,
  meeting: Users,
  task: Check,
  video: Video,
  visit: MapPin,
  chat: MessageSquare,
  default: CalendarClock,
};

const COLOR_PALETTE = [
  { name: "Sky", hex: "#0ea5e9" },
  { name: "Emerald", hex: "#10b981" },
  { name: "Amber", hex: "#f59e0b" },
  { name: "Purple", hex: "#8b5cf6" },
  { name: "Rose", hex: "#ef4444" },
  { name: "Indigo", hex: "#6366f1" },
  { name: "Teal", hex: "#14b8a6" },
  { name: "Pink", hex: "#ec4899" },
];

const DEFAULT_TYPES = [
  { id: "t1", key: "call", name: "Call", color: "#0ea5e9", enabled: true },
  { id: "t2", key: "email", name: "Email", color: "#f59e0b", enabled: true },
  { id: "t3", key: "meeting", name: "Meeting", color: "#10b981", enabled: true },
  { id: "t4", key: "task", name: "Task", color: "#8b5cf6", enabled: true },
  { id: "t5", key: "video", name: "Video call", color: "#ef4444", enabled: false },
];

const DURATIONS = ["15 min", "30 min", "45 min", "60 min", "90 min"];
const REMINDERS = [
  "On time",
  "5 min before",
  "15 min before",
  "1 hour before",
  "1 day before",
];
const TIMEZONE_MODES = [
  "Convert to viewer timezone",
  "Show absolute UTC time",
  "Follow organizer timezone",
];

export default function ActivitySettings() {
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
  const [types, setTypes] = useState(DEFAULT_TYPES);
  const [scheduling, setScheduling] = useState({
    duration: "60 min",
    reminder: "15 min before",
  });
  const [timezoneMode, setTimezoneMode] = useState(TIMEZONE_MODES[0]);
  const [calStatus, setCalStatus] = useState({ google: null, microsoft: null });
  const [searchQuery, setSearchQuery] = useState("");
  const [saving, setSaving] = useState(false);

  // Drag and drop state
  const [draggingIdx, setDraggingIdx] = useState(null);
  const [dropAtIdx, setDropAtIdx] = useState(null);

  // Modal State
  const [modal, setModal] = useState(false);
  const [editingType, setEditingType] = useState(null);
  const [typeName, setTypeName] = useState("");
  const [typeColor, setTypeColor] = useState(COLOR_PALETTE[0].hex);

  const load = useCallback(async () => {
    if (!authed) return;
    setLoading(true);
    try {
      const [cfgRes, calRes] = await Promise.all([
        fetch(`${API}/crm/settings`, { headers: api }),
        fetch(`${API}/crm/calendar/status`, { headers: api }),
      ]);
      const [cfg, cal] = await Promise.all([
        cfgRes.json().catch(() => ({})),
        calRes.json().catch(() => ({})),
      ]);
      if (!cfgRes.ok) throw new Error(cfg.message || "Failed to load settings");
      const c = cfg?.data || {};
      if (Array.isArray(c.activityTypes) && c.activityTypes.length > 0)
        setTypes(c.activityTypes);
      if (c.scheduling) setScheduling((s) => ({ ...s, ...c.scheduling }));
      if (c.timezoneMode) setTimezoneMode(c.timezoneMode);
      if (calRes.ok) {
        setCalStatus({
          google: cal.data?.google || null,
          microsoft: cal.data?.microsoft || null,
        });
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [api, authed]);

  useEffect(() => {
    load();
  }, [load]);

  const saveConfig = async (patch, success) => {
    setSaving(true);
    try {
      const res = await fetch(`${API}/crm/settings`, {
        method: "POST",
        headers: api,
        body: JSON.stringify(patch),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.status !== "success")
        throw new Error(data.message || "Failed to save");
      const c = data.data || {};
      if (c.activityTypes) setTypes(c.activityTypes);
      if (c.scheduling) setScheduling((s) => ({ ...s, ...c.scheduling }));
      if (c.timezoneMode) setTimezoneMode(c.timezoneMode);
      if (success) toast.success(success);
      return c;
    } catch (err) {
      toast.error(err.message);
      return null;
    } finally {
      setSaving(false);
    }
  };

  const moveType = async (from, to) => {
    if (from === to) return;
    const next = [...types];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    await saveConfig({ activityTypes: next }, "Activity type order saved");
  };

  const dragHandlers = (idx) => ({
    draggable: !searchQuery.trim(),
    onDragStart: (e) => {
      if (searchQuery.trim()) {
        e.preventDefault();
        return;
      }
      e.dataTransfer.effectAllowed = "move";
      try {
        e.dataTransfer.setData("text/plain", String(idx));
      } catch {}
      setDraggingIdx(idx);
    },
    onDragOver: (e) => {
      if (draggingIdx === null || draggingIdx === idx) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      if (dropAtIdx !== idx) setDropAtIdx(idx);
    },
    onDragLeave: () => {
      setDropAtIdx((cur) => (cur === idx ? null : cur));
    },
    onDrop: (e) => {
      e.preventDefault();
      if (draggingIdx !== null && draggingIdx !== idx) {
        moveType(draggingIdx, idx);
      }
      setDraggingIdx(null);
      setDropAtIdx(null);
    },
    onDragEnd: () => {
      setDraggingIdx(null);
      setDropAtIdx(null);
    },
  });

  const openTypeModal = (type) => {
    setEditingType(type || null);
    setTypeName(type?.name || "");
    setTypeColor(type?.color || COLOR_PALETTE[types.length % COLOR_PALETTE.length].hex);
    setModal(true);
  };

  const saveType = async () => {
    if (!typeName.trim()) return toast.error("Type name is required");
    let next;
    if (editingType) {
      next = types.map((t) =>
        t.id === editingType.id
          ? { ...t, name: typeName.trim(), color: typeColor }
          : t
      );
    } else {
      if (
        types.some(
          (t) => t.name.toLowerCase() === typeName.trim().toLowerCase()
        )
      )
        return toast.error("Type already exists");
      next = [
        ...types,
        {
          id: `t_${Date.now()}`,
          key: typeName.trim().toLowerCase().replace(/\s+/g, "_"),
          name: typeName.trim(),
          color: typeColor,
          enabled: true,
        },
      ];
    }
    const saved = await saveConfig(
      { activityTypes: next },
      editingType ? "Type updated" : "Activity type added"
    );
    if (saved) {
      setModal(false);
      setEditingType(null);
      setTypeName("");
    }
  };

  const toggleType = async (type) => {
    await saveConfig(
      {
        activityTypes: types.map((t) =>
          t.id === type.id ? { ...t, enabled: !t.enabled } : t
        ),
      },
      `${type.name} ${type.enabled ? "disabled" : "enabled"}`
    );
  };

  const deleteType = async (type) => {
    await saveConfig(
      {
        activityTypes: types.filter((t) => t.id !== type.id),
      },
      `${type.name} removed`
    );
  };

  const filteredTypes = useMemo(() => {
    if (!searchQuery.trim()) return types;
    const q = searchQuery.toLowerCase();
    return types.filter((t) => t.name.toLowerCase().includes(q));
  }, [types, searchQuery]);

  const activeCount = useMemo(() => types.filter((t) => t.enabled).length, [types]);

  if (loading) {
    return (
      <div className="w-full py-16 flex flex-col items-center justify-center gap-3 text-slate-400">
        <div className="size-8 rounded-full border-2 border-emerald-500 border-t-transparent animate-spin" />
        <p className="text-xs font-semibold">Loading Activity Configuration…</p>
      </div>
    );
  }

  return (
    <div className="w-full space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-500 pb-12">
      
      {/* KPI Header Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Total Activity Types", value: types.length, icon: CalendarClock, iconCls: "bg-emerald-500/10 border-emerald-500/20 text-emerald-600" },
          { label: "Active Types", value: activeCount, sub: `(${types.length - activeCount} disabled)`, icon: CheckCircle2, iconCls: "bg-emerald-500/10 border-emerald-500/20 text-emerald-600" },
          { label: "Default Duration", value: scheduling.duration || "60 min", icon: Clock, iconCls: "bg-amber-500/10 border-amber-500/20 text-amber-600" },
          { label: "Google / Outlook Sync", value: calStatus.google ? "Connected" : calStatus.microsoft ? "Connected" : "Not Active", icon: Globe, iconCls: "bg-sky-500/10 border-sky-500/20 text-sky-600" },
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
            placeholder="Search activity types by name..."
            className="w-full pl-10 pr-4 py-2 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700/60 rounded-xl text-xs font-medium outline-none focus:border-emerald-500 transition-colors text-slate-900 dark:text-white"
          />
        </div>
        <Btn
          variant="outline"
          className="!px-4 !py-2 !text-xs font-semibold shrink-0"
          onClick={() => openTypeModal(null)}
        >
          <Plus className="w-3.5 h-3.5 mr-1.5" /> Add Activity Type
        </Btn>
      </div>

      {/* Main 2-Column Responsive Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* Left Column (Span 7): Activity Types */}
        <div className="lg:col-span-7 space-y-8">
          
          <div className="bg-white dark:bg-[#1a1b1e] border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
            <div className="p-6 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-emerald-500/10 text-emerald-600 rounded-xl">
                  <CalendarClock className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">Activity Types</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Configure meeting, call and task categories for your CRM</p>
                </div>
              </div>
              <Btn
                variant="outline"
                className="!px-3 !py-1.5 !text-xs font-semibold"
                onClick={() => openTypeModal(null)}
              >
                <Plus className="w-3.5 h-3.5 mr-1" /> Add
              </Btn>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {filteredTypes.map((t, idx) => {
                const Icon = ICONS[t.key] || ICONS.default;
                return (
                  <div
                    key={t.id}
                    {...dragHandlers(idx)}
                    style={{ animationDelay: `${idx * 40}ms` }}
                    className={`px-6 py-4 flex items-center gap-4 hover:bg-slate-50/50 dark:hover:bg-slate-900/30 transition-colors group animate-in fade-in slide-in-from-left-2 fill-mode-both duration-300 ${
                      draggingIdx === idx ? "opacity-40" : ""
                    } ${
                      dropAtIdx === idx && draggingIdx !== idx
                        ? "ring-1 ring-inset ring-emerald-500 bg-emerald-50/50 dark:bg-emerald-500/5"
                        : ""
                    }`}
                  >
                    <GripVertical
                      title={searchQuery ? "Clear search to reorder" : "Drag to reorder"}
                      className="w-4 h-4 text-slate-300 dark:text-slate-600 shrink-0 cursor-grab active:cursor-grabbing"
                    />
                    <span
                      className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-105"
                      style={{ backgroundColor: `${t.color || "#10b981"}1a`, color: t.color || "#10b981" }}
                    >
                      <Icon className="w-4.5 h-4.5" />
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {t.name}
                        </p>
                        <span
                          className="size-2 rounded-full shrink-0"
                          style={{ backgroundColor: t.color || "#10b981" }}
                        />
                      </div>
                      <p className="text-xs text-slate-400 dark:text-slate-500 font-medium mt-0.5">
                        {t.enabled ? (
                          <span className="text-emerald-600 dark:text-emerald-400 font-semibold">Active</span>
                        ) : (
                          <span className="text-slate-400 font-medium">Disabled</span>
                        )} · Position {idx + 1}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        aria-label={`Edit ${t.name}`}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
                        onClick={() => openTypeModal(t)}
                      >
                        <Pencil className="w-4 h-4" />
                      </button>

                      {DEFAULT_TYPES.some((dt) => dt.key === t.key) ? null : (
                        <button
                          type="button"
                          aria-label={`Delete ${t.name}`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors shrink-0"
                          onClick={() => deleteType(t)}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}

                      <Toggle
                        on={!!t.enabled}
                        onChange={() => toggleType(t)}
                        ariaLabel={`Enable ${t.name}`}
                      />
                    </div>
                  </div>
                );
              })}
              {filteredTypes.length === 0 && (
                <div className="p-8 text-center text-xs text-slate-400 font-medium">
                  No activity types match your search filter.
                </div>
              )}
            </div>
          </div>

        </div>

        {/* Right Column (Span 5): Calendar & Defaults */}
        <div className="lg:col-span-5 space-y-8">
          
          {/* Calendar Sync Quick Status Card */}
          <div className="bg-white dark:bg-[#1a1b1e] border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
            <div className="p-6 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-sky-500/10 text-sky-600 rounded-xl">
                  <Globe className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">Calendar Synchronization</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Integration status with external calendar suites</p>
                </div>
              </div>
              <Btn
                variant="outline"
                className="!px-3 !py-1.5 !text-xs font-semibold"
                onClick={() => {
                  window.location.href = "/crm/settings?tab=calendar";
                }}
              >
                Manage
              </Btn>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800/60">
              <div className="p-4 px-6 flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">Google Calendar</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                    {calStatus.google
                      ? `Connected · ${calStatus.google.email || ""}`
                      : "Not connected to Google Workspace"}
                  </p>
                </div>
                <span className={cn(
                  "px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase shrink-0",
                  calStatus.google ? "bg-emerald-100 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" : "bg-slate-100 dark:bg-slate-800 text-slate-400"
                )}>
                  {calStatus.google ? "Connected" : "Off"}
                </span>
              </div>

              <div className="p-4 px-6 flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">Outlook / Microsoft 365</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                    {calStatus.microsoft
                      ? `Connected · ${calStatus.microsoft.email || ""}`
                      : "Not connected to Microsoft Graph"}
                  </p>
                </div>
                <span className={cn(
                  "px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase shrink-0",
                  calStatus.microsoft ? "bg-sky-100 dark:bg-sky-500/10 text-sky-600 dark:text-sky-400" : "bg-slate-100 dark:bg-slate-800 text-slate-400"
                )}>
                  {calStatus.microsoft ? "Connected" : "Off"}
                </span>
              </div>
            </div>
          </div>

          {/* Scheduling Defaults Card */}
          <div className="bg-white dark:bg-[#1a1b1e] border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
            <div className="p-6 border-b border-slate-100 dark:border-slate-800/80 flex items-center gap-3">
              <div className="p-2.5 bg-amber-500/10 text-amber-600 rounded-xl">
                <Clock className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">Scheduling Defaults</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Default durations and reminders for new events</p>
              </div>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <label htmlFor="actDuration" className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1.5">
                  Default Event Duration
                </label>
                <Select
                  value={scheduling.duration || "60 min"}
                  onValueChange={(v) => saveConfig({ scheduling: { ...scheduling, duration: v } }, "Default duration updated")}
                >
                  <SelectTrigger id="actDuration" className="w-full text-xs">
                    <SelectValue placeholder="Select duration" />
                  </SelectTrigger>
                  <SelectContent>
                    {DURATIONS.map((d) => (
                      <SelectItem key={d} value={d} className="text-xs">{d}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label htmlFor="actReminder" className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1.5">
                  Default Event Reminder
                </label>
                <Select
                  value={scheduling.reminder || "15 min before"}
                  onValueChange={(v) => saveConfig({ scheduling: { ...scheduling, reminder: v } }, "Default reminder updated")}
                >
                  <SelectTrigger id="actReminder" className="w-full text-xs">
                    <SelectValue placeholder="Select reminder" />
                  </SelectTrigger>
                  <SelectContent>
                    {REMINDERS.map((r) => (
                      <SelectItem key={r} value={r} className="text-xs">{r}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          {/* Timezone Handling Card */}
          <div className="bg-white dark:bg-[#1a1b1e] border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
            <div className="p-6 border-b border-slate-100 dark:border-slate-800/80 flex items-center gap-3">
              <div className="p-2.5 bg-emerald-500/10 text-emerald-600 rounded-xl">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">Timezone Interpretation</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">How due dates display for cross-region teams</p>
              </div>
            </div>

            <div className="p-6 flex flex-col gap-2.5">
              {TIMEZONE_MODES.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => saveConfig({ timezoneMode: m }, "Timezone mode updated")}
                  className={cn(
                    "w-full text-left p-3 rounded-xl border text-xs font-semibold transition-all flex items-center justify-between",
                    timezoneMode === m
                      ? "bg-emerald-50/60 dark:bg-emerald-500/10 border-emerald-500/40 text-emerald-800 dark:text-emerald-300 shadow-2xs"
                      : "bg-slate-50/50 dark:bg-slate-900/40 border-slate-200/60 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700"
                  )}
                >
                  <span>{m}</span>
                  {timezoneMode === m && <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />}
                </button>
              ))}
            </div>
          </div>

        </div>

      </div>

      {/* Modal: Add/Edit Activity Type */}
      <Modal
        open={modal}
        onClose={() => {
          setModal(false);
          setEditingType(null);
        }}
        title={editingType ? "Edit Activity Type" : "Add Activity Type"}
        desc="Configure custom activity category and color accent."
        footer={
          <>
            <Btn
              variant="ghost"
              onClick={() => {
                setModal(false);
                setEditingType(null);
              }}
            >
              Cancel
            </Btn>
            <Btn onClick={saveType}>
              {editingType ? "Save Changes" : "Create Activity Type"}
            </Btn>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <div>
            <label htmlFor="cTypeName" className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1.5">
              Activity Type Name
            </label>
            <TextField
              id="cTypeName"
              value={typeName}
              onChange={setTypeName}
              placeholder="e.g. Site Visit or Product Demo"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-2">
              Color Accent
            </label>
            <div className="flex flex-wrap items-center gap-2">
              {COLOR_PALETTE.map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  onClick={() => setTypeColor(c.hex)}
                  className={`size-7 rounded-full transition-transform flex items-center justify-center ${
                    typeColor === c.hex ? "scale-110 ring-2 ring-offset-2 ring-emerald-500" : "hover:scale-105 opacity-80 hover:opacity-100"
                  }`}
                  style={{ backgroundColor: c.hex }}
                  title={c.name}
                >
                  {typeColor === c.hex && <CheckCircle2 className="w-4 h-4 text-white" />}
                </button>
              ))}
            </div>
          </div>
        </div>
      </Modal>

      {/* Floating Save Toast */}
      {saving && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold shadow-xl flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2">
          <div className="size-3 rounded-full border-2 border-emerald-400 border-t-transparent animate-spin" />
          Saving changes…
        </div>
      )}
    </div>
  );
}
