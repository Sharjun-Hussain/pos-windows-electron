"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Checkbox } from "@/components/ui/checkbox";
import { StatusBadge } from "@/components/ui/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import ProductSkeleton from "@/app/skeletons/products/product-listing-skeleton";
import { ResourceManagementLayout } from "../general/resource-management-layout";
import { PageHeader } from "../general/page-header";
import { MeasurementUnitDialog } from "./unit-measurement-dialog";
import { getMeasurementUnitColumns } from "./unit-measurement-column";
import { usePermission } from "@/hooks/use-permission";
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
import {
  Scale,
  Edit3,
  Trash2,
  Power,
  Layers,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Loader2,
} from "lucide-react";
import { PERMISSIONS } from "@/lib/permissions";
import { cn } from "@/lib/utils";

// --- Bulk Actions ---

// --- Bulk Actions ---
const MeasurementUnitBulkActions = ({ table, onDelete, onDeactivate, onActivate }) => {
  if (!table) return null;

  const selectedRows = table.getFilteredSelectedRowModel().rows;
  const numSelected = selectedRows.length;
  const selectedIds = selectedRows.map((row) => row.original.id);

  return (
    <>
      <DropdownMenuItem
        className="text-[13px] font-medium rounded-md cursor-pointer"
        disabled={numSelected === 0}
        onClick={() => {
          onActivate(selectedIds);
          table.resetRowSelection();
        }}
      >
        <span>Activate Selection</span>
      </DropdownMenuItem>

      <DropdownMenuItem
        className="text-[13px] font-medium rounded-md cursor-pointer text-amber-600 focus:text-amber-700"
        disabled={numSelected === 0}
        onClick={() => {
          onDeactivate(selectedIds);
          table.resetRowSelection();
        }}
      >
        <span>Suspend Selection</span>
      </DropdownMenuItem>

      <DropdownMenuSeparator className="my-1" />

      <DropdownMenuItem
        className="text-[13px] font-medium rounded-md cursor-pointer text-rose-500 focus:text-rose-600 focus:bg-rose-50 dark:focus:bg-rose-950/40"
        disabled={numSelected === 0}
        onClick={() => {
          onDelete(selectedRows.map((r) => r.original));
          table.resetRowSelection();
        }}
      >
        <span>Delete Selection</span>
      </DropdownMenuItem>
    </>
  );
};

