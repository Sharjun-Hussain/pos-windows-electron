"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  Briefcase,
  Building,
  Calendar,
  ChevronLeft,
  CreditCard,
  Gift,
  Globe,
  Landmark,
  Layout,
  Loader2,
  Monitor,
  Phone,
  Plus,
  Settings2,
  Shield,
  Store,
  Trash2,
  User,
  Zap,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useState } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import { toast } from "sonner";
import { mutate } from "swr";
import * as z from "zod";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useFormRestore } from "@/hooks/use-form-restore";
import { normalizeToCanonicalIndustry, normalizeToCanonicalSalesModel } from "@/lib/taxonomy";
import { useTenantTaxonomy } from "@/hooks/useTenantTaxonomy";

// ── Schema ──────────────────────────────────────────────
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
const ACCEPTED_IMAGE_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
];
const phoneRegex = /^([+]?[\s0-9]+)?(\d{3}|[(]?[0-9]+[)])?([-]?[\s]?[0-9])+$/;

export const formSchema = z.object({
  logo: z
    .instanceof(File)
    .optional()
    .refine(
      (file) => !file || file.size <= MAX_FILE_SIZE,
      `Max image size is 5MB.`,
    )
    .refine(
      (file) => !file || ACCEPTED_IMAGE_TYPES.includes(file.type),
      "Only .jpg, .jpeg, .png and .webp formats are supported.",
    ),
  website: z.string().optional().or(z.literal("")),
  phone: z.string().regex(phoneRegex, "Invalid phone number"),
  address: z.string().optional().or(z.literal("")),
  name: z.string().min(2, "Organization name must be at least 2 characters."),
  email: z.string().email("Please enter a valid email address."),
  city: z.string().min(2, "City must be at least 2 characters."),

  owner_name: z.string().optional().or(z.literal("")),
  owner_password: z
    .string()
    .min(6, "Password must be at least 6 characters")
    .optional()
    .or(z.literal("")),
  owner_phone: z.string().optional(),
  branch_name: z.string().optional(),

  subscription_tier: z
    .enum(["Essential", "Professional", "Enterprise"])
    .optional(),
  billing_cycle: z.enum(["Monthly", "Yearly", "Lifetime"]).optional(),
  subscription_status: z
    .enum(["Active", "Expired", "Trial", "Suspended"])
    .optional(),
  subscription_expiry_date: z.string().optional(),
  amount: z.string().optional(),
  payment_method: z.string().optional(),

  subscription_plan: z.string().optional(),
  status: z.string({ required_error: "Please select a status." }),
  bank_accounts: z
    .array(
      z.object({
        id: z.string().optional(),
        name: z.string().min(2, "Bank name is required"),
        accountNo: z.string().min(5, "Account number is required"),
        currency: z.string().optional(),
        status: z.string().optional(),
      }),
    )
    .optional(),
  business_type: z.string({ required_error: "Please select a business type." }),
  business_mode: z.string({ required_error: "Please select a business mode." }),
  shopify_enabled: z.boolean().optional(),
  woocommerce_enabled: z.boolean().optional(),
  daraz_enabled: z.boolean().optional(),
  post_office_enabled: z.boolean().optional(),
  pos_enabled: z.boolean().optional(),
  b2b_sales_enabled: z.boolean().optional(),
  industry_key: z.string().optional(),
  sales_model: z.string().optional(),
  hrm_enabled: z.boolean().optional(),
  chatwoot_enabled: z.boolean().optional(),
  custom_ecommerce_enabled: z.boolean().optional(),
  whatsapp_enabled: z.boolean().optional(),
  textlk_enabled: z.boolean().optional(),
  loyalty_enabled: z.boolean().optional(),
  accounting_enabled: z.boolean().optional(),
  crm_enabled: z.boolean().optional(),
});

// ── Polaris design tokens ────────────────────────────────
const CARD_CLS =
  "bg-white dark:bg-[#1a1b1e] rounded-xl border border-[#dcdfe3] dark:border-[#2e3035] shadow-[0_1px_0_rgba(0,0,0,0.05)] p-5";
const INPUT_CLS =
  "h-9 px-3 text-[13px] rounded-lg border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#222428] text-[#1a1a1a] dark:text-[#f3f4f6] dark:placeholder-[#6b7280] hover:border-[#8c9196] dark:hover:border-[#6b7280] focus-visible:border-[#005bd3] dark:focus-visible:border-[#4790fd] focus-visible:ring-0 transition-colors";
const SELECT_CLS =
  "h-9 text-[13px] rounded-lg border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#222428] text-[#1a1a1a] dark:text-[#f3f4f6] hover:border-[#8c9196] focus:ring-0 focus:border-[#005bd3] dark:focus:border-[#4790fd] transition-colors";
