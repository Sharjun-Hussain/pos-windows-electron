"use client";

import React, { useState, useEffect } from "react";
import CryptoJS from "crypto-js";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Calendar, Building, Users, CreditCard, History,
  Zap, Shield, ShieldAlert, CheckCircle2, XCircle,
  Clock, Mail, Phone, ExternalLink, Activity, Info, Briefcase,
  ShieldCheck, Ban, Tag, DollarSign, Barcode, Loader2, Globe, MapPin,
  Fingerprint, Sparkles, LayoutGrid, Boxes, Landmark, Gift, Database,
  Layout, FileText, Bell, Repeat, PackageCheck,
  BookOpen, Users2, Receipt, Map, QrCode, CloudUpload, Download,
  ShoppingCart, Truck, Wallet, Filter, BarChart3, PieChart, Store,
  Rocket, Crown, AlertCircle, CalendarDays, Lock,
  Trash2, Monitor, Search, ArrowUpRight, Check, X
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { StatusBadge } from "@/components/ui/status-badge";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { usePermission } from "@/hooks/use-permission";
import { PERMISSIONS } from "@/lib/permissions";
import { mutate } from "swr";
import { normalizeToCanonicalIndustry, normalizeToCanonicalSalesModel } from "@/lib/taxonomy";
import { useTenantTaxonomy } from "@/hooks/useTenantTaxonomy";

const MODULES = [
  // Dashboard
  { id: "dashboard_kpi_live", label: "Live KPI Overview", icon: Activity, category: "Analytics" },
  { id: "dashboard_health", label: "Operational Health View", icon: ShieldCheck, category: "Analytics" },
  { id: "dashboard_custom", label: "Custom Dashboard Layout", icon: Layout, category: "Analytics" },
  { id: "reports_basic", label: "Basic Business Reports", icon: BarChart3, category: "Analytics" },
  { id: "reports_advanced", label: "Advanced Analytics Reports", icon: PieChart, category: "Analytics" },

  // POS & Sales
  { id: "pos_billing", label: "POS Billing & Invoices", icon: ShoppingCart, category: "Sales" },
  { id: "pos_advanced", label: "Advanced POS Features", icon: Zap, category: "Sales" },
  { id: "invoice_customization", label: "Customizable Invoices", icon: FileText, category: "Sales" },
  { id: "pos_payments", label: "Split & Multi-Currency", icon: CreditCard, category: "Sales" },
  { id: "pos_offline", label: "Offline Mode Support", icon: Globe, category: "Sales" },

  // Inventory
  { id: "inventory_basic", label: "Stock & Alerts", icon: Bell, category: "Inventory" },
  { id: "inventory_ledger", label: "Advanced Stock Ledger", icon: History, category: "Inventory" },
  { id: "inventory_po", label: "Purchase Orders & Returns", icon: Truck, category: "Inventory" },
  { id: "inventory_transfers", label: "Transfers & Reconciliation", icon: Repeat, category: "Inventory" },
  { id: "inventory_advanced", label: "Batches & Stock Take", icon: PackageCheck, category: "Inventory" },

  // Finance
  { id: "accounting_basic", label: "Basic Financial Ledger", icon: Landmark, category: "Finance" },
  { id: "accounting_ledger_manual", label: "Manual Journal Entries", icon: BookOpen, category: "Finance" },
  { id: "accounting_ledger_customer", label: "Customer Credit Ledgers", icon: Users2, category: "Finance" },
  { id: "accounting_ledger_supplier", label: "Supplier Credit Ledgers", icon: Truck, category: "Finance" },
  { id: "accounting_reconciliation", label: "Bank Reconciliation", icon: Wallet, category: "Finance" },
  { id: "accounting_advanced", label: "P&L, Balance Sheet & Audit", icon: ShieldCheck, category: "Finance" },

  // Operations
  { id: "staff_management", label: "Roles & Permissions", icon: ShieldCheck, category: "Operations" },
  { id: "shift_management", label: "Shift Management", icon: Clock, category: "Operations" },
  { id: "multi_location", label: "Multi-Location Support", icon: Map, category: "Operations" },

  // Tech
  { id: "barcode_customization", label: "Customizable Barcodes", icon: QrCode, category: "System" },
  { id: "backup_manual", label: "Manual Data Backups", icon: Database, category: "System" },
  { id: "backup_automatic", label: "Automated Cloud Backups", icon: CloudUpload, category: "System" },
  { id: "data_export", label: "Advanced Data Export", icon: Download, category: "System" },
];

const InfoCard = ({ icon: Icon, label, value, subValue }) => {
  return (
    <div className="bg-white dark:bg-[#1a1b1e] rounded-xl border border-[#dcdfe3] dark:border-[#2e3035] shadow-[0_1px_0_rgba(0,0,0,0.05)] p-4 hover:border-[#b5b8bb] dark:hover:border-[#3d4047] transition-colors">
      <div className="flex items-center justify-between gap-2 mb-2">
        <p className="text-[12px] font-medium text-[#616161] dark:text-[#9ca3af]">{label}</p>
        <div className="p-1.5 rounded-lg bg-[#f1f2f4] dark:bg-[#222428] text-[#616161] dark:text-[#9ca3af] shrink-0">
          <Icon className="h-3.5 w-3.5" />
        </div>
      </div>
      <div className="flex items-baseline gap-2">
        <p className="text-2xl font-bold tracking-tight text-[#1a1a1a] dark:text-[#f3f4f6]">{value}</p>
        {subValue && (
          <span className="text-[11px] font-medium text-[#616161] dark:text-[#9ca3af] bg-[#f1f2f4] dark:bg-[#222428] px-1.5 py-0.5 rounded">
            {subValue}
          </span>
        )}
      </div>
    </div>
  );
};

const SectionHeader = ({ icon: Icon, title, description, badge }) => {
  return (
    <div className="flex items-start justify-between gap-3 mb-3">
      <div className="flex items-center gap-2.5">
        <div className="p-1.5 rounded-lg bg-[#f1f2f4] dark:bg-[#222428] text-[#616161] dark:text-[#9ca3af] shrink-0">
          <Icon className="w-4 h-4" />
        </div>
        <div>
          <h3 className="text-[13px] font-semibold text-[#1a1a1a] dark:text-[#f3f4f6] tracking-tight flex items-center gap-2">
            {title}
          </h3>
          {description && <p className="text-[12px] text-[#616161] dark:text-[#9ca3af] font-normal leading-snug">{description}</p>}
        </div>
      </div>
      {badge}
    </div>
  );
};

