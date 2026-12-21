"use client";

import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { toast } from "sonner";
import useSWR from "swr";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import {
  Loader2, Save, X, Building, MapPin, Phone, Mail,
  User, Clock, Tag, Settings2, CheckCircle2,
  Lock, ArrowUpCircle
} from "lucide-react";
import { useAppSettings } from "@/app/hooks/useAppSettings";

import { Card, CardContent } from "@/components/ui/card";
import {
  Form, FormControl, FormDescription, FormField,
  FormItem, FormLabel, FormMessage,
} from "@/components/ui/form";
import {
  Select, SelectContent, SelectItem,
  SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";

// ── Schema ──────────────────────────────────────────────
const formSchema = z.object({
  organization_id: z.string().optional(),
  name: z.string().min(3, "Branch name must be at least 3 characters."),
  code: z.string().min(1, "Branch code is required."),
  phone: z.string().min(10, "A valid phone number is required."),
  address: z.string().min(5, "Address is required."),
  city: z.string().min(2, "City is required."),
  email: z.string().email("Invalid email address.").optional().or(z.literal("")),
  manager_id: z.string().optional().or(z.literal("")),
  opening_time: z.string().optional().or(z.literal("")),
  closing_time: z.string().optional().or(z.literal("")),
  is_active: z.boolean().default(true),
  is_main_branch: z.boolean().default(false),
});

// ── Org fetcher ──────────────────────────────────────────
const organizationFetcher = async ([url, token]) => {
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
  });
  if (!res.ok) throw new Error((await res.json())?.message || "Failed to fetch organizations");
  const data = await res.json();
  if (data.status === "success") return data?.data?.data?.filter((o) => o?.is_active);
  throw new Error(data?.message || "Failed to fetch");
};

const employeeFetcher = async ([url, token]) => {
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
  });
  if (!res.ok) throw new Error("Failed to fetch employees");
  const data = await res.json();
  return data.data; // getAllEmployees returns data as an object with data array
};

// ── Section header helper ────────────────────────────────
const SectionHeader = ({ icon: Icon, title, description, className = "mb-5" }) => (
  <div className={className}>
    <div className="flex items-center gap-3">
      <div className="p-2 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-emerald-600 dark:text-emerald-400 shrink-0">
        <Icon className="w-4 h-4" />
      </div>
      <div>
        <h3 className="text-sm sm:text-base font-bold text-foreground leading-none tracking-tight">{title}</h3>
        {description && <p className="text-xs text-muted-foreground font-medium mt-1">{description}</p>}
      </div>
    </div>
  </div>
);

// ── Input class helper ───────────────────────────────────
const inputCls = "h-10 border-input rounded-xl bg-background text-foreground placeholder:text-muted-foreground/60 focus-visible:ring-2 focus-visible:ring-emerald-500/20 focus-visible:border-emerald-500 transition-all text-sm font-medium";
const selectTriggerCls = "h-10 w-full border-input rounded-xl bg-background text-foreground focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all text-sm font-medium";