const LABEL_CLS = "text-[13px] font-medium text-[#303030] dark:text-[#d1d5db]";

// ── Section header helper ────────────────────────────────
const SectionHeader = ({ icon: Icon, title, description }) => (
  <div className="flex items-start gap-2.5 mb-4">
    <div className="p-1.5 rounded-lg bg-[#f1f2f4] dark:bg-[#222428] text-[#616161] dark:text-[#9ca3af]">
      <Icon className="w-4 h-4" />
    </div>
    <div>
      <h3 className="text-[14px] font-semibold text-[#1a1a1a] dark:text-[#f3f4f6]">
        {title}
      </h3>
      {description && (
        <p className="text-[12px] text-[#616161] dark:text-[#9ca3af] mt-0.5">
          {description}
        </p>
      )}
    </div>
  </div>
);

// ── Module toggle row helper ─────────────────────────────
const ModuleToggle = ({
  form,
  name,
  icon: Icon,
  title,
  description,
  disabled,
  badge,
  accent = "text-[#616161] dark:text-[#9ca3af]",
}) => (
  <FormField
    control={form.control}
    name={name}
    render={({ field }) => (
      <FormItem className="flex flex-row items-center justify-between gap-3 rounded-lg border border-[#e1e3e5] dark:border-[#2e3035] bg-[#fafafa] dark:bg-[#222428]/50 p-3">
        <div className="space-y-0.5 min-w-0">
          <FormLabel className="text-[13px] font-semibold flex items-center gap-2 text-[#1a1a1a] dark:text-[#f3f4f6]">
            <Icon className={`h-4 w-4 shrink-0 ${accent}`} />
            <span className="truncate">{title}</span>
            {badge && (
              <span className="text-[9px] font-bold text-amber-600 bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/20 uppercase tracking-wider">
                {badge}
              </span>
            )}
          </FormLabel>
          <FormDescription className="text-[10.5px] leading-snug text-[#616161] dark:text-[#9ca3af]">
            {description}
          </FormDescription>
        </div>
        <FormControl>
          <Switch
            checked={field.value}
            onCheckedChange={field.onChange}
            disabled={disabled}
            className="data-[state=checked]:bg-[#1a1a1a] dark:data-[state=checked]:bg-white shrink-0"
          />
        </FormControl>
      </FormItem>
    )}
  />
);

