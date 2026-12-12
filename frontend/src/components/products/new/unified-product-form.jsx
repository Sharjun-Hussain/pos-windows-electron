"use client";

/*
 * UnifiedProductForm — Shopify Admin (Polaris) Product Create Interface
 * Authentic Shopify design pattern with full-width responsive layout,
 * rich multi-variant builder, matrix table, bulk actions, and media manager.
 */

import { useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { cn, getImageUrl } from "@/lib/utils";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { useThemeTransition } from "@/hooks/use-theme-transition";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { ShopifySearchableSelect } from "@/components/ui/shopify-searchable-select";
import RichTextEditor from "@/components/ui/RichTextEditor";
import {
  Popover, PopoverContent, PopoverTrigger,
} from "@/components/ui/popover";
import { useDropzone } from "react-dropzone";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { BrandSheet } from "@/components/brand/brand-sheet";
import { MainCategorySheet } from "@/components/main-category/main-category-sheet";
import { SubCategorySheet } from "@/components/sub-category/sub-category-sheet";
import { UnitDialog } from "@/components/units/units-dialog";
import { MeasurementUnitDialog } from "@/components/unit-measurement/unit-measurement-dialog";
import { ContainerDialog } from "@/components/containers/container-dialog";
import { ModifierGroupDialog } from "@/components/products/ModifierGroupDialog";
import { PriceRevisionDialog } from "@/components/products/PriceRevisionDialog";
import { usePermission } from "@/hooks/use-permission";
import { PERMISSIONS } from "@/lib/permissions";
import {
  Loader2, Save, Plus, Trash2, Upload, X, Image as ImageIcon,
  Sparkles, Languages, ChevronLeft, ChevronRight, Eye, Check,
  ChevronsUpDown, GripVertical, Search, Globe, Tag, Box,
  Camera, Copy, SlidersHorizontal, CheckCircle2, AlertCircle,
  HelpCircle, ExternalLink, Bold, Italic, Underline, List,
  ListOrdered, Link2, Code, Heading1, Heading2, Quote, CornerDownLeft,
  Sun, Moon, Star, RefreshCw, Wand2, ImageOff, Lock
} from "lucide-react";

const uid = () => Math.random().toString(36).slice(2, 9);
const slug3 = (s) => String(s || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4) || "X";

// A stored image value may be a plain path/URL or a JSON array string
// (e.g. '["https://..."]' written by the Shopify pull). Normalize it
// into individual list entries.
const normalizeImageRawEntries = (raw) => {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed.filter(Boolean);
    if (typeof parsed === "string" && parsed) return [parsed];
  } catch (e) {
    /* plain string value */
  }
  return [raw];
};

// EAN-13 Barcode generator with standard check-digit checksum
const generateEAN13Barcode = () => {
  const rand9 = String(Math.floor(Math.random() * 1000000000)).padStart(9, "0");
  const first12 = `299${rand9}`;
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    const digit = Number.parseInt(first12[i]);
    sum += i % 2 === 0 ? digit : digit * 3;
  }
  const checkDigit = (10 - (sum % 10)) % 10;
  return `${first12}${checkDigit}`;
};

// Color swatches mapping for common Shopify color tags
const COLOR_SWATCHES = {
  black: "#111827",
  white: "#f9fafb",
  navy: "#1e3a8a",
  blue: "#2563eb",
  red: "#dc2626",
  green: "#16a34a",
  olive: "#556b2f",
  grey: "#6b7280",
  gray: "#6b7280",
  "heather grey": "#9ca3af",
  yellow: "#eab308",
  pink: "#ec4899",
  purple: "#9333ea",
  brown: "#78350f",
  beige: "#f5f5dc",
  charcoal: "#374151",
  maroon: "#800000",
  orange: "#ea580c",
};

// Storage key and default visibility for Variant Matrix table columns
const VARIANT_COLUMNS_STORAGE_KEY = "erp_variant_matrix_columns_v1";

const DEFAULT_VARIANT_COLUMNS = {
  image: true,
  cost_price: true,
  price: true,
  wholesale_price: false,
  mrp_price: true,
  margin: false,
  stock_quantity: true,
  sku: true,
  barcode: true,
  batch_number: false,
  expiry_date: false,
};

const VARIANT_COLUMN_DEFINITIONS = [
  { key: "image", label: "Image" },
  { key: "cost_price", label: "Cost Price" },
  { key: "price", label: "Retail Price" },
  { key: "wholesale_price", label: "Wholesale Price" },
  { key: "mrp_price", label: "MRP" },
  { key: "margin", label: "Margin %" },
  { key: "stock_quantity", label: "Available Stock" },
  { key: "sku", label: "SKU" },
  { key: "barcode", label: "Barcode" },  { key: "batch_number", label: "Batch Number" },
  { key: "expiry_date", label: "Expiry Date" },
];

