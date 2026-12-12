"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useSettings } from "@/app/hooks/swr/useSettings";
import { toast } from "sonner";
import { Save, Upload, Loader2, Store, Globe, Phone, Mail, MapPin, Building2, Fingerprint, Info, Clock } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

import { usePermission } from "@/hooks/use-permission";
import { PERMISSIONS } from "@/lib/permissions";
import { normalizeToCanonicalIndustry } from "@/lib/taxonomy";
import { useTenantTaxonomy } from "@/hooks/useTenantTaxonomy";

export function BusinessSettings() {
  const { industries } = useTenantTaxonomy();
  const { hasPermission, hasRole } = usePermission();
  const { useBusinessSettings, updateBusinessSettings, uploadLogo } = useSettings();
  const { data: response, isLoading } = useBusinessSettings();
  const [logoFile, setLogoFile] = useState(null);
  const [logoPreview, setLogoPreview] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [formData, setFormData] = useState({
    businessName: '', taxId: '', businessType: 'retail',
    website: '', email: '', phone: '', address: '', city: '', state: '', zipCode: '',
    shopify_enabled: false, daraz_enabled: false, post_office_enabled: false, whatsapp_enabled: false, textlk_enabled: false,
    opening_time: '08:00', closing_time: '20:00',
    logo_deleted: false
  });

  useEffect(() => {
    if (response?.data) {
      const org = response.data;
      setFormData({
        businessName: org.name || '', taxId: org.tax_id || '',
        businessType: org.industry_key || normalizeToCanonicalIndustry(org.business_type), website: org.website || '',
        email: org.email || '', phone: org.phone || '', address: org.address || '',
        city: org.city || '', state: org.state || '', zipCode: org.zip_code || '',
        shopify_enabled: !!org.shopify_enabled, daraz_enabled: !!org.daraz_enabled, post_office_enabled: !!org.post_office_enabled, whatsapp_enabled: !!org.whatsapp_enabled,
        textlk_enabled: !!org.textlk_enabled, opening_time: org.opening_time || '08:00', closing_time: org.closing_time || '20:00', logo_deleted: false
      });
      if (org.logo) setLogoPreview(`${process.env.NEXT_PUBLIC_API_BASE_URL.replace('/api/v1', '')}/${org.logo}`);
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
      if (!emailRegex.test(email)) errors.push("Please enter a valid business email address");
    }

    // Phone — optional, but must match allowed characters if provided
    const phone = formData.phone.trim();
    if (phone) {
      const phoneRegex = /^[\d+() -]+$/;
      if (!phoneRegex.test(phone)) errors.push("Phone number contains invalid characters (use digits, +, -, spaces, or parentheses)");
    }

    const website = formData.website.trim();
    if (website) {
      let urlToTest = website;
      if (!/^https?:\/\//i.test(urlToTest)) {
        urlToTest = 'https://' + urlToTest;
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
      errors.forEach(err => toast.error(err));
      return;
    }

    setIsSaving(true);
    let finalWebsite = formData.website.trim();
    if (finalWebsite && !/^https?:\/\//i.test(finalWebsite)) {
      finalWebsite = 'https://' + finalWebsite;
    }

    const payload = {
      name: formData.businessName.trim(), tax_id: formData.taxId,
      business_type: formData.businessType, website: finalWebsite,
      email: formData.email.trim(), phone: formData.phone.trim(), address: formData.address,
      city: formData.city, state: formData.state, zip_code: formData.zipCode,
      shopify_enabled: formData.shopify_enabled, daraz_enabled: formData.daraz_enabled, post_office_enabled: formData.post_office_enabled, whatsapp_enabled: formData.whatsapp_enabled,
      textlk_enabled: formData.textlk_enabled,
      opening_time: formData.opening_time || '08:00',
      closing_time: formData.closing_time || '20:00'
    };
    if (formData.logo_deleted) {
      payload.logo = null;
    }
    const result = await updateBusinessSettings(payload);
    if (logoFile) {
      const logoResult = await uploadLogo(logoFile);
      if (!logoResult.success) toast.error("Failed to synchronize brand logo: " + logoResult.error);
    }
    if (result.success) toast.success("Business identity synchronized successfully");
    else toast.error(result.error || "Failed to synchronize identity");
    setIsSaving(false);
  };

  const handleLogoChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) return toast.error("Asset size exceeds 2MB structural limit");
      setLogoFile(file);
      setLogoPreview(URL.createObjectURL(file));
      updateField('logo_deleted', false);
      toast.info("Brand asset updated. Save to persist.");
    }
  };

  const handleRemoveLogo = () => {
    setLogoFile(null);
    setLogoPreview(null);
    updateField('logo_deleted', true);
    // Reset file input
    const fileInput = document.getElementById('logo-upload');
    if (fileInput) fileInput.value = '';
  };

  const inputCls = "h-10 rounded-md border-slate-200 dark:border-[#2a2b2e] focus-visible:ring-emerald-500 font-medium";
  const selectTriggerCls = "h-10 rounded-md border-slate-200 dark:border-[#2a2b2e] focus:ring-emerald-500 font-medium";

  const updateField = (field, value) => setFormData(prev => ({ ...prev, [field]: value }));

  const SectionHeader = ({ icon: Icon, title, description }) => (
    <div className="mb-6">
      <div className="flex items-center gap-3 mb-2">
        <div className="p-2 sm:p-2.5 bg-emerald-500/10 border border-emerald-500/20 rounded-xl shadow-sm">
          <Icon className="w-5 h-5 text-emerald-600" />
        </div>
        <div>
          <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-none tracking-tight">{title}</h3>
          <p className="text-xs sm:text-[13px] text-slate-500 dark:text-slate-400 font-medium mt-1">{description}</p>
        </div>
      </div>
    </div>
  );

  if (isLoading) return <div className="flex justify-center p-12"><Loader2 className="w-8 h-8 animate-spin text-slate-200" /></div>;

  return (
    <div className="w-full space-y-8">

      {/* Brand & Core Identity */}
      <div 
        className="bg-white dark:bg-[#1a1b1e] border border-[#e1e3e5] dark:border-[#2a2b2e] shadow-xs rounded-2xl overflow-hidden p-6 sm:p-8 animate-in slide-in-from-bottom-4 fade-in duration-500" 
        style={{ animationFillMode: "both", animationDelay: "100ms" }}
      >
        <SectionHeader icon={Building2} title="Structural Branding" description="Manage formal organizational identity and assets" />

        <div className="flex flex-col lg:flex-row gap-8 mt-6">
          {/* Logo Uploader */}
          <div className="flex flex-col items-center gap-3 w-full lg:w-[200px] shrink-0">
            <div className="relative w-full aspect-square border-2 border-dashed border-[#e1e3e5] dark:border-[#2a2b2e] rounded-xl bg-slate-50/50 dark:bg-[#141518] overflow-hidden group hover:bg-slate-50 dark:hover:bg-[#202226] transition-colors">
              {logoPreview ? (
                <>
                  <img src={logoPreview} alt="Brand Asset" className="absolute inset-0 w-full h-full object-contain p-4 group-hover:scale-[1.02] transition-transform" />
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <Button variant="destructive" size="sm" onClick={handleRemoveLogo} className="h-8 text-xs font-semibold shadow-md">
                      Remove
                    </Button>
                  </div>
                </>
              ) : (
                <div 
                  className="absolute inset-0 flex flex-col items-center justify-center cursor-pointer pointer-events-auto"
                  onClick={() => document.getElementById('logo-upload').click()}
                >
                  <Upload className="w-6 h-6 text-slate-300 dark:text-slate-600 mb-3 group-hover:text-emerald-500 transition-colors" />
                  <span className="text-[11px] font-semibold text-slate-400">Click to upload</span>
                </div>
              )}
            </div>
            <input type="file" id="logo-upload" className="hidden" accept="image/*" onChange={handleLogoChange} />
            <Button asChild variant="outline" size="sm" className="h-9 text-xs font-bold w-full transition-all border-[#e1e3e5] dark:border-[#2a2b2e] shadow-xs">
              <label htmlFor="logo-upload" className="cursor-pointer">
                {logoPreview ? "Change Logo" : "Upload Logo"}
              </label>
            </Button>
          </div>

          {/* Form Fields */}
          <div className="flex-1 space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-2">
                <Label className="text-[13px] font-bold text-slate-700 dark:text-slate-300">Business Name <span className="text-red-500">*</span></Label>
                <Input value={formData.businessName} onChange={(e) => updateField('businessName', e.target.value)} placeholder="Enter formal entity title" className={inputCls} />
              </div>
              <div className="space-y-2">
                <Label className="text-[13px] font-bold text-slate-700 dark:text-slate-300">Tax / Fiscal Identifier</Label>
                <Input value={formData.taxId} onChange={(e) => updateField('taxId', e.target.value)} placeholder="Registration ID / Basis" className={inputCls} />
              </div>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-2">
                <Label className="text-[13px] font-bold text-slate-700 dark:text-slate-300">Commercial Environment</Label>
                <Select value={formData.businessType} onValueChange={(v) => updateField('businessType', v)}>
                  <SelectTrigger className={selectTriggerCls}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-[#e1e3e5] dark:border-[#2a2b2e] bg-white dark:bg-[#1a1b1e] shadow-xl max-h-72">
                    {industries.map(ind => (
                      <SelectItem key={ind.key} value={ind.key} className="text-xs font-semibold">{ind.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label className="text-[13px] font-bold text-slate-700 dark:text-slate-300">Institutional Website</Label>
                <div className="relative">
                  <Globe className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-slate-500" />
                  <Input value={formData.website} onChange={(e) => updateField('website', e.target.value)} placeholder="https://organization.basis" className={cn(inputCls, "pl-10")} />
                </div>
              </div>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-3 border-t border-[#e1e3e5] dark:border-[#2a2b2e]">
              <div className="space-y-2">
                <div className="flex items-center gap-1.5">
                  <Label className="text-[13px] font-bold text-slate-700 dark:text-slate-300">Business Email</Label>
                  <div className="group relative flex items-center">
                    <Info className="w-3.5 h-3.5 text-emerald-500/70 cursor-help hover:text-emerald-600 transition-colors" />
                    <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 w-max max-w-[200px] whitespace-normal opacity-0 group-hover:opacity-100 transition-opacity bg-slate-900 dark:bg-slate-800 text-white text-[11px] font-medium px-3 py-2 rounded border border-slate-700 pointer-events-none z-50 shadow-xl transform scale-95 group-hover:scale-100 duration-150">
                      Used for invoices and public docs. This does NOT change your login credentials.
                      <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-slate-900 dark:border-t-slate-800"></div>
                    </div>
                  </div>
                </div>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-slate-500" />
                  <Input type="email" value={formData.email} onChange={(e) => updateField('email', e.target.value)} placeholder="contact@organization.com" className={cn(inputCls, "pl-10")} />
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-[13px] font-bold text-slate-700 dark:text-slate-300">Contact Phone</Label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-slate-500" />
                  <Input type="tel" value={formData.phone} onChange={(e) => updateField('phone', e.target.value)} placeholder="+1 (Business Phone)" className={cn(inputCls, "pl-10")} />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Primary Address Registry */}
      <div 
        className="bg-white dark:bg-[#1a1b1e] border border-[#e1e3e5] dark:border-[#2a2b2e] shadow-xs rounded-2xl overflow-hidden p-6 sm:p-8 animate-in slide-in-from-bottom-4 fade-in duration-500"
        style={{ animationFillMode: "both", animationDelay: "200ms" }}
      >
        <SectionHeader icon={MapPin} title="Organization Details" description="Structural location data for document generation" />
        
        <div className="space-y-5 mt-6">
          <div className="space-y-2">
            <Label className="text-[13px] font-bold text-slate-700 dark:text-slate-300">Headquarters Address</Label>
            <Input placeholder="Enter registered site address" value={formData.address} onChange={(e) => updateField('address', e.target.value)} className={inputCls} />
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[
              { key: 'city', placeholder: 'e.g. Colombo', label: 'City' },
              { key: 'state', placeholder: 'Administrative State', label: 'State' },
              { key: 'zipCode', placeholder: 'Postal Basis (ZIP)', label: 'Zip Code' },
            ].map(f => (
              <div key={f.key} className="space-y-2">
                <Label className="text-[13px] font-bold text-slate-700 dark:text-slate-300">{f.label}</Label>
                <Input placeholder={f.placeholder} value={formData[f.key]} onChange={(e) => updateField(f.key, e.target.value)} className={inputCls} />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Store Operating Hours */}
      <div 
        className="bg-white dark:bg-[#1a1b1e] border border-[#e1e3e5] dark:border-[#2a2b2e] shadow-xs rounded-2xl overflow-hidden p-6 sm:p-8 animate-in slide-in-from-bottom-4 fade-in duration-500"
        style={{ animationFillMode: "both", animationDelay: "250ms" }}
      >
        <SectionHeader 
          icon={Clock} 
          title="Store Operating Hours" 
          description="Set your physical shop opening and closing times" 
        />
        
        <div className="space-y-5 mt-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-2">
              <Label className="text-[13px] font-bold text-slate-700 dark:text-slate-300">
                Shop Opening Time
              </Label>
              <div className="relative">
                <Clock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-slate-500" />
                <Input 
                  type="time" 
                  value={formData.opening_time} 
                  onChange={(e) => updateField('opening_time', e.target.value)} 
                  className={cn(inputCls, "pl-10")} 
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-[13px] font-bold text-slate-700 dark:text-slate-300">
                Shop Closing Time
              </Label>
              <div className="relative">
                <Clock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-slate-500" />
                <Input 
                  type="time" 
                  value={formData.closing_time} 
                  onChange={(e) => updateField('closing_time', e.target.value)} 
                  className={cn(inputCls, "pl-10")} 
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Footer Actions */}
      <div 
        className="flex justify-end pt-2 pb-8 animate-in slide-in-from-bottom-4 fade-in duration-500"
        style={{ animationFillMode: "both", animationDelay: "300ms" }}
      >
        <Button 
          onClick={handleSave} 
          disabled={isSaving} 
          className="h-11 px-8 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[13px] rounded-lg shadow-sm transition-all shadow-emerald-500/20 active:scale-95"
        >
          {isSaving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Save className="w-4 h-4 mr-2" />}
          Save Changes
        </Button>
      </div>
    </div>
  );
}
