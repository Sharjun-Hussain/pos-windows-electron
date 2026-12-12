"use client";

import {
  Building2,
  Clock,
  Globe,
  Info,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Upload,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useSettings } from "@/app/hooks/swr/useSettings";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { usePermission } from "@/hooks/use-permission";
import { useTenantTaxonomy } from "@/hooks/useTenantTaxonomy";
import { PERMISSIONS } from "@/lib/permissions";
import { normalizeToCanonicalIndustry } from "@/lib/taxonomy";
import { cn } from "@/lib/utils";
import {
  inputCls as baseInputCls,
  selectTriggerCls as baseSelectTriggerCls,
  fieldLabelCls,
  SaveBar,
  SectionHeader,
  SettingsCard,
} from "./settings-primitives";

export function BusinessSettings() {
  const { industries } = useTenantTaxonomy();
  const { hasPermission } = usePermission();
  const { useBusinessSettings, updateBusinessSettings, uploadLogo } =
    useSettings();
  const { data: response, isLoading } = useBusinessSettings();
  const [logoFile, setLogoFile] = useState(null);
  const [logoPreview, setLogoPreview] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [formData, setFormData] = useState({
    businessName: "",
    taxId: "",
    businessType: "retail",
    website: "",
    email: "",
    phone: "",
    address: "",
    city: "",
    state: "",
    zipCode: "",
    shopify_enabled: false,
    daraz_enabled: false,
    post_office_enabled: false,
    whatsapp_enabled: false,
    textlk_enabled: false,
    opening_time: "08:00",
    closing_time: "20:00",
    logo_deleted: false,
  });

  useEffect(() => {
    if (response?.data) {
      const org = response.data;
      setFormData({
        businessName: org.name || "",
        taxId: org.tax_id || "",
        businessType:
          org.industry_key || normalizeToCanonicalIndustry(org.business_type),
        website: org.website || "",
        email: org.email || "",
        phone: org.phone || "",
        address: org.address || "",
        city: org.city || "",
        state: org.state || "",
        zipCode: org.zip_code || "",
        shopify_enabled: !!org.shopify_enabled,
        daraz_enabled: !!org.daraz_enabled,
        post_office_enabled: !!org.post_office_enabled,
        whatsapp_enabled: !!org.whatsapp_enabled,
        textlk_enabled: !!org.textlk_enabled,
        opening_time: org.opening_time || "08:00",
        closing_time: org.closing_time || "20:00",
        logo_deleted: false,
      });
      if (org.logo)
        setLogoPreview(
          `${process.env.NEXT_PUBLIC_API_BASE_URL.replace("/api/v1", "")}/${org.logo}`,
        );
    }
  }, [response]);

  const validateForm = () => {
    const errors = [];

    // Business Name — required, min 2 chars
    const name = formData.businessName.trim();
    if (!name) {
      errors.push("Business name is required");
    } else if (name.length < 2) {
      errors.push("Business name must be at least 2 characters");
    }

    // Email — optional, but must be valid if provided
    const email = formData.email.trim();
    if (email) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email))
        errors.push("Please enter a valid business email address");
    }

    // Phone — optional, but must match allowed characters if provided
    const phone = formData.phone.trim();
    if (phone) {
      const phoneRegex = /^[\d+() -]+$/;
      if (!phoneRegex.test(phone))
        errors.push(
          "Phone number contains invalid characters (use digits, +, -, spaces, or parentheses)",
        );
    }

    const website = formData.website.trim();
    if (website) {
      let urlToTest = website;
      if (!/^https?:\/\//i.test(urlToTest)) {
        urlToTest = `https://${urlToTest}`;
      }
      try {
        new URL(urlToTest);
      } catch {
        errors.push("Please enter a valid website URL (e.g. www.example.com)");
      }
    }

    return errors;
  };

  const handleSave = async () => {
    if (!hasPermission(PERMISSIONS.SETTINGS_BUSINESS)) {
      toast.error("You do not have permission to modify business settings");
      return;
    }

    // Run client-side validation first
    const errors = validateForm();
    if (errors.length > 0) {
      errors.forEach((err) => {
        toast.error(err);
      });
      return;
    }

    setIsSaving(true);
    let finalWebsite = formData.website.trim();
    if (finalWebsite && !/^https?:\/\//i.test(finalWebsite)) {
      finalWebsite = `https://${finalWebsite}`;
    }

    const payload = {
      name: formData.businessName.trim(),
      tax_id: formData.taxId,
      business_type: formData.businessType,
      website: finalWebsite,
      email: formData.email.trim(),
      phone: formData.phone.trim(),
      address: formData.address,
      city: formData.city,
      state: formData.state,
      zip_code: formData.zipCode,
      shopify_enabled: formData.shopify_enabled,
      daraz_enabled: formData.daraz_enabled,
      post_office_enabled: formData.post_office_enabled,
      whatsapp_enabled: formData.whatsapp_enabled,
      textlk_enabled: formData.textlk_enabled,
      opening_time: formData.opening_time || "08:00",
      closing_time: formData.closing_time || "20:00",
    };
    if (formData.logo_deleted) {
      payload.logo = null;
    }
    const result = await updateBusinessSettings(payload);
    if (logoFile) {
      const logoResult = await uploadLogo(logoFile);
      if (!logoResult.success)
        toast.error(`Failed to synchronize brand logo: ${logoResult.error}`);
    }
    if (result.success)
      toast.success("Business identity synchronized successfully");
    else toast.error(result.error || "Failed to synchronize identity");
    setIsSaving(false);
  };

  const handleLogoChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024)
        return toast.error("Asset size exceeds 2MB structural limit");
      setLogoFile(file);
      setLogoPreview(URL.createObjectURL(file));
      updateField("logo_deleted", false);
      toast.info("Brand asset updated. Save to persist.");
    }
  };

  const handleRemoveLogo = () => {
    setLogoFile(null);
    setLogoPreview(null);
    updateField("logo_deleted", true);
    // Reset file input
    const fileInput = document.getElementById("logo-upload");
    if (fileInput) fileInput.value = "";
  };

  const inputCls = cn(baseInputCls, "focus-visible:ring-emerald-500/30");
  const selectTriggerCls = cn(
    baseSelectTriggerCls,
    "focus-visible:ring-emerald-500/30",
  );

  const updateField = (field, value) =>
    setFormData((prev) => ({ ...prev, [field]: value }));

  if (isLoading)
    return (
      <div className="flex justify-center p-12">
        <Loader2 className="w-8 h-8 animate-spin text-emerald-600/70" />
      </div>
    );

  return (
    <div className="w-full space-y-4">
      {/* Brand & Core Identity */}
      <SettingsCard
        className="animate-in slide-in-from-bottom-4 fade-in duration-500"
        style={{ animationFillMode: "both", animationDelay: "100ms" }}
        bodyClassName="p-4 sm:p-5 sm:p-8"
      >
        <SectionHeader
          icon={Building2}
          title="Business Profile"
          description="Manage your company details, logo and contact information"
        />

        <div className="flex flex-col lg:flex-row gap-4 mt-6">
          {/* Logo Uploader */}
          <div className="flex flex-col items-center gap-3 w-full lg:w-[200px] shrink-0">
            <div className="relative w-full aspect-square border-2 border-dashed border-gray-200/80 dark:border-white/[0.07] rounded-lg bg-gray-50/50 dark:bg-[#16171a] overflow-hidden group hover:bg-gray-50 dark:hover:bg-[#202226] transition-colors">
              {logoPreview ? (
                <>
                  <img
                    src={logoPreview}
                    alt="Business logo"
                    className="absolute inset-0 w-full h-full object-contain p-4 group-hover:scale-[1.02] transition-transform"
                  />
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={handleRemoveLogo}
                      className="h-8 text-xs font-semibold shadow-md"
                    >
                      Remove
                    </Button>
                  </div>
                </>
              ) : (
                <div
                  className="absolute inset-0 flex flex-col items-center justify-center cursor-pointer pointer-events-auto"
                  onClick={() => document.getElementById("logo-upload").click()}
                >
                  <Upload className="w-6 h-6 text-gray-300 dark:text-gray-600 mb-3 group-hover:text-emerald-500 transition-colors" />
                  <span className="text-[11.5px] font-medium text-gray-500 dark:text-gray-400">
                    Click to upload
                  </span>
                </div>
              )}
            </div>
            <input
              type="file"
              id="logo-upload"
              className="hidden"
              accept="image/*"
              onChange={handleLogoChange}
            />
            <Button
              asChild
              variant="outline"
              size="sm"
              className="h-9 w-full px-4 rounded-md border border-gray-200/80 dark:border-white/[0.07] bg-white dark:bg-[#16171a] font-semibold text-[13px] transition-all shadow-none"
            >
              <label htmlFor="logo-upload" className="cursor-pointer">
                {logoPreview ? "Change Logo" : "Upload Logo"}
              </label>
            </Button>
          </div>

          {/* Form Fields */}
          <div className="flex-1 space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:p-5">
              <div className="space-y-2">
                <Label className={fieldLabelCls}>
                  Business Name <span className="text-red-500">*</span>
                </Label>
                <Input
                  value={formData.businessName}
                  onChange={(e) => updateField("businessName", e.target.value)}
                  placeholder="e.g. Acme Corp"
                  className={inputCls}
                />
              </div>
              <div className="space-y-2">
                <Label className={fieldLabelCls}>Tax ID</Label>
                <Input
                  value={formData.taxId}
                  onChange={(e) => updateField("taxId", e.target.value)}
                  placeholder="e.g. 123456789"
                  className={inputCls}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:p-5">
              <div className="space-y-2">
                <Label className={fieldLabelCls}>Industry</Label>
                <Select
                  value={formData.businessType}
                  onValueChange={(v) => updateField("businessType", v)}
                >
                  <SelectTrigger className={selectTriggerCls}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="rounded-lg border-gray-200/80 dark:border-white/[0.08] bg-white dark:bg-[#1a1b1e] shadow-xl max-h-72">
                    {industries.map((ind) => (
                      <SelectItem
                        key={ind.key}
                        value={ind.key}
                        className="text-sm font-medium"
                      >
                        {ind.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label className={fieldLabelCls}>Website</Label>
                <div className="relative">
                  <Globe className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 dark:text-gray-500" />
                  <Input
                    value={formData.website}
                    onChange={(e) => updateField("website", e.target.value)}
                    placeholder="https://www.example.com"
                    className={cn(inputCls, "pl-10")}
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:p-5 pt-3 border-t border-gray-100 dark:border-white/[0.06]">
              <div className="space-y-2">
                <div className="flex items-center gap-1.5">
                  <Label className={fieldLabelCls}>Business Email</Label>
                  <div className="group relative flex items-center">
                    <Info className="w-3.5 h-3.5 text-emerald-500/70 cursor-help hover:text-emerald-600 transition-colors" />
                    <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 w-max max-w-[200px] whitespace-normal opacity-0 group-hover:opacity-100 transition-opacity bg-gray-900 dark:bg-gray-800 text-white text-[11px] font-medium px-3 py-2 rounded border border-gray-700 pointer-events-none z-50 shadow-xl transform scale-95 group-hover:scale-100 duration-150">
                      Used for invoices and public docs. This does NOT change
                      your login credentials.
                      <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-slate-900 dark:border-t-slate-800"></div>
                    </div>
                  </div>
                </div>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 dark:text-gray-500" />
                  <Input
                    type="email"
                    value={formData.email}
                    onChange={(e) => updateField("email", e.target.value)}
                    placeholder="contact@organization.com"
                    className={cn(inputCls, "pl-10")}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label className={fieldLabelCls}>Contact Phone</Label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 dark:text-gray-500" />
                  <Input
                    type="tel"
                    value={formData.phone}
                    onChange={(e) => updateField("phone", e.target.value)}
                    placeholder="+1 555 000 1234"
                    className={cn(inputCls, "pl-10")}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </SettingsCard>

      {/* Primary Address */}
      <SettingsCard
        className="animate-in slide-in-from-bottom-4 fade-in duration-500"
        style={{ animationFillMode: "both", animationDelay: "200ms" }}
        bodyClassName="p-4 sm:p-5 sm:p-8"
      >
        <SectionHeader
          icon={MapPin}
          title="Business Address"
          description="Address used on invoices and shipping labels"
        />

        <div className="space-y-4 mt-6">
          <div className="space-y-2">
            <Label className={fieldLabelCls}>Headquarters Address</Label>
            <Input
              placeholder="e.g. 123 Main Street"
              value={formData.address}
              onChange={(e) => updateField("address", e.target.value)}
              className={inputCls}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:p-5">
            {[
              { key: "city", placeholder: "e.g. Colombo", label: "City" },
              {
                key: "state",
                placeholder: "e.g. Western Province",
                label: "State",
              },
              { key: "zipCode", placeholder: "e.g. 00100", label: "Zip Code" },
            ].map((f) => (
              <div key={f.key} className="space-y-2">
                <Label className={fieldLabelCls}>{f.label}</Label>
                <Input
                  placeholder={f.placeholder}
                  value={formData[f.key]}
                  onChange={(e) => updateField(f.key, e.target.value)}
                  className={inputCls}
                />
              </div>
            ))}
          </div>
        </div>
      </SettingsCard>

      {/* Store Operating Hours */}
      <SettingsCard
        className="animate-in slide-in-from-bottom-4 fade-in duration-500"
        style={{ animationFillMode: "both", animationDelay: "250ms" }}
        bodyClassName="p-4 sm:p-5 sm:p-8"
      >
        <SectionHeader
          icon={Clock}
          title="Store Operating Hours"
          description="Set your physical shop opening and closing times"
        />

        <div className="space-y-4 mt-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:p-5">
            <div className="space-y-2">
              <Label className={fieldLabelCls}>Shop Opening Time</Label>
              <div className="relative">
                <Clock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 dark:text-gray-500" />
                <Input
                  type="time"
                  value={formData.opening_time}
                  onChange={(e) => updateField("opening_time", e.target.value)}
                  className={cn(inputCls, "pl-10")}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label className={fieldLabelCls}>Shop Closing Time</Label>
              <div className="relative">
                <Clock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 dark:text-gray-500" />
                <Input
                  type="time"
                  value={formData.closing_time}
                  onChange={(e) => updateField("closing_time", e.target.value)}
                  className={cn(inputCls, "pl-10")}
                />
              </div>
            </div>
          </div>
        </div>
      </SettingsCard>

      {/* Footer Actions */}
      <div
        className="flex justify-end pt-2 pb-8 animate-in slide-in-from-bottom-4 fade-in duration-500"
        style={{ animationFillMode: "both", animationDelay: "300ms" }}
      >
        <SaveBar onSave={handleSave} isSaving={isSaving} className="pt-0" />
      </div>
    </div>
  );
}
