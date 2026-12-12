"use client";

import {
  Activity,
  Archive,
  BadgePercent,
  BarChart3,
  CalendarClock,
  ChevronDown,
  Clock,
  Copy,
  Edit3,
  FlaskConical,
  Gift,
  Layers,
  Loader2,
  MoreHorizontal,
  Pause,
  Pencil,
  Play,
  PlusCircle,
  RefreshCw,
  Tag,
  Ticket,
} from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import ProductSkeleton from "@/app/skeletons/products/product-listing-skeleton";
import { PageHeader } from "@/components/general/page-header";
import { ResourceManagementLayout } from "@/components/general/resource-management-layout";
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { usePermission } from "@/hooks/use-permission";
import { useDebounce } from "@/hooks/useDebounce";
import { PERMISSIONS } from "@/lib/permissions";
import { cn } from "@/lib/utils";

import {
  formatDateTime,
  formatMoney,
  getPromotionTypeLabel,
  getRewardSummary,
  getScopeSummary,
  PROMOTION_TYPES,
} from "./promotion-constants";
import { PromotionSimulator } from "./promotion-simulator";

// ─── Status Configurations & Presets ──────────────────────────────────────────

const STATUS_FILTERS = [
  { value: "all", label: "All Statuses" },
  { value: "active", label: "Active" },
  { value: "scheduled", label: "Scheduled" },
  { value: "paused", label: "Paused" },
  { value: "draft", label: "Draft" },
  { value: "expired", label: "Expired" },
  { value: "archived", label: "Archived" },
];

const _STORED_STATUS_FILTERS = ["draft", "paused", "archived"];

const EMPTY_COUPON_FORM = {
  count: 25,
  prefix: "",
  length: 8,
  usage_limit_total: "",
  usage_limit_per_customer: 1,
  valid_from: "",
  valid_to: "",
};

const authHeaders = (token) => ({
  "Content-Type": "application/json",
  ...(token ? { Authorization: `Bearer ${token}` } : {}),
});

async function readJson(response) {
  try {
    return await response.json();
  } catch {
    return {};
  }
}

// ─── Universal Status Badge Component ────────────────────────────────────────

function PromotionStatusBadge({ promotion, statusOverride }) {
  const status =
    statusOverride ||
    promotion?.effective_status ||
    promotion?.status ||
    "draft";

  const configMap = {
    active: {
      bg: "bg-emerald-500/10 dark:bg-emerald-500/20",
      text: "text-emerald-700 dark:text-emerald-400 border-emerald-500/30",
      icon: Activity,
      label: "Active",
    },
    scheduled: {
      bg: "bg-blue-500/10 dark:bg-blue-500/20",
      text: "text-blue-700 dark:text-blue-400 border-blue-500/30",
      icon: CalendarClock,
      label: "Scheduled",
    },
    paused: {
      bg: "bg-amber-500/10 dark:bg-amber-500/20",
      text: "text-amber-700 dark:text-amber-400 border-amber-500/30",
      icon: Pause,
      label: "Paused",
    },
    draft: {
      bg: "bg-slate-500/10 dark:bg-slate-500/20",
      text: "text-slate-700 dark:text-slate-400 border-slate-500/30",
      icon: Edit3,
      label: "Draft",
    },
    expired: {
      bg: "bg-zinc-500/10 dark:bg-zinc-500/20",
      text: "text-zinc-600 dark:text-zinc-400 border-zinc-500/30",
      icon: Clock,
      label: "Expired",
    },
    archived: {
      bg: "bg-rose-500/10 dark:bg-rose-500/20",
      text: "text-rose-700 dark:text-rose-400 border-rose-500/30",
      icon: Archive,
      label: "Archived",
    },
  };

  const current = configMap[status] || configMap.draft;
  const Icon = current.icon;

  return (
    <Badge
      variant="outline"
      className={cn(
        "inline-flex items-center gap-1.5 px-2.5 py-0.5 border text-[11px] font-semibold tracking-tight shadow-none transition-colors",
        current.bg,
        current.text,
      )}
    >
      <Icon className="size-3 shrink-0" />
      {current.label}
    </Badge>
  );
}

// ─── Header Content Component ────────────────────────────────────────────────

const HeaderContent = React.memo(({ totalCount, activeCount }) => (
  <PageHeader
    title={`Promotions & Offers${totalCount ? ` (${totalCount})` : ""}`}
    icon={BadgePercent}
    badge={
      <Badge
        variant="success"
        className="font-semibold px-2 py-0.5 text-xs tracking-wide"
      >
        <Activity className="size-3 mr-1" />
        {activeCount} Live in POS
      </Badge>
    }
  />
));
HeaderContent.displayName = "HeaderContent";

// ─── Bulk Actions Component ──────────────────────────────────────────────────

const PromotionBulkActions = React.memo(
  ({ table, onActivate, onPause, onArchive }) => {
    if (!table) return null;

    const selectedRows = table.getFilteredSelectedRowModel().rows;
    const numSelected = selectedRows.length;
    const selectedPromotions = selectedRows.map((r) => r.original);

    return (
      <div className="py-0.5 space-y-0.5">
        <DropdownMenuItem
          className="text-xs font-normal rounded-lg px-2.5 py-1.5 cursor-pointer flex items-center gap-2 text-emerald-600 focus:text-emerald-700"
          disabled={numSelected === 0}
          onClick={() => {
            onActivate(selectedPromotions);
            table.resetRowSelection();
          }}
        >
          <Play className="size-3.5" />
          Activate Selected ({numSelected})
        </DropdownMenuItem>

        <DropdownMenuItem
          className="text-xs font-normal rounded-lg px-2.5 py-1.5 cursor-pointer flex items-center gap-2 text-amber-600 focus:text-amber-700"
          disabled={numSelected === 0}
          onClick={() => {
            onPause(selectedPromotions);
            table.resetRowSelection();
          }}
        >
          <Pause className="size-3.5" />
          Pause Selected ({numSelected})
        </DropdownMenuItem>

        <DropdownMenuSeparator />

        <DropdownMenuItem
          className="text-xs font-normal rounded-lg px-2.5 py-1.5 cursor-pointer flex items-center gap-2 text-rose-600 focus:text-rose-700"
          disabled={numSelected === 0}
          onClick={() => {
            onArchive(selectedPromotions);
            table.resetRowSelection();
          }}
        >
          <Archive className="size-3.5" />
          Archive Selected ({numSelected})
        </DropdownMenuItem>
      </div>
    );
  },
);
PromotionBulkActions.displayName = "PromotionBulkActions";

