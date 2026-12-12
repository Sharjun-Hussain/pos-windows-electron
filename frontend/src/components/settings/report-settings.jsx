"use client";

import {
  AlignLeft,
  Grid,
  Image as ImageIcon,
  Info,
  Layers,
  Layout,
  Loader2,
  Monitor,
  Palette,
  Save,
  Table as TableIcon,
  Type,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useSettings } from "@/app/hooks/swr/useSettings";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Tabs, TabsContent, TabsList } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import {
  inputCls,
  SectionHeader,
  SettingsCard,
  SettingsTabTrigger,
  saveButtonCls,
  sectionHeadingCls,
  selectTriggerCls,
  ToggleRow,
  tabListCls,
} from "./settings-primitives";

const PRESET_THEMES = [
  {
    id: "emerald",
    label: "Emerald (Classic)",
    primary: "#10b981",
    bg: "bg-emerald-500",
  },
  { id: "slate", label: "Slate (Pro)", primary: "#334155", bg: "bg-gray-700" },
  {
    id: "indigo",
    label: "Indigo (Modern)",
    primary: "#6366f1",
    bg: "bg-indigo-500",
  },
  {
    id: "rose",
    label: "Rose (Elegant)",
    primary: "#f43f5e",
    bg: "bg-rose-500",
  },
  {
    id: "amber",
    label: "Amber (Warm)",
    primary: "#f59e0b",
    bg: "bg-amber-500",
  },
];

