"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { Edit3, Power, Tags, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { usePermission } from "@/hooks/use-permission";
import { PERMISSIONS } from "@/lib/permissions";
import { ResourceManagementLayout } from "@/components/general/resource-management-layout";
import { PageHeader } from "@/components/general/page-header";
import { StatusBadge } from "@/components/ui/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export default function WarrantyTypesPage() {
  const { data: session, status } = useSession();
  const token = session?.accessToken || session?.user?.accessToken;
  const { capabilities, isLoading: settingsLoading } = useAppSettings();
  const { hasPermission } = usePermission();
  const available = Boolean(capabilities?.features?.warranty || capabilities?.features?.serial_tracking);
  const canManage = hasPermission(PERMISSIONS.PRODUCT_EDIT);

  const [types, setTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [editor, setEditor] = useState(null); // { id?, label, description }
  const [confirmation, setConfirmation] = useState(null); // { type, action }

  const reload = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/warranty-types`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const body = await response.json();
      if (!response.ok || body.status !== "success") throw new Error(body.message || "Unable to load warranty types");
      setTypes(body.data || []);
    } catch (err) {
      setError(err.message || "Unable to load warranty types");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (status === "authenticated" && available && canManage) reload();
  }, [status, available, canManage, reload]);

  const request = async (path, method, body) => {
    setSaving(true);
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/warranty-types${path}`, {
        method,
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      const result = await response.json();
      if (!response.ok || result.status !== "success") throw new Error(result.message || "Unable to save warranty type");
      toast.success(result.message || "Warranty type updated");
      await reload();
      return true;
    } catch (err) {
      toast.error(err.message || "Unable to save warranty type");
      return false;
    } finally {
      setSaving(false);
    }
  };

  const saveEditor = async (event) => {
    event.preventDefault();
    if (!editor?.label?.trim()) return;
    const body = { label: editor.label.trim(), description: editor.description.trim() || null };
    const saved = editor.id
      ? await request(`/${editor.id}`, "PATCH", body)
      : await request("", "POST", body);
    if (saved) setEditor(null);
  };

  const confirmAction = async () => {
    if (!confirmation) return;
    const { type, action } = confirmation;
    const saved = action === "delete"
      ? await request(`/${type.id}`, "DELETE")
      : await request(`/${type.id}`, "PATCH", { is_active: !type.is_active });
    if (saved) setConfirmation(null);
  };

  const columns = useMemo(() => [
    {
      accessorKey: "label",
      header: "Warranty Type",
      cell: ({ row }) => (
        <div className="flex items-center gap-2.5 py-1">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-emerald-500/20 bg-emerald-500/10">
            <Tags className="size-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium">{row.original.label}</p>
            <p className="font-mono text-[11px] text-muted-foreground">{row.original.code}</p>
          </div>
        </div>
      ),
    },
    {
      accessorKey: "description",
      header: "Description",
      cell: ({ row }) => <span className="text-xs text-muted-foreground">{row.original.description || "—"}</span>,
    },
    {
      accessorKey: "is_system",
      header: "Source",
      cell: ({ row }) => (
        <Badge variant="outline" className="text-[11px] font-medium">
          {row.original.is_system ? "Default" : "Custom"}
        </Badge>
      ),
    },
    {
      accessorKey: "is_active",
      header: "Status",
      cell: ({ row }) => (
        <StatusBadge value={row.original.is_active} showIcon={false}
          label={row.original.is_active ? "Active" : "Inactive"}
          className="border-none px-2.5 text-xs font-semibold shadow-none" />
      ),
    },
    {
      id: "actions",
      header: () => <div className="pr-2 text-right text-xs font-semibold text-muted-foreground">Actions</div>,
      cell: ({ row }) => {
        const type = row.original;
        return (
          <div className="flex items-center justify-end gap-1">
            <Button variant="ghost" size="icon" className="size-7 text-muted-foreground hover:text-blue-600"
              title={`Edit ${type.label}`} aria-label={`Edit ${type.label}`}
              onClick={() => setEditor({ id: type.id, label: type.label, description: type.description || "" })}>
              <Edit3 className="size-3.5" />
            </Button>
            <Button variant="ghost" size="icon" className="size-7 text-muted-foreground hover:text-amber-600"
              title={type.is_active ? `Disable ${type.label}` : `Enable ${type.label}`}
              aria-label={type.is_active ? `Disable ${type.label}` : `Enable ${type.label}`}
              onClick={() => setConfirmation({ type, action: "toggle" })}>
              <Power className="size-3.5" />
            </Button>
            {!type.is_system && (
              <Button variant="ghost" size="icon" className="size-7 text-muted-foreground hover:text-rose-600"
                title={`Delete ${type.label}`} aria-label={`Delete ${type.label}`}
                onClick={() => setConfirmation({ type, action: "delete" })}>
                <Trash2 className="size-3.5" />
              </Button>
            )}
          </div>
        );
      },
    },
    { accessorKey: "searchText", enableHiding: true, header: "Search" },
  ], []);

  if (status === "loading" || settingsLoading) {
    return <div className="p-6 text-sm text-muted-foreground">Loading warranty types...</div>;
  }
  if (!available || !canManage) {
    return <div className="p-6 text-sm text-muted-foreground">Warranty type management is not available for this organization or role.</div>;
  }

  return (
    <>
      <ResourceManagementLayout
        data={types.map((type) => ({ ...type, searchText: `${type.label} ${type.code} ${type.description || ""}` }))}
        columns={columns}
        isLoading={loading}
        isError={!!error}
        errorMessage={error}
        onRetry={reload}
        keepLayoutOnLoading
        headerTitle={<PageHeader title="Warranty Types" icon={Tags} />}
        addButtonLabel="New Warranty Type"
        onAddClick={() => setEditor({ label: "", description: "" })}
        showExport={false}
        searchColumn="searchText"
        initialColumnVisibility={{ searchText: false }}
        searchPlaceholder="Search warranty types..."
        enableBulkActions={false}
        storageKey="warranty-types-table"
      />

      <Dialog open={!!editor} onOpenChange={(open) => { if (!open && !saving) setEditor(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editor?.id ? "Edit Warranty Type" : "New Warranty Type"}</DialogTitle>
            <DialogDescription>
              {editor?.id
                ? "Update the name shown on products. Its code stays unchanged for existing warranties."
                : "Add a warranty choice for this organization. Its code is generated from the name."}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={saveEditor} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="warranty-type-name">Name</Label>
              <Input id="warranty-type-name" autoFocus required maxLength={60} placeholder="e.g. Abans Care"
                value={editor?.label || ""} onChange={(event) => setEditor((old) => ({ ...old, label: event.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="warranty-type-description">Description (optional)</Label>
              <Input id="warranty-type-description" maxLength={255} placeholder="Brief coverage note"
                value={editor?.description || ""} onChange={(event) => setEditor((old) => ({ ...old, description: event.target.value }))} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" disabled={saving} onClick={() => setEditor(null)}>Cancel</Button>
              <Button type="submit" disabled={saving || !editor?.label?.trim()}>
                {saving ? "Saving..." : editor?.id ? "Save changes" : "Create type"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!confirmation} onOpenChange={(open) => { if (!open && !saving) setConfirmation(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmation?.action === "delete" ? "Delete warranty type?" : `${confirmation?.type?.is_active ? "Disable" : "Enable"} warranty type?`}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmation?.action === "delete"
                ? `Delete “${confirmation?.type?.label}”? Types used by products or sold units cannot be deleted; disable them instead.`
                : `Change the availability of “${confirmation?.type?.label}” for new product selections? Existing sold units keep their warranty.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={saving}>Cancel</AlertDialogCancel>
            <AlertDialogAction disabled={saving} onClick={(event) => { event.preventDefault(); confirmAction(); }}>
              {saving ? "Saving..." : "Confirm"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
