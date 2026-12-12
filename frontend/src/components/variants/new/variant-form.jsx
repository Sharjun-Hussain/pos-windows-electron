"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertTriangle,
  Barcode,
  Boxes,
  CheckCircle2,
  ChevronRight,
  Copy,
  Crown,
  DollarSign,
  Edit3,
  FileText,
  HelpCircle,
  ImageIcon,
  ImagePlus,
  Layers,
  Loader2,
  Package,
  Palette,
  Plus,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  Sparkles,
  Tag,
  Trash2,
  TrendingUp,
  Upload,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useMemo, useState } from "react";
import BarcodeDisplay from "react-barcode";
import { useDropzone } from "react-dropzone";
import { useFieldArray, useForm } from "react-hook-form";
import { toast } from "sonner";
import * as z from "zod";
import { ProductFormSkeleton } from "@/app/skeletons/products/product-form-skeleton";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
// UI Components
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useFormRestore } from "@/hooks/use-form-restore";
import { useCurrency } from "@/hooks/useCurrency";
import { cn, getImageUrl } from "@/lib/utils";
import { ProductInsightSheet } from "../../products/ProductInsightSheet";

// --- HELPERS ---
function ProductImageWithPlaceholder({
  src,
  alt = "Product image",
  className = "w-full h-full object-cover",
  fallbackClassName = "w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-muted/50 via-muted/20 to-muted/40 text-muted-foreground/50 select-none",
  iconClassName = "size-5 text-muted-foreground/40",
  showLabel = false,
  labelText = "No Image",
}) {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [src]);

  if (!src || hasError) {
    return (
      <div
        className={cn(fallbackClassName)}
        title={alt || "No image available"}
      >
        <ImageIcon className={iconClassName} />
        {showLabel && (
          <span className="text-[10px] font-semibold text-muted-foreground/60 tracking-wider uppercase mt-1">
            {labelText}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      onError={() => setHasError(true)}
      className={className}
      loading="lazy"
    />
  );
}

const getInitials = (name) => {
  if (!name) return "P";
  const words = name.trim().split(/\s+/);
  if (words.length > 1) {
    return (words[0][0] + words[words.length - 1][0]).toUpperCase();
  }
  return name.substring(0, 2).toUpperCase();
};

const parseStoredImages = (image) => {
  if (!image) return [];
  try {
    const parsed = JSON.parse(image);
    const arr = Array.isArray(parsed) ? parsed : [parsed];
    return arr.filter(Boolean);
  } catch (_e) {
    return [image];
  }
};

const ean13CheckDigit = (first12) => {
  const d = String(first12).replace(/\D/g, "").padStart(12, "0").slice(-12);
  let sum = 0;
  for (let i = 0; i < 12; i++)
    sum += parseInt(d[i], 10) * (i % 2 === 0 ? 1 : 3);
  return String((10 - (sum % 10)) % 10);
};

const toFormAttributes = (variant) => {
  if (!variant) return [];
  if (Array.isArray(variant.attributes) && variant.attributes.length > 0) {
    return variant.attributes.map((a) => ({
      attribute_id: a.attribute_id || null,
      name: a.name || "",
      value: a.value || "",
    }));
  }
  if (
    Array.isArray(variant.attribute_values) &&
    variant.attribute_values.length > 0
  ) {
    return variant.attribute_values.map((av) => ({
      attribute_id: av.attribute?.id || av.attribute_id || null,
      name: av.attribute?.name || av.name || "",
      value: av.value || "",
    }));
  }
  return [];
};

// Quick suggestions for attribute presets
const PRESET_ATTRIBUTES = [
  { name: "Size", icon: Tag, placeholder: "e.g. Small, XL, 42, 250ML" },
  {
    name: "Color",
    icon: Palette,
    placeholder: "e.g. Midnight Black, Rose Gold",
  },
  {
    name: "Volume / Weight",
    icon: Layers,
    placeholder: "e.g. 500ml, 1kg, 250g",
  },
  {
    name: "Material",
    icon: Sparkles,
    placeholder: "e.g. 100% Cotton, Stainless Steel",
  },
  {
    name: "Flavor / Scent",
    icon: Sparkles,
    placeholder: "e.g. Vanilla, Noir, Berry",
  },
  { name: "Pack Size", icon: Package, placeholder: "e.g. Pack of 3, 12 pcs" },
];

// --- ZOD SCHEMA ---
const variantFormSchema = z.object({
  product_id: z.string().min(1, "Choose a parent product"),
  name: z.string().optional(),
  sku: z.string().min(1, "SKU is required"),
  code: z.string().optional(),
  barcode: z.string().optional(),
  price: z.coerce.number().min(0).default(0),
  wholesale_price: z.coerce.number().min(0).default(0),
  cost_price: z.coerce.number().min(0).default(0),
  mrp_price: z.coerce.number().min(0).default(0),
  stock_quantity: z.coerce.number().min(0).default(0),
  track_inventory: z.boolean().default(true),
  description: z.string().optional(),
  is_active: z.boolean().default(true),
  is_default: z.boolean().default(false),
  images: z.any().optional(),
  attributes: z
    .array(
      z.object({
        attribute_id: z.string().nullable().optional(),
        name: z.string().min(1, "Attribute name is required"),
        value: z.string().optional(),
      }),
    )
    .optional(),
});

// Safe Barcode SVG Component with error guard
const SafeBarcodePreview = ({ value }) => {
  if (!value || String(value).trim().length < 3) return null;
  const clean = String(value).trim();
  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white p-3 flex flex-col items-center justify-center shadow-xs overflow-hidden transition-all duration-300">
      <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider mb-1">
        Scannable Hardware Barcode
      </span>
      <div className="overflow-x-auto max-w-full flex justify-center py-0.5">
        <BarcodeDisplay
          value={clean}
          format="CODE128"
          width={1.3}
          height={38}
          fontSize={11}
          margin={0}
          displayValue={true}
          lineColor="#0f172a"
          background="#ffffff"
        />
      </div>
    </div>
  );
};

// Premium Price Input Card
const PriceInputCard = ({
  form,
  name,
  label,
  subtitle,
  currency,
  highlight = false,
  icon: Icon,
}) => (
  <FormField
    name={name}
    control={form.control}
    render={({ field }) => (
      <FormItem className="space-y-1.5">
        <div className="flex items-center justify-between">
          <FormLabel
            className={cn(
              "text-xs font-bold uppercase tracking-wider",
              highlight
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-muted-foreground",
            )}
          >
            {label}
          </FormLabel>
          {Icon && (
            <Icon
              className={cn(
                "size-3.5",
                highlight
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-muted-foreground/60",
              )}
            />
          )}
        </div>
        <FormControl>
          <div
            className={cn(
              "relative rounded-xl border transition-all duration-200 focus-within:ring-2",
              highlight
                ? "border-emerald-500/50 bg-emerald-50/20 dark:bg-emerald-500/5 focus-within:ring-emerald-500/30 focus-within:border-emerald-500 shadow-xs"
                : "border-slate-200 dark:border-slate-700/80 bg-background focus-within:ring-primary/20 focus-within:border-primary shadow-2xs",
            )}
          >
            <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-muted-foreground pointer-events-none select-none">
              {currency}
            </div>
            <Input
              type="number"
              step="0.01"
              min="0"
              placeholder="0.00"
              className="pl-13 h-11 text-base font-bold tabular-nums border-none shadow-none focus-visible:ring-0 bg-transparent"
              {...field}
              value={field.value ?? ""}
            />
          </div>
        </FormControl>
        {subtitle && (
          <p className="text-[11px] text-muted-foreground font-medium leading-tight">
            {subtitle}
          </p>
        )}
        <FormMessage className="text-[11px]" />
      </FormItem>
    )}
  />
);

export function ProductVariantForm({ initialData = null }) {
  const [submitting, setSubmitting] = useState(false);
  const [loadingList, setLoadingList] = useState(true);
  const [insightOpen, setInsightOpen] = useState(false);
  const [insightData, setInsightData] = useState(null);
  const [isCheckingBarcode, setIsCheckingBarcode] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isPopoverOpen, setIsPopoverOpen] = useState(false);
  const [newAttrName, setNewAttrName] = useState("");
  const [newAttrValue, setNewAttrValue] = useState("");
  const { currency, formatCurrency } = useCurrency();
  const [parentProducts, setParentProducts] = useState([]);
  const [detailedParent, setDetailedParent] = useState(null);
  const [currentEditingId, setCurrentEditingId] = useState(
    initialData?.id || null,
  );

  // Existing images (RAW stored paths)
  const [keptImages, setKeptImages] = useState(() =>
    parseStoredImages(initialData?.image),
  );
  // Newly added files
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [newPreviews, setNewPreviews] = useState([]);

  const { data: session } = useSession();
  const router = useRouter();
  const isEditing = !!currentEditingId;

  const form = useForm({
    resolver: zodResolver(variantFormSchema),
    defaultValues: initialData
      ? {
          track_inventory: true,
          ...initialData,
          name: initialData.name || "",
          images: [],
          attributes: toFormAttributes(initialData),
        }
      : {
          product_id: "",
          name: "",
          sku: `SKU-${Math.floor(10000 + Math.random() * 89999)}`,
          code: "",
          barcode: "",
          price: 0,
          wholesale_price: 0,
          cost_price: 0,
          mrp_price: 0,
          stock_quantity: 0,
          track_inventory: true,
          description: "",
          is_active: true,
          is_default: false,
          images: [],
          attributes: [],
        },
  });

  const { clearSavedData } = useFormRestore(form);
  const {
    fields: attrFields,
    append: appendAttr,
    remove: removeAttr,
  } = useFieldArray({
    control: form.control,
    name: "attributes",
  });

  const selectedProductId = form.watch("product_id");
  const watchedSku = form.watch("sku");
  const watchedBarcode = form.watch("barcode");
  const watchedName = form.watch("name");

  // Fetch parent product list
  useEffect(() => {
    let isMounted = true;
    const fetchList = async () => {
      try {
        const res = await fetch(
          `${process.env.NEXT_PUBLIC_API_BASE_URL}/products/active/list`,
          { headers: { Authorization: `Bearer ${session?.accessToken}` } },
        );
        const json = await res.json();
        if (isMounted && json.data) setParentProducts(json.data);
      } catch (e) {
        console.error(e);
      } finally {
        if (isMounted) setLoadingList(false);
      }
    };
    if (session?.accessToken) fetchList();
    return () => {
      isMounted = false;
    };
  }, [session]);

  // Fetch parent details
  const fetchParentDetails = useCallback(
    async (id) => {
      if (!id) {
        setDetailedParent(null);
        return;
      }
      try {
        const res = await fetch(
          `${process.env.NEXT_PUBLIC_API_BASE_URL}/products/${id}`,
          { headers: { Authorization: `Bearer ${session?.accessToken}` } },
        );
        const json = await res.json();
        if (json.status === "success") setDetailedParent(json.data);
      } catch (e) {
        console.error(e);
      }
    },
    [session?.accessToken],
  );

  useEffect(() => {
    fetchParentDetails(selectedProductId);
  }, [selectedProductId, fetchParentDetails]);

  // Merge parent-level attributes
  useEffect(() => {
    if (!detailedParent) return;
    const current = form.getValues("attributes") || [];
    const parentAttrs = Array.isArray(detailedParent.attributes)
      ? detailedParent.attributes
      : [];
    const additions = parentAttrs
      .filter(
        (pa) =>
          !current.some(
            (c) =>
              (c.attribute_id && c.attribute_id === pa.id) ||
              (c.name &&
                pa.name &&
                c.name.toLowerCase() === String(pa.name).toLowerCase()),
          ),
      )
      .map((pa) => ({
        attribute_id: pa.id || null,
        name: pa.name || "",
        value: "",
      }));
    if (additions.length > 0) {
      form.setValue("attributes", [...current, ...additions]);
    }
    if (!currentEditingId) {
      if (detailedParent.track_inventory === false)
        form.setValue("track_inventory", false);
      else if (detailedParent.product_type === "Service")
        form.setValue("track_inventory", false);
    }
  }, [detailedParent, currentEditingId, form]);

  // Image Upload Handlers
  const onDrop = useCallback(
    (acceptedFiles) => {
      const room = Math.max(0, 10 - keptImages.length - selectedFiles.length);
      const adding = acceptedFiles.slice(0, room);
      if (adding.length === 0) {
        toast.info("Maximum 10 images allowed per variant");
        return;
      }
      setSelectedFiles((prev) => [...prev, ...adding]);
      form.setValue("images", [...selectedFiles, ...adding]);
      setNewPreviews((prev) =>
        [...prev, ...adding.map((f) => URL.createObjectURL(f))].slice(0, 10),
      );
    },
    [keptImages.length, selectedFiles, form],
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { "image/*": [] },
    multiple: true,
  });

  const removeKeptImage = (index) =>
    setKeptImages((prev) => prev.filter((_, i) => i !== index));
  const removeNewImage = (index) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
    setNewPreviews((prev) => prev.filter((_, i) => i !== index));
    form.setValue(
      "images",
      selectedFiles.filter((_, i) => i !== index),
    );
  };
  const keptPreviews = useMemo(
    () => keptImages.map((p) => getImageUrl(p)).filter(Boolean),
    [keptImages],
  );

  const generateBarcode = () => {
    const rand9 = String(Math.floor(Math.random() * 1000000000)).padStart(
      9,
      "0",
    );
    const first12 = `299${rand9}`;
    const fullBarcode = `${first12}${ean13CheckDigit(first12)}`;
    form.setValue("barcode", fullBarcode, { shouldValidate: true });
    toast.success("EAN-13 Barcode generated");
  };

  const generateSkuCode = () => {
    const sku = `SKU-${Math.floor(10000 + Math.random() * 89999)}`;
    form.setValue("sku", sku, { shouldValidate: true });
    form.setValue("code", sku, { shouldValidate: true });
    toast.success("New SKU generated");
  };

  const copyToClipboard = (text, label) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    toast.success(`${label} copied to clipboard!`);
  };

  // Barcode Lookup
  const checkBarcodeInsight = useCallback(
    async (barcode) => {
      if (!barcode || barcode.length < 3 || currentEditingId) return;
      try {
        setIsCheckingBarcode(true);
        const res = await fetch(
          `${process.env.NEXT_PUBLIC_API_BASE_URL}/products/barcode/${barcode}`,
          {
            headers: { Authorization: `Bearer ${session?.accessToken}` },
          },
        );
        if (res.ok) {
          const data = await res.json();
          if (data.status === "success") {
            setInsightData(data.data);
            setInsightOpen(true);
          }
        }
      } catch (err) {
        console.error("Barcode check failed", err);
      } finally {
        setIsCheckingBarcode(false);
      }
    },
    [session?.accessToken, currentEditingId],
  );

  useEffect(() => {
    if (!watchedBarcode || watchedBarcode.length < 3 || currentEditingId)
      return;
    const timer = setTimeout(() => checkBarcodeInsight(watchedBarcode), 600);
    return () => clearTimeout(timer);
  }, [watchedBarcode, checkBarcodeInsight, currentEditingId]);

  // Sibling Switch
  const handleEditExistingVariant = (variant) => {
    setCurrentEditingId(variant.id);
    form.reset({
      ...variant,
      name: variant.name || "",
      images: [],
      attributes: toFormAttributes(variant),
    });
    setKeptImages(parseStoredImages(variant.image));
    setSelectedFiles([]);
    setNewPreviews([]);
    toast.info(
      `Switched to editing: ${variant.sku || variant.name || "variant"}`,
    );
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const confirmDelete = async () => {
    const targetId =
      deleteTarget === "current" ? currentEditingId : deleteTarget?.id;
    const parentId = detailedParent?.id || form.getValues("product_id");
    if (!targetId || !parentId) {
      setDeleteTarget(null);
      return;
    }
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/products/${parentId}/variants/${targetId}`,
        {
          method: "DELETE",
          headers: { Authorization: `Bearer ${session.accessToken}` },
        },
      );
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.message || "Delete failed");
      toast.success("Variant deleted successfully");
      setDeleteTarget(null);
      if (deleteTarget === "current") {
        goBack();
      } else {
        fetchParentDetails(parentId);
      }
    } catch (err) {
      toast.error(err.message || "Failed to delete variant");
      setDeleteTarget(null);
    }
  };

  const goBack = useCallback(() => {
    if (typeof window !== "undefined" && window.history.length > 1)
      router.back();
    else router.push("/products");
  }, [router]);

  // Submit Handler
  const handleServerSubmit = async (data, stayOnPage = false) => {
    setSubmitting(true);
    if (!session?.accessToken) return;
    try {
      if (!data.code || !String(data.code).trim()) {
        data.code =
          (data.sku && String(data.sku).trim()) ||
          `SKU-${Math.floor(10000 + Math.random() * 89999)}`;
        if (!data.sku || !String(data.sku).trim()) data.sku = data.code;
      }
      const formData = new FormData();
      Object.keys(data).forEach((key) => {
        if (key === "images") return;
        const value = data[key];
        if (key === "attributes") {
          formData.append(key, JSON.stringify(value || []));
          return;
        }
        if (typeof value === "boolean") formData.append(key, value ? "1" : "0");
        else if (value !== null && value !== undefined)
          formData.append(key, value);
      });
      formData.append("kept_images", JSON.stringify(keptImages));
      selectedFiles.forEach((file) => {
        formData.append("images[]", file);
      });

      const url = isEditing
        ? `${process.env.NEXT_PUBLIC_API_BASE_URL}/products/${data.product_id}/variants/${currentEditingId}`
        : `${process.env.NEXT_PUBLIC_API_BASE_URL}/products/${data.product_id}/variants`;
      if (isEditing) formData.append("_method", "PUT");

      const response = await fetch(url, {
        method: "POST",
        headers: { Authorization: `Bearer ${session.accessToken}` },
        body: formData,
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.message || "Save failed");

      toast.success(
        isEditing
          ? "Variant updated successfully"
          : "Variant created successfully",
      );
      clearSavedData();

      if (!isEditing && stayOnPage) {
        form.reset({
          ...data,
          name: "",
          sku: `SKU-${Math.floor(10000 + Math.random() * 89999)}`,
          code: "",
          barcode: "",
          description: "",
          images: [],
          attributes: (data.attributes || []).map((a) => ({ ...a, value: "" })),
        });
        setSelectedFiles([]);
        setNewPreviews([]);
        setKeptImages([]);
      } else if (isEditing) {
        goBack();
      } else {
        router.push("/variants");
      }
    } catch (error) {
      toast.error(error.message || "Failed to save variant");
    } finally {
      setSubmitting(false);
    }
  };

  // Keyboard shortcut Ctrl+S / Cmd+S
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "s") {
        e.preventDefault();
        form.handleSubmit((d) => handleServerSubmit(d, false))();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    // biome-ignore lint/correctness/useExhaustiveDependencies: keydown listener
  }, [form, handleServerSubmit]);

  if (loadingList && !initialData) {
    return <ProductFormSkeleton />;
  }

  const siblingVariants = detailedParent?.variants || [];
  const _primaryDisplayImage =
    keptPreviews[0] || newPreviews[0] || getImageUrl(detailedParent?.image);

  return (
    <div className="min-h-screen bg-slate-50/70 dark:bg-[#0B0F17] pb-20">
      <Form {...form}>
        <form className="w-full" onSubmit={(e) => e.preventDefault()}>
          {/* --- TOP EXECUTIVE STICKY HEADER --- */}
          <div className="sticky top-0 z-30 bg-background/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 shadow-xs">
            <div className="w-full px-4 sm:px-6 lg:px-8 xl:px-10 py-3.5 flex items-center justify-between gap-4">
              {/* Left Title and Badges */}
              <div className="flex items-center gap-3 min-w-0">
                <div className="min-w-0">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <h1 className="text-xl sm:text-2xl font-bold text-foreground tracking-tight truncate">
                      {watchedName ||
                        (watchedSku
                          ? `Variant (${watchedSku})`
                          : "Configure Variant")}
                    </h1>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Badge
                        variant="outline"
                        className={cn(
                          "text-xs font-semibold px-2.5 py-0.5 rounded-full border",
                          form.watch("is_active")
                            ? "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-500/30"
                            : "bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-200 dark:border-rose-500/30",
                        )}
                      >
                        <span
                          className={cn(
                            "size-1.5 rounded-full mr-1.5",
                            form.watch("is_active")
                              ? "bg-emerald-500 animate-pulse"
                              : "bg-rose-500",
                          )}
                        />
                        {form.watch("is_active") ? "Active" : "Inactive"}
                      </Badge>
                      {form.watch("is_default") && (
                        <Badge
                          variant="secondary"
                          className="bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/20 text-[10px] font-bold px-2 py-0.5 rounded-full"
                        >
                          Default
                        </Badge>
                      )}
                    </div>
                  </div>
                  {detailedParent?.name && (
                    <p className="text-xs text-muted-foreground truncate mt-0.5">
                      Parent Product:{" "}
                      <span className="font-semibold text-foreground">
                        {detailedParent.name}
                      </span>
                    </p>
                  )}
                </div>
              </div>

              {/* Right Action Bar */}
              <div className="flex items-center gap-2.5 shrink-0">
                {isEditing && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setDeleteTarget("current")}
                    className="h-10 px-3.5 rounded-xl border-rose-200 text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:border-rose-500/30 dark:hover:bg-rose-500/10 font-bold transition-all cursor-pointer"
                  >
                    <Trash2 className="size-4 sm:mr-1.5" />
                    <span className="hidden sm:inline">Delete</span>
                  </Button>
                )}

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={goBack}
                  className="h-10 px-4 rounded-xl font-semibold hover:bg-muted transition-colors cursor-pointer"
                >
                  Discard
                </Button>

                {!isEditing && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={submitting}
                    onClick={form.handleSubmit((d) =>
                      handleServerSubmit(d, true),
                    )}
                    className="hidden md:inline-flex h-10 px-4 rounded-xl font-bold border-emerald-500/30 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/10 cursor-pointer"
                  >
                    <Plus className="size-4 mr-1.5" />
                    Save & Add Another
                  </Button>
                )}

                <Button
                  type="button"
                  size="sm"
                  disabled={submitting}
                  onClick={form.handleSubmit((d) =>
                    handleServerSubmit(d, false),
                  )}
                  className="h-10 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold shadow-md shadow-emerald-600/20 transition-all active:scale-98 cursor-pointer"
                >
                  {submitting ? (
                    <Loader2 className="size-4 animate-spin mr-2" />
                  ) : (
                    <Save className="size-4 mr-2" />
                  )}
                  <span>{isEditing ? "Save Changes" : "Create Variant"}</span>
                  <span className="hidden lg:inline ml-2 text-[10px] font-normal opacity-70 bg-white/20 px-1.5 py-0.5 rounded">
                    Ctrl+S
                  </span>
                </Button>
              </div>
            </div>
          </div>

          {/* --- MAIN WORKSPACE CONTAINER --- */}
          <div className="w-full px-4 sm:px-6 lg:px-8 xl:px-10 py-6 space-y-6">
            {/* Two-Column Responsive Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* ================= LEFT / PRIMARY COLUMN (8 COLS) ================= */}
              <div className="lg:col-span-8 space-y-6">
                {/* 1. PARENT PRODUCT ANCHOR */}
                <Card className="rounded-3xl border border-slate-200 dark:border-slate-700/80 shadow-xs overflow-hidden bg-card">
                  <CardHeader className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-muted/30 dark:bg-muted/10 flex flex-row items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="size-8 rounded-lg bg-indigo-50 dark:bg-indigo-500/10 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
                        <Package className="size-4" />
                      </div>
                      <div>
                        <CardTitle className="text-sm font-bold">
                          Parent Product
                        </CardTitle>
                        <CardDescription className="text-xs">
                          The master catalog entry this variant attaches to
                        </CardDescription>
                      </div>
                    </div>
                    {detailedParent && (
                      <Badge
                        variant="outline"
                        className="text-xs font-mono bg-background"
                      >
                        {detailedParent.code || "Code: N/A"}
                      </Badge>
                    )}
                  </CardHeader>

                  <CardContent className="p-6">
                    <FormField
                      control={form.control}
                      name="product_id"
                      render={({ field }) => (
                        <FormItem>
                          <Popover
                            open={isPopoverOpen}
                            onOpenChange={setIsPopoverOpen}
                          >
                            <PopoverTrigger asChild>
                              <div className="w-full cursor-pointer">
                                {detailedParent ? (
                                  <div className="group flex items-center justify-between gap-4 p-4 rounded-2xl border border-slate-200 dark:border-slate-700/70 bg-muted/10 hover:border-emerald-500/50 hover:bg-muted/20 transition-all">
                                    <div className="flex items-center gap-4 min-w-0">
                                      <div className="relative size-14 rounded-xl border border-slate-200 dark:border-slate-700/70 overflow-hidden bg-muted/30 shrink-0 flex items-center justify-center shadow-xs">
                                        <ProductImageWithPlaceholder
                                          src={getImageUrl(
                                            detailedParent.image,
                                          )}
                                          alt={detailedParent.name}
                                          iconClassName="size-6 text-muted-foreground/40"
                                          showLabel={!detailedParent.image}
                                        />
                                      </div>
                                      <div className="min-w-0">
                                        <h3 className="font-bold text-base text-foreground truncate group-hover:text-emerald-600 transition-colors">
                                          {detailedParent.name}
                                        </h3>
                                        <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-muted-foreground">
                                          {detailedParent.main_category
                                            ?.name && (
                                            <span className="font-semibold px-2 py-0.5 rounded-md bg-muted text-foreground">
                                              {
                                                detailedParent.main_category
                                                  .name
                                              }
                                            </span>
                                          )}
                                          {detailedParent.brand?.name && (
                                            <span className="font-semibold px-2 py-0.5 rounded-md bg-muted text-foreground">
                                              {detailedParent.brand.name}
                                            </span>
                                          )}
                                          <span className="font-mono text-muted-foreground/80">
                                            {detailedParent.variants?.length ||
                                              0}{" "}
                                            existing variants
                                          </span>
                                        </div>
                                      </div>
                                    </div>

                                    <div className="flex items-center gap-2 shrink-0">
                                      <span className="hidden sm:inline-flex text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/10 px-3 py-1.5 rounded-xl border border-emerald-200 dark:border-emerald-500/30">
                                        Change Parent
                                      </span>
                                      <ChevronRight className="size-5 text-muted-foreground group-hover:translate-x-0.5 transition-transform" />
                                    </div>
                                  </div>
                                ) : (
                                  <FormControl>
                                    <Button
                                      type="button"
                                      variant="outline"
                                      role="combobox"
                                      className={cn(
                                        "w-full h-14 justify-between rounded-2xl border-dashed border-2 px-5 text-base",
                                        !field.value && "text-muted-foreground",
                                      )}
                                    >
                                      <div className="flex items-center gap-3">
                                        <Search className="size-5 text-muted-foreground" />
                                        <span>
                                          Select or search master product...
                                        </span>
                                      </div>
                                      <ChevronRight className="size-4 opacity-50" />
                                    </Button>
                                  </FormControl>
                                )}
                              </div>
                            </PopoverTrigger>

                            <PopoverContent
                              side="bottom"
                              align="start"
                              className="w-[min(540px,94vw)] p-0 rounded-2xl shadow-2xl border-border"
                            >
                              <Command>
                                <CommandInput
                                  placeholder="Type master product name, SKU or code..."
                                  className="h-12 text-sm"
                                />
                                <CommandList className="max-h-[340px]">
                                  <CommandEmpty>
                                    No matching products found.
                                  </CommandEmpty>
                                  <CommandGroup heading="Active Inventory Catalog">
                                    {parentProducts.map((product) => (
                                      <CommandItem
                                        value={`${product.name} ${product.code} ${product.sku}`}
                                        key={product.id}
                                        onSelect={() => {
                                          form.setValue(
                                            "product_id",
                                            product.id,
                                            { shouldValidate: true },
                                          );
                                          setIsPopoverOpen(false);
                                        }}
                                        className="cursor-pointer p-3 rounded-xl flex items-center gap-3"
                                      >
                                        <div className="relative size-10 rounded-xl border border-border/60 overflow-hidden bg-muted/20 shrink-0 flex items-center justify-center shadow-2xs">
                                          <ProductImageWithPlaceholder
                                            src={getImageUrl(product.image)}
                                            alt={product.name}
                                            iconClassName="size-4 text-muted-foreground/40"
                                          />
                                        </div>
                                        <div className="flex-1 min-w-0">
                                          <p className="font-bold text-sm text-foreground truncate">
                                            {product.name}
                                          </p>
                                          <p className="text-xs text-muted-foreground font-mono">
                                            {product.code ||
                                              product.sku ||
                                              "No code"}
                                          </p>
                                        </div>
                                        <Badge
                                          variant="outline"
                                          className="text-[10px] font-bold text-muted-foreground shrink-0"
                                        >
                                          {product.variants?.length || 0} VAR
                                        </Badge>
                                      </CommandItem>
                                    ))}
                                  </CommandGroup>
                                </CommandList>
                              </Command>
                            </PopoverContent>
                          </Popover>
                          <FormMessage className="text-xs" />
                        </FormItem>
                      )}
                    />
                  </CardContent>
                </Card>

                {/* 2. IDENTITY & CODES */}
                <Card className="rounded-3xl border border-slate-200 dark:border-slate-700/80 shadow-xs bg-card overflow-hidden">
                  <CardHeader className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-muted/30 dark:bg-muted/10">
                    <div className="flex items-center gap-2.5">
                      <div className="size-8 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                        <Tag className="size-4" />
                      </div>
                      <div>
                        <CardTitle className="text-sm font-bold">
                          Variant Identity & Barcode
                        </CardTitle>
                        <CardDescription className="text-xs">
                          Distinguishing title, hardware SKU, and scannable
                          barcode
                        </CardDescription>
                      </div>
                    </div>
                  </CardHeader>

                  <CardContent className="p-6 space-y-5">
                    {/* Variant Title */}
                    <FormField
                      name="name"
                      control={form.control}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                            Variant Display Name
                          </FormLabel>
                          <FormControl>
                            <Input
                              placeholder="e.g. 250 ML / Black / Large"
                              className="h-11 rounded-xl text-base font-semibold px-4 border-slate-200 dark:border-slate-700/80 shadow-2xs"
                              {...field}
                              value={field.value ?? ""}
                            />
                          </FormControl>
                          <p className="text-[11px] text-muted-foreground">
                            Displayed on checkout screen, printed customer
                            receipts, and invoice manifests.
                          </p>
                          <FormMessage className="text-xs" />
                        </FormItem>
                      )}
                    />

                    {/* SKU and Barcode Side by Side */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      {/* SKU Field */}
                      <FormField
                        name="sku"
                        control={form.control}
                        render={({ field }) => (
                          <FormItem>
                            <div className="flex items-center justify-between">
                              <FormLabel className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                                Stock Keeping Unit (SKU)
                              </FormLabel>
                              {field.value && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    copyToClipboard(field.value, "SKU")
                                  }
                                  className="text-[11px] text-muted-foreground hover:text-foreground flex items-center gap-1 cursor-pointer transition-colors"
                                >
                                  <Copy className="size-3" /> Copy
                                </button>
                              )}
                            </div>
                            <FormControl>
                              <div className="flex gap-2">
                                <Input
                                  placeholder="SKU-XXXXX"
                                  className="h-11 rounded-xl font-mono text-sm font-bold px-3.5 border-slate-200 dark:border-slate-700/80 shadow-2xs"
                                  {...field}
                                  value={field.value ?? ""}
                                />
                                <Button
                                  type="button"
                                  variant="outline"
                                  onClick={generateSkuCode}
                                  className="size-11 shrink-0 rounded-xl hover:bg-muted font-bold cursor-pointer"
                                  title="Generate Unique SKU"
                                >
                                  <RefreshCw className="size-4" />
                                </Button>
                              </div>
                            </FormControl>
                            <FormMessage className="text-xs" />
                          </FormItem>
                        )}
                      />

                      {/* Barcode Field */}
                      <FormField
                        name="barcode"
                        control={form.control}
                        render={({ field }) => (
                          <FormItem>
                            <div className="flex items-center justify-between">
                              <FormLabel className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                                Barcode / EAN-13
                              </FormLabel>
                              {field.value && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    copyToClipboard(field.value, "Barcode")
                                  }
                                  className="text-[11px] text-muted-foreground hover:text-foreground flex items-center gap-1 cursor-pointer transition-colors"
                                >
                                  <Copy className="size-3" /> Copy
                                </button>
                              )}
                            </div>
                            <FormControl>
                              <div className="flex gap-2">
                                <div className="relative flex-1">
                                  <Barcode
                                    className={cn(
                                      "absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground",
                                      isCheckingBarcode &&
                                        "animate-pulse text-emerald-500",
                                    )}
                                  />
                                  <Input
                                    placeholder="Scan with reader or type..."
                                    className="pl-10 h-11 rounded-xl font-mono text-sm font-bold border-slate-200 dark:border-slate-700/80 shadow-2xs"
                                    {...field}
                                    value={field.value ?? ""}
                                  />
                                </div>
                                <Button
                                  type="button"
                                  variant="outline"
                                  onClick={generateBarcode}
                                  className="h-11 px-3.5 rounded-xl font-bold hover:bg-muted cursor-pointer shrink-0"
                                  title="Generate valid internal EAN-13"
                                >
                                  <RefreshCw className="size-3.5 mr-1.5" />
                                  Generate
                                </Button>
                              </div>
                            </FormControl>
                            <FormMessage className="text-xs" />
                          </FormItem>
                        )}
                      />
                    </div>

                    {/* Live Scannable Barcode Strip */}
                    <SafeBarcodePreview value={watchedBarcode} />
                  </CardContent>
                </Card>

                {/* 3. DYNAMIC ATTRIBUTES STUDIO */}
                <Card className="rounded-3xl border border-slate-200 dark:border-slate-700/80 shadow-xs bg-card overflow-hidden">
                  <CardHeader className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-muted/30 dark:bg-muted/10 flex flex-row items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="size-8 rounded-lg bg-blue-50 dark:bg-blue-500/10 flex items-center justify-center text-blue-600 dark:text-blue-400">
                        <Layers className="size-4" />
                      </div>
                      <div>
                        <CardTitle className="text-sm font-bold">
                          Attributes & Specifications
                        </CardTitle>
                        <CardDescription className="text-xs">
                          Key physical attributes (Color, Size, Material,
                          Volume)
                        </CardDescription>
                      </div>
                    </div>
                    {attrFields.length > 0 && (
                      <Badge
                        variant="secondary"
                        className="font-bold text-xs px-2.5 py-0.5 rounded-full"
                      >
                        {attrFields.length} Defined
                      </Badge>
                    )}
                  </CardHeader>

                  <CardContent className="p-6 space-y-5">
                    {/* Quick Preset Buttons */}
                    <div>
                      <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider block mb-2">
                        Quick Add Common Presets:
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {PRESET_ATTRIBUTES.map((preset) => {
                          const Icon = preset.icon;
                          const exists = attrFields.some(
                            (f) =>
                              f.name.toLowerCase() ===
                              preset.name.toLowerCase(),
                          );
                          return (
                            <button
                              key={preset.name}
                              type="button"
                              onClick={() => {
                                if (exists) {
                                  toast.info(
                                    `${preset.name} attribute already exists in table`,
                                  );
                                  return;
                                }
                                appendAttr({
                                  attribute_id: null,
                                  name: preset.name,
                                  value: "",
                                });
                              }}
                              className={cn(
                                "flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-xl border transition-all cursor-pointer",
                                exists
                                  ? "bg-muted/60 text-muted-foreground border-border/50 opacity-60"
                                  : "bg-background hover:bg-emerald-50 dark:hover:bg-emerald-500/10 hover:border-emerald-500/40 text-foreground border-border/80 shadow-2xs active:scale-95",
                              )}
                            >
                              <Icon className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                              <span>{preset.name}</span>
                              <Plus className="size-3 opacity-60 ml-0.5" />
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Attribute Rows */}
                    <div className="space-y-3 pt-1">
                      {attrFields.length === 0 ? (
                        <div className="p-8 border-2 border-dashed border-slate-200 dark:border-slate-700/80 rounded-2xl text-center bg-muted/5">
                          <Layers className="size-8 text-muted-foreground/40 mx-auto mb-2" />
                          <p className="text-sm font-bold text-foreground">
                            No attributes configured
                          </p>
                          <p className="text-xs text-muted-foreground max-w-sm mx-auto mt-1">
                            Click a preset above or type a custom attribute name
                            below to categorize this variant.
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-2.5">
                          {attrFields.map((row, index) => (
                            <div
                              key={row.id}
                              className="group flex items-center gap-3 p-3 rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-background hover:border-slate-300 dark:hover:border-slate-600 transition-all shadow-2xs"
                            >
                              <div className="size-8 rounded-xl bg-muted/60 flex items-center justify-center shrink-0 text-muted-foreground font-bold text-xs">
                                #{index + 1}
                              </div>
                              <div className="w-1/3 min-w-[120px]">
                                <Input
                                  placeholder="Attribute Name"
                                  className="h-10 rounded-xl font-bold text-sm bg-muted/20 border-slate-200 dark:border-slate-700"
                                  value={
                                    form.watch(`attributes.${index}.name`) ?? ""
                                  }
                                  onChange={(e) =>
                                    form.setValue(
                                      `attributes.${index}.name`,
                                      e.target.value,
                                    )
                                  }
                                />
                              </div>
                              <div className="flex-1">
                                <Input
                                  placeholder="Value (e.g. 250ML, Black, Large)"
                                  className="h-10 rounded-xl font-medium text-sm bg-background border-border/80"
                                  value={
                                    form.watch(`attributes.${index}.value`) ??
                                    ""
                                  }
                                  onChange={(e) =>
                                    form.setValue(
                                      `attributes.${index}.value`,
                                      e.target.value,
                                    )
                                  }
                                />
                              </div>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={() => removeAttr(index)}
                                className="size-10 rounded-xl text-muted-foreground hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 shrink-0 cursor-pointer"
                                title="Remove attribute"
                              >
                                <X className="size-4" />
                              </Button>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Custom Add Row */}
                      <div className="flex items-center gap-3 p-2.5 rounded-2xl border border-dashed border-border/80 bg-muted/10">
                        <Input
                          placeholder="Custom attribute (e.g. Fragrance)"
                          className="h-10 rounded-xl font-semibold text-sm w-1/3 min-w-[120px] bg-background"
                          value={newAttrName}
                          onChange={(e) => setNewAttrName(e.target.value)}
                        />
                        <Input
                          placeholder="Value (e.g. Vanilla Noir)"
                          className="h-10 rounded-xl font-medium text-sm flex-1 bg-background"
                          value={newAttrValue}
                          onChange={(e) => setNewAttrValue(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              if (newAttrName.trim()) {
                                appendAttr({
                                  attribute_id: null,
                                  name: newAttrName.trim(),
                                  value: newAttrValue.trim(),
                                });
                                setNewAttrName("");
                                setNewAttrValue("");
                              }
                            }
                          }}
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            if (!newAttrName.trim()) {
                              toast.error("Type an attribute name first");
                              return;
                            }
                            appendAttr({
                              attribute_id: null,
                              name: newAttrName.trim(),
                              value: newAttrValue.trim(),
                            });
                            setNewAttrName("");
                            setNewAttrValue("");
                          }}
                          className="h-10 px-4 rounded-xl font-bold bg-background hover:bg-emerald-50 dark:hover:bg-emerald-500/10 hover:border-emerald-500/40 text-foreground cursor-pointer shrink-0"
                        >
                          <Plus className="size-4 mr-1 text-emerald-600" /> Add
                          Custom
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* 4. FINANCIAL MATRIX & PROFIT ENGINE */}
                <Card className="rounded-3xl border border-slate-200 dark:border-slate-700/80 shadow-xs bg-card overflow-hidden">
                  <CardHeader className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-muted/30 dark:bg-muted/10 flex flex-row items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="size-8 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                        <DollarSign className="size-4" />
                      </div>
                      <div>
                        <CardTitle className="text-sm font-bold">
                          Pricing & Financial Intelligence
                        </CardTitle>
                        <CardDescription className="text-xs">
                          Cost, wholesale and retail pricing
                        </CardDescription>
                      </div>
                    </div>
                  </CardHeader>

                  <CardContent className="p-6 space-y-6">
                    {/* 4-Column Pricing Matrix */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                      <PriceInputCard
                        form={form}
                        name="cost_price"
                        label="Cost Price"
                        subtitle="Unit purchase / supply cost"
                        currency={currency}
                        icon={TrendingUp}
                      />
                      <PriceInputCard
                        form={form}
                        name="mrp_price"
                        label="MRP (Max Retail)"
                        subtitle="Sticker ceiling price"
                        currency={currency}
                        icon={Tag}
                      />
                      <PriceInputCard
                        form={form}
                        name="price"
                        label="Selling Price"
                        subtitle="Active customer checkout rate"
                        highlight
                        currency={currency}
                        icon={DollarSign}
                      />
                      <PriceInputCard
                        form={form}
                        name="wholesale_price"
                        label="Wholesale Price"
                        subtitle="Tier for B2B & distributors"
                        currency={currency}
                        icon={Boxes}
                      />
                    </div>

                  </CardContent>
                </Card>

                {/* 5. NOTES & INTERNAL REMARKS */}
                <Card className="rounded-3xl border border-slate-200 dark:border-slate-700/80 shadow-xs bg-card overflow-hidden">
                  <CardHeader className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-muted/30 dark:bg-muted/10">
                    <div className="flex items-center gap-2.5">
                      <div className="size-8 rounded-lg bg-orange-50 dark:bg-orange-500/10 flex items-center justify-center text-orange-600 dark:text-orange-400">
                        <FileText className="size-4" />
                      </div>
                      <div>
                        <CardTitle className="text-sm font-bold">
                          Internal Variant Notes
                        </CardTitle>
                        <CardDescription className="text-xs">
                          Handling instructions, shelf location, or supplier
                          markers
                        </CardDescription>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="p-6">
                    <FormField
                      name="description"
                      control={form.control}
                      render={({ field }) => (
                        <FormItem>
                          <FormControl>
                            <Textarea
                              placeholder="e.g. Fragile glass bottle, stored on Rack B-4. Requires temperature controlled storage..."
                              className="min-h-[100px] rounded-2xl p-4 text-sm font-medium resize-none border-slate-200 dark:border-slate-700/80 focus-visible:ring-1 focus-visible:ring-primary shadow-2xs"
                              {...field}
                              value={field.value ?? ""}
                            />
                          </FormControl>
                          <FormMessage className="text-xs" />
                        </FormItem>
                      )}
                    />
                  </CardContent>
                </Card>
              </div>

              {/* ================= RIGHT / SIDEBAR COLUMN (4 COLS) ================= */}
              <div className="lg:col-span-4 space-y-6">
                {/* 1. STATUS & SWITCH CONTROLS */}
                <Card className="rounded-3xl border border-slate-200 dark:border-slate-700/80 shadow-xs bg-card overflow-hidden">
                  <CardHeader className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-muted/30 dark:bg-muted/10">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="size-4 text-emerald-600" />
                      <CardTitle className="text-sm font-bold">
                        Status & Fulfillment
                      </CardTitle>
                    </div>
                  </CardHeader>
                  <CardContent className="p-6 space-y-4">
                    {/* Active for Sale */}
                    <FormField
                      control={form.control}
                      name="is_active"
                      render={({ field }) => (
                        <div className="flex items-center justify-between p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700/80 hover:border-slate-300 dark:hover:border-slate-600 transition-colors bg-muted/5">
                          <div className="space-y-0.5">
                            <span className="text-sm font-bold text-foreground block">
                              Active for Sale
                            </span>
                            <span className="text-xs text-muted-foreground block">
                              Visible in POS and online checkout
                            </span>
                          </div>
                          <Switch
                            checked={!!field.value}
                            onCheckedChange={field.onChange}
                          />
                        </div>
                      )}
                    />

                    {/* Default Variant */}
                    <FormField
                      control={form.control}
                      name="is_default"
                      render={({ field }) => (
                        <div className="flex items-center justify-between p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700/80 hover:border-slate-300 dark:hover:border-slate-600 transition-colors bg-muted/5">
                          <div className="space-y-0.5">
                            <span className="text-sm font-bold text-foreground block">
                              Default Variant
                            </span>
                            <span className="text-xs text-muted-foreground block">
                              Auto-selected on catalog view
                            </span>
                          </div>
                          <Switch
                            checked={!!field.value}
                            onCheckedChange={field.onChange}
                          />
                        </div>
                      )}
                    />

                    {/* Track Inventory */}
                    <FormField
                      control={form.control}
                      name="track_inventory"
                      render={({ field }) => (
                        <div className="flex items-center justify-between p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700/80 hover:border-slate-300 dark:hover:border-slate-600 transition-colors bg-muted/5">
                          <div className="space-y-0.5">
                            <span className="text-sm font-bold text-foreground block">
                              Track Inventory
                            </span>
                            <span className="text-xs text-muted-foreground block">
                              Deduct branch stock on purchase
                            </span>
                          </div>
                          <Switch
                            checked={!!field.value}
                            onCheckedChange={field.onChange}
                          />
                        </div>
                      )}
                    />

                    {/* Opening Stock (if creating) or Current Stock (if editing) */}
                    {isEditing ? (
                      <div className="p-4 rounded-2xl bg-muted/20 border border-slate-200 dark:border-slate-700/80 space-y-1">
                        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">
                          Current Stock (All Branches)
                        </span>
                        <div className="flex items-baseline justify-between">
                          <span className="text-2xl font-bold tabular-nums text-foreground">
                            {initialData?.stock_quantity ??
                              form.watch("stock_quantity") ??
                              0}
                          </span>
                          <span className="text-xs font-semibold text-muted-foreground">
                            Units Available
                          </span>
                        </div>
                      </div>
                    ) : (
                      form.watch("track_inventory") && (
                        <FormField
                          name="stock_quantity"
                          control={form.control}
                          render={({ field }) => (
                            <FormItem className="pt-2">
                              <FormLabel className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                                Initial Opening Stock
                              </FormLabel>
                              <FormControl>
                                <Input
                                  type="number"
                                  min="0"
                                  placeholder="0"
                                  className="h-11 rounded-xl font-bold text-base px-4 border-slate-200 dark:border-slate-700/80 shadow-2xs"
                                  {...field}
                                  value={field.value ?? ""}
                                />
                              </FormControl>
                              <p className="text-[11px] text-muted-foreground">
                                Initial balance initialized into stock register.
                              </p>
                              <FormMessage className="text-xs" />
                            </FormItem>
                          )}
                        />
                      )
                    )}
                  </CardContent>
                </Card>

                {/* 2. MEDIA GALLERY & IMAGERY */}
                <Card className="rounded-3xl border border-slate-200 dark:border-slate-700/80 shadow-xs bg-card overflow-hidden">
                  <CardHeader className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-muted/30 dark:bg-muted/10 flex flex-row items-center justify-between">
                    <div className="flex items-center gap-2">
                      <ImagePlus className="size-4 text-purple-600" />
                      <CardTitle className="text-sm font-bold">
                        Media & Gallery
                      </CardTitle>
                    </div>
                    <Badge
                      variant="outline"
                      className="text-xs font-mono font-bold"
                    >
                      {keptPreviews.length + newPreviews.length} / 10
                    </Badge>
                  </CardHeader>

                  <CardContent className="p-6 space-y-4">
                    {/* Modern Dropzone */}
                    <div
                      {...getRootProps()}
                      className={cn(
                        "rounded-2xl border-2 border-dashed p-6 text-center cursor-pointer transition-all duration-300",
                        isDragActive
                          ? "border-emerald-500 bg-emerald-500/10 scale-99"
                          : "border-slate-300 dark:border-slate-700 hover:border-emerald-500/50 hover:bg-muted/10 bg-muted/5",
                      )}
                    >
                      <input {...getInputProps()} />
                      <div className="size-12 rounded-2xl bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 mx-auto flex items-center justify-center shadow-xs">
                        <Upload className="size-6" />
                      </div>
                      <p className="text-sm font-bold text-foreground mt-3">
                        {isDragActive
                          ? "Release to drop photos"
                          : "Drop files here or click to browse"}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        Supports WebP, PNG, JPG up to 5MB each
                      </p>
                    </div>

                    {/* Previews Grid or Clean Placeholder State */}
                    {keptPreviews.length > 0 || newPreviews.length > 0 ? (
                      <div className="grid grid-cols-3 gap-3 pt-2">
                        {keptPreviews.map((src, index) => (
                          <div
                            key={src || `kept-${index}`}
                            className="relative aspect-square rounded-2xl border border-slate-200 dark:border-slate-700/80 overflow-hidden group shadow-2xs bg-muted/20"
                          >
                            <ProductImageWithPlaceholder
                              src={src}
                              alt={`Variant Preview ${index + 1}`}
                              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                              iconClassName="size-6 text-muted-foreground/40"
                            />
                            {index === 0 && (
                              <div className="absolute top-2 left-2 px-2 py-0.5 bg-emerald-600 text-white text-[10px] font-bold rounded-lg shadow-sm flex items-center gap-1">
                                <Crown className="size-3" /> Cover
                              </div>
                            )}
                            <button
                              type="button"
                              onClick={() => removeKeptImage(index)}
                              title="Delete photo"
                              className="absolute top-2 right-2 size-7 bg-black/70 text-white rounded-lg flex items-center justify-center opacity-0 group-hover:opacity-100 hover:bg-rose-600 transition-all cursor-pointer shadow-sm"
                            >
                              <X className="size-3.5" />
                            </button>
                          </div>
                        ))}

                        {newPreviews.map((src, index) => (
                          <div
                            key={src || `new-${index}`}
                            className="relative aspect-square rounded-2xl border-2 border-dashed border-blue-500/40 overflow-hidden group shadow-2xs bg-muted/20"
                          >
                            <ProductImageWithPlaceholder
                              src={src}
                              alt={`New Upload ${index + 1}`}
                              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                              iconClassName="size-6 text-muted-foreground/40"
                            />
                            <div className="absolute top-2 left-2 px-2 py-0.5 bg-blue-600 text-white text-[10px] font-bold rounded-lg shadow-sm">
                              New
                            </div>
                            <button
                              type="button"
                              onClick={() => removeNewImage(index)}
                              title="Delete photo"
                              className="absolute top-2 right-2 size-7 bg-black/70 text-white rounded-lg flex items-center justify-center opacity-0 group-hover:opacity-100 hover:bg-rose-600 transition-all cursor-pointer shadow-sm"
                            >
                              <X className="size-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="space-y-3 pt-1">
                        <div className="text-center py-4 border border-dashed border-slate-200 dark:border-slate-700/80 rounded-2xl text-muted-foreground bg-muted/5">
                          <ImagePlus className="size-6 mx-auto opacity-40 mb-1" />
                          <span className="text-xs font-semibold">
                            No variant photos uploaded yet
                          </span>
                        </div>

                        {/* Active Image / Placeholder Preview */}
                        <div className="rounded-2xl border border-slate-200 dark:border-slate-700/80 p-3.5 bg-muted/10 flex items-center gap-3.5">
                          <div className="relative size-14 rounded-xl border border-slate-200 dark:border-slate-700/80 overflow-hidden bg-background shrink-0 flex items-center justify-center shadow-xs">
                            <ProductImageWithPlaceholder
                              src={getImageUrl(detailedParent?.image)}
                              alt={detailedParent?.name || "Placeholder"}
                              iconClassName="size-6 text-muted-foreground/40"
                              showLabel={!detailedParent?.image}
                              labelText="No Image"
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-foreground">
                                {detailedParent?.image
                                  ? "Inheriting Parent Photo"
                                  : "Default Placeholder Active"}
                              </span>
                              <Badge
                                variant="outline"
                                className="text-[9px] font-semibold px-1.5 py-0 rounded bg-background"
                              >
                                {detailedParent?.image
                                  ? "Parent Image"
                                  : "Placeholder"}
                              </Badge>
                            </div>
                            <p className="text-[11px] text-muted-foreground mt-0.5 leading-snug">
                              {detailedParent?.image
                                ? "This photo is used on POS and sales until custom variant photos are uploaded."
                                : "No custom photo uploaded. A clean placeholder icon will be used across the system."}
                            </p>
                          </div>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* 3. SIBLING VARIANTS (PRODUCT LINE) */}
                <Card className="rounded-3xl border border-slate-200 dark:border-slate-700/80 shadow-xs bg-card overflow-hidden">
                  <CardHeader className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-muted/30 dark:bg-muted/10 flex flex-row items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Boxes className="size-4 text-indigo-600" />
                      <CardTitle className="text-sm font-bold">
                        Sibling Variants
                      </CardTitle>
                    </div>
                    {siblingVariants.length > 0 && (
                      <Badge variant="outline" className="text-xs font-bold">
                        {siblingVariants.length} Variants
                      </Badge>
                    )}
                  </CardHeader>

                  <CardContent className="p-4 space-y-2">
                    {!detailedParent ? (
                      <p className="text-xs text-muted-foreground text-center py-6">
                        Choose a parent product to view sibling variants.
                      </p>
                    ) : siblingVariants.length === 0 ? (
                      <p className="text-xs text-muted-foreground text-center py-6">
                        This is the only variant in this product line.
                      </p>
                    ) : (
                      <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                        {siblingVariants.map((v) => {
                          const label =
                            v.name ||
                            (v.attribute_values || [])
                              .map((av) => av.value)
                              .filter(Boolean)
                              .join(" / ") ||
                            v.sku;
                          const isCurrent = currentEditingId === v.id;
                          const vImg = getImageUrl(
                            v.image || detailedParent.image,
                          );

                          return (
                            <div
                              key={v.id}
                              className={cn(
                                "group p-3 rounded-2xl border transition-all flex items-center justify-between gap-3",
                                isCurrent
                                  ? "border-emerald-500/50 bg-emerald-50/30 dark:bg-emerald-500/10 shadow-xs"
                                  : "border-slate-200 dark:border-slate-700/80 hover:border-emerald-500/40 bg-muted/5 hover:bg-muted/10",
                              )}
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <div className="relative size-10 rounded-xl border border-slate-200 dark:border-slate-700/70 overflow-hidden bg-muted/30 shrink-0 flex items-center justify-center">
                                  <ProductImageWithPlaceholder
                                    src={vImg}
                                    alt={label}
                                    iconClassName="size-4 text-muted-foreground/40"
                                  />
                                </div>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2">
                                    <span className="font-bold text-sm text-foreground truncate max-w-[140px] block">
                                      {label}
                                    </span>
                                    {isCurrent && (
                                      <Badge className="text-[9px] font-bold bg-emerald-600 text-white px-1.5 py-0 rounded">
                                        Editing
                                      </Badge>
                                    )}
                                  </div>
                                  <p className="text-xs text-muted-foreground font-mono truncate">
                                    {v.sku || "No SKU"} •{" "}
                                    {formatCurrency(
                                      parseFloat(v.price ?? v.selling_price) ||
                                        0,
                                    )}
                                  </p>
                                </div>
                              </div>

                              {!isCurrent && (
                                <div className="flex items-center gap-1 shrink-0">
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => handleEditExistingVariant(v)}
                                    className="size-8 rounded-lg hover:text-emerald-600 hover:bg-emerald-50 cursor-pointer"
                                    title="Edit this variant"
                                  >
                                    <Edit3 className="size-3.5" />
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => setDeleteTarget(v)}
                                    className="size-8 rounded-lg hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                                    title="Delete variant"
                                  >
                                    <Trash2 className="size-3.5" />
                                  </Button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        </form>
      </Form>

      {/* Delete Confirmation Modal */}
      <AlertDialog
        open={!!deleteTarget}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <AlertDialogContent className="rounded-3xl border-border bg-background p-6">
          <AlertDialogHeader>
            <div className="size-12 rounded-2xl bg-rose-500/10 text-rose-600 flex items-center justify-center mb-2 mx-auto">
              <Trash2 className="size-6" />
            </div>
            <AlertDialogTitle className="text-center text-lg font-bold">
              Permanently Delete Variant?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-center text-sm text-muted-foreground leading-relaxed">
              {deleteTarget === "current"
                ? "This will permanently remove this variant, its hardware barcodes, and erase its stock ledger ledger history from all branches. This action cannot be reversed."
                : `Delete variant "${deleteTarget?.sku || deleteTarget?.name || ""}"? This cannot be undone.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-4 sm:justify-center gap-2.5">
            <AlertDialogCancel className="rounded-xl px-5 font-semibold">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              className="rounded-xl px-6 bg-rose-600 hover:bg-rose-700 text-white font-bold border-none shadow-sm shadow-rose-600/20"
            >
              Confirm Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Barcode Collision Insight Sheet */}
      <ProductInsightSheet
        isOpen={insightOpen}
        onClose={() => setInsightOpen(false)}
        insightData={insightData}
      />
    </div>
  );
}

export default ProductVariantForm;
