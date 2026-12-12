"use client";

import React, { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  FormDescription,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Activity,
  FileText,
  CreditCard,
  Bell,
  History,
  Repeat,
  PackageCheck,
  BookOpen,
  Users2,
  Receipt,
  Building2,
  ShieldCheck,
  Clock,
  Map,
  QrCode,
  CloudUpload,
  Download,
  ShoppingCart,
  Truck,
  Wallet,
  Layers,
  Save,
  Database,
  Loader2
} from "lucide-react";
import { Badge } from "@/components/ui/badge";

const planSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  description: z.string().optional(),
  price_monthly: z.coerce.number(),
  price_yearly: z.coerce.number(),
  price_per_additional_user: z.coerce.number().default(1000),
  max_branches: z.coerce.number().int(),
  max_users: z.coerce.number().int(),
  trial_days: z.coerce.number().int().default(0),
  is_active: z.boolean().default(true),
  features: z.array(z.string()).default([]),
});

const MODULES = [
  // DASHBOARD & ANALYTICS
  { id: "dashboard_kpi_live", label: "Live KPI Overview", icon: Activity, category: "Analytics" },
  { id: "dashboard_health", label: "Operational Health View", icon: ShieldCheck, category: "Analytics" },
  { id: "dashboard_custom", label: "Customizable Business KPIs", icon: Activity, category: "Analytics" },
  { id: "reports_basic", label: "Basic Sales/Stock Reports", icon: FileText, category: "Analytics" },
  { id: "reports_advanced", label: "Advanced Financial Reports", icon: FileText, category: "Analytics" },
  { id: "reports_inventory", label: "Deep Inventory Analytics", icon: Activity, category: "Analytics" },

  // POS BILLING & SALES
  { id: "pos_billing", label: "Standard POS Terminal", icon: ShoppingCart, category: "Sales" },
  { id: "pos_advanced", label: "Advanced POS (Variants/Multi)", icon: ShoppingCart, category: "Sales" },
  { id: "invoice_customization", label: "Fully Customizable Invoices", icon: FileText, category: "Sales" },
  { id: "pos_payments", label: "Multi-Currency & Split Pay", icon: CreditCard, category: "Sales" },
  { id: "pos_offline", label: "Offline POS Operations", icon: CloudUpload, category: "Sales" },
  { id: "pos_orders", label: "Kitchen & Order Tracking", icon: Clock, category: "Sales" },

  // INVENTORY & WAREHOUSING
  { id: "inventory_basic", label: "Basic Stock Tracking", icon: Bell, category: "Inventory" },
  { id: "inventory_advanced", label: "Advanced Batch & Expiry", icon: PackageCheck, category: "Inventory" },
  { id: "inventory_ledger", label: "Detailed Stock Ledgers", icon: History, category: "Inventory" },
  { id: "inventory_po", label: "PO & GRN Workflow", icon: Truck, category: "Inventory" },
  { id: "inventory_transfers", label: "Branch Stock Transfers", icon: Repeat, category: "Inventory" },
  { id: "inventory_reconciliation", label: "Stock Count & Reconcile", icon: ShieldCheck, category: "Inventory" },
  { id: "inventory_raw_material", label: "Raw Materials & BOM", icon: Layers, category: "Inventory" },

  // ACCOUNTING & FINANCE
  { id: "accounting_basic", label: "Standard Bookkeeping", icon: Receipt, category: "Finance" },
  { id: "accounting_advanced", label: "Advanced ERP Accounting", icon: ShieldCheck, category: "Finance" },
  { id: "accounting_ledger_manual", label: "Manual General Ledgers", icon: BookOpen, category: "Finance" },
  { id: "accounting_ledger_supplier", label: "Supplier Ledgers & AP", icon: Truck, category: "Finance" },
  { id: "accounting_ledger_customer", label: "Customer Ledgers & AR", icon: Users2, category: "Finance" },
  { id: "accounting_reconciliation", label: "Bank & Cash Reconciliation", icon: Wallet, category: "Finance" },
  { id: "accounting_tax", label: "Tax Management & Filing", icon: FileText, category: "Finance" },

  // OPERATIONS & STAFF
  { id: "staff_management", label: "Staff Roles & Permissions", icon: ShieldCheck, category: "Operations" },
  { id: "shift_management", label: "Shift & Attendance Control", icon: Clock, category: "Operations" },
  { id: "multi_location", label: "Multi-Branch Management", icon: Map, category: "Operations" },
  { id: "branch_settings", label: "Location Specific Settings", icon: Building2, category: "Operations" },

  // PROJECTS & CRM SUITES (Professional/Enterprise only — Essential excluded)
  { id: "project_management", label: "Project Management Suite", icon: Building2, category: "Operations" },
  { id: "crm_suite", label: "CRM Suite Access", icon: Users2, category: "Operations" },

  // SYSTEM & TECHNOLOGY
  { id: "barcode_customization", label: "Customizable Barcode Engine", icon: QrCode, category: "System" },
  { id: "system_backup", label: "System Backup & Restore", icon: Database, category: "System" },
  { id: "backup_manual", label: "Manual Data Backups", icon: Database, category: "System" },
  { id: "backup_automatic", label: "Automated Cloud Backups", icon: CloudUpload, category: "System" },
  { id: "data_export", label: "Advanced Data Portability", icon: Download, category: "System" },
  { id: "audit_logs", label: "Full System Audit Trail", icon: History, category: "System" },

  // MASTER ACCESS
  { id: "all_features", label: "MASTER ACCESS (Wildcard)", icon: ShieldCheck, category: "System" },
];