// ── Main Form Component ──────────────────────────────────
export function BranchForm({ initialData }) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const router = useRouter();
  const { data: session } = useSession();
  const accessToken = session?.accessToken;
  const isEditMode = !!initialData;
  const { business } = useAppSettings();
  const isEssential = business?.subscription_tier === "Essential";
  const isSuperAdmin =
    session?.user?.roles?.includes?.("Super Admin") ||
    session?.user?.roles?.some?.((r) => r?.name === "Super Admin") ||
    false;

  // Allow Super Admin to bypass or allow editing existing branch even if Essential
  const isRestricted = isEssential && !isEditMode && !isSuperAdmin;

  const form = useForm({
    resolver: zodResolver(formSchema),
    defaultValues: initialData
      ? {
        ...initialData,
        email: initialData.email || "",
        code: initialData.code || "",
        city: initialData.city || "",
        manager_id: initialData.manager_id || "",
        opening_time: initialData.opening_time || "",
        closing_time: initialData.closing_time || "",
        is_active: initialData.is_active !== undefined ? initialData.is_active : true,
        is_main_branch: initialData.is_main || false,
        organization_id: initialData.organization_id,
      }
      : {
        organization_id: undefined,
        name: "", code: "", phone: "", address: "", city: "",
        email: "", manager_id: "",
        opening_time: "", closing_time: "",
        is_active: true, is_main_branch: false,
      },
  });

  // const isSuperAdmin = session?.user?.roles?.includes("Super Admin");

  const { data: organizations, error: orgError, isLoading: isFetchingOrgs } = useSWR(
    (accessToken && (isSuperAdmin || business?.is_master === true))
      ? [`${process.env.NEXT_PUBLIC_API_BASE_URL}/organizations`, accessToken]
      : null,
    organizationFetcher,
    { revalidateOnFocus: false }
  );

  const { data: employeeData, isLoading: isFetchingEmployees } = useSWR(
    accessToken ? [`${process.env.NEXT_PUBLIC_API_BASE_URL}/employees?size=100`, accessToken] : null,
    employeeFetcher,
    { revalidateOnFocus: false }
  );

  const employees = employeeData?.data || [];

  useEffect(() => {
    if (orgError && (isSuperAdmin || business?.is_master === true)) {
      toast.error(orgError.message || "Failed to load organizations.");
    }
  }, [orgError, isSuperAdmin, business?.is_master]);

  const onSubmit = async (values) => {
    if (!accessToken) { toast.error("Authentication failed."); return; }
    setIsSubmitting(true);
    form.clearErrors("root.serverError");

    const url = isEditMode
      ? `${process.env.NEXT_PUBLIC_API_BASE_URL}/branches/${initialData?.id}`
      : `${process.env.NEXT_PUBLIC_API_BASE_URL}/branches`;

    try {
      const res = await fetch(url, {
        method: isEditMode ? "PUT" : "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify(values),
      });
      const data = await res.json();

      if (!res.ok) {
        if (data.errors && Array.isArray(data.errors)) {
          data.errors.forEach((e) => {
            if (e.field && e.messages?.[0]) form.setError(e.field, { type: "server", message: e.messages[0] });
          });
        } else {
          form.setError("root.serverError", { type: "server", message: data.message });
        }
        toast.error(data.message || "Please fix the errors below.");
      } else {
        toast.success(`Branch ${isEditMode ? "updated" : "created"} successfully!`);
        router.back();
      }
    } catch (err) {
      toast.error(err.message || "A network error occurred.");
      form.setError("root.serverError", { type: "server", message: err.message });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isRestricted) {
    return (
      <Card className="border-amber-500/30 bg-amber-500/5 overflow-hidden shadow-sm rounded-2xl">
        <div className="h-1 bg-amber-500 w-full" />
        <CardContent className="p-5 flex flex-col items-center text-center space-y-3">
          <div className="p-2.5 bg-amber-500/15 border border-amber-500/25 rounded-full">
            <Lock className="w-5 h-5 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="space-y-1">
            <h2 className="text-base font-bold text-foreground leading-tight">Multi-Location Support Restricted</h2>
            <p className="text-xs text-muted-foreground max-w-sm mx-auto leading-relaxed">
              Your organization is on the <span className="font-bold text-amber-600 dark:text-amber-400 underline decoration-amber-500/40">Essential Plan</span>, optimized for single-location operations.
            </p>
          </div>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-xl pt-1">
            <div className="p-3 bg-card border border-border rounded-xl shadow-sm flex items-start gap-2.5 text-left">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <div className="text-xs font-bold text-foreground leading-none">Professional</div>
                <p className="text-[11px] text-muted-foreground mt-1 leading-tight">Up to 5 locations with centralized management.</p>
              </div>
            </div>
            <div className="p-3 bg-card border border-border rounded-xl shadow-sm flex items-start gap-2.5 text-left">
              <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 shrink-0 mt-0.5" />
              <div>
                <div className="text-xs font-bold text-foreground leading-none">Enterprise</div>
                <p className="text-[11px] text-muted-foreground mt-1 leading-tight">Unlimited branches with advanced inventory sync.</p>
              </div>
            </div>
          </div>

          <div className="pt-2 flex gap-2">
            <Button size="sm" variant="outline" onClick={() => router.back()} className="h-8 px-4 text-[10px] font-semibold border-border">
              <X className="w-3.5 h-3.5 mr-2" /> Cancel
            </Button>
            <Button size="sm" className="h-8 px-5 bg-amber-600 hover:bg-amber-700 text-white shadow-md shadow-amber-600/10 text-[10px] font-bold" onClick={() => router.push('/settings?tab=subscription')}>
              <ArrowUpCircle className="w-3.5 h-3.5 mr-2" /> Upgrade Plan
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-500">

        {/* ── Branch Details ── */}
        <Card className="bg-card border border-border shadow-sm rounded-2xl relative overflow-hidden">
          <CardContent className="p-6">
            <SectionHeader icon={Building} title="Branch Details" description="Basic branch identity and contact details" />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {isSuperAdmin && (
                <FormField
                  control={form.control}
                  name="organization_id"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Organization</FormLabel>
                      <Select value={field.value ? String(field.value) : undefined} onValueChange={field.onChange} disabled={isFetchingOrgs}>
                        <FormControl>
                          <SelectTrigger className={selectTriggerCls}>
                            <SelectValue placeholder={isFetchingOrgs ? "Loading..." : "Select an organization"} />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {!isFetchingOrgs && (organizations || []).length === 0 && (
                            <SelectItem value="none" disabled>No organizations found</SelectItem>
                          )}
                          {(organizations || []).map((org) => (
                            <SelectItem key={org.id} value={String(org.id)}>{org.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage className="text-[11px] font-medium text-red-500" />
                    </FormItem>
                  )}
                />
              )}
              <FormField control={form.control} name="name" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Branch Name <span className="text-red-500">*</span></FormLabel>
                  <FormControl>
                    <div className="relative">
                      <Building className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/60" />
                      <Input placeholder="e.g., Main Branch" className={`${inputCls} pl-9`} {...field} />
                    </div>
                  </FormControl>
                  <FormMessage className="text-[11px] font-medium text-red-500" />
                </FormItem>
              )} />
              <FormField control={form.control} name="code" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Branch Code <span className="text-red-500">*</span></FormLabel>
                  <FormControl>
                    <div className="relative">
                      <Tag className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/60" />
                      <Input placeholder="e.g., BR001" className={`${inputCls} pl-9`} {...field} />
                    </div>
                  </FormControl>
                  <FormMessage className="text-[11px] font-medium text-red-500" />
                </FormItem>
              )} />
              <FormField control={form.control} name="phone" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Phone <span className="text-red-500">*</span></FormLabel>
                  <FormControl>
                    <div className="relative">
                      <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/60" />
                      <Input type="tel" placeholder="+94 77 123 4567" className={`${inputCls} pl-9`} {...field} />
                    </div>
                  </FormControl>
                  <FormMessage className="text-[11px] font-medium text-red-500" />
                </FormItem>
              )} />
              <FormField control={form.control} name="email" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Email <span className="text-muted-foreground/70 font-normal normal-case text-[11px]">(optional)</span></FormLabel>
                  <FormControl>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/60" />
                      <Input type="email" placeholder="branch@example.com" className={`${inputCls} pl-9`} {...field} />
                    </div>
                  </FormControl>
                  <FormMessage className="text-[11px] font-medium text-red-500" />
                </FormItem>
              )} />
            </div>
          </CardContent>
        </Card>

        {/* ── Location & Hours ── */}
        <Card className="bg-card border border-border shadow-sm rounded-2xl relative overflow-hidden">
          <CardContent className="p-6">
            <SectionHeader icon={MapPin} title="Location & Hours" description="Physical address and operating schedule" />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <FormField control={form.control} name="address" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Address <span className="text-red-500">*</span></FormLabel>
                  <FormControl>
                    <div className="relative">
                      <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/60" />
                      <Input placeholder="123 Main Street" className={`${inputCls} pl-9`} {...field} />
                    </div>
                  </FormControl>
                  <FormMessage className="text-[11px] font-medium text-red-500" />
                </FormItem>
              )} />
              <FormField control={form.control} name="city" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">City <span className="text-red-500">*</span></FormLabel>
                  <FormControl>
                    <Input placeholder="Colombo" className={inputCls} {...field} />
                  </FormControl>
                  <FormMessage className="text-[11px] font-medium text-red-500" />
                </FormItem>
              )} />
              <FormField control={form.control} name="opening_time" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Opening Time <span className="text-muted-foreground/70 font-normal normal-case text-[11px]">(optional)</span></FormLabel>
                  <FormControl>
                    <div className="relative">
                      <Clock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/60" />
                      <Input type="time" className={`${inputCls} pl-9`} {...field} />
                    </div>
                  </FormControl>
                  <FormMessage className="text-[11px] font-medium text-red-500" />
                </FormItem>
              )} />
              <FormField control={form.control} name="closing_time" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Closing Time <span className="text-muted-foreground/70 font-normal normal-case text-[11px]">(optional)</span></FormLabel>
                  <FormControl>
                    <div className="relative">
                      <Clock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/60" />
                      <Input type="time" className={`${inputCls} pl-9`} {...field} />
                    </div>
                  </FormControl>
                  <FormMessage className="text-[11px] font-medium text-red-500" />
                </FormItem>
              )} />
            </div>
          </CardContent>
        </Card>

        {/* ── Manager ── */}
        <Card className="bg-card border border-border shadow-sm rounded-2xl relative overflow-hidden">
          <CardContent className="p-6">
            <SectionHeader icon={User} title="Manager Selection" description="Assign an employee responsible for this location" />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="manager_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Branch Manager</FormLabel>
                    <Select value={field.value ? String(field.value) : undefined} onValueChange={field.onChange} disabled={isFetchingEmployees}>
                      <FormControl>
                        <SelectTrigger className={selectTriggerCls}>
                          <SelectValue placeholder={isFetchingEmployees ? "Loading staff..." : "Select a manager"} />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="none">None (Unassigned)</SelectItem>
                        {employees.map((emp) => (
                          <SelectItem key={emp.id} value={String(emp.id)}>
                            {emp.name} ({emp.designation || "Staff"})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormDescription className="text-xs">
                      Choose an employee to head this location.
                    </FormDescription>
                    <FormMessage className="text-[11px] font-medium text-red-500" />
                  </FormItem>
                )}
              />
            </div>
          </CardContent>
        </Card>

        {/* ── Settings ── */}
        <Card className="bg-card border border-border shadow-sm rounded-2xl relative overflow-hidden">
          <CardContent className="p-6">
            <SectionHeader icon={Settings2} title="Settings" description="Visibility and primary branch controls" />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <FormField control={form.control} name="is_active" render={({ field }) => (
                <FormItem className="flex flex-row items-center justify-between rounded-xl border border-border bg-muted/30 px-4 py-3 hover:bg-muted/50 transition-colors">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                      <FormLabel className="text-sm font-medium text-foreground">Active Status</FormLabel>
                    </div>
                    <FormDescription className="text-xs text-muted-foreground">
                      Inactive branches are not visible to customers
                    </FormDescription>
                  </div>
                  <FormControl>
                    <Switch checked={field.value} onCheckedChange={field.onChange} className="data-[state=checked]:bg-emerald-600" />
                  </FormControl>
                </FormItem>
              )} />
              <FormField control={form.control} name="is_main_branch" render={({ field }) => (
                <FormItem className="flex flex-row items-center justify-between rounded-xl border border-border bg-muted/30 px-4 py-3 hover:bg-muted/50 transition-colors">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <Building className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                      <FormLabel className="text-sm font-medium text-foreground">Main Branch</FormLabel>
                    </div>
                    <FormDescription className="text-xs text-muted-foreground">
                      Mark this as the primary branch for the organization
                    </FormDescription>
                  </div>
                  <FormControl>
                    <Switch checked={field.value} onCheckedChange={field.onChange} className="data-[state=checked]:bg-emerald-600" />
                  </FormControl>
                </FormItem>
              )} />
            </div>
          </CardContent>
        </Card>

        {/* ── Server error ── */}
        {form.formState.errors?.root?.serverError && (
          <p className="text-sm font-medium text-red-600 dark:text-red-400 bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3">
            {form.formState.errors.root.serverError.message}
          </p>
        )}

        {/* ── Footer Actions ── */}
        <div className="flex justify-end gap-3 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => router.back()}
            disabled={isSubmitting}
            className="h-10 px-5 font-semibold border-border bg-background rounded-xl text-sm text-foreground hover:bg-muted transition-colors"
          >
            <X className="mr-2 h-4 w-4" /> Cancel
          </Button>
          <Button
            type="submit"
            disabled={isSubmitting}
            className="h-10 px-6 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl shadow-sm text-sm active:scale-[0.98] transition-all"
          >
            {isSubmitting ? (
              <><Loader2 className="mr-2 h-4 w-4 animate-spin" />{isEditMode ? "Saving..." : "Creating..."}</>
            ) : (
              <><Save className="mr-2 h-4 w-4" />{isEditMode ? "Save Changes" : "Create Branch"}</>
            )}
          </Button>
        </div>
      </form>
    </Form>
  );
}
