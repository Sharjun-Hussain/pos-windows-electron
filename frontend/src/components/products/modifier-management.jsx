"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Checkbox } from "@/components/ui/checkbox";
import { StatusBadge } from "@/components/ui/status-badge";
import { Button } from "@/components/ui/button";
import ProductSkeleton from "@/app/skeletons/products/product-listing-skeleton";
import { PageHeader } from "@/components/general/page-header";
import { ResourceManagementLayout } from "../general/resource-management-layout";
import { getModifierColumns } from "./modifier-column";
import { ModifierGroupDialog } from "./ModifierGroupDialog";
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
  Layers,
  Edit3,
  Trash2,
  Power,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Loader2,
  Plus,
  UtensilsCrossed,
} from "lucide-react";
import { PERMISSIONS } from "@/lib/permissions";
import { cn } from "@/lib/utils";

// --- HEADER ---
const HeaderContent = () => (
  <PageHeader
    title="Modifier Groups & Add-ons"
    icon={Layers}
  />
);

// --- BULK ACTIONS ---
const ModifierBulkActions = ({ table, onDelete, onDeactivate, onActivate }) => {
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

// --- GRID VIEW CARD ---
const ModifierGridCard = ({
  row,
  onEdit,
  onDelete,
  onToggleStatus,
  canEdit,
  canDelete,
  canToggleStatus,
}) => {
  const group = row.original;
  const isSelected = row.getIsSelected();
  const mods = group.modifiers || [];
  const prodCount = group.products?.length || 0;

  return (
    <div
      className={cn(
        "group relative flex flex-col justify-between p-4 rounded-xl border transition-all bg-card",
        isSelected
          ? "border-emerald-500/40 shadow-sm ring-1 ring-emerald-500/20"
          : "border-border hover:border-border/80 hover:shadow-xs"
      )}
    >
      <div>
        {/* Header: Checkbox, Badge & Inline Actions */}
        <div className="flex items-center justify-between gap-2">
          <Checkbox
            checked={isSelected}
            onCheckedChange={(val) => row.toggleSelected(!!val)}
            className="translate-y-[1px]"
          />

          <div className="flex items-center gap-1">
            <StatusBadge
              status={group.is_active ? "active" : "inactive"}
              customLabel={group.is_active ? "Active" : "Disabled"}
              className="border-none shadow-none font-semibold text-[11px] px-2 py-0.5 rounded-sm"
            />

            {canToggleStatus && (
              <Button
                variant="ghost"
                size="icon"
                className={cn(
                  "h-7 w-7 text-muted-foreground hover:bg-slate-100 dark:hover:bg-zinc-800 rounded-md transition-colors",
                  group.is_active
                    ? "hover:text-amber-600 dark:hover:text-amber-400"
                    : "hover:text-emerald-600 dark:hover:text-emerald-400"
                )}
                title={group.is_active ? "Disable" : "Activate"}
                onClick={() => onToggleStatus(group)}
              >
                <Power className="size-3.5" />
              </Button>
            )}

            {canEdit && (
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-muted-foreground hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 dark:hover:text-emerald-400 rounded-md transition-colors"
                title="Edit"
                onClick={() => onEdit(group)}
              >
                <Edit3 className="size-3.5" />
              </Button>
            )}

            {canDelete && (
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-muted-foreground hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 dark:hover:text-rose-400 rounded-md transition-colors"
                title="Delete"
                onClick={() => onDelete(group)}
              >
                <Trash2 className="size-3.5" />
              </Button>
            )}
          </div>
        </div>

        {/* Identity & Details */}
        <div className="flex items-start gap-3 mt-3">
          <div className="size-9 rounded-lg bg-emerald-500/10 dark:bg-emerald-500/15 flex items-center justify-center border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 shrink-0">
            <Layers className="size-4" />
          </div>
          <div className="min-w-0 flex-1">
            <h3
              onClick={() => canEdit && onEdit(group)}
              className={cn(
                "font-semibold text-foreground text-sm truncate leading-snug",
                canEdit && "hover:text-emerald-600 dark:hover:text-emerald-400 cursor-pointer"
              )}
            >
              {group.name}
            </h3>
            <p className="text-[11px] text-muted-foreground font-mono truncate mt-0.5">
              {group.max_selection === 1 ? "Single choice" : `Multiple (up to ${group.max_selection})`} • {prodCount} products
            </p>
          </div>
        </div>

        {/* Description */}
        <p className="text-[12px] text-muted-foreground line-clamp-2 mt-2 leading-relaxed">
          {group.description || "No description provided."}
        </p>

        {/* Options chips */}
        <div className="mt-3 pt-2.5 border-t border-border/60">
          <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1.5">
            Options ({mods.length})
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            {mods.slice(0, 3).map((m) => (
              <span
                key={m.id || m.name}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-secondary text-secondary-foreground"
              >
                <span>{m.name}</span>
                <span className="font-mono text-emerald-600 dark:text-emerald-400 font-semibold">
                  +{parseFloat(m.price) > 0 ? parseFloat(m.price).toFixed(2) : "Free"}
                </span>
              </span>
            ))}
            {mods.length > 3 && (
              <span className="text-[10px] text-muted-foreground font-semibold px-1">
                +{mods.length - 3} more
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default function ModifierManagementPage() {
  const [groups, setGroups] = useState([]);
  const [viewMode, setViewMode] = useState("list");
  const [sortValue, setSortValue] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState(null);

  // Delete modal state
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Status toggle (Suspend / Activate) modal state
  const [statusTarget, setStatusTarget] = useState(null);
  const [isTogglingStatus, setIsTogglingStatus] = useState(false);

  const lastDeleteTargetRef = useRef(deleteTarget);
  if (deleteTarget) lastDeleteTargetRef.current = deleteTarget;
  const activeDeleteTarget = deleteTarget || lastDeleteTargetRef.current;

  const lastStatusTargetRef = useRef(statusTarget);
  if (statusTarget) lastStatusTargetRef.current = statusTarget;
  const activeStatusTarget = statusTarget || lastStatusTargetRef.current;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const { data: session, status } = useSession();
  const router = useRouter();
  const { hasPermission } = usePermission();

  const canCreate = hasPermission(PERMISSIONS.PRODUCT_CREATE) ?? true;
  const canEdit = hasPermission(PERMISSIONS.PRODUCT_EDIT) ?? true;
  const canDelete = hasPermission(PERMISSIONS.PRODUCT_DELETE) ?? true;
  const canToggleStatus = hasPermission(PERMISSIONS.PRODUCT_EDIT) ?? true;

  // Safe Auth Check
  useEffect(() => {
    if (status === "unauthenticated") {
      const returnUrl = window.location.pathname + window.location.search;
      router.push(`/login?return_url=${encodeURIComponent(returnUrl)}`);
    }
  }, [router, status]);

  // Fetch groups
  const fetchGroups = useCallback(async () => {
    if (!session?.accessToken) return;
    try {
      setLoading(true);
      setError(null);
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/modifiers`, {
        headers: { Authorization: `Bearer ${session.accessToken}` },
      });
      if (!res.ok) throw new Error("Failed to fetch modifier groups");
      const data = await res.json();
      if (data.status === "success" || Array.isArray(data.data)) {
        setGroups(Array.isArray(data.data) ? data.data : []);
      } else {
        throw new Error(data.message || "Failed to fetch modifier groups");
      }
    } catch (err) {
      setError(err.message);
      toast.error(err.message || "Failed to fetch modifier groups");
    } finally {
      setLoading(false);
    }
  }, [session?.accessToken]);

  useEffect(() => {
    if (status === "authenticated") {
      fetchGroups();
    }
  }, [status, fetchGroups]);

  // Form Modal Handlers
  const handleAddClick = useCallback(() => {
    setEditingGroup(null);
    setIsDialogOpen(true);
  }, []);

  const handleEditClick = useCallback((group) => {
    setEditingGroup(group);
    setIsDialogOpen(true);
  }, []);

  const handleDialogSuccess = useCallback(() => {
    setIsDialogOpen(false);
    setEditingGroup(null);
    fetchGroups();
  }, [fetchGroups]);

  const handleDialogClose = useCallback((open) => {
    setIsDialogOpen(open);
    if (!open) setEditingGroup(null);
  }, []);

  // Delete Handlers
  const handleDeleteTrigger = useCallback((target) => {
    if (Array.isArray(target)) {
      setDeleteTarget({
        ids: target.map((t) => t.id || t),
        name: `${target.length} modifier groups`,
        isBulk: true,
      });
    } else if (typeof target === "object" && target !== null) {
      setDeleteTarget(target);
    } else {
      const found = groups.find((c) => c.id === target);
      setDeleteTarget(found || { id: target, name: "this group" });
    }
  }, [groups]);

  const confirmDelete = useCallback(async () => {
    if (!session?.accessToken || !deleteTarget) return;
    setIsDeleting(true);
    try {
      const ids = deleteTarget.isBulk ? deleteTarget.ids : [deleteTarget.id];
      await Promise.all(
        ids.map((id) =>
          fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/modifiers/${id}`, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${session.accessToken}` },
          })
        )
      );
      toast.success(
        deleteTarget.isBulk
          ? "Modifier groups deleted successfully"
          : `Modifier group "${deleteTarget.name}" deleted successfully`
      );
      setDeleteTarget(null);
      fetchGroups();
    } catch (err) {
      toast.error("Failed to delete modifier group");
    } finally {
      setIsDeleting(false);
    }
  }, [session?.accessToken, deleteTarget, fetchGroups]);

  // Suspend / Activate Handlers
  const handleToggleStatusTrigger = useCallback((group) => {
    const action = group.is_active ? "deactivate" : "activate";
    setStatusTarget({
      group,
      action,
      name: group.name,
      id: group.id,
      isBulk: false,
    });
  }, []);

  const handleBulkDeactivateTrigger = useCallback((ids) => {
    setStatusTarget({
      ids,
      action: "deactivate",
      name: `${ids.length} groups`,
      isBulk: true,
    });
  }, []);

  const handleBulkActivateTrigger = useCallback((ids) => {
    setStatusTarget({
      ids,
      action: "activate",
      name: `${ids.length} groups`,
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
          ids.map((groupId) =>
            fetch(
              `${process.env.NEXT_PUBLIC_API_BASE_URL}/modifiers/${groupId}/${action}`,
              {
                method: "PATCH",
                headers: { Authorization: `Bearer ${session.accessToken}` },
              }
            )
          )
        );
        toast.success(`Modifier groups ${actionPast} successfully!`);
      } else {
        const res = await fetch(
          `${process.env.NEXT_PUBLIC_API_BASE_URL}/modifiers/${id}/${action}`,
          {
            method: "PATCH",
            headers: { Authorization: `Bearer ${session.accessToken}` },
          }
        );
        const data = await res.json();
        if (res.ok && data.status === "success") {
          toast.success(`Modifier group "${name}" ${actionPast} successfully!`);
        } else {
          toast.error(data.message || `Failed to ${action} modifier group`);
        }
      }
      setStatusTarget(null);
      fetchGroups();
    } catch (err) {
      toast.error(`Failed to ${action} modifier group`);
    } finally {
      setIsTogglingStatus(false);
    }
  }, [session?.accessToken, statusTarget, fetchGroups]);

  // Memoized Columns
  const columns = useMemo(
    () =>
      getModifierColumns({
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
      <ModifierBulkActions
        onDelete={handleDeleteTrigger}
        onDeactivate={handleBulkDeactivateTrigger}
        onActivate={handleBulkActivateTrigger}
      />
    ),
    [handleDeleteTrigger, handleBulkDeactivateTrigger, handleBulkActivateTrigger]
  );

  // Stats calculation
  const stats = useMemo(() => {
    const total = groups.length;
    const active = groups.filter((g) => g.is_active).length;
    const totalOptions = groups.reduce((acc, g) => acc + (g.modifiers?.length || 0), 0);
    return [
      {
        label: "Modifier Groups",
        value: total,
        icon: Layers,
        color: "text-emerald-600 dark:text-emerald-400",
        bgColor: "bg-emerald-500/10 border-emerald-500/20",
      },
      {
        label: "Active Groups",
        value: active,
        icon: CheckCircle2,
        color: "text-blue-600 dark:text-blue-400",
        bgColor: "bg-blue-500/10 border-blue-500/20",
      },
      {
        label: "Total Add-ons / Options",
        value: totalOptions,
        icon: UtensilsCrossed,
        color: "text-amber-600 dark:text-amber-400",
        bgColor: "bg-amber-500/10 border-amber-500/20",
      },
    ];
  }, [groups]);

  return (
    <div className="flex flex-col gap-5 w-full">
      <ResourceManagementLayout
        data={groups}
        columns={columns}
        isLoading={loading || status === "loading"}
        isError={!!error}
        errorMessage={error}
        onRetry={fetchGroups}
        headerTitle={<HeaderContent />}
        statCardsComponent={
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {stats.map((stat, idx) => (
              <div
                key={idx}
                className="bg-card rounded-xl p-4 border border-border shadow-xs flex items-center gap-3.5 transition-all hover:shadow-sm"
              >
                <div
                  className={cn(
                    "size-9 rounded-lg flex items-center justify-center border shrink-0",
                    stat.bgColor,
                    stat.color
                  )}
                >
                  <stat.icon className="size-4" />
                </div>
                <div className="flex flex-col">
                  <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                    {stat.label}
                  </span>
                  <span className="text-xl font-bold text-foreground tabular-nums leading-tight">
                    {stat.value}
                  </span>
                </div>
              </div>
            ))}
          </div>
        }
        addButtonLabel="New Modifier Group"
        onAddClick={canCreate ? handleAddClick : null}
        bulkActionsComponent={bulkActionsComponent}
        searchColumn="name"
        searchPlaceholder="Filter modifier groups by name..."
        loadingSkeleton={<ProductSkeleton />}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        onSortChange={setSortValue}
        renderGridItem={(row) => (
          <ModifierGridCard
            row={row}
            onEdit={handleEditClick}
            onDelete={handleDeleteTrigger}
            onToggleStatus={handleToggleStatusTrigger}
            canEdit={canEdit}
            canDelete={canDelete}
            canToggleStatus={canToggleStatus}
          />
        )}
      />

      {/* Modifier Group Create / Edit Dialog */}
      <ModifierGroupDialog
        open={isDialogOpen}
        onOpenChange={handleDialogClose}
        session={session}
        initialData={editingGroup}
        onSuccess={handleDialogSuccess}
      />

      {/* Delete Confirmation Alert */}
      <AlertDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && !isDeleting && setDeleteTarget(null)}
      >
        <AlertDialogContent className="sm:max-w-[420px] p-5 gap-0 rounded-xl bg-card border border-border">
          <AlertDialogHeader className="space-y-0">
            <div className="flex items-start gap-3">
              <div className="shrink-0 p-2 rounded-lg bg-rose-50 dark:bg-rose-500/10 border border-rose-100 dark:border-rose-500/20">
                <Trash2 className="size-4 text-rose-600 dark:text-rose-400" />
              </div>
              <div className="min-w-0 pr-4">
                <AlertDialogTitle className="text-[15px] font-semibold leading-tight text-foreground">
                  Delete {activeDeleteTarget?.isBulk ? "modifier groups" : "modifier group"}?
                </AlertDialogTitle>
                <AlertDialogDescription className="text-[12px] text-muted-foreground mt-1 leading-relaxed">
                  This will permanently delete{" "}
                  <span className="font-medium text-foreground">
                    {activeDeleteTarget?.name}
                  </span>
                  . Any product attachments and configured options will be removed.
                </AlertDialogDescription>
              </div>
            </div>
          </AlertDialogHeader>

          <AlertDialogFooter className="mt-4 flex-row justify-end gap-2">
            <AlertDialogCancel
              disabled={isDeleting}
              className="h-8 px-3 mt-0 text-[13px] font-medium border-border bg-background hover:bg-muted text-foreground shadow-xs rounded-lg transition-colors cursor-pointer"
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

      {/* Suspend / Activate Confirmation Alert */}
      <AlertDialog
        open={!!statusTarget}
        onOpenChange={(open) => !open && !isTogglingStatus && setStatusTarget(null)}
      >
        <AlertDialogContent className="sm:max-w-[420px] p-5 gap-0 rounded-xl bg-card border border-border">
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
                <AlertDialogTitle className="text-[15px] font-semibold leading-tight text-foreground">
                  {activeStatusTarget?.action === "deactivate"
                    ? `Suspend ${activeStatusTarget?.isBulk ? "modifier groups" : "modifier group"}?`
                    : `Activate ${activeStatusTarget?.isBulk ? "modifier groups" : "modifier group"}?`}
                </AlertDialogTitle>
                <AlertDialogDescription className="text-[12px] text-muted-foreground mt-1 leading-relaxed">
                  {activeStatusTarget?.action === "deactivate" ? (
                    <>
                      Are you sure you want to suspend{" "}
                      <span className="font-medium text-foreground">
                        {activeStatusTarget?.name}
                      </span>
                      ? Suspended modifier groups will not appear as selection options in POS orders.
                    </>
                  ) : (
                    <>
                      Are you sure you want to activate{" "}
                      <span className="font-medium text-foreground">
                        {activeStatusTarget?.name}
                      </span>
                      ? It will become active and available for product assignments and POS orders.
                    </>
                  )}
                </AlertDialogDescription>
              </div>
            </div>
          </AlertDialogHeader>

          <AlertDialogFooter className="mt-4 flex-row justify-end gap-2">
            <AlertDialogCancel
              disabled={isTogglingStatus}
              className="h-8 px-3 mt-0 text-[13px] font-medium border-border bg-background hover:bg-muted text-foreground shadow-xs rounded-lg transition-colors cursor-pointer"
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
                  Updating...
                </>
              ) : activeStatusTarget?.action === "deactivate" ? (
                "Suspend"
              ) : (
                "Activate"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