// Agreed tier divisions — mirrors backend/migrations/20260928223300-restructure-plan-features.js
// Essential = slim starter. Professional = full preset. Enterprise = wildcard (custom per org).
const TIER_PRESETS = {
  Essential: {
    features: [
      "pos_billing",
      "inventory_basic",
      "inventory_po",
      "accounting_basic",
      "reports_basic",
      "dashboard_kpi_live",
      "dashboard_health",
    ],
    max_branches: 1,
    max_users: 2,
  },
  Professional: {
    features: [
      "dashboard_kpi_live",
      "dashboard_health",
      "dashboard_custom",
      "reports_basic",
      "reports_advanced",
      "reports_inventory",
      "pos_billing",
      "pos_advanced",
      "invoice_customization",
      "pos_payments",
      "pos_offline",
      "pos_orders",
      "inventory_basic",
      "inventory_advanced",
      "inventory_ledger",
      "inventory_po",
      "inventory_transfers",
      "inventory_reconciliation",
      "inventory_raw_material",
      "accounting_basic",
      "accounting_advanced",
      "accounting_ledger_manual",
      "accounting_ledger_supplier",
      "accounting_ledger_customer",
      "accounting_reconciliation",
      "accounting_tax",
      "staff_management",
      "shift_management",
      "multi_location",
      "branch_settings",
      "barcode_customization",
      "system_backup",
      "backup_manual",
      "backup_automatic",
      "data_export",
      "audit_logs",
      "project_management",
      "crm_suite",
    ],
    max_branches: 3,
    max_users: 5,
  },
  Enterprise: {
    features: ["all_features"],
    max_branches: -1,
    max_users: 15,
  },
};