export function UnifiedProductForm({ 
  initialData = null, 
  onSuccess = null, 
  onCancel = null, 
  isModal = false, 
  prefillData = null 
}) {
  const isEditing = Boolean(initialData?.id);
  const { data: session } = useSession();
  const router = useRouter();
  const { theme, setTheme, toggleTheme, resolvedTheme } = useThemeTransition();

  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [options, setOptions] = useState({
    mainCategories: [], subCategories: [], brands: [], units: [],
    attributes: [], attributeValues: [], suppliers: [], measurements: [], containers: []
  });

  const { business, localization, capabilities } = useAppSettings();
  const accessToken = session?.accessToken || session?.user?.accessToken;
  const [warrantyTypes, setWarrantyTypes] = useState([]);
  const [warrantyTypesLoading, setWarrantyTypesLoading] = useState(false);
  const warrantyEnabled = Boolean(capabilities?.features?.warranty || capabilities?.features?.serial_tracking);
  const loadWarrantyTypes = async () => {
    if (!accessToken) return;
    setWarrantyTypesLoading(true);
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/warranty-types`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const result = await res.json();
      if (!res.ok || result.status !== "success") throw new Error(result.message || "Could not load warranty types");
      setWarrantyTypes(result.data || []);
    } catch (error) {
      toast.error(error.message || "Could not load warranty types");
    } finally {
      setWarrantyTypesLoading(false);
    }
  };
  useEffect(() => {
    if (warrantyEnabled && accessToken) loadWarrantyTypes();
  }, [warrantyEnabled, accessToken]);
  const activeWarrantyTypes = warrantyTypes.filter((type) => type.is_active);
  const warrantyTypeLabel = (code) => warrantyTypes.find((type) => type.code === code)?.label || code;
  const isV2 = capabilities?.mode === "v2" || business?.capability_mode === "v2";
  const isRestaurant = isV2
    ? Boolean(
        capabilities?.features?.restaurant_pos ||
          capabilities?.industry?.key === "restaurant",
      )
    : (
        business?.business_type ||
        session?.user?.organization?.business_type ||
        ""
      ).toLowerCase() === "restaurant";

  const [targetLanguage, setTargetLanguage] = useState("Sinhala");

  // ── Quick-Create Sheets & Dialogs State ─────────────────────
  const [showBrandSheet, setShowBrandSheet] = useState(false);
  const [showMainCategorySheet, setShowMainCategorySheet] = useState(false);
  const [showSubCategorySheet, setShowSubCategorySheet] = useState(false);
  const [showUnitDialog, setShowUnitDialog] = useState(false);
  const [showMeasurementDialog, setShowMeasurementDialog] = useState(false);
  const [showContainerDialog, setShowContainerDialog] = useState(false);
  const [showModifierDialog, setShowModifierDialog] = useState(false);

  const { hasPermission, canViewCost } = usePermission();
  const hasCostPermission = canViewCost();
  const canEditPrice = hasPermission(PERMISSIONS.PRODUCT_PRICE_EDIT) || hasPermission("*");

  // Price Revision Modal State
  const [priceRevisionOpen, setPriceRevisionOpen] = useState(false);
  const [priceRevisionVariantId, setPriceRevisionVariantId] = useState(null);

  const handlePriceRevisionSuccess = (data) => {
    if (data?.variant) {
      const newPriceStr = String(data.variant.price ?? "");
      const newWholesaleStr = String(data.variant.wholesale_price ?? "");
      const newMrpStr = String(data.variant.mrp_price ?? "");
      const newCostStr = String(data.variant.cost_price ?? "");
      setDirect((prev) => ({
        ...prev,
        price: newPriceStr,
        wholesale_price: newWholesaleStr,
        mrp_price: newMrpStr,
        cost_price: newCostStr !== "" ? newCostStr : prev.cost_price,
      }));
      setRows((prev) =>
        prev.map((r) => {
          if (r.id === data.variant.id || (!r.id && r.key === data.variant.id)) {
            return {
              ...r,
              price: newPriceStr,
              wholesale_price: newWholesaleStr,
              mrp_price: newMrpStr,
              cost_price: newCostStr !== "" ? newCostStr : r.cost_price,
            };
          }
          return r;
        })
      );
    }
  };

  const currencySymbol = useMemo(() => {
    const code = localization?.currency || business?.currency;
    const map = { LKR: "Rs.", USD: "$", EUR: "€", GBP: "£", INR: "₹", QAR: "QR", SAR: "SR", AED: "AED" };
    return map[code] || (code ? code : "$");
  }, [localization?.currency, business?.currency]);

  // ── Business Type Detection (Manufacturing / Restaurant) ──
  const businessType = String(
    business?.business_type || session?.user?.organization?.business_type || ""
  ).trim().toLowerCase();
  const isManufacturing = isV2
    ? Boolean(
        capabilities?.features?.manufacturing_pos ||
          capabilities?.features?.production_orders ||
          capabilities?.industry?.key === "manufacturing",
      )
    : businessType === "manufacturing" || businessType === "manufacturer";
  const showManufacturingOrRestaurant = isManufacturing || isRestaurant;

  // ── Product Basics ──────────────────────────────────────────
  const [basics, setBasics] = useState({
    name: "",
    secondary_name: "",
    code: "",
    description: "",
    main_category_id: "",
    sub_category_id: "",
    brand_id: "",
    unit_id: "",
    supplier_id: "",
    measurement_id: "",
    container_id: "",
    tags: [],
    status: "active", // active | draft
    sales_channels: ["Online Store", "Point of Sale"],
    theme_template: "Default product",
    track_inventory: true,
    continue_selling_out_of_stock: false,
    has_variants: false,
    // Manufacturing / Restaurant conditional fields
    product_type: "Finished Good", // 'Finished Good' | 'Raw Material' | 'Semi-Finished' | 'Service'
    can_be_manufactured: false,
    // Serial / IMEI tracking (electronics & phones)
    track_serials: false,
    default_warranty_months: 12,
    default_warranty_type: "company", // 'company' | 'shop' | 'international' | 'no_warranty' (DB ENUM)
    suppliers: [], // supplier network IDs
    modifier_group_ids: [], // Modifier Groups for restaurant / cafe customizations
  });

  const setB = (k, v) => setBasics((p) => ({ ...p, [k]: v }));

  // Auto-sync product_type logic identical to old form
  const handleProductTypeChange = (type) => {
    setBasics((prev) => {
      const next = { ...prev, product_type: type };
      if (type === "Finished Good") {
        next.can_be_manufactured = true;
      } else {
        next.can_be_manufactured = false;
      }
      if (type === "Service") {
        next.track_inventory = false;
      } else if (prev.track_inventory === false && prev.product_type === "Service") {
        next.track_inventory = true;
      }
      return next;
    });
  };

  // ── Category Modal & Taxonomy State (Exact Shopify Pattern) ──
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [drillDownMainId, setDrillDownMainId] = useState(null);
  const [tempMainCatId, setTempMainCatId] = useState("");
  const [tempSubCatId, setTempSubCatId] = useState("");
  const [categorySearchQuery, setCategorySearchQuery] = useState("");

  // Fetch real categories, brands, units, suppliers and calculate next product code
  useEffect(() => {
    if (!session?.accessToken) return;
    let isMounted = true;
    (async () => {
      setLoading(true);
      try {
        const [bulkRes, supRes, prdRes, modRes] = await Promise.all([
          fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/common/bulk-options`, {
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${session.accessToken}`,
            },
          }),
          fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/suppliers/active/list`, {
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${session.accessToken}`,
            },
          }),
          fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/products?size=1`, {
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${session.accessToken}`,
            },
          }),
          fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/modifiers`, {
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${session.accessToken}`,
            },
          }).catch(() => null),
        ]);

        const bulkData = await bulkRes.json().catch(() => ({}));
        const supData = await supRes.json().catch(() => ({}));
        const prdData = await prdRes.json().catch(() => ({}));
        const modData = modRes && modRes.ok ? await modRes.json().catch(() => ({})) : {};

        if (!isMounted) return;

        if (bulkRes.ok) {
          const d = bulkData.data || {};
          const activeSuppliers = supRes.ok && Array.isArray(supData.data) ? supData.data : (d.suppliers || []);

          setOptions({
            mainCategories: d.mainCategories || [],
            subCategories: d.subCategories || [],
            brands: d.brands || [],
            units: d.units || [],
            attributes: d.attributes || [],
            attributeValues: d.attributeValues || [],
            suppliers: activeSuppliers,
            measurements: d.measurements || [],
            containers: d.containers || [],
            modifierGroups: Array.isArray(modData.data) ? modData.data : [],
          });

          const unitsList = d.units || [];
          const matchedDefaultUnit = unitsList.find((u) => {
            const name = (u.name || "").toLowerCase();
            return name === "pcs" || name === "piece" || name === "pieces";
          });
          const defaultUnitId = matchedDefaultUnit?.id || (unitsList.length > 0 ? unitsList[0].id : "");

          // Auto-calculate next Product Code identical to old ERP pattern (skip if editing existing product)
          if (!isEditing) {
            const lastCode = d.lastProductCode;
            const orgName = d.organizationName || business?.name || "PRD";
            const orgPrefix = orgName.substring(0, 3).toUpperCase();
            let nextNumber = 1;
            if (lastCode && lastCode.includes("-")) {
              const parts = lastCode.split("-");
              const lastNum = parseInt(parts[parts.length - 1], 10);
              if (!isNaN(lastNum)) nextNumber = lastNum + 1;
            } else if (prdData.status === "success" && prdData.data?.total) {
              nextNumber = (prdData.data.total || 0) + 1;
            }
            const generatedCode = `${orgPrefix}-${nextNumber.toString().padStart(7, "0")}`;

            setBasics((prev) => ({
              ...prev,
              code: prev.code || generatedCode,
              unit_id: prev.unit_id || defaultUnitId,
            }));
          } else {
            setBasics((prev) => ({
              ...prev,
              unit_id: prev.unit_id || defaultUnitId,
            }));
          }
        }
      } catch (err) {
        console.error("Failed to load options", err);
      } finally {
        if (isMounted) setLoading(false);
      }
    })();

    return () => {
      isMounted = false;
    };
  }, [session?.accessToken, business?.name]);

  const availableMainCategories = useMemo(() => options.mainCategories || [], [options.mainCategories]);
  const availableSubCategories = useMemo(() => options.subCategories || [], [options.subCategories]);
  const availableBrands = useMemo(() => options.brands || [], [options.brands]);
  const availableUnits = useMemo(() => options.units || [], [options.units]);
  const availableMeasurements = useMemo(() => options.measurements || [], [options.measurements]);
  const availableContainers = useMemo(() => options.containers || [], [options.containers]);
  const availableSuppliers = useMemo(() => options.suppliers || [], [options.suppliers]);

  const currentCategoryPath = useMemo(() => {
    const main = availableMainCategories.find((c) => c.id === basics.main_category_id);
    const sub = availableSubCategories.find((s) => s.id === basics.sub_category_id);
    if (!main && !sub) return "";
    if (main && sub) return `${main.name} > ${sub.name}`;
    return main ? main.name : sub.name;
  }, [basics.main_category_id, basics.sub_category_id, availableMainCategories, availableSubCategories]);

  const searchResults = useMemo(() => {
    if (!categorySearchQuery.trim()) return [];
    const q = categorySearchQuery.toLowerCase();
    const results = [];
    for (const sub of availableSubCategories) {
      const main = availableMainCategories.find((m) => m.id === sub.main_category_id);
      const mainName = main ? main.name : "Category";
      if (sub.name.toLowerCase().includes(q) || mainName.toLowerCase().includes(q)) {
        results.push({
          mainId: sub.main_category_id,
          subId: sub.id,
          mainName,
          subName: sub.name,
        });
      }
    }
    return results;
  }, [availableSubCategories, availableMainCategories, categorySearchQuery]);

  // ── Single Product Pricing & Inventory ──────────────────────
  const [direct, setDirect] = useState({
    cost_price: "",
    price: "",
    wholesale_price: "",
    mrp_price: "",
    compare_at_price: "",
    margin: "",
    charge_tax: true,
    sku: "",
    barcode: "",
    stock_quantity: "",
    low_stock_threshold: "10",
    batch_number: "",
    expiry_date: "",
    serials: "",
    weight: "",
    weight_unit: "kg",
    is_physical: true,
    // Default variant image (single / direct products only).
    // raw = exact DB value to persist; src = resolved URL for display/badge.
    default_variant_image: null,
    default_variant_image_src: null,
  });
  const setD = (k, v) => setDirect((p) => ({ ...p, [k]: v }));

  // Bidirectional pricing calculations matching ERP rules
  const handleDirectCostChange = (newCostVal) => {
    const cost = parseFloat(newCostVal) || 0;
    const currentPrice = parseFloat(direct.price) || 0;
    const currentMargin = parseFloat(direct.margin) || 0;

    let updatedMargin = direct.margin;
    let updatedPrice = direct.price;

    if (currentMargin > 0 && currentMargin < 100 && cost > 0) {
      // If user had set a margin percentage, auto-adjust the selling price
      updatedPrice = (cost / (1 - currentMargin / 100)).toFixed(2);
    } else if (cost > 0 && currentPrice > 0) {
      // Otherwise recalculate margin based on existing price
      updatedMargin = (((currentPrice - cost) / currentPrice) * 100).toFixed(2);
    } else if (cost === 0) {
      updatedMargin = "";
    }

    setDirect((p) => ({
      ...p,
      cost_price: newCostVal,
      price: updatedPrice,
      margin: updatedMargin,
    }));
  };

  const handleDirectPriceChange = (newPriceVal) => {
    const cost = parseFloat(direct.cost_price) || 0;
    const price = parseFloat(newPriceVal) || 0;
    let updatedMargin = direct.margin;

    if (cost > 0 && price > 0) {
      updatedMargin = (((price - cost) / price) * 100).toFixed(2);
    } else if (price === 0) {
      updatedMargin = "";
    }

    setDirect((p) => ({
      ...p,
      price: newPriceVal,
      margin: updatedMargin,
    }));
  };

  const handleDirectMarginChange = (newMarginVal) => {
    const cost = parseFloat(direct.cost_price) || 0;
    const margin = parseFloat(newMarginVal) || 0;
    let updatedPrice = direct.price;

    if (cost > 0 && margin > 0 && margin < 100) {
      updatedPrice = (cost / (1 - margin / 100)).toFixed(2);
    } else if (cost > 0 && margin >= 100) {
      updatedPrice = cost.toFixed(2);
    }

    setDirect((p) => ({
      ...p,
      margin: newMarginVal,
      price: updatedPrice,
    }));
  };

  // ── Variant Options Builder ─────────────────────────────────
  const [attrs, setAttrs] = useState([]);
  const [editingOptionKey, setEditingOptionKey] = useState(null);

  // ── Variant Matrix Rows ─────────────────────────────────────
  const [rows, setRows] = useState([]);
  const [deletedVariantIds, setDeletedVariantIds] = useState([]);

  // Table selection & filters
  const [selectedRowKeys, setSelectedRowKeys] = useState([]);
  const [variantSearch, setVariantSearch] = useState("");
  const [variantFilterAttr, setVariantFilterAttr] = useState("all");
  const [bulkPriceModalOpen, setBulkPriceModalOpen] = useState(false);
  const [bulkPriceTargetField, setBulkPriceTargetField] = useState("price");
  const [bulkPriceValue, setBulkPriceValue] = useState("");
  const [bulkStockModalOpen, setBulkStockModalOpen] = useState(false);
  const [bulkStockValue, setBulkStockValue] = useState("");

  // Variant deletion confirmation modal
  const [variantToDelete, setVariantToDelete] = useState(null); // { key, name, isBulk?: boolean, count?: number }

  // Assign image modal
  const [activeVariantForImage, setActiveVariantForImage] = useState(null);

  // Column visibility for Variant Matrix table with browser localStorage persistence
  const [visibleColumns, setVisibleColumns] = useState(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem(VARIANT_COLUMNS_STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          return { ...DEFAULT_VARIANT_COLUMNS, ...parsed };
        }
      } catch (e) {
        console.error("Failed to parse saved column settings", e);
      }
    }
    return DEFAULT_VARIANT_COLUMNS;
  });

  // Persist column visibility changes to localStorage
  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(VARIANT_COLUMNS_STORAGE_KEY, JSON.stringify(visibleColumns));
      } catch (e) {
        console.error("Failed to save column settings to localStorage", e);
      }
    }
  }, [visibleColumns]);

  const toggleColumnVisibility = (colKey) => {
    setVisibleColumns((prev) => ({
      ...prev,
      [colKey]: !prev[colKey],
    }));
  };

  const resetColumnVisibility = () => {
    setVisibleColumns(DEFAULT_VARIANT_COLUMNS);
  };

  // Generate direct product barcode
  const handleGenerateDirectBarcode = () => {
    const code = generateEAN13Barcode();
    setDirect((prev) => ({ ...prev, barcode: code }));
  };

  // Generate direct product SKU
  const handleGenerateDirectSku = () => {
    const codePrefix = basics.code ? basics.code.trim().toUpperCase() : "SKU";
    const rand = Math.floor(1000 + Math.random() * 9000);
    const sku = `${codePrefix}-${rand}`;
    setDirect((prev) => ({ ...prev, sku }));
  };

  // Generate barcode for specific variant row
  const handleGenerateVariantBarcode = (rowKey) => {
    const code = generateEAN13Barcode();
    patchRow(rowKey, "barcode", code);
  };



  // Hydrate form when editing existing product (initialData)
  useEffect(() => {
    if (!initialData) return;

    // 1. Basics
    setBasics((prev) => ({
      ...prev,
      name: initialData.name || "",
      secondary_name: initialData.secondary_name || "",
      code: initialData.code || "",
      description: initialData.description || "",
      main_category_id: initialData.main_category_id || "",
      sub_category_id: initialData.sub_category_id || "",
      brand_id: initialData.brand_id || "",
      unit_id: initialData.unit_id || "",
      supplier_id: initialData.supplier_id || "",
      measurement_id: initialData.measurement_id || "",
      container_id: initialData.container_id || "",
      status: initialData.is_active ? "active" : "draft",
      track_inventory: initialData.track_inventory !== undefined ? Boolean(initialData.track_inventory) : true,
      has_variants: Boolean(initialData.is_variant),
      product_type: initialData.product_type || "Finished Good",
      can_be_manufactured: Boolean(initialData.can_be_manufactured),
      track_serials: Boolean(initialData.track_serials),
      default_warranty_months: initialData.default_warranty_months ?? 12,
      default_warranty_type: initialData.default_warranty_type || "company",
      suppliers: initialData.suppliers?.map((s) => s.id) || [],
      modifier_group_ids: Array.isArray(initialData.modifier_groups)
        ? initialData.modifier_groups.map((g) => g.id)
        : [],
    }));

    // 2. Existing Images
    if (initialData.image) {
      try {
        const parsed = JSON.parse(initialData.image);
        if (Array.isArray(parsed)) {
          setExistingImages(parsed.filter(Boolean));
        } else if (typeof parsed === "string" && parsed) {
          setExistingImages([parsed]);
        }
      } catch (e) {
        if (typeof initialData.image === "string" && initialData.image.trim()) {
          setExistingImages([initialData.image.trim()]);
        }
      }
    }

    // 3. Single Product Pricing / Details (when not variant)
    if (!initialData.is_variant && initialData.variants?.length > 0) {
      const v0 = initialData.variants[0];
      const cost = parseFloat(v0.cost_price) || 0;
      const price = parseFloat(v0.price) || 0;
      let calculatedMargin = "";
      if (cost > 0 && price > 0) {
        calculatedMargin = (((price - cost) / price) * 100).toFixed(2);
      }

      let totalStock = "0";
      if (v0.stocks?.length > 0) {
        totalStock = v0.stocks.reduce((acc, s) => acc + (parseFloat(s.quantity) || 0), 0).toString();
      } else if (v0.stock_quantity !== undefined && v0.stock_quantity !== null) {
        totalStock = String(v0.stock_quantity);
      }

      const firstBatch = v0.batches?.[0];
      let formattedExpDate = "";
      if (firstBatch?.expiry_date) {
        try {
          formattedExpDate = new Date(firstBatch.expiry_date).toISOString().split("T")[0];
        } catch (e) {
          formattedExpDate = String(firstBatch.expiry_date);
        }
      }

      setDirect((prev) => ({
        ...prev,
        cost_price: v0.cost_price?.toString() || "",
        price: v0.price?.toString() || "",
        wholesale_price: v0.wholesale_price?.toString() || "",
        mrp_price: v0.mrp_price?.toString() || "",
        margin: calculatedMargin,
        sku: v0.sku || "",
        barcode: v0.barcode || "",
        stock_quantity: totalStock,
        low_stock_threshold: v0.low_stock_threshold?.toString() || "10",
        batch_number: firstBatch?.batch_number || "",
        expiry_date: formattedExpDate,
        // Surface the default variant's image so it can be seen / changed / removed
        default_variant_image: v0.image || null,
        default_variant_image_src: v0.image ? getImageUrl(v0.image) : null,
      }));
    }

    // 4. Multi-variant Matrix & Options Builder (when is_variant is true)
    if (initialData.is_variant && initialData.variants?.length > 0) {
      // Reconstruct attrs options builder from variant attribute_values
      const attrMap = new Map(); // name -> Set(values)
      initialData.variants.forEach((v) => {
        if (v.attribute_values && Array.isArray(v.attribute_values) && v.attribute_values.length > 0) {
          v.attribute_values.forEach((av) => {
            const attrName = av.attribute?.name || av.name || "Option";
            const val = av.value || "";
            if (!attrMap.has(attrName)) {
              attrMap.set(attrName, new Set());
            }
            if (val) {
              attrMap.get(attrName).add(val);
            }
          });
        }
      });

      // Fallback: If product has multiple variants in DB but none have attribute_values (e.g., imported from Shopify without option tags)
      if (attrMap.size === 0) {
        const fallbackOptionName = "Variant";
        const valSet = new Set();
        initialData.variants.forEach((v, idx) => {
          const label = v.name || v.sku || `Option ${idx + 1}`;
          valSet.add(label);
        });
        attrMap.set(fallbackOptionName, valSet);
      }

      const reconstructedAttrs = Array.from(attrMap.entries()).map(([name, valSet]) => ({
        key: uid(),
        attributeId: null,
        name,
        values: Array.from(valSet),
      }));
      setAttrs(reconstructedAttrs);

      // Reconstruct variant rows with their existing DB IDs
      const reconstructedRows = initialData.variants.map((v, idx) => {
        const attrVals = {};
        if (v.attribute_values && Array.isArray(v.attribute_values) && v.attribute_values.length > 0) {
          v.attribute_values.forEach((av) => {
            const attrName = av.attribute?.name || av.name || "Option";
            attrVals[attrName] = av.value || "";
          });
        } else {
          // Fallback attribute value mapping
          const fallbackVal = v.name || v.sku || `Option ${idx + 1}`;
          attrVals["Variant"] = fallbackVal;
        }

        let totalStock = "0";
        if (v.stocks?.length > 0) {
          totalStock = v.stocks.reduce((acc, s) => acc + (parseFloat(s.quantity) || 0), 0).toString();
        } else if (v.stock_quantity !== undefined && v.stock_quantity !== null) {
          totalStock = String(v.stock_quantity);
        }

        const firstBatch = v.batches?.[0];
        let formattedExpDate = "";
        if (firstBatch?.expiry_date) {
          try {
            formattedExpDate = new Date(firstBatch.expiry_date).toISOString().split("T")[0];
          } catch (e) {
            formattedExpDate = String(firstBatch.expiry_date);
          }
        }

        return {
          key: uid(),
          id: v.id,
          name: v.name || "Variant",
          sku: v.sku || "",
          barcode: v.barcode || "",
          cost_price: v.cost_price?.toString() || "",
          price: v.price?.toString() || "",
          wholesale_price: v.wholesale_price?.toString() || "",
          mrp_price: v.mrp_price?.toString() || "",
          compare_at_price: "",
          stock_quantity: totalStock,
          low_stock_threshold: v.low_stock_threshold?.toString() || "10",
          batch_number: firstBatch?.batch_number || "",
          expiry_date: formattedExpDate,
          warranty_period_months: v.warranty_period_months?.toString() || "",
          warranty_type: v.warranty_type || "",
          image: v.image ? getImageUrl(v.image) : null,
          attrVals,
        };
      });
      setRows(reconstructedRows);
    }
  }, [initialData]);

  // Pre-fill barcode / sku if passed via modal (e.g. from GRN or PO scanner)
  useEffect(() => {
    if (!initialData && prefillData) {
      if (prefillData.barcode) {
        setDirect((prev) => ({
          ...prev,
          barcode: prev.barcode || prefillData.barcode,
          sku: prev.sku || prefillData.sku || prefillData.barcode,
        }));
      }
      if (prefillData.name) {
        setBasics((prev) => ({
          ...prev,
          name: prev.name || prefillData.name,
        }));
      }
    }
  }, [prefillData, initialData]);

  // Tracks which link-as-variant barcode was already appended (prevents duplicates
  // when initialData + prefillData arrive in separate renders)
  const [linkAppliedKey, setLinkAppliedKey] = useState(null);

  // Link-as-variant: append a NEW prefilled variant row onto an existing product
  // (e.g. GRN / PO scanner found an unknown barcode the user linked to a parent).
  // Idempotent — re-runs are no-ops once the barcode row exists.
  useEffect(() => {
    if (!initialData?.id || !prefillData?.linkAsVariant || !prefillData?.barcode) return;
    const code = String(prefillData.barcode);
    const appliedKey = `${initialData.id}::${code}`;
    if (linkAppliedKey === appliedKey) return;

    setBasics((prev) => (prev.has_variants ? prev : { ...prev, has_variants: true }));
    setRows((prev) => {
      if (prev.some((r) => String(r.barcode || "") === code)) return prev;

      let next = prev;
      // Parent is currently a single (non-variant) product: preserve its existing
      // single as the first matrix row so it is not lost on save.
      if (!initialData.is_variant && prev.length === 0) {
        const v0 = initialData.variants?.[0];
        if (v0) {
          let existingStock = "0";
          if (v0.stocks?.length > 0) {
            existingStock = v0.stocks
              .reduce((acc, s) => acc + (parseFloat(s.quantity) || 0), 0)
              .toString();
          } else if (v0.stock_quantity !== undefined && v0.stock_quantity !== null) {
            existingStock = String(v0.stock_quantity);
          }
          const firstBatch = v0.batches?.[0];
          let existingExpDate = "";
          if (firstBatch?.expiry_date) {
            try {
              existingExpDate = new Date(firstBatch.expiry_date).toISOString().split("T")[0];
            } catch {
              existingExpDate = String(firstBatch.expiry_date);
            }
          }
          const existingAttrVals = {};
          if (Array.isArray(v0.attribute_values) && v0.attribute_values.length > 0) {
            v0.attribute_values.forEach((av) => {
              const attrName = av.attribute?.name || av.name || "Option";
              existingAttrVals[attrName] = av.value || "";
            });
          }
          next = [
            {
              key: uid(),
              id: v0.id,
              name: v0.name || initialData.name || "Variant",
              sku: v0.sku || "",
              barcode: v0.barcode || "",
              cost_price: v0.cost_price?.toString() || "",
              price: v0.price?.toString() || "",
              wholesale_price: v0.wholesale_price?.toString() || "",
              mrp_price: v0.mrp_price?.toString() || "",
              compare_at_price: "",
              stock_quantity: existingStock,
              low_stock_threshold: v0.low_stock_threshold?.toString() || "10",
              batch_number: firstBatch?.batch_number || "",
              expiry_date: existingExpDate,
              image: v0.image ? getImageUrl(v0.image) : null,
              attrVals: existingAttrVals,
            },
          ];
        }
      }

      return [
        ...next,
        {
          key: uid(),
          name: initialData.name ? `${initialData.name} - New Variant` : "New Variant",
          sku: String(prefillData.sku || code),
          barcode: code,
          cost_price: "",
          price: "",
          wholesale_price: "",
          mrp_price: "",
          compare_at_price: "",
          stock_quantity: "0",
          low_stock_threshold: "10",
          batch_number: "",
          expiry_date: "",
          image: null,
          attrVals: {},
        },
      ];
    });
    setLinkAppliedKey(appliedKey);
    toast.info("New variant prefilled", {
      description: `Barcode ${code} added as a new variant — fill the option values and save.`,
    });
  }, [initialData, prefillData, linkAppliedKey]);

  // AI & Images
  const [isAiGenerating, setIsAiGenerating] = useState(false);
  const [isTranslatingName, setIsTranslatingName] = useState(false);
  const [existingImages, setExistingImages] = useState([]);
  const [imageFiles, setImageFiles] = useState([]);
  const [filePreviews, setFilePreviews] = useState([]);
  const [imageUrlLinks, setImageUrlLinks] = useState([]);
  const [urlInput, setUrlInput] = useState("");
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [previewIndex, setPreviewIndex] = useState(null);
  const MAX_IMAGES = 8;
  const totalImages = existingImages.length + imageFiles.length + imageUrlLinks.length;

  // Order matches the backend's persisted image order
  // ([kept existing, uploaded files, image urls]) so the grid always
  // shows the true cover position and saved order never flips.
  const allImages = useMemo(() => {
    return [
      ...existingImages.map((raw) => ({ type: "existing", src: getImageUrl(raw), raw })),
      ...filePreviews.map((src, idx) => ({ type: "file", src, file: imageFiles[idx] })),
      ...imageUrlLinks.map((url) => ({ type: "url", src: url })),
    ];
  }, [existingImages, filePreviews, imageFiles, imageUrlLinks]);

  // Revoke object URLs on unmount to avoid memory leaks
  useEffect(() => {
    return () => {
      filePreviews.forEach((u) => {
        if (typeof u === "string" && u.startsWith("blob:")) {
          URL.revokeObjectURL(u);
        }
      });
    };
  }, [filePreviews]);

  const handlePrevImage = () => {
    if (previewIndex === null || allImages.length === 0) return;
    setPreviewIndex((prev) => (prev > 0 ? prev - 1 : allImages.length - 1));
  };

  const handleNextImage = () => {
    if (previewIndex === null || allImages.length === 0) return;
    setPreviewIndex((prev) => (prev < allImages.length - 1 ? prev + 1 : 0));
  };

  useEffect(() => {
    if (previewIndex === null) return;
    const handleKeyDown = (e) => {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        handlePrevImage();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        handleNextImage();
      } else if (e.key === "Escape") {
        setPreviewIndex(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [previewIndex, allImages.length]);

  // Disable mouse wheel scrolling from changing values on any number inputs
  useEffect(() => {
    const handleWheelOnNumberInput = (e) => {
      if (
        document.activeElement &&
        document.activeElement.tagName === "INPUT" &&
        document.activeElement.type === "number"
      ) {
        document.activeElement.blur();
      }
    };
    window.addEventListener("wheel", handleWheelOnNumberInput, { passive: true });
    return () => window.removeEventListener("wheel", handleWheelOnNumberInput);
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop: (acceptedFiles) => {
      const room = MAX_IMAGES - totalImages;
      if (room <= 0) { toast.error(`Maximum ${MAX_IMAGES} media files reached`); return; }
      const toAdd = acceptedFiles.slice(0, room);
      if (acceptedFiles.length > room) toast.warning(`Only ${room} more media item(s) allowed`);
      if (toAdd.length) {
        setImageFiles((p) => [...p, ...toAdd]);
        setFilePreviews((p) => [...p, ...toAdd.map((f) => URL.createObjectURL(f))]);
      }
    },
    accept: { "image/*": [] },
    maxFiles: MAX_IMAGES,
    disabled: totalImages >= MAX_IMAGES,
  });

  const removeMediaItem = (index) => {
    // If the removed image is the current default-variant image, clear the selection
    const removedSrc = allImages[index]?.src;
    if (removedSrc && removedSrc === direct.default_variant_image_src) {
      setDirect((p) => ({ ...p, default_variant_image: null, default_variant_image_src: null }));
    }
    if (index < existingImages.length) {
      setExistingImages((p) => p.filter((_, i) => i !== index));
    } else if (index < existingImages.length + filePreviews.length) {
      const fileIdx = index - existingImages.length;
      const removedPreview = filePreviews[fileIdx];
      if (removedPreview && removedPreview.startsWith("blob:")) {
        try { URL.revokeObjectURL(removedPreview); } catch (e) {}
      }
      setImageFiles((p) => p.filter((_, i) => i !== fileIdx));
      setFilePreviews((p) => p.filter((_, i) => i !== fileIdx));
    } else {
      const urlIdx = index - existingImages.length - filePreviews.length;
      setImageUrlLinks((p) => p.filter((_, i) => i !== urlIdx));
    }
    // Adjust preview lightbox index if open
    setPreviewIndex((curr) => {
      if (curr === null) return null;
      if (curr === index) return null;
      if (curr > index) return curr - 1;
      return curr;
    });
  };

  const setCoverImage = (index) => {
    if (index === 0) return;
    const targetItem = allImages[index];
    if (!targetItem) return;

    if (targetItem.type === "existing") {
      // Just reorder the kept list — becomes the persisted cover
      setExistingImages((prev) => {
        const copy = [...prev];
        const [target] = copy.splice(index, 1);
        return [target, ...copy];
      });
    } else if (targetItem.type === "url") {
      // Promote the URL into the existing-images list so it becomes
      // position 0 both in the grid AND in the saved image order.
      const urlIdx = index - existingImages.length - filePreviews.length;
      const targetUrl = imageUrlLinks[urlIdx];
      setImageUrlLinks((prev) => prev.filter((_, i) => i !== urlIdx));
      setExistingImages((prev) => [targetUrl, ...prev]);
    } else if (targetItem.type === "file") {
      // Move the upload to the front of the uploads list...
      const fileIdx = index - existingImages.length;
      const targetPreview = filePreviews[fileIdx];
      const targetFile = imageFiles[fileIdx];
      setImageFiles((p) => {
        const copy = [...p];
        copy.splice(fileIdx, 1);
        return [targetFile, ...copy];
      });
      setFilePreviews((p) => {
        const copy = [...p];
        copy.splice(fileIdx, 1);
        return [targetPreview, ...copy];
      });
      // ...and demote kept images behind it (they persist identically,
      // just after the uploads) so the file truly becomes cover on
      // both the grid and the saved product.
      if (existingImages.length > 0) {
        setImageUrlLinks((prev) => [...existingImages, ...prev]);
        setExistingImages([]);
      }
    }
    toast.success("Cover image updated — save the product to apply");
  };

  // ── Default variant image (single / direct products) ────────
  // If the current variant image isn't part of the product gallery
  // (typical Shopify case), demote it into the gallery before it is
  // replaced or cleared so it never disappears.
  const preserveOldVariantImageInGallery = () => {
    const oldSrc = direct.default_variant_image_src;
    const oldRaw = direct.default_variant_image;
    if (!oldSrc || !oldRaw) return;
    if (allImages.some((i) => i.src === oldSrc)) return;
    const entries = normalizeImageRawEntries(oldRaw);
    if (entries.length > 0) setExistingImages((prev) => [...entries, ...prev]);
  };

  const setDefaultVariantImage = (index) => {
    const targetItem = allImages[index];
    if (!targetItem) return;
    if (targetItem.src !== direct.default_variant_image_src) {
      preserveOldVariantImageInGallery();
    }
    // For persisted images (existing / url) keep the exact raw value;
    // for new uploads only the preview src is known — the file is
    // resolved server-side by index at save time.
    setDirect((p) => ({
      ...p,
      default_variant_image: targetItem.type === "file" ? null : (targetItem.raw || targetItem.src),
      default_variant_image_src: targetItem.src,
    }));
    toast.success("Default variant image updated — save the product to apply");
  };

  const clearDefaultVariantImage = () => {
    preserveOldVariantImageInGallery();
    setDirect((p) => ({ ...p, default_variant_image: null, default_variant_image_src: null }));
    toast.success("Variant image removed — old image kept in product gallery");
  };

  const addImageUrl = (e) => {
    if (e && e.preventDefault) e.preventDefault();
    const v = urlInput.trim();
    if (!v) return;
    if (!/^https?:\/\/.+/i.test(v)) { toast.error("Enter a valid URL (http/https)"); return; }
    if (totalImages >= MAX_IMAGES) { toast.error(`Maximum ${MAX_IMAGES} images`); return; }
    if (imageUrlLinks.includes(v)) { toast.error("Image already added"); return; }
    setImageUrlLinks((p) => [...p, v]);
    setUrlInput("");
    // Keep URL drawer open so user can easily paste another image URL without it disappearing!
  };

  // ── Options Builder Handlers ────────────────────────────────
  const addOptionBlock = () => {
    if (attrs.length >= 3) {
      toast.error("Shopify supports up to 3 options (e.g. Size, Color, Material)");
      return;
    }
    const defaultNames = ["Size", "Color", "Material", "Style"];
    const unusedName = defaultNames.find((n) => !attrs.some((a) => a.name.toLowerCase() === n.toLowerCase())) || "";
    const newKey = uid();
    setAttrs((p) => [...p, { key: newKey, attributeId: null, name: unusedName, values: [] }]);
    setEditingOptionKey(newKey);
  };

  const removeOptionBlock = (attrKey) => {
    const target = attrs.find((a) => a.key === attrKey);
    setAttrs((p) => p.filter((x) => x.key !== attrKey));
    if (editingOptionKey === attrKey) {
      setEditingOptionKey(null);
    }
    if (target?.name) {
      setRows((p) => p.map((r) => {
        const nv = { ...r.attrVals };
        delete nv[target.name];
        return { ...r, attrVals: nv };
      }));
    }
    toast.info("Option removed");
  };

  const renameAttr = (attrKey, newName) => {
    setAttrs((prev) => prev.map((a) => (a.key === attrKey ? { ...a, name: newName } : a)));
  };

  const addOptionValue = (attrKey, val) => {
    const v = String(val || "").trim();
    if (!v) return;
    setAttrs((prev) => prev.map((a) => {
      if (a.key !== attrKey) return a;
      if (a.values.some((x) => x.toLowerCase() === v.toLowerCase())) {
        toast.warning(`"${v}" already added`);
        return a;
      }
      return { ...a, values: [...a.values, v] };
    }));
  };

  const removeOptionValue = (attrKey, val) => {
    setAttrs((prev) => prev.map((a) => (a.key === attrKey ? { ...a, values: a.values.filter((x) => x !== val) } : a)));
  };

  // ── Matrix Combinations Generator ───────────────────────────
  const generateMatrix = () => {
    const ready = attrs.filter((a) => String(a.name || "").trim() !== "" && a.values.length > 0);
    if (!ready.length) {
      toast.error("Add at least 1 option with values first");
      return;
    }
    const pools = ready.map((a) => a.values.map((v) => ({ name: a.name, value: v })));
    const combos = pools.reduce((acc, pool) => acc.flatMap((c) => pool.map((p) => [...c, p])), [[]]);

    const comboKey = (vals) => vals.join(" / ");
    let added = 0;

    setRows((prev) => {
      const existing = new Set(prev.map((r) => comboKey(Object.values(r.attrVals))));
      const next = [...prev];
      for (const combo of combos) {
        const attrVals = Object.fromEntries(combo.map((c) => [c.name, c.value]));
        if (existing.has(comboKey(Object.values(attrVals)))) continue;
        const label = Object.values(attrVals).join(" / ");
        // Generate clean, unique SKU per variant: e.g. {CODE}-{ATTR1}-{ATTR2}-{RANDOM} or SKU-{RANDOM}
        let codePrefix = "SKU";
        if (basics.code) {
          const rawCode = basics.code.trim().toUpperCase();
          // If code is in format PREFIX-0094878 (7-digit number), reduce to 4 digits (e.g., JAN-4878)
          if (rawCode.includes("-")) {
            const parts = rawCode.split("-");
            const prefix = parts.slice(0, -1).join("-");
            const numPart = parts[parts.length - 1];
            if (/^\d+$/.test(numPart)) {
              // Take last 4 digits or pad to 4 digits
              const fourDigitNum = parseInt(numPart, 10).toString().padStart(4, "0").slice(-4);
              codePrefix = `${prefix}-${fourDigitNum}`;
            } else {
              codePrefix = rawCode;
            }
          } else {
            codePrefix = rawCode;
          }
        }
        const attrSlug = combo.map((c) => slug3(c.value)).filter(Boolean).join("-");
        const uniqueSalt = Math.floor(1000 + Math.random() * 9000);
        const generatedSku = attrSlug ? `${codePrefix}-${attrSlug}-${uniqueSalt}` : `${codePrefix}-${uniqueSalt}`;

        next.push({
          key: uid(),
          name: basics.name ? `${basics.name} - ${label}` : label,
          sku: generatedSku,
          barcode: "",
          cost_price: direct.cost_price || "",
          price: direct.price || "",
          wholesale_price: direct.wholesale_price || "",
          mrp_price: direct.mrp_price || "",
          compare_at_price: direct.compare_at_price || "",
          stock_quantity: direct.stock_quantity || "0",
          low_stock_threshold: direct.low_stock_threshold || "10",
          batch_number: direct.batch_number || "",
          expiry_date: direct.expiry_date || "",
          image: null,
          attrVals,
        });
        added++;
      }
      return next;
    });

    toast.success(added ? `Generated ${added} new variant combinations` : "All combinations are already up to date");
  };

  const patchRow = (key, field, val) => {
    setRows((prev) =>
      prev.map((r) => {
        if (r.key !== key) return r;
        const updated = { ...r, [field]: val };
        if (field === "price" || field === "cost_price") {
          delete updated.margin_input;
        }
        return updated;
      })
    );
  };

  const handleMarginChange = (key, marginVal) => {
    setRows((prev) =>
      prev.map((r) => {
        if (r.key !== key) return r;
        const cost = parseFloat(r.cost_price) || 0;
        const m = parseFloat(marginVal);
        let newPrice = r.price;
        if (!isNaN(m) && m < 100 && cost > 0) {
          newPrice = (cost / (1 - m / 100)).toFixed(2);
        }
        return {
          ...r,
          price: newPrice,
          margin_input: marginVal,
        };
      })
    );
  };

  // Prompt Shopify-style confirmation dialog for single variant deletion
  const requestDeleteRow = (row) => {
    setVariantToDelete({
      key: row.key,
      name: row.name || "Variant",
      isBulk: false,
    });
  };

  // Prompt Shopify-style confirmation dialog for bulk variants deletion
  const requestDeleteSelectedRows = () => {
    if (!selectedRowKeys.length) return;
    setVariantToDelete({
      isBulk: true,
      count: selectedRowKeys.length,
    });
  };

  // Perform deletion once user confirms in Shopify dialog
  const confirmDeleteVariant = () => {
    if (!variantToDelete) return;

    if (variantToDelete.isBulk) {
      const deletedRows = rows.filter((r) => selectedRowKeys.includes(r.key));
      const deletedIds = deletedRows.map((r) => r.id).filter(Boolean);
      if (deletedIds.length > 0) {
        setDeletedVariantIds((prev) => [...prev, ...deletedIds]);
      }
      setRows((prev) => prev.filter((r) => !selectedRowKeys.includes(r.key)));
      toast.success(`Deleted ${selectedRowKeys.length} variants`);
      setSelectedRowKeys([]);
    } else {
      const targetKey = variantToDelete.key;
      const targetRow = rows.find((r) => r.key === targetKey);
      if (targetRow?.id) {
        setDeletedVariantIds((prev) => [...prev, targetRow.id]);
      }
      setRows((prev) => prev.filter((r) => r.key !== targetKey));
      setSelectedRowKeys((prev) => prev.filter((k) => k !== targetKey));
      toast.success(`Variant "${variantToDelete.name}" deleted`);
    }

    setVariantToDelete(null);
  };

  // ── Bulk Actions ────────────────────────────────────────────
  const toggleSelectAll = () => {
    if (selectedRowKeys.length === filteredRows.length) {
      setSelectedRowKeys([]);
    } else {
      setSelectedRowKeys(filteredRows.map((r) => r.key));
    }
  };

  const toggleSelectRow = (key) => {
    setSelectedRowKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const applyBulkPrice = () => {
    const val = bulkPriceValue.trim();
    if (!val || isNaN(Number(val))) {
      toast.error("Please enter a valid value");
      return;
    }
    let updatedCount = 0;
    let lockedCount = 0;

    if (bulkPriceTargetField === "margin") {
      const m = parseFloat(val);
      if (isNaN(m) || m >= 100) {
        toast.error("Margin % must be less than 100");
        return;
      }
      setRows((prev) =>
        prev.map((r) => {
          if (!selectedRowKeys.includes(r.key)) return r;
          if (r.id) {
            lockedCount++;
            return r;
          }
          updatedCount++;
          const cost = parseFloat(r.cost_price) || 0;
          let newPrice = r.price;
          if (cost > 0) {
            newPrice = (cost / (1 - m / 100)).toFixed(2);
          }
          return {
            ...r,
            price: newPrice,
            margin_input: val,
          };
        })
      );
      if (lockedCount > 0 && updatedCount === 0) {
        toast.warning("Prices locked for existing variants", {
          description: "Existing variant prices must be adjusted via the 'Revise Price' action to preserve audit logs.",
        });
      } else {
        toast.success(`Updated Margin to ${val}% for ${updatedCount} newly added variants`);
      }
      setBulkPriceModalOpen(false);
      setBulkPriceValue("");
      return;
    }

    setRows((prev) =>
      prev.map((r) => {
        if (!selectedRowKeys.includes(r.key)) return r;
        if (r.id) {
          lockedCount++;
          return r;
        }
        updatedCount++;
        const updated = { ...r, [bulkPriceTargetField]: val };
        if (bulkPriceTargetField === "price" || bulkPriceTargetField === "cost_price") {
          delete updated.margin_input;
        }
        return updated;
      })
    );
    const fieldLabels = {
      price: "Retail price",
      cost_price: "Cost price",
      wholesale_price: "Wholesale price",
      mrp_price: "MRP price",
      margin: "Margin %",
    };
    const targetLabel = fieldLabels[bulkPriceTargetField] || "Price";

    if (lockedCount > 0 && updatedCount === 0) {
      toast.warning("Prices locked for existing variants", {
        description: "Existing variant prices must be adjusted via the 'Revise Price' action to preserve audit logs.",
      });
    } else if (lockedCount > 0 && updatedCount > 0) {
      toast.success(`Updated ${targetLabel} to ${currencySymbol + val} for ${updatedCount} newly added variants (${lockedCount} existing variants locked)`);
    } else {
      toast.success(`Updated ${targetLabel} to ${bulkPriceTargetField === "margin" ? val + "%" : currencySymbol + val} for ${updatedCount} variants`);
    }

    setBulkPriceModalOpen(false);
    setBulkPriceValue("");
  };

  const applyBulkStock = () => {
    const val = bulkStockValue.trim();
    if (!val || isNaN(Number(val))) {
      toast.error("Please enter a valid stock quantity");
      return;
    }

    let updatedCount = 0;
    let lockedCount = 0;

    setRows((prev) =>
      prev.map((r) => {
        if (!selectedRowKeys.includes(r.key)) return r;
        if (r.id) {
          lockedCount++;
          return r; // Locked for existing database variant
        }
        updatedCount++;
        return { ...r, stock_quantity: val };
      })
    );

    if (lockedCount > 0 && updatedCount === 0) {
      toast.warning("Stock locked for existing variants", {
        description: "Existing variant inventory must be adjusted via GRN / Stock Adjustment.",
      });
    } else if (lockedCount > 0 && updatedCount > 0) {
      toast.success(`Updated stock to ${val} for ${updatedCount} newly added variants. (${lockedCount} existing variants locked)`);
    } else {
      toast.success(`Updated quantity to ${val} for ${updatedCount} variants`);
    }

    setBulkStockModalOpen(false);
    setBulkStockValue("");
  };

  // ── Filtered Rows ───────────────────────────────────────────
  const filteredRows = useMemo(() => {
    return rows.filter((r) => {
      const matchSearch =
        variantSearch === "" ||
        r.name.toLowerCase().includes(variantSearch.toLowerCase()) ||
        r.sku.toLowerCase().includes(variantSearch.toLowerCase()) ||
        Object.values(r.attrVals).some((v) => v.toLowerCase().includes(variantSearch.toLowerCase()));

      const matchAttr =
        variantFilterAttr === "all" ||
        Object.values(r.attrVals).some((v) => v === variantFilterAttr);

      return matchSearch && matchAttr;
    });
  }, [rows, variantSearch, variantFilterAttr]);



  // ── Real Backend AI Generator Handlers ───────────────────────
  const handleAiAutofill = async () => {
    const productName = basics.name?.trim();
    if (!productName) {
      toast.error("Please enter a product title first", {
        description: "Type an initial product title so AI can generate descriptions and auto-resolve categories/brands.",
      });
      return;
    }

    setIsAiGenerating(true);
    try {
      const token = session?.user?.accessToken || session?.accessToken;
      const categories = (options.mainCategories || []).map((c) => c.name);
      const brands = (options.brands || []).map((b) => b.name);
      const units = (options.units || []).map((u) => u.name || u.short_name);

      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/ai/product-autofill`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: productName,
          categories,
          brands,
          units,
          target_language: targetLanguage,
        }),
      });

      const result = await response.json().catch(() => ({}));
      const isSuccess = response.ok && (result.status === "success" || result.success === true);
      if (!isSuccess) {
        throw new Error(result.message || "Failed to generate details with AI");
      }

      const { details, resolved } = result.data || {};
      if (details) {
        // Update Description
        if (details.description) {
          setB("description", details.description);
        }
        // Update Suggested Native/Secondary Name
        if (details.suggested_secondary_name) {
          setB("secondary_name", details.suggested_secondary_name);
        }

        // Dynamically add newly created entities into options state
        let updatedMainCats = options.mainCategories || [];
        let updatedSubCats = options.subCategories || [];
        let updatedBrands = options.brands || [];
        let updatedUnits = options.units || [];

        if (resolved) {
          const mainCat = resolved.mainCategory || resolved.category;
          if (mainCat && !updatedMainCats.some((c) => c.id === mainCat.id)) {
            updatedMainCats = [...updatedMainCats, mainCat];
          }
          if (resolved.subCategory && !updatedSubCats.some((s) => s.id === resolved.subCategory.id)) {
            updatedSubCats = [...updatedSubCats, resolved.subCategory];
          }
          if (resolved.brand && !updatedBrands.some((b) => b.id === resolved.brand.id)) {
            updatedBrands = [...updatedBrands, resolved.brand];
          }
          if (resolved.unit && !updatedUnits.some((u) => u.id === resolved.unit.id)) {
            updatedUnits = [...updatedUnits, resolved.unit];
          }

          setOptions((prev) => ({
            ...prev,
            mainCategories: updatedMainCats,
            subCategories: updatedSubCats,
            brands: updatedBrands,
            units: updatedUnits,
          }));
        }

        // Auto-select resolved Main Category
        const targetCatId = details.main_category_id || details.category_id || resolved?.mainCategory?.id || resolved?.category?.id;
        if (targetCatId) {
          setB("main_category_id", targetCatId);
        } else if (details.suggested_category && updatedMainCats.length) {
          const sugCat = details.suggested_category.toLowerCase();
          const matchedCategory = updatedMainCats.find(
            (c) => c.name?.toLowerCase() === sugCat || c.name?.toLowerCase().includes(sugCat) || sugCat.includes(c.name?.toLowerCase())
          );
          if (matchedCategory) setB("main_category_id", matchedCategory.id);
        }

        // Auto-select resolved Sub Category
        const targetSubCatId = details.sub_category_id || resolved?.subCategory?.id;
        if (targetSubCatId) {
          setB("sub_category_id", targetSubCatId);
        }

        // Auto-select resolved Brand
        const targetBrandId = details.brand_id || resolved?.brand?.id;
        if (targetBrandId) {
          setB("brand_id", targetBrandId);
        } else if (details.suggested_brand && updatedBrands.length) {
          const sugBrand = details.suggested_brand.toLowerCase();
          const matchedBrand = updatedBrands.find(
            (b) => b.name?.toLowerCase() === sugBrand || b.name?.toLowerCase().includes(sugBrand) || sugBrand.includes(b.name?.toLowerCase())
          );
          if (matchedBrand) setB("brand_id", matchedBrand.id);
        }

        // Auto-select resolved Unit
        const targetUnitId = details.unit_id || resolved?.unit?.id;
        if (targetUnitId) {
          setB("unit_id", targetUnitId);
        } else if (details.suggested_unit && updatedUnits.length) {
          const sugUnit = details.suggested_unit.toLowerCase();
          const matchedUnit = updatedUnits.find(
            (u) =>
              (u.name && u.name.toLowerCase() === sugUnit) ||
              (u.short_name && u.short_name.toLowerCase() === sugUnit) ||
              (u.name && u.name.toLowerCase().includes(sugUnit)) ||
              (u.short_name && u.short_name.toLowerCase().includes(sugUnit))
          );
          if (matchedUnit) setB("unit_id", matchedUnit.id);
        }

        toast.success("AI auto-filled product details!", {
          description: "Description, Category, Brand, and Unit have been generated and mapped.",
        });
      }
    } catch (err) {
      console.error("[AI Autofill Error]", err);
      toast.error("AI Generation Failed", {
        description: err.message || "Please check your AI Settings in Settings > AI Intelligence.",
      });
    } finally {
      setIsAiGenerating(false);
    }
  };

  const handleAiTranslate = async () => {
    const productName = basics.name?.trim();
    if (!productName) {
      toast.error("Please enter a primary product title first");
      return;
    }

    setIsTranslatingName(true);
    try {
      const token = session?.user?.accessToken || session?.accessToken;
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/ai/translate-name`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          text: productName,
          target_language: targetLanguage,
        }),
      });

      const result = await response.json().catch(() => ({}));
      if (response.ok && (result.status === "success" || result.data?.translated_name)) {
        const translated = result.data?.translated_name || result.translated_name;
        if (translated) {
          setB("secondary_name", translated);
          toast.success(`${targetLanguage} translation applied!`);
        }
      } else {
        throw new Error(result.message || "Failed to translate product name");
      }
    } catch (err) {
      console.error("[AI Translation Error]", err);
      toast.error(err.message || "Translation failed");
    } finally {
      setIsTranslatingName(false);
    }
  };

  // ── Fully Wired Live Backend Save Handler ──────────────────
  const handleSave = async () => {
    const token = session?.user?.accessToken || session?.accessToken;
    if (!token) {
      toast.error("Authentication required. Please sign in.");
      return;
    }

    if (!basics.name.trim()) {
      toast.error("Product title is required", {
        description: "Please enter a product name before saving.",
      });
      return;
    }

    setSubmitting(true);

    try {
      // Helper to sanitize empty string IDs to null (prevents DB foreign key constraint errors)
      const sanitizeId = (id) => (id === "" || id === undefined ? null : id);

      const formData = new FormData();

      // Basics
      formData.append("name", basics.name.trim());
      if (basics.secondary_name?.trim()) {
        formData.append("secondary_name", basics.secondary_name.trim());
      }
      if (basics.code?.trim()) {
        formData.append("code", basics.code.trim());
      }
      formData.append("description", basics.description || "");
      formData.append("is_active", basics.status === "active" ? "true" : "false");
      formData.append("track_inventory", basics.track_inventory ? "true" : "false");
      formData.append("track_serials", basics.track_serials ? "true" : "false");
      formData.append("default_warranty_months", basics.default_warranty_months || "12");
      formData.append("default_warranty_type", basics.default_warranty_type || "company");
      formData.append("is_variant", basics.has_variants ? "true" : "false");
      formData.append("product_type", basics.product_type || "Finished Good");
      formData.append("can_be_manufactured", basics.can_be_manufactured ? "true" : "false");

      // Relations (sanitized)
      const mainCatId = sanitizeId(basics.main_category_id);
      if (mainCatId) formData.append("main_category_id", mainCatId);

      const subCatId = sanitizeId(basics.sub_category_id);
      if (subCatId) formData.append("sub_category_id", subCatId);

      const brandId = sanitizeId(basics.brand_id);
      if (brandId) formData.append("brand_id", brandId);

      const unitId = sanitizeId(basics.unit_id);
      if (unitId) formData.append("unit_id", unitId);

      const measurementId = sanitizeId(basics.measurement_id);
      if (measurementId) formData.append("measurement_id", measurementId);

      const containerId = sanitizeId(basics.container_id);
      if (containerId) formData.append("container_id", containerId);

      const supplierId = sanitizeId(basics.supplier_id);
      if (supplierId) formData.append("supplier_id", supplierId);

      // Multi-supplier list
      if (Array.isArray(basics.suppliers) && basics.suppliers.length > 0) {
        formData.append("suppliers", JSON.stringify(basics.suppliers));
      }

      // Modifier Groups (Add-ons / Variants for Restaurant & Cafe)
      if (Array.isArray(basics.modifier_group_ids)) {
        formData.append("modifier_group_ids", JSON.stringify(basics.modifier_group_ids));
      }

      // Single Product Pricing vs Multi-Variant Matrix
      if (!basics.has_variants) {
        // Serial-tracked direct products need one IMEI/serial per opening unit
        if (basics.track_serials && basics.track_inventory && !isEditing) {
          const directSerials = (direct.serials || "").split(/\r?\n|,/).map((s) => s.trim()).filter(Boolean);
          const directQty = parseInt(parseFloat(direct.stock_quantity || "0"), 10) || 0;
          if (directQty > 0 && directSerials.length !== directQty) {
            toast.error(`This product needs exactly ${directQty} IMEI/serial number(s) — entered ${directSerials.length}.`, {
              description: "Every tracked unit needs its own identifier. Enter one per line in the Initial stock serials field.",
            });
            setSubmitting(false);
            return;
          }
        }

        formData.append("price", direct.price || "0");
        formData.append("wholesale_price", direct.wholesale_price || "0");
        formData.append("cost_price", direct.cost_price || "0");
        formData.append("mrp_price", direct.mrp_price || "0");
        formData.append("stock_quantity", direct.stock_quantity || "0");
        formData.append("low_stock_threshold", direct.low_stock_threshold || "0");
        formData.append("sku", direct.sku || "");
        formData.append("barcode", direct.barcode || "");
        if (direct.batch_number) formData.append("batch_number", direct.batch_number);
        if (direct.expiry_date) formData.append("expiry_date", direct.expiry_date);
        if (basics.track_serials) {
          formData.append(
            "serials",
            JSON.stringify((direct.serials || "").split(/\r?\n|,/).map((s) => s.trim()).filter(Boolean))
          );
        }

        // Default variant image. Persisted images (existing / url) are sent
        // as their exact raw value; freshly picked uploads are resolved
        // server-side via an index into the backend's final image list
        // ([kept existing, uploaded files, image urls]).
        const varImgItem = direct.default_variant_image_src
          ? allImages.find((img) => img.src === direct.default_variant_image_src)
          : null;
        if (varImgItem?.type === "file") {
          const fileIdx = allImages.indexOf(varImgItem) - existingImages.length;
          formData.append(
            "default_variant_image_index",
            String(existingImages.length + fileIdx)
          );
        } else {
          formData.append("default_variant_image", direct.default_variant_image || "");
        }
      } else {
        // Multi-Variant payload formatting
        if (!rows.length) {
          toast.error("No variants configured", {
            description: "Please generate or add at least one variant combination.",
          });
          setSubmitting(false);
          return;
        }

        // Serial-tracked new variants need one IMEI/serial per opening unit
        if (basics.track_serials) {
          for (const r of rows) {
            if (isEditing && r.id) continue; // existing variants restock via GRN
            const qty = parseInt(parseFloat(r.stock_quantity || "0"), 10) || 0;
            if (qty > 0) {
              const count = (r.serials || "").split(/\r?\n|,/).map((s) => s.trim()).filter(Boolean).length;
              if (count !== qty) {
                toast.error(`Variant "${r.name || r.sku || "new"}" needs exactly ${qty} IMEI/serial number(s) — entered ${count}.`, {
                  description: "Every tracked unit needs its own identifier in the variant's serials field.",
                });
                setSubmitting(false);
                return;
              }
            }
          }
        }

        const formattedVariants = rows.map((r) => {
          // Format attributes array: [{ name: 'Size', value: 'M' }]
          const formattedAttrs = Object.entries(r.attrVals || {}).map(([name, value]) => ({
            name,
            value,
          }));

          // Resolve variant image index if it maps to an uploaded file or URL
          let variantImageIndex = null;
          if (r.image) {
            const foundIndex = allImages.findIndex((img) => img.src === r.image);
            if (foundIndex !== -1) {
              variantImageIndex = foundIndex;
            }
          }

          const variantPayload = {
            id: r.id || undefined,
            name: r.name || "Variant",
            sku: r.sku || "",
            barcode: r.barcode || null,
            cost_price: parseFloat(r.cost_price) || 0,
            price: parseFloat(r.price) || 0,
            wholesale_price: parseFloat(r.wholesale_price) || 0,
            mrp_price: parseFloat(r.mrp_price) || 0,
            low_stock_threshold: parseFloat(r.low_stock_threshold || direct.low_stock_threshold) || 0,
            track_inventory: basics.track_inventory,
            // Per-variant serial warranty (empty = inherit product default)
            warranty_period_months: r.warranty_period_months !== undefined && r.warranty_period_months !== ""
              ? parseInt(r.warranty_period_months, 10) || null
              : null,
            warranty_type: r.warranty_type || null,
            image: r.image || null,
            image_index: variantImageIndex,
            attributes: formattedAttrs,
          };

          // Only include direct opening stock for newly created variants
          if (!isEditing || !r.id) {
            variantPayload.stock_quantity = parseFloat(r.stock_quantity) || 0;
            variantPayload.batch_number = r.batch_number || null;
            variantPayload.expiry_date = r.expiry_date || null;
            if (basics.track_serials) {
              variantPayload.serials = (r.serials || "").split(/\r?\n|,/).map((s) => s.trim()).filter(Boolean);
            }
          }

          return variantPayload;
        });

        formData.append("variants", JSON.stringify(formattedVariants));

        if (isEditing && deletedVariantIds.length > 0) {
          formData.append("deleted_variant_ids", JSON.stringify(deletedVariantIds));
        }
      }

      // Existing Images Kept (Edit Mode)
      if (isEditing) {
        formData.append("existing_images", JSON.stringify(existingImages));
      }

      // Uploaded Images
      if (imageFiles.length > 0) {
        imageFiles.forEach((file) => {
          formData.append("images[]", file);
        });
      }

      // Image URLs added
      if (imageUrlLinks.length > 0) {
        formData.append("image_urls", JSON.stringify(imageUrlLinks));
      }

      const apiUrl = isEditing
        ? `${process.env.NEXT_PUBLIC_API_BASE_URL}/products/${initialData.id}`
        : `${process.env.NEXT_PUBLIC_API_BASE_URL}/products`;
      const apiMethod = isEditing ? "PUT" : "POST";

      const res = await fetch(apiUrl, {
        method: apiMethod,
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      const json = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(json.message || `Failed to ${isEditing ? "update" : "create"} product (${res.status})`);
      }

      toast.success(`Product "${basics.name}" ${isEditing ? "updated" : "created"} successfully!`, {
        description: basics.has_variants
          ? `${isEditing ? "Updated" : "Created"} with ${rows.length} product variants.`
          : `${isEditing ? "Updated" : "Created"} as single product.`,
        duration: 4000,
      });

      if (isModal && typeof onSuccess === "function") {
        onSuccess(json.data || json);
      } else {
        router.push("/products");
      }
    } catch (err) {
      console.error("Save product error:", err);
      toast.error(err.message || "Failed to save product", {
        description: "Please check your input fields and try again.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f1f2f4] dark:bg-[#0f0f11] text-[#1a1a1a] dark:text-[#f3f4f6] font-sans antialiased selection:bg-[#1a1a1a] selection:text-white dark:selection:bg-white dark:selection:text-[#1a1a1a] pb-24 transition-colors duration-200 animate-page-enter">
      
      {/* ── SHOPIFY TOP HEADER BAR ─────────────────────────────────────── */}
      <header className="sticky top-0 z-30 bg-[#f1f2f4]/95 dark:bg-[#0f0f11]/95 backdrop-blur-md border-b border-[#e1e3e5] dark:border-[#2a2b2e] transition-colors">
        <div className="w-full max-w-[1536px] mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4">
          
          {/* Left: Back Navigation & Product Title */}
          <div className="flex items-center gap-3 min-w-0">
            {isModal ? (
              <button
                type="button"
                onClick={() => (onCancel ? onCancel() : router.back())}
                className="inline-flex items-center justify-center size-8 rounded-lg border border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#1a1b1e] hover:bg-[#f7f7f7] dark:hover:bg-[#25272c] text-[#303030] dark:text-[#f3f4f6] transition-colors shadow-xs"
                title="Close"
              >
                <X className="size-4.5" />
              </button>
            ) : (
              <Link
                href="/products"
                className="inline-flex items-center justify-center size-8 rounded-lg border border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#1a1b1e] hover:bg-[#f7f7f7] dark:hover:bg-[#25272c] text-[#303030] dark:text-[#f3f4f6] transition-colors shadow-xs"
                title="Back to products"
              >
                <ChevronLeft className="size-4.5" />
              </Link>
            )}

            <h1 className="text-base sm:text-lg font-bold tracking-tight text-[#1a1a1a] dark:text-[#f3f4f6] truncate">
              {basics.name || (isEditing ? "Edit product" : "Add product")}
            </h1>
          </div>

          {/* Right: Quick actions & Save button */}
          <div className="flex items-center gap-2">
            {!isModal && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => toast.info("Product link copied")}
                className="hidden md:inline-flex h-8 px-3 text-[13px] font-medium border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#1a1b1e] hover:bg-[#f7f7f7] dark:hover:bg-[#25272c] text-[#303030] dark:text-[#f3f4f6] shadow-xs rounded-lg transition-colors"
              >
                <Copy className="size-3.5 mr-1.5 text-[#616161] dark:text-[#9ca3af]" />
                Duplicate
              </Button>
            )}

            {isModal ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => (onCancel ? onCancel() : router.back())}
                className="h-8 px-3 text-[13px] font-medium border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#1a1b1e] hover:bg-[#f7f7f7] dark:hover:bg-[#25272c] text-[#303030] dark:text-[#f3f4f6] shadow-xs rounded-lg transition-colors"
              >
                Cancel
              </Button>
            ) : (
              <Link href="/products">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 px-3 text-[13px] font-medium border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#1a1b1e] hover:bg-[#f7f7f7] dark:hover:bg-[#25272c] text-[#303030] dark:text-[#f3f4f6] shadow-xs rounded-lg transition-colors"
                >
                  Discard
                </Button>
              </Link>
            )}

            <Button
              size="sm"
              onClick={handleSave}
              disabled={submitting}
              className="h-8 px-4 text-[13px] font-semibold bg-[#1a1a1a] dark:bg-white hover:bg-[#303030] dark:hover:bg-[#e1e3e5] text-white dark:text-[#1a1a1a] shadow-sm rounded-lg transition-all"
            >
              {submitting ? <Loader2 className="size-3.5 mr-1.5 animate-spin" /> : null}
              {isEditing ? "Save changes" : "Save product"}
            </Button>
          </div>
        </div>
      </header>

      {/* Link-as-variant banner: reassure scanner users they are adding to an existing product */}
      {initialData?.id && prefillData?.linkAsVariant && prefillData?.barcode && (
        <div className="w-full max-w-[1536px] mx-auto px-4 sm:px-6 lg:px-8 pt-4">
          <div className="flex items-center gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-[13px]">
            <Link2 className="size-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <p className="text-amber-900 dark:text-amber-200">
              Adding barcode{" "}
              <span className="font-mono font-semibold">{prefillData.barcode}</span>{" "}
              as a new variant of{" "}
              <span className="font-semibold">{initialData.name || "this product"}</span>.
              Fill the option values below and save.
            </p>
          </div>
        </div>
      )}

      {/* ── MAIN WORKSPACE CONTAINER (FULL WIDTH SHOPIFY PATTERN) ────── */}
      <main className="w-full max-w-[1536px] mx-auto px-4 sm:px-6 lg:px-8 pt-6">
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_330px] xl:grid-cols-[1fr_370px] gap-6 items-start">
          
          {/* ════════════════ LEFT MAIN COLUMN (CONTENT) ════════════════ */}
          <div className="space-y-6 min-w-0">
            
            {/* 1. TITLE & DESCRIPTION CARD */}
            <div className="bg-white dark:bg-[#1a1b1e] rounded-xl border border-[#dcdfe3] dark:border-[#2e3035] shadow-[0_1px_0_rgba(0,0,0,0.05)] p-5 space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label className="text-[13px] font-medium text-[#303030] dark:text-[#d1d5db]">Title</Label>
                  {/* <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleAiAutofill}
                    disabled={isAiGenerating}
                    className="h-6 px-2 text-[11px] font-medium text-purple-700 dark:text-purple-400 hover:text-purple-800 dark:hover:text-purple-300 hover:bg-purple-50 dark:hover:bg-purple-950/40 rounded"
                  >
                    {isAiGenerating ? <Loader2 className="size-3 mr-1 animate-spin" /> : <Sparkles className="size-3 mr-1 text-purple-600 dark:text-purple-400" />}
                    Generate with AI
                  </Button> */}
                </div>
                <Input
                  className="h-9 px-3 text-[13px] rounded-lg border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#222428] text-[#1a1a1a] dark:text-[#f3f4f6] dark:placeholder-[#6b7280] hover:border-[#8c9196] dark:hover:border-[#6b7280] focus-visible:border-[#005bd3] dark:focus-visible:border-[#4790fd] transition-colors"
                  placeholder="e.g. Short sleeve t-shirt"
                  value={basics.name}
                  onChange={(e) => setB("name", e.target.value)}
                />
              </div>

              {/* Rich Description via TinyMCE */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label className="text-[13px] font-medium text-[#303030] dark:text-[#d1d5db]">Description</Label>
                  <span className="text-[11px] text-[#616161] dark:text-[#9ca3af]">Full HTML &amp; WYSIWYG formatting</span>
                </div>
                
                <RichTextEditor
                  placeholder="Write a product description that captures your customers' interest..."
                  value={basics.description}
                  onChange={(val) => setB("description", val)}
                />
              </div>

              {/* Secondary Language Name */}
              <div className="space-y-1.5 pt-1 border-t border-[#f1f2f4] dark:border-[#2a2c32]">
                <div className="flex items-center justify-between">
                  <Label className="text-[12px] font-medium text-[#616161] dark:text-[#9ca3af]">
                    Secondary name <span className="text-[#8c9196] dark:text-[#6b7280] font-normal">(Sinhala / Tamil)</span>
                  </Label>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleAiTranslate}
                    disabled={isTranslatingName}
                    className="h-5 px-1.5 text-[11px] font-medium text-blue-700 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/40"
                  >
                    {isTranslatingName ? <Loader2 className="size-3 mr-1 animate-spin" /> : <Languages className="size-3 mr-1" />}
                    Translate
                  </Button>
                </div>
                <Input
                  className="h-8.5 px-3 text-[13px] rounded-lg border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#222428] text-[#1a1a1a] dark:text-[#f3f4f6] dark:placeholder-[#6b7280] hover:border-[#8c9196] dark:hover:border-[#6b7280] focus-visible:border-[#005bd3] dark:focus-visible:border-[#4790fd]"
                  placeholder="ද්විතීයික නම..."
                  value={basics.secondary_name}
                  onChange={(e) => setB("secondary_name", e.target.value)}
                />
              </div>
            </div>

            {/* 2. MEDIA CARD */}
            <div className="bg-white dark:bg-[#1a1b1e] rounded-xl border border-[#dcdfe3] dark:border-[#2e3035] shadow-[0_1px_0_rgba(0,0,0,0.05)] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-[14px] font-semibold text-[#1a1a1a] dark:text-[#f3f4f6]">Media</h2>
                  <p className="text-[12px] text-[#616161] dark:text-[#9ca3af]">Drag and drop images to reorder. First image is the cover.</p>
                </div>
                <Button
                  type="button"
                  variant="link"
                  className="h-auto p-0 text-[13px] text-[#005bd3] dark:text-[#4790fd] font-medium hover:underline"
                  onClick={() => setShowUrlInput(!showUrlInput)}
                >
                  Add from URL
                </Button>
              </div>

              {/* URL Input Drawer */}
              {showUrlInput && (
                <form
                  onSubmit={addImageUrl}
                  className="flex items-center gap-2 p-3 bg-[#f7f7f8] dark:bg-[#222428] rounded-lg border border-[#e1e3e5] dark:border-[#2e3035] animate-in fade-in"
                >
                  <Input
                    className="h-8.5 text-[12px] bg-white dark:bg-[#1a1b1e] border-[#c9cccf] dark:border-[#383a40] text-[#1a1a1a] dark:text-[#f3f4f6] flex-1"
                    placeholder="https://example.com/image.jpg"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    autoFocus
                  />
                  <Button
                    type="submit"
                    size="sm"
                    className="h-8.5 text-[12px] bg-[#1a1a1a] dark:bg-white text-white dark:text-[#1a1a1a] hover:bg-black dark:hover:bg-gray-100"
                  >
                    Add
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setShowUrlInput(false);
                      setUrlInput("");
                    }}
                    className="h-8.5 text-[12px]"
                  >
                    Done
                  </Button>
                </form>
              )}

              {/* Dropzone */}
              {totalImages < MAX_IMAGES ? (
                <div
                  {...getRootProps()}
                  className={cn(
                    "border-2 border-dashed rounded-xl p-7 text-center cursor-pointer transition-all",
                    isDragActive
                      ? "border-[#005bd3] dark:border-[#4790fd] bg-blue-50/50 dark:bg-blue-950/20"
                      : "border-[#c9cccf] dark:border-[#383a40] hover:border-[#8c9196] dark:hover:border-[#6b7280] bg-[#fafafa]/50 dark:bg-[#222428]/40 hover:bg-[#f7f7f8] dark:hover:bg-[#222428]/80"
                  )}
                >
                  <input {...getInputProps()} />
                  <div className="flex flex-col items-center gap-2.5">
                    <div className="size-10 rounded-full bg-white dark:bg-[#1a1b1e] shadow-xs border border-[#e1e3e5] dark:border-[#383a40] flex items-center justify-center text-[#616161] dark:text-[#9ca3af]">
                      <Upload className="size-5" />
                    </div>
                    <div>
                      <Button type="button" variant="outline" size="sm" className="h-7 text-[12px] font-medium border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#1a1b1e] text-[#303030] dark:text-[#f3f4f6] mb-1">
                        Add files
                      </Button>
                      <p className="text-[12px] text-[#616161] dark:text-[#9ca3af]">Accepts images, videos, or 3D models</p>
                    </div>
                  </div>
                </div>
              ) : null}

              {/* Media Previews Grid */}
              {allImages.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5 pt-2">
                  {allImages.map((item, idx) => {
                    const isVariantImg =
                      !basics.has_variants &&
                      !!direct.default_variant_image_src &&
                      item.src === direct.default_variant_image_src;
                    return (
                    <div
                      key={`${item.type}-${item.src}`}
                      className={cn(
                        "group relative aspect-square rounded-xl border overflow-hidden bg-muted/30 dark:bg-zinc-900/60 transition-all duration-200 shadow-xs hover:shadow-md",
                        idx === 0
                          ? "border-[#005bd3] ring-2 ring-[#005bd3]/20"
                          : "border-border/70 hover:border-border"
                      )}
                    >
                      <div className="w-full h-full p-2 flex items-center justify-center">
                        <img
                          src={item.src}
                          alt=""
                          className="w-full h-full object-contain rounded-lg transition-transform duration-200 group-hover:scale-105"
                        />
                      </div>
                      
                      {idx === 0 ? (
                        <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-black/75 dark:bg-black/90 backdrop-blur-xs text-white text-[10px] font-medium tracking-wide flex items-center gap-1 shadow-sm">
                          <Star className="size-2.5 fill-amber-400 text-amber-400" />
                          Cover
                        </span>
                      ) : null}

                      {/* Default-variant-image badge */}
                      {isVariantImg ? (
                        <span className="absolute top-2 right-2 px-2 py-0.5 rounded-md bg-[#005bd3]/90 backdrop-blur-xs text-white text-[10px] font-medium tracking-wide flex items-center gap-1 shadow-sm">
                          <ImageIcon className="size-2.5" />
                          Variant
                        </span>
                      ) : null}

                      {/* Hover Overlay Actions */}
                      <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 p-2 backdrop-blur-[1px]">
                        {/* Preview button */}
                        <button
                          type="button"
                          onClick={() => setPreviewIndex(idx)}
                          className="size-8 rounded-full bg-white/95 hover:bg-white text-[#1a1a1a] flex items-center justify-center shadow-md transition-transform hover:scale-110 active:scale-95"
                          title="Preview full screen"
                        >
                          <Eye className="size-3.5" />
                        </button>

                        {/* Set Cover button (if not already cover) */}
                        {idx !== 0 && (
                          <button
                            type="button"
                            onClick={() => setCoverImage(idx)}
                            className="size-8 rounded-full bg-white/95 hover:bg-white text-amber-600 flex items-center justify-center shadow-md transition-transform hover:scale-110 active:scale-95"
                            title="Make cover image"
                          >
                            <Star className="size-3.5" />
                          </button>
                        )}

                        {/* Set as default variant image (single / direct products) */}
                        {!basics.has_variants && !isVariantImg && (
                          <button
                            type="button"
                            onClick={() => setDefaultVariantImage(idx)}
                            className="size-8 rounded-full bg-white/95 hover:bg-white text-[#005bd3] flex items-center justify-center shadow-md transition-transform hover:scale-110 active:scale-95"
                            title="Set as default variant image"
                          >
                            <ImageIcon className="size-3.5" />
                          </button>
                        )}

                        {/* Remove default variant image */}
                        {isVariantImg && (
                          <button
                            type="button"
                            onClick={clearDefaultVariantImage}
                            className="size-8 rounded-full bg-white/95 hover:bg-white text-[#005bd3] flex items-center justify-center shadow-md transition-transform hover:scale-110 active:scale-95"
                            title="Remove default variant image"
                          >
                            <ImageOff className="size-3.5" />
                          </button>
                        )}

                        {/* Delete button */}
                        <button
                          type="button"
                          onClick={() => removeMediaItem(idx)}
                          className="size-8 rounded-full bg-white/95 hover:bg-red-50 text-red-600 flex items-center justify-center shadow-md transition-transform hover:scale-110 active:scale-95"
                          title="Delete image"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    </div>
                    );
                  })}
                </div>
              )}

              {/* Default variant image NOT among product images (e.g. Shopify variant image) */}
              {!basics.has_variants &&
                !!direct.default_variant_image_src &&
                !allImages.some((i) => i.src === direct.default_variant_image_src) && (
                <div className="pt-2">
                  <p className="text-[12px] font-medium text-[#616161] dark:text-[#9ca3af] mb-1.5">
                    Default variant image
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                    <div className="group relative aspect-square rounded-lg border border-[#005bd3] ring-2 ring-[#005bd3]/20 overflow-hidden bg-slate-50 shadow-xs">
                      <img src={direct.default_variant_image_src} alt="" className="w-full h-full object-cover" />
                      <span className="absolute top-1.5 right-1.5 px-2 py-0.5 rounded bg-[#005bd3]/90 backdrop-blur-xs text-white text-[10px] font-semibold tracking-wide flex items-center gap-1 shadow-sm">
                        <ImageIcon className="size-2.5" />
                        Variant
                      </span>
                      <div className="absolute inset-0 bg-black/55 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 p-2 backdrop-blur-[1px]">
                        <button
                          type="button"
                          onClick={clearDefaultVariantImage}
                          className="size-8 rounded-full bg-white/95 hover:bg-white text-[#005bd3] flex items-center justify-center shadow-md transition-transform hover:scale-110 active:scale-95"
                          title="Remove default variant image"
                        >
                          <ImageOff className="size-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* 3. CATEGORY TAXONOMY CARD */}
            <div className="bg-white dark:bg-[#1a1b1e] rounded-xl border border-[#dcdfe3] dark:border-[#2e3035] shadow-[0_1px_0_rgba(0,0,0,0.05)] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-[14px] font-semibold text-[#1a1a1a] dark:text-[#f3f4f6]">Category</h2>
                  <p className="text-[12px] text-[#616161] dark:text-[#9ca3af]">Determines product classification, taxation, and hierarchy in your ERP</p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setShowMainCategorySheet(true)}
                    className="h-7 px-2 text-[11px] font-medium border-[#c9cccf] dark:border-[#383a40] text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/30 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 rounded-md flex items-center gap-1 shadow-2xs"
                    title="Create new main category"
                  >
                    <Plus className="size-3" />
                    New Main
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setShowSubCategorySheet(true)}
                    className="h-7 px-2 text-[11px] font-medium border-[#c9cccf] dark:border-[#383a40] text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/30 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 rounded-md flex items-center gap-1 shadow-2xs"
                    title="Create new sub category"
                  >
                    <Plus className="size-3" />
                    New Sub
                  </Button>
                  <Button
                    type="button"
                    variant="link"
                    onClick={() => {
                      setTempMainCatId(basics.main_category_id || "");
                      setTempSubCatId(basics.sub_category_id || "");
                      setDrillDownMainId(basics.main_category_id || null);
                      setCategorySearchQuery("");
                      setCategoryModalOpen(true);
                    }}
                    className="h-auto p-0 text-[13px] text-[#005bd3] dark:text-[#4790fd] font-medium hover:underline ml-1"
                  >
                    {currentCategoryPath ? "Browse" : "Select category"}
                  </Button>
                </div>
              </div>

              {currentCategoryPath ? (
                <div className="p-3 bg-[#f7f7f8] dark:bg-[#222428] rounded-lg border border-[#e1e3e5] dark:border-[#2e3035] flex items-center justify-between gap-3 group">
                  <div className="flex items-center gap-2 text-[13px] text-[#303030] dark:text-[#f3f4f6] font-medium min-w-0 truncate">
                    <Box className="size-4 text-[#616161] dark:text-[#9ca3af] shrink-0" />
                    <span className="truncate">{currentCategoryPath}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge variant="secondary" className="text-[11px] font-normal bg-white dark:bg-[#1a1b1e] border border-[#c9cccf] dark:border-[#383a40] text-[#303030] dark:text-[#d1d5db]">
                      ERP Taxonomy
                    </Badge>
                    <button
                      type="button"
                      onClick={() => {
                        setB("main_category_id", "");
                        setB("sub_category_id", "");
                      }}
                      className="text-[#8c9196] dark:text-[#6b7280] hover:text-[#1a1a1a] dark:hover:text-[#f3f4f6] p-1 rounded hover:bg-slate-200 dark:hover:bg-[#2e3035] transition-colors"
                      title="Clear category"
                    >
                      <X className="size-3.5" />
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  onClick={() => {
                    setTempMainCatId(basics.main_category_id || "");
                    setTempSubCatId(basics.sub_category_id || "");
                    setDrillDownMainId(basics.main_category_id || null);
                    setCategorySearchQuery("");
                    setCategoryModalOpen(true);
                  }}
                  className="p-4 border-2 border-dashed border-[#c9cccf] dark:border-[#383a40] hover:border-[#8c9196] dark:hover:border-[#6b7280] rounded-lg cursor-pointer bg-[#fafafa]/50 dark:bg-[#222428]/50 text-center transition-colors hover:bg-slate-50 dark:hover:bg-[#25272c]"
                >
                  <p className="text-[13px] text-[#005bd3] dark:text-[#4790fd] font-medium">+ Choose a product category</p>
                  <p className="text-[11px] text-[#616161] dark:text-[#9ca3af] mt-0.5">Select Main Category and Sub Category</p>
                </div>
              )}
            </div>

            {/* 4. SINGLE PRODUCT PRICING & INVENTORY (Visible when has_variants is false) */}
            {!basics.has_variants && (
              <>
                {/* 4. PRICING CARD (4 ERP PRICING TIERS) */}
                <div className="bg-white dark:bg-[#1a1b1e] rounded-xl border border-[#dcdfe3] dark:border-[#2e3035] shadow-[0_1px_0_rgba(0,0,0,0.05)] p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-[14px] font-semibold text-[#1a1a1a] dark:text-[#f3f4f6]">Pricing</h2>
                        {isEditing && (
                          <span className="text-[10px] font-semibold text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 rounded-full border border-amber-200 dark:border-amber-800/60 inline-flex items-center gap-1">
                            <Lock className="size-2.5" /> Locked on Edit
                          </span>
                        )}
                      </div>
                      <p className="text-[12px] text-[#616161] dark:text-[#9ca3af]">Set up cost, retail, wholesale, and MRP price points</p>
                    </div>
                    {isEditing && (
                      <Button
                        type="button"
                        size="sm"
                        disabled={!canEditPrice}
                        onClick={() => {
                          setPriceRevisionVariantId(initialData?.variants?.[0]?.id || null);
                          setPriceRevisionOpen(true);
                        }}
                        className="h-8 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm gap-1.5"
                      >
                        <Tag className="size-3.5" />
                        Revise Price
                      </Button>
                    )}
                  </div>

                  {isEditing && (
                    <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-900 dark:text-amber-300 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Lock className="size-4 text-amber-600 dark:text-amber-400 shrink-0" />
                        <span>
                          Prices are locked on the edit page to maintain audit compliance and protect historical batches.
                        </span>
                      </div>
                      {canEditPrice ? (
                        <button
                          type="button"
                          onClick={() => {
                            setPriceRevisionVariantId(initialData?.variants?.[0]?.id || null);
                            setPriceRevisionOpen(true);
                          }}
                          className="font-bold underline hover:text-amber-700 dark:hover:text-amber-200 shrink-0 ml-2"
                        >
                          Open Price Revision
                        </button>
                      ) : (
                        <span className="text-[10px] text-slate-500 font-medium">Requires product:price_edit</span>
                      )}
                    </div>
                  )}
                  
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {/* Cost Price */}
                    {hasCostPermission && (
                      <div className="space-y-1.5">
                        <Label className="text-[13px] font-medium text-[#303030] dark:text-[#d1d5db]">Cost price</Label>
                        <div className="relative">
                          <span className="absolute left-2.5 top-2.5 text-[12.5px] font-medium text-[#616161] dark:text-[#9ca3af] select-none pointer-events-none">{currencySymbol}</span>
                          <Input
                            disabled={isEditing}
                            className={cn(
                              "h-9 pl-8 rounded-lg border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#222428] text-[#1a1a1a] dark:text-[#f3f4f6] focus-visible:border-[#005bd3] dark:focus-visible:border-[#4790fd]",
                              isEditing && "opacity-75 cursor-not-allowed bg-[#f6f6f7] dark:bg-[#1a1b1e]"
                            )}
                            type="number"
                            step="0.01"
                            placeholder="0.00"
                            value={direct.cost_price}
                            onChange={(e) => handleDirectCostChange(e.target.value)}
                          />
                        </div>
                        <p className="text-[11px] text-[#616161] dark:text-[#9ca3af]">Acquisition / production cost</p>
                      </div>
                    )}

                    {/* Retail Price with Warning */}
                    <div className="space-y-1.5">
                      {(() => {
                        const costNum = parseFloat(direct.cost_price) || 0;
                        const priceNum = parseFloat(direct.price) || 0;
                        const isPriceWarning = hasCostPermission && direct.cost_price !== "" && direct.price !== "" && priceNum < costNum;

                        return (
                          <>
                            <div className="flex items-center justify-between">
                              <Label className={cn("text-[13px] font-medium", isPriceWarning ? "text-amber-600 dark:text-amber-400" : "text-[#303030] dark:text-[#d1d5db]")}>
                                Retail price
                              </Label>
                            </div>
                            <div className="relative">
                              <span className={cn("absolute left-2.5 top-2.5 text-[12.5px] select-none pointer-events-none", isPriceWarning ? "text-amber-600 dark:text-amber-400 font-bold" : "text-[#616161] dark:text-[#9ca3af] font-medium")}>{currencySymbol}</span>
                              <Input
                                disabled={isEditing}
                                className={cn(
                                  "h-9 pl-8 rounded-lg bg-white dark:bg-[#222428] font-semibold transition-colors",
                                  isEditing && "opacity-75 cursor-not-allowed bg-[#f6f6f7] dark:bg-[#1a1b1e]",
                                  isPriceWarning
                                    ? "border-amber-500/80 dark:border-amber-500/60 text-amber-700 dark:text-amber-300 bg-amber-50/20 dark:bg-amber-950/20 focus-visible:border-amber-600 dark:focus-visible:border-amber-400"
                                    : "border-[#c9cccf] dark:border-[#383a40] text-[#1a1a1a] dark:text-[#f3f4f6] focus-visible:border-[#005bd3] dark:focus-visible:border-[#4790fd]"
                                )}
                                type="number"
                                step="0.01"
                                placeholder="0.00"
                                value={direct.price}
                                onChange={(e) => handleDirectPriceChange(e.target.value)}
                              />
                            </div>
                            {isPriceWarning ? (
                              <p className="text-[11px] font-medium text-amber-600 dark:text-amber-400 flex items-center gap-1 leading-tight">
                                <AlertCircle className="size-3 shrink-0" />
                                Warning: Lower than cost price ({costNum.toFixed(2)})
                              </p>
                            ) : (
                              <p className="text-[11px] text-[#616161] dark:text-[#9ca3af]">Customer selling price</p>
                            )}
                          </>
                        );
                      })()}
                    </div>

                    {/* Margin % (Editable Input that auto-calculates selling price) */}
                    {hasCostPermission && (
                      <div className="space-y-1.5">
                        <Label className="text-[13px] font-medium text-[#303030] dark:text-[#d1d5db]">Margin (%)</Label>
                        <div className="relative">
                          <Input
                            disabled={isEditing}
                            className={cn(
                              "h-9 pr-7 rounded-lg border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#222428] text-emerald-700 dark:text-emerald-400 font-medium focus-visible:border-[#005bd3] dark:focus-visible:border-[#4790fd]",
                              isEditing && "opacity-75 cursor-not-allowed bg-[#f6f6f7] dark:bg-[#1a1b1e]"
                            )}
                            type="number"
                            step="0.01"
                            placeholder="0.00"
                            value={direct.margin}
                            onChange={(e) => handleDirectMarginChange(e.target.value)}
                          />
                          <span className="absolute right-3 top-2.5 text-[12.5px] text-emerald-600 dark:text-emerald-400 font-semibold select-none pointer-events-none">%</span>
                        </div>
                        <p className="text-[11px] text-[#616161] dark:text-[#9ca3af]">Auto-adjusts selling price</p>
                      </div>
                    )}

                    {/* Wholesale Price (Hidden for Restaurant) */}
                    {!isRestaurant ? (
                      <div className="space-y-1.5">
                        <Label className="text-[13px] font-medium text-[#303030] dark:text-[#d1d5db]">Wholesale price</Label>
                        <div className="relative">
                          <span className="absolute left-2.5 top-2.5 text-[12.5px] font-medium text-[#616161] dark:text-[#9ca3af] select-none pointer-events-none">{currencySymbol}</span>
                          <Input
                            disabled={isEditing}
                            className={cn(
                              "h-9 pl-8 rounded-lg border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#222428] text-[#1a1a1a] dark:text-[#f3f4f6] focus-visible:border-[#005bd3] dark:focus-visible:border-[#4790fd]",
                              isEditing && "opacity-75 cursor-not-allowed bg-[#f6f6f7] dark:bg-[#1a1b1e]"
                            )}
                            type="number"
                            step="0.01"
                            placeholder="0.00"
                            value={direct.wholesale_price}
                            onChange={(e) => setD("wholesale_price", e.target.value)}
                          />
                        </div>
                        <p className="text-[11px] text-[#616161] dark:text-[#9ca3af]">Bulk order tier</p>
                      </div>
                    ) : (
                      /* MRP Price in place when restaurant */
                      <div className="space-y-1.5">
                        <Label className="text-[13px] font-medium text-[#303030] dark:text-[#d1d5db]">MRP price</Label>
                        <div className="relative">
                          <span className="absolute left-2.5 top-2.5 text-[12.5px] font-medium text-[#616161] dark:text-[#9ca3af] select-none pointer-events-none">{currencySymbol}</span>
                          <Input
                            disabled={isEditing}
                            className={cn(
                              "h-9 pl-8 rounded-lg border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#222428] text-[#1a1a1a] dark:text-[#f3f4f6] focus-visible:border-[#005bd3] dark:focus-visible:border-[#4790fd]",
                              isEditing && "opacity-75 cursor-not-allowed bg-[#f6f6f7] dark:bg-[#1a1b1e]"
                            )}
                            type="number"
                            step="0.01"
                            placeholder="0.00"
                            value={direct.mrp_price}
                            onChange={(e) => setD("mrp_price", e.target.value)}
                          />
                        </div>
                        <p className="text-[11px] text-[#616161] dark:text-[#9ca3af]">Maximum retail price</p>
                      </div>
                    )}
                  </div>

                  {/* MRP Price for non-restaurant */}
                  {!isRestaurant && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                      <div className="space-y-1.5">
                        <Label className="text-[13px] font-medium text-[#303030] dark:text-[#d1d5db]">MRP price</Label>
                        <div className="relative">
                          <span className="absolute left-2.5 top-2.5 text-[12.5px] font-medium text-[#616161] dark:text-[#9ca3af] select-none pointer-events-none">{currencySymbol}</span>
                          <Input
                            disabled={isEditing}
                            className={cn(
                              "h-9 pl-8 rounded-lg border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#222428] text-[#1a1a1a] dark:text-[#f3f4f6] focus-visible:border-[#005bd3] dark:focus-visible:border-[#4790fd]",
                              isEditing && "opacity-75 cursor-not-allowed bg-[#f6f6f7] dark:bg-[#1a1b1e]"
                            )}
                            type="number"
                            step="0.01"
                            placeholder="0.00"
                            value={direct.mrp_price}
                            onChange={(e) => setD("mrp_price", e.target.value)}
                          />
                        </div>
                        <p className="text-[11px] text-[#616161] dark:text-[#9ca3af]">Maximum retail price</p>
                      </div>

                      <div className="space-y-1.5">
                        <Label className="text-[13px] font-medium text-[#303030] dark:text-[#d1d5db]">Profit</Label>
                        <div className="h-9 px-3 rounded-lg border border-[#e1e3e5] dark:border-[#2e3035] bg-[#f7f7f8] dark:bg-[#222428] flex items-center text-[13px] text-[#303030] dark:text-[#f3f4f6] font-medium">
                          {currencySymbol}&nbsp;
                          {Math.max(0, (Number(direct.price) || 0) - (Number(direct.cost_price) || 0)).toFixed(2)}
                        </div>
                        <p className="text-[11px] text-[#616161] dark:text-[#9ca3af]">Net estimated profit per unit</p>
                      </div>
                    </div>
                  )}

                </div>

                {/* 5. INVENTORY CARD */}
                <div className="bg-white dark:bg-[#1a1b1e] rounded-xl border border-[#dcdfe3] dark:border-[#2e3035] shadow-[0_1px_0_rgba(0,0,0,0.05)] p-5 space-y-4">
                  <h2 className="text-[14px] font-semibold text-[#1a1a1a] dark:text-[#f3f4f6]">Inventory</h2>
                  
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="track-quantity-check"
                      checked={basics.track_inventory}
                      onChange={(e) => setB("track_inventory", e.target.checked)}
                      className="size-4 rounded border-[#c9cccf] dark:border-[#383a40] text-[#005bd3] focus:ring-[#005bd3] cursor-pointer transition-all"
                    />
                    <label htmlFor="track-quantity-check" className="text-[13px] font-medium text-[#303030] dark:text-[#d1d5db] cursor-pointer select-none">
                      Track quantity
                    </label>
                  </div>

                  {/* Smooth animated accordion drawer for track quantity fields */}
                  <div
                    className={cn(
                      "grid transition-all duration-300 ease-in-out overflow-hidden",
                      basics.track_inventory
                        ? "grid-rows-[1fr] opacity-100 pt-1"
                        : "grid-rows-[0fr] opacity-0 pointer-events-none"
                    )}
                  >
                    <div className="min-h-0 overflow-hidden">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-1">
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between">
                            <Label className="text-[13px] font-medium text-[#303030] dark:text-[#d1d5db]">Available Quantity</Label>
                            {isEditing && (
                              <span className="text-[10px] font-semibold text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 px-1.5 py-0.5 rounded border border-amber-200 dark:border-amber-800/60">
                                Locked in Edit Mode
                              </span>
                            )}
                          </div>
                          <Input
                            type="number"
                            disabled={isEditing}
                            className={cn(
                              "h-9 rounded-lg border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#222428] text-[#1a1a1a] dark:text-[#f3f4f6] transition-colors",
                              isEditing && "opacity-75 cursor-not-allowed bg-[#f6f6f7] dark:bg-[#1a1b1e]"
                            )}
                            value={direct.stock_quantity}
                            onChange={(e) => setD("stock_quantity", e.target.value)}
                          />
                          {isEditing && (
                            <p className="text-[11px] text-[#616161] dark:text-[#9ca3af]">
                              Initial stock is locked. Want to adjust item stock?{" "}
                              <Link
                                href={`/purchase/grn/direct?product=${initialData?.barcode || initialData?.code || initialData?.id || ""}`}
                                className="text-[#005bd3] dark:text-[#4790fd] font-medium hover:underline inline-flex items-center gap-0.5"
                                target="_blank"
                              >
                                Go to GRN <ExternalLink className="size-2.5 inline" />
                              </Link>
                            </p>
                          )}
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-[13px] font-medium text-[#303030] dark:text-[#d1d5db]">Low Stock Threshold</Label>
                          <Input
                            type="number"
                            placeholder="10"
                            className="h-9 rounded-lg border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#222428] text-[#1a1a1a] dark:text-[#f3f4f6] transition-colors"
                            value={direct.low_stock_threshold}
                            onChange={(e) => setD("low_stock_threshold", e.target.value)}
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  <hr className="border-[#f1f2f4] dark:border-[#2e3035]" />

                  {/* Serial / IMEI tracking (phones & electronics) */}
                  {capabilities?.features?.serial_tracking && (
                  <>
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="track-serials-check"
                      checked={basics.track_serials}
                      onChange={(e) => setB("track_serials", e.target.checked)}
                      className="size-4 rounded border-[#c9cccf] dark:border-[#383a40] text-[#005bd3] focus:ring-[#005bd3] cursor-pointer transition-all"
                    />
                    <label htmlFor="track-serials-check" className="text-[13px] font-medium text-[#303030] dark:text-[#d1d5db] cursor-pointer select-none">
                      Track Serial / IMEI numbers
                    </label>
                  </div>
                  <p className="text-[11px] text-[#616161] dark:text-[#9ca3af] -mt-2">
                    Every unit is tracked by its own IMEI/serial — required for GRN intake, POS sales and warranty claims.
                  </p>

                  {/* Smooth animated accordion drawer for serial warranty fields */}
                  <div
                    className={cn(
                      "grid transition-all duration-300 ease-in-out overflow-hidden",
                      basics.track_serials
                        ? "grid-rows-[1fr] opacity-100 pt-1"
                        : "grid-rows-[0fr] opacity-0 pointer-events-none"
                    )}
                  >
                    <div className="min-h-0 overflow-hidden">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-1">
                        <div className="space-y-1.5">
                          <Label className="text-[13px] font-medium text-[#303030] dark:text-[#d1d5db]">Default Warranty (Months)</Label>
                          <Input
                            type="number"
                            min="0"
                            placeholder="12"
                            className="h-9 rounded-lg border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#222428] text-[#1a1a1a] dark:text-[#f3f4f6] transition-colors"
                            value={basics.default_warranty_months}
                            onChange={(e) => setB("default_warranty_months", e.target.value)}
                          />
                          <p className="text-[11px] text-[#616161] dark:text-[#9ca3af]">
                            Warranty given to the customer per unit — stamped when the unit is sold.
                          </p>
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-[13px] font-medium text-[#303030] dark:text-[#d1d5db]">Warranty Type</Label>
                          <select
                            className="h-9 w-full rounded-lg border border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#222428] px-3 text-[13px] text-[#1a1a1a] dark:text-[#f3f4f6] transition-colors cursor-pointer"
                            value={basics.default_warranty_type}
                            onChange={(e) => setB("default_warranty_type", e.target.value)}
                            disabled={warrantyTypesLoading || !activeWarrantyTypes.length}
                          >
                            {warrantyTypesLoading && <option value={basics.default_warranty_type}>Loading types...</option>}
                            {!warrantyTypesLoading && !activeWarrantyTypes.length && <option value={basics.default_warranty_type}>No active types</option>}
                            {!warrantyTypesLoading && !activeWarrantyTypes.some((type) => type.code === basics.default_warranty_type) &&
                              <option value={basics.default_warranty_type}>{warrantyTypeLabel(basics.default_warranty_type)} (inactive — select another)</option>}
                            {activeWarrantyTypes.map((type) => <option key={type.id} value={type.code}>{type.label}</option>)}
                          </select>
                          {hasPermission("product:edit") && (
                            <div className="flex items-center gap-3">
                              <Link href="/warranty-types" target="_blank" rel="noopener noreferrer" className="text-xs text-emerald-700 hover:underline">
                                Manage warranty types
                              </Link>
                              <button type="button" className="text-xs text-muted-foreground hover:underline" onClick={loadWarrantyTypes}>
                                Refresh choices
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Initial stock serials for direct (non-variant) products */}
                      {!basics.has_variants && basics.track_inventory && (
                        <div className="space-y-1.5 mt-1">
                          <div className="flex items-center justify-between">
                            <Label className="text-[13px] font-medium text-[#303030] dark:text-[#d1d5db]">
                              Initial stock IMEI / Serial numbers
                            </Label>
                            {isEditing && (
                              <span className="text-[10px] font-semibold text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 px-1.5 py-0.5 rounded border border-amber-200 dark:border-amber-800/60">
                                Locked in Edit Mode
                              </span>
                            )}
                          </div>
                          <textarea
                            rows={3}
                            disabled={isEditing}
                            placeholder={"356938035643809\n356938035643810\n(one per physical unit — must match Available Quantity)"}
                            className={cn(
                              "w-full rounded-lg border border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#222428] px-3 py-2 text-[12px] font-mono text-[#1a1a1a] dark:text-[#f3f4f6] outline-none transition-colors focus:border-[#005bd3] dark:focus:border-[#4790fd] focus:ring-1 focus:ring-[#005bd3]",
                              isEditing && "opacity-75 cursor-not-allowed bg-[#f6f6f7] dark:bg-[#1a1b1e]"
                            )}
                            value={direct.serials}
                            onChange={(e) => setD("serials", e.target.value)}
                          />
                          {(() => {
                            const qty = parseInt(parseFloat(direct.stock_quantity || "0"), 10) || 0;
                            if (qty <= 0) return null;
                            const count = (direct.serials || "").split(/\r?\n|,/).map((s) => s.trim()).filter(Boolean).length;
                            return (
                              <p className={cn("text-[11px] font-semibold", count === qty ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400")}>
                                {count} of {qty} identifiers entered{count === qty ? " — ready." : " — must match the Available Quantity exactly."}
                              </p>
                            );
                          })()}
                        </div>
                      )}
                    </div>
                  </div>
                  </>
                  )}

                  <hr className="border-[#f1f2f4] dark:border-[#2e3035]" />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <Label className="text-[13px] font-medium text-[#303030] dark:text-[#d1d5db]">SKU (Stock Keeping Unit)</Label>
                        <button
                          type="button"
                          onClick={handleGenerateDirectSku}
                          className="text-[11px] font-medium text-[#005bd3] dark:text-[#4790fd] hover:underline flex items-center gap-1"
                        >
                          <Wand2 className="size-3" /> Generate
                        </button>
                      </div>
                      <div className="relative">
                        <Input
                          className="h-9 pr-8 font-mono text-[12.5px] rounded-lg border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#222428] text-[#1a1a1a] dark:text-[#f3f4f6]"
                          placeholder="e.g. SKU-1001"
                          value={direct.sku}
                          onChange={(e) => setD("sku", e.target.value)}
                        />
                        <button
                          type="button"
                          onClick={handleGenerateDirectSku}
                          title="Generate SKU"
                          className="absolute right-2 top-2 p-1 text-[#616161] hover:text-[#005bd3] dark:text-[#9ca3af] dark:hover:text-[#4790fd] rounded transition-colors"
                        >
                          <RefreshCw className="size-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <Label className="text-[13px] font-medium text-[#303030] dark:text-[#d1d5db]">Barcode (ISBN, UPC, GTIN)</Label>
                        <button
                          type="button"
                          onClick={handleGenerateDirectBarcode}
                          className="text-[11px] font-medium text-[#005bd3] dark:text-[#4790fd] hover:underline flex items-center gap-1"
                        >
                          <Wand2 className="size-3" /> Generate
                        </button>
                      </div>
                      <div className="relative">
                        <Input
                          className="h-9 pr-8 font-mono text-[12.5px] rounded-lg border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#222428] text-[#1a1a1a] dark:text-[#f3f4f6]"
                          placeholder="Scan or generate EAN-13..."
                          value={direct.barcode}
                          onChange={(e) => setD("barcode", e.target.value)}
                        />
                        <button
                          type="button"
                          onClick={handleGenerateDirectBarcode}
                          title="Generate EAN-13 Barcode"
                          className="absolute right-2 top-2 p-1 text-[#616161] hover:text-[#005bd3] dark:text-[#9ca3af] dark:hover:text-[#4790fd] rounded transition-colors"
                        >
                          <RefreshCw className="size-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <Label className="text-[13px] font-medium text-[#303030] dark:text-[#d1d5db]">Batch Number</Label>
                        {isEditing && (
                          <span className="text-[10px] font-medium text-[#616161] dark:text-[#9ca3af]">Locked in Edit</span>
                        )}
                      </div>
                      <Input
                        disabled={isEditing}
                        className={cn(
                          "h-9 font-mono rounded-lg border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#222428] text-[#1a1a1a] dark:text-[#f3f4f6]",
                          isEditing && "opacity-75 cursor-not-allowed bg-[#f6f6f7] dark:bg-[#1a1b1e]"
                        )}
                        placeholder="BT-AUTO-GEN"
                        value={direct.batch_number}
                        onChange={(e) => setD("batch_number", e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <Label className="text-[13px] font-medium text-[#303030] dark:text-[#d1d5db]">Expiry Date</Label>
                        {isEditing && (
                          <span className="text-[10px] font-medium text-[#616161] dark:text-[#9ca3af]">Locked in Edit</span>
                        )}
                      </div>
                      <Input
                        type="date"
                        disabled={isEditing}
                        className={cn(
                          "h-9 rounded-lg border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#222428] text-[#1a1a1a] dark:text-[#f3f4f6]",
                          isEditing && "opacity-75 cursor-not-allowed bg-[#f6f6f7] dark:bg-[#1a1b1e]"
                        )}
                        value={direct.expiry_date}
                        onChange={(e) => setD("expiry_date", e.target.value)}
                      />
                    </div>
                  </div>
                </div>

                {/* 6. VARIANTS TOGGLE CARD */}
                <div className="bg-white dark:bg-[#1a1b1e] rounded-xl border border-[#dcdfe3] dark:border-[#2e3035] shadow-[0_1px_0_rgba(0,0,0,0.05)] p-5">
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      id="enable-variants-toggle"
                      checked={basics.has_variants}
                      onChange={(e) => {
                        setB("has_variants", e.target.checked);
                        if (e.target.checked && attrs.length === 0) {
                          addOptionBlock();
                        }
                      }}
                      className="size-4 mt-0.5 rounded border-[#c9cccf] dark:border-[#383a40] text-[#005bd3] focus:ring-[#005bd3] cursor-pointer"
                    />
                    <div>
                      <label htmlFor="enable-variants-toggle" className="text-[13px] font-semibold text-[#1a1a1a] dark:text-[#f3f4f6] cursor-pointer select-none">
                        This product has options, like size or color
                      </label>
                      <p className="text-[12px] text-[#616161] dark:text-[#9ca3af] mt-0.5">
                        Enable to create multi-variant options with independent Cost, Retail, Wholesale, and MRP pricing.
                      </p>
                    </div>
                  </div>
                </div>
              </>
            )}

          </div>

          {/* ════════════════ RIGHT SIDEBAR COLUMN ════════════════ */}
          <div className="space-y-6">
            
            {/* 1. STATUS CARD */}
            <div className="bg-white dark:bg-[#1a1b1e] rounded-xl border border-[#dcdfe3] dark:border-[#2e3035] shadow-[0_1px_0_rgba(0,0,0,0.05)] p-5 space-y-3">
              <h2 className="text-[14px] font-semibold text-[#1a1a1a] dark:text-[#f3f4f6]">Status</h2>
              <div className="relative">
                <select
                  className="w-full h-9 pl-3 pr-8 rounded-lg border border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#222428] text-[13px] font-medium text-[#303030] dark:text-[#f3f4f6] hover:border-[#8c9196] dark:hover:border-[#6b7280] focus:border-[#005bd3] dark:focus:border-[#4790fd] appearance-none cursor-pointer outline-none transition-colors"
                  value={basics.status}
                  onChange={(e) => setB("status", e.target.value)}
                >
                  <option value="active">Active</option>
                  <option value="draft">Draft</option>
                </select>
                <ChevronsUpDown className="absolute right-2.5 top-2.5 size-4 text-[#616161] dark:text-[#9ca3af] pointer-events-none" />
              </div>
              <p className="text-[12px] text-[#616161] dark:text-[#9ca3af]">
                {basics.status === "active"
                  ? "This product will be published to all selected sales channels."
                  : "This product is hidden and will not be visible to customers."}
              </p>
            </div>

            {/* 2. PRODUCT ORGANIZATION CARD */}
            <div className="bg-white dark:bg-[#1a1b1e] rounded-xl border border-[#dcdfe3] dark:border-[#2e3035] shadow-[0_1px_0_rgba(0,0,0,0.05)] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-[14px] font-semibold text-[#1a1a1a] dark:text-[#f3f4f6]">Product organization</h2>
                <Badge variant="outline" className="text-[11px] font-mono text-[#616161] dark:text-[#9ca3af] bg-[#f7f7f8] dark:bg-[#222428] border-[#c9cccf] dark:border-[#383a40]">
                  {basics.code || "PRD-0000001"}
                </Badge>
              </div>

              {/* Brand */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label className="text-[13px] font-medium text-[#303030] dark:text-[#d1d5db]">Brand</Label>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowBrandSheet(true)}
                    className="h-5 px-1.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 rounded flex items-center gap-1 transition-colors"
                    title="Create new brand"
                  >
                    <Plus className="size-3" />
                    New
                  </Button>
                </div>
                <ShopifySearchableSelect
                  value={basics.brand_id}
                  onChange={(val) => setB("brand_id", val)}
                  options={availableBrands}
                  placeholder="Select brand..."
                  searchPlaceholder="Search brands..."
                />
              </div>

              {/* Manufacturing & Restaurant: Product Type Selection */}
              {showManufacturingOrRestaurant && (
                <div className="space-y-2 pt-1 border-t border-[#f1f2f4] dark:border-[#2e3035]">
                  <Label className="text-[13px] font-medium text-[#303030] dark:text-[#d1d5db]">
                    Product Type
                  </Label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {["Finished Good", "Raw Material", "Semi-Finished", "Service"].map((type) => {
                      const isSelected = basics.product_type === type;
                      return (
                        <button
                          key={type}
                          type="button"
                          onClick={() => handleProductTypeChange(type)}
                          className={cn(
                            "h-8 px-2.5 rounded-lg text-[11.5px] font-medium border text-center transition-all",
                            isSelected
                              ? "bg-[#1a1a1a] dark:bg-white text-white dark:text-[#1a1a1a] border-transparent shadow-xs"
                              : "bg-white dark:bg-[#222428] border-[#c9cccf] dark:border-[#383a40] text-[#303030] dark:text-[#f3f4f6] hover:bg-[#f7f7f8] dark:hover:bg-[#2a2c32]"
                          )}
                        >
                          {type}
                        </button>
                      );
                    })}
                  </div>

                  {/* Production Status for Finished Goods */}
                  {basics.product_type === "Finished Good" && (
                    <div className="p-3 mt-2 rounded-lg border border-[#e1e3e5] dark:border-[#2e3035] bg-[#fafafa] dark:bg-[#222428]/60 flex items-center justify-between gap-2">
                      <div>
                        <p className="text-[12.5px] font-semibold text-[#1a1a1a] dark:text-[#f3f4f6]">Can be Manufactured</p>
                        <p className="text-[11px] text-[#616161] dark:text-[#9ca3af]">Enable internal production / BOM assembly</p>
                      </div>
                      <input
                        type="checkbox"
                        checked={basics.can_be_manufactured}
                        onChange={(e) => setB("can_be_manufactured", e.target.checked)}
                        className="size-4 rounded border-[#c9cccf] dark:border-[#383a40] text-[#005bd3] cursor-pointer"
                      />
                    </div>
                  )}
                </div>
              )}

              {/* Unit of measure */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label className="text-[13px] font-medium text-[#303030] dark:text-[#d1d5db]">Unit of measure</Label>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowUnitDialog(true)}
                    className="h-5 px-1.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 rounded flex items-center gap-1 transition-colors"
                    title="Create new base unit"
                  >
                    <Plus className="size-3" />
                    New
                  </Button>
                </div>
                <ShopifySearchableSelect
                  value={basics.unit_id}
                  onChange={(val) => setB("unit_id", val)}
                  options={availableUnits}
                  placeholder="Select unit..."
                  searchPlaceholder="Search units..."
                  clearable={false}
                />
              </div>

              {/* Measurement dimension (hidden for restaurants) */}
              {!isRestaurant && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label className="text-[13px] font-medium text-[#303030] dark:text-[#d1d5db]">Measurement</Label>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowMeasurementDialog(true)}
                      className="h-5 px-1.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 rounded flex items-center gap-1 transition-colors"
                      title="Create new measurement unit"
                    >
                      <Plus className="size-3" />
                      New
                    </Button>
                  </div>
                  <ShopifySearchableSelect
                    value={basics.measurement_id}
                    onChange={(val) => setB("measurement_id", val)}
                    options={availableMeasurements}
                    placeholder="Select measurement (Optional)..."
                    searchPlaceholder="Search measurements..."
                  />
                </div>
              )}

              {/* Container / Packaging (hidden for restaurants) */}
              {!isRestaurant && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label className="text-[13px] font-medium text-[#303030] dark:text-[#d1d5db]">Container / Packaging</Label>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowContainerDialog(true)}
                      className="h-5 px-1.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 rounded flex items-center gap-1 transition-colors"
                      title="Create new container / packaging type"
                    >
                      <Plus className="size-3" />
                      New
                    </Button>
                  </div>
                  <ShopifySearchableSelect
                    value={basics.container_id}
                    onChange={(val) => setB("container_id", val)}
                    options={availableContainers}
                    placeholder="Select container (Optional)..."
                    searchPlaceholder="Search containers..."
                  />
                </div>
              )}

              {/* Main Supplier (hidden for restaurants & manufacturing finished goods) */}
              {!(isManufacturing && basics.product_type === "Finished Good") && !isRestaurant && (
                <div className="space-y-1.5">
                  <Label className="text-[13px] font-medium text-[#303030] dark:text-[#d1d5db]">Main Supplier</Label>
                  <ShopifySearchableSelect
                    value={basics.supplier_id}
                    onChange={(val) => setB("supplier_id", val)}
                    options={availableSuppliers}
                    placeholder="Select supplier..."
                    searchPlaceholder="Search suppliers..."
                  />
                </div>
              )}

            </div>

            {/* 3. MODIFIER GROUPS CARD (Restaurant / Cafe / Food Customizations only) */}
            {isRestaurant && (
              <div className="bg-white dark:bg-[#1a1b1e] rounded-xl border border-[#dcdfe3] dark:border-[#2e3035] shadow-[0_1px_0_rgba(0,0,0,0.05)] p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-[14px] font-semibold text-[#1a1a1a] dark:text-[#f3f4f6]">
                      Item Modifiers &amp; Add-ons
                    </h2>
                    <p className="text-[12px] text-[#616161] dark:text-[#9ca3af]">
                      Attach customization groups with extra pricing for POS orders
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowModifierDialog(true)}
                    className="h-6 px-2 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 rounded flex items-center gap-1"
                  >
                    <Plus className="size-3" />
                    New Group
                  </Button>
                </div>

                {options.modifierGroups && options.modifierGroups.length > 0 ? (
                  <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                    {options.modifierGroups.map((group) => {
                      const isChecked = (basics.modifier_group_ids || []).includes(group.id);
                      const optCount = group.modifiers?.length || 0;
                      return (
                        <label
                          key={group.id}
                          className={cn(
                            "flex items-start gap-3 p-3 rounded-lg border transition-all cursor-pointer select-none",
                            isChecked
                              ? "border-emerald-600 bg-emerald-50/40 dark:bg-emerald-950/20 dark:border-emerald-600"
                              : "border-[#e1e3e5] dark:border-[#2e3035] hover:border-[#8c9196] bg-[#fafbfb] dark:bg-[#202226]"
                          )}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={(e) => {
                              const cur = basics.modifier_group_ids || [];
                              if (e.target.checked) {
                                setB("modifier_group_ids", [...cur, group.id]);
                              } else {
                                setB("modifier_group_ids", cur.filter((id) => id !== group.id));
                              }
                            }}
                            className="size-4 mt-0.5 rounded border-[#c9cccf] dark:border-[#383a40] text-emerald-600 focus:ring-emerald-600"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-[13px] font-semibold text-[#1a1a1a] dark:text-[#f3f4f6] truncate">
                                {group.name}
                              </span>
                              <Badge
                                variant="outline"
                                className="text-[10px] px-1.5 py-0 border-[#c9cccf] dark:border-[#383a40] font-normal"
                              >
                                {optCount} options
                              </Badge>
                            </div>
                            {group.modifiers && group.modifiers.length > 0 && (
                              <p className="text-[11px] text-[#616161] dark:text-[#9ca3af] truncate mt-0.5">
                                {group.modifiers.map((m) => `${m.name} (+${currencySymbol}${m.price})`).join(", ")}
                              </p>
                            )}
                          </div>
                        </label>
                      );
                    })}
                  </div>
                ) : (
                  <div className="p-4 rounded-lg border border-dashed border-[#c9cccf] dark:border-[#383a40] text-center bg-[#fafafa] dark:bg-[#202226]">
                    <p className="text-[12px] text-[#616161] dark:text-[#9ca3af]">
                      No modifier groups created yet.
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setShowModifierDialog(true)}
                      className="mt-2 text-xs font-semibold h-7 gap-1"
                    >
                      <Plus className="size-3" />
                      Create Your First Modifier Group
                    </Button>
                  </div>
                )}
              </div>
            )}

          </div>
        </div>

        {/* ── FULL WIDTH VARIANTS MATRIX & OPTIONS BUILDER (Smooth animated accordion) ── */}
        <div
          className={cn(
            "grid transition-all duration-500 ease-in-out overflow-hidden w-full",
            basics.has_variants
              ? "grid-rows-[1fr] opacity-100 mt-6"
              : "grid-rows-[0fr] opacity-0 pointer-events-none mt-0"
          )}
        >
          <div className="min-h-0 overflow-hidden w-full">
            <div className="w-full bg-white dark:bg-[#1a1b1e] rounded-xl border border-[#dcdfe3] dark:border-[#2e3035] shadow-[0_1px_0_rgba(0,0,0,0.05)] overflow-hidden">
              
              {/* Header with checkbox */}
            <div className="p-5 border-b border-[#e1e3e5] dark:border-[#2e3035]">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-[14px] font-semibold text-[#1a1a1a] dark:text-[#f3f4f6]">Variants</h2>
                  <p className="text-[12px] text-[#616161] dark:text-[#9ca3af]">Add options like size or color to manage multi-variant pricing and inventory.</p>
                </div>
                <Badge variant="outline" className="text-[11px] font-medium text-[#303030] dark:text-[#d1d5db] bg-[#f7f7f8] dark:bg-[#222428] border-[#c9cccf] dark:border-[#383a40]">
                  {rows.length} variants
                </Badge>
              </div>

              <div className="flex items-center gap-2.5 mt-3 pt-3 border-t border-[#f1f2f4] dark:border-[#2e3035]">
                <input
                  type="checkbox"
                  id="has-variants-check"
                  checked={basics.has_variants}
                  onChange={(e) => {
                    setB("has_variants", e.target.checked);
                    if (e.target.checked && attrs.length === 0) {
                      addOptionBlock();
                    }
                  }}
                  className="size-4 rounded border-[#c9cccf] dark:border-[#383a40] text-[#005bd3] focus:ring-[#005bd3] cursor-pointer"
                />
                <label htmlFor="has-variants-check" className="text-[13px] font-medium text-[#303030] dark:text-[#d1d5db] cursor-pointer select-none">
                  This product has options, like size or color
                </label>
              </div>
            </div>

            {/* Variant Content Body */}
            <div className="p-5 space-y-6">
              
              {/* Option Blocks List */}
              <div className="space-y-3">
                {attrs.length === 0 ? (
                  <div className="py-2">
                    <button
                      type="button"
                      onClick={addOptionBlock}
                      className="text-[13px] font-medium text-[#005bd3] dark:text-[#4790fd] hover:underline flex items-center gap-1.5"
                    >
                      <Plus className="size-4" /> Add options like size or color
                    </button>
                  </div>
                ) : (
                  attrs.map((attr) => {
                    const isEditing = editingOptionKey === attr.key;

                    if (isEditing) {
                      return (
                        <div
                          key={attr.key}
                          className="p-4 rounded-xl border border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#222428] shadow-xs space-y-4"
                        >
                          {/* Top Row: Option name & Delete option */}
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex-1 max-w-sm space-y-1.5">
                              <Label className="text-[13px] font-medium text-[#303030] dark:text-[#d1d5db]">Option name</Label>
                              <Input
                                className="h-9 text-[13px] bg-white dark:bg-[#1a1b1e] border-[#8c9196] dark:border-[#383a40] text-[#1a1a1a] dark:text-[#f3f4f6] focus-visible:border-[#005bd3] dark:focus-visible:border-[#4790fd] focus-visible:ring-1 focus-visible:ring-[#005bd3]"
                                value={attr.name}
                                onChange={(e) => renameAttr(attr.key, e.target.value)}
                                placeholder="Size, Color, Material..."
                                autoFocus
                              />
                            </div>

                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => removeOptionBlock(attr.key)}
                              className="h-8 px-2.5 text-[#616161] dark:text-[#9ca3af] hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 text-[12px] gap-1.5 mt-6"
                              title="Delete option"
                            >
                              <Trash2 className="size-3.5" />
                              <span>Delete</span>
                            </Button>
                          </div>

                          {/* Second Row: Option values */}
                          <div className="space-y-1.5">
                            <Label className="text-[13px] font-medium text-[#303030] dark:text-[#d1d5db]">Option values</Label>
                            
                            {/* Polaris Tag Input Container */}
                            <div className="min-h-[42px] p-2 flex flex-wrap items-center gap-1.5 rounded-lg border border-[#8c9196] dark:border-[#383a40] bg-white dark:bg-[#1a1b1e] focus-within:border-[#005bd3] dark:focus-within:border-[#4790fd] focus-within:ring-1 focus-within:ring-[#005bd3] transition-all">
                              {attr.values.map((val) => {
                                const swatchColor = COLOR_SWATCHES[val.toLowerCase()];
                                return (
                                  <span
                                    key={val}
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[13px] font-normal bg-[#f1f2f4] dark:bg-[#2a2c32] text-[#303030] dark:text-[#d1d5db] group select-none"
                                  >
                                    {swatchColor && (
                                      <span
                                        className="size-2.5 rounded-full border border-black/20"
                                        style={{ backgroundColor: swatchColor }}
                                      />
                                    )}
                                    <span>{val}</span>
                                    <button
                                      type="button"
                                      onClick={() => removeOptionValue(attr.key, val)}
                                      className="text-[#616161] dark:text-[#9ca3af] hover:text-[#1a1a1a] dark:hover:text-[#f3f4f6] rounded p-0.5 hover:bg-black/10 dark:hover:bg-white/10 transition-colors"
                                      title={`Remove ${val}`}
                                    >
                                      <X className="size-3" />
                                    </button>
                                  </span>
                                );
                              })}

                              <input
                                type="text"
                                placeholder={attr.values.length === 0 ? "Add value (press Enter)" : "Add another value..."}
                                className="flex-1 min-w-[150px] text-[13px] bg-transparent outline-none border-none py-1 px-1 text-[#303030] dark:text-[#f3f4f6] placeholder:text-[#8c9196] dark:placeholder-[#6b7280]"
                                onKeyDown={(e) => {
                                  if ((e.key === "Enter" || e.key === ",") && e.target.value.trim()) {
                                    e.preventDefault();
                                    addOptionValue(attr.key, e.target.value.trim());
                                    e.target.value = "";
                                  }
                                }}
                              />
                            </div>
                            <p className="text-[11px] text-[#616161] dark:text-[#9ca3af]">Type a value and press Enter or comma to create it.</p>
                          </div>

                          {/* Bottom Footer: Done button */}
                          <div className="flex justify-end pt-2 border-t border-[#f1f2f4] dark:border-[#2e3035]">
                            <Button
                              type="button"
                              onClick={() => {
                                setEditingOptionKey(null);
                                generateMatrix();
                              }}
                              className="h-8 px-4 text-[13px] font-medium bg-[#303030] dark:bg-[#f3f4f6] hover:bg-[#1a1a1a] dark:hover:bg-white text-white dark:text-[#1a1a1a] rounded-lg shadow-2xs"
                            >
                              Done
                            </Button>
                          </div>
                        </div>
                      );
                    }

                    // Summary Mode (Authentic Polaris Collapsed Row)
                    return (
                      <div
                        key={attr.key}
                        className="flex items-center justify-between p-3.5 rounded-lg border border-[#e1e3e5] dark:border-[#2e3035] bg-[#fafafa] dark:bg-[#222428] hover:bg-[#f6f6f7] dark:hover:bg-[#25272c] transition-colors group"
                      >
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                          <GripVertical className="size-4 text-[#8c9196] dark:text-[#6b7280] shrink-0 cursor-grab opacity-60 group-hover:opacity-100" />
                          <div className="flex flex-wrap items-center gap-2 min-w-0">
                            <span className="text-[13px] font-semibold text-[#1a1a1a] dark:text-[#f3f4f6]">{attr.name || "Option"}</span>
                            <span className="text-[#8c9196] dark:text-[#6b7280] text-[13px]">•</span>
                            <div className="flex flex-wrap items-center gap-1.5">
                              {attr.values.length === 0 ? (
                                <span className="text-[12px] text-[#8c9196] dark:text-[#6b7280] italic">No values added yet</span>
                              ) : (
                                attr.values.map((v) => {
                                  const swatch = COLOR_SWATCHES[v.toLowerCase()];
                                  return (
                                    <span
                                      key={v}
                                      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[12px] bg-white dark:bg-[#1a1b1e] border border-[#c9cccf] dark:border-[#383a40] text-[#303030] dark:text-[#d1d5db] shadow-2xs font-normal"
                                    >
                                      {swatch && (
                                        <span
                                          className="size-2 rounded-full border border-black/20"
                                          style={{ backgroundColor: swatch }}
                                        />
                                      )}
                                      <span>{v}</span>
                                    </span>
                                  );
                                })
                              )}
                            </div>
                          </div>
                        </div>

                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setEditingOptionKey(attr.key)}
                          className="h-8 px-3 text-[13px] font-medium text-[#005bd3] dark:text-[#4790fd] hover:text-[#004299] dark:hover:text-[#60a5fa] hover:bg-white dark:hover:bg-[#1a1b1e]"
                        >
                          Edit
                        </Button>
                      </div>
                    );
                  })
                )}

                {/* Add another option button */}
                {attrs.length > 0 && attrs.length < 3 && (
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={addOptionBlock}
                      className="text-[13px] font-medium text-[#005bd3] dark:text-[#4790fd] hover:underline flex items-center gap-1.5"
                    >
                      <Plus className="size-4" /> Add another option
                    </button>
                  </div>
                )}
              </div>

              {/* ── VARIANT MATRIX MANAGEMENT TABLE (FULL WIDTH POLARIS TABLE) ── */}
              <div className="pt-4 border-t border-[#e1e3e5] dark:border-[#2e3035] space-y-3">
                
                {/* Action Bar (Search, Bulk edits, Generate) */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 flex-1 min-w-[260px]">
                    <div className="relative flex-1 max-w-xs">
                      <Search className="absolute left-2.5 top-2.5 size-3.5 text-[#8c9196] dark:text-[#6b7280]" />
                      <Input
                        className="h-8.5 pl-8 text-[12px] bg-white dark:bg-[#222428] border-[#c9cccf] dark:border-[#383a40] text-[#1a1a1a] dark:text-[#f3f4f6] rounded-lg"
                        placeholder="Search variants..."
                        value={variantSearch}
                        onChange={(e) => setVariantSearch(e.target.value)}
                      />
                    </div>

                    {/* Quick filter by value */}
                    <select
                      className="h-8.5 px-2.5 text-[12px] bg-white dark:bg-[#222428] border border-[#c9cccf] dark:border-[#383a40] rounded-lg text-[#303030] dark:text-[#f3f4f6]"
                      value={variantFilterAttr}
                      onChange={(e) => setVariantFilterAttr(e.target.value)}
                    >
                      <option value="all">All options</option>
                      {attrs.flatMap((a) => a.values).map((val) => (
                        <option key={val} value={val}>
                          Filter: {val}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Right action buttons */}
                  <div className="flex items-center gap-2">
                    {selectedRowKeys.length > 0 && (
                      <div className="flex items-center gap-1.5 animate-in fade-in">
                        <span className="text-[12px] font-medium text-[#303030] dark:text-[#d1d5db] mr-1">
                          {selectedRowKeys.length} selected
                        </span>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setBulkPriceModalOpen(true)}
                          className="h-8 text-[12px] border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#222428] text-[#303030] dark:text-[#f3f4f6] hover:bg-[#f7f7f8] dark:hover:bg-[#2a2c32]"
                        >
                          Edit prices
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={isEditing}
                          onClick={() => setBulkStockModalOpen(true)}
                          title={isEditing ? "Stock cannot be changed in edit mode" : "Edit stock for selected"}
                          className={cn(
                            "h-8 text-[12px] border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#222428] text-[#303030] dark:text-[#f3f4f6] hover:bg-[#f7f7f8] dark:hover:bg-[#2a2c32]",
                            isEditing && "opacity-50 cursor-not-allowed hover:bg-white dark:hover:bg-[#222428]"
                          )}
                        >
                          Edit stock
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={requestDeleteSelectedRows}
                          className="h-8 text-[12px] border-red-200 dark:border-red-900/50 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40"
                        >
                          Delete
                        </Button>
                      </div>
                    )}

                    {/* Revise Prices in Edit Mode */}
                    {isEditing && canEditPrice && (
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => {
                          const firstSel = rows.find((r) => selectedRowKeys.includes(r.key))?.id || rows[0]?.id || null;
                          setPriceRevisionVariantId(firstSel);
                          setPriceRevisionOpen(true);
                        }}
                        className="h-8 text-[12px] font-bold bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 shadow-sm"
                      >
                        <Tag className="size-3.5" />
                        <span>Revise Prices</span>
                      </Button>
                    )}

                    {/* Columns show/hide popover */}
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-8 text-[12px] font-medium border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#222428] text-[#303030] dark:text-[#f3f4f6] hover:bg-[#f7f7f8] dark:hover:bg-[#2a2c32] gap-1.5"
                          title="Show / hide table columns"
                        >
                          <SlidersHorizontal className="size-3.5 text-[#616161] dark:text-[#9ca3af]" />
                          <span>Columns</span>
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent align="end" className="w-56 p-2 bg-white dark:bg-[#1a1b1e] border-[#dcdfe3] dark:border-[#2e3035] shadow-lg rounded-xl z-50">
                        <div className="flex items-center justify-between pb-2 mb-1.5 border-b border-[#e1e3e5] dark:border-[#2e3035] px-1">
                          <span className="text-[12px] font-semibold text-[#1a1a1a] dark:text-[#f3f4f6]">Toggle Columns</span>
                          <button
                            type="button"
                            onClick={resetColumnVisibility}
                            className="text-[11px] font-medium text-[#005bd3] dark:text-[#4790fd] hover:underline"
                          >
                            Reset
                          </button>
                        </div>
                        <div className="space-y-1 max-h-64 overflow-y-auto px-1 py-0.5">
                          {VARIANT_COLUMN_DEFINITIONS.filter(
                            (col) =>
                              hasCostPermission ||
                              (col.key !== "cost_price" && col.key !== "margin")
                          ).map((col) => {
                            const isChecked = Boolean(visibleColumns[col.key]);
                            return (
                              <label
                                key={col.key}
                                className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-[#f7f7f8] dark:hover:bg-[#25272c] cursor-pointer text-[12px] text-[#303030] dark:text-[#e5e7eb] select-none transition-colors"
                              >
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={() => toggleColumnVisibility(col.key)}
                                  className="size-3.5 rounded border-[#c9cccf] dark:border-[#383a40] text-[#005bd3] focus:ring-[#005bd3] cursor-pointer"
                                />
                                <span>{col.label}</span>
                              </label>
                            );
                          })}
                        </div>
                      </PopoverContent>
                    </Popover>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={generateMatrix}
                      className="h-8 text-[12px] font-medium border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#222428] text-[#303030] dark:text-[#f3f4f6] hover:bg-[#f7f7f8] dark:hover:bg-[#2a2c32]"
                    >
                      Re-generate matrix
                    </Button>
                  </div>
                </div>

                {/* The Full Width Polaris Matrix Table */}
                <div className="border border-[#dcdfe3] dark:border-[#2e3035] rounded-xl overflow-hidden bg-white dark:bg-[#1a1b1e] shadow-2xs">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-[13px] border-collapse min-w-[700px]">
                      <thead className="bg-[#f7f7f8] dark:bg-[#222428] border-b border-[#e1e3e5] dark:border-[#2e3035] text-[#616161] dark:text-[#9ca3af] font-medium text-[12px]">
                        <tr>
                          <th className="w-9 px-2.5 py-2.5 text-center">
                            <input
                              type="checkbox"
                              checked={selectedRowKeys.length === filteredRows.length && filteredRows.length > 0}
                              onChange={toggleSelectAll}
                              className="size-4 rounded border-[#c9cccf] dark:border-[#383a40] text-[#005bd3] focus:ring-[#005bd3] cursor-pointer"
                            />
                          </th>
                          {visibleColumns.image && (
                            <th className="w-10 px-1 py-2.5 text-center dark:text-[#d1d5db]">Image</th>
                          )}
                          <th className="px-2.5 py-2.5 font-semibold text-[#303030] dark:text-[#f3f4f6] w-[130px] max-w-[140px]">Variant</th>
                          {hasCostPermission && visibleColumns.cost_price && (
                            <th className="px-2.5 py-2.5 w-24 min-w-[90px] dark:text-[#d1d5db]">Cost ({currencySymbol})</th>
                          )}
                          {visibleColumns.price && (
                            <th className="px-2.5 py-2.5 w-24 min-w-[90px] font-semibold text-[#1a1a1a] dark:text-[#f3f4f6]">Retail ({currencySymbol})</th>
                          )}
                          {visibleColumns.wholesale_price && (
                            <th className="px-2.5 py-2.5 w-24 min-w-[90px] dark:text-[#d1d5db]">Wholesale ({currencySymbol})</th>
                          )}
                          {visibleColumns.mrp_price && (
                            <th className="px-2.5 py-2.5 w-24 min-w-[90px] dark:text-[#d1d5db]">MRP ({currencySymbol})</th>
                          )}
                          {hasCostPermission && visibleColumns.margin && (
                            <th className="px-2.5 py-2.5 w-20 min-w-[80px] text-center dark:text-[#d1d5db]">Margin %</th>
                          )}
                          {visibleColumns.stock_quantity && (
                            <th className="px-2.5 py-2.5 w-20 min-w-[80px] text-right dark:text-[#d1d5db]">Available</th>
                          )}
                          {visibleColumns.sku && (
                            <th className="px-2.5 py-2.5 w-32 min-w-[115px] dark:text-[#d1d5db]">SKU</th>
                          )}
                          {visibleColumns.barcode && (
                            <th className="px-2.5 py-2.5 w-36 min-w-[140px] dark:text-[#d1d5db]">Barcode</th>
                          )}
                          {visibleColumns.batch_number && (
                            <th className="px-2.5 py-2.5 w-32 min-w-[115px] dark:text-[#d1d5db]">Batch No</th>
                          )}
                          {visibleColumns.expiry_date && (
                            <th className="px-2.5 py-2.5 w-32 min-w-[125px] dark:text-[#d1d5db]">Expiry Date</th>
                          )}
                          {/* Serial warranty — only when this product tracks IMEIs */}
                          {basics.track_serials && (
                            <th className="px-2.5 py-2.5 w-28 min-w-[104px] dark:text-[#d1d5db]">Warranty</th>
                          )}
                          <th className="w-9 px-1 py-2.5 text-center"></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#f1f2f4] dark:divide-[#2e3035]">
                        {filteredRows.map((row) => {
                          const isChecked = selectedRowKeys.includes(row.key);
                          const costVal = parseFloat(row.cost_price) || 0;
                          const priceVal = parseFloat(row.price) || 0;
                          const computedMargin = (priceVal > 0 && costVal > 0)
                            ? (((priceVal - costVal) / priceVal) * 100).toFixed(0)
                            : "";
                          const displayMargin = row.margin_input !== undefined ? row.margin_input : computedMargin;

                          return (
                            <tr
                              key={row.key}
                              className={cn(
                                "hover:bg-[#fbfbfb] dark:hover:bg-[#25272c] transition-colors",
                                isChecked && "bg-[#f2f7fe]/70 dark:bg-[#1e293b]/70"
                              )}
                            >
                              {/* Checkbox */}
                              <td className="px-2.5 py-2 text-center">
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={() => toggleSelectRow(row.key)}
                                  className="size-4 rounded border-[#c9cccf] dark:border-[#383a40] text-[#005bd3] focus:ring-[#005bd3] cursor-pointer"
                                />
                              </td>

                              {/* Thumbnail picker */}
                              {visibleColumns.image && (
                                <td className="px-1 py-2 text-center">
                                  <button
                                    type="button"
                                    onClick={() => setActiveVariantForImage(row)}
                                    className="size-7.5 rounded border border-[#e1e3e5] dark:border-[#383a40] bg-[#f7f7f8] dark:bg-[#222428] hover:border-[#8c9196] dark:hover:border-[#6b7280] overflow-hidden flex items-center justify-center group/img transition-all mx-auto"
                                    title="Assign image"
                                  >
                                    {row.image ? (
                                      <img src={row.image} alt="" className="w-full h-full object-cover" />
                                    ) : (
                                      <Camera className="size-3.5 text-[#8c9196] dark:text-[#6b7280] group-hover/img:text-[#1a1a1a] dark:group-hover/img:text-[#f3f4f6]" />
                                    )}
                                  </button>
                                </td>
                              )}

                              {/* Variant name with chips (compact width w-[130px] max-w-[140px]) */}
                              <td className="px-2.5 py-2 w-[130px] max-w-[140px]">
                                <div className="flex flex-wrap items-center gap-1">
                                  {Object.keys(row.attrVals || {}).length > 0 ? (
                                    Object.entries(row.attrVals).map(([optName, val]) => (
                                      <span
                                        key={optName}
                                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-medium bg-[#f1f2f4] dark:bg-[#2e3035] text-[#303030] dark:text-[#f3f4f6]"
                                      >
                                        {COLOR_SWATCHES[val.toLowerCase()] && (
                                          <span
                                            className="size-2 rounded-full border border-black/20"
                                            style={{ backgroundColor: COLOR_SWATCHES[val.toLowerCase()] }}
                                          />
                                        )}
                                        {val}
                                      </span>
                                    ))
                                  ) : (
                                    <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-medium bg-[#f1f2f4] dark:bg-[#2e3035] text-[#303030] dark:text-[#f3f4f6]">
                                      {row.name || "Default"}
                                    </span>
                                  )}
                                </div>
                              </td>

                              {/* 1. Cost Price */}
                              {hasCostPermission && visibleColumns.cost_price && (
                                <td className="px-2.5 py-2">
                                  <input
                                    type="number"
                                    step="0.01"
                                    disabled={Boolean(row.id)}
                                    placeholder="0.00"
                                    title={row.id ? "Cost is locked for existing variants" : ""}
                                    className={cn(
                                      "w-full h-7.5 px-2 text-[12.5px] font-medium tabular-nums rounded outline-none transition-colors [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none",
                                      row.id
                                        ? "bg-[#f6f6f7] dark:bg-[#1a1b1e] border border-[#e1e3e5] dark:border-[#2e3035] text-[#8c9196] dark:text-[#9ca3af] cursor-not-allowed opacity-80"
                                        : "bg-white dark:bg-[#222428] text-[#303030] dark:text-[#f3f4f6] border border-[#dcdfe3] dark:border-[#383a40] hover:border-[#8c9196] focus:border-[#005bd3] dark:focus:border-[#4790fd] focus:ring-1 focus:ring-[#005bd3]"
                                    )}
                                    value={row.cost_price ?? ""}
                                    onChange={(e) => patchRow(row.key, "cost_price", e.target.value)}
                                  />
                                </td>
                              )}

                              {/* 2. Retail Price */}
                              {visibleColumns.price && (
                                <td className="px-2.5 py-2">
                                  {(() => {
                                    const isRowWarning = Boolean(
                                      hasCostPermission &&
                                      row.cost_price !== "" &&
                                      row.price !== "" &&
                                      priceVal > 0 &&
                                      costVal > 0 &&
                                      priceVal < costVal
                                    );
                                    return (
                                      <input
                                        type="number"
                                        step="0.01"
                                        disabled={Boolean(row.id)}
                                        placeholder="0.00"
                                        title={
                                          row.id
                                            ? "Price is locked for existing variants. Click the green tag icon to revise price."
                                            : isRowWarning
                                            ? `Warning: Price (${priceVal.toFixed(2)}) is lower than cost (${costVal.toFixed(2)})`
                                            : ""
                                        }
                                        className={cn(
                                          "w-full h-7.5 px-2 text-[12.5px] font-semibold tabular-nums rounded outline-none transition-colors",
                                          row.id
                                            ? "bg-[#f6f6f7] dark:bg-[#1a1b1e] border border-[#e1e3e5] dark:border-[#2e3035] text-[#8c9196] dark:text-[#9ca3af] cursor-not-allowed opacity-80"
                                            : isRowWarning
                                            ? "bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300 border border-amber-400 dark:border-amber-500 focus:border-amber-600 focus:ring-1 focus:ring-amber-500"
                                            : "bg-white dark:bg-[#222428] text-[#1a1a1a] dark:text-[#f3f4f6] border border-[#dcdfe3] dark:border-[#383a40] hover:border-[#8c9196] focus:border-[#005bd3] dark:focus:border-[#4790fd] focus:ring-1 focus:ring-[#005bd3]"
                                        )}
                                        value={row.price ?? ""}
                                        onChange={(e) => patchRow(row.key, "price", e.target.value)}
                                      />
                                    );
                                  })()}
                                </td>
                              )}

                              {/* 3. Wholesale Price */}
                              {visibleColumns.wholesale_price && (
                                <td className="px-2.5 py-2">
                                  <input
                                    type="number"
                                    step="0.01"
                                    disabled={Boolean(row.id)}
                                    placeholder="0.00"
                                    title={row.id ? "Wholesale price is locked for existing variants. Use Revise Price to update." : ""}
                                    className={cn(
                                      "w-full h-7.5 px-2 text-[12.5px] font-medium tabular-nums rounded outline-none transition-colors [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none",
                                      row.id
                                        ? "bg-[#f6f6f7] dark:bg-[#1a1b1e] border border-[#e1e3e5] dark:border-[#2e3035] text-[#8c9196] dark:text-[#9ca3af] cursor-not-allowed opacity-80"
                                        : "bg-white dark:bg-[#222428] text-[#303030] dark:text-[#f3f4f6] border border-[#dcdfe3] dark:border-[#383a40] hover:border-[#8c9196] focus:border-[#005bd3] dark:focus:border-[#4790fd] focus:ring-1 focus:ring-[#005bd3]"
                                    )}
                                    value={row.wholesale_price ?? ""}
                                    onChange={(e) => patchRow(row.key, "wholesale_price", e.target.value)}
                                  />
                                </td>
                              )}

                              {/* 4. MRP Price */}
                              {visibleColumns.mrp_price && (
                                <td className="px-2.5 py-2">
                                  <input
                                    type="number"
                                    step="0.01"
                                    disabled={Boolean(row.id)}
                                    placeholder="0.00"
                                    title={row.id ? "MRP is locked for existing variants. Use Revise Price to update." : ""}
                                    className={cn(
                                      "w-full h-7.5 px-2 text-[12.5px] font-medium tabular-nums rounded outline-none transition-colors [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none",
                                      row.id
                                        ? "bg-[#f6f6f7] dark:bg-[#1a1b1e] border border-[#e1e3e5] dark:border-[#2e3035] text-[#8c9196] dark:text-[#9ca3af] cursor-not-allowed opacity-80"
                                        : "bg-white dark:bg-[#222428] text-[#303030] dark:text-[#f3f4f6] border border-[#dcdfe3] dark:border-[#383a40] hover:border-[#8c9196] focus:border-[#005bd3] dark:focus:border-[#4790fd] focus:ring-1 focus:ring-[#005bd3]"
                                    )}
                                    value={row.mrp_price ?? ""}
                                    onChange={(e) => patchRow(row.key, "mrp_price", e.target.value)}
                                  />
                                </td>
                              )}

                              {/* 5. Margin % (Editable Input) */}
                              {hasCostPermission && visibleColumns.margin && (
                                <td className="px-2.5 py-2">
                                  <div className="relative">
                                    <input
                                      type="number"
                                      step="1"
                                      disabled={Boolean(row.id)}
                                      placeholder="0"
                                      className={cn(
                                        "w-full h-7.5 px-2 pr-5 text-[12.5px] font-medium text-emerald-700 dark:text-emerald-400 tabular-nums rounded outline-none transition-colors text-right [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none",
                                        row.id
                                          ? "bg-[#f6f6f7] dark:bg-[#1a1b1e] border border-[#e1e3e5] dark:border-[#2e3035] text-[#8c9196] dark:text-[#9ca3af] cursor-not-allowed opacity-80"
                                          : "bg-white dark:bg-[#222428] border border-[#dcdfe3] dark:border-[#383a40] hover:border-[#8c9196] focus:border-[#005bd3] dark:focus:border-[#4790fd] focus:ring-1 focus:ring-[#005bd3]"
                                      )}
                                      value={displayMargin}
                                      onChange={(e) => handleMarginChange(row.key, e.target.value)}
                                    />
                                    <span className="absolute right-1.5 top-1.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400 pointer-events-none">%</span>
                                  </div>
                                </td>
                              )}

                              {/* 6. Available count */}
                              {visibleColumns.stock_quantity && (
                                <td className="px-2.5 py-2">
                                  <input
                                    type="number"
                                    disabled={Boolean(row.id)}
                                    title={row.id ? "Stock for existing variants must be adjusted via GRN / Stock Adjustment" : ""}
                                    className={cn(
                                      "w-full h-7.5 px-2 text-[12.5px] font-medium text-[#1a1a1a] dark:text-[#f3f4f6] tabular-nums rounded text-right outline-none transition-colors [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none",
                                      row.id
                                        ? "bg-[#f6f6f7] dark:bg-[#1a1b1e] border border-[#e1e3e5] dark:border-[#2e3035] text-[#8c9196] dark:text-[#9ca3af] cursor-not-allowed opacity-80"
                                        : "bg-white dark:bg-[#222428] border border-[#dcdfe3] dark:border-[#383a40] hover:border-[#8c9196] focus:border-[#005bd3] dark:focus:border-[#4790fd] focus:ring-1 focus:ring-[#005bd3]"
                                    )}
                                    value={row.stock_quantity ?? ""}
                                    onChange={(e) => patchRow(row.key, "stock_quantity", e.target.value)}
                                  />
                                </td>
                              )}

                              {/* 7. SKU */}
                              {visibleColumns.sku && (
                                <td className="px-2.5 py-2">
                                  <input
                                    type="text"
                                    className="w-full h-7.5 px-2 text-[12px] font-mono text-[#303030] dark:text-[#f3f4f6] bg-white dark:bg-[#222428] border border-[#dcdfe3] dark:border-[#383a40] hover:border-[#8c9196] focus:border-[#005bd3] dark:focus:border-[#4790fd] focus:ring-1 focus:ring-[#005bd3] rounded outline-none transition-colors"
                                    value={row.sku ?? ""}
                                    onChange={(e) => patchRow(row.key, "sku", e.target.value)}
                                  />
                                </td>
                              )}

                              {/* 8. Barcode */}
                              {visibleColumns.barcode && (
                                <td className="px-2.5 py-2">
                                  <div className="relative flex items-center">
                                    <input
                                      type="text"
                                      placeholder="-"
                                      className="w-full h-7.5 pl-2 pr-6 text-[12px] font-mono text-[#303030] dark:text-[#f3f4f6] bg-white dark:bg-[#222428] border border-[#dcdfe3] dark:border-[#383a40] hover:border-[#8c9196] focus:border-[#005bd3] dark:focus:border-[#4790fd] focus:ring-1 focus:ring-[#005bd3] rounded outline-none transition-colors"
                                      value={row.barcode ?? ""}
                                      onChange={(e) => patchRow(row.key, "barcode", e.target.value)}
                                    />
                                    <button
                                      type="button"
                                      onClick={() => handleGenerateVariantBarcode(row.key)}
                                      title="Generate Barcode for this variant"
                                      className="absolute right-1 text-[#8c9196] hover:text-[#005bd3] dark:text-[#6b7280] dark:hover:text-[#4790fd] p-0.5 rounded transition-colors"
                                    >
                                      <RefreshCw className="size-3" />
                                    </button>
                                  </div>
                                </td>
                              )}

                              {/* 9. Batch Number */}
                              {visibleColumns.batch_number && (
                                <td className="px-2.5 py-2">
                                  <input
                                    type="text"
                                    disabled={Boolean(row.id)}
                                    placeholder={row.id ? "Locked" : "Batch #"}
                                    title={row.id ? "Batch number is locked for existing variants" : ""}
                                    className={cn(
                                      "w-full h-7.5 px-2.5 text-[12px] font-mono text-[#303030] dark:text-[#f3f4f6] rounded outline-none transition-colors",
                                      row.id
                                        ? "bg-[#f6f6f7] dark:bg-[#1a1b1e] border border-[#e1e3e5] dark:border-[#2e3035] text-[#8c9196] dark:text-[#9ca3af] cursor-not-allowed opacity-80"
                                        : "bg-white dark:bg-[#222428] border border-[#dcdfe3] dark:border-[#383a40] hover:border-[#8c9196] focus:border-[#005bd3] dark:focus:border-[#4790fd] focus:ring-1 focus:ring-[#005bd3]"
                                    )}
                                    value={row.batch_number ?? ""}
                                    onChange={(e) => patchRow(row.key, "batch_number", e.target.value)}
                                  />
                                </td>
                              )}

                              {/* 10. Expiry Date */}
                              {visibleColumns.expiry_date && (
                                <td className="px-2.5 py-2">
                                  <input
                                    type="date"
                                    disabled={Boolean(row.id)}
                                    title={row.id ? "Expiry date is locked for existing variants" : ""}
                                    className={cn(
                                      "w-full h-7.5 px-1.5 text-[11.5px] text-[#303030] dark:text-[#f3f4f6] rounded outline-none transition-colors",
                                      row.id
                                        ? "bg-[#f6f6f7] dark:bg-[#1a1b1e] border border-[#e1e3e5] dark:border-[#2e3035] text-[#8c9196] dark:text-[#9ca3af] cursor-not-allowed opacity-80"
                                        : "bg-white dark:bg-[#222428] border border-[#dcdfe3] dark:border-[#383a40] hover:border-[#8c9196] focus:border-[#005bd3] dark:focus:border-[#4790fd] focus:ring-1 focus:ring-[#005bd3]"
                                    )}
                                    value={row.expiry_date ?? ""}
                                    onChange={(e) => patchRow(row.key, "expiry_date", e.target.value)}
                                  />
                                </td>
                              )}

                              {/* Serial warranty — empty = inherit product default */}
                              {basics.track_serials && (
                                <td className="px-2.5 py-2">
                                  <div className="space-y-1">
                                    <input
                                      type="number"
                                      min="0"
                                      placeholder={basics.default_warranty_months || "12"}
                                      className="w-full h-7.5 px-1.5 text-[11.5px] text-[#303030] dark:text-[#f3f4f6] rounded bg-white dark:bg-[#222428] border border-[#dcdfe3] dark:border-[#383a40] hover:border-[#8c9196] focus:border-[#005bd3] dark:focus:border-[#4790fd] focus:ring-1 focus:ring-[#005bd3] outline-none transition-colors"
                                      value={row.warranty_period_months ?? ""}
                                      onChange={(e) => patchRow(row.key, "warranty_period_months", e.target.value)}
                                    />
                                    <select
                                      title="Warranty type — blank uses the product's default type"
                                      className="w-full h-6.5 px-1 text-[10.5px] text-[#303030] dark:text-[#f3f4f6] rounded bg-white dark:bg-[#222428] border border-[#dcdfe3] dark:border-[#383a40] hover:border-[#8c9196] focus:border-[#005bd3] outline-none transition-colors cursor-pointer"
                                      value={row.warranty_type ?? ""}
                                      onChange={(e) => patchRow(row.key, "warranty_type", e.target.value)}
                                    >
                                      <option value="">
                                        Type: {warrantyTypeLabel(basics.default_warranty_type) || "Company"}
                                      </option>
                                      {row.warranty_type && !activeWarrantyTypes.some((type) => type.code === row.warranty_type) &&
                                        <option value={row.warranty_type}>{warrantyTypeLabel(row.warranty_type)} (inactive — select another)</option>}
                                      {activeWarrantyTypes.map((type) => <option key={type.id} value={type.code}>{type.label}</option>)}
                                    </select>
                                    {/* Opening-stock serials for NEW variants only —
                                        existing variants restock via GRN with serial capture */}
                                    {!row.id && (
                                      <>
                                        <textarea
                                          rows={2}
                                          placeholder="IMEI/serials (one per unit)"
                                          title="One IMEI/serial per opening-stock unit — must match Available count"
                                          className="w-full px-1.5 py-1 text-[10px] font-mono text-[#303030] dark:text-[#f3f4f6] rounded bg-white dark:bg-[#222428] border border-[#dcdfe3] dark:border-[#383a40] hover:border-[#8c9196] focus:border-[#005bd3] dark:focus:border-[#4790fd] outline-none transition-colors resize-y"
                                          value={row.serials ?? ""}
                                          onChange={(e) => patchRow(row.key, "serials", e.target.value)}
                                        />
                                        {(() => {
                                          const qty = parseInt(parseFloat(row.stock_quantity || "0"), 10) || 0;
                                          if (qty <= 0) return null;
                                          const count = (row.serials || "").split(/\r?\n|,/).map((s) => s.trim()).filter(Boolean).length;
                                          return (
                                            <p className={cn("text-[9.5px] font-semibold", count === qty ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400")}>
                                              {count}/{qty} identifiers
                                            </p>
                                          );
                                        })()}
                                      </>
                                    )}
                                  </div>
                                </td>
                              )}

                              {/* Actions column */}
                              <td className="px-1 py-2 text-center">
                                <div className="flex items-center justify-center gap-1">
                                  {row.id && canEditPrice && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setPriceRevisionVariantId(row.id);
                                        setPriceRevisionOpen(true);
                                      }}
                                      className="p-1 rounded text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors"
                                      title="Revise price & batches"
                                    >
                                      <Tag className="size-3.5" />
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => requestDeleteRow(row)}
                                    className="p-1 rounded text-[#8c9196] dark:text-[#6b7280] hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                                    title="Delete variant"
                                  >
                                    <Trash2 className="size-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}

                        {filteredRows.length === 0 && (
                          <tr>
                            <td
                              colSpan={
                                3 + Object.values(visibleColumns).filter(Boolean).length
                              }
                              className="px-4 py-8 text-center text-[#616161] dark:text-[#9ca3af]"
                            >
                              No variants match your search filter.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
        </div>

      </main>

      {/* ── MODAL: BULK EDIT PRICES ────────────────────────────────────── */}
      <Dialog open={bulkPriceModalOpen} onOpenChange={setBulkPriceModalOpen}>
        <DialogContent className="max-w-md p-6 bg-white rounded-2xl border border-[#dcdfe3] shadow-xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-[#1a1a1a]">
              Edit price for {selectedRowKeys.length} variants
            </DialogTitle>
          </DialogHeader>
          <div className="py-4 space-y-4">
            <div className="space-y-1.5">
              <Label className="text-[13px] font-medium text-[#303030]">Price tier to update</Label>
              <select
                className="w-full h-9 px-3 rounded-lg border border-[#c9cccf] bg-white text-[13px] font-medium text-[#303030] focus:border-[#005bd3] focus:ring-1 focus:ring-[#005bd3]"
                value={bulkPriceTargetField}
                onChange={(e) => setBulkPriceTargetField(e.target.value)}
              >
                <option value="price">Retail Price ({currencySymbol})</option>
                {hasCostPermission && (
                  <option value="cost_price">Cost Price ({currencySymbol})</option>
                )}
                <option value="wholesale_price">Wholesale Price ({currencySymbol})</option>
                <option value="mrp_price">MRP Price ({currencySymbol})</option>
                {hasCostPermission && <option value="margin">Margin %</option>}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-[13px] font-medium text-[#303030]">New value</Label>
              <div className="relative">
                <span className="absolute left-3 top-2.5 text-[13px] text-[#616161]">
                  {bulkPriceTargetField === "margin" ? "%" : currencySymbol}
                </span>
                <Input
                  type="number"
                  step="0.01"
                  className="h-10 pl-7 text-[14px] rounded-lg border-[#c9cccf]"
                  placeholder={bulkPriceTargetField === "margin" ? "50" : "0.00"}
                  value={bulkPriceValue}
                  onChange={(e) => setBulkPriceValue(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && applyBulkPrice()}
                  autoFocus
                />
              </div>
            </div>
            <p className="text-[12px] text-[#616161]">
              This will update the selected price tier for all {selectedRowKeys.length} chosen variant rows.
            </p>
          </div>
          <DialogFooter className="flex items-center justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setBulkPriceModalOpen(false)} className="h-9">
              Cancel
            </Button>
            <Button size="sm" onClick={applyBulkPrice} className="h-9 bg-[#1a1a1a] text-white">
              Apply to {selectedRowKeys.length} variants
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── MODAL: BULK EDIT QUANTITY ──────────────────────────────────── */}
      <Dialog open={bulkStockModalOpen} onOpenChange={setBulkStockModalOpen}>
        <DialogContent className="max-w-md p-6 bg-white dark:bg-[#1a1b1e] rounded-2xl border border-[#dcdfe3] dark:border-[#2e3035] shadow-xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-[#1a1a1a] dark:text-[#f3f4f6]">
              Edit stock for {selectedRowKeys.length} variants
            </DialogTitle>
          </DialogHeader>
          <div className="py-4 space-y-3">
            <Label className="text-[13px] font-medium text-[#303030] dark:text-[#d1d5db]">Available Quantity</Label>
            <Input
              type="number"
              className="h-10 text-[14px] rounded-lg border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#222428] text-[#1a1a1a] dark:text-[#f3f4f6]"
              placeholder="0"
              value={bulkStockValue}
              onChange={(e) => setBulkStockValue(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && applyBulkStock()}
              autoFocus
            />
            <p className="text-[12px] text-[#616161] dark:text-[#9ca3af]">
              Sets on-hand inventory count for all {selectedRowKeys.length} selected variants.
            </p>
          </div>
          <DialogFooter className="flex items-center justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setBulkStockModalOpen(false)} className="h-9">
              Cancel
            </Button>
            <Button size="sm" onClick={applyBulkStock} className="h-9 bg-[#1a1a1a] dark:bg-[#f3f4f6] text-white dark:text-[#1a1a1a]">
              Apply to {selectedRowKeys.length} variants
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── MODAL: EXACT SHOPIFY POLARIS DESTRUCTIVE CONFIRMATION MODAL ── */}
      <Dialog
        open={!!variantToDelete}
        onOpenChange={(open) => !open && setVariantToDelete(null)}
      >
        <DialogContent
          showCloseButton={true}
          className="max-w-[500px] p-0 bg-white dark:bg-[#1a1b1e] rounded-xl border border-[#dcdfe3] dark:border-[#2e3035] shadow-[0_4px_24px_rgba(0,0,0,0.18)] dark:shadow-[0_8px_32px_rgba(0,0,0,0.5)] overflow-hidden font-sans gap-0"
        >
          {/* Polaris Modal Header */}
          <div className="px-5 py-4 border-b border-[#e1e3e5] dark:border-[#2e3035] flex items-center justify-between">
            <DialogTitle className="text-[16px] font-semibold text-[#1a1a1a] dark:text-[#f3f4f6] tracking-tight pr-6">
              {variantToDelete?.isBulk
                ? `Delete ${variantToDelete.count} variants?`
                : "Delete variant?"}
            </DialogTitle>
          </div>

          {/* Polaris Modal Body */}
          <div className="p-5 pb-2">
            {variantToDelete && !variantToDelete.isBulk ? (
              <p className="text-[14px] text-[#303030] dark:text-[#e3e4e6] leading-relaxed">
                Delete variant <span className="font-semibold text-[#1a1a1a] dark:text-white">"{variantToDelete.name}"</span>? This will remove the variant from your product and cannot be undone.
              </p>
            ) : (
              <p className="text-[14px] text-[#303030] dark:text-[#e3e4e6] leading-relaxed">
                Delete <span className="font-semibold text-[#1a1a1a] dark:text-white">{variantToDelete?.count}</span> variants? This will remove these variants from your product and cannot be undone.
              </p>
            )}
          </div>

          {/* Polaris Modal Footer Actions (Seamless unified background) */}
          <div className="px-5 py-4 border-t border-[#e1e3e5] dark:border-[#2e3035] flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setVariantToDelete(null)}
              className="h-9 px-4 text-[13px] font-medium rounded-lg border border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#1a1b1e] text-[#303030] dark:text-[#f3f4f6] hover:bg-[#f1f2f4] dark:hover:bg-[#2e3035] shadow-xs active:bg-[#e1e3e5] transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={confirmDeleteVariant}
              className="h-9 px-4 text-[13px] font-semibold rounded-lg bg-[#b02a37] hover:bg-[#8f212d] active:bg-[#721a24] text-white shadow-xs transition-colors"
            >
              {variantToDelete?.isBulk ? `Delete ${variantToDelete.count} variants` : "Delete variant"}
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {/* ── MODAL: ASSIGN IMAGE TO VARIANT ─────────────────────────────── */}
      <Dialog open={!!activeVariantForImage} onOpenChange={(o) => !o && setActiveVariantForImage(null)}>
        <DialogContent className="max-w-xl p-6 bg-white rounded-2xl border border-[#dcdfe3] shadow-xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-[#1a1a1a]">
              Choose image for variant: {activeVariantForImage?.name}
            </DialogTitle>
          </DialogHeader>
          <div className="py-4 space-y-4">
            <p className="text-[12px] text-[#616161]">Select from uploaded product media or clear current image:</p>
            
            <div className="grid grid-cols-4 gap-3 max-h-72 overflow-y-auto p-1">
              {allImages.map((img, i) => (
                <div
                  key={i}
                  onClick={() => {
                    patchRow(activeVariantForImage.key, "image", img.src);
                    setActiveVariantForImage(null);
                  }}
                  className={cn(
                    "aspect-square rounded-lg border overflow-hidden cursor-pointer hover:border-[#005bd3] transition-all hover:scale-102",
                    activeVariantForImage?.image === img.src ? "ring-2 ring-[#005bd3] border-transparent" : "border-[#e1e3e5]"
                  )}
                >
                  <img src={img.src} alt="" className="w-full h-full object-cover" />
                </div>
              ))}
            </div>

            {activeVariantForImage?.image && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  patchRow(activeVariantForImage.key, "image", null);
                  setActiveVariantForImage(null);
                }}
                className="text-red-600 border-red-200 hover:bg-red-50 text-[12px]"
              >
                Remove image from this variant
              </Button>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setActiveVariantForImage(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── MODAL: EXACT SHOPIFY COMPACT CATEGORY TAXONOMY PICKER ───── */}
      <Dialog open={categoryModalOpen} onOpenChange={setCategoryModalOpen}>
        <DialogContent className="max-w-[480px] p-0 bg-white dark:bg-[#1a1b1e] rounded-2xl border border-[#dcdfe3] dark:border-[#2e3035] shadow-2xl overflow-hidden font-sans">
          {/* Header */}
          <div className="p-4 border-b border-[#e1e3e5] dark:border-[#2e3035] space-y-3 bg-[#fafafa]/50 dark:bg-[#222428]/50">
            <div className="flex items-center justify-between">
              <div>
                <DialogTitle className="text-[15px] font-bold text-[#1a1a1a] dark:text-[#f3f4f6]">
                  Product category
                </DialogTitle>
                <p className="text-[12px] text-[#616161] dark:text-[#9ca3af]">
                  Select the category that best fits this product
                </p>
              </div>
            </div>

            {/* Polaris Search Input */}
            <div className="relative">
              <Search className="absolute left-3 top-2.5 size-4 text-[#8c9196] dark:text-[#9ca3af]" />
              <Input
                className="h-9 pl-9 pr-8 text-[13px] bg-white dark:bg-[#222428] text-[#1a1a1a] dark:text-[#f3f4f6] border-[#c9cccf] dark:border-[#383a40] hover:border-[#8c9196] focus-visible:border-[#005bd3] dark:focus-visible:border-[#4790fd] focus-visible:ring-1 focus-visible:ring-[#005bd3] rounded-lg shadow-2xs"
                placeholder="Search categories (e.g. Shirts, Shoes)..."
                value={categorySearchQuery}
                onChange={(e) => setCategorySearchQuery(e.target.value)}
                autoFocus
              />
              {categorySearchQuery && (
                <button
                  type="button"
                  onClick={() => setCategorySearchQuery("")}
                  className="absolute right-2.5 top-2.5 text-[#8c9196] dark:text-[#9ca3af] hover:text-[#1a1a1a] dark:hover:text-[#f3f4f6]"
                >
                  <X className="size-4" />
                </button>
              )}
            </div>
          </div>

          {/* Body: Search Results OR Drill-down List */}
          <div className="h-[320px] overflow-y-auto divide-y divide-[#f1f2f4] dark:divide-[#2e3035]">
            {categorySearchQuery.trim() ? (
              /* Search Results Mode */
              <div className="p-2 space-y-1">
                {searchResults.length > 0 ? (
                  searchResults.map((item) => {
                    const isSelected = tempMainCatId === item.mainId && tempSubCatId === item.subId;
                    return (
                      <button
                        key={`${item.mainId}-${item.subId}`}
                        type="button"
                        onClick={() => {
                          setTempMainCatId(item.mainId);
                          setTempSubCatId(item.subId);
                        }}
                        className={cn(
                          "w-full px-3 py-2 rounded-lg text-left transition-colors flex items-center justify-between text-[13px]",
                          isSelected
                            ? "bg-blue-50 dark:bg-blue-950/40 text-[#005bd3] dark:text-[#4790fd] font-medium"
                            : "hover:bg-[#f7f7f8] dark:hover:bg-[#222428] text-[#303030] dark:text-[#f3f4f6]"
                        )}
                      >
                        <div>
                          <p className="font-semibold text-[13px]">{item.subName}</p>
                          <p className="text-[11px] text-[#616161] dark:text-[#9ca3af]">{item.mainName} &gt; {item.subName}</p>
                        </div>
                        {isSelected && <Check className="size-4 text-[#005bd3] dark:text-[#4790fd] shrink-0" />}
                      </button>
                    );
                  })
                ) : (
                  <div className="py-12 text-center text-[13px] text-[#616161] dark:text-[#9ca3af]">
                    No categories found for "{categorySearchQuery}".
                  </div>
                )}
              </div>
            ) : drillDownMainId ? (
              /* Subcategory Drill-down view with smooth staggered items */
              <div key="drill-down-view" className="p-2 space-y-1">
                {/* Back button */}
                <button
                  type="button"
                  onClick={() => setDrillDownMainId(null)}
                  className="w-full flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium text-[#005bd3] dark:text-[#4790fd] hover:bg-blue-50/50 dark:hover:bg-blue-950/30 rounded-lg transition-colors mb-1 group animate-in fade-in slide-in-from-left-2 duration-150"
                >
                  <ChevronLeft className="size-4 group-hover:-translate-x-0.5 transition-transform" />
                  <span>All categories</span>
                </button>

                <div className="px-3 py-1.5 border-b border-[#f1f2f4] dark:border-[#2e3035] animate-in fade-in duration-150">
                  <p className="text-[11px] font-semibold text-[#8c9196] dark:text-[#9ca3af] uppercase tracking-wider">
                    {availableMainCategories.find((c) => c.id === drillDownMainId)?.name}
                  </p>
                </div>

                {/* Subcategories list with staggered fade/slide */}
                {availableSubCategories
                  .filter((s) => s.main_category_id === drillDownMainId)
                  .map((sub, idx) => {
                    const isSelected = tempMainCatId === drillDownMainId && tempSubCatId === sub.id;
                    const staggerDelay = `${Math.min(idx * 30, 240)}ms`;
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        style={{ animationDelay: staggerDelay }}
                        onClick={() => {
                          setTempMainCatId(drillDownMainId);
                          setTempSubCatId(sub.id);
                        }}
                        className={cn(
                          "w-full px-3 py-2.5 rounded-lg text-left transition-all duration-150 flex items-center justify-between text-[13px] animate-in fade-in slide-in-from-right-3 duration-200 fill-mode-backwards",
                          isSelected
                            ? "bg-blue-50 dark:bg-blue-950/40 text-[#005bd3] dark:text-[#4790fd] font-medium translate-x-1"
                            : "hover:bg-[#f7f7f8] dark:hover:bg-[#222428] text-[#303030] dark:text-[#f3f4f6] hover:translate-x-0.5"
                        )}
                      >
                        <span>{sub.name}</span>
                        {isSelected && <Check className="size-4 text-[#005bd3] dark:text-[#4790fd] shrink-0 animate-in zoom-in-75 duration-150" />}
                      </button>
                    );
                  })}
              </div>
            ) : (
              /* Root Main Categories view with staggered fade/slide */
              <div key="root-categories-view" className="p-2 space-y-1">
                <p className="px-3 py-1 text-[11px] font-semibold text-[#8c9196] dark:text-[#9ca3af] uppercase tracking-wider animate-in fade-in duration-150">
                  Browse categories
                </p>
                {availableMainCategories.map((main, idx) => {
                  const subCount = availableSubCategories.filter((s) => s.main_category_id === main.id).length;
                  const isParentSelected = tempMainCatId === main.id;
                  const staggerDelay = `${Math.min(idx * 25, 200)}ms`;
                  return (
                    <button
                      key={main.id}
                      type="button"
                      style={{ animationDelay: staggerDelay }}
                      onClick={() => setDrillDownMainId(main.id)}
                      className={cn(
                        "w-full px-3 py-2.5 rounded-lg text-left transition-all duration-150 flex items-center justify-between text-[13px] group animate-in fade-in slide-in-from-left-3 duration-200 fill-mode-backwards",
                        isParentSelected
                          ? "bg-[#f1f2f4] dark:bg-[#2e3035] text-[#1a1a1a] dark:text-[#f3f4f6] font-medium"
                          : "hover:bg-[#f7f7f8] dark:hover:bg-[#222428] text-[#303030] dark:text-[#f3f4f6] hover:translate-x-0.5"
                      )}
                    >
                      <div className="flex items-center gap-2.5">
                        <Box className="size-4 text-[#8c9196] dark:text-[#9ca3af] group-hover:text-[#1a1a1a] dark:group-hover:text-[#f3f4f6] transition-colors" />
                        <span>{main.name}</span>
                      </div>
                      <div className="flex items-center gap-2 text-[#8c9196] dark:text-[#9ca3af]">
                        <span className="text-[11px]">{subCount} sub</span>
                        <ChevronRight className="size-4 group-hover:translate-x-0.5 transition-transform" />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Polaris Footer */}
          <div className="p-3 bg-[#f7f7f8] dark:bg-[#222428] border-t border-[#e1e3e5] dark:border-[#2e3035] flex items-center justify-between">
            <div>
              {tempMainCatId ? (
                <button
                  type="button"
                  onClick={() => {
                    setTempMainCatId("");
                    setTempSubCatId("");
                  }}
                  className="text-[12px] text-[#616161] dark:text-[#9ca3af] hover:text-[#1a1a1a] dark:hover:text-[#f3f4f6] font-medium underline"
                >
                  Clear selection
                </button>
              ) : (
                <span className="text-[12px] text-[#8c9196] dark:text-[#6b7280]">No category selected</span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setCategoryModalOpen(false)}
                className="h-8 text-[12px] border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#1a1b1e] text-[#303030] dark:text-[#f3f4f6] hover:bg-[#f1f2f4] dark:hover:bg-[#2e3035]"
              >
                Cancel
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  setB("main_category_id", tempMainCatId);
                  setB("sub_category_id", tempSubCatId);
                  setCategoryModalOpen(false);
                }}
                className="h-8 text-[12px] font-semibold bg-[#1a1a1a] dark:bg-[#f3f4f6] text-white dark:text-[#1a1a1a] hover:bg-[#303030] dark:hover:bg-[#e5e7eb] shadow-xs"
              >
                Done
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ── LIGHTBOX IMAGE SLIDESHOW PREVIEW ───────────────────────────── */}
      <Dialog
        open={previewIndex !== null}
        onOpenChange={(o) => !o && setPreviewIndex(null)}
      >
        <DialogContent
          showCloseButton={false}
          className="max-w-4xl p-0 bg-transparent border-none shadow-none text-white focus:outline-none"
        >
          <DialogTitle className="sr-only">Image preview slideshow</DialogTitle>
          
          {previewIndex !== null && allImages[previewIndex] && (
            <div className="relative flex flex-col items-center justify-center w-full select-none">
              {/* Top Controls Bar: Counter and Close Button */}
              <div className="w-full flex items-center justify-between pb-3 px-2">
                <div className="flex items-center gap-2">
                  <span className="px-3 py-1 rounded-full text-xs font-semibold bg-black/60 backdrop-blur-md text-white/90 border border-white/10 shadow-lg">
                    {previewIndex + 1} / {allImages.length}
                  </span>
                  {previewIndex === 0 && (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#005bd3]/80 backdrop-blur-md text-white border border-blue-400/30">
                      Cover Image
                    </span>
                  )}
                </div>

                {/* Close Button at top-right corner outside image */}
                <button
                  type="button"
                  onClick={() => setPreviewIndex(null)}
                  className="p-2 rounded-full bg-black/60 hover:bg-black/90 text-white/80 hover:text-white border border-white/15 backdrop-blur-md transition-all shadow-xl hover:scale-105 active:scale-95"
                  title="Close preview (Esc)"
                >
                  <X className="size-5" />
                </button>
              </div>

              {/* Main Image Display with Side Arrow Navigation */}
              <div className="relative w-full flex items-center justify-center group">
                <div className="relative max-h-[78vh] flex items-center justify-center rounded-2xl overflow-hidden bg-black/30 backdrop-blur-xs shadow-2xl border border-white/10">
                  <img
                    src={allImages[previewIndex].src}
                    alt={`Preview ${previewIndex + 1}`}
                    className="max-h-[75vh] w-auto max-w-full object-contain rounded-xl transition-all duration-300"
                  />
                </div>

                {/* Previous Button */}
                {allImages.length > 1 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handlePrevImage();
                    }}
                    className="absolute left-2 sm:-left-5 top-1/2 -translate-y-1/2 size-11 rounded-full bg-black/70 hover:bg-black/95 text-white/90 hover:text-white border border-white/20 backdrop-blur-md flex items-center justify-center transition-all shadow-xl hover:scale-110 active:scale-95 z-20"
                    title="Previous image (Left arrow)"
                  >
                    <ChevronLeft className="size-6" />
                  </button>
                )}

                {/* Next Button */}
                {allImages.length > 1 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleNextImage();
                    }}
                    className="absolute right-2 sm:-right-5 top-1/2 -translate-y-1/2 size-11 rounded-full bg-black/70 hover:bg-black/95 text-white/90 hover:text-white border border-white/20 backdrop-blur-md flex items-center justify-center transition-all shadow-xl hover:scale-110 active:scale-95 z-20"
                    title="Next image (Right arrow)"
                  >
                    <ChevronRight className="size-6" />
                  </button>
                )}
              </div>

              {/* Thumbnail Strip (if multiple images) */}
              {allImages.length > 1 && (
                <div className="flex items-center justify-center gap-2 mt-4 max-w-full overflow-x-auto py-1 px-3 bg-black/50 backdrop-blur-md rounded-2xl border border-white/10 shadow-lg">
                  {allImages.map((img, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setPreviewIndex(i)}
                      className={cn(
                        "size-12 rounded-lg overflow-hidden border-2 transition-all shrink-0",
                        previewIndex === i
                          ? "border-blue-500 ring-2 ring-blue-500/50 scale-105 opacity-100"
                          : "border-transparent opacity-50 hover:opacity-90 hover:scale-100"
                      )}
                    >
                      <img
                        src={img.src}
                        alt={`thumb-${i}`}
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ── QUICK-CREATE SHEETS & DIALOGS ─────────────────────────────── */}
      <BrandSheet
        open={showBrandSheet}
        onOpenChange={setShowBrandSheet}
        session={session}
        onSuccess={(newBrand) => {
          setOptions((prev) => ({ ...prev, brands: [...prev.brands, newBrand] }));
          setB("brand_id", newBrand.id);
          toast.success(`Brand "${newBrand.name}" created and selected!`);
        }}
      />
      <MainCategorySheet
        open={showMainCategorySheet}
        onOpenChange={setShowMainCategorySheet}
        session={session}
        onSuccess={(newMainCategory) => {
          setOptions((prev) => ({ ...prev, mainCategories: [...prev.mainCategories, newMainCategory] }));
          setB("main_category_id", newMainCategory.id);
          toast.success(`Main Category "${newMainCategory.name}" created and selected!`);
        }}
      />
      <SubCategorySheet
        open={showSubCategorySheet}
        onOpenChange={setShowSubCategorySheet}
        session={session}
        onSuccess={(newSubCategory) => {
          setOptions((prev) => ({ ...prev, subCategories: [...prev.subCategories, newSubCategory] }));
          setB("sub_category_id", newSubCategory.id);
          toast.success(`Sub Category "${newSubCategory.name}" created and selected!`);
        }}
      />
      <UnitDialog
        open={showUnitDialog}
        onOpenChange={setShowUnitDialog}
        session={session}
        onSuccess={(newUnit) => {
          setOptions((prev) => ({ ...prev, units: [...prev.units, newUnit] }));
          setB("unit_id", newUnit.id);
          toast.success(`Base Unit "${newUnit.name || newUnit.short_name}" created and selected!`);
        }}
      />
      <MeasurementUnitDialog
        open={showMeasurementDialog}
        onOpenChange={setShowMeasurementDialog}
        session={session}
        onSuccess={(newMeasurement) => {
          setOptions((prev) => ({ ...prev, measurements: [...prev.measurements, newMeasurement] }));
          setB("measurement_id", newMeasurement.id);
          toast.success(`Measurement "${newMeasurement.name}" created and selected!`);
        }}
      />
      <ContainerDialog
        open={showContainerDialog}
        onOpenChange={setShowContainerDialog}
        session={session}
        onSuccess={(newContainer) => {
          setOptions((prev) => ({ ...prev, containers: [...prev.containers, newContainer] }));
          setB("container_id", newContainer.id);
          toast.success(`Container "${newContainer.name}" created and selected!`);
        }}
      />
      <ModifierGroupDialog
        open={showModifierDialog}
        onOpenChange={setShowModifierDialog}
        session={session}
        onSuccess={(newGroup) => {
          setOptions((prev) => ({
            ...prev,
            modifierGroups: [newGroup, ...(prev.modifierGroups || [])],
          }));
          const cur = basics.modifier_group_ids || [];
          setB("modifier_group_ids", [...cur, newGroup.id]);
          toast.success(`Modifier Group "${newGroup.name}" created and attached!`);
        }}
      />

      {/* Dedicated Shopify-style Price Revision & Batch Cascade Modal */}
      {isEditing && (
        <PriceRevisionDialog
          isOpen={priceRevisionOpen}
          onOpenChange={setPriceRevisionOpen}
          product={initialData}
          initialVariantId={priceRevisionVariantId}
          currencySymbol={currencySymbol}
          onSuccess={handlePriceRevisionSuccess}
        />
      )}

    </div>
  );
}

// Alias export for backward compatibility where ProductForm might still be referenced
export { UnifiedProductForm as ProductForm };