// --- Grid View Card ---
export default function MeasurementUnitPage() {
  const [isNavigating, setIsNavigating] = useState(false);
  const [measurementUnits, setMeasurementUnits] = useState([]);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingUnit, setEditingUnit] = useState(null);

  // Delete modal state
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Status toggle (Suspend / Activate) modal state
  const [statusTarget, setStatusTarget] = useState(null);
  const [isTogglingStatus, setIsTogglingStatus] = useState(false);

  // Cache targets so during the exit animation the dialog does not flash empty or alternate states
  const lastDeleteTargetRef = useRef(deleteTarget);
  if (deleteTarget) {
    lastDeleteTargetRef.current = deleteTarget;
  }
  const activeDeleteTarget = deleteTarget || lastDeleteTargetRef.current;

  const lastStatusTargetRef = useRef(statusTarget);
  if (statusTarget) {
    lastStatusTargetRef.current = statusTarget;
  }
  const activeStatusTarget = statusTarget || lastStatusTargetRef.current;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const { data: session, status } = useSession();
  const router = useRouter();
  const { hasPermission } = usePermission();

  const canCreate = hasPermission(PERMISSIONS.UNIT_CREATE) || hasPermission(PERMISSIONS.PRODUCT_CREATE);
  const canEdit = hasPermission(PERMISSIONS.UNIT_EDIT) || hasPermission(PERMISSIONS.PRODUCT_EDIT);
  const canDelete = hasPermission(PERMISSIONS.UNIT_DELETE) || hasPermission(PERMISSIONS.PRODUCT_DELETE);
  const canToggleStatus = hasPermission(PERMISSIONS.UNIT_EDIT) || hasPermission(PERMISSIONS.PRODUCT_EDIT);

  // 1. Safe Auth Check
  useEffect(() => {
    if (status === "unauthenticated") {
      const returnUrl = window.location.pathname + window.location.search;
      router.push(`/login?return_url=${encodeURIComponent(returnUrl)}`);
    }
  }, [router, status]);

  // 2. Data Fetching
  const fetchMeasurementUnits = useCallback(async () => {
    if (!session?.accessToken) return;
    try {
      setLoading(true);
      setError(null);
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/measurement-units?size=1000`,
        {
          headers: { Authorization: `Bearer ${session.accessToken}` },
        }
      );
      if (!response.ok) throw new Error("Failed to fetch");
      const data = await response.json();

      if (data.status === "success") {
        setMeasurementUnits(data.data.data || []);
      } else {
        throw new Error(data.message || "Failed to fetch");
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [session?.accessToken]);

  useEffect(() => {
    if (status === "authenticated") {
      fetchMeasurementUnits();
    }
  }, [status, fetchMeasurementUnits]);

  // 3. Form Modal Handlers
  const handleAddClick = useCallback(() => {
    setEditingUnit(null);
    setIsDialogOpen(true);
  }, []);

  const handleEditClick = useCallback((unit) => {
    setEditingUnit(unit);
    setIsDialogOpen(true);
  }, []);

  const handleDialogSuccess = useCallback(() => {
    setIsDialogOpen(false);
    setEditingUnit(null);
    fetchMeasurementUnits();
  }, [fetchMeasurementUnits]);

  const handleDialogClose = useCallback((open) => {
    setIsDialogOpen(open);
    if (!open) setEditingUnit(null);
  }, []);

  // 4. Delete Handlers
  const handleDeleteTrigger = useCallback((target) => {
    if (Array.isArray(target)) {
      setDeleteTarget({
        ids: target.map((t) => t.id || t),
        name: `${target.length} units`,
        isBulk: true,
      });
    } else if (typeof target === "object" && target !== null) {
      setDeleteTarget(target);
    } else {
      const found = measurementUnits.find((c) => c.id === target);
      setDeleteTarget(found || { id: target, name: "this measurement unit" });
    }
  }, [measurementUnits]);

  const confirmDelete = useCallback(async () => {
    if (!session?.accessToken || !deleteTarget) return;
    setIsDeleting(true);
    try {
      const ids = deleteTarget.isBulk ? deleteTarget.ids : [deleteTarget.id];
      await Promise.all(
        ids.map((id) =>
          fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/measurement-units/${id}`, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${session.accessToken}` },
          })
        )
      );
      toast.success(
        deleteTarget.isBulk
          ? "Measurement units deleted successfully"
          : `Measurement unit "${deleteTarget.name}" deleted successfully`
      );
      setDeleteTarget(null);
      fetchMeasurementUnits();
    } catch (err) {
      toast.error("Failed to delete measurement unit");
    } finally {
      setIsDeleting(false);
    }
  }, [session?.accessToken, deleteTarget, fetchMeasurementUnits]);

  // 5. Suspend / Activate Handlers
  const handleToggleStatusTrigger = useCallback((unit) => {
    const action = unit.is_active ? "deactivate" : "activate";
    setStatusTarget({
      category: unit,
      action,
      name: unit.name,
      id: unit.id,
      isBulk: false,
    });
  }, []);

  const handleBulkDeactivateTrigger = useCallback((ids) => {
    setStatusTarget({
      ids,
      action: "deactivate",
      name: `${ids.length} units`,
      isBulk: true,
    });
  }, []);

  const handleBulkActivateTrigger = useCallback((ids) => {
    setStatusTarget({
      ids,
      action: "activate",
      name: `${ids.length} units`,
      isBulk: true,
    });
  }, []);

  const confirmToggleStatus = useCallback(async () => {
    if (!session?.accessToken || !statusTarget) return;
    setIsTogglingStatus(true);
    const { action, isBulk, ids, id, name } = statusTarget;
    const actionPast = action === "activate" ? "activated" : "suspended";

    try {
      if (isBulk) {
        await Promise.all(
          ids.map((catId) =>
            fetch(
              `${process.env.NEXT_PUBLIC_API_BASE_URL}/measurement-units/${catId}/${action}`,
              {
                method: "PATCH",
                headers: { Authorization: `Bearer ${session.accessToken}` },
              }
            )
          )
        );
        toast.success(`Measurement units ${actionPast} successfully!`);
      } else {
        const res = await fetch(
          `${process.env.NEXT_PUBLIC_API_BASE_URL}/measurement-units/${id}/${action}`,
          {
            method: "PATCH",
            headers: { Authorization: `Bearer ${session.accessToken}` },
          }
        );
        const data = await res.json();
        if (res.ok && data.status === "success") {
          toast.success(`Measurement unit "${name}" ${actionPast} successfully!`);
        } else {
          toast.error(data.message || `Failed to ${action} unit`);
        }
      }
      setStatusTarget(null);
      fetchMeasurementUnits();
    } catch (err) {
      toast.error(`Failed to ${action} measurement unit`);
    } finally {
      setIsTogglingStatus(false);
    }
  }, [session?.accessToken, statusTarget, fetchMeasurementUnits]);

  // 6. Memoized Columns
  const columns = useMemo(
    () =>
      getMeasurementUnitColumns({
        onDelete: handleDeleteTrigger,
        onToggleStatus: handleToggleStatusTrigger,
        onEdit: handleEditClick,
        canEdit,
        canDelete,
        canToggleStatus,
      }),
    [
      handleDeleteTrigger,
      handleToggleStatusTrigger,
      handleEditClick,
      canEdit,
      canDelete,
      canToggleStatus,
    ]
  );

  const bulkActionsComponent = useMemo(
    () => (
      <MeasurementUnitBulkActions
        onDelete={handleDeleteTrigger}
        onDeactivate={handleBulkDeactivateTrigger}
        onActivate={handleBulkActivateTrigger}
      />
    ),
    [handleDeleteTrigger, handleBulkDeactivateTrigger, handleBulkActivateTrigger]
  );

  const stats = useMemo(() => {
    const total = measurementUnits.length;
    const active = measurementUnits.filter((b) => b.is_active).length;
    const inactive = total - active;
    return [
      {
        label: "Total Metric Units",
        value: total,
        icon: Layers,
        color: "text-emerald-600 dark:text-emerald-400",
        bgColor: "bg-emerald-500/10 border-emerald-500/20",
      },
      {
        label: "Active Definitions",
        value: active,
        icon: CheckCircle2,
        color: "text-blue-600 dark:text-blue-400",
        bgColor: "bg-blue-500/10 border-blue-500/20",
      },
      {
        label: "Suspended",
        value: inactive,
        icon: XCircle,
        color: "text-amber-600 dark:text-amber-400",
        bgColor: "bg-amber-500/10 border-amber-500/20",
      },
    ];
  }, [measurementUnits]);

  return (
    <div className="flex flex-col gap-5">
      <ResourceManagementLayout
        data={measurementUnits}
        columns={columns}
        isLoading={loading || status === "loading"}
        isError={!!error}
        errorMessage={error}
        onRetry={fetchMeasurementUnits}
        headerTitle={<PageHeader title="Units of Measurement" icon={Scale} />}
        statCardsComponent={null}
        addButtonLabel="New Metric Unit"
        onAddClick={canCreate ? handleAddClick : null}
        isAdding={isNavigating}
        bulkActionsComponent={bulkActionsComponent}
        searchColumn="name"
        searchPlaceholder="Filter measurement units by name..."
        loadingSkeleton={<ProductSkeleton />}
      />

      {/* Shopify-Style Compact Form Modal */}
      <MeasurementUnitDialog
        open={isDialogOpen}
        onOpenChange={handleDialogClose}
        onSuccess={handleDialogSuccess}
        session={session}
        initialData={editingUnit}
      />

      {/* Shopify-Style Delete Confirmation Alert */}
      <AlertDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && !isDeleting && setDeleteTarget(null)}
      >
        <AlertDialogContent className="sm:max-w-[420px] p-5 gap-0 rounded-xl bg-[#f1f2f4] dark:bg-[#0f0f11] border border-[#dcdfe3] dark:border-[#2e3035]">
          <AlertDialogHeader className="space-y-0">
            <div className="flex items-start gap-3">
              <div className="shrink-0 p-2 rounded-lg bg-rose-50 dark:bg-rose-500/10 border border-rose-100 dark:border-rose-500/20">
                <Trash2 className="size-4 text-rose-600 dark:text-rose-400" />
              </div>
              <div className="min-w-0 pr-4">
                <AlertDialogTitle className="text-[15px] font-semibold leading-tight text-[#1a1a1a] dark:text-[#f3f4f6]">
                  Delete {activeDeleteTarget?.isBulk ? "units" : "unit"}?
                </AlertDialogTitle>
                <AlertDialogDescription className="text-[12px] text-[#616161] dark:text-[#9ca3af] mt-1 leading-relaxed">
                  This will permanently delete{" "}
                  <span className="font-medium text-[#303030] dark:text-[#d1d5db]">
                    {activeDeleteTarget?.name}
                  </span>
                  . This action cannot be undone.
                </AlertDialogDescription>
              </div>
            </div>
          </AlertDialogHeader>

          <AlertDialogFooter className="mt-4 flex-row justify-end gap-2">
            <AlertDialogCancel
              disabled={isDeleting}
              className="h-8 px-3 mt-0 text-[13px] font-medium border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#1a1b1e] hover:bg-[#f7f7f7] dark:hover:bg-[#25272c] text-[#303030] dark:text-[#f3f4f6] shadow-xs rounded-lg transition-colors cursor-pointer"
            >
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                confirmDelete();
              }}
              disabled={isDeleting}
              className="h-8 px-3.5 text-[13px] font-semibold bg-rose-600 hover:bg-rose-700 text-white rounded-lg transition-all disabled:opacity-60 cursor-pointer shadow-xs"
            >
              {isDeleting ? (
                <>
                  <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                  Deleting...
                </>
              ) : (
                "Delete"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Shopify-Style Suspend / Activate Confirmation Alert */}
      <AlertDialog
        open={!!statusTarget}
        onOpenChange={(open) => !open && !isTogglingStatus && setStatusTarget(null)}
      >
        <AlertDialogContent className="sm:max-w-[420px] p-5 gap-0 rounded-xl bg-[#f1f2f4] dark:bg-[#0f0f11] border border-[#dcdfe3] dark:border-[#2e3035]">
          <AlertDialogHeader className="space-y-0">
            <div className="flex items-start gap-3">
              <div
                className={cn(
                  "shrink-0 p-2 rounded-lg border",
                  activeStatusTarget?.action === "deactivate"
                    ? "bg-amber-50 dark:bg-amber-500/10 border-amber-100 dark:border-amber-500/20 text-amber-600 dark:text-amber-400"
                    : "bg-emerald-50 dark:bg-emerald-500/10 border-emerald-100 dark:border-emerald-500/20 text-emerald-600 dark:text-emerald-400"
                )}
              >
                {activeStatusTarget?.action === "deactivate" ? (
                  <AlertTriangle className="size-4" />
                ) : (
                  <CheckCircle2 className="size-4" />
                )}
              </div>
              <div className="min-w-0 pr-4">
                <AlertDialogTitle className="text-[15px] font-semibold leading-tight text-[#1a1a1a] dark:text-[#f3f4f6]">
                  {activeStatusTarget?.action === "deactivate"
                    ? `Suspend ${activeStatusTarget?.isBulk ? "units" : "unit"}?`
                    : `Activate ${activeStatusTarget?.isBulk ? "units" : "unit"}?`}
                </AlertDialogTitle>
                <AlertDialogDescription className="text-[12px] text-[#616161] dark:text-[#9ca3af] mt-1 leading-relaxed">
                  {activeStatusTarget?.action === "deactivate" ? (
                    <>
                      Are you sure you want to suspend{" "}
                      <span className="font-medium text-[#303030] dark:text-[#d1d5db]">
                        {activeStatusTarget?.name}
                      </span>
                      ? This metric unit will be marked suspended and hidden from active catalog selections.
                    </>
                  ) : (
                    <>
                      Are you sure you want to activate{" "}
                      <span className="font-medium text-[#303030] dark:text-[#d1d5db]">
                        {activeStatusTarget?.name}
                      </span>
                      ? It will become active and available for product assignments.
                    </>
                  )}
                </AlertDialogDescription>
              </div>
            </div>
          </AlertDialogHeader>

          <AlertDialogFooter className="mt-4 flex-row justify-end gap-2">
            <AlertDialogCancel
              disabled={isTogglingStatus}
              className="h-8 px-3 mt-0 text-[13px] font-medium border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#1a1b1e] hover:bg-[#f7f7f7] dark:hover:bg-[#25272c] text-[#303030] dark:text-[#f3f4f6] shadow-xs rounded-lg transition-colors cursor-pointer"
            >
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                confirmToggleStatus();
              }}
              disabled={isTogglingStatus}
              className={cn(
                "h-8 px-3.5 text-[13px] font-semibold text-white rounded-lg transition-all disabled:opacity-60 cursor-pointer shadow-xs",
                activeStatusTarget?.action === "deactivate"
                  ? "bg-amber-600 hover:bg-amber-700"
                  : "bg-emerald-600 hover:bg-emerald-700"
              )}
            >
              {isTogglingStatus ? (
                <>
                  <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                  {activeStatusTarget?.action === "deactivate"
                    ? "Suspending..."
                    : "Activating..."}
                </>
              ) : activeStatusTarget?.action === "deactivate" ? (
                "Suspend Unit"
              ) : (
                "Activate Unit"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
