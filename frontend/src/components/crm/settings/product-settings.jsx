"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import { 
  Package, 
  DollarSign, 
  Percent, 
  Receipt, 
  Plus, 
  Pencil, 
  Trash2, 
  GripVertical, 
  Search, 
  Sliders
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Btn, Modal, TextField, Toggle } from "./ui";

const API = process.env.NEXT_PUBLIC_API_BASE_URL;
const CURRENCIES = ["LKR", "USD", "EUR", "GBP", "AUD", "CAD", "SGD", "AED"];

export default function ProductSettings() {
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
  const [fields, setFields] = useState([]);
  const [pricing, setPricing] = useState({});
  const [taxes, setTaxes] = useState([]);
  const [saving, setSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  // Drag and drop state
  const [draggingIdx, setDraggingIdx] = useState(null);
  const [dropAtIdx, setDropAtIdx] = useState(null);

  // Modal State
  const [modal, setModal] = useState(false);
  const [editingField, setEditingField] = useState(null);
  const [form, setForm] = useState({ name: "", kind: "Text" });
  const [taxInput, setTaxInput] = useState("");

  const load = useCallback(async () => {
    if (!authed) return;
    setLoading(true);
    try {
      const res = await fetch(`${API}/crm/settings`, { headers: api });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Failed to load settings");
      const c = data?.data || {};
      setFields(c.productFields || []);
      setPricing(c.productPricing || {});
      setTaxes(c.taxGroups || []);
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
      if (c.productFields) setFields(c.productFields);
      if (c.productPricing) setPricing(c.productPricing);
      if (c.taxGroups) setTaxes(c.taxGroups);
      if (successMessage) toast.success(successMessage);
      return c;
    } catch (err) {
      toast.error(err.message);
      return null;
    } finally {
      setSaving(false);
    }
  };

  const moveField = async (from, to) => {
    if (from === to) return;
    const next = [...fields];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    await saveConfig({ productFields: next }, "Field order saved");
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
        moveField(draggingIdx, idx);
      }
      setDraggingIdx(null);
      setDropAtIdx(null);
    },
    onDragEnd: () => {
      setDraggingIdx(null);
      setDropAtIdx(null);
    },
  });

  const openFieldModal = (field) => {
    setEditingField(field || null);
    setForm({ name: field?.name || "", kind: field?.type || "Text" });
    setModal(true);
  };

  const saveField = async () => {
    if (!form.name.trim()) return toast.error("Field name is required");
    let next;
    if (editingField) {
      if (editingField.builtin) return;
      next = fields.map((f) =>
        f.id === editingField.id
          ? { ...f, name: form.name.trim(), type: form.kind }
          : f
      );
    } else {
      next = [
        ...fields,
        {
          id: `pf_${Date.now()}`,
          name: form.name.trim(),
          type: form.kind,
          builtin: false,
        },
      ];
    }
    const saved = await saveConfig(
      { productFields: next },
      editingField ? "Field updated" : "Product field created"
    );
    if (saved) {
      setModal(false);
      setEditingField(null);
      setForm({ name: "", kind: "Text" });
    }
  };

  const deleteField = async (field) => {
    if (field.builtin) return toast.error("Built-in fields can't be deleted");
    await saveConfig(
      { productFields: fields.filter((f) => f.id !== field.id) },
      "Field deleted"
    );
  };

  const savePricing = (patch) =>
    saveConfig({ productPricing: patch }, "Pricing rules updated");

  const saveCurrency = (currency) =>
    saveConfig(
      { productPricing: { ...pricing, currency }, preferences: { currency } },
      "Base currency updated"
    );

  const addTax = async () => {
    if (!taxInput.trim()) return;
    if (taxes.includes(taxInput.trim()))
      return toast.error("Tax group already exists");
    const saved = await saveConfig(
      { taxGroups: [...taxes, taxInput.trim()] },
      "Tax group created"
    );
    if (saved) setTaxInput("");
  };

  const removeTax = async (name) => {
    await saveConfig(
      { taxGroups: taxes.filter((t) => t !== name) },
      "Tax group removed"
    );
  };

  const filteredFields = useMemo(() => {
    if (!searchQuery.trim()) return fields;
    const q = searchQuery.toLowerCase();
    return fields.filter(
      (f) => f.name.toLowerCase().includes(q) || f.type.toLowerCase().includes(q)
    );
  }, [fields, searchQuery]);

  if (loading) {
    return (
      <div className="w-full py-16 flex flex-col items-center justify-center gap-3 text-slate-400">
        <div className="size-8 rounded-full border-2 border-emerald-500 border-t-transparent animate-spin" />
        <p className="text-xs font-semibold">Loading Product Configuration…</p>
      </div>
    );
  }

  return (
    <div className="w-full space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-500 pb-12">
      
      {/* Executive KPI Top Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Product Fields", value: fields.length, sub: `(${fields.filter(f => !f.builtin).length} custom)`, icon: Package, iconCls: "bg-emerald-500/10 border-emerald-500/20 text-emerald-600" },
          { label: "Base Currency", value: pricing.currency || "LKR", icon: DollarSign, iconCls: "bg-emerald-500/10 border-emerald-500/20 text-emerald-600" },
          { label: "Tax Groups", value: taxes.length, icon: Receipt, iconCls: "bg-amber-500/10 border-amber-500/20 text-amber-600" },
          { label: "Margin Display", value: pricing.showMargin !== false ? "Enabled" : "Disabled", icon: Percent, iconCls: "bg-rose-500/10 border-rose-500/20 text-rose-600" },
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
            placeholder="Search product fields by name or data type..."
            className="w-full pl-10 pr-4 py-2 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700/60 rounded-xl text-xs font-medium outline-none focus:border-emerald-500 transition-colors text-slate-900 dark:text-white"
          />
        </div>
        <Btn
          variant="outline"
          className="!px-4 !py-2 !text-xs font-semibold shrink-0"
          onClick={() => openFieldModal(null)}
        >
          <Plus className="w-3.5 h-3.5 mr-1.5" /> Add Product Field
        </Btn>
      </div>

      {/* Main 2-Column Responsive Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* Left Column (Span 7): Product Record Fields */}
        <div className="lg:col-span-7 space-y-8">
          
          <div className="bg-white dark:bg-[#1a1b1e] border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
            <div className="p-6 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-emerald-500/10 text-emerald-600 rounded-xl">
                  <Package className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">Product Catalog Fields</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Form fields shown on each product item and proposal row</p>
                </div>
              </div>
              <Btn
                variant="outline"
                className="!px-3 !py-1.5 !text-xs font-semibold"
                onClick={() => openFieldModal(null)}
              >
                <Plus className="w-3.5 h-3.5 mr-1" /> Add
              </Btn>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {filteredFields.map((f, idx) => (
                <div
                  key={f.id}
                  {...dragHandlers(idx)}
                  style={{ animationDelay: `${idx * 30}ms` }}
                  className={`px-6 py-4 flex items-center gap-3.5 hover:bg-slate-50/50 dark:hover:bg-slate-900/30 transition-colors group animate-in fade-in slide-in-from-left-2 fill-mode-both duration-300 ${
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
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label={`Edit ${f.name}`}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
                        onClick={() => openFieldModal(f)}
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${f.name}`}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors shrink-0"
                        onClick={() => deleteField(f)}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              ))}
              {filteredFields.length === 0 && (
                <div className="p-8 text-center text-xs text-slate-400 font-medium">
                  No product fields match your search filter.
                </div>
              )}
            </div>
          </div>

        </div>

        {/* Right Column (Span 5): Currency, Taxes & Rules */}
        <div className="lg:col-span-5 space-y-8">
          
          {/* Currency & Pricing Card */}
          <div className="bg-white dark:bg-[#1a1b1e] border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
            <div className="p-6 border-b border-slate-100 dark:border-slate-800/80 flex items-center gap-3">
              <div className="p-2.5 bg-emerald-500/10 text-emerald-600 rounded-xl">
                <DollarSign className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">Currency & Pricing Rules</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Catalog base currency and price displays</p>
              </div>
            </div>

            <div className="p-6 space-y-5">
              <div>
                <label htmlFor="baseCurrencySelect" className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1.5">
                  Base Catalog Currency
                </label>
                <Select
                  value={pricing.currency || "LKR"}
                  onValueChange={saveCurrency}
                >
                  <SelectTrigger id="baseCurrencySelect" className="w-full text-xs">
                    <SelectValue placeholder="Select currency" />
                  </SelectTrigger>
                  <SelectContent>
                    {CURRENCIES.map((c) => (
                      <SelectItem key={c} value={c} className="text-xs">{c}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-[11px] text-slate-400 dark:text-slate-500 font-medium mt-1">
                  Stored prices and calculated deal totals synchronize with this currency.
                </p>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800/60 pt-2">
                <div className="py-3 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold text-slate-900 dark:text-white">Include Tax in Catalog Prices</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                      Display prices as tax-inclusive on product cards and proposals.
                    </p>
                  </div>
                  <Toggle
                    on={pricing.taxInclusive !== false}
                    onChange={(v) => savePricing({ taxInclusive: v })}
                    ariaLabel="Include tax in prices"
                  />
                </div>

                <div className="py-3 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold text-slate-900 dark:text-white">Auto-Calculate Unit Cost</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                      Derive product unit cost automatically from supplier purchase history.
                    </p>
                  </div>
                  <Toggle
                    on={!!pricing.autoCost}
                    onChange={(v) => savePricing({ autoCost: v })}
                    ariaLabel="Auto-calculate cost"
                  />
                </div>

                <div className="py-3 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold text-slate-900 dark:text-white">Display Gross Margin %</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                      Show margin percentage next to products in catalog and quote builder.
                    </p>
                  </div>
                  <Toggle
                    on={pricing.showMargin !== false}
                    onChange={(v) => savePricing({ showMargin: v })}
                    ariaLabel="Show margin"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Tax Groups Card */}
          <div className="bg-white dark:bg-[#1a1b1e] border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
            <div className="p-6 border-b border-slate-100 dark:border-slate-800/80 flex items-center gap-3">
              <div className="p-2.5 bg-amber-500/10 text-amber-600 rounded-xl">
                <Receipt className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">Tax Classification Groups</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Tax groups available when adding catalog products</p>
              </div>
            </div>

            <div className="p-6 space-y-4">
              <div className="flex flex-wrap gap-2">
                {taxes.map((t, idx) => (
                  <span
                    key={t}
                    style={{ animationDelay: `${idx * 40}ms` }}
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200/50 dark:border-slate-700/50 transition-all duration-300 hover:scale-105 animate-in fade-in zoom-in-95 fill-mode-both"
                  >
                    <Receipt className="w-3.5 h-3.5 text-amber-500" />
                    {t}
                    <button
                      type="button"
                      aria-label={`Delete tax group ${t}`}
                      className="text-slate-400 hover:text-rose-500 transition-colors"
                      onClick={() => removeTax(t)}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </span>
                ))}
                {taxes.length === 0 && (
                  <p className="text-xs text-slate-400 font-medium">No tax groups configured yet.</p>
                )}
              </div>

              <div className="pt-2 flex items-center gap-2">
                <input
                  aria-label="New tax group"
                  value={taxInput}
                  onChange={(e) => setTaxInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") addTax();
                  }}
                  placeholder="e.g. VAT 15% or Zero Rated"
                  className="flex-1 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700/60 rounded-xl px-3.5 py-2 text-xs font-medium outline-none focus:border-emerald-500 transition-colors text-slate-900 dark:text-white"
                />
                <Btn variant="outline" className="!px-3.5 !py-2 !text-xs font-semibold shrink-0" onClick={addTax}>
                  <Plus className="w-3.5 h-3.5 mr-1" /> Add Tax
                </Btn>
              </div>
            </div>
          </div>

        </div>

      </div>

      {/* Modal: Add/Edit Product Field */}
      <Modal
        open={modal}
        onClose={() => {
          setModal(false);
          setEditingField(null);
        }}
        title={editingField ? "Edit Product Custom Field" : "Add Product Custom Field"}
        desc="Custom fields appear on catalog items and quote builders."
        footer={
          <>
            <Btn
              variant="ghost"
              onClick={() => {
                setModal(false);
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
            <label htmlFor="pFieldName" className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1.5">
              Field Display Name
            </label>
            <TextField
              id="pFieldName"
              value={form.name}
              onChange={(name) => setForm((f) => ({ ...f, name }))}
              placeholder="e.g. Reorder Threshold or Warranty Months"
            />
          </div>

          <div>
            <label htmlFor="pFieldKind" className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1.5">
              Data Type
            </label>
            <Select
              value={form.kind}
              onValueChange={(kind) => setForm((f) => ({ ...f, kind }))}
            >
              <SelectTrigger id="pFieldKind" className="w-full text-xs">
                <SelectValue placeholder="Select data type" />
              </SelectTrigger>
              <SelectContent>
                {["Text", "Large text", "Number", "Money", "Date", "Dropdown (enum)", "Checkbox"].map((k) => (
                  <SelectItem key={k} value={k} className="text-xs">{k}</SelectItem>
                ))}
              </SelectContent>
            </Select>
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
