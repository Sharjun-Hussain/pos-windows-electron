"use client";

import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  GripVertical,
  Loader2,
  ScanLine,
  ScrollText,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useSettings } from "@/app/hooks/swr/useSettings";
import { BarcodeSticker } from "@/components/barcode/barcode-sticker";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Slider } from "@/components/ui/slider";
import { Tabs, TabsList } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import {
  fieldLabelCls,
  inputCls,
  SaveBar,
  SectionHeader,
  SettingsCard,
  SettingsTabTrigger,
  sectionHeadingCls,
  tabListCls,
} from "./settings-primitives";

const DEFAULT_SETTINGS = {
  paperType: "roll",
  labelWidth: 50,
  labelHeight: 30,
  perRow: 1,
  marginTop: 10,
  marginLeft: 10,
  marginRight: 0,
  marginBottom: 0,
  gapX: 2,
  gapY: 2,
  qtyMode: "custom",
  customQty: 1,
  barcodeFormat: "CODE128",
  barThickness: 1.5,
  barHeight: 30,
  barFontSize: 12,
  showFields: {
    name: true,
    variant: true,
    sku: true,
    barcode: true,
    barcodeImage: true,
    price: true,
    supplierCode: false,
    customText: false,
  },
  fieldOrder: [
    "name",
    "variant",
    "barcodeImage",
    "price",
    "sku",
    "barcode",
    "supplierCode",
    "customText",
  ],
  customTextContent: "",
  layoutMode: "classic",
  stickerMode: "barcode",
  expiryDates: { mfd: "", exp: "" },
  slFields: {
    weight: "12 PCS",
    distributor: "Inzeedo Logistics",
    priceType: "price",
  },
};