export default function PlanForm({ initialData, onSubmit, onCancel, isSubmitting }) {
  const parseFeatures = (features) => {
    if (!features) return [];
    if (Array.isArray(features)) return features;
    try {
      const parsed = JSON.parse(features);
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      // If it's a comma-separated string or just a single string
      if (typeof features === "string" && features.startsWith("[")) return [];
      return typeof features === "string" ? features.split(",").filter(Boolean) : [];
    }
  };

  const form = useForm({
    resolver: zodResolver(planSchema),
    defaultValues: initialData ? {
      ...initialData,
      features: parseFeatures(initialData.features),
    } : {
      name: "",
      description: "",
      price_monthly: 0,
      price_yearly: 0,
      price_per_additional_user: 1000,
      max_branches: 1,
      max_users: 5,
      trial_days: 14,
      is_active: true,
      features: ["pos_billing", "inventory_basic"],
    },
  });

  // 🔄 Sync form when initialData changes (crucial for Sheets/Modals)
  useEffect(() => {
    if (initialData) {
      form.reset({
        ...initialData,
        features: parseFeatures(initialData.features),
      });
    } else {
      form.reset({
        name: "",
        description: "",
        price_monthly: 0,
        price_yearly: 0,
        price_per_additional_user: 1000,
        max_branches: 1,
        max_users: 5,
        trial_days: 14,
        is_active: true,
        features: ["pos_billing", "inventory_basic"],
      });
    }
  }, [initialData, form]);

  const currentFeatures = form.watch("features");
  const isMasterPlan = Array.isArray(currentFeatures) && currentFeatures.includes("all_features");
  const watchedMonthly = Number(form.watch("price_monthly")) || 0;
  const watchedYearly = Number(form.watch("price_yearly")) || 0;
  const yearlySaving =
    watchedMonthly > 0 && watchedYearly > 0 && watchedYearly < watchedMonthly * 12
      ? Math.round((1 - watchedYearly / (watchedMonthly * 12)) * 100)
      : 0;

  const sectionHead = "px-5 py-4 border-b border-border/40 bg-muted/30 flex items-center gap-3";
  const iconBox =
    "p-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 shrink-0";
  const iconCls = "h-4 w-4 text-emerald-600 dark:text-emerald-400";
  const labelCls =
    "text-[11px] font-bold uppercase tracking-wider text-muted-foreground";
  const inputCls = "h-10 rounded-lg bg-background border-border/60 font-semibold";

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6 pb-2">

        {/* CORE CONFIGURATION */}
        <section className="rounded-xl border border-border/60 bg-card overflow-hidden">
          <div className={sectionHead}>
            <span className={iconBox}>
              <Building2 className={iconCls} />
            </span>
            <div>
              <h3 className="text-sm font-bold text-foreground">Core Configuration</h3>
              <p className="text-[11px] text-muted-foreground font-medium">Tier identity shown on signup, invoices and admin</p>
            </div>
          </div>

          <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className={labelCls}>Plan name</FormLabel>
                  <FormControl>
                    <Input {...field} placeholder="e.g. Professional" className={inputCls} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="trial_days"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className={labelCls}>Trial period (days)</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      min="0"
                      {...field}
                      onChange={e => field.onChange(parseInt(e.target.value))}
                      className={`${inputCls} tabular-nums`}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <div className="px-5 pb-5">
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className={labelCls}>Service description</FormLabel>
                  <FormControl>
                    <Textarea {...field} placeholder="One line customers read at signup..." className="resize-none rounded-lg bg-background border-border/60 font-medium" rows={2} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        </section>

        {/* PRICING STRUCTURE */}
        <section className="rounded-xl border border-border/60 bg-card overflow-hidden">
          <div className={sectionHead}>
            <span className={iconBox}>
              <CreditCard className={iconCls} />
            </span>
            <div className="flex-1">
              <h3 className="text-sm font-bold text-foreground">Pricing Structure</h3>
              <p className="text-[11px] text-muted-foreground font-medium">LKR · charged per billing cycle on assignment</p>
            </div>
            {yearlySaving > 0 && (
              <Badge variant="success" className="font-bold text-[11px] rounded-md tabular-nums">
                Yearly saves {yearlySaving}%
              </Badge>
            )}
          </div>

          <div className="p-5 grid grid-cols-1 md:grid-cols-3 gap-4">
            <FormField
              control={form.control}
              name="price_monthly"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className={labelCls}>Monthly (Rs)</FormLabel>
                  <FormControl>
                    <Input type="number" min="0" step="0.01" {...field} className={`${inputCls} tabular-nums`} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="price_yearly"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className={labelCls}>Yearly (Rs)</FormLabel>
                  <FormControl>
                    <Input type="number" min="0" step="0.01" {...field} className={`${inputCls} tabular-nums`} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="price_per_additional_user"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className={labelCls}>Extra member (Rs/mo)</FormLabel>
                  <FormControl>
                    <Input type="number" min="0" step="0.01" {...field} className={`${inputCls} tabular-nums`} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
          {(watchedMonthly <= 0 && watchedYearly <= 0) && (
            <p className="mx-5 mb-5 rounded-lg border border-amber-500/20 bg-amber-500/5 px-4 py-2.5 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
              Both prices are 0 — this tier bills nothing. Set at least one before selling it.
            </p>
          )}
        </section>

        {/* RESOURCE LIMITS */}
        <section className="rounded-xl border border-border/60 bg-card overflow-hidden">
          <div className={sectionHead}>
            <span className={iconBox}>
              <Layers className={iconCls} />
            </span>
            <div>
              <h3 className="text-sm font-bold text-foreground">Resource Limits</h3>
              <p className="text-[11px] text-muted-foreground font-medium">Enforced on branch and user creation · −1 = unlimited</p>
            </div>
          </div>

          <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormField
              control={form.control}
              name="max_branches"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className={labelCls}>Max branches</FormLabel>
                  <div className="flex items-center gap-2">
                    <FormControl>
                      <Input
                        type="number"
                        {...field}
                        onChange={e => field.onChange(parseInt(e.target.value))}
                        className={`${inputCls} tabular-nums flex-1`}
                      />
                    </FormControl>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-10 shrink-0 rounded-lg text-xs font-bold"
                      onClick={() => field.onChange(field.value === -1 ? 1 : -1)}
                    >
                      {field.value === -1 ? "Limited" : "∞"}
                    </Button>
                  </div>
                  <FormDescription className="text-[10px] font-medium">
                    {field.value === -1 ? "Unlimited locations on this tier." : "Branch creation blocks past this count."}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="max_users"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className={labelCls}>Max members</FormLabel>
                  <div className="flex items-center gap-2">
                    <FormControl>
                      <Input
                        type="number"
                        {...field}
                        onChange={e => field.onChange(parseInt(e.target.value))}
                        className={`${inputCls} tabular-nums flex-1`}
                      />
                    </FormControl>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-10 shrink-0 rounded-lg text-xs font-bold"
                      onClick={() => field.onChange(field.value === -1 ? 5 : -1)}
                    >
                      {field.value === -1 ? "Limited" : "∞"}
                    </Button>
                  </div>
                  <FormDescription className="text-[10px] font-medium">
                    {field.value === -1 ? "Unlimited seats on this tier." : "User invites block past this count."}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        </section>

        {/* FEATURE MATRIX */}
        <section className="rounded-xl border border-border/60 bg-card overflow-hidden">
          <FormField
            control={form.control}
            name="features"
            render={({ field }) => (
              <>
                <div className={`${sectionHead} flex-wrap gap-y-3`}>
                  <span className={iconBox}>
                    <ShieldCheck className={iconCls} />
                  </span>
                  <div className="flex-1 min-w-[140px]">
                    <h3 className="text-sm font-bold text-foreground">ERP Feature Matrix</h3>
                    <p className="text-[11px] text-muted-foreground font-medium">Checked modules are enforced per request</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {isMasterPlan && (
                      <Badge variant="success" className="text-[9px] uppercase font-bold px-2">Master Bypass Active</Badge>
                    )}
                    <div className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20 uppercase tracking-wider tabular-nums">
                      {isMasterPlan ? "Unlimited" : `${(Array.isArray(field.value) ? field.value : []).filter(id => MODULES.some(m => m.id === id)).length || 0} Modules Active`}
                    </div>
                  </div>
                </div>

                <div className="p-5 space-y-5">

                <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border/60 bg-muted/30 px-4 py-3">
                  <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mr-1">
                    Apply preset
                  </span>
                  {Object.keys(TIER_PRESETS).map((tier) => (
                    <Button
                      key={tier}
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-8 rounded-lg text-xs font-bold border-border/60 bg-background hover:border-emerald-500/40 hover:text-emerald-600"
                      onClick={() => {
                        const preset = TIER_PRESETS[tier];
                        field.onChange([...preset.features]);
                        form.setValue("max_branches", preset.max_branches);
                        form.setValue("max_users", preset.max_users);
                        if (tier === "Enterprise" && !form.getValues("name")) {
                          form.setValue("name", "Enterprise");
                        }
                      }}
                    >
                      {tier}
                      <span className="ml-1.5 text-[10px] font-semibold text-muted-foreground tabular-nums">
                        {tier === "Enterprise" ? "all" : TIER_PRESETS[tier].features.length}
                      </span>
                    </Button>
                  ))}
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-8 rounded-lg text-xs font-semibold text-muted-foreground ml-auto"
                    onClick={() => field.onChange([])}
                  >
                    Clear all
                  </Button>
                </div>

                {/* Master wildcard banner */}
                <div className={`flex items-center gap-3 rounded-xl border px-4 py-3.5 transition-colors ${isMasterPlan ? "bg-violet-500/10 border-violet-500/40" : "bg-card border-border/60"}`}>
                  <span className={`p-2 rounded-lg shrink-0 ${isMasterPlan ? "bg-violet-600 text-white" : "bg-muted border border-border/60 text-muted-foreground"}`}>
                    <ShieldCheck className="h-4 w-4" />
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-[13px] font-bold text-foreground">Master access — all features</span>
                    <span className="block text-[11px] font-medium text-muted-foreground">
                      {isMasterPlan ? "Every module on. Individual switches locked." : "Enterprise wildcard. Turns on everything."}
                    </span>
                  </span>
                  <Switch
                    checked={isMasterPlan}
                    onCheckedChange={(checked) => field.onChange(checked ? ["all_features"] : [])}
                    className="shrink-0 data-[state=checked]:bg-violet-600"
                  />
                </div>

                {["Analytics", "Sales", "Inventory", "Finance", "Operations", "System"].map(category => {
                  const catModules = MODULES.filter(m => m.category === category && m.id !== "all_features");
                  if (catModules.length === 0) return null;
                  const catActive = catModules.filter(m => (field.value || []).includes(m.id)).length;
                  const catOn = isMasterPlan || catActive === catModules.length;
                  return (
                  <div key={category} className="rounded-xl border border-border/60 bg-card overflow-hidden">
                    <div className="flex items-center gap-3 px-4 py-3 bg-muted/30 border-b border-border/40">
                      <span className="flex-1 min-w-0">
                        <h4 className="text-xs font-bold uppercase tracking-widest text-foreground leading-none">{category}</h4>
                        <p className="text-[10px] font-semibold text-muted-foreground tabular-nums mt-1">
                          {isMasterPlan ? "All on via master" : `${catActive} of ${catModules.length} on`}
                        </p>
                      </span>
                      {!isMasterPlan && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            className="h-7 px-2.5 rounded-md text-[11px] font-bold text-emerald-600 hover:bg-emerald-500/10"
                            onClick={() => {
                              const current = field.value || [];
                              const merged = [...new Set([...current, ...catModules.map(m => m.id)])];
                              field.onChange(merged);
                            }}
                          >
                            All
                          </button>
                          <button
                            type="button"
                            className="h-7 px-2.5 rounded-md text-[11px] font-semibold text-muted-foreground hover:bg-muted"
                            onClick={() => {
                              const ids = new Set(catModules.map(m => m.id));
                              field.onChange((field.value || []).filter(v => !ids.has(v)));
                            }}
                          >
                            None
                          </button>
                          <Switch
                            checked={catOn}
                            onCheckedChange={(checked) => {
                              const current = field.value || [];
                              if (checked) {
                                field.onChange([...new Set([...current, ...catModules.map(m => m.id)])]);
                              } else {
                                const ids = new Set(catModules.map(m => m.id));
                                field.onChange(current.filter(v => !ids.has(v)));
                              }
                            }}
                          />
                        </div>
                      )}
                    </div>
                    <div className="divide-y divide-border/40">
                      {catModules.map((module) => {
                          const isModuleActive = (field.value || []).includes(module.id);
                          const isActive = isMasterPlan || isModuleActive;

                          const handleToggle = (checked) => {
                            const currentValues = field.value || [];
                            const newValue = checked
                              ? [...currentValues, module.id]
                              : currentValues.filter((v) => v !== module.id);

                            if (JSON.stringify(newValue) !== JSON.stringify(currentValues)) {
                              field.onChange(newValue);
                            }
                          };

                          return (
                            <div
                              key={module.id}
                              className={`flex items-center gap-3 px-4 py-2.5 transition-colors ${isActive ? "bg-emerald-500/[0.04]" : ""}`}
                            >
                              <span className={`p-1.5 rounded-md shrink-0 ${isActive ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" : "bg-muted text-muted-foreground/60"}`}>
                                <module.icon className="h-3.5 w-3.5" />
                              </span>
                              <span className="flex-1 min-w-0">
                                <span className={`block text-[13px] font-semibold truncate ${isActive ? "text-foreground" : "text-muted-foreground"}`}>
                                  {module.label}
                                </span>
                              </span>
                              <Switch
                                checked={isActive}
                                disabled={isMasterPlan}
                                onCheckedChange={handleToggle}
                                className="shrink-0 data-[state=checked]:bg-emerald-600"
                              />
                            </div>
                          );
                        })}
                    </div>
                  </div>
                  );
                })}
                </div>
                <FormMessage />
              </>
            )}
          />
        </section>

        {/* STATUS */}
        <section className="rounded-xl border border-border/60 bg-card overflow-hidden">
          <div className="p-5">
            <FormField
              control={form.control}
              name="is_active"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center justify-between rounded-xl border border-border/60 p-4 bg-muted/30 space-y-0">
                  <div className="space-y-0.5">
                    <FormLabel className="font-bold text-xs uppercase tracking-widest text-foreground">Tier status</FormLabel>
                    <FormDescription className="text-[11px] font-medium">Inactive tiers hide from signup and the public feed.</FormDescription>
                  </div>
                  <FormControl>
                    <Switch
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  </FormControl>
                </FormItem>
              )}
            />
          </div>
        </section>

        {/* STICKY SUBMIT BAR */}
        <div className="sticky bottom-0 -mx-0 rounded-xl border border-border/60 bg-background/95 backdrop-blur px-5 py-4 flex items-center justify-between gap-3 shadow-lg">
          <p className="text-[11px] font-semibold text-muted-foreground tabular-nums hidden sm:block">
            {(Array.isArray(currentFeatures) ? currentFeatures.filter(id => MODULES.some(m => m.id === id)).length : 0)} modules · Rs {watchedMonthly.toLocaleString()}/mo · Rs {watchedYearly.toLocaleString()}/yr
          </p>
          <div className="flex justify-end gap-2.5 ml-auto">
            <Button type="button" variant="outline" onClick={onCancel} className="h-10 font-bold rounded-lg">
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting} className="h-10 min-w-[150px] font-bold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm">
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="mr-2 h-4 w-4" />
                  {initialData ? "Update Tier" : "Deploy Plan"}
                </>
              )}
            </Button>
          </div>
        </div>
      </form>
    </Form>
  );
}
