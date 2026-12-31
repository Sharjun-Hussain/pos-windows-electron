"use client";

import {
  AlignLeft,
  CheckCircle2,
  Eye,
  FileText,
  Fullscreen,
  Layout,
  Printer,
  RotateCcw,
} from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useReactToPrint } from "react-to-print";
import { toast } from "sonner";
import { useSettings } from "@/app/hooks/swr/useSettings";
import { InvoiceA4Template } from "@/components/pos/InvoiceA4Template";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList } from "@/components/ui/tabs";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { usePermission } from "@/hooks/use-permission";
import { PERMISSIONS } from "@/lib/permissions";
import { safeMergeSettings } from "@/lib/settings-utils";
import { cn } from "@/lib/utils";
import {
  selectTriggerCls as baseSelectTriggerCls,
  FeatureLockedCard,
  fieldLabelCls,
  SaveBar,
  SectionHeader,
  SectionHeading,
  SettingsCard,
  SettingsTabTrigger,
  ToggleRow,
  tabListCls,
} from "./settings-primitives";

export function InvoiceBuilderSettings() {
  const { hasPermission } = usePermission();
  const { useModularSettings, updateModularSettings, useBusinessSettings } =
    useSettings();
  const { data: response, isLoading } = useModularSettings("invoice_builder");
  const { data: businessResponse } = useBusinessSettings();
  const business = businessResponse?.data;
  const { can } = useAppSettings();
  const locked = !can(
    "invoice_customization",
    business?.subscription_tier !== "Essential",
  );

  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const [activeTab, setActiveTab] = useState(
    searchParams.get("config") || "invoice",
  );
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
    refundPolicy:
      "Returns accepted within 7 days with original receipt. Items must be in original condition.",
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
    total_amount: 1250.0,
    discount_amount: 50.0,
    tax_amount: 180.0,
    payable_amount: 1380.0,
    paid_amount: 1500.0,
    payment_method: "CASH",
    customer: { name: "Abhijit Sharma" },
    sellers: [{ name: "Admin User" }],
    items: [
      {
        product: { name: "Premium Arabica Coffee" },
        product_variant: { name: "250g Pack" },
        quantity: 1,
        unit_price: 800,
        discount_amount: 50,
        tax_amount: 112.5,
        total_amount: 862.5,
      },
      {
        product: { name: "Organic Brown Sugar" },
        quantity: 2,
        unit_price: 225,
        discount_amount: 0,
        tax_amount: 67.5,
        total_amount: 517.5,
      },
    ],
  };

  const businessData = businessResponse?.data || {
    name: "Aetheria Workstation",
    address: "742 Evergreen Terrace, Springfield, OR",
    phone: "+1 (555) 0123-4567",
    tax_id: "VAT-9988776655",
    logo: null,
  };

  useEffect(() => {
    if (response?.data) {
      setFormData((prev) => safeMergeSettings(prev, response.data));
    }
  }, [response]);

  const updateField = (field, value) =>
    setFormData((prev) => ({ ...prev, [field]: value }));

  const handleSave = async () => {
    if (!hasPermission(PERMISSIONS.SETTINGS_POS)) {
      toast.error(
        "You do not have permission to modify Invoice Builder settings",
      );
      return;
    }
    setIsSaving(true);
    const result = await updateModularSettings("invoice_builder", formData);
    if (result.success)
      toast.success("Invoice Builder configuration synchronized");
    else toast.error(result.error || "Failed to save invoice settings");
    setIsSaving(false);
  };

  if (isLoading) {
    return (
      <div className="space-y-4 animate-in fade-in duration-500">
        <div className="flex items-center justify-between border-b border-gray-200/70 dark:border-white/[0.07] mb-6 pb-2">
          <div className="flex gap-10">
            <Skeleton className="h-10 w-32" />
            <Skeleton className="h-10 w-32" />
          </div>
        </div>
        <SettingsCard bodyClassName="p-4 sm:p-5 space-y-4">
          <div className="flex items-center gap-3">
            <Skeleton className="h-8 w-8 rounded-md" />
            <div className="space-y-2">
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-3 w-64" />
            </div>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="space-y-4">
              {[...Array(5)].map((_, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between py-2 px-3 rounded-md bg-gray-50/30 dark:bg-[#141518]/20 border border-gray-50 dark:border-[#2a2b2e]/50"
                >
                  <div className="space-y-2">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-3 w-48" />
                  </div>
                  <Skeleton className="h-5 w-10 rounded-lg" />
                </div>
              ))}
            </div>
          </div>
        </SettingsCard>
      </div>
    );
  }

  const selectTriggerCls = cn(baseSelectTriggerCls, "w-full");

  return (
    <div className="space-y-4">
      <div className="outline-none animate-in fade-in-0 duration-300">
          {locked ? (
            <div className="py-6 sm:py-10">
              <FeatureLockedCard
                title="Customize every invoice & receipt"
                description="Design branded A4 invoices, quotations, and thermal receipts with custom layouts, typography, tax breakdowns, and live print preview."
                currentPlan="Essential Plan"
                requiredPlan="Professional & Enterprise"
                onUpgrade={() => router.push("/settings?tab=subscription")}
                highlights={[
                  "3 A4 invoice templates",
                  "Logo, header & footer text",
                  "QR code & refund policy",
                  "Live print-ready preview",
                ]}
                preview={
                  <div
                    aria-hidden="true"
                    className="rounded-xl border border-gray-200/80 bg-white p-4 shadow-sm dark:border-white/[0.08] dark:bg-[#191c20]"
                  >
                    <div className="flex items-start justify-between border-b border-gray-100 pb-3 dark:border-white/[0.06]">
                      <div className="flex items-center gap-2">
                        <div className="flex h-7 w-7 items-center justify-center rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                          <FileText className="h-3.5 w-3.5" />
                        </div>
                        <div className="space-y-1">
                          <div className="h-2 w-20 rounded-full bg-gray-800/80 dark:bg-gray-200/80" />
                          <div className="h-1.5 w-14 rounded-full bg-gray-200 dark:bg-white/[0.12]" />
                        </div>
                      </div>
                      <span className="rounded bg-emerald-500/10 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                        INV-2026-001
                      </span>
                    </div>
                    <div className="mt-3 space-y-2">
                      {[75, 58, 66].map((w) => (
                        <div
                          key={w}
                          className="flex items-center justify-between gap-3"
                        >
                          <div
                            className="h-1.5 rounded-full bg-gray-200 dark:bg-white/[0.12]"
                            style={{ width: `${w}%` }}
                          />
                          <div className="h-1.5 w-10 rounded-full bg-gray-300 dark:bg-white/[0.18]" />
                        </div>
                      ))}
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t border-gray-100 pt-2.5 dark:border-white/[0.06]">
                      <span className="text-[10px] font-medium text-gray-400 dark:text-gray-500">
                        Total payable
                      </span>
                      <span className="text-[11px] font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                        1,380.00
                      </span>
                    </div>
                  </div>
                }
                tiers={[
                  {
                    name: "Professional",
                    description:
                      "Full layout control, branding toggles, and footer messaging customization.",
                  },
                  {
                    name: "Enterprise",
                    badge: "White-label",
                    description:
                      "All A4 templates with typography controls and white-label styling.",
                  },
                ]}
              />
            </div>
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
              <div className="xl:col-span-6 space-y-4">
                <SettingsCard bodyClassName="p-4 sm:p-5">
                  <SectionHeader
                    icon={Layout}
                    title="Identity & Typography"
                    description="Configure layout and text size for printed documents"
                  />

                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
                    {[
                      {
                        id: "a4_professional",
                        label: "Business A4",
                        desc: "Professional Invoice",
                        icon: FileText,
                        width: "210mm",
                      },
                      {
                        id: "a4_modern",
                        label: "Modern Template",
                        desc: "Sleek Layout",
                        icon: FileText,
                        width: "210mm",
                      },
                      {
                        id: "a4_classic",
                        label: "Classic Template",
                        desc: "Traditional Layout",
                        icon: FileText,
                        width: "210mm",
                      },
                    ].map((tpl) => {
                      const isActive = formData.invoiceTemplate === tpl.id;
                      return (
                        <div
                          key={tpl.id}
                          onClick={() => {
                            updateField("invoiceTemplate", tpl.id);
                            updateField("paperWidth", tpl.width);
                          }}
                          className={cn(
                            "relative cursor-pointer rounded-md border p-4 transition-all outline-none",
                            isActive
                              ? "border-emerald-600 bg-emerald-50/10 dark:bg-emerald-500/5 shadow-sm ring-1 ring-emerald-600/20"
                              : "border-gray-200/80 dark:border-white/[0.07] bg-white dark:bg-[#1a1b1e] hover:border-gray-300 dark:hover:border-white/[0.15] hover:bg-gray-50/50 dark:hover:bg-gray-800/40",
                          )}
                        >
                          {isActive && (
                            <div className="absolute top-3 right-3 p-0.5 rounded-full bg-emerald-600 text-white shadow-sm">
                              <CheckCircle2 className="w-2.5 h-2.5" />
                            </div>
                          )}
                          <tpl.icon
                            className={cn(
                              "w-4 h-4 mb-3",
                              isActive
                                ? "text-emerald-600"
                                : "text-gray-400 dark:text-gray-500",
                            )}
                          />
                          <h4
                            className={cn(
                              "font-medium text-[12px]",
                              isActive
                                ? "text-gray-900 dark:text-white"
                                : "text-gray-600 dark:text-gray-400",
                            )}
                          >
                            {tpl.label}
                          </h4>
                          <p className="text-[10px] text-gray-400 dark:text-gray-500 font-medium mt-1 leading-none ">
                            {tpl.desc}
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  <div className="grid lg:grid-cols-2 gap-4 pt-6 border-t border-gray-50 dark:border-[#2a2b2e]/50">
                    <div className="space-y-1.5">
                      <Label className={cn(fieldLabelCls, "px-1")}>
                        Display Scale (Font)
                      </Label>
                      <Select
                        value={formData.fontSize}
                        onValueChange={(v) => updateField("fontSize", v)}
                      >
                        <SelectTrigger className={selectTriggerCls}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="rounded-md border-gray-200 dark:border-[#2a2b2e] bg-white dark:bg-[#1a1b1e]">
                          <SelectItem
                            value="xsmall"
                            className="text-xs font-medium"
                          >
                            X-Small (Compact)
                          </SelectItem>
                          <SelectItem
                            value="small"
                            className="text-xs font-medium"
                          >
                            Small (Condensed)
                          </SelectItem>
                          <SelectItem
                            value="medium"
                            className="text-xs font-medium"
                          >
                            Medium (Standard)
                          </SelectItem>
                          <SelectItem
                            value="large"
                            className="text-xs font-medium"
                          >
                            Large (High Vis)
                          </SelectItem>
                          <SelectItem
                            value="xlarge"
                            className="text-xs font-medium"
                          >
                            X-Large (Display)
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="flex flex-col justify-end">
                      <div className="p-3 rounded-md border border-gray-100 dark:border-[#2a2b2e] bg-gray-50/20 dark:bg-[#141518]/20">
                        <ToggleRow
                          label="Show Business Logo"
                          description="Render corporate identifier"
                          checked={formData.showLogo}
                          onCheckedChange={(c) => updateField("showLogo", c)}
                        />
                      </div>
                    </div>
                  </div>
                </SettingsCard>

                <SettingsCard bodyClassName="p-4 sm:p-5">
                  <SectionHeader
                    icon={AlignLeft}
                    title="Messaging & Information"
                    description="Customize the header and footer text printed on documents"
                  />

                  <div className="space-y-4">
                    <div className="space-y-3">
                      <ToggleRow
                        label="Enable QR Code Display"
                        description="Display the ZATCA-compliant QR code on printed documents"
                        checked={formData.showQrCode ?? true}
                        onCheckedChange={(c) => updateField("showQrCode", c)}
                      />
                    </div>
                    <div className="space-y-3">
                      <ToggleRow
                        label="Enable Invoice Builder Customer"
                        description="Show the Customer selection panel when building direct invoices"
                        checked={formData.showInvoiceCustomer ?? true}
                        onCheckedChange={(c) =>
                          updateField("showInvoiceCustomer", c)
                        }
                      />
                    </div>

                    <div className="space-y-3">
                      <ToggleRow
                        label="Enable Footer Disclaimer"
                        description="Render a custom message at the bottom of the receipt"
                        checked={formData.showFooter}
                        onCheckedChange={(c) => updateField("showFooter", c)}
                      />
                      <div className="pl-4 border-l-2 border-gray-100 dark:border-[#2a2b2e]">
                        <Label className={cn(fieldLabelCls, "px-1")}>
                          Footer Disclaimer / Thank You
                        </Label>
                        <textarea
                          value={formData.footerText}
                          onChange={(e) =>
                            updateField("footerText", e.target.value)
                          }
                          disabled={!formData.showFooter}
                          className="mt-1.5 w-full min-h-[60px] p-3 bg-white dark:bg-[#16171a] border border-gray-200/80 dark:border-white/[0.08] rounded-md text-sm font-medium text-foreground outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/30 transition-all font-sans disabled:opacity-50"
                          placeholder="E.g. Thank you for your business!"
                        />
                      </div>
                    </div>

                    <div className="space-y-3">
                      <ToggleRow
                        label="Enable Return Policy"
                        description="Display store refund rules explicitly"
                        checked={formData.showRefundPolicy}
                        onCheckedChange={(c) =>
                          updateField("showRefundPolicy", c)
                        }
                      />
                      <div className="pl-4 border-l-2 border-emerald-100 dark:border-emerald-500/20">
                        <Label
                          className={cn(
                            fieldLabelCls,
                            "px-1 text-emerald-600 dark:text-emerald-400",
                          )}
                        >
                          Refund & Return Policy
                        </Label>
                        <textarea
                          value={formData.refundPolicy}
                          onChange={(e) =>
                            updateField("refundPolicy", e.target.value)
                          }
                          disabled={!formData.showRefundPolicy}
                          className="mt-1.5 w-full min-h-[80px] p-3 bg-emerald-50/10 dark:bg-emerald-500/5 border border-emerald-500/20 rounded-md text-sm font-medium text-foreground outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/30 transition-all font-sans disabled:opacity-50"
                          placeholder="E.g. Returns accepted within 7 days..."
                        />
                      </div>
                    </div>
                  </div>
                </SettingsCard>

                <SettingsCard bodyClassName="p-4 sm:p-5">
                  <SectionHeader
                    icon={FileText}
                    title="Line Items Rendering"
                    description="Choose which columns appear in the printed line-item table"
                  />

                  <div className="space-y-4">
                    <div className="space-y-3">
                      <ToggleRow
                        label="Show Item Discount"
                        description="Render the discount column for each line item individually"
                        checked={formData.showItemDiscount ?? true}
                        onCheckedChange={(c) =>
                          updateField("showItemDiscount", c)
                        }
                      />
                    </div>
                    <div className="space-y-3">
                      <ToggleRow
                        label="Show Item VAT (Tax)"
                        description="Render the VAT amount column for each line item"
                        checked={formData.showItemTax ?? true}
                        onCheckedChange={(c) => updateField("showItemTax", c)}
                      />
                    </div>
                  </div>
                </SettingsCard>
              </div>

              <div className="xl:col-span-6 relative">
                <div className="sticky top-4 sm:p-5">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <div className="p-1.5 rounded-md bg-amber-500/10 text-amber-600 dark:text-amber-400">
                        <Eye className="w-3.5 h-3.5" />
                      </div>
                      <SectionHeading>Live Preview</SectionHeading>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="text-[11px] font-medium text-gray-500 dark:text-gray-400 bg-gray-100 dark:bg-white/[0.07] px-2 py-0.5 rounded">
                        Draft Profile
                      </div>
                      <div className="flex items-center border rounded-md overflow-hidden bg-white dark:bg-[#1a1b1e] border-gray-200 dark:border-[#2a2b2e]">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-[11px] font-semibold gap-1.5 border-r rounded-none hover:bg-emerald-50 dark:hover:bg-emerald-500/10 hover:text-emerald-600 dark:hover:text-emerald-400"
                          onClick={() => handleTestPrint()}
                        >
                          <Printer className="w-3 h-3" />
                          Test Print
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 w-7 p-0 rounded-none hover:bg-gray-100 dark:hover:bg-gray-800"
                          onClick={() => setIsPreviewMaximized(true)}
                        >
                          <Fullscreen className="w-3.5 h-3.5 text-gray-500" />
                        </Button>
                      </div>
                    </div>
                  </div>

                  <Dialog
                    open={isPreviewMaximized}
                    onOpenChange={setIsPreviewMaximized}
                  >
                    <DialogContent className="max-w-[90vw] w-[1000px] h-[90vh] p-0 bg-gray-100 dark:bg-[#141518] border-none overflow-hidden flex flex-col">
                      <DialogHeader className="p-4 bg-white dark:bg-[#1a1b1e] border-b shrink-0">
                        <DialogTitle className="text-sm font-semibold flex items-center gap-2">
                          <FileText className="w-4 h-4 text-emerald-600" />
                          Full Scale Document Preview
                        </DialogTitle>
                        <DialogDescription className="text-[11.5px] font-medium text-gray-500 dark:text-gray-400">
                          Reviewing {formData.invoiceTemplate} layout at 1:1
                          scale
                        </DialogDescription>
                      </DialogHeader>
                      <div className="flex-1 overflow-auto p-4 md:p-8 flex justify-center bg-gray-200/50 dark:bg-[#1a1b1e]/50">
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

                  <div className="w-full h-[600px] bg-gray-200/50 dark:bg-[#141518]/40 rounded-3xl border border-gray-200/50 dark:border-[#2a2b2e]/50 overflow-hidden relative group">
                    <div className="absolute inset-0 overflow-y-auto p-8 scrollbar-hide">
                      <div
                        ref={printRef}
                        className="bg-white text-black shadow-2xl mx-auto origin-top transition-all duration-500 rounded-sm w-full max-w-[210mm]"
                      >
                        <InvoiceA4Template
                          sale={mockSale}
                          settings={formData}
                          business={businessData}
                          templateName={formData.invoiceTemplate}
                        />
                      </div>
                    </div>
                    <div className="absolute inset-0 pointer-events-none border-[12px] border-gray-200/20 dark:border-gray-950/20 rounded-3xl"></div>
                  </div>

                  <div className="mt-4 p-4 rounded-md bg-emerald-500/5 border border-emerald-500/10 flex items-center gap-3">
                    <div className="p-1.5 rounded-md bg-emerald-500/10 text-emerald-600">
                      <RotateCcw className="w-3.5 h-3.5" />
                    </div>
                    <p className="text-[11.5px] font-medium text-emerald-800/70 dark:text-emerald-400/70">
                      Changes above update the preview in real time.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
      </div>

      {!locked && (
        <div className="fixed bottom-6 right-6 md:right-10 z-50 animate-in fade-in slide-in-from-bottom-6 duration-500">
          <div className="flex items-center gap-3 p-1.5 rounded-lg bg-white/60 dark:bg-[#1a1b1e]/60 backdrop-blur-xl border border-white/20 dark:border-[#2a2b2e]/50 shadow-[0_20px_50px_rgba(0,0,0,0.15)] dark:shadow-[0_20px_50px_rgba(0,0,0,0.3)]">
            <SaveBar
              onSave={handleSave}
              isSaving={isSaving}
              disabled={!hasPermission(PERMISSIONS.SETTINGS_POS)}
              saveLabel="Save Configuration"
              className="pt-0"
            />

            <div className="h-8 w-[1px] bg-gray-200 dark:bg-gray-700/50 mx-1" />

            <Button
              variant="ghost"
              size="icon"
              onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
              className="h-9 w-9 rounded-md text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition-all"
            >
              <RotateCcw className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
