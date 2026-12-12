"use client";

import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { useSettings } from "@/app/hooks/swr/useSettings";
import { toast } from "sonner";
import { useEffect, useState, useRef } from "react";
import { useReactToPrint } from "react-to-print";
import {
  Save, Printer, FileText, CheckCircle2, Loader2, Eye,
  Layout, AlignLeft, RotateCcw, Fullscreen, Lock, ArrowUpCircle
} from "lucide-react";
import { cn } from "@/lib/utils";
import { usePermission } from "@/hooks/use-permission";
import { PERMISSIONS } from "@/lib/permissions";
import { safeMergeSettings } from "@/lib/settings-utils";
import { InvoiceA4Template } from "@/components/pos/InvoiceA4Template";
import { Card, CardContent } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";

const SectionHeader = ({ icon: Icon, title, description }) => (
  <div className="flex items-center gap-3 mb-5">
    <div className="p-1.5 rounded-md bg-emerald-500/10 shrink-0">
      <Icon className="w-4 h-4 text-emerald-600" />
    </div>
    <div className="flex flex-col gap-1.5">
      <h3 className="text-sm font-medium text-slate-900 dark:text-white leading-none">{title}</h3>
      {description && <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-none font-medium">{description}</p>}
    </div>
  </div>
);

const ToggleRow = ({ label, desc, checked, onCheckedChange }) => (
  <div className="flex items-center justify-between py-1.5 px-3 rounded-md border border-slate-50 dark:border-[#2a2b2e]/50 bg-slate-50/30 dark:bg-[#141518]/20 mb-1 last:mb-0 transition-all hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
    <div className="space-y-1">
      <p className="text-[13px] font-medium text-slate-800 dark:text-slate-200 leading-none">{label}</p>
      <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium leading-none">{desc}</p>
    </div>
    <Switch
      checked={checked}
      onCheckedChange={onCheckedChange}
      className="data-[state=checked]:bg-emerald-600"
    />
  </div>
);

export function InvoiceBuilderSettings() {
  const { hasPermission } = usePermission();
  const { useModularSettings, updateModularSettings, useBusinessSettings } = useSettings();
  const { data: response, isLoading } = useModularSettings('invoice_builder');
  const { data: businessResponse } = useBusinessSettings();
  const business = businessResponse?.data;
  const tier = business?.subscription_tier;

  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const [activeTab, setActiveTab] = useState(searchParams.get("config") || "invoice");
  const [isSaving, setIsSaving] = useState(false);
  const [isPreviewMaximized, setIsPreviewMaximized] = useState(false);
  const printRef = useRef(null);

  const handleTestPrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: "Test_Invoice",
  });

  useEffect(() => {
    const config = searchParams.get("config");
    if (config) setActiveTab(config);
  }, [searchParams]);

  const handleTabChange = (value) => {
    setActiveTab(value);
    const params = new URLSearchParams(searchParams);
    params.set("config", value);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

  const [formData, setFormData] = useState({
    invoiceTemplate: "a4_professional", 
    paperWidth: "210mm", 
    fontSize: "medium", 
    fontFamily: "mono",
    showLogo: true, 
    showHeader: true, 
    showFooter: true, 
    headerText: "", 
    footerText: "Thank you for your business!\nPlease visit again.",
    refundPolicy: "Returns accepted within 7 days with original receipt. Items must be in original condition.",
    showCustomer: true, 
    showInvoiceCustomer: true, 
    showQrCode: true,
    showRefundPolicy: true,
    showItemDiscount: true,
    showItemTax: true,
  });

  const mockSale = {
    invoice_number: "INV-2024-001",
    created_at: new Date().toISOString(),
    is_wholesale: false,
    total_amount: 1250.00,
    discount_amount: 50.00,
    tax_amount: 180.00,
    payable_amount: 1380.00,
    paid_amount: 1500.00,
    payment_method: "CASH",
    customer: { name: "Abhijit Sharma" },
    sellers: [{ name: "Admin User" }],
    items: [
      { product: { name: "Premium Arabica Coffee" }, product_variant: { name: "250g Pack" }, quantity: 1, unit_price: 800, discount_amount: 50, tax_amount: 112.5, total_amount: 862.5 },
      { product: { name: "Organic Brown Sugar" }, quantity: 2, unit_price: 225, discount_amount: 0, tax_amount: 67.5, total_amount: 517.5 }
    ]
  };

  const businessData = businessResponse?.data || {
    name: "Aetheria Workstation",
    address: "742 Evergreen Terrace, Springfield, OR",
    phone: "+1 (555) 0123-4567",
    tax_id: "VAT-9988776655",
    logo: null
  };

  useEffect(() => {
    if (response?.data) {
      setFormData(prev => safeMergeSettings(prev, response.data));
    }
  }, [response, businessResponse]);

  const updateField = (field, value) => setFormData(prev => ({ ...prev, [field]: value }));

  const handleSave = async () => {
    if (!hasPermission(PERMISSIONS.SETTINGS_POS)) {
      toast.error("You do not have permission to modify Invoice Builder settings");
      return;
    }
    setIsSaving(true);
    const result = await updateModularSettings('invoice_builder', formData);
    if (result.success) toast.success("Invoice Builder configuration synchronized");
    else toast.error(result.error || "Failed to synchronize Invoice Builder basis");
    setIsSaving(false);
  };

  if (isLoading) {
    return (
      <div className="space-y-6 animate-in fade-in duration-500">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-[#2a2b2e] mb-6 pb-2">
            <div className="flex gap-10">
                <Skeleton className="h-10 w-32" />
                <Skeleton className="h-10 w-32" />
            </div>
        </div>
        <Card className="bg-white dark:bg-[#1a1b1e] border-slate-200 dark:border-[#2a2b2e] shadow-none rounded-md overflow-hidden">
            <CardContent className="p-6 space-y-8">
                <div className="flex items-center gap-3">
                    <Skeleton className="h-8 w-8 rounded-md" />
                    <div className="space-y-2">
                        <Skeleton className="h-5 w-48" />
                        <Skeleton className="h-3 w-64" />
                    </div>
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                    <div className="space-y-6">
                        {[...Array(5)].map((_, i) => (
                            <div key={i} className="flex items-center justify-between py-2 px-3 rounded-md bg-slate-50/30 dark:bg-[#141518]/20 border border-slate-50 dark:border-[#2a2b2e]/50">
                                <div className="space-y-2">
                                    <Skeleton className="h-4 w-32" />
                                    <Skeleton className="h-3 w-48" />
                                </div>
                                <Skeleton className="h-5 w-10 rounded-xl" />
                            </div>
                        ))}
                    </div>
                </div>
            </CardContent>
        </Card>
      </div>
    );
  }

  const selectTriggerCls = "w-full h-10 bg-white dark:bg-[#1a1b1e] border-slate-200 dark:border-[#2a2b2e] rounded-md text-[13px] font-medium text-slate-900 dark:text-white transition-all";

  return (
    <div className="space-y-6">
      <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-[#2a2b2e] mb-6">
          <TabsList className="bg-transparent h-auto p-0 flex gap-10 justify-start rounded-none">
            {[
              { id: "invoice", label: "Invoice Layout", icon: FileText, restricted: tier === 'Essential' },
            ].map(tab => (
              <TabsTrigger
                key={tab.id}
                value={tab.id}
                className="rounded-none bg-transparent data-[state=active]:bg-transparent data-[state=active]:text-emerald-600 dark:data-[state=active]:text-emerald-500 data-[state=active]:border-b-2 data-[state=active]:border-emerald-600 dark:data-[state=active]:border-emerald-500 data-[state=active]:shadow-none text-[13px] h-11 px-0 transition-all border-b-2 border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200  gap-2"
              >
                <tab.icon className="w-3.5 h-3.5" />
                {tab.label}
                {tab.restricted && <Lock className="w-3 h-3 text-amber-500 ml-1" />}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>

        <TabsContent value="invoice" className="mt-0 outline-none animate-in fade-in-0 duration-300">
          {tier === 'Essential' ? (
            <div className="py-12">
              <Card className="border-amber-200 bg-amber-50/20 overflow-hidden max-w-2xl mx-auto">
                <div className="h-1 bg-amber-500 w-full" />
                <CardContent className="p-5 flex flex-col items-center text-center space-y-3">
                  <div className="p-2 bg-amber-100 rounded-full">
                    <Lock className="w-5 h-5 text-amber-600" />
                  </div>
                  <div className="space-y-1">
                    <h2 className="text-base font-bold text-slate-900 leading-tight">Advanced Customization Restricted</h2>
                    <p className="text-[11px] text-slate-500 max-w-sm mx-auto leading-relaxed">
                      Your organization is on the <span className="font-bold text-amber-700 underline decoration-amber-300">Essential Plan</span>. Thermal and A4 document layout customization are premium features.
                    </p>
                  </div>
                  <div className="pt-2">
                    <Button size="sm" className="h-8 px-5 bg-amber-600 hover:bg-amber-700 text-white shadow-md shadow-amber-600/10 text-[10px] font-bold" onClick={() => router.push('/settings?tab=subscription')}>
                      <ArrowUpCircle className="w-3.5 h-3.5 mr-2" /> Upgrade Plan
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
              <div className="xl:col-span-6 space-y-6">
                <Card className="bg-white dark:bg-[#1a1b1e] border-slate-200 dark:border-[#2a2b2e] shadow-none rounded-md overflow-hidden">
                  <CardContent className="p-6">
                    <SectionHeader icon={Layout} title="Identity & Typography" description="Configure the structural basis and scaling for printed documentation" />

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                      {[
                        { id: "a4_professional", label: "Business A4", desc: "Professional Invoice", icon: FileText, width: "210mm" },
                        { id: "a4_modern", label: "Modern Template", desc: "Sleek Layout", icon: FileText, width: "210mm" },
                        { id: "a4_classic", label: "Classic Template", desc: "Traditional Layout", icon: FileText, width: "210mm" },
                      ].map((tpl) => {
                        const isActive = formData.invoiceTemplate === tpl.id;
                        return (
                          <div
                            key={tpl.id}
                            onClick={() => {
                              updateField('invoiceTemplate', tpl.id);
                              updateField('paperWidth', tpl.width);
                            }}
                            className={cn(
                              "relative cursor-pointer rounded-md border p-4 transition-all outline-none",
                              isActive
                                ? "border-emerald-600 bg-emerald-50/10 dark:bg-emerald-500/5 shadow-sm ring-1 ring-emerald-600/20"
                                : "border-slate-100 dark:border-[#2a2b2e] bg-white dark:bg-[#1a1b1e] hover:border-slate-200 dark:hover:border-slate-700 hover:bg-slate-50/50 dark:hover:bg-slate-800/40"
                            )}
                          >
                            {isActive && <div className="absolute top-3 right-3 p-0.5 rounded-full bg-emerald-600 text-white shadow-sm"><CheckCircle2 className="w-2.5 h-2.5" /></div>}
                            <tpl.icon className={cn("w-4 h-4 mb-3", isActive ? "text-emerald-600" : "text-slate-400 dark:text-slate-500")} />
                            <h4 className={cn("font-medium text-[12px]", isActive ? "text-slate-900 dark:text-white" : "text-slate-600 dark:text-slate-400")}>{tpl.label}</h4>
                            <p className="text-[10px] text-slate-400 dark:text-slate-500 font-medium mt-1 leading-none ">{tpl.desc}</p>
                          </div>
                        );
                      })}
                    </div>

                    <div className="grid md:grid-cols-2 gap-6 pt-6 border-t border-slate-50 dark:border-[#2a2b2e]/50">
                      <div className="space-y-1.5">
                        <Label className="text-[11px] font-medium text-slate-500 dark:text-slate-400  px-1">Display Scale (Font)</Label>
                        <Select value={formData.fontSize} onValueChange={(v) => updateField('fontSize', v)}>
                          <SelectTrigger className={selectTriggerCls}><SelectValue /></SelectTrigger>
                          <SelectContent className="rounded-md border-slate-200 dark:border-[#2a2b2e] bg-white dark:bg-[#1a1b1e]">
                            <SelectItem value="xsmall" className="text-xs font-medium">X-Small (Compact)</SelectItem>
                            <SelectItem value="small" className="text-xs font-medium">Small (Condensed)</SelectItem>
                            <SelectItem value="medium" className="text-xs font-medium">Medium (Standard)</SelectItem>
                            <SelectItem value="large" className="text-xs font-medium">Large (High Vis)</SelectItem>
                            <SelectItem value="xlarge" className="text-xs font-medium">X-Large (Display)</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="flex flex-col justify-end">
                        <div className="p-3 rounded-md border border-slate-100 dark:border-[#2a2b2e] bg-slate-50/20 dark:bg-[#141518]/20">
                          <ToggleRow label="Show Business Logo" desc="Render corporate identifier" checked={formData.showLogo} onCheckedChange={(c) => updateField('showLogo', c)} />
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="bg-white dark:bg-[#1a1b1e] border-slate-200 dark:border-[#2a2b2e] shadow-none rounded-md overflow-hidden">
                  <CardContent className="p-6">
                    <SectionHeader icon={AlignLeft} title="Messaging & Information" description="Customize terminal headers and footer disclosure statements" />

                    <div className="space-y-6">
                      <div className="space-y-3">
                        <ToggleRow label="Enable QR Code Display" desc="Display the ZATCA-compliant QR code on printed documents" checked={formData.showQrCode ?? true} onCheckedChange={(c) => updateField('showQrCode', c)} />
                      </div>
                      <div className="space-y-3">
                        <ToggleRow label="Enable Invoice Builder Customer" desc="Show the Customer selection panel when building direct invoices" checked={formData.showInvoiceCustomer ?? true} onCheckedChange={(c) => updateField('showInvoiceCustomer', c)} />
                      </div>
                      
                      <div className="space-y-3">
                        <ToggleRow label="Enable Footer Disclaimer" desc="Render a custom message at the bottom of the receipt" checked={formData.showFooter} onCheckedChange={(c) => updateField('showFooter', c)} />
                        <div className="pl-4 border-l-2 border-slate-100 dark:border-[#2a2b2e]">
                          <Label className="text-[11px] font-medium text-slate-500 dark:text-slate-400 px-1">Footer Disclaimer / Thank You</Label>
                          <textarea
                            value={formData.footerText}
                            onChange={(e) => updateField('footerText', e.target.value)}
                            disabled={!formData.showFooter}
                            className="mt-1.5 w-full min-h-[60px] p-3 bg-white dark:bg-[#1a1b1e] border border-slate-200 dark:border-[#2a2b2e] rounded-md text-[13px] font-medium text-slate-900 dark:text-white outline-none focus:ring-1 focus:ring-emerald-500 transition-all font-sans disabled:opacity-50"
                            placeholder="E.g. Thank you for your business!"
                          />
                        </div>
                      </div>
                      
                      <div className="space-y-3">
                        <ToggleRow label="Enable Return Policy" desc="Display store refund rules explicitly" checked={formData.showRefundPolicy} onCheckedChange={(c) => updateField('showRefundPolicy', c)} />
                        <div className="pl-4 border-l-2 border-emerald-100 dark:border-emerald-500/20">
                          <Label className="text-[11px] font-medium text-slate-500 dark:text-slate-400 px-1 text-emerald-600">Refund & Return Policy</Label>
                          <textarea
                            value={formData.refundPolicy}
                            onChange={(e) => updateField('refundPolicy', e.target.value)}
                            disabled={!formData.showRefundPolicy}
                            className="mt-1.5 w-full min-h-[80px] p-3 bg-emerald-50/10 dark:bg-emerald-500/5 border border-emerald-500/20 rounded-md text-[13px] font-medium text-slate-900 dark:text-white outline-none focus:ring-1 focus:ring-emerald-500 transition-all font-sans disabled:opacity-50"
                            placeholder="E.g. Returns accepted within 7 days..."
                          />
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="bg-white dark:bg-[#1a1b1e] border-slate-200 dark:border-[#2a2b2e] shadow-none rounded-md overflow-hidden">
                  <CardContent className="p-6">
                    <SectionHeader icon={FileText} title="Line Items Rendering" description="Configure table columns for printed products" />

                    <div className="space-y-6">
                      <div className="space-y-3">
                        <ToggleRow label="Show Item Discount" desc="Render the discount column for each line item individually" checked={formData.showItemDiscount ?? true} onCheckedChange={(c) => updateField('showItemDiscount', c)} />
                      </div>
                      <div className="space-y-3">
                        <ToggleRow label="Show Item VAT (Tax)" desc="Render the VAT amount column for each line item" checked={formData.showItemTax ?? true} onCheckedChange={(c) => updateField('showItemTax', c)} />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              <div className="xl:col-span-6 relative">
                <div className="sticky top-6">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <div className="p-1 rounded-md bg-amber-500/10 text-amber-600"><Eye className="w-3.5 h-3.5" /></div>
                      <h4 className="text-[11px] font-medium text-slate-500 ">Live Terminal Preview</h4>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="text-[10px] font-medium text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">Draft Profile</div>
                      <div className="flex items-center border rounded-md overflow-hidden bg-white dark:bg-[#1a1b1e] border-slate-200 dark:border-[#2a2b2e]">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-[10px] font-bold gap-1.5 border-r rounded-none hover:bg-emerald-50 dark:hover:bg-emerald-500/10 hover:text-emerald-600"
                          onClick={() => handleTestPrint()}
                        >
                          <Printer className="w-3 h-3" />
                          Test Print
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 w-7 p-0 rounded-none hover:bg-slate-100 dark:hover:bg-slate-800"
                          onClick={() => setIsPreviewMaximized(true)}
                        >
                          <Fullscreen className="w-3.5 h-3.5 text-slate-500" />
                        </Button>
                      </div>
                    </div>
                  </div>

                  <Dialog open={isPreviewMaximized} onOpenChange={setIsPreviewMaximized}>
                    <DialogContent className="max-w-[90vw] w-[1000px] h-[90vh] p-0 bg-slate-100 dark:bg-[#141518] border-none overflow-hidden flex flex-col">
                      <DialogHeader className="p-4 bg-white dark:bg-[#1a1b1e] border-b shrink-0">
                        <DialogTitle className="text-sm font-bold flex items-center gap-2">
                          <FileText className="w-4 h-4 text-emerald-600" />
                          Full Scale Document Preview
                        </DialogTitle>
                        <DialogDescription className="text-[11px]">
                          Reviewing {formData.invoiceTemplate} layout at 1:1 scale
                        </DialogDescription>
                      </DialogHeader>
                      <div className="flex-1 overflow-auto p-4 md:p-8 flex justify-center bg-slate-200/50 dark:bg-[#1a1b1e]/50">
                        <div className="bg-white shadow-2xl h-fit w-full max-w-[210mm]">
                            <InvoiceA4Template
                              sale={mockSale}
                              settings={formData}
                              business={businessData}
                              templateName={formData.invoiceTemplate}
                            />
                        </div>
                      </div>
                    </DialogContent>
                  </Dialog>

                  <div className="w-full h-[600px] bg-slate-200/50 dark:bg-[#141518]/40 rounded-3xl border border-slate-200/50 dark:border-[#2a2b2e]/50 overflow-hidden relative group">
                    <div className="absolute inset-0 overflow-y-auto p-8 scrollbar-hide">
                      <div ref={printRef} className="bg-white text-black shadow-2xl mx-auto origin-top transition-all duration-500 rounded-sm w-full max-w-[210mm]">
                          <InvoiceA4Template
                            sale={mockSale}
                            settings={formData}
                            business={businessData}
                            templateName={formData.invoiceTemplate}
                          />
                      </div>
                    </div>
                    <div className="absolute inset-0 pointer-events-none border-[12px] border-slate-200/20 dark:border-slate-950/20 rounded-3xl"></div>
                  </div>

                  <div className="mt-4 p-4 rounded-md bg-emerald-500/5 border border-emerald-500/10 flex items-center gap-3">
                    <div className="p-1.5 rounded-md bg-emerald-500/10 text-emerald-600"><RotateCcw className="w-3.5 h-3.5" /></div>
                    <p className="text-[11px] text-emerald-800/60 dark:text-emerald-400/60 font-medium ">Changes above will propagate to the preview canvas in real-time.</p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </TabsContent>
      </Tabs>

      <div className="fixed bottom-6 right-6 md:right-10 z-50 animate-in fade-in slide-in-from-bottom-6 duration-500">
        <div className="flex items-center gap-3 p-1.5 rounded-2xl bg-white/60 dark:bg-[#1a1b1e]/60 backdrop-blur-xl border border-white/20 dark:border-[#2a2b2e]/50 shadow-[0_20px_50px_rgba(0,0,0,0.15)] dark:shadow-[0_20px_50px_rgba(0,0,0,0.3)]">
          <Button
            onClick={handleSave}
            disabled={isSaving || !hasPermission(PERMISSIONS.SETTINGS_POS)}
            className="h-10 px-6 bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-sm gap-2 active:scale-95 transition-all shadow-sm rounded-xl"
          >
            {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Save Configuration
          </Button>

          <div className="h-8 w-[1px] bg-slate-200 dark:bg-slate-700/50 mx-1" />

          <Button
            variant="ghost"
            size="icon"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="h-10 w-10 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all"
          >
            <RotateCcw className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