// ─── Promotion Card for Grid View (Ticket Design) ────────────────────────────

const PromotionGridCard = React.memo(
  ({
    row,
    onEdit,
    onToggleStatus,
    onOpenReport,
    onOpenSimulator,
    onOpenCoupons,
    onArchive,
    canEdit,
    canArchive,
    canManageCoupons,
  }) => {
    const promo = row.original;
    const status = promo.effective_status || promo.status || "draft";
    const isActive = ["active", "scheduled"].includes(status);
    const primaryReward = promo.rewards?.[0];
    const rewardText = primaryReward
      ? getRewardSummary(primaryReward)
      : "Offer";
    const scopeText = getScopeSummary(promo.scopes);

    const handleCopyCode = (e) => {
      e.stopPropagation();
      if (!promo.code) return;
      navigator.clipboard.writeText(promo.code);
      toast.success(`Copied code: ${promo.code}`);
    };

    return (
      <Card
        onClick={() => onEdit(promo)}
        className="group relative cursor-pointer overflow-hidden border border-border/70 bg-card hover:border-emerald-500/40 hover:shadow-lg transition-all duration-300 flex flex-col justify-between"
      >
        {/* Top Accent Strip */}
        <div
          className={cn(
            "h-1.5 w-full",
            status === "active"
              ? "bg-emerald-500"
              : status === "scheduled"
                ? "bg-blue-500"
                : status === "paused"
                  ? "bg-amber-500"
                  : "bg-slate-400",
          )}
        />

        <div className="p-4 space-y-3 flex-1 flex flex-col">
          {/* Header Row */}
          <div className="flex items-start justify-between gap-2">
            <Badge
              variant="secondary"
              className="text-[11px] font-medium tracking-tight bg-muted/60"
            >
              {getPromotionTypeLabel(promo.type)}
            </Badge>
            <PromotionStatusBadge promotion={promo} />
          </div>

          {/* Title & Code */}
          <div>
            <h3 className="font-bold text-base text-foreground tracking-tight group-hover:text-emerald-600 transition-colors line-clamp-1">
              {promo.name}
            </h3>

            {promo.code && (
              <button
                type="button"
                onClick={handleCopyCode}
                className="mt-1.5 inline-flex items-center gap-1.5 rounded-md border border-dashed border-emerald-500/40 bg-emerald-500/5 px-2 py-0.5 text-xs font-mono font-bold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/10 transition-colors cursor-pointer"
                title="Click to copy code"
              >
                <Tag className="size-3" />
                <span>{promo.code}</span>
                <Copy className="size-3 opacity-60" />
              </button>
            )}
          </div>

          {/* Reward Highlight Box */}
          <div className="rounded-lg border border-border/80 bg-muted/30 p-2.5">
            <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-bold text-sm">
              <Gift className="size-4 shrink-0" />
              <span className="line-clamp-1">{rewardText}</span>
            </div>
            {promo.max_discount_amount && (
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Capped at {formatMoney(promo.max_discount_amount)}
              </p>
            )}
          </div>

          {/* Scope and Schedule info */}
          <div className="space-y-1.5 text-xs text-muted-foreground flex-1">
            <div className="flex items-center gap-1.5">
              <Layers className="size-3.5 shrink-0 text-muted-foreground/70" />
              <span className="truncate">{scopeText}</span>
            </div>

            <div className="flex items-center gap-1.5">
              <Clock className="size-3.5 shrink-0 text-muted-foreground/70" />
              <span className="truncate">
                {promo.start_at
                  ? new Date(promo.start_at).toLocaleDateString()
                  : "Now"}{" "}
                →{" "}
                {promo.end_at
                  ? new Date(promo.end_at).toLocaleDateString()
                  : "Ongoing"}
              </span>
            </div>

            {/* Badges row */}
            <div className="flex flex-wrap gap-1 pt-1">
              {promo.is_stackable && (
                <span className="rounded bg-blue-500/10 px-1.5 py-0.5 text-[10px] font-medium text-blue-600 dark:text-blue-400">
                  Stackable
                </span>
              )}
              {promo.is_exclusive && (
                <span className="rounded bg-rose-500/10 px-1.5 py-0.5 text-[10px] font-medium text-rose-600 dark:text-rose-400">
                  Exclusive
                </span>
              )}
              {promo.requires_coupon && (
                <span className="rounded bg-violet-500/10 px-1.5 py-0.5 text-[10px] font-medium text-violet-600 dark:text-violet-400 flex items-center gap-1">
                  <Ticket className="size-2.5" />
                  Coupon
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Card Footer Actions */}
        <div className="border-t border-border/60 bg-muted/20 px-3 py-2 flex items-center justify-between gap-1">
          <Button
            variant="ghost"
            size="sm"
            className="h-8 text-xs font-medium text-muted-foreground hover:text-foreground"
            onClick={(e) => {
              e.stopPropagation();
              onOpenSimulator(promo);
            }}
          >
            <FlaskConical className="size-3.5 mr-1 text-emerald-600" />
            Simulate
          </Button>

          <div className="flex items-center gap-0.5">
            {canEdit && (
              <Button
                variant="ghost"
                size="icon"
                className="size-7 text-muted-foreground hover:text-foreground"
                title={isActive ? "Pause offer" : "Activate offer"}
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleStatus(promo, isActive ? "pause" : "activate");
                }}
              >
                {isActive ? (
                  <Pause className="size-3.5 text-amber-600" />
                ) : (
                  <Play className="size-3.5 text-emerald-600" />
                )}
              </Button>
            )}

            <Button
              variant="ghost"
              size="icon"
              className="size-7 text-muted-foreground hover:text-foreground"
              title="Performance Report"
              onClick={(e) => {
                e.stopPropagation();
                onOpenReport(promo);
              }}
            >
              <BarChart3 className="size-3.5" />
            </Button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-7 text-muted-foreground hover:text-foreground"
                >
                  <MoreHorizontal className="size-3.5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48 text-xs">
                {canEdit && (
                  <DropdownMenuItem onClick={() => onEdit(promo)}>
                    <Pencil className="size-3.5 mr-2" /> Edit Campaign
                  </DropdownMenuItem>
                )}
                {canManageCoupons && promo.requires_coupon && (
                  <DropdownMenuItem onClick={() => onOpenCoupons(promo)}>
                    <Ticket className="size-3.5 mr-2" /> Bulk Generate Codes
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onClick={() => onOpenReport(promo)}>
                  <BarChart3 className="size-3.5 mr-2" /> Performance Report
                </DropdownMenuItem>
                {canArchive && status !== "archived" && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      className="text-rose-600 focus:text-rose-700"
                      onClick={() => onArchive(promo)}
                    >
                      <Archive className="size-3.5 mr-2" /> Archive Offer
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </Card>
    );
  },
);
PromotionGridCard.displayName = "PromotionGridCard";

// ─── Main Promotions Management Page Component ───────────────────────────────

export default function PromotionManagementPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: session, status: authStatus } = useSession();
  const token = session?.accessToken;
  const { hasPermission } = usePermission();

  const canCreate = hasPermission(PERMISSIONS.PROMOTION_CREATE);
  const canEdit = hasPermission(PERMISSIONS.PROMOTION_EDIT);
  const canArchive = hasPermission(PERMISSIONS.PROMOTION_DELETE);
  const canManageCoupons = hasPermission(PERMISSIONS.COUPON_MANAGE);

  // --- State ---
  const [promotions, setPromotions] = useState([]);
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [_refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  // Controlled Pagination
  const [pagination, setPagination] = useState(() => ({
    pageIndex: Math.max(0, parseInt(searchParams.get("page") || "1", 10) - 1),
    pageSize: 25,
  }));

  // Search State
  const [search, setSearch] = useState(() => searchParams.get("q") || "");
  const debouncedSearch = useDebounce(search, 150);

  // Filter Presets & Values
  const [activePresetId, setActivePresetId] = useState("all");
  const [activeFilters, setActiveFilters] = useState({});
  const [sortValue, setSortValue] = useState("priority_asc");
  const [viewMode, setViewMode] = useState("list");

  // Action busy states & Dialogs
  const [busyId, setBusyId] = useState(null);
  const [archiveTarget, setArchiveTarget] = useState(null);

  // Simulator Dialog
  const [simulatorOpen, setSimulatorOpen] = useState(false);
  const [simulatorTargetPromotion, setSimulatorTargetPromotion] =
    useState(null);

  // Coupon Generator Dialog
  const [couponTarget, setCouponTarget] = useState(null);
  const [couponForm, setCouponForm] = useState(EMPTY_COUPON_FORM);
  const [generatingCoupons, setGeneratingCoupons] = useState(false);
  const [generatedCodes, setGeneratedCodes] = useState([]);

  // Report Dialog
  const [reportTarget, setReportTarget] = useState(null);
  const [report, setReport] = useState(null);
  const [reportLoading, setReportLoading] = useState(false);

  // Redirect if unauthenticated
  useEffect(() => {
    if (authStatus === "unauthenticated") {
      router.push(
        `/login?redirect=${encodeURIComponent(window.location.pathname)}`,
      );
    }
  }, [authStatus, router]);

  // Fetch Branches
  const fetchBranches = useCallback(async () => {
    if (!token) return;
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/branches/active/list`,
        { headers: authHeaders(token) },
      );
      const data = await readJson(response);
      setBranches(Array.isArray(data.data) ? data.data : []);
    } catch {
      // Branch filtering is optional
    }
  }, [token]);

  // Fetch Promotions
  const fetchPromotions = useCallback(
    async ({ silent = false } = {}) => {
      if (!token) return;
      if (silent) setRefreshing(true);
      else setLoading(true);
      setError(null);

      try {
        const params = new URLSearchParams();
        if (debouncedSearch.trim())
          params.set("search", debouncedSearch.trim());

        // Preset mapping to status parameter
        if (activePresetId === "archived") {
          params.set("status", "archived");
        } else if (activePresetId === "paused") {
          params.set("status", "paused");
        } else if (activePresetId === "draft") {
          params.set("status", "draft");
        }

        if (activeFilters.type && activeFilters.type !== "all") {
          params.set("type", activeFilters.type);
        }
        if (activeFilters.branch_id && activeFilters.branch_id !== "all") {
          params.set("branch_id", activeFilters.branch_id);
        }

        const response = await fetch(
          `${process.env.NEXT_PUBLIC_API_BASE_URL}/promotions?${params.toString()}`,
          { headers: authHeaders(token) },
        );
        const data = await readJson(response);
        if (!response.ok) {
          throw new Error(data.message || "Failed to load promotions");
        }

        const rows = Array.isArray(data.data) ? data.data : [];
        setPromotions(rows);
      } catch (err) {
        console.error("fetchPromotions error:", err);
        setError(err.message || "Failed to load promotions");
        toast.error(err.message || "Failed to load promotions");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token, debouncedSearch, activePresetId, activeFilters],
  );

  useEffect(() => {
    if (authStatus === "authenticated" && token) {
      fetchBranches();
    }
  }, [authStatus, token, fetchBranches]);

  useEffect(() => {
    if (authStatus !== "authenticated" || !token) return;
    fetchPromotions();
  }, [authStatus, token, fetchPromotions]);

  // Client-Side Filter & Search refinements
  const filteredPromotions = useMemo(() => {
    return promotions.filter((promo) => {
      const status = promo.effective_status || promo.status || "draft";

      // 1. Preset filter
      if (activePresetId === "active" && status !== "active") return false;
      if (activePresetId === "scheduled" && status !== "scheduled")
        return false;
      if (activePresetId === "paused" && status !== "paused") return false;
      if (activePresetId === "coupons" && !promo.requires_coupon) return false;
      if (activePresetId === "archived" && status !== "archived") return false;

      // 2. Active filters
      if (
        activeFilters.status &&
        activeFilters.status !== "all" &&
        status !== activeFilters.status
      ) {
        return false;
      }
      if (
        activeFilters.type &&
        activeFilters.type !== "all" &&
        promo.type !== activeFilters.type
      ) {
        return false;
      }
      if (
        activeFilters.branch_id &&
        activeFilters.branch_id !== "all" &&
        promo.branch_id &&
        promo.branch_id !== activeFilters.branch_id
      ) {
        return false;
      }

      // 3. Search query
      if (debouncedSearch.trim()) {
        const query = debouncedSearch.toLowerCase().trim();
        const nameMatch = promo.name?.toLowerCase().includes(query);
        const codeMatch = promo.code?.toLowerCase().includes(query);
        const typeMatch = promo.type?.toLowerCase().includes(query);
        const descMatch = promo.description?.toLowerCase().includes(query);
        if (!nameMatch && !codeMatch && !typeMatch && !descMatch) {
          return false;
        }
      }

      return true;
    });
  }, [promotions, activePresetId, activeFilters, debouncedSearch]);

  // Sort
  const sortedPromotions = useMemo(() => {
    const list = [...filteredPromotions];
    switch (sortValue) {
      case "priority_asc":
        return list.sort(
          (a, b) => (Number(a.priority) || 100) - (Number(b.priority) || 100),
        );
      case "priority_desc":
        return list.sort(
          (a, b) => (Number(b.priority) || 100) - (Number(a.priority) || 100),
        );
      case "newest":
        return list.sort(
          (a, b) => new Date(b.created_at) - new Date(a.created_at),
        );
      case "oldest":
        return list.sort(
          (a, b) => new Date(a.created_at) - new Date(b.created_at),
        );
      case "name_asc":
        return list.sort((a, b) => a.name.localeCompare(b.name));
      case "name_desc":
        return list.sort((a, b) => b.name.localeCompare(a.name));
      default:
        return list;
    }
  }, [filteredPromotions, sortValue]);

  // Paginated Data
  const pageCount = Math.ceil(sortedPromotions.length / pagination.pageSize);
  const paginatedPromotions = useMemo(() => {
    const start = pagination.pageIndex * pagination.pageSize;
    return sortedPromotions.slice(start, start + pagination.pageSize);
  }, [sortedPromotions, pagination.pageIndex, pagination.pageSize]);

  // Stats Counters
  const stats = useMemo(() => {
    let active = 0;
    let scheduled = 0;
    let paused = 0;
    let coupons = 0;

    promotions.forEach((promo) => {
      const status = promo.effective_status || promo.status;
      if (status === "active") active += 1;
      else if (status === "scheduled") scheduled += 1;
      else if (status === "paused" || status === "draft") paused += 1;

      if (promo.requires_coupon) coupons += 1;
    });

    return { active, scheduled, paused, coupons };
  }, [promotions]);

  // --- Handlers ---
  const handleToggleStatus = useCallback(
    async (promotion, action) => {
      if (!token) return;
      setBusyId(promotion.id);
      try {
        const response = await fetch(
          `${process.env.NEXT_PUBLIC_API_BASE_URL}/promotions/${promotion.id}/${action}`,
          { method: "PATCH", headers: authHeaders(token) },
        );
        const data = await readJson(response);
        if (!response.ok) {
          throw new Error(data.message || `Failed to ${action} promotion`);
        }
        toast.success(data.message || `Promotion ${action}d successfully`);
        fetchPromotions({ silent: true });
      } catch (err) {
        toast.error(err.message || `Failed to ${action} promotion`);
      } finally {
        setBusyId(null);
      }
    },
    [token, fetchPromotions],
  );

  const confirmArchive = useCallback(async () => {
    if (!archiveTarget || !token) return;
    setBusyId(archiveTarget.id);
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/promotions/${archiveTarget.id}`,
        { method: "DELETE", headers: authHeaders(token) },
      );
      const data = await readJson(response);
      if (!response.ok) {
        throw new Error(data.message || "Failed to archive promotion");
      }
      toast.success("Promotion archived");
      setArchiveTarget(null);
      fetchPromotions({ silent: true });
    } catch (err) {
      toast.error(err.message || "Failed to archive promotion");
    } finally {
      setBusyId(null);
    }
  }, [archiveTarget, token, fetchPromotions]);

  // Bulk Handlers
  const handleBulkActivate = useCallback(
    async (targetPromos) => {
      if (!targetPromos.length || !token) return;
      const count = targetPromos.length;
      toast.promise(
        Promise.all(
          targetPromos.map((p) =>
            fetch(
              `${process.env.NEXT_PUBLIC_API_BASE_URL}/promotions/${p.id}/activate`,
              { method: "PATCH", headers: authHeaders(token) },
            ),
          ),
        ),
        {
          loading: `Activating ${count} promotions...`,
          success: () => {
            fetchPromotions({ silent: true });
            return `${count} promotions activated`;
          },
          error: "Failed to activate selected promotions",
        },
      );
    },
    [token, fetchPromotions],
  );

  const handleBulkPause = useCallback(
    async (targetPromos) => {
      if (!targetPromos.length || !token) return;
      const count = targetPromos.length;
      toast.promise(
        Promise.all(
          targetPromos.map((p) =>
            fetch(
              `${process.env.NEXT_PUBLIC_API_BASE_URL}/promotions/${p.id}/pause`,
              { method: "PATCH", headers: authHeaders(token) },
            ),
          ),
        ),
        {
          loading: `Pausing ${count} promotions...`,
          success: () => {
            fetchPromotions({ silent: true });
            return `${count} promotions paused`;
          },
          error: "Failed to pause selected promotions",
        },
      );
    },
    [token, fetchPromotions],
  );

  const handleBulkArchive = useCallback(
    async (targetPromos) => {
      if (!targetPromos.length || !token) return;
      const count = targetPromos.length;
      toast.promise(
        Promise.all(
          targetPromos.map((p) =>
            fetch(
              `${process.env.NEXT_PUBLIC_API_BASE_URL}/promotions/${p.id}`,
              { method: "DELETE", headers: authHeaders(token) },
            ),
          ),
        ),
        {
          loading: `Archiving ${count} promotions...`,
          success: () => {
            fetchPromotions({ silent: true });
            return `${count} promotions archived`;
          },
          error: "Failed to archive selected promotions",
        },
      );
    },
    [token, fetchPromotions],
  );

  // Performance Report Dialog
  const openReport = useCallback(
    async (promotion) => {
      setReportTarget(promotion);
      setReport(null);
      setReportLoading(true);
      try {
        const response = await fetch(
          `${process.env.NEXT_PUBLIC_API_BASE_URL}/promotions/${promotion.id}/report`,
          { headers: authHeaders(token) },
        );
        const data = await readJson(response);
        if (!response.ok) {
          throw new Error(data.message || "Failed to load report");
        }
        setReport(data.data || null);
      } catch (err) {
        toast.error(err.message || "Failed to load report");
      } finally {
        setReportLoading(false);
      }
    },
    [token],
  );

  // Coupon Generator Dialog
  const openCouponDialog = useCallback((promotion) => {
    setCouponTarget(promotion);
    setCouponForm(EMPTY_COUPON_FORM);
    setGeneratedCodes([]);
  }, []);

  const generateCoupons = useCallback(async () => {
    if (!couponTarget || !token) return;
    setGeneratingCoupons(true);
    try {
      const payload = {
        promotion_id: couponTarget.id,
        count: Number(couponForm.count) || 1,
        prefix: couponForm.prefix || "",
        length: Number(couponForm.length) || 8,
        usage_limit_total:
          couponForm.usage_limit_total === ""
            ? null
            : Number(couponForm.usage_limit_total),
        usage_limit_per_customer:
          couponForm.usage_limit_per_customer === ""
            ? null
            : Number(couponForm.usage_limit_per_customer),
        valid_from: couponForm.valid_from || null,
        valid_to: couponForm.valid_to || null,
      };
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/promotions/coupons/bulk-generate`,
        {
          method: "POST",
          headers: authHeaders(token),
          body: JSON.stringify(payload),
        },
      );
      const data = await readJson(response);
      if (!response.ok) {
        throw new Error(data.message || "Failed to generate coupons");
      }
      setGeneratedCodes(data.data?.codes || []);
      toast.success(`${data.data?.count || 0} coupons generated`);
    } catch (err) {
      toast.error(err.message || "Failed to generate coupons");
    } finally {
      setGeneratingCoupons(false);
    }
  }, [couponTarget, token, couponForm]);

  const copyCodes = useCallback(async () => {
    if (!generatedCodes.length) return;
    try {
      await navigator.clipboard.writeText(generatedCodes.join("\n"));
      toast.success("Coupon codes copied to clipboard");
    } catch {
      toast.error("Clipboard access denied");
    }
  }, [generatedCodes]);

  // Open Simulator
  const handleOpenSimulator = useCallback((promotion = null) => {
    setSimulatorTargetPromotion(promotion);
    setSimulatorOpen(true);
  }, []);

  // --- Table Columns Definition ---
  const columns = useMemo(
    () => [
      // 1. Checkbox Select Column
      {
        id: "select",
        header: ({ table }) => (
          <Checkbox
            checked={
              table.getIsAllPageRowsSelected() ||
              (table.getIsSomePageRowsSelected() && "indeterminate")
            }
            onCheckedChange={(value) =>
              table.toggleAllPageRowsSelected(!!value)
            }
            aria-label="Select all"
            className="translate-y-[2px]"
          />
        ),
        cell: ({ row }) => (
          <Checkbox
            checked={row.getIsSelected()}
            onCheckedChange={(value) => row.toggleSelected(!!value)}
            aria-label="Select row"
            className="translate-y-[2px]"
          />
        ),
        enableSorting: false,
        enableHiding: false,
        size: 36,
      },

      // 2. Offer Name, Code & Badges Column
      {
        accessorKey: "name",
        header: "Offer / Campaign",
        cell: ({ row }) => {
          const promo = row.original;
          const couponCount = promo.coupons?.length || 0;

          return (
            <div className="flex flex-col gap-1 py-1">
              <button
                type="button"
                onClick={() => router.push(`/promotions/${promo.id}/edit`)}
                className="font-bold text-sm text-foreground hover:text-emerald-600 cursor-pointer transition-colors line-clamp-1 text-left p-0 bg-transparent border-none"
              >
                {promo.name}
              </button>

              <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                <Badge
                  variant="secondary"
                  className="px-1.5 py-0 text-[10px] font-normal"
                >
                  {getPromotionTypeLabel(promo.type)}
                </Badge>

                {promo.code && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      navigator.clipboard.writeText(promo.code);
                      toast.success(`Copied code: ${promo.code}`);
                    }}
                    className="inline-flex items-center gap-1 rounded bg-muted/80 px-1.5 py-0.5 font-mono text-[10px] hover:bg-muted cursor-pointer transition-colors border-none"
                    title="Click to copy code"
                  >
                    <Tag className="size-2.5 text-emerald-600" />
                    <span>{promo.code}</span>
                  </button>
                )}

                {promo.requires_coupon && (
                  <span className="inline-flex items-center gap-1 rounded bg-violet-500/10 text-violet-700 dark:text-violet-400 px-1.5 py-0.5 text-[10px] font-medium">
                    <Ticket className="size-2.5" />
                    {couponCount > 0 ? `${couponCount} Codes` : "Coupon"}
                  </span>
                )}

                {promo.is_stackable && (
                  <span className="rounded bg-blue-500/10 px-1.5 py-0.5 text-[10px] font-medium text-blue-600 dark:text-blue-400">
                    Stackable
                    {promo.stack_group ? ` · ${promo.stack_group}` : ""}
                  </span>
                )}

                {promo.is_exclusive && (
                  <span className="rounded bg-rose-500/10 px-1.5 py-0.5 text-[10px] font-medium text-rose-600 dark:text-rose-400">
                    Exclusive
                  </span>
                )}
              </div>
            </div>
          );
        },
      },

      // 3. Reward & Savings Summary Column
      {
        id: "reward",
        header: "Reward & Value",
        cell: ({ row }) => {
          const promo = row.original;
          const rewards = promo.rewards || [];

          return (
            <div className="flex flex-col gap-0.5 py-1">
              {rewards.length > 0 ? (
                rewards.slice(0, 2).map((entry, index) => (
                  <span
                    key={`${promo.id}-reward-${index}`}
                    className="text-xs font-semibold text-emerald-600 dark:text-emerald-400"
                  >
                    {getRewardSummary(entry)}
                  </span>
                ))
              ) : (
                <span className="text-xs text-muted-foreground">—</span>
              )}

              {promo.max_discount_amount && (
                <span className="text-[10px] text-muted-foreground">
                  Cap: {formatMoney(promo.max_discount_amount)}
                </span>
              )}
            </div>
          );
        },
      },

      // 4. Target Scope Column
      {
        id: "scope",
        header: "Target Scope",
        cell: ({ row }) => {
          const promo = row.original;
          const scopeSummary = getScopeSummary(promo.scopes);

          return (
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className="line-clamp-2 max-w-[200px] text-xs text-muted-foreground cursor-default">
                    {scopeSummary}
                  </span>
                </TooltipTrigger>
                <TooltipContent side="top" className="max-w-xs text-xs">
                  {scopeSummary}
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          );
        },
      },

      // 5. Schedule & Timers Column
      {
        id: "schedule",
        header: "Schedule & Timing",
        cell: ({ row }) => {
          const promo = row.original;
          const hasHappyHour =
            promo.days_of_week?.length || promo.start_time || promo.end_time;

          return (
            <div className="flex flex-col gap-0.5 text-xs text-muted-foreground py-1">
              <span>{formatDateTime(promo.start_at)}</span>
              <span className="text-[11px] opacity-80">
                → {formatDateTime(promo.end_at)}
              </span>

              {hasHappyHour && (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-600 dark:text-amber-400 mt-0.5">
                  <CalendarClock className="size-3" /> Happy Hour
                </span>
              )}
            </div>
          );
        },
      },

      // 6. Status Column
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => <PromotionStatusBadge promotion={row.original} />,
      },

      // 7. Actions Menu Column
      {
        id: "actions",
        header: () => <div className="text-right">Actions</div>,
        cell: ({ row }) => {
          const promo = row.original;
          const status = promo.effective_status || promo.status || "draft";
          const isActive = ["active", "scheduled"].includes(status);
          const isBusy = busyId === promo.id;

          return (
            <div className="flex items-center justify-end gap-1">
              {/* Quick Simulator Test */}
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8 text-emerald-600 hover:text-emerald-700"
                      onClick={() => handleOpenSimulator(promo)}
                    >
                      <FlaskConical className="size-4" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="top">Test in Simulator</TooltipContent>
                </Tooltip>
              </TooltipProvider>

              {/* Quick Edit */}
              {canEdit && (
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-8"
                        onClick={() =>
                          router.push(`/promotions/${promo.id}/edit`)
                        }
                      >
                        <Pencil className="size-4 text-muted-foreground hover:text-foreground" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent side="top">Edit Promotion</TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              )}

              {/* Quick Pause / Play Toggle */}
              {canEdit && (
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-8"
                        disabled={isBusy}
                        onClick={() =>
                          handleToggleStatus(
                            promo,
                            isActive ? "pause" : "activate",
                          )
                        }
                      >
                        {isBusy ? (
                          <Loader2 className="size-4 animate-spin text-muted-foreground" />
                        ) : isActive ? (
                          <Pause className="size-4 text-amber-600" />
                        ) : (
                          <Play className="size-4 text-emerald-600" />
                        )}
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent side="top">
                      {isActive ? "Pause offer" : "Activate offer"}
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              )}

              {/* More Actions Dropdown */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="size-8">
                    <MoreHorizontal className="size-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-52 text-xs">
                  {canEdit && (
                    <DropdownMenuItem
                      onClick={() =>
                        router.push(`/promotions/${promo.id}/edit`)
                      }
                    >
                      <Pencil className="size-3.5 mr-2" /> Edit Campaign
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem onClick={() => openReport(promo)}>
                    <BarChart3 className="size-3.5 mr-2 text-violet-600" />{" "}
                    Performance Report
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => handleOpenSimulator(promo)}>
                    <FlaskConical className="size-3.5 mr-2 text-emerald-600" />{" "}
                    Test in Simulator
                  </DropdownMenuItem>
                  {canManageCoupons && promo.requires_coupon && (
                    <DropdownMenuItem onClick={() => openCouponDialog(promo)}>
                      <Ticket className="size-3.5 mr-2 text-blue-600" /> Bulk
                      Generate Coupons
                    </DropdownMenuItem>
                  )}
                  {canArchive && status !== "archived" && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        className="text-rose-600 focus:text-rose-700"
                        onClick={() => setArchiveTarget(promo)}
                      >
                        <Archive className="size-3.5 mr-2" /> Archive Offer
                      </DropdownMenuItem>
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          );
        },
      },
    ],
    [
      canEdit,
      canArchive,
      canManageCoupons,
      busyId,
      router,
      handleOpenSimulator,
      handleToggleStatus,
      openReport,
      openCouponDialog,
    ],
  );

  // --- Filter Definitions for Enterprise Filter Bar ---
  const filterPresets = useMemo(
    () => [
      { id: "all", label: "All Offers" },
      { id: "active", label: "Active Now" },
      { id: "scheduled", label: "Scheduled" },
      { id: "paused", label: "Paused" },
      { id: "coupons", label: "Coupons" },
      { id: "archived", label: "Archived" },
    ],
    [],
  );

  const filterDefinitions = useMemo(
    () => [
      {
        key: "type",
        label: "Offer Type",
        type: "select",
        options: [
          { value: "all", label: "All Types" },
          ...PROMOTION_TYPES.map((t) => ({ value: t.value, label: t.label })),
        ],
      },
      {
        key: "status",
        label: "Status",
        type: "select",
        options: STATUS_FILTERS,
      },
      {
        key: "branch_id",
        label: "Branch",
        type: "select",
        options: [
          { value: "all", label: "All Branches" },
          ...branches.map((b) => ({ value: b.id, label: b.name })),
        ],
      },
    ],
    [branches],
  );

  const sortOptions = useMemo(
    () => [
      { value: "priority_asc", label: "Priority (Highest First)" },
      { value: "priority_desc", label: "Priority (Lowest First)" },
      { value: "newest", label: "Newest Created" },
      { value: "oldest", label: "Oldest Created" },
      { value: "name_asc", label: "Campaign Name (A-Z)" },
      { value: "name_desc", label: "Campaign Name (Z-A)" },
    ],
    [],
  );

  // Bulk Actions
  const bulkActionsComponent = useMemo(
    () => (
      <PromotionBulkActions
        table={null}
        onActivate={handleBulkActivate}
        onPause={handleBulkPause}
        onArchive={handleBulkArchive}
      />
    ),
    [handleBulkActivate, handleBulkPause, handleBulkArchive],
  );

  // Export Data Builder
  const exportData = useMemo(() => {
    return filteredPromotions.map((p) => ({
      ID: p.id,
      Name: p.name,
      Type: getPromotionTypeLabel(p.type),
      Code: p.code || "None",
      Status: p.effective_status || p.status,
      Priority: p.priority,
      "Stackable?": p.is_stackable ? "Yes" : "No",
      "Exclusive?": p.is_exclusive ? "Yes" : "No",
      "Requires Coupon?": p.requires_coupon ? "Yes" : "No",
      "Start Date": p.start_at || "Immediate",
      "End Date": p.end_at || "Indefinite",
      Reward: p.rewards?.[0] ? getRewardSummary(p.rewards[0]) : "None",
      Scope: getScopeSummary(p.scopes),
    }));
  }, [filteredPromotions]);

  // ─── Render ────────────────────────────────────────────────────────────────

  return (
    <div id="promotions-dashboard" className="animate-in fade-in duration-500">
      {/* Main Standardized Resource Layout */}
      <ResourceManagementLayout
        data={paginatedPromotions}
        exportData={exportData}
        exportFileName="Promotions_Offers_Catalog"
        storageKey="promotions_table_settings_v2"
        isLoading={loading || authStatus === "loading"}
        loadingSkeleton={<ProductSkeleton />}
        isError={!!error}
        errorMessage={error}
        onRetry={fetchPromotions}
        // Enterprise Filter System
        filterPresets={filterPresets}
        activePresetId={activePresetId}
        onSelectPreset={(presetId) => {
          setActivePresetId(presetId);
          setPagination((prev) => ({ ...prev, pageIndex: 0 }));
        }}
        filterDefinitions={filterDefinitions}
        activeFilters={activeFilters}
        onFilterChange={(key, val) => {
          setActiveFilters((prev) => ({ ...prev, [key]: val }));
          setPagination((prev) => ({ ...prev, pageIndex: 0 }));
        }}
        onRemoveFilter={(key) => {
          setActiveFilters((prev) => {
            const next = { ...prev };
            delete next[key];
            return next;
          });
          setPagination((prev) => ({ ...prev, pageIndex: 0 }));
        }}
        onClearAllFilters={() => {
          setActivePresetId("all");
          setActiveFilters({});
          setPagination((prev) => ({ ...prev, pageIndex: 0 }));
        }}
        // Header
        headerTitle={
          <HeaderContent
            totalCount={promotions.length}
            activeCount={stats.active}
          />
        }
        // Action Controls
        bulkActionsComponent={bulkActionsComponent}
        extraActions={
          <div className="flex items-center gap-2 shrink-0">
            {/* Primary New Campaign Split Button */}
            {canCreate && (
              <div className="flex items-center">
                <Button
                  onClick={() => router.push("/promotions/new")}
                  className="gap-2 rounded-r-none bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm font-semibold"
                >
                  <PlusCircle className="size-4" />
                  New Promotion
                </Button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      aria-label="More campaign actions"
                      className="px-2 bg-emerald-600 text-white hover:bg-emerald-700 border-l border-white/20 rounded-l-none"
                    >
                      <ChevronDown className="size-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent
                    align="end"
                    className="w-56 rounded-md border-border shadow-xl p-1.5 animate-in zoom-in-95"
                  >
                    <DropdownMenuItem
                      onClick={() => handleOpenSimulator(null)}
                      className="rounded-md px-3 py-2 cursor-pointer flex items-center gap-2.5 text-xs font-medium"
                    >
                      <FlaskConical className="size-4 text-emerald-600" />
                      <span>Test in Pricing Simulator</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => fetchPromotions({ silent: true })}
                      className="rounded-md px-3 py-2 cursor-pointer flex items-center gap-2.5 text-xs font-medium"
                    >
                      <RefreshCw className="size-4 text-blue-600" />
                      <span>Refresh Catalog</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            )}

            {/* Quick Simulator Tool Button if user doesn't have create access */}
            {!canCreate && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleOpenSimulator(null)}
                className="gap-1.5 text-xs font-medium"
              >
                <FlaskConical className="size-3.5 text-emerald-600" />
                Simulator
              </Button>
            )}
          </div>
        }
        // Table Config
        columns={columns}
        searchColumn="name"
        searchPlaceholder="Search promotions by name, code or keyword..."
        searchValue={search}
        onSearchChange={setSearch}
        pageCount={pageCount}
        totalRows={filteredPromotions.length}
        paginationState={pagination}
        onPaginationChange={setPagination}
        onRowClick={(row) => router.push(`/promotions/${row.id}/edit`)}
        sortOptions={sortOptions}
        sortValue={sortValue}
        onSortChange={(val) => {
          setSortValue(val);
          setPagination((prev) => ({ ...prev, pageIndex: 0 }));
        }}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        autoFocusSearch={false}
        renderGridItem={(row) => (
          <PromotionGridCard
            row={row}
            onEdit={(p) => router.push(`/promotions/${p.id}/edit`)}
            onToggleStatus={handleToggleStatus}
            onOpenReport={openReport}
            onOpenSimulator={handleOpenSimulator}
            onOpenCoupons={openCouponDialog}
            onArchive={(p) => setArchiveTarget(p)}
            canEdit={canEdit}
            canArchive={canArchive}
            canManageCoupons={canManageCoupons}
          />
        )}
      >
        {/* Archive Confirmation Alert */}
        <AlertDialog
          open={Boolean(archiveTarget)}
          onOpenChange={(open) => !open && setArchiveTarget(null)}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Archive this promotion?</AlertDialogTitle>
              <AlertDialogDescription>
                “{archiveTarget?.name}” will stop applying immediately. Past
                redemptions and sales invoice history stay fully intact.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={busyId === archiveTarget?.id}>
                Cancel
              </AlertDialogCancel>
              <AlertDialogAction
                className="bg-rose-600 hover:bg-rose-700 text-white"
                disabled={busyId === archiveTarget?.id}
                onClick={(e) => {
                  e.preventDefault();
                  confirmArchive();
                }}
              >
                {busyId === archiveTarget?.id ? "Archiving…" : "Archive"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Coupon Generation Modal */}
        <Dialog
          open={Boolean(couponTarget)}
          onOpenChange={(open) => {
            if (!open) {
              setCouponTarget(null);
              setGeneratedCodes([]);
            }
          }}
        >
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Ticket className="size-5 text-emerald-600" />
                Generate Coupon Codes
              </DialogTitle>
              <DialogDescription>
                Codes are uniquely generated for “{couponTarget?.name}”.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-3 sm:grid-cols-2 pt-2">
              <div className="space-y-1.5">
                <Label className="text-xs">Number of Codes</Label>
                <Input
                  type="number"
                  min={1}
                  max={5000}
                  value={couponForm.count}
                  onChange={(e) =>
                    setCouponForm((prev) => ({
                      ...prev,
                      count: e.target.value,
                    }))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Prefix (Optional)</Label>
                <Input
                  value={couponForm.prefix}
                  placeholder="e.g. FLASH"
                  onChange={(e) =>
                    setCouponForm((prev) => ({
                      ...prev,
                      prefix: e.target.value.toUpperCase(),
                    }))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Code Character Length</Label>
                <Input
                  type="number"
                  min={4}
                  max={32}
                  value={couponForm.length}
                  onChange={(e) =>
                    setCouponForm((prev) => ({
                      ...prev,
                      length: e.target.value,
                    }))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Total Usage Limit</Label>
                <Input
                  type="number"
                  min={0}
                  placeholder="Unlimited"
                  value={couponForm.usage_limit_total}
                  onChange={(e) =>
                    setCouponForm((prev) => ({
                      ...prev,
                      usage_limit_total: e.target.value,
                    }))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Per-Customer Limit</Label>
                <Input
                  type="number"
                  min={0}
                  placeholder="Unlimited"
                  value={couponForm.usage_limit_per_customer}
                  onChange={(e) =>
                    setCouponForm((prev) => ({
                      ...prev,
                      usage_limit_per_customer: e.target.value,
                    }))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Expiration Date</Label>
                <Input
                  type="datetime-local"
                  value={couponForm.valid_to}
                  onChange={(e) =>
                    setCouponForm((prev) => ({
                      ...prev,
                      valid_to: e.target.value,
                    }))
                  }
                />
              </div>
            </div>

            {generatedCodes.length > 0 && (
              <div className="mt-3 space-y-2 rounded-lg border bg-muted/40 p-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
                    {generatedCodes.length} Codes Ready
                  </span>
                  <Button variant="outline" size="sm" onClick={copyCodes}>
                    <Copy className="size-3.5 mr-1" /> Copy All
                  </Button>
                </div>
                <div className="max-h-36 overflow-y-auto font-mono text-xs leading-5 p-1 bg-background/50 rounded border">
                  {generatedCodes.join(" · ")}
                </div>
              </div>
            )}

            <DialogFooter className="pt-3">
              <Button variant="outline" onClick={() => setCouponTarget(null)}>
                Close
              </Button>
              <Button
                onClick={generateCoupons}
                disabled={generatingCoupons}
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                {generatingCoupons ? (
                  <Loader2 className="size-4 animate-spin mr-1.5" />
                ) : (
                  <Ticket className="size-4 mr-1.5" />
                )}
                Generate Vouchers
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Performance Analytics Dialog */}
        <Dialog
          open={Boolean(reportTarget)}
          onOpenChange={(open) => !open && setReportTarget(null)}
        >
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <BarChart3 className="size-5 text-violet-600" />
                Campaign Performance Analytics
              </DialogTitle>
              <DialogDescription>{reportTarget?.name}</DialogDescription>
            </DialogHeader>

            {reportLoading ? (
              <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground">
                <Loader2 className="size-5 animate-spin text-emerald-600" />
                Calculating redemption data...
              </div>
            ) : report ? (
              <div className="space-y-4 pt-2">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-lg border p-3 bg-muted/20">
                    <span className="text-xs text-muted-foreground font-medium">
                      Redemptions
                    </span>
                    <p className="text-xl font-bold text-foreground mt-0.5">
                      {report.summary?.redemptions || 0}
                    </p>
                  </div>
                  <div className="rounded-lg border p-3 bg-amber-500/5 border-amber-500/20">
                    <span className="text-xs text-amber-600 font-medium">
                      Discount Value
                    </span>
                    <p className="text-xl font-bold text-amber-700 dark:text-amber-400 mt-0.5">
                      {formatMoney(report.summary?.discount_given)}
                    </p>
                  </div>
                  <div className="rounded-lg border p-3 bg-blue-500/5 border-blue-500/20">
                    <span className="text-xs text-blue-600 font-medium">
                      Free Units
                    </span>
                    <p className="text-xl font-bold text-blue-700 dark:text-blue-400 mt-0.5">
                      {report.summary?.free_qty || 0}
                    </p>
                  </div>
                  <div className="rounded-lg border p-3 bg-violet-500/5 border-violet-500/20">
                    <span className="text-xs text-violet-600 font-medium">
                      Net Revenue
                    </span>
                    <p className="text-xl font-bold text-violet-700 dark:text-violet-400 mt-0.5">
                      {formatMoney(report.summary?.net_revenue)}
                    </p>
                  </div>
                </div>

                <div className="max-h-60 overflow-y-auto rounded-lg border">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/30">
                        <TableHead>Date</TableHead>
                        <TableHead className="text-right">
                          Redemptions
                        </TableHead>
                        <TableHead className="text-right">
                          Discount Given
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(report.daily || []).length === 0 ? (
                        <TableRow>
                          <TableCell
                            colSpan={3}
                            className="py-8 text-center text-sm text-muted-foreground"
                          >
                            No redemptions recorded for this offer yet.
                          </TableCell>
                        </TableRow>
                      ) : (
                        report.daily.map((row) => (
                          <TableRow key={row.date}>
                            <TableCell className="font-mono text-xs">
                              {row.date}
                            </TableCell>
                            <TableCell className="text-right font-medium">
                              {row.redemptions}
                            </TableCell>
                            <TableCell className="text-right text-emerald-600 font-medium">
                              {formatMoney(row.discount_given)}
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </div>
            ) : (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No analytics report available.
              </p>
            )}

            <DialogFooter className="pt-2">
              <Button variant="outline" onClick={() => setReportTarget(null)}>
                Close
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Pricing Simulator Modal */}
        <PromotionSimulator
          open={simulatorOpen}
          onOpenChange={setSimulatorOpen}
          accessToken={token}
          promotion={simulatorTargetPromotion}
          branches={branches}
        />
      </ResourceManagementLayout>
    </div>
  );
}