export function ReportSettings() {
  const { useModularSettings, updateModularSettings } = useSettings();
  const { data: response, isLoading } = useModularSettings("report");
  const [isSaving, setIsSaving] = useState(false);

  const [formData, setFormData] = useState({
    pageSize: "A4",
    orientation: "portrait",
    showLogo: true,
    logoHeight: 40,
    themeColor: "emerald",
    primaryColor: "#10b981",
    headerTitle: "Business Intelligence Report",
    showAddress: true,
    showContact: true,
    showBranchDetails: true,
    showGeneratedDate: true,
    showPrintedBy: true,
    footerText:
      "Thank you for your business. This is a computer generated document.",
    showPageNumbers: true,
    showConfidentialTag: true,
    rowDensity: "default",
    fontSize: 12,
    showBorders: true,
    accentTableHead: true,
  });

  useEffect(() => {
    if (response?.data) {
      setFormData((prev) => ({ ...prev, ...response.data }));
    }
  }, [response]);

  const handleUpdate = async () => {
    setIsSaving(true);
    try {
      const result = await updateModularSettings("report", formData);
      if (result.success) {
        toast.success("Report layout saved successfully");
      } else {
        toast.error(
          "Failed to save report settings: " +
            (result.error || "Unknown error"),
        );
      }
    } catch (_error) {
      toast.error("Failed to save report settings");
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="h-96 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-emerald-500 animate-spin" />
      </div>
    );
  }

  return (
    <Tabs defaultValue="appearance" className="w-full space-y-4">
      <div className="flex items-center justify-between gap-4 border-b border-gray-200/70 dark:border-white/[0.07]">
        <TabsList className={tabListCls}>
          <SettingsTabTrigger value="appearance" icon={Palette}>
            Appearance
          </SettingsTabTrigger>
          {formData.product_sales_report_print_type !== "thermal" && (
            <>
              <SettingsTabTrigger value="header" icon={Type}>
                Header & Identity
              </SettingsTabTrigger>
              <SettingsTabTrigger value="table" icon={TableIcon}>
                Table & Content
              </SettingsTabTrigger>
              <SettingsTabTrigger value="footer" icon={AlignLeft}>
                Footer
              </SettingsTabTrigger>
            </>
          )}
        </TabsList>
      </div>

      <div className="flex flex-col lg:flex-row gap-4">
        {/* ─── LEFT: CONFIGURATION ─── */}
        <div className="flex-1 space-y-4">
          <SettingsCard bodyClassName="p-0">
            {/* --- APPEARANCE --- */}
            <TabsContent
              value="appearance"
              className="p-4 sm:p-5 m-0 space-y-4 animate-in fade-in duration-300"
            >
              <section>
                <SectionHeader
                  icon={Layout}
                  title="Print Layout Format"
                  description="Select the primary output format for your reports"
                />
                <div className="ml-9">
                  <div className="space-y-2">
                    <Label className={sectionHeadingCls}>
                      Sales By Product Format
                    </Label>
                    <Select
                      value={formData.product_sales_report_print_type || "A4"}
                      onValueChange={(val) =>
                        setFormData((p) => ({
                          ...p,
                          product_sales_report_print_type: val,
                        }))
                      }
                    >
                      <SelectTrigger
                        className={cn(selectTriggerCls, "max-w-[300px]")}
                      >
                        <SelectValue placeholder="Select Layout" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="A4">
                          A4 (Standard Document)
                        </SelectItem>
                        <SelectItem value="thermal">
                          Thermal (Receipt Printer)
                        </SelectItem>
                      </SelectContent>
                    </Select>
                    {formData.product_sales_report_print_type === "thermal" && (
                      <p className="text-[11px] text-amber-600 font-medium mt-2">
                        Note: Thermal printing removes colors and fixes
                        dimensions to 80mm width.
                      </p>
                    )}
                  </div>
                </div>
              </section>

              {formData.product_sales_report_print_type !== "thermal" && (
                <>
                  <section>
                    <SectionHeader
                      icon={Layout}
                      title="Document Geometry"
                      description="Configure page size and orientation for printed reports"
                    />
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 ml-9">
                      <div className="space-y-2">
                        <Label className={sectionHeadingCls}>Page Size</Label>
                        <Select
                          value={formData.pageSize}
                          onValueChange={(val) =>
                            setFormData((p) => ({ ...p, pageSize: val }))
                          }
                        >
                          <SelectTrigger className={selectTriggerCls}>
                            <SelectValue placeholder="Select Size" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="A4">A4 (Standard)</SelectItem>
                            <SelectItem value="Letter">US Letter</SelectItem>
                            <SelectItem value="A5">A5 (Compact)</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label className={sectionHeadingCls}>Orientation</Label>
                        <Select
                          value={formData.orientation}
                          onValueChange={(val) =>
                            setFormData((p) => ({ ...p, orientation: val }))
                          }
                        >
                          <SelectTrigger className={selectTriggerCls}>
                            <SelectValue placeholder="Select Orientation" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="portrait">
                              Portrait (Vertical)
                            </SelectItem>
                            <SelectItem value="landscape">
                              Landscape (Horizontal)
                            </SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </section>

                  <section>
                    <SectionHeader
                      icon={Palette}
                      title="Brand & Palette"
                      description="Set your reports' core visual theme"
                    />
                    <div className="ml-9">
                      <Label className={cn(sectionHeadingCls, "mb-3 block")}>
                        Theme Preset
                      </Label>
                      <div className="flex flex-wrap gap-3">
                        {PRESET_THEMES.map((theme) => (
                          <button
                            type="button"
                            key={theme.id}
                            onClick={() =>
                              setFormData((p) => ({
                                ...p,
                                themeColor: theme.id,
                                primaryColor: theme.primary,
                              }))
                            }
                            className={cn(
                              "flex items-center gap-2 px-3 py-2 rounded-lg border transition-all",
                              formData.themeColor === theme.id
                                ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-500/10 ring-1 ring-emerald-500"
                                : "border-gray-200/80 dark:border-white/[0.08] hover:border-gray-300",
                            )}
                          >
                            <div
                              className={cn("w-3 h-3 rounded-full", theme.bg)}
                            />
                            <span className="text-[12.5px] font-medium">
                              {theme.label}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </section>
                </>
              )}
            </TabsContent>

            {/* --- HEADER --- */}
            <TabsContent
              value="header"
              className="p-4 sm:p-5 m-0 space-y-4 animate-in fade-in duration-300"
            >
              <section>
                <SectionHeader
                  icon={Type}
                  title="Header Text"
                  description="Custom title displayed at the top of every report"
                />
                <div className="ml-9 space-y-4">
                  <div className="space-y-2">
                    <Label className={sectionHeadingCls}>
                      Report Header Title
                    </Label>
                    <Input
                      value={formData.headerTitle}
                      onChange={(e) =>
                        setFormData((p) => ({
                          ...p,
                          headerTitle: e.target.value,
                        }))
                      }
                      className={cn(
                        inputCls,
                        "focus-visible:ring-emerald-500/30",
                      )}
                    />
                  </div>
                </div>
              </section>

              <section>
                <SectionHeader
                  icon={ImageIcon}
                  title="Identity Elements"
                  description="Control which business details are visible"
                />
                <div className="ml-9 space-y-1">
                  <ToggleRow
                    label="Show Business Logo"
                    description="Display your shop logo in the top corner"
                    checked={formData.showLogo}
                    onCheckedChange={(val) =>
                      setFormData((p) => ({ ...p, showLogo: val }))
                    }
                  />
                  {formData.showLogo && (
                    <div className="px-3 py-3 rounded-md bg-gray-50/50 dark:bg-[#1a1b1e]/50 mb-3 ml-2 border-l-2 border-emerald-500">
                      <Label
                        className={cn(
                          sectionHeadingCls,
                          "flex justify-between",
                        )}
                      >
                        Logo Size (Height) <span>{formData.logoHeight}px</span>
                      </Label>
                      <Slider
                        value={[formData.logoHeight]}
                        onValueChange={([val]) =>
                          setFormData((p) => ({ ...p, logoHeight: val }))
                        }
                        min={20}
                        max={100}
                        step={5}
                        className="mt-3"
                      />
                    </div>
                  )}
                  <ToggleRow
                    label="Show Physical Address"
                    description="Include shop address in the header"
                    checked={formData.showAddress}
                    onCheckedChange={(val) =>
                      setFormData((p) => ({ ...p, showAddress: val }))
                    }
                  />
                  <ToggleRow
                    label="Show Contact Numbers"
                    description="Display phone & email details"
                    checked={formData.showContact}
                    onCheckedChange={(val) =>
                      setFormData((p) => ({ ...p, showContact: val }))
                    }
                  />
                  <ToggleRow
                    label="Show Generated Timestamp"
                    description="Print date and time of report generation"
                    checked={formData.showGeneratedDate}
                    onCheckedChange={(val) =>
                      setFormData((p) => ({ ...p, showGeneratedDate: val }))
                    }
                  />
                </div>
              </section>
            </TabsContent>

            {/* --- TABLE --- */}
            <TabsContent
              value="table"
              className="p-4 sm:p-5 m-0 space-y-4 animate-in fade-in duration-300"
            >
              <section>
                <SectionHeader
                  icon={TableIcon}
                  title="Grid Layout"
                  description="Customize how data tables are rendered"
                />
                <div className="ml-9 grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className={sectionHeadingCls}>Row Density</Label>
                    <Select
                      value={formData.rowDensity}
                      onValueChange={(val) =>
                        setFormData((p) => ({ ...p, rowDensity: val }))
                      }
                    >
                      <SelectTrigger className={selectTriggerCls}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="compact">
                          Compact (More Rows)
                        </SelectItem>
                        <SelectItem value="default">Default</SelectItem>
                        <SelectItem value="spacious">Spacious</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label
                      className={cn(sectionHeadingCls, "flex justify-between")}
                    >
                      Font Size <span>{formData.fontSize}pt</span>
                    </Label>
                    <Slider
                      value={[formData.fontSize]}
                      onValueChange={([val]) =>
                        setFormData((p) => ({ ...p, fontSize: val }))
                      }
                      min={8}
                      max={16}
                      step={1}
                      className="mt-2"
                    />
                  </div>
                </div>
                <div className="ml-9 mt-6 space-y-1">
                  <ToggleRow
                    label="Enable Grid Borders"
                    description="Show borders between cells and rows"
                    checked={formData.showBorders}
                    onCheckedChange={(val) =>
                      setFormData((p) => ({ ...p, showBorders: val }))
                    }
                  />
                  <ToggleRow
                    label="Accent Table Headers"
                    description="Apply theme color to the top header row"
                    checked={formData.accentTableHead}
                    onCheckedChange={(val) =>
                      setFormData((p) => ({ ...p, accentTableHead: val }))
                    }
                  />
                </div>
              </section>
            </TabsContent>

            {/* --- FOOTER --- */}
            <TabsContent
              value="footer"
              className="p-4 sm:p-5 m-0 space-y-4 animate-in fade-in duration-300"
            >
              <section>
                <SectionHeader
                  icon={AlignLeft}
                  title="Footer Content"
                  description="Text and metadata at the bottom of pages"
                />
                <div className="ml-9 space-y-4">
                  <div className="space-y-2">
                    <Label className={sectionHeadingCls}>
                      Custom Footer Text
                    </Label>
                    <Textarea
                      placeholder="e.g. Terms & Conditions, System generated message..."
                      value={formData.footerText}
                      onChange={(e) =>
                        setFormData((p) => ({
                          ...p,
                          footerText: e.target.value,
                        }))
                      }
                      className="min-h-[80px] rounded-md border-gray-200/80 dark:border-white/[0.08] bg-white dark:bg-[#16171a] font-medium text-sm focus-visible:ring-emerald-500/30"
                    />
                  </div>
                </div>
              </section>

              <section>
                <SectionHeader
                  icon={Grid}
                  title="Page Metrics"
                  description="Control page-level indicators"
                />
                <div className="ml-9 space-y-1">
                  <ToggleRow
                    label="Show Page Numbers"
                    description="Display 'Page X of Y' in the footer"
                    checked={formData.showPageNumbers}
                    onCheckedChange={(val) =>
                      setFormData((p) => ({ ...p, showPageNumbers: val }))
                    }
                  />
                  <ToggleRow
                    label="Show 'Printed By'"
                    description="Include the name of the staff member who printed"
                    checked={formData.showPrintedBy}
                    onCheckedChange={(val) =>
                      setFormData((p) => ({ ...p, showPrintedBy: val }))
                    }
                  />
                  <ToggleRow
                    label="Confidentiality Tag"
                    description="Mark reports with a 'Confidential' badge"
                    checked={formData.showConfidentialTag}
                    onCheckedChange={(val) =>
                      setFormData((p) => ({ ...p, showConfidentialTag: val }))
                    }
                  />
                </div>
              </section>
            </TabsContent>
          </SettingsCard>

          {/* Action Bar */}
          <div className="flex items-center justify-between p-4 bg-emerald-50/50 dark:bg-emerald-500/5 rounded-lg border border-emerald-100 dark:border-emerald-500/20">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-emerald-500/10 rounded-full">
                <Info className="w-4 h-4 text-emerald-600" />
              </div>
              <div>
                <p className="text-[13px] font-semibold text-gray-900 dark:text-gray-100">
                  Save Changes
                </p>
                <p className="text-[11.5px] font-medium text-gray-500 dark:text-gray-400">
                  Layout changes apply to all new print jobs
                </p>
              </div>
            </div>
            <Button
              disabled={isSaving}
              onClick={handleUpdate}
              className={saveButtonCls}
            >
              {isSaving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              Save Layout
            </Button>
          </div>
        </div>

        {/* ─── RIGHT: PREVIEW ─── */}
        <div className="hidden lg:block w-[400px] shrink-0">
          <div className="sticky top-24 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-gray-400 dark:text-gray-500 flex items-center gap-2">
                <Monitor className="w-3.5 h-3.5" /> Real-time Preview
              </h4>
              <Badge
                variant="outline"
                className="text-[10px] font-semibold uppercase py-0 px-2 h-5 bg-emerald-50 border-emerald-200 text-emerald-700"
              >
                A4 {formData.orientation}
              </Badge>
            </div>

            <Card
              className={cn(
                "border-2 border-gray-200/80 dark:border-white/[0.07] shadow-2xl bg-white flex flex-col transition-all duration-500 overflow-hidden",
                formData.product_sales_report_print_type === "thermal"
                  ? "w-[280px] mx-auto aspect-auto min-h-[400px] p-4 text-black font-mono rounded-none border-dashed"
                  : `p-4 sm:p-5 text-gray-900 ${formData.orientation === "landscape" ? "aspect-[1.41/1]" : "aspect-[1/1.41]"}`,
              )}
            >
              {formData.product_sales_report_print_type === "thermal" ? (
                // Thermal Receipt Preview
                <div className="flex-1 w-full text-[9px] uppercase tracking-tighter leading-tight font-bold">
                  <div className="text-center space-y-1 mb-4">
                    <h1 className="text-sm font-black">
                      {formData.headerTitle || "BUSINESS NAME"}
                    </h1>
                    <div>
                      {formData.showAddress && (
                        <p>123 Business Road, Colombo 03</p>
                      )}
                      {formData.showContact && <p>TEL: +94 11 234 5678</p>}
                    </div>
                    <h2 className="mt-2 text-xs border-t border-black pt-1">
                      CASHIER-OUT REPORT
                    </h2>
                  </div>

                  <div className="border-y border-dashed border-black py-2 mb-2 space-y-0.5">
                    <div className="flex justify-between">
                      <span>Date:</span>
                      <span>01/05/26 14:30</span>
                    </div>
                    {formData.showBranchDetails && (
                      <div className="flex justify-between mt-1 pt-1 border-t border-dotted border-black">
                        <span>Branch:</span>
                        <span>Main Terminal</span>
                      </div>
                    )}
                  </div>

                  <div className="border-b border-black pb-2 mb-2">
                    <h3 className="font-bold border-b border-black mb-1">
                      A. Cash In/Out
                    </h3>
                    <div className="flex justify-between">
                      <span>Beginning Balance</span>
                      <span>500.00</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Total Cash Sales</span>
                      <span>1,200.00</span>
                    </div>
                    <div className="flex justify-between text-black">
                      <span>Cash Out</span>
                      <span>100.00</span>
                    </div>
                  </div>

                  <div className="mt-8 text-center border-t border-dashed border-black pt-2">
                    <p className="text-[10px]">
                      {formData.footerText || "*** END OF REPORT ***"}
                    </p>
                  </div>
                </div>
              ) : (
                // A4 Document Preview
                <>
                  <div
                    className="flex justify-between items-start border-b-2 pb-4 mb-4 transition-all duration-300"
                    style={{ borderColor: formData.primaryColor }}
                  >
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        {formData.showLogo && (
                          <div
                            className="bg-gray-900 text-white flex items-center justify-center font-bold text-[8px] rounded"
                            style={{
                              height: `${formData.logoHeight / 2}px`,
                              width: `${formData.logoHeight / 2}px`,
                            }}
                          >
                            LOGO
                          </div>
                        )}
                        <h5 className="font-bold text-xs">BUSINESS NAME</h5>
                      </div>
                      <h6 className="text-[10px] font-bold text-gray-400 uppercase tracking-wide">
                        {formData.headerTitle || "Business Report"}
                      </h6>

                      <div className="space-y-1.5 mt-2">
                        <div className="space-y-0.5">
                          {formData.showAddress && (
                            <p className="text-[8px] text-gray-400">
                              123 Business Road, Colombo 03
                            </p>
                          )}
                          {formData.showContact && (
                            <p className="text-[8px] text-gray-400">
                              +94 11 234 5678 | contact@business.com
                            </p>
                          )}
                        </div>

                        {formData.showBranchDetails && (
                          <div className="space-y-0.5 pt-1 border-t border-gray-100 max-w-[120px]">
                            <p className="text-[8px] text-gray-500">
                              <strong>Branch:</strong> Main Terminal
                            </p>
                            <p className="text-[8px] text-gray-400">
                              456 Terminal Ave, City Center
                            </p>
                            <p className="text-[8px] text-gray-500">
                              <strong>Manager:</strong> John Doe
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="text-right text-[8px] text-gray-400 space-y-0.5">
                      {formData.showGeneratedDate && (
                        <p>
                          <strong>Date Generated:</strong> 01 May 2026, 14:30 PM
                        </p>
                      )}
                      {formData.showConfidentialTag && (
                        <div className="inline-block mt-1 px-1.5 py-0.5 rounded border border-rose-200 bg-rose-50 text-rose-600 font-bold uppercase tracking-tighter text-[6px]">
                          Confidential
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex-1 space-y-3">
                    <div className="h-4 w-1/3 bg-gray-100 rounded" />
                    <div
                      className="border rounded overflow-hidden"
                      style={{
                        borderColor: formData.showBorders
                          ? "#e2e8f0"
                          : "transparent",
                      }}
                    >
                      <div
                        className={cn(
                          "h-6 flex items-center px-2",
                          formData.accentTableHead
                            ? "text-white"
                            : "bg-gray-100",
                        )}
                        style={{
                          backgroundColor: formData.accentTableHead
                            ? formData.primaryColor
                            : undefined,
                        }}
                      >
                        <div className="h-2 w-16 bg-white/30 rounded mr-auto" />
                        <div className="h-2 w-8 bg-white/30 rounded" />
                      </div>
                      {[1, 2, 3, 4].map((i) => (
                        <div
                          key={i}
                          className={cn(
                            "h-8 border-b flex items-center px-2",
                            formData.rowDensity === "compact"
                              ? "h-6"
                              : formData.rowDensity === "spacious"
                                ? "h-10"
                                : "h-8",
                          )}
                          style={{
                            borderColor: formData.showBorders
                              ? "#f1f5f9"
                              : "transparent",
                          }}
                        >
                          <div className="h-2 w-24 bg-gray-100 rounded mr-auto" />
                          <div className="h-2 w-10 bg-gray-100 rounded" />
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="mt-auto pt-3 border-t border-gray-100 flex justify-between items-center text-[7px] text-gray-400 font-medium">
                    {formData.showPrintedBy && <span>By: Admin</span>}
                    <span className="flex-1 text-center px-4 line-clamp-1">
                      {formData.footerText}
                    </span>
                    {formData.showPageNumbers && <span>Page 1 of 1</span>}
                  </div>
                </>
              )}
            </Card>

            <div className="p-4 rounded-lg bg-gray-50 dark:bg-white/[0.03] border border-gray-100 dark:border-white/[0.06]">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-blue-500/10 rounded-lg">
                  <Layers className="w-4 h-4 text-blue-600" />
                </div>
                <p className="text-[11.5px] font-medium text-gray-500 dark:text-gray-400 leading-normal">
                  The preview is an approximation of the final print.
                  Fine-tuning for specific printers may be required.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Tabs>
  );
}

function Badge({ children, className }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
        className,
      )}
    >
      {children}
    </span>
  );
}