// ── Main Form Component ──────────────────────────────────
export function OrganizationForm({ initialData }) {
  const { industries, salesModels } = useTenantTaxonomy();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { data: session } = useSession();
  const accessToken = session?.accessToken;
  const router = useRouter();

  const isEditMode = !!initialData;

  const form = useForm({
    resolver: zodResolver(formSchema),
    defaultValues: initialData
      ? {
          ...initialData,
          logo: undefined,
          website: initialData.website || "",
          address: initialData.address || "",
          phone: initialData.phone || "",
          email: initialData.email || "",
          city: initialData.city || "",
          subscription_plan: initialData.subscription_plan || undefined,
          subscription_tier: initialData.subscription_tier || undefined,
          billing_cycle: initialData.billing_cycle || undefined,
          subscription_status: initialData.subscription_status || undefined,
          subscription_expiry_date:
            initialData.subscription_expiry_date &&
            !Number.isNaN(
              new Date(initialData.subscription_expiry_date).getTime(),
            ) &&
            initialData.subscription_expiry_date !== "1970-01-01T00:00:00.000Z"
              ? new Date(initialData.subscription_expiry_date)
                  .toISOString()
                  .split("T")[0]
              : "",
          amount: "",
          payment_method: "",
          status: initialData.status || "active",
          owner_name: "",
          owner_password: "",
          owner_phone: "",
          branch_name: "Main Branch",
          bank_accounts: initialData.bank_accounts || [],
          business_type: initialData.industry_key || normalizeToCanonicalIndustry(initialData.business_type),
          business_mode: initialData.sales_model || normalizeToCanonicalSalesModel(initialData.business_mode),
          b2b_sales_enabled:
            initialData.b2b_sales_enabled === undefined
              ? true
              : !!initialData.b2b_sales_enabled,
          shopify_enabled: !!initialData.shopify_enabled,
          woocommerce_enabled: !!initialData.woocommerce_enabled,
          daraz_enabled: !!initialData.daraz_enabled,
          post_office_enabled: !!initialData.post_office_enabled,
          pos_enabled:
            initialData.pos_enabled === undefined
              ? true
              : !!initialData.pos_enabled,
          hrm_enabled: !!initialData.hrm_enabled,
          chatwoot_enabled: !!initialData.chatwoot_enabled,
          custom_ecommerce_enabled: !!initialData.custom_ecommerce_enabled,
          whatsapp_enabled: !!initialData.whatsapp_enabled,
          textlk_enabled: !!initialData.textlk_enabled,
          crm_enabled: !!initialData.crm_enabled,
          loyalty_enabled: !!initialData.loyalty_enabled,
          accounting_enabled:
            initialData.accounting_enabled === undefined
              ? true
              : !!initialData.accounting_enabled,
        }
      : {
          logo: undefined,
          name: "",
          phone: "",
          website: "",
          address: "",
          email: "",
          city: "",
          subscription_plan: undefined,
          subscription_tier: "Essential",
          billing_cycle: "Monthly",
          subscription_status: "Active",
          subscription_expiry_date: "",
          amount: "",
          payment_method: "Bank Transfer",
          status: "active",
          owner_name: "",
          owner_password: "",
          owner_phone: "",
          branch_name: "Main Branch",
          bank_accounts: [],
          loyalty_enabled: false,
          accounting_enabled: true,
          business_type: "retail",
          business_mode: "retail",
          b2b_sales_enabled: false,
          shopify_enabled: false,
          woocommerce_enabled: false,
          daraz_enabled: false,
          post_office_enabled: false,
          pos_enabled: true,
          hrm_enabled: false,
          chatwoot_enabled: false,
          custom_ecommerce_enabled: false,
          whatsapp_enabled: false,
          textlk_enabled: false,
          crm_enabled: false,
        },
  });

  const {
    fields: bankAccounts,
    append: appendBank,
    remove: removeBank,
  } = useFieldArray({
    control: form.control,
    name: "bank_accounts",
  });

  const { clearSavedData } = useFormRestore(
    form,
    isEditMode ? `org-edit-${initialData.id}` : "org-create",
  );

  const logo = form.watch("logo");
  const newLogoPreview = logo ? URL.createObjectURL(logo) : null;
  const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || "";
  const previewUrl =
    newLogoPreview ||
    (initialData?.logo
      ? `${baseUrl.replace("/api/v1", "")}/${initialData.logo}`
      : "");

  const applySalesModelDefaults = (salesModel) => {
    if (isEditMode) return;
    const defaults = {
      retail: { pos: true, b2b: false },
      wholesale: { pos: false, b2b: true },
      hybrid: { pos: true, b2b: true },
      service: { pos: false, b2b: true },
    }[salesModel] || { pos: true, b2b: false };
    form.setValue("pos_enabled", defaults.pos, { shouldDirty: true });
    form.setValue("b2b_sales_enabled", defaults.b2b, { shouldDirty: true });
  };

  async function onSubmit(data) {
    if (!accessToken) {
      return toast.error("Authentication failed. Please log in again.");
    }
    setIsSubmitting(true);

    const formData = new FormData();
    formData.append("name", data.name);
    formData.append("email", data.email);
    formData.append("city", data.city);
    formData.append("phone", data.phone);
    if (data.address) formData.append("address", data.address);
    if (data.website) formData.append("website", data.website);

    formData.append("branch_name", data.branch_name || "Main Branch");
    formData.append("branch_address", data.address || "");
    formData.append("branch_phone", data.phone || "");

    formData.append("owner_name", data.owner_name);
    formData.append("owner_email", data.email);
    if (data.owner_password)
      formData.append("owner_password", data.owner_password);
    formData.append("owner_phone", data.owner_phone || data.phone);

    if (data.subscription_plan)
      formData.append("subscription_plan", data.subscription_plan);
    if (data.subscription_tier)
      formData.append("subscription_tier", data.subscription_tier);
    if (data.billing_cycle)
      formData.append("billing_cycle", data.billing_cycle);
    if (data.subscription_status)
      formData.append("subscription_status", data.subscription_status);
    if (data.subscription_expiry_date)
      formData.append(
        "subscription_expiry_date",
        data.subscription_expiry_date,
      );
    if (data.amount) formData.append("amount", data.amount);
    if (data.payment_method)
      formData.append("payment_method", data.payment_method);
    if (data.bank_accounts?.length)
      formData.append("bank_accounts", JSON.stringify(data.bank_accounts));
    formData.append("status", data.status);
    formData.append("loyalty_enabled", data.loyalty_enabled ? "true" : "false");
    formData.append(
      "accounting_enabled",
      data.accounting_enabled ? "true" : "false",
    );
    formData.append("business_type", data.business_type);
    formData.append("business_mode", data.business_mode);
    formData.append("shopify_enabled", data.shopify_enabled ? "true" : "false");
    formData.append(
      "woocommerce_enabled",
      data.woocommerce_enabled ? "true" : "false",
    );
    formData.append("daraz_enabled", data.daraz_enabled ? "true" : "false");
    formData.append(
      "post_office_enabled",
      data.post_office_enabled ? "true" : "false",
    );
    formData.append("pos_enabled", data.pos_enabled ? "true" : "false");
    formData.append("b2b_sales_enabled", data.b2b_sales_enabled ? "true" : "false");
    formData.append("industry_key", data.business_type);
    formData.append("sales_model", data.business_mode);
    formData.append("hrm_enabled", data.hrm_enabled ? "true" : "false");
    formData.append(
      "chatwoot_enabled",
      data.chatwoot_enabled ? "true" : "false",
    );
    formData.append(
      "custom_ecommerce_enabled",
      data.custom_ecommerce_enabled ? "true" : "false",
    );
    formData.append(
      "whatsapp_enabled",
      data.whatsapp_enabled ? "true" : "false",
    );
    formData.append("textlk_enabled", data.textlk_enabled ? "true" : "false");
    formData.append("crm_enabled", data.crm_enabled ? "true" : "false");
    if (data.logo) formData.append("logo", data.logo);

    const url = isEditMode
      ? `${process.env.NEXT_PUBLIC_API_BASE_URL}/organizations/${initialData.id}`
      : `${process.env.NEXT_PUBLIC_API_BASE_URL}/organizations/create`;

    if (isEditMode) formData.append("_method", "PUT");

    try {
      const response = await fetch(url, {
        method: "POST", // Standardize on POST with _method override
        body: formData,
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(
          errorData.message ||
            `Failed to ${isEditMode ? "update" : "create"} organization.`,
        );
      }

      toast.success(
        `Organization ${isEditMode ? "updated" : "created"} successfully!`,
      );
      clearSavedData();

      // Invalidate settings cache to refresh sidebar and entitlements
      mutate(`${process.env.NEXT_PUBLIC_API_BASE_URL}/settings/global`);

      router.back();
      router.refresh();
    } catch (error) {
      toast.error(error.message || "An unexpected error occurred.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className="min-h-screen bg-[#f1f2f4] dark:bg-[#0f0f11] text-[#1a1a1a] dark:text-[#f3f4f6] -m-6 md:-m-8 pb-24 transition-colors duration-200 animate-page-enter"
      >
        {/* ── SHOPIFY TOP HEADER BAR ─────────────────────────────────────── */}
        <header className="sticky top-0 z-30 bg-[#f1f2f4]/95 dark:bg-[#0f0f11]/95 backdrop-blur-md border-b border-[#e1e3e5] dark:border-[#2a2b2e] transition-colors">
          <div className="w-full max-w-[1536px] mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4">
            {/* Left: Back Navigation & Title */}
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => router.back()}
                className="inline-flex items-center justify-center size-8 rounded-lg border border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#1a1b1e] hover:bg-[#f7f7f7] dark:hover:bg-[#25272c] text-[#303030] dark:text-[#f3f4f6] transition-colors shadow-xs"
                title="Back"
              >
                <ChevronLeft className="size-4.5" />
              </button>
              <h1 className="text-base sm:text-lg font-bold tracking-tight text-[#1a1a1a] dark:text-[#f3f4f6] truncate">
                {isEditMode ? "Edit organization" : "Add organization"}
              </h1>
            </div>

            {/* Right: Discard & Save */}
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => router.back()}
                disabled={isSubmitting}
                className="h-8 px-3 text-[13px] font-medium border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#1a1b1e] hover:bg-[#f7f7f7] dark:hover:bg-[#25272c] text-[#303030] dark:text-[#f3f4f6] shadow-xs rounded-lg transition-colors"
              >
                Discard
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isSubmitting}
                className="h-8 px-4 text-[13px] font-semibold bg-[#1a1a1a] dark:bg-white hover:bg-[#303030] dark:hover:bg-[#e1e3e5] text-white dark:text-[#1a1a1a] shadow-sm rounded-lg transition-all"
              >
                {isSubmitting ? (
                  <Loader2 className="size-3.5 mr-1.5 animate-spin" />
                ) : null}
                {isEditMode ? "Save changes" : "Create organization"}
              </Button>
            </div>
          </div>
        </header>

        {/* ── MAIN WORKSPACE ─────────────────────────────────────────────── */}
        <main className="w-full max-w-[1536px] mx-auto px-4 sm:px-6 lg:px-8 pt-6">
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_330px] xl:grid-cols-[1fr_370px] gap-6 items-start">
            {/* ════════════════ LEFT MAIN COLUMN ════════════════ */}
            <div className="space-y-6 min-w-0">
              {/* 1. BUSINESS DETAILS */}
              <div className={CARD_CLS}>
                <SectionHeader
                  icon={Building}
                  title="Business details"
                  description="Core business identity and contact information"
                />
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className={LABEL_CLS}>
                          Business name <span className="text-red-500">*</span>
                        </FormLabel>
                        <FormControl>
                          <Input
                            placeholder="e.g. Apex Global"
                            className={INPUT_CLS}
                            {...field}
                            disabled={isSubmitting}
                          />
                        </FormControl>
                        <FormMessage className="text-xs" />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className={LABEL_CLS}>
                          Business email <span className="text-red-500">*</span>
                        </FormLabel>
                        <FormControl>
                          <Input
                            type="email"
                            placeholder="contact@business.com"
                            className={INPUT_CLS}
                            {...field}
                            disabled={isSubmitting || isEditMode}
                          />
                        </FormControl>
                        <FormMessage className="text-xs" />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="phone"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className={LABEL_CLS}>
                          Contact phone <span className="text-red-500">*</span>
                        </FormLabel>
                        <FormControl>
                          <Input
                            type="tel"
                            placeholder="+1234567890"
                            className={INPUT_CLS}
                            {...field}
                            disabled={isSubmitting}
                          />
                        </FormControl>
                        <FormMessage className="text-xs" />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
                  <FormField
                    control={form.control}
                    name="address"
                    render={({ field }) => (
                      <FormItem className="md:col-span-2">
                        <FormLabel className={LABEL_CLS}>
                          Headquarters address
                        </FormLabel>
                        <FormControl>
                          <Input
                            placeholder="Full physical address..."
                            className={INPUT_CLS}
                            {...field}
                            disabled={isSubmitting}
                          />
                        </FormControl>
                        <FormMessage className="text-xs" />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="city"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className={LABEL_CLS}>
                          City <span className="text-red-500">*</span>
                        </FormLabel>
                        <FormControl>
                          <Input
                            placeholder="e.g. Colombo"
                            className={INPUT_CLS}
                            {...field}
                            disabled={isSubmitting}
                          />
                        </FormControl>
                        <FormMessage className="text-xs" />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
                  <FormField
                    control={form.control}
                    name="website"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className={LABEL_CLS}>Website</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="https://www.business.com"
                            className={INPUT_CLS}
                            {...field}
                            disabled={isSubmitting}
                          />
                        </FormControl>
                        <FormMessage className="text-xs" />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                  <FormField
                    control={form.control}
                    name="business_type"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className={LABEL_CLS}>
                          Business category{" "}
                          <span className="text-red-500">*</span>
                        </FormLabel>
                        <Select
                          onValueChange={(value) => {
                            field.onChange(value);
                            if (!isEditMode) {
                              const defaultModel = industries.find((item) => item.key === value)?.defaultSalesModel || "retail";
                              form.setValue("business_mode", defaultModel, { shouldDirty: true });
                              applySalesModelDefaults(defaultModel);
                            }
                          }}
                          value={field.value}
                        >
                          <FormControl>
                            <SelectTrigger className={SELECT_CLS}>
                              <SelectValue placeholder="Select type" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent className="max-h-72">
                            {industries.map((ind) => (
                              <SelectItem key={ind.key} value={ind.key}>
                                {ind.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage className="text-xs" />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="business_mode"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className={LABEL_CLS}>
                          Operation mode <span className="text-red-500">*</span>
                        </FormLabel>
                        <Select
                          onValueChange={(value) => {
                            field.onChange(value);
                            applySalesModelDefaults(value);
                          }}
                          value={field.value}
                        >
                          <FormControl>
                            <SelectTrigger className={SELECT_CLS}>
                              <SelectValue placeholder="Select mode" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {salesModels.map((sm) => (
                              <SelectItem key={sm.key} value={sm.key}>
                                {sm.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage className="text-xs" />
                      </FormItem>
                    )}
                  />
                </div>
              </div>

              {/* 2. PRIMARY ADMINISTRATOR */}
              {!isEditMode && (
                <div className={CARD_CLS}>
                  <SectionHeader
                    icon={Shield}
                    title="Primary administrator"
                    description="Root account and default branch setup"
                  />
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <FormField
                      control={form.control}
                      name="owner_name"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className={LABEL_CLS}>
                            Manager name
                          </FormLabel>
                          <FormControl>
                            <Input
                              placeholder="Primary login name"
                              className={INPUT_CLS}
                              {...field}
                              disabled={isSubmitting}
                            />
                          </FormControl>
                          <FormMessage className="text-xs" />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="owner_password"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className={LABEL_CLS}>
                            Secure password
                          </FormLabel>
                          <FormControl>
                            <Input
                              type="password"
                              placeholder="••••••••"
                              className={INPUT_CLS}
                              {...field}
                              disabled={isSubmitting}
                            />
                          </FormControl>
                          <FormMessage className="text-xs" />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="branch_name"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className={LABEL_CLS}>
                            Main branch name
                          </FormLabel>
                          <FormControl>
                            <Input
                              placeholder="e.g. Main Hub"
                              className={INPUT_CLS}
                              {...field}
                              disabled={isSubmitting}
                            />
                          </FormControl>
                          <FormMessage className="text-xs" />
                        </FormItem>
                      )}
                    />
                  </div>
                </div>
              )}

              {/* 3. SUBSCRIPTION SETUP */}
              <div className={CARD_CLS}>
                <SectionHeader
                  icon={Calendar}
                  title="Subscription setup"
                  description="Plan management and billing cycles"
                />
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <FormField
                    control={form.control}
                    name="subscription_tier"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className={LABEL_CLS}>Plan tier</FormLabel>
                        <Select
                          onValueChange={field.onChange}
                          value={field.value}
                        >
                          <FormControl>
                            <SelectTrigger className={SELECT_CLS}>
                              <SelectValue placeholder="Identify plan" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="Essential">
                              Basic Edition
                            </SelectItem>
                            <SelectItem value="Professional">
                              Professional
                            </SelectItem>
                            <SelectItem value="Enterprise">
                              Enterprise Elite
                            </SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage className="text-xs" />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="billing_cycle"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className={LABEL_CLS}>
                          Billing cycle
                        </FormLabel>
                        <Select
                          onValueChange={field.onChange}
                          value={field.value}
                        >
                          <FormControl>
                            <SelectTrigger className={SELECT_CLS}>
                              <SelectValue placeholder="Select cycle" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="Monthly">Monthly</SelectItem>
                            <SelectItem value="Yearly">
                              Yearly (Save 20%)
                            </SelectItem>
                            <SelectItem value="Lifetime">
                              Lifetime License
                            </SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage className="text-xs" />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="amount"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className={LABEL_CLS}>
                          Billing amount
                        </FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            placeholder="0.00"
                            className={INPUT_CLS}
                            {...field}
                            disabled={isSubmitting}
                          />
                        </FormControl>
                        <FormMessage className="text-xs" />
                      </FormItem>
                    )}
                  />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
                  <FormField
                    control={form.control}
                    name="subscription_expiry_date"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className={LABEL_CLS}>Expiry date</FormLabel>
                        <FormControl>
                          <Input
                            type="date"
                            className={INPUT_CLS}
                            {...field}
                            disabled={isSubmitting}
                          />
                        </FormControl>
                        <FormMessage className="text-xs" />
                      </FormItem>
                    )}
                  />
                </div>
              </div>

              {/* 4. BANK ACCOUNTS */}
              <div className={CARD_CLS}>
                <div className="flex items-center justify-between mb-4">
                  <SectionHeader
                    icon={CreditCard}
                    title="Bank accounts"
                    description="Corporate accounts for financial settlements"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 text-[13px] border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#1a1b1e] hover:bg-[#f7f7f7] dark:hover:bg-[#25272c] shadow-xs rounded-lg"
                    onClick={() =>
                      appendBank({
                        name: "",
                        accountNo: "",
                        currency: "LKR",
                        status: "active",
                      })
                    }
                  >
                    <Plus className="h-3.5 w-3.5 mr-1.5" /> Add account
                  </Button>
                </div>

                {bankAccounts.length === 0 ? (
                  <div className="text-center py-10 rounded-xl border border-dashed border-[#c9cccf] dark:border-[#383a40] bg-[#fafafa]/50 dark:bg-[#222428]/40">
                    <CreditCard className="h-8 w-8 mx-auto text-[#8c9196] dark:text-[#6b7280] mb-3" />
                    <p className="text-[13px] font-medium text-[#616161] dark:text-[#9ca3af]">
                      No accounts registered
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {bankAccounts.map((field, index) => (
                      <div
                        key={field.id}
                        className="p-4 rounded-xl border border-[#e1e3e5] dark:border-[#2e3035] bg-[#fafafa]/50 dark:bg-[#222428]/40 relative group"
                      >
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="absolute top-2 right-2 h-7 w-7 text-[#8c9196] hover:text-red-500 opacity-0 group-hover:opacity-100"
                          onClick={() => removeBank(index)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                        <span className="text-[11px] font-semibold text-[#1a1a1a] dark:text-[#f3f4f6] bg-[#e1e3e5] dark:bg-[#2e3035] px-2 py-0.5 rounded block w-fit mb-3">
                          Account {index + 1}
                        </span>
                        <div className="space-y-3">
                          <FormField
                            control={form.control}
                            name={`bank_accounts.${index}.name`}
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel className="text-xs font-medium">
                                  Bank name
                                </FormLabel>
                                <FormControl>
                                  <Input
                                    placeholder="Bank name"
                                    className="h-8 text-xs rounded-lg border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#222428]"
                                    {...field}
                                  />
                                </FormControl>
                              </FormItem>
                            )}
                          />
                          <div className="grid grid-cols-2 gap-2">
                            <FormField
                              control={form.control}
                              name={`bank_accounts.${index}.accountNo`}
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel className="text-xs font-medium">
                                    Account no
                                  </FormLabel>
                                  <FormControl>
                                    <Input
                                      placeholder="Account #"
                                      className="h-8 text-xs font-mono rounded-lg border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#222428]"
                                      {...field}
                                    />
                                  </FormControl>
                                </FormItem>
                              )}
                            />
                            <FormField
                              control={form.control}
                              name={`bank_accounts.${index}.currency`}
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel className="text-xs font-medium">
                                    Currency
                                  </FormLabel>
                                  <Select
                                    onValueChange={field.onChange}
                                    value={field.value}
                                  >
                                    <FormControl>
                                      <SelectTrigger className="h-8 text-xs rounded-lg border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#222428]">
                                        <SelectValue placeholder="CUR" />
                                      </SelectTrigger>
                                    </FormControl>
                                    <SelectContent>
                                      <SelectItem value="LKR">LKR</SelectItem>
                                      <SelectItem value="USD">USD</SelectItem>
                                      <SelectItem value="EUR">EUR</SelectItem>
                                    </SelectContent>
                                  </Select>
                                </FormItem>
                              )}
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* ════════════════ RIGHT SIDEBAR COLUMN ════════════════ */}
            <div className="space-y-6">
              {/* 1. STATUS CARD */}
              <div className={CARD_CLS}>
                <h2 className="text-[14px] font-semibold text-[#1a1a1a] dark:text-[#f3f4f6] mb-3">
                  Status
                </h2>
                <FormField
                  control={form.control}
                  name="status"
                  render={({ field }) => (
                    <FormItem className="space-y-2">
                      <div className="relative">
                        <Select
                          onValueChange={field.onChange}
                          value={field.value}
                        >
                          <FormControl>
                            <SelectTrigger
                              className={`${SELECT_CLS} appearance-none pr-8`}
                            >
                              <SelectValue placeholder="Select status" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="active">Active</SelectItem>
                            <SelectItem value="suspended">Suspended</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <p className="text-[12px] text-[#616161] dark:text-[#9ca3af]">
                        {field.value === "active"
                          ? "This organization is live and all users can sign in."
                          : "Access is suspended for every user in this organization."}
                      </p>
                      <FormMessage className="text-xs" />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="subscription_status"
                  render={({ field }) => (
                    <FormItem className="space-y-1.5 mt-3 pt-3 border-t border-[#f1f2f4] dark:border-[#2e3035]">
                      <FormLabel className={LABEL_CLS}>
                        Payment status
                      </FormLabel>
                      <Select
                        onValueChange={field.onChange}
                        value={field.value}
                      >
                        <FormControl>
                          <SelectTrigger className={SELECT_CLS}>
                            <SelectValue placeholder="Status" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="Active">Active</SelectItem>
                          <SelectItem value="Trial">Trial Period</SelectItem>
                          <SelectItem value="Expired">Payment Due</SelectItem>
                          <SelectItem value="Suspended">Paused</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage className="text-xs" />
                    </FormItem>
                  )}
                />
              </div>

              {/* 2. BRAND IDENTITY */}
              <div className={CARD_CLS}>
                <h2 className="text-[14px] font-semibold text-[#1a1a1a] dark:text-[#f3f4f6] mb-1">
                  Brand identity
                </h2>
                <p className="text-[12px] text-[#616161] dark:text-[#9ca3af] mb-4">
                  Organization logo
                </p>
                <FormField
                  control={form.control}
                  name="logo"
                  render={({ field }) => (
                    <FormItem>
                      <div className="flex flex-col items-center gap-3">
                        <Avatar className="w-24 h-24 rounded-xl border border-[#e1e3e5] dark:border-[#2e3035] shadow-xs">
                          <AvatarImage
                            src={previewUrl}
                            alt="Logo"
                            className="object-cover"
                          />
                          <AvatarFallback className="bg-[#f1f2f4] dark:bg-[#222428] text-[#8c9196] dark:text-[#6b7280] rounded-xl">
                            <Building className="w-10 h-10 opacity-30" />
                          </AvatarFallback>
                        </Avatar>

                        <FormControl>
                          <Input
                            type="file"
                            accept="image/png, image/jpeg, image/webp"
                            className="hidden"
                            id="file-upload"
                            onChange={(e) =>
                              field.onChange(e.target.files?.[0] ?? null)
                            }
                            disabled={isSubmitting}
                          />
                        </FormControl>
                        <Button
                          asChild
                          variant="outline"
                          size="sm"
                          className="h-8 text-[13px] border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#1a1b1e] hover:bg-[#f7f7f7] dark:hover:bg-[#25272c] shadow-xs rounded-lg"
                          disabled={isSubmitting}
                        >
                          <label htmlFor="file-upload">
                            {previewUrl ? "Change logo" : "Upload logo"}
                          </label>
                        </Button>
                        <p className="text-[11px] text-[#616161] dark:text-[#9ca3af] text-center">
                          Square PNG or WEBP (Max 5MB)
                        </p>
                      </div>
                      <FormMessage className="text-center mt-2 text-xs" />
                    </FormItem>
                  )}
                />
              </div>

              {/* 3. MODULES */}
              <div className={CARD_CLS}>
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="text-[14px] font-semibold text-[#1a1a1a] dark:text-[#f3f4f6]">
                      Modules
                    </h2>
                    <p className="text-[12px] text-[#616161] dark:text-[#9ca3af] mt-0.5">
                      Enable the features this business needs
                    </p>
                  </div>
                  <Settings2 className="size-4 text-[#8c9196] dark:text-[#6b7280]" />
                </div>

                <div className="space-y-2.5">
                  <ModuleToggle
                    form={form}
                    name="pos_enabled"
                    icon={Monitor}
                    title="Retail Counter Point of Sale (POS)"
                    description="Enable retail cash counter and barcode checkout"
                    accent="text-[#005bd3] dark:text-[#4790fd]"
                  />
                  <ModuleToggle
                    form={form}
                    name="b2b_sales_enabled"
                    icon={Briefcase}
                    title="B2B Commercial Sales & Orders"
                    description="Enable Quotations, Sales Orders, Delivery Notes, and Wholesale Invoices"
                    accent="text-emerald-600 dark:text-emerald-400"
                  />
                  <ModuleToggle
                    form={form}
                    name="accounting_enabled"
                    icon={Landmark}
                    title="Accounting Module"
                    description="Enable accounting features & general ledger access"
                  />
                  <ModuleToggle
                    form={form}
                    name="loyalty_enabled"
                    icon={Gift}
                    title="Loyalty System"
                    description="Enable customer points and rewards"
                    accent="text-amber-600 dark:text-amber-400"
                  />
                  <ModuleToggle
                    form={form}
                    name="shopify_enabled"
                    icon={Layout}
                    title="Shopify Integration"
                    description="Enable Shopify POS & Inventory sync"
                  />
                  <ModuleToggle
                    form={form}
                    name="woocommerce_enabled"
                    icon={Store}
                    title="WooCommerce Integration"
                    description="WordPress WooCommerce two-way sync"
                    accent="text-violet-600 dark:text-violet-400"
                  />
                  <ModuleToggle
                    form={form}
                    name="daraz_enabled"
                    icon={Store}
                    title="Daraz Integration"
                    description="Daraz manual sales channel & sync"
                    accent="text-orange-600 dark:text-orange-400"
                  />
                  <ModuleToggle
                    form={form}
                    name="post_office_enabled"
                    icon={Store}
                    title="Post Office Integration"
                    description="Post Office sales processing & tracking"
                    accent="text-red-600 dark:text-red-400"
                  />
                  <ModuleToggle
                    form={form}
                    name="hrm_enabled"
                    icon={User}
                    title="HRM & Payroll"
                    description="Staff orchestration and payroll"
                    accent="text-teal-600 dark:text-teal-400"
                  />
                  <ModuleToggle
                    form={form}
                    name="custom_ecommerce_enabled"
                    icon={Globe}
                    title="Custom E-Commerce"
                    description="Headless e-commerce sync & webhooks"
                  />
                  <ModuleToggle
                    form={form}
                    name="whatsapp_enabled"
                    icon={Phone}
                    title="WhatsApp CRM"
                    description="WhatsApp Cloud API / Chatwoot"
                    accent="text-blue-600 dark:text-blue-400"
                  />
                  <ModuleToggle
                    form={form}
                    name="crm_enabled"
                    icon={Briefcase}
                    title="Pipeline CRM"
                    description="Pipeline CRM module in the sales workflow"
                  />
                  <ModuleToggle
                    form={form}
                    name="textlk_enabled"
                    icon={Zap}
                    title="Text.lk SMS Integration"
                    description="Sri Lankan bulk SMS broadcasting"
                    accent="text-indigo-600 dark:text-indigo-400"
                  />
                  <ModuleToggle
                    form={form}
                    name="chatwoot_enabled"
                    icon={Monitor}
                    title="Chatwoot CRM"
                    description="Chatwoot CRM integration and SSO"
                    disabled
                    badge="In development"
                    accent="text-blue-600 dark:text-blue-400"
                  />
                </div>
              </div>
            </div>
          </div>
        </main>
      </form>
    </Form>
  );
}