const SortableFieldItem = ({ id, label, checked, onToggle }) => {
  const { attributes, listeners, setNodeRef, transform, transition } =
    useSortable({ id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="flex items-center space-x-3 bg-white dark:bg-[#141518] border border-gray-200/80 dark:border-white/[0.07] p-2.5 rounded-md shadow-sm mb-2 z-10 relative"
    >
      <div
        {...attributes}
        {...listeners}
        className="cursor-grab hover:text-emerald-600 text-gray-400 touch-none"
      >
        <GripVertical className="h-4 w-4" />
      </div>
      <Checkbox
        id={`setting-field-${id}`}
        checked={checked}
        onCheckedChange={onToggle}
        className="h-4 w-4"
      />
      <Label
        htmlFor={`setting-field-${id}`}
        className={cn(fieldLabelCls, "cursor-pointer select-none")}
      >
        {label}
      </Label>
    </div>
  );
};

const SAMPLE_PRODUCT = {
  name: "Premium Cotton T-Shirt",
  variant: "L / Navy Blue",
  sku: "TSH-NVY-L",
  barcode: "890123456789",
  price: 1250,
  wholesale_price: 1000,
  mrp_price: 1500,
  supplier_code: "SUP-001",
};

export function BarcodeSettings() {
  const { data: session } = useSession();
  const { useModularSettings, updateModularSettings } = useSettings();
  const {
    data: barcodeSettings,
    isLoading,
    mutate,
  } = useModularSettings("barcode");

  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [isSaving, setIsSaving] = useState(false);
  const [zoomLevel, setZoomLevel] = useState([1]);

  useEffect(() => {
    if (barcodeSettings?.data) {
      setSettings({ ...DEFAULT_SETTINGS, ...barcodeSettings.data });
    }
  }, [barcodeSettings]);

  const updateSetting = (key, value) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const handleDragEnd = (event) => {
    const { active, over } = event;

    if (active.id !== over.id) {
      setSettings((settings) => {
        const oldIndex = settings.fieldOrder.indexOf(active.id);
        const newIndex = settings.fieldOrder.indexOf(over.id);

        return {
          ...settings,
          fieldOrder: arrayMove(settings.fieldOrder, oldIndex, newIndex),
        };
      });
    }
  };

  const toggleField = (field) => {
    setSettings((prev) => ({
      ...prev,
      showFields: { ...prev.showFields, [field]: !prev.showFields[field] },
    }));
  };

  const handleSave = async () => {
    if (!session?.accessToken) return;
    setIsSaving(true);
    try {
      await updateModularSettings("barcode", settings);
      toast.success("Barcode settings updated successfully");
      mutate();
    } catch (error) {
      console.error(error);
      toast.error("Failed to save barcode settings");
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-emerald-600" />
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:p-5">
        {/* ── Left: Settings Controls ── */}
        <div className="col-span-full space-y-4">
          {/* Paper & Layout */}
          <SettingsCard bodyClassName="p-4 sm:p-5">
            <SectionHeader icon={ScrollText} title="Paper & Layout" />

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:p-5">
              {/* Left column */}
              <div className="space-y-4">
                <Tabs
                  value={settings.paperType}
                  onValueChange={(v) => updateSetting("paperType", v)}
                  className="w-full"
                >
                  <TabsList
                    className={cn(tabListCls, "w-full grid grid-cols-2 h-10")}
                  >
                    <SettingsTabTrigger value="roll">
                      Label Roll
                    </SettingsTabTrigger>
                    <SettingsTabTrigger value="a4">A4 Sheet</SettingsTabTrigger>
                  </TabsList>
                </Tabs>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className={fieldLabelCls}>Width (mm)</Label>
                    <Input
                      type="number"
                      value={settings.labelWidth}
                      onChange={(e) =>
                        updateSetting("labelWidth", Number(e.target.value))
                      }
                      className={inputCls}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className={fieldLabelCls}>Height (mm)</Label>
                    <Input
                      type="number"
                      value={settings.labelHeight}
                      onChange={(e) =>
                        updateSetting("labelHeight", Number(e.target.value))
                      }
                      className={inputCls}
                    />
                  </div>
                </div>

                {/* Labels Per Row */}
                <div className="space-y-1.5">
                  <Label className={fieldLabelCls}>Labels Per Row</Label>
                  <div className="flex gap-2">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => updateSetting("perRow", n)}
                        className={`flex-1 h-10 rounded-md text-sm font-bold border transition-all duration-150
                                                    ${
                                                      settings.perRow === n
                                                        ? "bg-emerald-600 border-emerald-600 text-white shadow-sm shadow-emerald-500/30"
                                                        : "bg-white dark:bg-[#141518] border-gray-200/80 dark:border-white/[0.08] text-gray-600 dark:text-gray-400 hover:border-emerald-400 hover:text-emerald-600"
                                                    }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right column — margins & gaps */}
              <div className="grid grid-cols-2 gap-4 content-start">
                <div className="space-y-1.5">
                  <Label className={fieldLabelCls}>Top Margin (mm)</Label>
                  <Input
                    type="number"
                    value={settings.marginTop}
                    onChange={(e) =>
                      updateSetting("marginTop", Number(e.target.value))
                    }
                    className={inputCls}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className={fieldLabelCls}>Right Margin (mm)</Label>
                  <Input
                    type="number"
                    value={settings.marginRight ?? 0}
                    onChange={(e) =>
                      updateSetting("marginRight", Number(e.target.value))
                    }
                    className={inputCls}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className={fieldLabelCls}>Bottom Margin (mm)</Label>
                  <Input
                    type="number"
                    value={settings.marginBottom ?? 0}
                    onChange={(e) =>
                      updateSetting("marginBottom", Number(e.target.value))
                    }
                    className={inputCls}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className={fieldLabelCls}>Left Margin (mm)</Label>
                  <Input
                    type="number"
                    value={settings.marginLeft}
                    onChange={(e) =>
                      updateSetting("marginLeft", Number(e.target.value))
                    }
                    className={inputCls}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className={fieldLabelCls}>Gap X (mm)</Label>
                  <Input
                    type="number"
                    value={settings.gapX}
                    onChange={(e) =>
                      updateSetting("gapX", Number(e.target.value))
                    }
                    className={inputCls}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className={fieldLabelCls}>Gap Y (mm)</Label>
                  <Input
                    type="number"
                    value={settings.gapY}
                    onChange={(e) =>
                      updateSetting("gapY", Number(e.target.value))
                    }
                    className={inputCls}
                  />
                </div>
              </div>
            </div>
          </SettingsCard>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:p-5">
            {/* Display Fields */}
            <SettingsCard bodyClassName="p-4 sm:p-5">
              <SectionHeader icon={ScanLine} title="Display Fields" />

              <div className="bg-gray-50/50 dark:bg-[#1a1b1e]/50 p-3 rounded-lg border border-gray-200/80 dark:border-white/[0.07]">
                <DndContext
                  sensors={sensors}
                  collisionDetection={closestCenter}
                  onDragEnd={handleDragEnd}
                >
                  <SortableContext
                    items={settings.fieldOrder || DEFAULT_SETTINGS.fieldOrder}
                    strategy={verticalListSortingStrategy}
                  >
                    {(settings.fieldOrder || DEFAULT_SETTINGS.fieldOrder).map(
                      (key) => {
                        if (key === "customTextContent") return null;
                        const labelMap = {
                          name: "Product Name",
                          variant: "Variant Info",
                          sku: "SKU Number",
                          barcode: "Barcode ID",
                          barcodeImage: "Barcode Graphic",
                          price: "Selling Price",
                          supplierCode: "Supplier Code",
                          customText: "Custom Footer",
                        };
                        return (
                          <SortableFieldItem
                            key={key}
                            id={key}
                            label={labelMap[key] || key}
                            checked={settings.showFields[key]}
                            onToggle={() => toggleField(key)}
                          />
                        );
                      },
                    )}
                  </SortableContext>
                </DndContext>
              </div>

              <div className="space-y-2 mt-5 animate-in fade-in duration-300">
                <Label className={sectionHeadingCls}>
                  Sticker Design Layout
                </Label>
                <Tabs
                  value={settings.layoutMode || "classic"}
                  onValueChange={(v) => updateSetting("layoutMode", v)}
                  className="w-full"
                >
                  <TabsList className={tabListCls}>
                    <SettingsTabTrigger value="classic">
                      Classic Stack
                    </SettingsTabTrigger>
                    <SettingsTabTrigger value="price-tag">
                      Retail Price Tag
                    </SettingsTabTrigger>
                    <SettingsTabTrigger value="sl-standard">
                      SL Standard Label
                    </SettingsTabTrigger>
                    <SettingsTabTrigger value="expiry">
                      Expiry Label
                    </SettingsTabTrigger>
                  </TabsList>
                </Tabs>
                {settings.layoutMode === "expiry" && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-3 animate-in fade-in duration-300">
                    <div className="space-y-1.5">
                      <Label className={fieldLabelCls}>
                        MFD — Manufactured
                      </Label>
                      <Input
                        type="date"
                        value={settings.expiryDates?.mfd || ""}
                        onChange={(e) =>
                          updateSetting("expiryDates", {
                            ...settings.expiryDates,
                            mfd: e.target.value,
                          })
                        }
                        className={inputCls}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className={fieldLabelCls}>EXP — Expiry</Label>
                      <Input
                        type="date"
                        value={settings.expiryDates?.exp || ""}
                        onChange={(e) =>
                          updateSetting("expiryDates", {
                            ...settings.expiryDates,
                            exp: e.target.value,
                          })
                        }
                        className={inputCls}
                      />
                    </div>
                  </div>
                )}
              </div>
            </SettingsCard>
          </div>
        </div>

        {/* ── Right: Live Preview ── */}
        <div className="lg:col-span-1">
          <div className="sticky top-24 space-y-4 border-l border-gray-200/80 dark:border-white/[0.07] pl-6 h-fit">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="size-2 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-[11px] font-bold text-gray-400 uppercase tracking-widest">
                  Live Design
                </span>
              </div>
              <div className="flex items-center gap-1.5 bg-gray-50 dark:bg-[#1a1b1e] border border-gray-200/80 dark:border-white/[0.07] p-0.5 rounded-md">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6"
                  onClick={() =>
                    setZoomLevel([Math.max(0.5, zoomLevel[0] - 0.1)])
                  }
                >
                  <ZoomOut className="h-3 w-3" />
                </Button>
                <Slider
                  value={zoomLevel}
                  onValueChange={setZoomLevel}
                  min={0.5}
                  max={2.0}
                  step={0.1}
                  className="w-14"
                />
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6"
                  onClick={() =>
                    setZoomLevel([Math.min(2.0, zoomLevel[0] + 0.1)])
                  }
                >
                  <ZoomIn className="h-3 w-3" />
                </Button>
              </div>
            </div>

            <div
              className="flex justify-center items-start pt-2 transition-all duration-300 overflow-visible"
              style={{
                transform: `scale(${zoomLevel[0]})`,
                transformOrigin: "top center",
              }}
            >
              <BarcodeSticker
                product={SAMPLE_PRODUCT}
                settings={settings}
                scale={1}
                showRulers={true}
              />
            </div>

            <div className="pt-8 space-y-3">
              <Separator />
              <SaveBar
                onSave={handleSave}
                isSaving={isSaving}
                saveLabel="Apply Config"
                savingLabel="Saving..."
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
