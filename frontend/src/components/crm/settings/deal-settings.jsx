"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import {
  KanbanSquare,
  Layers,
  SlidersHorizontal,
  Tag,
  Plus,
  Trash2,
  Pencil,
  Copy,
  Star,
  GripVertical,
  Search
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Btn, Modal, TextField, Toggle } from "./ui";

const API = process.env.NEXT_PUBLIC_API_BASE_URL;

const toList = (payload) => {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.data?.data)) return payload.data.data;
  return [];
};

const STAGE_COLORS = [
  "#6366f1",
  "#8b5cf6",
  "#0ea5e9",
  "#f59e0b",
  "#10b981",
  "#ef4444",
];

const probabilityOf = (s, i) => {
  const p = Number(s?.custom_fields?.probability);
  if (Number.isFinite(p)) return p;
  return [10, 25, 50, 75, 100, 0][i % 6];
};

const isActive = (p) => p?.custom_fields?.is_active !== false;

export default function DealSettings() {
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
  const [pipelines, setPipelines] = useState([]);
  const [selectedPipeline, setSelectedPipeline] = useState("");
  const [defaultPipelineId, setDefaultPipelineId] = useState(null);
  const [fields, setFields] = useState([]);
  const [lost, setLost] = useState([]);
  const [won, setWon] = useState([]);
  const [busy, setBusy] = useState(false);
  const [searchFieldQuery, setSearchFieldQuery] = useState("");
  const [barsLoaded, setBarsLoaded] = useState(false);

  useEffect(() => {
    setBarsLoaded(false);
    const timer = setTimeout(() => setBarsLoaded(true), 50);
    return () => clearTimeout(timer);
  }, [selectedPipeline]);

  const [pipeModal, setPipeModal] = useState(false);
  const [editingPipeline, setEditingPipeline] = useState(null);
  const [pipeForm, setPipeForm] = useState({ name: "", desc: "" });
  const [stageModal, setStageModal] = useState(false);
  const [editingStage, setEditingStage] = useState(null);
  const [stageForm, setStageForm] = useState({ name: "", probability: 50 });
  const [fieldModal, setFieldModal] = useState(false);
  const [editingField, setEditingField] = useState(null);
  const [fieldForm, setFieldForm] = useState({ name: "", type: "Text" });
  const [reasonInput, setReasonInput] = useState({ lost: "", won: "" });

  const load = useCallback(async () => {
    if (!authed) return;
    setLoading(true);
    try {
      const [pRes, cRes] = await Promise.all([
        fetch(`${API}/crm/pipelines`, { headers: api }),
        fetch(`${API}/crm/settings`, { headers: api }),
      ]);
      const [pData, cData] = await Promise.all([
        pRes.json().catch(() => ({})),
        cRes.json().catch(() => ({})),
      ]);
      if (!pRes.ok)
        throw new Error(pData.message || "Failed to load pipelines");
      const list = toList(pData?.data ?? pData);
      setPipelines(list);
      if (cRes.ok) {
        const cfg = cData?.data || {};
        setDefaultPipelineId(cfg.defaultPipelineId || null);
        setFields(cfg.dealFields || []);
        setLost(cfg.lostReasons || []);
        setWon(cfg.wonReasons || []);
        if (cfg.defaultPipelineId) {
          setSelectedPipeline((cur) => cur || cfg.defaultPipelineId);
        }
      }
      if (list.length > 0) {
        setSelectedPipeline((cur) => cur || list[0].id);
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

  const saveConfig = async (patch, silent) => {
    const res = await fetch(`${API}/crm/settings`, {
      method: "POST",
      headers: api,
      body: JSON.stringify(patch),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.status !== "success")
      throw new Error(data.message || "Failed to save settings");
    const cfg = data.data || {};
    if (cfg.defaultPipelineId !== undefined)
      setDefaultPipelineId(cfg.defaultPipelineId);
    if (cfg.dealFields) setFields(cfg.dealFields);
    if (cfg.lostReasons) setLost(cfg.lostReasons);
    if (cfg.wonReasons) setWon(cfg.wonReasons);
    if (!silent) toast.success("Saved");
    return cfg;
  };

  const refreshPipeline = (updated) => {
    const pipe = updated?.data || updated;
    if (!pipe?.id) return pipe;
    setPipelines((prev) =>
      prev.some((p) => p.id === pipe.id)
        ? prev.map((p) => (p.id === pipe.id ? pipe : p))
        : [...prev, pipe]
    );
    return pipe;
  };

  const callPipeline = async (method, path, body, success) => {
    setBusy(true);
    try {
      const res = await fetch(`${API}/crm/pipelines${path}`, {
        method,
        headers: api,
        body: body ? JSON.stringify(body) : undefined,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.status !== "success")
        throw new Error(data.message || "Request failed");
      if (success) toast.success(success);
      return data.data;
    } catch (err) {
      toast.error(err.message);
      return null;
    } finally {
      setBusy(false);
    }
  };

  const openPipeModal = (pipe) => {
    setEditingPipeline(pipe || null);
    setPipeForm({ name: pipe?.name || "", desc: pipe?.description || "" });
    setPipeModal(true);
  };

  const savePipeline = async () => {
    if (!pipeForm.name.trim()) return toast.error("Pipeline name is required");
    if (editingPipeline) {
      const updated = await callPipeline(
        "PATCH",
        `/${editingPipeline.id}`,
        { name: pipeForm.name.trim(), description: pipeForm.desc },
        "Pipeline updated"
      );
      if (updated) refreshPipeline(updated);
    } else {
      const created = await callPipeline(
        "POST",
        "",
        { name: pipeForm.name.trim(), description: pipeForm.desc },
        "Pipeline created"
      );
      if (created) {
        const pipe = refreshPipeline(created);
        if (pipe?.id) setSelectedPipeline(pipe.id);
      }
    }
    setPipeModal(false);
    setEditingPipeline(null);
    setPipeForm({ name: "", desc: "" });
  };

  const duplicatePipeline = async (pipe) => {
    const created = await callPipeline(
      "POST",
      "",
      {
        name: `${pipe.name} (Copy)`,
        description: pipe.description || "",
        stages: (pipe.stages || []).map((s) => ({
          name: s.name,
          custom_fields: s.custom_fields || {},
        })),
      },
      "Pipeline duplicated"
    );
    if (created) {
      const p = created?.data || created;
      setPipelines((prev) => [...prev, p]);
    }
  };

  const deletePipeline = async (pipe) => {
    setBusy(true);
    try {
      const res = await fetch(`${API}/crm/pipelines/${pipe.id}`, {
        method: "DELETE",
        headers: api,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.status !== "success")
        throw new Error(data.message || "Delete failed");
      setPipelines((prev) => prev.filter((p) => p.id !== pipe.id));
      if (selectedPipeline === pipe.id) {
        const rest = pipelines.filter((p) => p.id !== pipe.id);
        setSelectedPipeline(rest[0]?.id || "");
      }
      if (defaultPipelineId === pipe.id) {
        try {
          await saveConfig({ defaultPipelineId: null }, true);
        } catch {}
      }
      toast.success("Pipeline deleted");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const togglePipelineActive = async (pipe) => {
    const updated = await callPipeline(
      "PATCH",
      `/${pipe.id}`,
      {
        custom_fields: {
          ...(pipe.custom_fields || {}),
          is_active: !isActive(pipe),
        },
      },
      isActive(pipe) ? "Pipeline disabled" : "Pipeline enabled"
    );
    if (updated) refreshPipeline(updated);
  };

  const setDefault = async (pipe) => {
    try {
      const next = defaultPipelineId === pipe.id ? null : pipe.id;
      await saveConfig({ defaultPipelineId: next });
    } catch {}
  };

  const activePipe =
    pipelines.find((p) => p.id === selectedPipeline) || pipelines[0];
  const stages = activePipe?.stages || [];
  const defaultPipe = pipelines.find((p) => p.id === defaultPipelineId);
  const customFieldCount = fields.filter((f) => !f.builtin).length;

  const pushStages = async (nextStages, successMsg) => {
    if (!activePipe) return;
    const updated = await callPipeline(
      "PATCH",
      `/${activePipe.id}`,
      {
        stages: nextStages.map((s) => ({
          ...(s.id ? { id: s.id } : {}),
          name: s.name,
          custom_fields: s.custom_fields || {},
        })),
      },
      successMsg
    );
    if (updated) refreshPipeline(updated);
  };

  const openStageModal = (stage, index) => {
    setEditingStage(stage ? { ...stage, index } : null);
    setStageForm({
      name: stage?.name || "",
      probability: probabilityOf(stage, index ?? stages.length),
    });
    setStageModal(true);
  };

  const saveStage = async () => {
    if (!stageForm.name.trim()) return toast.error("Stage name is required");
    const prob = Math.min(100, Math.max(0, Number(stageForm.probability) || 0));
    if (editingStage?.id) {
      await pushStages(
        stages.map((s) =>
          s.id === editingStage.id
            ? {
                ...s,
                name: stageForm.name.trim(),
                custom_fields: {
                  ...(s.custom_fields || {}),
                  probability: prob,
                },
              }
            : s
        ),
        "Stage updated"
      );
    } else {
      await pushStages(
        [
          ...stages.map((s) => ({ ...s })),
          { name: stageForm.name.trim(), custom_fields: { probability: prob } },
        ],
        "Stage added"
      );
    }
    setStageModal(false);
    setEditingStage(null);
    setStageForm({ name: "", probability: 50 });
  };

  const deleteStage = async (stage) => {
    await pushStages(
      stages.filter((s) => s.id !== stage.id),
      "Stage deleted"
    );
  };

  const openFieldModal = (field) => {
    setEditingField(field || null);
    setFieldForm({ name: field?.name || "", type: field?.type || "Text" });
    setFieldModal(true);
  };

  const saveField = async () => {
    if (!fieldForm.name.trim()) return toast.error("Field name is required");
    let next;
    if (editingField) {
      if (editingField.builtin)
        return toast.error("Built-in fields cannot be renamed");
      next = fields.map((f) =>
        f.id === editingField.id
          ? { ...f, name: fieldForm.name.trim(), type: fieldForm.type }
          : f
      );
    } else {
      next = [
        ...fields,
        {
          id: `f_${Date.now()}`,
          key: `custom_fields.${fieldForm.name.toLowerCase().replace(/\s+/g, "_")}`,
          name: fieldForm.name.trim(),
          type: fieldForm.type,
          required: false,
          builtin: false,
        },
      ];
    }
    try {
      await saveConfig({ dealFields: next });
    } catch {}
    setFieldModal(false);
    setEditingField(null);
    setFieldForm({ name: "", type: "Text" });
  };

  const deleteField = async (field) => {
    if (field.builtin) return toast.error("Built-in fields cannot be deleted");
    try {
      await saveConfig({
        dealFields: fields.filter((f) => f.id !== field.id),
      });
    } catch {}
  };

  const toggleFieldRequired = async (field) => {
    try {
      await saveConfig({
        dealFields: fields.map((f) =>
          f.id === field.id ? { ...f, required: !f.required } : f
        ),
      });
    } catch {}
  };

  const addReason = async (target) => {
    const val = reasonInput[target].trim();
    if (!val) return;
    const key = target === "lost" ? "lostReasons" : "wonReasons";
    const list = target === "lost" ? lost : won;
    if (list.includes(val)) return toast.error("Reason already exists");
    try {
      await saveConfig({ [key]: [...list, val] });
      setReasonInput((r) => ({ ...r, [target]: "" }));
    } catch {}
  };

  const removeReason = async (target, val) => {
    const key = target === "lost" ? "lostReasons" : "wonReasons";
    const list = target === "lost" ? lost : won;
    try {
      await saveConfig({ [key]: list.filter((x) => x !== val) });
    } catch {}
  };

  const filteredFields = useMemo(() => {
    if (!searchFieldQuery.trim()) return fields;
    const q = searchFieldQuery.toLowerCase();
    return fields.filter(
      (f) => f.name.toLowerCase().includes(q) || f.type.toLowerCase().includes(q)
    );
  }, [fields, searchFieldQuery]);

  if (loading) {
    return (
      <div className="w-full py-16 flex flex-col items-center justify-center gap-3 text-slate-400">
        <div className="size-8 rounded-full border-2 border-emerald-500 border-t-transparent animate-spin" />
        <p className="text-xs font-semibold">Loading Deal Pipelines & Settings…</p>
      </div>
    );
  }

  return (
    <div className="w-full space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-500 pb-12">
      
      {/* Vibrant KPI Stats Overview */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Pipelines", value: pipelines.length, sub: defaultPipe ? `Default: ${defaultPipe.name}` : "No default set", subCls: "text-emerald-600 dark:text-emerald-400 font-semibold", icon: KanbanSquare, iconCls: "bg-emerald-500/10 border-emerald-500/20 text-emerald-600" },
          { label: "Active Stages", value: stages.length, sub: `In ${activePipe?.name || "Pipeline"}`, subCls: "text-slate-500 dark:text-slate-400 font-semibold", icon: Layers, iconCls: "bg-emerald-500/10 border-emerald-500/20 text-emerald-600" },
          { label: "Custom Fields", value: customFieldCount, sub: `${fields.length} total`, subCls: "text-slate-500 dark:text-slate-400 font-medium", icon: SlidersHorizontal, iconCls: "bg-purple-500/10 border-purple-500/20 text-purple-600" },
          { label: "Outcome Reasons", value: won.length + lost.length, sub: `${won.length} Won · ${lost.length} Lost`, subCls: "text-slate-500 dark:text-slate-400 font-semibold", icon: Tag, iconCls: "bg-amber-500/10 border-amber-500/20 text-amber-600" },
        ].map((card, idx) => (
          <div
            key={card.label}
            className="p-5 bg-white dark:bg-[#1a1b1e] border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs flex items-center justify-between transition-all duration-300 animate-in fade-in slide-in-from-bottom-2 fill-mode-both hover:shadow-md"
            style={{ animationDelay: `${idx * 60}ms` }}
          >
            <div>
              <p className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 uppercase">{card.label}</p>
              <p className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums mt-1">
                {card.value}
              </p>
              <p className={cn("text-[11px] mt-1 truncate", card.subCls)}>
                {card.sub}
              </p>
            </div>
            <div className={cn("p-3 border rounded-xl shrink-0", card.iconCls)}>
              <card.icon className="w-5 h-5" />
            </div>
          </div>
        ))}
      </div>

      {/* Main 2-Column Responsive Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* Left Column (Span 7): Stages & Fields */}
        <div className="lg:col-span-7 space-y-8">
          
          {/* Active Pipeline Stage Workflow Visual Card */}
          <div className="bg-white dark:bg-[#1a1b1e] border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
            <div className="p-6 border-b border-slate-100 dark:border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-600">
                    <KanbanSquare className="w-4 h-4" />
                  </span>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                    {activePipe?.name || "Pipeline Stages"}
                  </h3>
                  {defaultPipelineId === activePipe?.id && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400 text-[10px] font-semibold uppercase">
                      Default
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-1">
                  Configure stages and win probabilities for deals in this track
                </p>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <Select value={selectedPipeline} onValueChange={setSelectedPipeline}>
                  <SelectTrigger className="w-[180px] sm:w-[200px] h-9 text-xs font-semibold shrink-0">
                    <SelectValue placeholder="Select pipeline" />
                  </SelectTrigger>
                  <SelectContent>
                    {pipelines.map((p) => (
                      <SelectItem key={p.id} value={p.id} className="text-xs font-medium">
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Btn
                  variant="outline"
                  className="!px-3.5 !py-2 !text-xs font-semibold whitespace-nowrap shrink-0 flex items-center gap-1.5"
                  onClick={() => openStageModal(null)}
                  disabled={!activePipe}
                >
                  <Plus className="w-3.5 h-3.5" /> Add Stage
                </Btn>
              </div>
            </div>

            {/* Visual Stage Progress Bar */}
            {stages.length > 0 && (
              <div className="p-6 bg-slate-50/50 dark:bg-slate-900/30 border-b border-slate-100 dark:border-slate-800/60">
                <div className="flex items-center gap-1.5 overflow-x-auto custom-scrollbar pb-2">
                  {stages.map((s, i) => (
                    <div
                      key={`${activePipe?.id}_card_${s.id || i}`}
                      className="flex-1 min-w-[110px] p-3 rounded-xl bg-white dark:bg-[#0f0f11] border border-slate-200/60 dark:border-slate-800 shadow-2xs transition-all duration-300 animate-in fade-in slide-in-from-bottom-2 fill-mode-both"
                      style={{ animationDelay: `${i * 60}ms`, animationDuration: "350ms" }}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span
                          className="size-2 rounded-full"
                          style={{ backgroundColor: STAGE_COLORS[i % STAGE_COLORS.length] }}
                        />
                        <span className="text-[10px] font-bold text-slate-400 tabular-nums">
                          {probabilityOf(s, i)}%
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                        {s.name}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Stages Detailed List */}
            <div key={`stage_list_${activePipe?.id || "none"}`} className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {stages.map((s, i) => {
                const prob = probabilityOf(s, i);
                const color = STAGE_COLORS[i % STAGE_COLORS.length];
                return (
                  <div
                    key={`${activePipe?.id}_row_${s.id || i}`}
                    className="px-6 py-4 flex items-center gap-4 hover:bg-slate-50/50 dark:hover:bg-slate-900/30 transition-colors group animate-in fade-in slide-in-from-left-2 fill-mode-both"
                    style={{ animationDelay: `${i * 70}ms`, animationDuration: "350ms" }}
                  >
                    <GripVertical className="w-4 h-4 text-slate-300 dark:text-slate-600 shrink-0 cursor-grab" />
                    <span
                      className="size-3 rounded-full shrink-0 transition-transform group-hover:scale-125"
                      style={{ backgroundColor: color }}
                    />
                    
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-1">
                        <p className="text-[13px] font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {s.name}
                        </p>
                        <span className="text-xs font-bold text-slate-600 dark:text-slate-300 tabular-nums">
                          {prob}% Win Chance
                        </span>
                      </div>
                      {/* Staggered Animated Progress Meter */}
                      <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden relative">
                        <div
                          className="h-full rounded-full transition-all duration-700 ease-out"
                          style={{
                            width: barsLoaded ? `${prob}%` : "0%",
                            backgroundColor: color,
                            transitionDelay: `${i * 120 + 80}ms`,
                            boxShadow: barsLoaded && prob > 0 ? `0 0 10px ${color}66` : "none"
                          }}
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        title="Edit stage"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        onClick={() => openStageModal(s, i)}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Delete stage"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors"
                        onClick={() => deleteStage(s)}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}

              {stages.length === 0 && (
                <div className="p-8 text-center text-xs text-slate-400 font-medium">
                  No stages created for this pipeline yet. Click "+ Add Stage" to begin.
                </div>
              )}
            </div>
          </div>

          {/* Deal Custom Fields Card */}
          <div className="bg-white dark:bg-[#1a1b1e] border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
            <div className="p-6 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-purple-500/10 text-purple-600 rounded-xl">
                  <SlidersHorizontal className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">Deal Record Fields</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Configure standard and custom fields shown on deal forms</p>
                </div>
              </div>
              <Btn
                variant="outline"
                className="!px-3 !py-1.5 !text-xs font-semibold"
                onClick={() => openFieldModal(null)}
              >
                <Plus className="w-3.5 h-3.5 mr-1" /> Add Custom Field
              </Btn>
            </div>

            {/* Search Filter for Fields */}
            <div className="p-4 bg-slate-50/50 dark:bg-slate-900/30 border-b border-slate-100 dark:border-slate-800/60">
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchFieldQuery}
                  onChange={(e) => setSearchFieldQuery(e.target.value)}
                  placeholder="Filter deal fields by name or type..."
                  className="w-full pl-10 pr-4 py-2 bg-white dark:bg-[#0f0f11] border border-slate-200 dark:border-slate-700/60 rounded-xl text-xs font-medium outline-none focus:border-emerald-500 text-slate-900 dark:text-white"
                />
              </div>
            </div>

            {/* Field Rows */}
            <div className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {filteredFields.map((f, i) => (
                <div
                  key={f.id}
                  className="px-6 py-4 flex items-center gap-4 hover:bg-slate-50/50 dark:hover:bg-slate-900/30 transition-colors group animate-in fade-in slide-in-from-left-2 fill-mode-both"
                  style={{ animationDelay: `${i * 35}ms`, animationDuration: "300ms" }}
                >
                  <GripVertical className="w-4 h-4 text-slate-300 dark:text-slate-600 shrink-0 cursor-grab" />
                  
                  <div
                    className={cn(
                      "w-8 h-8 rounded-xl flex items-center justify-center shrink-0 text-[11px] font-bold uppercase",
                      f.builtin
                        ? "bg-slate-100 dark:bg-slate-800 text-slate-500"
                        : "bg-purple-100 dark:bg-purple-500/20 text-purple-600 dark:text-purple-400"
                    )}
                  >
                    {String(f.type || "?").slice(0, 2)}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[13px] font-semibold text-slate-900 dark:text-slate-100 truncate">{f.name}</span>
                      {f.required && (
                        <span className="px-2 py-0.5 rounded bg-rose-100 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 text-[9.5px] font-bold uppercase">
                          Required
                        </span>
                      )}
                      {!f.builtin && (
                        <span className="px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[9.5px] font-bold uppercase">
                          Custom
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-400 dark:text-slate-500 font-medium">
                      Type: <span className="text-slate-600 dark:text-slate-400 font-semibold">{f.type}</span>
                    </p>
                  </div>

                  {!f.builtin && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        title="Edit field"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        onClick={() => openFieldModal(f)}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Delete field"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors"
                        onClick={() => deleteField(f)}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[11px] font-semibold text-slate-400 hidden sm:inline">Mandatory</span>
                    <Toggle
                      on={!!f.required}
                      onChange={() => toggleFieldRequired(f)}
                      ariaLabel={`Required: ${f.name}`}
                    />
                  </div>
                </div>
              ))}

              {filteredFields.length === 0 && (
                <div className="p-8 text-center text-xs text-slate-400 font-medium">
                  No deal fields found matching search filter.
                </div>
              )}
            </div>
          </div>

        </div>

        {/* Right Column (Span 5): Pipelines List & Outcome Reasons */}
        <div className="lg:col-span-5 space-y-8">
          
          {/* Pipelines List & Settings Card */}
          <div className="bg-white dark:bg-[#1a1b1e] border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
            <div className="p-6 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-emerald-500/10 text-emerald-600 rounded-xl">
                  <KanbanSquare className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">Pipelines List</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Manage all active sales tracks</p>
                </div>
              </div>
              <Btn variant="outline" className="!px-3 !py-1.5 !text-xs font-semibold" onClick={() => openPipeModal(null)}>
                <Plus className="w-3.5 h-3.5 mr-1" /> New Pipeline
              </Btn>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {pipelines.map((p) => {
                const active = isActive(p);
                const isSelected = selectedPipeline === p.id;
                return (
                  <div
                    key={p.id}
                    className={cn(
                      "p-4 flex items-center gap-3 transition-colors",
                      isSelected && "bg-emerald-50/40 dark:bg-emerald-500/5"
                    )}
                  >
                    <GripVertical className="w-4 h-4 text-slate-300 dark:text-slate-600 shrink-0 cursor-grab" />
                    
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedPipeline(p.id)}
                          className={cn(
                            "text-xs font-semibold text-left truncate transition-colors",
                            isSelected
                              ? "text-emerald-700 dark:text-emerald-400 font-bold"
                              : "text-slate-900 dark:text-slate-100 hover:text-emerald-600"
                          )}
                        >
                          {p.name}
                        </button>
                        {defaultPipelineId === p.id && (
                          <span className="px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400 text-[9.5px] font-bold uppercase">
                            Default
                          </span>
                        )}
                        {!active && (
                          <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-400 text-[9.5px] font-bold uppercase">
                            Disabled
                          </span>
                        )}
                      </div>
                      {p.description && (
                        <p className="text-[11px] text-slate-400 truncate mt-0.5">{p.description}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        title={defaultPipelineId === p.id ? "Remove default" : "Set as default"}
                        className={cn(
                          "p-1.5 rounded-lg transition-colors",
                          defaultPipelineId === p.id
                            ? "text-amber-500 bg-amber-50 dark:bg-amber-500/10"
                            : "text-slate-400 hover:text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-500/10"
                        )}
                        onClick={() => setDefault(p)}
                      >
                        <Star className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Duplicate"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                        onClick={() => duplicatePipeline(p)}
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Rename"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                        onClick={() => openPipeModal(p)}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Delete"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                        onClick={() => deletePipeline(p)}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Win & Loss Reasons Card */}
          <div className="bg-white dark:bg-[#1a1b1e] border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
            <div className="p-6 border-b border-slate-100 dark:border-slate-800/80 flex items-center gap-3">
              <div className="p-2.5 bg-amber-500/10 text-amber-600 rounded-xl">
                <Tag className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">Win & Loss Reasons</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Quick-pick outcome choices for closed deals</p>
              </div>
            </div>

            <div className="p-6 space-y-6">
              {/* Lost Reasons */}
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <span className="size-2.5 rounded-full bg-rose-500" />
                  <p className="text-xs font-semibold text-slate-900 dark:text-white uppercase">
                    Loss Reasons ({lost.length})
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {lost.map((r) => (
                    <span
                      key={r}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-semibold bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-200/60 dark:border-rose-500/20"
                    >
                      {r}
                      <button
                        type="button"
                        aria-label={`Remove lost reason ${r}`}
                        className="text-rose-400 hover:text-rose-700 dark:hover:text-rose-300"
                        onClick={() => removeReason("lost", r)}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="text"
                    value={reasonInput.lost}
                    onChange={(e) => setReasonInput((p) => ({ ...p, lost: e.target.value }))}
                    onKeyDown={(e) => e.key === "Enter" && addReason("lost")}
                    placeholder="Add loss reason..."
                    className="flex-1 px-3 py-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 rounded-xl text-xs font-medium outline-none focus:border-rose-500 text-slate-900 dark:text-white"
                  />
                  <Btn variant="outline" className="!px-3 !py-1.5 !text-xs font-semibold" onClick={() => addReason("lost")}>
                    <Plus className="w-3.5 h-3.5 mr-1" /> Add
                  </Btn>
                </div>
              </div>

              <div className="border-t border-slate-100 dark:border-slate-800/80 pt-6 space-y-3">
                {/* Won Reasons */}
                <div className="flex items-center gap-2">
                  <span className="size-2.5 rounded-full bg-emerald-500" />
                  <p className="text-xs font-semibold text-slate-900 dark:text-white uppercase">
                    Win Reasons ({won.length})
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {won.map((r) => (
                    <span
                      key={r}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-semibold bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-500/20"
                    >
                      {r}
                      <button
                        type="button"
                        aria-label={`Remove won reason ${r}`}
                        className="text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300"
                        onClick={() => removeReason("won", r)}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="text"
                    value={reasonInput.won}
                    onChange={(e) => setReasonInput((p) => ({ ...p, won: e.target.value }))}
                    onKeyDown={(e) => e.key === "Enter" && addReason("won")}
                    placeholder="Add win reason..."
                    className="flex-1 px-3 py-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 rounded-xl text-xs font-medium outline-none focus:border-emerald-500 text-slate-900 dark:text-white"
                  />
                  <Btn variant="outline" className="!px-3 !py-1.5 !text-xs font-semibold" onClick={() => addReason("won")}>
                    <Plus className="w-3.5 h-3.5 mr-1" /> Add
                  </Btn>
                </div>
              </div>
            </div>
          </div>

        </div>

      </div>

      {/* Modal: Add/Rename Pipeline */}
      <Modal
        open={pipeModal}
        onClose={() => {
          setPipeModal(false);
          setEditingPipeline(null);
        }}
        title={editingPipeline ? "Rename Pipeline" : "Create New Pipeline"}
        desc="Pipelines separate your sales tracks into dedicated process flows."
        footer={
          <>
            <Btn
              variant="ghost"
              onClick={() => {
                setPipeModal(false);
                setEditingPipeline(null);
              }}
            >
              Cancel
            </Btn>
            <Btn onClick={savePipeline} disabled={busy}>
              {editingPipeline ? "Save Changes" : "Create Pipeline"}
            </Btn>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <div>
            <label htmlFor="pipe-name" className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1.5">
              Pipeline Name
            </label>
            <TextField
              value={pipeForm.name}
              onChange={(name) => setPipeForm((f) => ({ ...f, name }))}
              placeholder="e.g. B2B Enterprise Sales or Property Leads"
            />
          </div>
          <div>
            <label htmlFor="pipe-desc" className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1.5">
              Description (Optional)
            </label>
            <TextField
              value={pipeForm.desc}
              onChange={(desc) => setPipeForm((f) => ({ ...f, desc }))}
              placeholder="Brief description of this sales process track"
            />
          </div>
        </div>
      </Modal>

      {/* Modal: Add/Edit Stage with shadcn Select */}
      <Modal
        open={stageModal}
        onClose={() => {
          setStageModal(false);
          setEditingStage(null);
        }}
        title={editingStage ? "Edit Pipeline Stage" : "Add Pipeline Stage"}
        desc={`This stage will belong to "${activePipe?.name || ""}".`}
        footer={
          <>
            <Btn
              variant="ghost"
              onClick={() => {
                setStageModal(false);
                setEditingStage(null);
              }}
            >
              Cancel
            </Btn>
            <Btn onClick={saveStage} disabled={busy}>
              {editingStage ? "Save Changes" : "Add Stage"}
            </Btn>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <div>
            <label htmlFor="stage-name" className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1.5">
              Stage Name
            </label>
            <TextField
              value={stageForm.name}
              onChange={(name) => setStageForm((f) => ({ ...f, name }))}
              placeholder="e.g. Qualification or Proposal Sent"
            />
          </div>
          <div>
            <label htmlFor="stage-prob" className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1.5">
              Win Probability (%)
            </label>
            <Select value={String(stageForm.probability)} onValueChange={(v) => setStageForm((f) => ({ ...f, probability: Number(v) }))}>
              <SelectTrigger id="stage-prob" className="w-full text-xs">
                <SelectValue placeholder="Select probability" />
              </SelectTrigger>
              <SelectContent>
                {["0", "10", "25", "50", "75", "90", "100"].map((p) => (
                  <SelectItem key={p} value={p} className="text-xs">{p}%</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </Modal>

      {/* Modal: Add/Edit Custom Field with shadcn Select */}
      <Modal
        open={fieldModal}
        onClose={() => {
          setFieldModal(false);
          setEditingField(null);
        }}
        title={editingField ? "Edit Deal Custom Field" : "Add Custom Field to Deals"}
        desc="Custom attributes will appear on every deal form and deal card."
        footer={
          <>
            <Btn
              variant="ghost"
              onClick={() => {
                setFieldModal(false);
                setEditingField(null);
              }}
            >
              Cancel
            </Btn>
            <Btn onClick={saveField}>
              {editingField ? "Save Changes" : "Create Field"}
            </Btn>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <div>
            <label htmlFor="field-name" className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1.5">
              Field Display Name
            </label>
            <TextField
              value={fieldForm.name}
              onChange={(name) => setFieldForm((f) => ({ ...f, name }))}
              placeholder="e.g. Key Decision Maker or Target Closing Quarter"
            />
          </div>
          <div>
            <label htmlFor="field-type" className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1.5">
              Data Type
            </label>
            <Select value={fieldForm.type} onValueChange={(t) => setFieldForm((f) => ({ ...f, type: t }))}>
              <SelectTrigger id="field-type" className="w-full text-xs">
                <SelectValue placeholder="Select type" />
              </SelectTrigger>
              <SelectContent>
                {["Text", "Large text", "Number", "Money", "Date", "Percent", "Dropdown (enum)", "User", "Phone"].map((t) => (
                  <SelectItem key={t} value={t} className="text-xs">{t}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </Modal>

      {/* Floating Save Status Toast */}
      {busy && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold shadow-xl flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2">
          <div className="size-3 rounded-full border-2 border-emerald-400 border-t-transparent animate-spin" />
          Saving changes…
        </div>
      )}
    </div>
  );
}