export default function OrganizationDetailSheet({
  organizationId,
  isOpen,
  onOpenChange,
  accessToken,
  onUpdate
}) {
  const { industries, salesModels } = useTenantTaxonomy();
  const { hasPermission } = usePermission();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [plans, setPlans] = useState([]);
  const [isUpdatingPlan, setIsUpdatingPlan] = useState(false);
  const [selectedPlanId, setSelectedPlanId] = useState("");
  const [updateFields, setUpdateFields] = useState({
    status: "Active",
    cycle: "Monthly",
    amount: 0,
    notes: ""
  });
  const [extendingTrial, setExtendingTrial] = useState(false);
  const [trialDays, setTrialDays] = useState(14);
  const [isExtending, setIsExtending] = useState(false);
  // Suspend / restore state
  const [isTogglingStatus, setIsTogglingStatus] = useState(false);
  // Modules tab search
  const [moduleSearch, setModuleSearch] = useState("");
  // Capabilities & v2 Migration State
  const [capabilitySnapshot, setCapabilitySnapshot] = useState(null);
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);
  const [isApprovingSnapshot, setIsApprovingSnapshot] = useState(false);
  const [isApplyingV2, setIsApplyingV2] = useState(false);
  const [isRollingBack, setIsRollingBack] = useState(false);
  const [isUpdatingProfile, setIsUpdatingProfile] = useState(false);
  const [isTogglingFeature, setIsTogglingFeature] = useState(null);
  const [confirmHighRisk, setConfirmHighRisk] = useState(false);
  const [preserveHiddenModules, setPreserveHiddenModules] = useState(false);
  const [profileForm, setProfileForm] = useState({
    industry_key: "retail",
    sales_model: "retail",
    pos_enabled: true,
    b2b_sales_enabled: true
  });

  // Password Reset State
  const [isResetPasswordDialogOpen, setIsResetPasswordDialogOpen] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [isResetting, setIsResetting] = useState(false);
  // Data Reset State
  const [isResetDataDialogOpen, setIsResetDataDialogOpen] = useState(false);
  const [isSuperAdminAuthDialogOpen, setIsSuperAdminAuthDialogOpen] = useState(false);
  const [superAdminPassword, setSuperAdminPassword] = useState("");
  const [resetStatusProgress, setResetStatusProgress] = useState("");
  const [confirmationName, setConfirmationName] = useState("");
  const [isResettingData, setIsResettingData] = useState(false);
  const [keepProducts, setKeepProducts] = useState(false);
  const [keepCategories, setKeepCategories] = useState(false);
  const [keepPartners, setKeepPartners] = useState(false);

  // Define org early so memos can use it
  const org = data?.organization;
  useEffect(() => {
    if (org) {
      setProfileForm({
        industry_key: org.industry_key || normalizeToCanonicalIndustry(org.business_type),
        sales_model: org.sales_model || normalizeToCanonicalSalesModel(org.business_mode),
        pos_enabled: org.pos_enabled !== false,
        b2b_sales_enabled: org.b2b_sales_enabled !== false
      });
      setCapabilitySnapshot(null);
      setConfirmHighRisk(false);
      setPreserveHiddenModules(false);
    }
  }, [org?.id, org?.capability_mode, org?.industry_key, org?.sales_model, org?.pos_enabled, org?.b2b_sales_enabled]);

  // ── Per-org feature overrides (v2) ─────────────────────────────
  // Effective value = explicit override > industry profile default.
  const isV2Org = org?.capability_mode === "v2";
  const activeIndustryKey = org?.industry_key || normalizeToCanonicalIndustry(org?.business_type) || "retail";
  const profileFeatures = React.useMemo(
    () => industries.find((i) => i.key === activeIndustryKey)?.features || [],
    [industries, activeIndustryKey]
  );
  const featureOverrides = org?.capability_overrides?.features || {};
  const featureOverrideState = (key) =>
    key in featureOverrides ? Boolean(featureOverrides[key]) : profileFeatures.includes(key);
  const FEATURE_OVERRIDE_OPTIONS = [
    {
      key: "serial_tracking",
      label: "Serial / IMEI Tracking",
      desc: "Unit-level IMEI tracking on products, GRN intake and POS sales"
    },
    {
      key: "warranty",
      label: "Warranty Management",
      desc: "Warranty periods, QR warranty checks and claim lifecycle"
    },
  ];

  const handlePreviewCapabilities = async () => {
    if (!organizationId || !accessToken) return;
    try {
      setIsLoadingPreview(true);
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/organizations/${organizationId}/capabilities/preview`,
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      const resData = await res.json();
      if (res.ok && resData.status === "success") {
        setCapabilitySnapshot(resData.data);
        toast.success("Capability migration preview snapshot generated.");
      } else {
        toast.error(resData.message || "Failed to generate capability preview.");
      }
    } catch (err) {
      toast.error("Network error while generating capability preview.");
    } finally {
      setIsLoadingPreview(false);
    }
  };

  const handleApproveSnapshot = async () => {
    if (!organizationId || !capabilitySnapshot?.id || !accessToken) return;
    try {
      setIsApprovingSnapshot(true);
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/organizations/${organizationId}/capabilities/approve`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`
          },
          body: JSON.stringify({
            snapshotId: capabilitySnapshot.id,
            confirmHighRisk
          })
        }
      );
      const resData = await res.json();
      if (res.ok && resData.status === "success") {
        setCapabilitySnapshot(resData.data);
        toast.success("Capability snapshot approved successfully.");
      } else {
        toast.error(resData.message || "Failed to approve snapshot.");
      }
    } catch (err) {
      toast.error("Network error while approving snapshot.");
    } finally {
      setIsApprovingSnapshot(false);
    }
  };

  const handleApplyV2 = async () => {
    if (!organizationId || !capabilitySnapshot?.id || !accessToken) return;
    try {
      setIsApplyingV2(true);
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/organizations/${organizationId}/capabilities/apply`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`
          },
          body: JSON.stringify({
            snapshotId: capabilitySnapshot.id,
            preserveHiddenModules
          })
        }
      );
      const resData = await res.json();
      if (res.ok && resData.status === "success") {
        toast.success("Organization successfully upgraded to v2 Capabilities!");
        setCapabilitySnapshot(null);
        await fetchDetails();
        if (onUpdate) onUpdate();
        mutate("/api/v1/capabilities");
      } else {
        toast.error(resData.message || "Failed to apply v2 capabilities.");
      }
    } catch (err) {
      toast.error("Network error while applying v2 capabilities.");
    } finally {
      setIsApplyingV2(false);
    }
  };

  const handleRollback = async () => {
    if (!organizationId || !accessToken) return;
    try {
      setIsRollingBack(true);
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/organizations/${organizationId}/capabilities/rollback`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`
          }
        }
      );
      const resData = await res.json();
      if (res.ok && resData.status === "success") {
        toast.success("Organization rolled back to legacy mode.");
        setCapabilitySnapshot(null);
        await fetchDetails();
        if (onUpdate) onUpdate();
        mutate("/api/v1/capabilities");
      } else {
        toast.error(resData.message || "Failed to rollback organization.");
      }
    } catch (err) {
      toast.error("Network error while rolling back organization.");
    } finally {
      setIsRollingBack(false);
    }
  };

  const handleUpdateTenantProfile = async () => {
    if (!organizationId || !accessToken) return;
    try {
      setIsUpdatingProfile(true);
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/organizations/${organizationId}/tenant-profile`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`
          },
          body: JSON.stringify(profileForm)
        }
      );
      const resData = await res.json();
      if (res.ok && resData.status === "success") {
        toast.success("Tenant taxonomy profile updated successfully.");
        await fetchDetails();
        if (onUpdate) onUpdate();
      } else {
        toast.error(resData.message || "Failed to update tenant profile.");
      }
    } catch (err) {
      toast.error("Network error while updating tenant profile.");
    } finally {
      setIsUpdatingProfile(false);
    }
  };
  const stats = data?.stats;

  const currentBusinessType = React.useMemo(() => {
    if (!org?.business_type) return "";
    const bt = org.business_type.toLowerCase();
    if (bt.includes("retail")) return "Retail";
    if (bt.includes("manufactur")) return "Manufacturing";
    if (bt.includes("jewel")) return "Jewelry";
    if (bt.includes("pharmac")) return "Pharmacy";
    if (bt.includes("restaur")) return "Restaurant";
    if (bt.includes("hardwar")) return "Hardware";
    if (bt.includes("apparel")) return "Apparel";
    if (bt.includes("salon")) return "Salon";
    if (bt.includes("wholesal")) return "Wholesale";
    return org.business_type;
  }, [org?.business_type]);

  const currentBusinessMode = React.useMemo(() => {
    if (!org?.business_mode) return "";
    const bm = org.business_mode.toLowerCase();
    if (bm.includes("retail")) return "Retailer";
    if (bm.includes("wholesal")) return "Wholesaler";
    if (bm.includes("manufactur")) return "Manufacturer";
    if (bm.includes("service")) return "Service";
    return org.business_mode;
  }, [org?.business_mode]);

  useEffect(() => {
    if (isResetDataDialogOpen) {
      setConfirmationName("");
      setKeepProducts(false);
      setKeepCategories(false);
      setKeepPartners(false);
    }
  }, [isResetDataDialogOpen]);

  const isAuthorized = React.useMemo(() => {
    const normalize = (str) => str?.toLowerCase().trim().replace(/[^a-z0-9]/g, '') || '';
    const input = normalize(confirmationName);

    if (!org?.name) return false;

    const targetName = normalize(org.name);
    
    return input.length > 0 && input === targetName;
  }, [confirmationName, org?.name]);

  const fetchDetails = async () => {
    if (!organizationId || !accessToken) return;
    try {
      setLoading(true);
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/organizations/${organizationId}/full-details`,
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      const resData = await response.json();
      if (resData.status === "success") {
        setData(resData.data);
        const org = resData.data.organization;
        setSelectedPlanId(org?.plan_id || "");
        setUpdateFields({
          status: org?.subscription_status || "Active",
          cycle: org?.billing_cycle || "Monthly",
          amount: org?.plan?.price_monthly || 0,
          notes: ""
        });
      }
    } catch (err) {
      toast.error("Structural sync failure: Unable to fetch organization identity.");
    } finally {
      setLoading(false);
    }
  };

  const fetchPlans = async () => {
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/plans`,
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      const resData = await response.json();
      if (resData.status === "success") {
        setPlans(resData.data?.data || []);
      }
    } catch (err) {
      console.error("Failed to fetch plans");
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchDetails();
      fetchPlans();
    }
  }, [isOpen, organizationId]);

  const handleUpdatePlan = async () => {
    if (!selectedPlanId) {
      toast.error("Select a plan first — nothing to update.");
      return;
    }
    try {
      setIsUpdatingPlan(true);
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/organizations/${organizationId}/plan`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({
            plan_id: selectedPlanId,
            subscription_status: updateFields.status,
            billing_cycle: updateFields.cycle,
            amount: updateFields.amount,
            notes: updateFields.notes
          }),
        }
      );
      const resData = await response.json();
      if (resData.status === "success") {
        toast.success("Package updated successfully");
        fetchDetails();
        if (onUpdate) onUpdate();
      } else {
        throw new Error(resData.message);
      }
    } catch (err) {
      toast.error(err.message || "Failed to update package");
    } finally {
      setIsUpdatingPlan(false);
    }
  };

  const handleToggleSuspend = async () => {
    const action = org?.is_active ? "deactivate" : "activate";
    const label = org?.is_active ? "suspend" : "restore";
    if (
      !window.confirm(
        `Are you sure you want to ${label} "${org?.name}"? ` +
          (org?.is_active
            ? "All users of this workspace will be locked out immediately."
            : "Access will be restored per its subscription state.")
      )
    ) {
      return;
    }
    try {
      setIsTogglingStatus(true);
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/organizations/${organizationId}/status/${action}`,
        {
          method: "PATCH",
          headers: { Authorization: `Bearer ${accessToken}` },
        }
      );
      const resData = await response.json();
      if (resData.status === "success") {
        toast.success(`Organization ${org?.is_active ? "suspended" : "restored"} successfully`);
        fetchDetails();
        if (onUpdate) onUpdate();
      } else {
        throw new Error(resData.message);
      }
    } catch (err) {
      toast.error(err.message || "Failed to update organization status");
    } finally {
      setIsTogglingStatus(false);
    }
  };

  const handleToggleShopify = async () => {
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/organizations/${organizationId}/shopify`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      );
      const resData = await response.json();
      if (resData.status === "success") {
        toast.success(`Shopify integration ${resData.data.shopify_enabled ? 'enabled' : 'disabled'} successfully`);
        fetchDetails();
        if (onUpdate) onUpdate();
      } else {
        throw new Error(resData.message);
      }
    } catch (err) {
      toast.error(err.message || "Failed to toggle Shopify integration");
    }
  };

  const handleToggleDaraz = async () => {
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/organizations/${organizationId}/daraz`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      );
      const resData = await response.json();
      if (resData.status === "success") {
        toast.success(`Daraz integration ${resData.data.daraz_enabled ? 'enabled' : 'disabled'} successfully`);
        fetchDetails();
        if (onUpdate) onUpdate();
      } else {
        throw new Error(resData.message);
      }
    } catch (err) {
      toast.error(err.message || "Failed to toggle Daraz integration");
    }
  };

  const handleTogglePostOffice = async () => {
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/organizations/${organizationId}/post-office`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      );
      const resData = await response.json();
      if (resData.status === "success") {
        toast.success(`Post Office integration ${resData.data.post_office_enabled ? 'enabled' : 'disabled'} successfully`);
        fetchDetails();
        if (onUpdate) onUpdate();
      } else {
        throw new Error(resData.message);
      }
    } catch (err) {
      toast.error(err.message || "Failed to toggle Post Office integration");
    }
  };

  const handleToggleCustomEcommerce = async () => {
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/organizations/${organizationId}/customeecommerce`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      );
      const resData = await response.json();
      if (resData.status === "success") {
        toast.success(`Custom E-Commerce integration ${resData.data.custom_ecommerce_enabled ? 'enabled' : 'disabled'} successfully`);
        fetchDetails();
        if (onUpdate) onUpdate();
      } else {
        throw new Error(resData.message);
      }
    } catch (err) {
      toast.error(err.message || "Failed to toggle Custom E-Commerce integration");
    }
  };

  const handleToggleWooCommerce = async () => {
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/organizations/${organizationId}/woocommerce`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      );
      const resData = await response.json();
      if (resData.status === "success") {
        toast.success(`WooCommerce integration ${resData.data.woocommerce_enabled ? 'enabled' : 'disabled'} successfully`);
        fetchDetails();
        if (onUpdate) onUpdate();
      } else {
        throw new Error(resData.message);
      }
    } catch (err) {
      toast.error(err.message || "Failed to toggle WooCommerce integration");
    }
  };

  const handleToggleWhatsApp = async () => {
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/organizations/${organizationId}/whatsapp`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      );
      const resData = await response.json();
      if (resData.status === "success") {
        toast.success(`WhatsApp CRM integration ${resData.data.whatsapp_enabled ? 'enabled' : 'disabled'} successfully`);
        fetchDetails();
        if (onUpdate) onUpdate();
      } else {
        throw new Error(resData.message);
      }
    } catch (err) {
      toast.error(err.message || "Failed to toggle WhatsApp CRM integration");
    }
  };

  const handleToggleTextLk = async () => {
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/organizations/${organizationId}/textlk`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      );
      const resData = await response.json();
      if (resData.status === "success") {
        toast.success(`Text.lk SMS integration ${resData.data.textlk_enabled ? 'enabled' : 'disabled'} successfully`);
        fetchDetails();
        if (onUpdate) onUpdate();
      } else {
        throw new Error(resData.message);
      }
    } catch (err) {
      toast.error(err.message || "Failed to toggle Text.lk SMS integration");
    }
  };

  const handleToggleLoyalty = async () => {
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/organizations/${organizationId}/loyalty`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      );
      const resData = await response.json();
      if (resData.status === "success") {
        toast.success(`Customer Loyalty system ${resData.data.loyalty_enabled ? 'enabled' : 'disabled'} successfully`);
        fetchDetails();
        if (onUpdate) onUpdate();
      } else {
        throw new Error(resData.message);
      }
    } catch (err) {
      toast.error(err.message || "Failed to toggle Customer Loyalty system");
    }
  };

  const handleToggleAccounting = async () => {
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/organizations/${organizationId}/accounting`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      );
      const resData = await response.json();
      if (resData.status === "success") {
        toast.success(`Accounting module ${resData.data.accounting_enabled ? 'enabled' : 'disabled'} successfully`);
        fetchDetails();
        if (onUpdate) onUpdate();
      } else {
        throw new Error(resData.message);
      }
    } catch (err) {
      toast.error(err.message || "Failed to toggle Accounting module");
    }
  };

  const handleToggleHrm = async () => {
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/organizations/${organizationId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({ hrm_enabled: !org?.hrm_enabled })
        }
      );
      const resData = await response.json();
      if (resData.status === "success") {
        toast.success(`HRM & Payroll extension ${resData.data.hrm_enabled ? 'enabled' : 'disabled'} successfully`);
        fetchDetails();
        if (onUpdate) onUpdate();
      } else {
        throw new Error(resData.message);
      }
    } catch (err) {
      toast.error(err.message || "Failed to toggle HRM module");
    }
  };

  const handleTogglePos = async () => {
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/organizations/${organizationId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({ pos_enabled: !org?.pos_enabled })
        }
      );
      const resData = await response.json();
      if (resData.status === "success") {
        toast.success(`POS Retail Counter ${resData.data.pos_enabled ? 'enabled' : 'disabled'} successfully`);
        fetchDetails();
        if (onUpdate) onUpdate();
      } else {
        throw new Error(resData.message);
      }
    } catch (err) {
      toast.error(err.message || "Failed to toggle POS module");
    }
  };

  const handleToggleB2b = async () => {
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/organizations/${organizationId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({ b2b_sales_enabled: org?.b2b_sales_enabled === false ? true : false })
        }
      );
      const resData = await response.json();
      if (resData.status === "success") {
        toast.success(`B2B Sales channel ${resData.data.b2b_sales_enabled ? 'enabled' : 'disabled'} successfully`);
        fetchDetails();
        if (onUpdate) onUpdate();
      } else {
        throw new Error(resData.message);
      }
    } catch (err) {
      toast.error(err.message || "Failed to toggle B2B Sales channel");
    }
  };

  const handleToggleProjectManagement = async () => {
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/organizations/${organizationId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({ project_management_enabled: !org?.project_management_enabled })
        }
      );
      const resData = await response.json();
      if (resData.status === "success") {
        toast.success(`Project Management module ${resData.data.project_management_enabled ? 'enabled' : 'disabled'} successfully`);
        fetchDetails();
        mutate(`${process.env.NEXT_PUBLIC_API_BASE_URL}/settings/global`);
        if (onUpdate) onUpdate();
      } else {
        throw new Error(resData.message);
      }
    } catch (err) {
      toast.error(err.message || "Failed to toggle Project Management module");
    }
  };

  const handleToggleCrm = async () => {
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/organizations/${organizationId}/crm`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`,
          },
        }
      );
      const resData = await response.json();
      if (resData.status === "success") {
        toast.success(`Pipeline CRM module ${resData.data.crm_enabled ? 'enabled' : 'disabled'} successfully`);
        fetchDetails();
        mutate(`${process.env.NEXT_PUBLIC_API_BASE_URL}/settings/global`);
        if (onUpdate) onUpdate();
      } else {
        throw new Error(resData.message);
      }
    } catch (err) {
      toast.error(err.message || "Failed to toggle CRM module");
    }
  };

  const handleUpdateBusinessProfile = async (field, value) => {
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/organizations/${organizationId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({ [field]: value })
        }
      );
      const resData = await response.json();
      if (resData.status === "success") {
        toast.success(`${field === 'business_type' ? 'Business Category' : 'Operation Mode'} updated successfully`);
        fetchDetails();
        if (onUpdate) onUpdate();
      } else {
        throw new Error(resData.message);
      }
    } catch (err) {
      toast.error(err.message || `Failed to update ${field}`);
    }
  };

  // Per-organization feature overrides (v2 only). Sent to the governed
  // tenant-profile endpoint — the generic org PATCH rejects overrides.
  // Backend merges shallowly, so sending a single feature key is safe.
  const handleToggleFeatureOverride = async (featureKey, value) => {
    try {
      setIsTogglingFeature(featureKey);
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/organizations/${organizationId}/tenant-profile`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({
            capability_overrides: { features: { [featureKey]: value } }
          })
        }
      );
      const resData = await response.json();
      if (response.ok && resData.status === "success") {
        toast.success(
          value
            ? `Feature "${featureKey}" enabled for this organization`
            : `Feature "${featureKey}" disabled for this organization`
        );
        fetchDetails();
        if (onUpdate) onUpdate();
        mutate(`${process.env.NEXT_PUBLIC_API_BASE_URL}/capabilities`);
      } else {
        throw new Error(resData.message || "Failed to update feature override");
      }
    } catch (err) {
      toast.error(err.message || "Failed to update feature override");
    } finally {
      setIsTogglingFeature(null);
    }
  };

  const handleToggleBackup = async () => {
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/organizations/${organizationId}/backup`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      );
      const resData = await response.json();
      if (resData.status === "success") {
        toast.success(`Automated Backup ${resData.data.backup_enabled ? 'enabled' : 'disabled'} successfully`);
        fetchDetails();
        if (onUpdate) onUpdate();
      } else {
        throw new Error(resData.message);
      }
    } catch (err) {
      toast.error(err.message || "Failed to toggle Automated Backup");
    }
  };

  const handleUpdateBackupPolicy = async (updates) => {
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/backups/admin/${organizationId}/config`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify(updates),
        }
      );
      const resData = await response.json();
      if (resData.status === "success") {
        toast.success("Organization backup policy updated successfully");
        fetchDetails();
        if (onUpdate) onUpdate();
      } else {
        throw new Error(resData.message);
      }
    } catch (err) {
      toast.error(err.message || "Failed to update backup policy");
    }
  };

  const handleExtendTrial = async () => {
    if (!trialDays || isNaN(trialDays) || trialDays <= 0) {
      toast.error("Please enter a valid number of days");
      return;
    }

    try {
      setIsExtending(true);
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/organizations/${organizationId}/extend-trial`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({ days: trialDays }),
        }
      );

      const resData = await response.json();

      if (response.ok) {
        toast.success(`Trial extended by ${trialDays} days`);
        setExtendingTrial(false);
        fetchDetails();
        if (onUpdate) onUpdate();
      } else {
        toast.error(resData.message || "Failed to extend trial");
      }
    } catch (err) {
      toast.error("An error occurred while extending the trial");
    } finally {
      setIsExtending(false);
    }
  };

  const handleToggleModule = async (moduleKey) => {
    try {
      const newOverrides = { ...(org.module_overrides || {}) };

      if (newOverrides[moduleKey] === undefined || newOverrides[moduleKey] === null) {
        const planFeatures = org.plan?.features || [];
        const isCurrentlyEnabled = planFeatures.includes(moduleKey);
        newOverrides[moduleKey] = !isCurrentlyEnabled;
      } else {
        newOverrides[moduleKey] = !newOverrides[moduleKey];
        const planFeatures = org.plan?.features || [];
        const isPlanEnabled = planFeatures.includes(moduleKey);
        if (newOverrides[moduleKey] === isPlanEnabled) {
          delete newOverrides[moduleKey];
        }
      }

      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/organizations/${organizationId}/modules`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({ module_overrides: newOverrides }),
        }
      );
      const resData = await response.json();
      if (resData.status === "success") {
        toast.success(`Module override updated`);
        fetchDetails();
      }
    } catch (err) {
      toast.error("Failed to update module override");
    }
  };

  const handleResetPassword = async () => {
    if (!newPassword || newPassword.length < 6) {
      toast.error("Security Protocol: Password must be at least 6 characters for institutional compliance.");
      return;
    }

    try {
      setIsResetting(true);
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/organizations/${organizationId}/reset-admin-password`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({ password: newPassword }),
        }
      );

      const resData = await response.json();
      if (resData.status === "success") {
        toast.success(resData.message || "Administrative credentials successfully synchronized.");
        setIsResetPasswordDialogOpen(false);
        setNewPassword("");
      } else {
        throw new Error(resData.message || "Credential synchronization failed.");
      }
    } catch (err) {
      toast.error(err.message || "Failed to reset admin password");
    } finally {
      setIsResetting(false);
    }
  };

  const handleResetData = async () => {
    if (!organizationId) {
      toast.error("System Error: Organization identity is missing. Please refresh and try again.");
      return;
    }

    if (!isAuthorized) {
      toast.error(`Security Protocol Violation: You must type the organization name "${org?.name}" to confirm.`);
      return;
    }
    
    if (!superAdminPassword) {
      toast.error("Super Admin password is required.");
      return;
    }

    let progressInterval;
    try {
      setIsResettingData(true);
      setResetStatusProgress("Connecting to secure database...");
      
      const statusMessages = [
        "Wiping Sales and Transactions...",
        "Erasing Inventory and Stock History...",
        "Purging Financial Ledgers...",
        "Removing Partner Records...",
        "Finalizing Transaction Commit...",
        "Validating Purge Success..."
      ];
      let msgIndex = 0;
      progressInterval = setInterval(() => {
        if (msgIndex < statusMessages.length) {
          setResetStatusProgress(statusMessages[msgIndex]);
          msgIndex++;
        }
      }, 700);
      
      const secretKey = process.env.NEXT_PUBLIC_ENCRYPTION_KEY || 'default-secret-key-123';
      const encryptedAdminPassword = CryptoJS.AES.encrypt(superAdminPassword, secretKey).toString();

      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/organizations/${organizationId}/reset-data`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({
            confirmation: "Institutional Safety Operations",
            keepProducts,
            keepCategories: keepCategories || keepProducts,
            keepPartners,
            encryptedAdminPassword
          }),
        }
      );

      clearInterval(progressInterval);
      setResetStatusProgress("Complete!");

      const resData = await response.json();
      if (resData.status === "success") {
        toast.success("Institutional Reset Successful: All transactional and master data has been wiped.");
        setIsSuperAdminAuthDialogOpen(false);
        setSuperAdminPassword("");
        setConfirmationName("");
        fetchDetails();
      } else {
        throw new Error(resData.message || "Reset failure.");
      }
    } catch (err) {
      toast.error(err.message || "A system error occurred during the reset protocol.");
    } finally {
      if (progressInterval) clearInterval(progressInterval);
      setIsResettingData(false);
    }
  };

  const appsList = [
    { id: "shopify", label: "Shopify Integration", description: "Multi-channel inventory synchronization", icon: Zap, color: "blue", enabled: org?.shopify_enabled, handler: handleToggleShopify },
    { id: "woocommerce", label: "WooCommerce Integration", description: "WordPress WooCommerce two-way sync (products, stock, orders)", icon: Store, color: "purple", enabled: org?.woocommerce_enabled, handler: handleToggleWooCommerce },
    { id: "daraz", label: "Daraz Integration", description: "Daraz sales channel and synchronization", icon: Store, color: "orange", enabled: org?.daraz_enabled, handler: handleToggleDaraz },
    { id: "post_office", label: "Post Office Integration", description: "Post Office manual sales processing & tracking", icon: Store, color: "rose", enabled: org?.post_office_enabled, handler: handleTogglePostOffice },
    { id: "pos", label: "Retail Counter Point of Sale (POS)", description: "Retail counter checkout, barcodes, and cash register", icon: ShoppingCart, color: "emerald", enabled: org?.pos_enabled !== false, handler: handleTogglePos },
    { id: "b2b", label: "B2B Commercial Sales & Orders", description: "Quotations, Sales Orders, Delivery Notes, and Wholesale Invoices", icon: Briefcase, color: "blue", enabled: org?.b2b_sales_enabled !== false, handler: handleToggleB2b },
    { id: "hrm", label: "HRM & Payroll", description: "Self-contained human resources and microservice orchestration", icon: Users2, color: "teal", enabled: org?.hrm_enabled, handler: handleToggleHrm },
    { id: "custom_ecommerce", label: "Custom E-Commerce", description: "Direct headless e-commerce inventory sync & webhook engine", icon: Store, color: "purple", enabled: org?.custom_ecommerce_enabled, handler: handleToggleCustomEcommerce },
    { id: "whatsapp", label: "WhatsApp CRM", description: "Supplier communication & template engine", icon: Phone, color: "emerald", enabled: org?.whatsapp_enabled, handler: handleToggleWhatsApp },
    { id: "textlk", label: "Text.lk SMS", description: "Sri Lankan SMS broadcasting & template engine", icon: Zap, color: "indigo", enabled: org?.textlk_enabled, handler: handleToggleTextLk },
    { id: "loyalty", label: "Customer Loyalty", description: "Point tracking & reward redemption system", icon: Gift, color: "amber", enabled: org?.loyalty_enabled, handler: handleToggleLoyalty },
    { id: "accounting", label: "Accounting Module", description: "General ledger, double-entry journals & financial reporting", icon: Landmark, color: "emerald", enabled: org?.accounting_enabled, handler: handleToggleAccounting },
    { id: "project_management", label: "Project Management", description: "Projects, Phases, BOQ & Site Labour tracking", icon: Briefcase, color: "orange", enabled: org?.project_management_enabled, handler: handleToggleProjectManagement },
    { id: "crm", label: "Pipeline CRM", description: "Sales pipelines, Kanban Deals & Leads", icon: Users, color: "pink", enabled: org?.crm_enabled, handler: handleToggleCrm },
  ];

  return (
    <Sheet open={isOpen} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-3xl md:max-w-4xl lg:max-w-5xl xl:max-w-6xl p-0 overflow-hidden flex flex-col rounded-l-2xl border-l border-border bg-[#f1f2f4] dark:bg-[#0f0f11] shadow-2xl">

        {/* Clean Header */}
        <SheetHeader className="relative px-6 py-5 bg-card border-b border-border/70 shrink-0">
          <div className="flex items-center gap-4 relative z-10 pr-8">
            <div className="h-13 w-13 rounded-xl bg-muted/40 border border-border flex items-center justify-center shrink-0">
              {org?.logo ? (
                <img
                  src={`${(process.env.NEXT_PUBLIC_API_BASE_URL || "").replace('/api/v1', '')}/${org.logo}`}
                  alt="Logo"
                  className="h-9 w-9 object-contain rounded-md"
                />
              ) : (
                <Building className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />
              )}
            </div>
            
            <div className="flex-1 min-w-0 space-y-1">
              <div className="flex items-center gap-2.5 flex-wrap">
                <SheetTitle className="text-xl font-bold tracking-tight text-foreground truncate">
                  {loading ? "Synchronizing..." : (org?.name || "No Name")}
                </SheetTitle>
                {org && <StatusBadge value={org.is_active} />}
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                <Badge variant="outline" className="bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400 border-emerald-200 dark:border-emerald-500/20 font-semibold text-[11px] px-2 py-0.5 rounded-md flex items-center gap-1">
                  <Briefcase className="w-3 h-3" />
                  {org?.business_type || "Retail"}
                </Badge>
                <Badge variant="outline" className="bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-400 border-blue-200 dark:border-blue-500/20 font-semibold text-[11px] px-2 py-0.5 rounded-md flex items-center gap-1">
                  <Layout className="w-3 h-3" />
                  {org?.business_mode || "Retailer"}
                </Badge>
                {org?.plan?.name && (
                  <Badge variant="outline" className="bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400 border-amber-200 dark:border-amber-500/20 font-semibold text-[11px] px-2 py-0.5 rounded-md flex items-center gap-1">
                    <Crown className="w-3 h-3" />
                    {org.plan.name}
                  </Badge>
                )}
                {org?.signup_method === "google" || org?.google_id ? (
                  <Badge variant="outline" className="bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-400 border-red-200 dark:border-red-500/20 font-semibold text-[11px] px-2 py-0.5 rounded-md flex items-center gap-1.5">
                    <svg className="w-3 h-3 shrink-0" viewBox="0 0 24 24">
                      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                    </svg>
                    Google
                  </Badge>
                ) : (
                  <Badge variant="outline" className="bg-purple-50 text-purple-700 dark:bg-purple-500/10 dark:text-purple-400 border-purple-200 dark:border-purple-500/20 font-semibold text-[11px] px-2 py-0.5 rounded-md flex items-center gap-1.5">
                    <Lock className="w-3 h-3" />
                    Email / Password
                  </Badge>
                )}
              </div>
            </div>
          </div>
        </SheetHeader>

        {/* Scrollable Container with Shopify-style Navigation Tabs */}
        <div className="flex-1 overflow-y-auto no-scrollbar pb-10">
          <Tabs defaultValue="profile" className="w-full">
            <div className="px-6 sticky top-0 bg-background/95 backdrop-blur z-20 pt-2 border-b border-border/70">
              <TabsList className="bg-transparent h-10 w-full justify-start p-0 border-b-0 space-x-2">
                <TabsTrigger
                  value="profile"
                  className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-[#005bd3] dark:data-[state=active]:border-[#4790fd] data-[state=active]:text-[#005bd3] dark:data-[state=active]:text-[#4790fd] rounded-none font-semibold text-xs h-full px-3 transition-all gap-1.5 text-muted-foreground hover:text-foreground"
                >
                  <Activity className="h-3.5 w-3.5" /> Profile
                </TabsTrigger>
                <TabsTrigger
                  value="billing"
                  className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-[#005bd3] dark:data-[state=active]:border-[#4790fd] data-[state=active]:text-[#005bd3] dark:data-[state=active]:text-[#4790fd] rounded-none font-semibold text-xs h-full px-3 transition-all gap-1.5 text-muted-foreground hover:text-foreground"
                >
                  <CreditCard className="h-3.5 w-3.5" /> Billing
                </TabsTrigger>
                <TabsTrigger
                  value="modules"
                  className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-[#005bd3] dark:data-[state=active]:border-[#4790fd] data-[state=active]:text-[#005bd3] dark:data-[state=active]:text-[#4790fd] rounded-none font-semibold text-xs h-full px-3 transition-all gap-1.5 text-muted-foreground hover:text-foreground"
                >
                  <Boxes className="h-3.5 w-3.5" /> Modules
                </TabsTrigger>
                <TabsTrigger
                  value="capabilities"
                  className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-[#005bd3] dark:data-[state=active]:border-[#4790fd] data-[state=active]:text-[#005bd3] dark:data-[state=active]:text-[#4790fd] rounded-none font-semibold text-xs h-full px-3 transition-all gap-1.5 text-muted-foreground hover:text-foreground"
                >
                  <Sparkles className="h-3.5 w-3.5" /> Capabilities
                </TabsTrigger>
                <TabsTrigger
                  value="history"
                  className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-[#005bd3] dark:data-[state=active]:border-[#4790fd] data-[state=active]:text-[#005bd3] dark:data-[state=active]:text-[#4790fd] rounded-none font-semibold text-xs h-full px-3 transition-all gap-1.5 text-muted-foreground hover:text-foreground"
                >
                  <History className="h-3.5 w-3.5" /> Audit Log
                </TabsTrigger>
              </TabsList>
            </div>

            <div className="px-6 mt-5">
              <TabsContent value="profile" className="space-y-6 mt-0 outline-none animate-in fade-in slide-in-from-bottom-2 duration-300">

                {/* Stats Section */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <InfoCard icon={LayoutGrid} label="Active Branches" value={stats?.totalBranches || 0} subValue="Branches" accent="emerald" />
                  <InfoCard icon={Users} label="Total Members" value={stats?.totalUsers || 0} subValue="Users" accent="blue" />
                  <InfoCard icon={CreditCard} label="Plan Cycle" value={org?.billing_cycle || "Monthly"} subValue={org?.subscription_status || "Active"} accent="purple" />
                  <InfoCard icon={Sparkles} label="Architecture" value={(org?.capability_mode || "Legacy").toUpperCase()} subValue="Engine" accent="amber" />
                </div>

                <div className="border-t border-border/50 my-4" />

                {/* Administrative Control Section */}
                <div className="space-y-3">
                  <SectionHeader icon={Zap} title="Administrative Controls" description="Manage fundamental organizational access, credentials and security state" />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* Reset Admin Password Button */}
                    <Button
                      variant="outline"
                      onClick={() => setIsResetPasswordDialogOpen(true)}
                      className="justify-between h-12 border-border/80 bg-card hover:bg-muted/40 font-semibold text-xs rounded-xl group transition-all shadow-xs px-4"
                    >
                      <div className="flex items-center gap-2.5 text-foreground">
                        <div className="p-1.5 rounded-lg bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-400 border border-blue-200 dark:border-blue-500/20">
                          <Lock className="h-4 w-4" />
                        </div>
                        <span>Reset Admin Password</span>
                      </div>
                      <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground group-hover:text-foreground transition-all" />
                    </Button>

                    {/* Suspend / Restore Organization Button */}
                    <Button
                      variant="outline"
                      onClick={handleToggleSuspend}
                      disabled={isTogglingStatus}
                      className={cn(
                        "justify-between h-12 border-border/80 bg-card font-semibold text-xs rounded-xl group transition-all shadow-xs px-4",
                        org?.is_active 
                          ? "hover:bg-rose-50/50 dark:hover:bg-rose-500/10 hover:border-rose-300" 
                          : "hover:bg-emerald-50/50 dark:hover:bg-emerald-500/10 hover:border-emerald-300"
                      )}
                    >
                      <div className="flex items-center gap-2.5">
                        <div className={cn(
                          "p-1.5 rounded-lg border",
                          org?.is_active 
                            ? "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/10 dark:text-rose-400 dark:border-rose-500/20" 
                            : "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20"
                        )}>
                          {isTogglingStatus ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : org?.is_active ? (
                            <ShieldAlert className="h-4 w-4" />
                          ) : (
                            <ShieldCheck className="h-4 w-4" />
                          )}
                        </div>
                        <span className={cn(org?.is_active ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400")}>
                          {isTogglingStatus
                            ? "Updating..."
                            : org?.is_active
                              ? "Suspend Organization"
                              : "Restore Organization"}
                        </span>
                      </div>
                      <div className={cn("size-2 rounded-full", org?.is_active ? "bg-rose-500" : "bg-emerald-500")} />
                    </Button>
                  </div>
                </div>

                <div className="border-t border-border/50 my-4" />

                {/* App Activation Section */}
                <div className="space-y-4">
                  <SectionHeader icon={Boxes} title="Connected Applications" description="Authorize third-party integrations and modular business tools" />

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {appsList.map((app) => {
                      const IconComp = app.icon;
                      const colorStyles = {
                        blue: "bg-blue-500/10 text-blue-600 border-blue-500/20",
                        orange: "bg-orange-500/10 text-orange-600 border-orange-500/20",
                        red: "bg-red-500/10 text-red-600 border-red-500/20",
                        emerald: "bg-emerald-500/10 text-emerald-600 border-emerald-500/20",
                        teal: "bg-teal-500/10 text-teal-600 border-teal-500/20",
                        purple: "bg-purple-500/10 text-purple-600 border-purple-500/20",
                        indigo: "bg-indigo-500/10 text-indigo-600 border-indigo-500/20",
                        amber: "bg-amber-500/10 text-amber-600 border-amber-500/20",
                        pink: "bg-pink-500/10 text-pink-600 border-pink-500/20",
                        rose: "bg-rose-500/10 text-rose-600 border-rose-500/20",
                      };

                      return (
                        <div key={app.id} className="flex items-center justify-between p-3.5 rounded-xl border border-border/80 bg-card">
                          <div className="flex items-center gap-3 min-w-0 pr-2">
                            <div className={cn("p-2 rounded-lg border shrink-0", colorStyles[app.color] || colorStyles.emerald)}>
                              <IconComp className="h-4 w-4" />
                            </div>
                            <div className="min-w-0">
                              <h4 className="text-xs font-semibold text-foreground truncate">{app.label}</h4>
                              <p className="text-[11px] text-muted-foreground truncate">{app.description}</p>
                            </div>
                          </div>
                          <Button
                            size="sm"
                            variant={app.enabled ? "destructive" : "outline"}
                            onClick={app.handler}
                            className="h-7 rounded-lg font-semibold text-[11px] px-3 shrink-0"
                          >
                            {app.enabled ? "Disable" : "Enable"}
                          </Button>
                        </div>
                      );
                    })}

                    {/* Chatwoot CRM Coming Soon Card */}
                    <div className="flex items-center justify-between p-3.5 rounded-xl border border-border/60 bg-muted/20 opacity-70">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="p-2 rounded-lg bg-blue-500/10 text-blue-600 border border-blue-500/20 shrink-0">
                          <Monitor className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <h4 className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                            Chatwoot CRM
                            <span className="text-[9px] font-bold text-amber-600 bg-amber-500/10 px-1 py-0.2 rounded border border-amber-500/20 uppercase">In Dev</span>
                          </h4>
                          <p className="text-[11px] text-muted-foreground truncate">Staff Single Sign-On</p>
                        </div>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={true}
                        className="h-7 rounded-lg font-medium text-[11px] px-2.5 cursor-not-allowed opacity-60 shrink-0"
                      >
                        Coming Soon
                      </Button>
                    </div>
                  </div>

                  {/* Backup Provisioning Section */}
                  {hasPermission(PERMISSIONS.BACKUP_ADMIN) && (
                    <div className="space-y-3 pt-1">
                      <div className="flex items-center justify-between p-3.5 rounded-xl border border-border/80 bg-card">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="p-2 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 shrink-0">
                            <Database className="h-4 w-4" />
                          </div>
                          <div>
                            <h4 className="text-xs font-semibold text-foreground">Backup Provisioning</h4>
                            <p className="text-[11px] text-muted-foreground">Master switch for organization backup services</p>
                          </div>
                        </div>
                        <Button
                          size="sm"
                          variant={org?.backup_enabled ? "destructive" : "outline"}
                          onClick={handleToggleBackup}
                          className="h-7 rounded-lg font-semibold text-[11px] px-3 shrink-0"
                        >
                          {org?.backup_enabled ? "Disable" : "Enable"}
                        </Button>
                      </div>

                      {org?.backup_enabled && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pl-2">
                          <div className="flex items-center justify-between p-3 rounded-lg border border-border/60 bg-muted/20">
                            <div className="space-y-0.5">
                              <p className="text-xs font-semibold text-foreground">Manual Downloads</p>
                              <p className="text-[10px] text-muted-foreground">Allow user export</p>
                            </div>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7 rounded-lg"
                              onClick={() => handleUpdateBackupPolicy({ manual_download_enabled: !org.manual_download_enabled })}
                            >
                              <div className={cn(
                                "size-4 rounded-md border flex items-center justify-center transition-all",
                                org.manual_download_enabled ? "bg-emerald-600 border-emerald-600 text-white" : "border-muted-foreground/40"
                              )}>
                                {org.manual_download_enabled && <Check className="h-3 w-3 stroke-[3]" />}
                              </div>
                            </Button>
                          </div>

                          <div className="flex items-center justify-between p-3 rounded-lg border border-border/60 bg-muted/20">
                            <div className="space-y-0.5">
                              <p className="text-xs font-semibold text-foreground">Auto Snapshots</p>
                              <p className="text-[10px] text-muted-foreground">Periodic background runs</p>
                            </div>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7 rounded-lg"
                              onClick={() => handleUpdateBackupPolicy({ auto_backup_enabled: !org.auto_backup_enabled })}
                            >
                              <div className={cn(
                                "size-4 rounded-md border flex items-center justify-center transition-all",
                                org.auto_backup_enabled ? "bg-indigo-600 border-indigo-600 text-white" : "border-muted-foreground/40"
                              )}>
                                {org.auto_backup_enabled && <Check className="h-3 w-3 stroke-[3]" />}
                              </div>
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="border-t border-border/50 my-6" />

                {/* General Information Section */}
                <div className="space-y-4">
                  <SectionHeader icon={Info} title="General Information" description="Registered contact details and business profile operational settings" />

                  <div className="p-4 rounded-xl border border-border/80 bg-card space-y-4">
                    {/* Read-Only Info Fields Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                      {[
                        { icon: Mail, label: "Email Address", value: org?.email || "N/A" },
                        { icon: Phone, label: "Phone Number", value: org?.phone || "N/A" },
                        { icon: MapPin, label: "Address", value: org?.address || "N/A" },
                        { icon: Calendar, label: "Member Since", value: org?.created_at ? new Date(org.created_at).toLocaleDateString('en-US', { dateStyle: 'medium' }) : "N/A" }
                      ].map((item, idx) => (
                        <div key={idx} className="space-y-1 p-2.5 rounded-lg border border-border/60 bg-muted/20">
                          <div className="flex items-center gap-1.5 text-muted-foreground">
                            <item.icon className="h-3.5 w-3.5 text-emerald-600" />
                            <span className="text-[11px] font-semibold">{item.label}</span>
                          </div>
                          <p className="text-xs font-semibold text-foreground truncate pl-5">{item.value}</p>
                        </div>
                      ))}
                    </div>

                    <div className="border-t border-border/40 pt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {/* Business Category Dropdown */}
                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-muted-foreground block">Business Category</label>
                        <Select 
                          value={org?.industry_key || normalizeToCanonicalIndustry(currentBusinessType)} 
                          onValueChange={(val) => handleUpdateBusinessProfile('business_type', val)}
                        >
                          <SelectTrigger className="w-full h-9 rounded-lg border-border/80 bg-background text-xs font-medium">
                            <SelectValue placeholder="Select Category" />
                          </SelectTrigger>
                          <SelectContent className="max-h-72">
                            {industries.map((ind) => (
                              <SelectItem key={ind.key} value={ind.key} className="text-xs">{ind.label}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      {/* Operational Style Dropdown */}
                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-muted-foreground block">Operational Style</label>
                        <Select 
                          value={org?.sales_model || normalizeToCanonicalSalesModel(currentBusinessMode)} 
                          onValueChange={(val) => handleUpdateBusinessProfile('business_mode', val)}
                        >
                          <SelectTrigger className="w-full h-9 rounded-lg border-border/80 bg-background text-xs font-medium">
                            <SelectValue placeholder="Select Style" />
                          </SelectTrigger>
                          <SelectContent>
                            {salesModels.map((sm) => (
                              <SelectItem key={sm.key} value={sm.key} className="text-xs">{sm.label}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    {/* Per-org feature overrides (v2) — flip optional industry
                        features for shops that straddle categories, e.g. a
                        hardware store that sells warranted electronics. */}
                    {isV2Org && (
                      <div className="border-t border-border/40 pt-3 space-y-2">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-semibold text-muted-foreground">Feature Overrides</label>
                          <span className="text-[10px] text-muted-foreground">
                            Profile default: {profileFeatures.length > 0 ? profileFeatures.join(", ") : "none"}
                          </span>
                        </div>
                        {FEATURE_OVERRIDE_OPTIONS.map((feat) => (
                          <div
                            key={feat.key}
                            className="flex items-center justify-between gap-3 p-2.5 rounded-lg border border-border/60 bg-muted/20"
                          >
                            <div className="space-y-0.5 min-w-0">
                              <p className="text-xs font-semibold text-foreground">{feat.label}</p>
                              <p className="text-[10.5px] text-muted-foreground">{feat.desc}</p>
                            </div>
                            <Switch
                              checked={featureOverrideState(feat.key)}
                              disabled={isTogglingFeature !== null}
                              onCheckedChange={(checked) => handleToggleFeatureOverride(feat.key, checked)}
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="border-t border-border/50 my-6" />

                {/* Institutional Reset Section (Danger Zone) */}
                <div className="space-y-4 pt-2">
                  <SectionHeader
                    icon={ShieldAlert}
                    iconColor="rose"
                    title="Danger Zone"
                    description="Irreversible actions that will affect your organization's data"
                  />

                  <div className="p-5 rounded-2xl border border-rose-500/30 bg-rose-500/5 dark:bg-rose-950/20 space-y-4">
                    <div className="flex items-start gap-3">
                      <AlertCircle className="h-5 w-5 text-rose-600 dark:text-rose-400 mt-0.5 shrink-0" />
                      <div className="space-y-1">
                        <p className="text-xs font-bold text-rose-900 dark:text-rose-300">Reset Organization Data</p>
                        <p className="text-[11px] font-medium text-rose-700/80 dark:text-rose-300/80 leading-relaxed">
                          This will permanently delete all sales, products, stock history, and financial records for this organization.
                          <span className="font-bold underline ml-1 text-rose-900 dark:text-rose-200">All staff accounts except the primary admin will be removed.</span>
                        </p>
                      </div>
                    </div>
                    <Button
                      variant="destructive"
                      onClick={() => setIsResetDataDialogOpen(true)}
                      className="w-full sm:w-auto h-9 font-semibold bg-rose-600 hover:bg-rose-700 text-white text-xs rounded-lg shadow-xs transition-all flex items-center justify-center gap-2 px-4"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Reset All Data
                    </Button>
                  </div>
                </div>

              </TabsContent>

              <TabsContent value="billing" className="space-y-5 mt-0 outline-none animate-in fade-in slide-in-from-bottom-2 duration-300">
                {/* Subscription Header - Polaris Style */}
                <div className="bg-white dark:bg-[#1a1b1e] rounded-xl border border-[#dcdfe3] dark:border-[#2e3035] shadow-[0_1px_0_rgba(0,0,0,0.05)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <div className="p-1.5 rounded-md bg-[#f1f2f4] dark:bg-[#25272c] text-[#303030] dark:text-[#d1d5db]">
                        <Rocket className="h-3.5 w-3.5" />
                      </div>
                      <span className="text-[11px] font-semibold text-[#616161] dark:text-[#9ca3af] uppercase tracking-wider">Current Subscription</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <h3 className="text-xl font-bold text-[#1a1a1a] dark:text-[#f3f4f6] tracking-tight">
                        {org?.plan?.name || org?.subscription_tier || "No Active Plan"}
                      </h3>
                      <Badge
                        variant={(() => {
                          const past = org?.subscription_expiry_date && new Date(org.subscription_expiry_date).getTime() < Date.now();
                          if (org?.subscription_status === 'Expired' || (past && org?.subscription_status !== 'Trial')) return 'destructive';
                          if (org?.subscription_status === 'Active') return 'default';
                          return 'secondary';
                        })()}
                        className="px-2.5 py-0.5 font-semibold text-[11px] rounded-md shadow-none"
                      >
                        {(() => {
                          const past = org?.subscription_expiry_date && new Date(org.subscription_expiry_date).getTime() < Date.now();
                          if (past && org?.subscription_status !== 'Suspended') return 'Expired';
                          return org?.subscription_status || "N/A";
                        })()}
                      </Badge>
                      <Badge variant="outline" className="px-2 py-0.5 text-[11px] font-medium border-[#dcdfe3] dark:border-[#2e3035] text-[#616161] dark:text-[#9ca3af] rounded-md">
                        {org?.billing_cycle || "Monthly"} Cycle
                      </Badge>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 text-xs font-medium text-[#616161] dark:text-[#9ca3af] bg-[#fafafa] dark:bg-[#222428] px-3 py-1.5 rounded-lg border border-[#e1e3e5] dark:border-[#2e3035]">
                    <Clock className="h-3.5 w-3.5 text-[#616161] dark:text-[#9ca3af]" />
                    {(() => {
                      const expiryMs = org?.subscription_expiry_date
                        ? new Date(org.subscription_expiry_date).getTime()
                        : NaN;
                      if (!Number.isFinite(expiryMs)) return (<span>Never expires</span>);
                      const isPast = expiryMs < Date.now();
                      return (
                        <span>
                          {isPast ? "Expired: " : "Renews/Expires: "}
                          <span className={isPast ? "font-bold text-rose-600 dark:text-rose-400" : "font-semibold text-[#1a1a1a] dark:text-[#f3f4f6]"}>
                            {new Date(expiryMs).toLocaleDateString()}
                          </span>
                        </span>
                      );
                    })()}
                  </div>
                </div>

                {/* Plan Update Section - Polaris Style */}
                <div className="bg-white dark:bg-[#1a1b1e] rounded-xl border border-[#dcdfe3] dark:border-[#2e3035] shadow-[0_1px_0_rgba(0,0,0,0.05)] p-4 sm:p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-[#e1e3e5] dark:border-[#2e3035] gap-3">
                    <SectionHeader
                      icon={Zap}
                      title="Plan Setup & Synchronization"
                      description="Configure subscription package details, cycle and internal billing reference notes"
                    />
                    <Button
                      onClick={handleUpdatePlan}
                      disabled={isUpdatingPlan}
                      className="bg-[#1a1a1a] dark:bg-white text-white dark:text-[#1a1a1a] hover:bg-[#303030] dark:hover:bg-[#f1f2f4] font-medium text-xs h-8 px-4 rounded-lg shadow-xs transition-colors shrink-0 flex items-center justify-center gap-1.5 self-start sm:self-auto"
                    >
                      {isUpdatingPlan ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5" />}
                      Update Subscription
                    </Button>
                  </div>

                  {/* 4 Columns Grid to maximize horizontal space */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="space-y-1">
                      <label className="text-[12px] font-medium text-[#303030] dark:text-[#d1d5db] block">Select Plan</label>
                      <Select 
                        value={String(selectedPlanId || "")} 
                        onValueChange={(val) => {
                          setSelectedPlanId(val);
                          const chosenPlan = plans.find(p => String(p.id) === String(val));
                          if (chosenPlan) {
                            setUpdateFields(prev => ({
                              ...prev,
                              amount: chosenPlan.price_monthly ?? chosenPlan.price ?? prev.amount
                            }));
                          }
                        }}
                      >
                        <SelectTrigger className="w-full h-9 rounded-lg border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#222428] text-[13px] text-[#1a1a1a] dark:text-[#f3f4f6] hover:border-[#8c9196] focus:border-[#005bd3]">
                          <SelectValue placeholder="Select Plan" />
                        </SelectTrigger>
                        <SelectContent className="border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#1a1b1e]">
                          {plans.map(p => (
                            <SelectItem key={p.id} value={String(p.id)} className="text-[13px]">{p.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[12px] font-medium text-[#303030] dark:text-[#d1d5db] block">Subscription Status</label>
                      <Select
                        value={updateFields.status}
                        onValueChange={(val) => setUpdateFields(prev => ({ ...prev, status: val }))}
                      >
                        <SelectTrigger className="w-full h-9 rounded-lg border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#222428] text-[13px] text-[#1a1a1a] dark:text-[#f3f4f6] hover:border-[#8c9196] focus:border-[#005bd3]">
                          <SelectValue placeholder="Status" />
                        </SelectTrigger>
                        <SelectContent className="border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#1a1b1e]">
                          <SelectItem value="Active" className="text-[13px]">Active</SelectItem>
                          <SelectItem value="Trial" className="text-[13px]">Trial</SelectItem>
                          <SelectItem value="Expired" className="text-[13px]">Expired</SelectItem>
                          <SelectItem value="Suspended" className="text-[13px]">Suspended</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[12px] font-medium text-[#303030] dark:text-[#d1d5db] block">Billing Cycle</label>
                      <Select
                        value={updateFields.cycle}
                        onValueChange={(val) => setUpdateFields(prev => ({ ...prev, cycle: val }))}
                      >
                        <SelectTrigger className="w-full h-9 rounded-lg border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#222428] text-[13px] text-[#1a1a1a] dark:text-[#f3f4f6] hover:border-[#8c9196] focus:border-[#005bd3]">
                          <SelectValue placeholder="Billing Cycle" />
                        </SelectTrigger>
                        <SelectContent className="border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#1a1b1e]">
                          <SelectItem value="Monthly" className="text-[13px]">Monthly</SelectItem>
                          <SelectItem value="6 Months" className="text-[13px]">6 Months</SelectItem>
                          <SelectItem value="Yearly" className="text-[13px]">Yearly</SelectItem>
                          <SelectItem value="Lifetime" className="text-[13px]">Lifetime</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[12px] font-medium text-[#303030] dark:text-[#d1d5db] block">Custom Price Override</label>
                      <Input
                        type="number"
                        value={updateFields.amount}
                        onChange={(e) => setUpdateFields(prev => ({ ...prev, amount: e.target.value }))}
                        placeholder="0.00"
                        className="h-9 rounded-lg border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#222428] text-[13px] text-[#1a1a1a] dark:text-[#f3f4f6] hover:border-[#8c9196] focus:border-[#005bd3]"
                      />
                    </div>
                  </div>

                  <div className="space-y-1 pt-1">
                    <label className="text-[12px] font-medium text-[#303030] dark:text-[#d1d5db] block">Internal Notes</label>
                    <Input
                      value={updateFields.notes}
                      onChange={(e) => setUpdateFields(prev => ({ ...prev, notes: e.target.value }))}
                      placeholder="Reason for change..."
                      className="h-9 rounded-lg border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#222428] text-[13px] text-[#1a1a1a] dark:text-[#f3f4f6] hover:border-[#8c9196] focus:border-[#005bd3]"
                    />
                  </div>
                </div>

                {/* Trial Extension Section - Polaris Style */}
                {["Trial", "Expired"].includes(org?.subscription_status) && (
                  <div className="bg-white dark:bg-[#1a1b1e] rounded-xl border border-[#dcdfe3] dark:border-[#2e3035] shadow-[0_1px_0_rgba(0,0,0,0.05)] p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="p-2 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-900/50">
                          <CalendarDays className="h-4 w-4" />
                        </div>
                        <div>
                          <h4 className="text-xs font-bold text-[#1a1a1a] dark:text-[#f3f4f6]">Trial Extension</h4>
                          <p className="text-[11px] font-normal text-[#616161] dark:text-[#9ca3af]">Manually extend organization trial period</p>
                        </div>
                      </div>
                      {!extendingTrial && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setExtendingTrial(true)}
                          className="h-8 px-3 text-xs font-medium border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#1a1b1e] hover:bg-[#f7f7f7] dark:hover:bg-[#25272c] text-[#303030] dark:text-[#f3f4f6] rounded-lg shadow-xs"
                        >
                          Extend Period
                        </Button>
                      )}
                    </div>

                    {extendingTrial && (
                      <div className="flex items-center gap-2 mt-3 pt-3 border-t border-[#e1e3e5] dark:border-[#2e3035] animate-in slide-in-from-top-2 duration-200">
                        <Input
                          type="number"
                          value={trialDays}
                          onChange={e => setTrialDays(e.target.value)}
                          className="h-8 max-w-[140px] rounded-lg border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#222428] text-xs font-medium"
                          placeholder="Days"
                        />
                        <Button
                          onClick={handleExtendTrial}
                          className="h-8 px-4 font-medium text-xs bg-[#1a1a1a] dark:bg-white text-white dark:text-[#1a1a1a] hover:bg-[#303030] rounded-lg"
                          disabled={isExtending}
                        >
                          {isExtending ? "Processing..." : "Confirm"}
                        </Button>
                        <Button variant="ghost" onClick={() => setExtendingTrial(false)} className="h-8 font-medium text-xs rounded-lg" disabled={isExtending}>Cancel</Button>
                      </div>
                    )}
                  </div>
                )}
              </TabsContent>

              <TabsContent value="modules" className="space-y-5 mt-0 outline-none animate-in fade-in slide-in-from-bottom-2 duration-300">
                <div className="flex items-center justify-between">
                  <SectionHeader icon={Boxes} title="Module Management" description="Granular control over specific system features and ERP modules" />
                  <Badge variant="outline" className="gap-1.5 py-1 px-2.5 border-[#dcdfe3] dark:border-[#2e3035] bg-[#fafafa] dark:bg-[#222428] text-[#303030] dark:text-[#d1d5db] font-semibold text-[11px] rounded-md">
                    <Filter className="h-3 w-3" />
                    <span>Super Admin Mode</span>
                  </Badge>
                </div>

                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#8c9196]" />
                  <Input
                    value={moduleSearch}
                    onChange={(e) => setModuleSearch(e.target.value)}
                    placeholder="Search modules by name or category..."
                    className="h-9 rounded-lg border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#1a1b1e] pl-9 pr-8 text-[13px] font-normal shadow-[0_1px_0_rgba(0,0,0,0.05)] placeholder:text-[#8c9196]"
                  />
                  {moduleSearch && (
                    <button
                      type="button"
                      onClick={() => setModuleSearch("")}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8c9196] hover:text-[#303030] dark:hover:text-[#f3f4f6]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <div className="space-y-5">
                  {["Analytics", "Sales", "Inventory", "Finance", "Operations", "System"]
                    .map(category => ({
                      category,
                      items: MODULES.filter(m =>
                        m.category === category &&
                        m.label.toLowerCase().includes(moduleSearch.trim().toLowerCase())
                      ),
                    }))
                    .filter(g => g.items.length > 0)
                    .map(({ category, items }) => (
                    <div key={category} className="space-y-2.5">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#616161] dark:text-[#9ca3af]">
                          {category}
                        </span>
                        <span className="text-[11px] font-medium text-[#8c9196]">
                          ({items.length})
                        </span>
                        <span className="h-px flex-1 bg-[#e1e3e5] dark:bg-[#2e3035]" />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {items.map((module) => {
                          const planFeatures = org?.plan?.features || [];
                          const isEnabledByPlan = planFeatures.includes(module.id) || planFeatures.includes('all_features');
                          const overrideStatus = org?.module_overrides?.[module.id];
                          const isEnabled = overrideStatus !== undefined ? overrideStatus : isEnabledByPlan;
                          const hasOverride = overrideStatus !== undefined;

                          return (
                            <div key={module.id} className={cn(
                              "flex items-center justify-between p-3 rounded-xl border transition-all duration-150 shadow-[0_1px_0_rgba(0,0,0,0.04)]",
                              isEnabled 
                                ? "bg-white dark:bg-[#1a1b1e] border-[#dcdfe3] dark:border-[#2e3035] hover:border-[#8c9196]" 
                                : "bg-[#fafafa] dark:bg-[#1a1b1e]/60 border-[#e1e3e5] dark:border-[#2e3035]/60 opacity-75"
                            )}>
                              <div className="flex items-center gap-2.5 min-w-0 pr-2">
                                <div className={cn(
                                  "p-1.5 rounded-lg border transition-colors shrink-0",
                                  isEnabled 
                                    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/40" 
                                    : "bg-[#f1f2f4] dark:bg-[#25272c] text-[#8c9196] border-[#dcdfe3] dark:border-[#2e3035]"
                                )}>
                                  <module.icon className="h-3.5 w-3.5" />
                                </div>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <h4 className="text-xs font-semibold text-[#1a1a1a] dark:text-[#f3f4f6] truncate">{module.label}</h4>
                                    {hasOverride && (
                                      <Badge variant="outline" className="text-[9px] font-bold px-1.5 py-0 bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400 border-blue-200 dark:border-blue-800/40 rounded">
                                        Override
                                      </Badge>
                                    )}
                                  </div>
                                  <p className="text-[10px] font-normal text-[#616161] dark:text-[#9ca3af]">
                                    {isEnabledByPlan ? "Included in Plan" : "Not in Plan"}
                                  </p>
                                </div>
                              </div>
                              <Button
                                size="sm"
                                variant={isEnabled ? "default" : "outline"}
                                onClick={() => handleToggleModule(module.id)}
                                className={cn(
                                  "h-7 text-[11px] font-semibold px-3 rounded-lg shrink-0 transition-colors shadow-none",
                                  isEnabled 
                                    ? "bg-[#1a1a1a] dark:bg-white text-white dark:text-[#1a1a1a] hover:bg-[#303030]" 
                                    : "border-[#c9cccf] dark:border-[#383a40] text-[#616161] dark:text-[#9ca3af] hover:bg-[#f1f2f4] dark:hover:bg-[#25272c]"
                                )}
                              >
                                {isEnabled ? "Active" : "Disabled"}
                              </Button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                    ))}
                  {MODULES.filter((m) =>
                    m.label.toLowerCase().includes(moduleSearch.trim().toLowerCase())
                  ).length === 0 && (
                    <div className="py-12 flex flex-col items-center justify-center text-center space-y-2">
                      <Search className="h-8 w-8 text-muted-foreground/40" />
                      <p className="text-xs font-bold text-muted-foreground">
                        No modules match "{moduleSearch}".
                      </p>
                    </div>
                  )}
                </div>
              </TabsContent>

              <TabsContent value="capabilities" className="space-y-5 mt-0 outline-none animate-in fade-in slide-in-from-bottom-2 duration-300">
                <div className="flex items-center justify-between">
                  <SectionHeader
                    icon={Sparkles}
                    title="Taxonomy & Capability Architecture"
                    description="Canonical industries, commercial sales channels, and zero-downtime v2 capability migrations."
                  />
                  <Badge
                    variant="outline"
                    className={cn(
                      "font-semibold text-[11px] uppercase tracking-wider px-2.5 py-0.5 rounded-md",
                      org?.capability_mode === "v2"
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20"
                        : org?.capability_mode === "shadow"
                        ? "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/10 dark:text-amber-400 dark:border-amber-500/20"
                        : "bg-muted text-muted-foreground border-border"
                    )}
                  >
                    {org?.capability_mode || "legacy"} mode
                  </Badge>
                </div>

                {/* 1. Architecture Status Overview */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="bg-white dark:bg-[#1a1b1e] rounded-xl border border-[#dcdfe3] dark:border-[#2e3035] shadow-[0_1px_0_rgba(0,0,0,0.05)] p-4 space-y-1.5">
                    <div className="flex items-center justify-between text-muted-foreground text-xs font-medium">
                      <span>Operational Engine</span>
                      <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
                    </div>
                    <div className="text-lg font-bold text-foreground capitalize">{org?.capability_mode || "legacy"}</div>
                    <p className="text-[11px] text-muted-foreground leading-snug">
                      {org?.capability_mode === "v2"
                        ? "Pure resolver with decoupled POS, B2B, and Inventory access"
                        : org?.capability_mode === "shadow"
                        ? "Live legacy execution with background v2 parity diff logging"
                        : "Monolithic POS gating (legacy backward-compatible architecture)"}
                    </p>
                  </div>

                  <div className="bg-white dark:bg-[#1a1b1e] rounded-xl border border-[#dcdfe3] dark:border-[#2e3035] shadow-[0_1px_0_rgba(0,0,0,0.05)] p-4 space-y-1.5">
                    <div className="flex items-center justify-between text-muted-foreground text-xs font-medium">
                      <span>Canonical Industry</span>
                      <Briefcase className="h-3.5 w-3.5 text-blue-600" />
                    </div>
                    <div className="text-lg font-bold text-foreground truncate">
                      {industries.find(i => i.key === (org?.industry_key || normalizeToCanonicalIndustry(org?.business_type)))?.label || org?.business_type || "Retail"}
                    </div>
                    <p className="text-[11px] text-muted-foreground">Key: {org?.industry_key || normalizeToCanonicalIndustry(org?.business_type)}</p>
                  </div>

                  <div className="bg-white dark:bg-[#1a1b1e] rounded-xl border border-[#dcdfe3] dark:border-[#2e3035] shadow-[0_1px_0_rgba(0,0,0,0.05)] p-4 space-y-1.5">
                    <div className="flex items-center justify-between text-muted-foreground text-xs font-medium">
                      <span>Commercial Channels</span>
                      <ShoppingCart className="h-3.5 w-3.5 text-amber-600" />
                    </div>
                    <div className="text-sm font-bold text-foreground flex items-center gap-1.5 pt-0.5">
                      <Badge variant="outline" className={org?.pos_enabled !== false ? "bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px] py-0" : "bg-muted text-muted-foreground text-[10px] py-0"}>POS: {org?.pos_enabled !== false ? "ON" : "OFF"}</Badge>
                      <Badge variant="outline" className={org?.b2b_sales_enabled !== false ? "bg-blue-50 text-blue-700 border-blue-200 text-[10px] py-0" : "bg-muted text-muted-foreground text-[10px] py-0"}>B2B: {org?.b2b_sales_enabled !== false ? "ON" : "OFF"}</Badge>
                    </div>
                    <p className="text-[11px] text-muted-foreground pt-0.5">Model: {org?.sales_model || normalizeToCanonicalSalesModel(org?.business_mode)}</p>
                  </div>
                </div>

                {/* 2. Tenant Taxonomy & Channel Form */}
                <div className="bg-white dark:bg-[#1a1b1e] rounded-xl border border-[#dcdfe3] dark:border-[#2e3035] shadow-[0_1px_0_rgba(0,0,0,0.05)] p-5 space-y-4">
                  <div className="flex items-center justify-between border-b border-border/50 pb-2.5">
                    <div>
                      <h4 className="text-xs font-bold text-foreground">Taxonomy & Channel Settings</h4>
                      <p className="text-[11px] text-muted-foreground">Select industry classification and independent sales channels</p>
                    </div>
                    <Button
                      size="sm"
                      onClick={handleUpdateTenantProfile}
                      disabled={isUpdatingProfile}
                      className="bg-[#1a1a1a] dark:bg-white hover:bg-[#303030] dark:hover:bg-[#e1e3e5] text-white dark:text-[#1a1a1a] font-semibold text-xs h-8 px-3.5 rounded-lg shadow-xs transition-colors"
                    >
                      {isUpdatingProfile ? <Loader2 className="h-3 w-3 animate-spin mr-1.5" /> : <CheckCircle2 className="h-3 w-3 mr-1.5" />}
                      Save Profile
                    </Button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-muted-foreground">Canonical Industry (18 Verticals)</label>
                      <Select
                        value={profileForm.industry_key}
                        onValueChange={(val) => setProfileForm(prev => ({ ...prev, industry_key: val }))}
                      >
                        <SelectTrigger className="h-9 text-[13px] rounded-lg border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#222428] text-[#1a1a1a] dark:text-[#f3f4f6] hover:border-[#8c9196] focus:ring-0 focus:border-[#005bd3] dark:focus:border-[#4790fd] transition-colors">
                          <SelectValue placeholder="Select industry..." />
                        </SelectTrigger>
                        <SelectContent className="max-h-64">
                          {industries.map(ind => (
                            <SelectItem key={ind.key} value={ind.key} className="text-xs font-medium">
                              {ind.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-muted-foreground">Commercial Sales Model</label>
                      <Select
                        value={profileForm.sales_model}
                        onValueChange={(val) => setProfileForm(prev => ({ ...prev, sales_model: val }))}
                      >
                        <SelectTrigger className="h-9 text-[13px] rounded-lg border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#222428] text-[#1a1a1a] dark:text-[#f3f4f6] hover:border-[#8c9196] focus:ring-0 focus:border-[#005bd3] dark:focus:border-[#4790fd] transition-colors">
                          <SelectValue placeholder="Select sales model..." />
                        </SelectTrigger>
                        <SelectContent>
                          {salesModels.map(sm => (
                            <SelectItem key={sm.key} value={sm.key} className="text-xs font-medium">
                              {sm.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-border/40">
                    <div className="flex items-center justify-between p-3.5 rounded-lg border border-[#e1e3e5] dark:border-[#2e3035] bg-[#fafafa] dark:bg-[#222428]/50">
                      <div>
                        <p className="text-xs font-semibold text-foreground">POS Counter Billing</p>
                        <p className="text-[10px] text-muted-foreground">In-store terminal checkout and cashier register</p>
                      </div>
                      <Switch
                        checked={profileForm.pos_enabled}
                        onCheckedChange={(val) => setProfileForm(prev => ({ ...prev, pos_enabled: val }))}
                      />
                    </div>

                    <div className="flex items-center justify-between p-3.5 rounded-lg border border-[#e1e3e5] dark:border-[#2e3035] bg-[#fafafa] dark:bg-[#222428]/50">
                      <div>
                        <p className="text-xs font-semibold text-foreground">B2B Commercial Pipeline</p>
                        <p className="text-[10px] text-muted-foreground">Quotations, Sales Orders, Deliveries & Invoices</p>
                      </div>
                      <Switch
                        checked={profileForm.b2b_sales_enabled}
                        onCheckedChange={(val) => setProfileForm(prev => ({ ...prev, b2b_sales_enabled: val }))}
                      />
                    </div>
                  </div>
                </div>

                {/* 3. Capability Snapshot & Migration Preview Engine */}
                <div className="bg-white dark:bg-[#1a1b1e] rounded-xl border border-[#dcdfe3] dark:border-[#2e3035] shadow-[0_1px_0_rgba(0,0,0,0.05)] p-5 space-y-4">
                  <div className="flex items-center justify-between border-b border-border/50 pb-2.5">
                    <div>
                      <h4 className="text-xs font-bold text-foreground flex items-center gap-1.5">
                        <Boxes className="h-3.5 w-3.5 text-emerald-600" />
                        Capability Snapshot & Migration Engine
                      </h4>
                      <p className="text-[11px] text-muted-foreground">Preview parity diffs, audit risk ratings, and apply v2 mode</p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handlePreviewCapabilities}
                      disabled={isLoadingPreview}
                      className="border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#1a1b1e] hover:bg-[#f7f7f7] dark:hover:bg-[#25272c] text-[#303030] dark:text-[#f3f4f6] font-medium text-xs h-8 px-3.5 rounded-lg shadow-xs transition-colors"
                    >
                      {isLoadingPreview ? <Loader2 className="h-3 w-3 animate-spin mr-1.5" /> : <Sparkles className="h-3 w-3 mr-1.5" />}
                      Preview v2 Migration
                    </Button>
                  </div>

                  {capabilitySnapshot ? (
                    <div className="space-y-4 animate-in fade-in duration-300">
                      {/* Snapshot Meta Header */}
                      <div className="flex items-center justify-between p-3.5 rounded-xl border border-border/60 bg-muted/30">
                        <div className="space-y-0.5">
                          <p className="text-xs font-bold text-foreground">Snapshot ID: <span className="font-mono text-muted-foreground">{capabilitySnapshot.id}</span></p>
                          <p className="text-[11px] text-muted-foreground">Status: <span className="font-semibold uppercase">{capabilitySnapshot.status}</span></p>
                        </div>
                        <Badge
                          className={cn(
                            "font-bold text-xs uppercase px-2.5 py-1 rounded-md",
                            capabilitySnapshot.risk_level === "high"
                              ? "bg-rose-500/10 text-rose-600 border-rose-500/30"
                              : capabilitySnapshot.risk_level === "medium"
                              ? "bg-amber-500/10 text-amber-600 border-amber-500/30"
                              : "bg-emerald-500/10 text-emerald-600 border-emerald-500/30"
                          )}
                        >
                          {capabilitySnapshot.risk_level} RISK
                        </Badge>
                      </div>

                      {/* Risk Reasons (if any) */}
                      {capabilitySnapshot.diff?.reasons?.length > 0 && (
                        <div className="p-3 rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400 space-y-1 text-xs">
                          <p className="font-bold flex items-center gap-1.5"><AlertCircle className="h-3.5 w-3.5" /> Risk Factors Detected:</p>
                          <ul className="list-disc list-inside space-y-0.5 pl-2 text-[11px] font-medium">
                            {capabilitySnapshot.diff.reasons.map((reason) => (<li key={reason}>{reason}</li>))}
                          </ul>
                        </div>
                      )}

                      {/* Modules Diff Grid */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className="p-3 rounded-xl border border-border/60 bg-card space-y-2">
                          <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Modules Added ({capabilitySnapshot.diff?.modulesAdded?.length || 0})
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {capabilitySnapshot.diff?.modulesAdded?.length > 0 ? (
                              capabilitySnapshot.diff.modulesAdded.map(m => (
                                <Badge key={m} variant="outline" className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 text-[10px] font-semibold">
                                  +{m}
                                </Badge>
                              ))
                            ) : (
                              <span className="text-[11px] text-muted-foreground italic">None (no modules added)</span>
                            )}
                          </div>
                        </div>

                        <div className="p-3 rounded-xl border border-border/60 bg-card space-y-2">
                          <p className="text-xs font-bold text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
                            <XCircle className="h-3.5 w-3.5" /> Modules Removed ({capabilitySnapshot.diff?.modulesRemoved?.length || 0})
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {capabilitySnapshot.diff?.modulesRemoved?.length > 0 ? (
                              capabilitySnapshot.diff.modulesRemoved.map(m => (
                                <Badge key={m} variant="outline" className="bg-rose-500/10 text-rose-600 border-rose-500/20 text-[10px] font-semibold">
                                  -{m}
                                </Badge>
                              ))
                            ) : (
                              <span className="text-[11px] text-muted-foreground italic">None (no modules removed)</span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Migration Workflow Actions */}
                      <div className="p-4 rounded-xl border border-border/70 bg-muted/20 space-y-3">
                        {capabilitySnapshot.status === "pending" && (
                          <div className="space-y-3">
                            {capabilitySnapshot.risk_level === "high" && (
                              <div className="flex items-center gap-2 p-2.5 rounded-lg border border-rose-500/30 bg-rose-500/10">
                                <Checkbox
                                  id="confirmHighRisk"
                                  checked={confirmHighRisk}
                                  onCheckedChange={setConfirmHighRisk}
                                />
                                <label htmlFor="confirmHighRisk" className="text-xs font-semibold text-rose-600 dark:text-rose-400 cursor-pointer">
                                  I acknowledge and explicitly confirm this high-risk capability migration.
                                </label>
                              </div>
                            )}
                            <Button
                              onClick={handleApproveSnapshot}
                              disabled={isApprovingSnapshot || (capabilitySnapshot.risk_level === "high" && !confirmHighRisk)}
                              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs h-10 rounded-xl"
                            >
                              {isApprovingSnapshot ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <ShieldCheck className="h-4 w-4 mr-2" />}
                              Approve Snapshot for v2 Transition
                            </Button>
                          </div>
                        )}

                        {capabilitySnapshot.status === "approved" && (
                          <div className="space-y-3">
                            <div className="p-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-xs font-medium flex items-center gap-2">
                              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                              Snapshot is approved and verified. Ready to apply v2 capabilities.
                            </div>
                            <div className="flex items-center gap-2">
                              <Checkbox
                                id="preserveHidden"
                                checked={preserveHiddenModules}
                                onCheckedChange={setPreserveHiddenModules}
                              />
                              <label htmlFor="preserveHidden" className="text-xs font-semibold text-muted-foreground cursor-pointer">
                                Preserve hidden modules for non-POS tenants (keeps inventory suppressed if POS was off)
                              </label>
                            </div>
                            <Button
                              onClick={handleApplyV2}
                              disabled={isApplyingV2}
                              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs h-10 rounded-xl shadow-md"
                            >
                              {isApplyingV2 ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Sparkles className="h-4 w-4 mr-2" />}
                              Apply v2 Capabilities Mode Now
                            </Button>
                          </div>
                        )}

                        {capabilitySnapshot.status === "applied" && (
                          <div className="p-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-xs font-medium flex items-center gap-2">
                            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                            This capability snapshot is currently active on this organization.
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="py-8 flex flex-col items-center justify-center text-center space-y-2 border border-dashed border-border/60 rounded-xl">
                      <Sparkles className="h-8 w-8 text-muted-foreground/40" />
                      <p className="text-xs font-bold text-muted-foreground">Click "Preview v2 Migration" to calculate parity diffs and risk rating.</p>
                    </div>
                  )}
                </div>

                {/* 4. Instant Safe Rollback (for v2 or shadow tenants) */}
                {(org?.capability_mode === "v2" || org?.capability_mode === "shadow") && (
                  <div className="bg-rose-500/5 border border-rose-500/20 rounded-2xl p-5 shadow-xs space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="text-sm font-bold text-rose-600 dark:text-rose-400 flex items-center gap-2">
                          <ShieldAlert className="h-4 w-4" /> Emergency Rollback to Legacy
                        </h4>
                        <p className="text-xs text-muted-foreground">Revert this organization back to legacy monolithic mode without losing any data.</p>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handleRollback}
                        disabled={isRollingBack}
                        className="border-rose-500/30 hover:bg-rose-500/10 text-rose-600 dark:text-rose-400 font-bold text-xs h-9 px-4 rounded-xl"
                      >
                        {isRollingBack ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> : <Ban className="h-3.5 w-3.5 mr-1.5" />}
                        Rollback to Legacy
                      </Button>
                    </div>
                  </div>
                )}
              </TabsContent>

              <TabsContent value="history" className="space-y-6 mt-0 outline-none animate-in fade-in slide-in-from-bottom-2 duration-300">
                <SectionHeader icon={History} title="System Audit Logs" description="Historical records of structural changes, payment deployments, and subscription events" />

                <div className="space-y-5 relative ml-3 border-l-2 border-emerald-500/20 pl-7 pb-6">
                  {org?.subscription_histories?.length > 0 ? (
                    org.subscription_histories.map((h, i) => (
                      <div key={h.id} className="relative group">
                        <div className="absolute -left-[35px] top-1.5 size-4 rounded-full border-2 border-background bg-emerald-500 ring-4 ring-emerald-500/10 shadow-xs transition-transform group-hover:scale-125 z-10" />
                        <div className="bg-card/70 dark:bg-zinc-900/70 border border-border/80 rounded-2xl p-4.5 hover:border-emerald-500/30 transition-all shadow-xs duration-200">
                          <div className="flex justify-between items-center mb-2">
                            <p className="font-bold text-xs text-foreground">{h.subscription_tier || "Subscription"} Deployment</p>
                            <span className="text-[10px] font-semibold text-muted-foreground bg-muted/50 px-2 py-0.5 rounded-md">
                              {new Date(h.created_at).toLocaleDateString()}
                            </span>
                          </div>
                          <p className="text-xs text-muted-foreground font-medium mb-3 leading-relaxed">
                            Authorized <span className="text-foreground font-bold">{h.billing_cycle}</span> cycle via <span className="text-emerald-600 dark:text-emerald-400 font-bold">{h.payment_method || "—"}</span>.
                          </p>
                          <div className="flex items-center gap-2">
                            <div className="px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-extrabold text-[11px]">
                              {h.amount} {h.currency || "USD"}
                            </div>
                            <span className="text-[10px] text-muted-foreground font-medium italic truncate opacity-60">"{h.notes || "System update"}"</span>
                          </div>
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 mt-3 pt-3 border-t border-border/50">
                            <div className="flex items-center gap-1.5">
                              <Calendar className="h-3 w-3 text-emerald-600" />
                              <span className="text-[11px] font-medium text-muted-foreground">
                                Created: <span className="font-bold text-foreground">{h.purchase_date || h.created_at ? new Date(h.purchase_date || h.created_at).toLocaleDateString() : "—"}</span>
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <CalendarDays className={h.billing_cycle === "Lifetime" ? "h-3 w-3 text-emerald-500" : "h-3 w-3 text-rose-500"} />
                              <span className="text-[11px] font-medium text-muted-foreground">
                                Expires: <span className="font-bold text-foreground">{h.billing_cycle === "Lifetime" ? "Never expires" : (h.expiry_date ? new Date(h.expiry_date).toLocaleDateString() : "Never")}</span>
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="py-16 flex flex-col items-center justify-center text-center space-y-3 opacity-40">
                      <History className="h-10 w-10 text-muted-foreground" strokeWidth={1.5} />
                      <p className="font-bold text-xs tracking-wider uppercase text-muted-foreground">Zero Audit Records</p>
                    </div>
                  )}
                </div>
              </TabsContent>
            </div>
          </Tabs>
        </div>
      </SheetContent>

      {/* Reset Admin Password Dialog */}
      <Dialog open={isResetPasswordDialogOpen} onOpenChange={setIsResetPasswordDialogOpen}>
        <DialogContent className="sm:max-w-[425px] rounded-3xl border-border bg-[#f1f2f4] dark:bg-[#0f0f11] shadow-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2.5 text-lg font-bold">
              <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400">
                <Lock className="w-5 h-5" />
              </div>
              Reset Admin Credentials
            </DialogTitle>
            <DialogDescription className="text-xs font-medium text-muted-foreground pt-2 leading-relaxed">
              This will forcefully update the primary organization admin password for <strong className="text-foreground font-bold">{org?.name}</strong>. Ensure institutional clearance before proceeding.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4 space-y-4">
            <div className="space-y-2">
              <label className="text-[11px] font-bold text-muted-foreground ml-1">New Administrative Password</label>
              <div className="relative group">
                <Input
                  type="password"
                  placeholder="••••••••"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="h-11 rounded-xl border-border/80 bg-card/60 px-4 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all text-base"
                />
                <div className="absolute right-3.5 top-1/2 -translate-y-1/2 opacity-40 group-focus-within:opacity-100 transition-opacity">
                  <ShieldCheck className="h-5 w-5 text-emerald-500" />
                </div>
              </div>
              <p className="text-[10px] text-muted-foreground ml-1 font-medium">
                Security requirement: Minimum 6 characters with alpha-numeric complexity.
              </p>
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button
              variant="outline"
              onClick={() => setIsResetPasswordDialogOpen(false)}
              className="h-10 px-5 font-bold text-xs rounded-xl"
            >
              Abort
            </Button>
            <Button
              onClick={handleResetPassword}
              disabled={isResetting || !newPassword}
              className="h-10 px-6 font-bold text-xs bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl gap-2"
            >
              {isResetting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Synchronizing...
                </>
              ) : (
                <>
                  <ShieldCheck className="h-4 w-4" />
                  Update Credentials
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Institutional Reset Confirmation Dialog */}
      <Dialog open={isResetDataDialogOpen} onOpenChange={setIsResetDataDialogOpen}>
        <DialogContent className="sm:max-w-3xl rounded-3xl border-rose-500/20 bg-[#f1f2f4] dark:bg-[#0f0f11] shadow-2xl">
          <DialogHeader className="space-y-3">
            <div className="mx-auto size-14 rounded-2xl bg-rose-500/10 flex items-center justify-center border border-rose-500/20 text-rose-600">
              <ShieldAlert className="h-7 w-7" />
            </div>
            <DialogTitle className="text-xl font-black text-center text-foreground">Security Authorization Required</DialogTitle>
            <DialogDescription className="text-center text-muted-foreground text-xs font-medium leading-relaxed">
              You are about to initiate an institutional reset. This action is irreversible. All inventory, sales, and accounts for <span className="font-bold text-foreground">"{org?.name}"</span> will be deleted.
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 py-3">
            {/* Preservation Options - Left Column */}
            <div className="rounded-2xl bg-muted/40 dark:bg-zinc-900/40 border border-border/70 p-4 space-y-3 h-full">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground">Preserve Master Data (Optional)</p>
              <p className="text-[11px] text-muted-foreground font-medium leading-relaxed">Transactional data (sales, purchases, stock history) will always be wiped. Check below to keep specific master records.</p>
              <div className="space-y-2.5 pt-1">
                {[
                  { key: 'keepProducts', label: 'Products & Variants', description: 'Keep your product catalog, SKUs, and pricing. Stock counts will still be reset.', state: keepProducts, setter: (v) => { setKeepProducts(v); if (v) setKeepCategories(true); } },
                  { key: 'keepCategories', label: 'Categories, Units & Brands', description: 'Keep main categories, sub-categories, units, and measurement units.', state: keepCategories || keepProducts, setter: (v) => { if (!keepProducts) setKeepCategories(v); } },
                  { key: 'keepPartners', label: 'Customers & Suppliers', description: 'Keep your customer and supplier contact records.', state: keepPartners, setter: setKeepPartners },
                ].map(({ key, label, description, state, setter }) => (
                  <div
                    key={key}
                    onClick={() => setter(!state)}
                    className={cn(
                      "flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-all duration-200 shadow-xs",
                      state 
                        ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-400" 
                        : "bg-card border-border/60 hover:border-emerald-500/30"
                    )}
                  >
                    <div className={cn(
                      "mt-0.5 size-4 rounded-md shrink-0 border-2 flex items-center justify-center transition-all",
                      state ? "bg-emerald-600 border-emerald-600 text-white" : "border-muted-foreground/40"
                    )}>
                      {state && <Check className="h-3 w-3 stroke-[3]" />}
                    </div>
                    <div>
                      <p className={cn("text-xs font-bold", state ? "text-emerald-600 dark:text-emerald-400" : "text-foreground")}>{label}</p>
                      <p className="text-[10px] text-muted-foreground font-medium mt-0.5">{description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Confirmation Input - Right Column */}
            <div className="space-y-4 flex flex-col justify-center">
              <div className={cn(
                "p-4 rounded-2xl transition-all duration-300",
                isAuthorized 
                  ? "bg-emerald-500/10 border border-emerald-500/30 text-emerald-600" 
                  : "bg-rose-500/10 border border-rose-500/20 text-rose-600"
              )}>
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-center mb-1">
                  {isAuthorized ? "Authorization Validated" : "Required Confirmation Phrase"}
                </p>
                <p className="text-base font-black text-center select-none truncate">
                  {org?.name}
                </p>
              </div>

              <div className="space-y-2 text-center">
                <label className="text-[10px] font-bold text-muted-foreground block">
                  Type the exact organization name to authorize
                </label>
                <Input
                  value={confirmationName}
                  onChange={(e) => setConfirmationName(e.target.value)}
                  placeholder={org?.name}
                  autoFocus
                  className={cn(
                    "h-11 text-center font-bold text-sm transition-all duration-300 rounded-xl",
                    isAuthorized
                      ? "border-emerald-500 ring-2 ring-emerald-500/20 bg-emerald-500/5 text-emerald-600"
                      : "border-rose-500/30 focus-visible:ring-rose-500 bg-rose-500/5"
                  )}
                />
                {isAuthorized ? (
                  <p className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 animate-in fade-in">Security handshake complete.</p>
                ) : (
                  <p className="text-[9px] font-medium text-muted-foreground italic">Strict exact name match required for safety.</p>
                )}
              </div>
            </div>
          </div>

          <DialogFooter className="sm:justify-center gap-2">
            <Button
              variant="ghost"
              onClick={() => setIsResetDataDialogOpen(false)}
              className="font-bold text-xs rounded-xl px-6"
              disabled={isResettingData}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                setIsResetDataDialogOpen(false);
                setIsSuperAdminAuthDialogOpen(true);
              }}
              disabled={isResettingData || !isAuthorized}
              className="px-8 font-bold text-xs rounded-xl bg-rose-600 hover:bg-rose-700 text-white transition-all shadow-xs"
            >
              Next Step: Authorize
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {/* Super Admin Password Authentication Dialog */}
      <Dialog open={isSuperAdminAuthDialogOpen} onOpenChange={setIsSuperAdminAuthDialogOpen}>
        <DialogContent className="sm:max-w-[425px] rounded-3xl border-border bg-[#f1f2f4] dark:bg-[#0f0f11] shadow-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2.5 text-lg font-bold">
              <div className="p-2 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600">
                <Lock className="w-5 h-5" />
              </div>
              Super Admin Verification
            </DialogTitle>
            <DialogDescription className="text-xs font-medium text-muted-foreground pt-2 leading-relaxed">
              Final authorization required. Enter your Super Admin password to permanently wipe data for <strong className="text-foreground font-bold">{org?.name}</strong>.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4 space-y-4">
            <div className="space-y-2">
              <label className="text-[11px] font-bold text-muted-foreground ml-1">Super Admin Password</label>
              <div className="relative group">
                <Input
                  type="password"
                  placeholder="••••••••"
                  value={superAdminPassword}
                  onChange={(e) => setSuperAdminPassword(e.target.value)}
                  className="h-11 rounded-xl border-border/80 bg-card/60 px-4 focus:ring-rose-500/20 focus:border-rose-500 transition-all text-base"
                />
                <div className="absolute right-3.5 top-1/2 -translate-y-1/2 opacity-40 group-focus-within:opacity-100 transition-opacity">
                  <ShieldAlert className="h-5 w-5 text-rose-500" />
                </div>
              </div>
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button
              variant="outline"
              onClick={() => setIsSuperAdminAuthDialogOpen(false)}
              className="font-bold text-xs rounded-xl px-5"
            >
              Cancel
            </Button>
            <Button
              onClick={handleResetData}
              disabled={isResettingData || !superAdminPassword}
              variant="destructive"
              className="px-6 font-bold text-xs rounded-xl bg-rose-600 hover:bg-rose-700 text-white gap-2 transition-all min-w-[170px]"
            >
              {isResettingData ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                  <span className="truncate">{resetStatusProgress || "Verifying..."}</span>
                </>
              ) : (
                <>
                  <Trash2 className="h-4 w-4 shrink-0" />
                  <span>Force Erase Data</span>
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Sheet>
  );
}
