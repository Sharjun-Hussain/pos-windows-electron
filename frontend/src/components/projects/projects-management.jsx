"use client";
import { PageHeader } from '@/components/general/page-header';

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  FolderKanban,
  Plus,
  RefreshCcw,
  Building,
  Calendar,
  Wallet,
  Activity,
  Edit,
  Trash2,
  HardHat,
  X,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ResourceManagementLayout } from "@/components/general/resource-management-layout";
import { format } from "date-fns";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { GlobalProjectsDashboard } from "./global-projects-dashboard";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DataTable } from "../general/data-table";

export function ProjectsManagement() {
  const { data: session } = useSession();
  const router = useRouter();
  const { formatCurrency } = useAppSettings();

  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [editProject, setEditProject] = useState(null);
  const [editForm, setEditForm] = useState({
    name: "",
    status: "Not Started",
    start_date: "",
    end_date: "",
    contract_value: "",
    customer_id: "",
    manager_id: "",
    description: "",
  });
  const [saving, setSaving] = useState(false);
  const [deleteId, setDeleteId] = useState(null);
  const [customers, setCustomers] = useState([]);
  const [employees, setEmployees] = useState([]);

  const authHeaders = (json = false) => ({
    Authorization: `Bearer ${session?.accessToken}`,
    ...(json ? { "Content-Type": "application/json" } : {}),
  });

  const fetchData = useCallback(async () => {
    if (!session?.accessToken) return;
    setLoading(true);
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/projects`, {
        headers: { Authorization: `Bearer ${session.accessToken}` },
      });
      const result = await res.json();
      if (result.status === 'success' || Array.isArray(result.data)) {
         const rawData = Array.isArray(result.data) ? result.data : (result.data?.data || []);
         const flattenedData = rawData.map(item => ({
             ...item,
             searchText: `${item.name} ${item.client?.name || ''} ${item.status}`.toLowerCase()
         }));
         setData(flattenedData);
      } else {
        toast.error(result.message || "Failed to fetch projects");
      }
    } catch (error) {
      console.error("Error fetching projects:", error);
      toast.error("Failed to fetch projects");
    } finally {
      setLoading(false);
    }
  }, [session]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const fetchOptions = useCallback(async () => {
    if (!session?.accessToken) return;
    try {
      const [custRes, empRes] = await Promise.all([
        fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/customers`, { headers: authHeaders() }).catch(() => null),
        fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/hrm/employees`, { headers: authHeaders() }).catch(() => null),
      ]);
      if (custRes) {
        const j = await custRes.json().catch(() => ({}));
        setCustomers(Array.isArray(j.data) ? j.data : j.data?.data || []);
      }
      if (empRes) {
        const j = await empRes.json().catch(() => ({}));
        setEmployees(Array.isArray(j.data) ? j.data : j.data?.data || []);
      }
    } catch {
      // reference data is best-effort
    }
    // biome-ignore lint/correctness/useExhaustiveDependencies: session token only
  }, [session]);

  const openEdit = useCallback((row) => {
    setEditProject(row);
    setEditForm({
      name: row.name || "",
      status: row.status || "Not Started",
      start_date: row.start_date || "",
      end_date: row.end_date || "",
      contract_value: row.contract_value ?? "",
      customer_id: row.customer_id || "",
      manager_id: row.manager_id || "",
      description: row.description || "",
    });
    fetchOptions();
  }, [fetchOptions]);

  const saveEdit = async () => {
    if (!editProject || !editForm.name.trim()) {
      toast.error("Project name is required");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/projects/${editProject.id}`, {
        method: "PUT",
        headers: authHeaders(true),
        body: JSON.stringify({
          name: editForm.name.trim(),
          status: editForm.status,
          start_date: editForm.start_date || null,
          end_date: editForm.end_date || null,
          contract_value: editForm.contract_value === "" ? 0 : parseFloat(editForm.contract_value),
          customer_id: editForm.customer_id || null,
          manager_id: editForm.manager_id || null,
          description: editForm.description?.trim() || null,
        }),
      });
      const result = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(result.message || "Failed to update project");
      const client = customers.find((c) => c.id === (editForm.customer_id || null));
      setData((prev) =>
        prev.map((p) =>
          p.id === editProject.id
            ? {
                ...p,
                name: editForm.name.trim(),
                status: editForm.status,
                start_date: editForm.start_date || null,
                end_date: editForm.end_date || null,
                contract_value: editForm.contract_value === "" ? 0 : parseFloat(editForm.contract_value),
                customer_id: editForm.customer_id || null,
                client: client ? { name: client.name } : p.client,
                manager_id: editForm.manager_id || null,
                description: editForm.description?.trim() || null,
                searchText: `${editForm.name} ${client?.name || p.client?.name || ""} ${editForm.status}`.toLowerCase(),
              }
            : p,
        ),
      );
      toast.success("Project updated");
      setEditProject(null);
    } catch (err) {
      toast.error(err.message || "Failed to update project");
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteId) return;
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/projects/${deleteId}`, {
        method: "DELETE",
        headers: authHeaders(),
      });
      const result = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(result.message || "Failed to delete project");
      setData((prev) => prev.filter((p) => p.id !== deleteId));
      toast.success("Project deleted");
    } catch (err) {
      toast.error(err.message || "Failed to delete project");
    } finally {
      setDeleteId(null);
    }
  };

  const columns = useMemo(() => [
    {
      accessorKey: "name",
      header: "Project",
      cell: ({ row }) => (
        <div className="flex items-center gap-3 py-1">
          <Avatar className="h-8 w-8 border border-border shadow-xs bg-emerald-500/10">
            <AvatarFallback className="bg-transparent text-emerald-600 font-bold text-[10px]">
              <FolderKanban className="size-4" />
            </AvatarFallback>
          </Avatar>
          <div className="flex flex-col">
            <button
              onClick={() => router.push(`/projects/${row.original.id}`)}
              className="text-[13px] font-medium text-foreground hover:text-emerald-600 hover:underline transition-colors text-left leading-none"
            >
              {row.getValue("name")}
            </button>
            <span className="text-[10px] text-muted-foreground mt-1 line-clamp-1">{row.original?.description || 'No description'}</span>
          </div>
        </div>
      )
    },
    {
      accessorKey: "client",
      header: "Client",
      cell: ({ row }) => (
        <div className="flex flex-col">
          <span className="text-[12px] font-medium text-foreground">
            {row.original.client?.name || "Internal"}
          </span>
        </div>
      )
    },
    {
      accessorKey: "searchText",
      header: "Search",
      enableHiding: true,
      cell: () => null,
    },
    {
      accessorKey: "contract_value",
      header: () => <div className="text-right pr-2">Budget</div>,
      cell: ({ row }) => (
        <div className="text-right pr-2">
           <span className="text-[13px] font-bold tracking-tight text-foreground">
             {formatCurrency(parseFloat(row.original.contract_value || 0))}
           </span>
        </div>
      )
    },
    {
      accessorKey: "timeline",
      header: "Timeline",
      cell: ({ row }) => (
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-1.5 text-[10px] font-medium text-muted-foreground">
            <Calendar className="size-3" />
            {row.original.start_date ? format(new Date(row.original.start_date), "MMM dd, yyyy") : 'Not set'}
          </div>
          <div className="flex items-center gap-1.5 text-[10px] font-medium text-muted-foreground">
            <Activity className="size-3" />
            {row.original.end_date ? format(new Date(row.original.end_date), "MMM dd, yyyy") : 'Not set'}
          </div>
        </div>
      )
    },
    {
      accessorKey: "status",
      header: () => <div className="text-center">Status</div>,
      cell: ({ row }) => {
        const isCompleted = row.getValue("status") === "Completed";
        const isActive = row.getValue("status") === "In Progress";
        return (
          <div className="flex justify-center">
            <Badge variant="outline" className={cn(
              "text-[10px] font-bold tracking-wide shadow-none border uppercase",
              isActive ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20" :
              isCompleted ? "bg-blue-500/10 text-blue-600 border-blue-500/20" :
              "bg-amber-500/10 text-amber-600 border-amber-500/20"
            )}>
              {row.getValue("status")}
            </Badge>
          </div>
        )
      }
    },
    {
      id: "actions",
      header: () => <div className="text-right pr-4">Actions</div>,
      cell: ({ row }) => (
        <div className="flex justify-end gap-1 px-4">
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-muted-foreground hover:text-emerald-600 hover:bg-emerald-50"
              onClick={() => router.push(`/projects/${row.original.id}`)}
            >
              <FolderKanban className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-muted-foreground hover:text-blue-600 hover:bg-blue-50"
              onClick={() => openEdit(row.original)}
            >
              <Edit className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
              onClick={() => setDeleteId(row.original.id)}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
        </div>
      )
    }
  ], [formatCurrency, router, openEdit]);

  return (
    <div className="p-4 md:p-6 bg-background min-h-screen">
      <Tabs defaultValue="dashboard" className="w-full">
        <div className="flex items-center justify-between mb-6">
          <PageHeader
            title="Project Pipeline"
            icon={FolderKanban}
          />
          
          <div className="flex items-center gap-4">
            <TabsList className="bg-muted p-1 rounded-xl">
              <TabsTrigger value="dashboard" className="rounded-lg data-[state=active]:bg-background px-6 py-2 text-sm font-semibold">
                Dashboard
              </TabsTrigger>
              <TabsTrigger value="list" className="rounded-lg data-[state=active]:bg-background px-6 py-2 text-sm font-semibold">
                Projects List
              </TabsTrigger>
            </TabsList>
            <Button onClick={() => router.push('/projects/new')} className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl h-10 px-4 shadow-sm">
              <Plus className="mr-2 h-4 w-4" /> New Project
            </Button>
          </div>
        </div>

        <TabsContent value="dashboard" className="mt-0">
          <GlobalProjectsDashboard projects={data} />
        </TabsContent>
        
        <TabsContent value="list" className="mt-0">
          <div className="-mx-4 md:-mx-6">
            <ResourceManagementLayout
              data={data}
              columns={columns}
              isLoading={loading}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
            />
          </div>
        </TabsContent>
      </Tabs>

      {/* Edit project modal */}
      {editProject && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="w-[520px] max-h-[90vh] overflow-y-auto bg-card rounded-2xl shadow-2xl border border-border">
            <div className="flex items-center justify-between px-5 py-4 border-b border-border sticky top-0 bg-card z-10">
              <h3 className="text-[15px] font-bold">Edit project</h3>
              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setEditProject(null)} aria-label="Close">
                <X className="w-4 h-4" />
              </Button>
            </div>
            <div className="px-5 py-4 flex flex-col gap-4">
              <div>
                <label className="text-[12px] font-bold text-muted-foreground block mb-1.5">Project name</label>
                <input
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  className="w-full bg-muted/40 border border-border rounded-xl px-3 py-2.5 text-[13px] font-semibold outline-none focus:border-emerald-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[12px] font-bold text-muted-foreground block mb-1.5">Status</label>
                  <select
                    value={editForm.status}
                    onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                    className="w-full bg-muted/40 border border-border rounded-xl px-3 py-2.5 text-[13px] outline-none"
                  >
                    {["Not Started", "In Progress", "On Hold", "Completed", "Cancelled"].map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[12px] font-bold text-muted-foreground block mb-1.5">Contract value</label>
                  <input
                    type="number" min="0" step="0.01"
                    value={editForm.contract_value}
                    onChange={(e) => setEditForm({ ...editForm, contract_value: e.target.value })}
                    className="w-full bg-muted/40 border border-border rounded-xl px-3 py-2.5 text-[13px] font-bold outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[12px] font-bold text-muted-foreground block mb-1.5">Start date</label>
                  <input
                    type="date"
                    value={editForm.start_date}
                    onChange={(e) => setEditForm({ ...editForm, start_date: e.target.value })}
                    className="w-full bg-muted/40 border border-border rounded-xl px-3 py-2.5 text-[13px] outline-none"
                  />
                </div>
                <div>
                  <label className="text-[12px] font-bold text-muted-foreground block mb-1.5">End date</label>
                  <input
                    type="date"
                    value={editForm.end_date}
                    onChange={(e) => setEditForm({ ...editForm, end_date: e.target.value })}
                    className="w-full bg-muted/40 border border-border rounded-xl px-3 py-2.5 text-[13px] outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[12px] font-bold text-muted-foreground block mb-1.5">Client</label>
                  <select
                    value={editForm.customer_id}
                    onChange={(e) => setEditForm({ ...editForm, customer_id: e.target.value })}
                    className="w-full bg-muted/40 border border-border rounded-xl px-3 py-2.5 text-[13px] outline-none"
                  >
                    <option value="">Internal / No client</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[12px] font-bold text-muted-foreground block mb-1.5">Manager</label>
                  <select
                    value={editForm.manager_id}
                    onChange={(e) => setEditForm({ ...editForm, manager_id: e.target.value })}
                    className="w-full bg-muted/40 border border-border rounded-xl px-3 py-2.5 text-[13px] outline-none"
                  >
                    <option value="">Unassigned</option>
                    {employees.map((e) => (
                      <option key={e.id} value={e.id}>{e.name}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="text-[12px] font-bold text-muted-foreground block mb-1.5">Description</label>
                <textarea
                  value={editForm.description}
                  onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                  rows={3}
                  className="w-full bg-muted/40 border border-border rounded-xl px-3 py-2.5 text-[13px] outline-none focus:border-emerald-500 resize-none"
                />
              </div>
            </div>
            <div className="px-5 py-4 bg-muted/40 flex items-center justify-end gap-2 border-t border-border">
              <Button variant="ghost" onClick={() => setEditProject(null)} className="rounded-xl font-bold">Cancel</Button>
              <Button onClick={saveEdit} disabled={saving} className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold">
                {saving && <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />}
                Update project
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Delete confirmation */}
      {deleteId && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="w-[420px] bg-card rounded-2xl shadow-2xl border border-border p-5">
            <h3 className="text-[15px] font-bold mb-1">Delete project?</h3>
            <p className="text-[13px] text-muted-foreground mb-4">
              “{data.find((p) => p.id === deleteId)?.name || "This project"}” and all of its
              phases, tasks, BOQ items, labour logs and reports will be permanently removed.
            </p>
            <div className="flex items-center justify-end gap-2">
              <Button variant="ghost" onClick={() => setDeleteId(null)} className="rounded-xl font-bold">Cancel</Button>
              <Button onClick={confirmDelete} className="bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-bold">Delete</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
