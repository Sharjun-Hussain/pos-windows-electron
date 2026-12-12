"use client";
import { PageHeader } from '@/components/general/page-header';

import {
  Activity,
  Edit,
  ExternalLink,
  KeyRound,
  Loader2,
  Mail,
  MapPin,
  Network,
  Phone,
  Plus,
  RefreshCcw,
  Trash2,
  TrendingUp,
  Truck,
} from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { useAppSettings } from "@/app/hooks/useAppSettings";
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
import { ResourceManagementLayout } from "@/components/general/resource-management-layout";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { usePermission } from "@/hooks/use-permission";
import { cn } from "@/lib/utils";
import { StatusBadge } from "../ui/status-badge";
import { AddDistributorSheet } from "./AddDistributorSheet";
import { DistributorLedgerSheet } from "./DistributorLedgerSheet";
import { EditDistributorSheet } from "./EditDistributorSheet";

export function DistributorsManagement() {
  const { data: session } = useSession();
  const { canCreate, canUpdate, canDelete, canView } = usePermission();
  const { formatCurrency } = useAppSettings();
  const CUSTOMER = "customer"; // Use customer permission for distributors

  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    pages: 1,
  });

  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState("all");
  const [selectedDistributor, setSelectedDistributor] = useState(null);
  const [isLedgerOpen, setIsLedgerOpen] = useState(false);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editingDistributor, setEditingDistributor] = useState(null);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const createQueryString = useCallback(
    (name, value) => {
      const params = new URLSearchParams(searchParams);
      params.set(name, value);
      return params.toString();
    },
    [searchParams],
  );

  const fetchData = useCallback(async () => {
    if (!session?.accessToken) return;
    setLoading(true);
    try {
      const queryParams = new URLSearchParams({
        page: pagination.page,
        size: pagination.limit,
        name: searchQuery,
      });

      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/distributors?${queryParams}`,
        {
          headers: { Authorization: `Bearer ${session.accessToken}` },
        },
      );
      const result = await res.json();
      if (result.status === "success") {
        setData(
          Array.isArray(result.data) ? result.data : result.data.data || [],
        );
        if (result.data.pagination) {
          setPagination((prev) => ({ ...prev, ...result.data.pagination }));
        }
      } else {
        toast.error(result.message || "Failed to fetch distributors");
      }
    } catch (error) {
      console.error("Error fetching distributors:", error);
      toast.error("An error occurred while fetching distributor network");
    } finally {
      setLoading(false);
    }
  }, [session, searchQuery, pagination.page, pagination.limit]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleDelete = async () => {
    if (!session?.accessToken || !deleteTarget) return;
    setIsDeleting(true);
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/distributors/${deleteTarget.id}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${session.accessToken}`,
          },
        },
      );
      const result = await response.json();
      if (result.status === "success") {
        toast.success("Distributor deleted successfully");
        setDeleteTarget(null);
        fetchData();
      } else {
        toast.error(result.message || "Could not delete distributor");
      }
    } catch (error) {
      console.error("Error deleting distributor:", error);
      toast.error("Something went wrong while deleting the distributor");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleViewLedger = (distributor) => {
    router.push(
      pathname + "?" + createQueryString("distributorId", distributor.id),
      { scroll: false },
    );
  };

  const handleManageAccess = (distributor) => {
    router.push(`/distributors/${distributor.id}/credentials`);
  };

  const handleCloseLedger = (open) => {
    if (!open) router.push(pathname, { scroll: false });
    setIsLedgerOpen(open);
  };

  useEffect(() => {
    const distributorId = searchParams.get("distributorId");
    if (distributorId) {
      const distributor = data.find((c) => c.id == distributorId);
      if (distributor) {
        setSelectedDistributor(distributor);
        setIsLedgerOpen(true);
      }
    } else {
      setIsLedgerOpen(false);
    }
  }, [searchParams, data]);

  const columns = [
    {
      accessorKey: "name",
      header: "Distributor Partner",
      cell: ({ row }) => (
        <div className="flex items-center gap-2.5 py-0.5 max-w-[250px]">
          <Avatar className="h-8 w-8 border border-[#dcdfe3] dark:border-[#2e3035] rounded-lg shrink-0">
            <AvatarFallback className="bg-slate-50 dark:bg-[#1a1b1e] text-slate-500 dark:text-zinc-400 font-normal text-[10px] rounded-lg">
              {row.getValue("name")?.substring(0, 2).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div className="flex flex-col overflow-hidden gap-0.5">
            <button
              onClick={() => handleViewLedger(row.original)}
              className="font-normal text-slate-900 dark:text-zinc-100 text-sm truncate hover:text-emerald-500 dark:hover:text-emerald-400 transition-colors cursor-pointer text-left leading-none"
            >
              {row.getValue("name")}
            </button>
            <span className="text-[11px] text-slate-600 dark:text-zinc-300 font-mono font-normal truncate">
              {row.original.company_name ||
                row.original.email ||
                "Wholesale Partner"}
            </span>
          </div>
        </div>
      ),
    },
    {
      accessorKey: "contact",
      header: "Contact",
      cell: ({ row }) => (
        <div className="flex flex-col gap-0.5 max-w-[200px]">
          <span className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-zinc-300 font-mono font-normal truncate">
            <Mail className="h-2.5 w-2.5 shrink-0 opacity-80" />
            {row.original.email || "No Email"}
          </span>
          <span className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-zinc-300 font-mono font-normal truncate">
            <Phone className="h-2.5 w-2.5 shrink-0 opacity-80" />
            {row.original.phone || "--- --- ----"}
          </span>
          <span className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-zinc-400 font-normal truncate">
            <MapPin className="h-2.5 w-2.5 shrink-0 opacity-80" />
            {row.original.address || "No Address Provided"}
          </span>
        </div>
      ),
    },
    {
      accessorKey: "totalSpent",
      header: () => <div className="text-right">Volume</div>,
      cell: ({ row }) => (
        <div className="text-right flex flex-col items-end gap-0.5">
          <span className="text-sm font-normal text-slate-800 dark:text-zinc-100 tabular-nums leading-none">
            {formatCurrency(parseFloat(row.getValue("totalSpent") || 0))}
          </span>
          <span className="text-[11px] font-normal text-slate-500 dark:text-zinc-400 leading-none flex items-center gap-1">
            <Truck className="h-2.5 w-2.5" />
            {row.original.visits || 0} shipments
          </span>
        </div>
      ),
    },
    {
      accessorKey: "is_active",
      header: () => <div className="text-center">Status</div>,
      cell: ({ row }) => (
        <div className="flex justify-center">
          <StatusBadge
            value={row.getValue("is_active")}
            showIcon={false}
            label={row.getValue("is_active") ? "Active" : "Suspended"}
            className="border-none shadow-none font-semibold text-sm px-2.5 rounded-sm"
          />
        </div>
      ),
    },
    {
      id: "actions",
      header: () => <div className="text-right pr-4">Actions</div>,
      cell: ({ row }) => (
        <div className="flex justify-end gap-1">
          {canView(CUSTOMER) && (
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-muted-foreground hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 dark:hover:text-emerald-400"
              title="Manage App Access"
              onClick={() => handleManageAccess(row.original)}
            >
              <KeyRound className="h-4 w-4" />
            </Button>
          )}
          {canUpdate(CUSTOMER) && (
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-muted-foreground hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/50 dark:hover:text-blue-400"
              onClick={() => {
                setEditingDistributor(row.original);
                setIsEditOpen(true);
              }}
            >
              <Edit className="h-4 w-4" />
            </Button>
          )}
          {canDelete(CUSTOMER) && (
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
              onClick={() => setDeleteTarget(row.original)}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  const stats = [
    {
      label: "Total Distributors",
      value: pagination.total,
      icon: Network,
      gradient: "from-emerald-500 to-teal-400",
    },
    {
      label: "Active Partners",
      value: data.filter((d) => d.is_active).length,
      icon: Activity,
      gradient: "from-blue-500 to-indigo-400",
    },
    {
      label: "High Volume",
      value: data.filter((d) => (parseFloat(d.totalSpent) || 0) > 100000)
        .length,
      icon: TrendingUp,
      gradient: "from-amber-500 to-orange-400",
    },
    {
      label: "Total Distributed",
      value: formatCurrency(
        data.reduce((acc, d) => acc + (parseFloat(d.totalSpent) || 0), 0),
      ),
      icon: Truck,
      gradient: "from-violet-500 to-purple-400",
    },
  ];

  return (
    <>
      <ResourceManagementLayout
        data={data}
        columns={columns}
        isLoading={loading}
        headerTitle={
          <PageHeader title="Distributor Management" icon={Network} />
        }
        statCardsComponent={
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {stats.map((card, idx) => (
              <div
                key={idx}
                className="bg-card rounded-xl p-6 border border-border shadow-xs flex items-center gap-4 transition-all hover:shadow-md"
              >
                <div
                  className={`p-3 rounded-lg bg-linear-to-br ${card.gradient} text-white`}
                >
                  <card.icon className="w-5 h-5 shadow-sm" />
                </div>
                <div className="flex flex-col text-sm font-medium">
                  <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                    {card.label}
                  </p>
                  <h3 className="text-xl font-bold text-foreground tabular-nums">
                    {card.value}
                  </h3>
                </div>
              </div>
            ))}
          </div>
        }
        searchPlaceholder="Search Distributor Name, Email, or Phone..."
        onSearchChange={(v) => {
          setSearchQuery(v);
          setPagination((p) => ({ ...p, page: 1 }));
        }}
        isFiltered={searchQuery !== ""}
        onClearFilters={() => setSearchQuery("")}
        extraActions={
          <>
            {canCreate(CUSTOMER) && (
              <Button
                onClick={() => setIsAddOpen(true)}
                className="h-9 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg text-xs gap-2"
              >
                <Plus className="h-4 w-4" /> Create Distributor
              </Button>
            )}
            <Button
              onClick={fetchData}
              variant="outline"
              size="sm"
              className="h-9 w-9 p-0 rounded-lg"
            >
              <RefreshCcw
                className={cn("h-4 w-4", loading && "animate-spin")}
              />
            </Button>
          </>
        }
        pageCount={pagination.pages}
        paginationState={{
          pageIndex: pagination.page - 1,
          pageSize: pagination.limit,
        }}
        onPaginationChange={(updater) => {
          if (typeof updater === "function") {
            const newState = updater({
              pageIndex: pagination.page - 1,
              pageSize: pagination.limit,
            });
            setPagination((prev) => ({
              ...prev,
              page: newState.pageIndex + 1,
              limit: newState.pageSize,
            }));
          }
        }}
      />

      <AddDistributorSheet
        open={isAddOpen}
        onOpenChange={setIsAddOpen}
        onAdd={fetchData}
      />

      <EditDistributorSheet
        distributor={editingDistributor}
        open={isEditOpen}
        onOpenChange={setIsEditOpen}
        onSave={fetchData}
      />

      <DistributorLedgerSheet
        distributor={selectedDistributor}
        open={isLedgerOpen}
        onOpenChange={handleCloseLedger}
        accessToken={session?.accessToken}
      />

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
              <div className="min-w-0">
                <AlertDialogTitle className="text-[15px] font-semibold leading-tight text-[#1a1a1a] dark:text-[#f3f4f6]">
                  Delete distributor?
                </AlertDialogTitle>
                <AlertDialogDescription className="text-[12px] text-[#616161] dark:text-[#9ca3af] mt-1">
                  This will permanently delete{" "}
                  <span className="font-medium text-[#303030] dark:text-[#d1d5db]">
                    {deleteTarget?.name}
                  </span>{" "}
                  and their app access. This action cannot be undone.
                </AlertDialogDescription>
              </div>
            </div>
          </AlertDialogHeader>

          <AlertDialogFooter className="mt-4 flex-row justify-end gap-2">
            <AlertDialogCancel
              disabled={isDeleting}
              className="h-8 px-3 mt-0 text-[13px] font-medium border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#1a1b1e] hover:bg-[#f7f7f7] dark:hover:bg-[#25272c] text-[#303030] dark:text-[#f3f4f6] shadow-xs rounded-lg transition-colors"
            >
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                handleDelete();
              }}
              disabled={isDeleting}
              className="h-8 px-3.5 text-[13px] font-semibold bg-[#1a1a1a] dark:bg-white hover:bg-[#303030] dark:hover:bg-[#e1e3e5] text-white dark:text-[#1a1a1a] rounded-lg transition-all disabled:opacity-60"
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
    </>
  );
}
