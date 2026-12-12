"use client";

import {
  ArrowUpDown,
  CheckCircle2,
  ChevronDown,
  Edit,
  Loader2,
  Mail,
  Phone,
  Plus,
  RefreshCcw,
  Trash2,
  Users,
  XCircle,
} from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { PageHeader } from "@/components/general/page-header";
import { ResourceManagementLayout } from "@/components/general/resource-management-layout";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { usePermission } from "@/hooks/use-permission";
import { format } from "@/lib/date-utils";
import { cn } from "@/lib/utils";
import { StatusBadge } from "../ui/status-badge";
import { AddCustomerSheet } from "./AddCustomerSheet";
import { CustomerLedgerSheet } from "./CustomerLedgerSheet";
import { CustomerStats } from "./customer-stats";
import { DeleteCustomerDialog } from "./delete-customer-dialog";
import { EditCustomerSheet } from "./EditCustomerSheet";

export function CustomersManagement({ defaultSource }) {
  const { data: session } = useSession();
  const { canCreate, canUpdate, canDelete } = usePermission();
  const { formatCurrency, loyalty, business: appBusiness } = useAppSettings();
  const business = appBusiness?.id
    ? appBusiness
    : session?.user?.organization || {};
  const isLoyaltyEnabled = loyalty?.is_active ?? false;
  const CUSTOMER = "customer";

  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 20,
    total: 0,
    pages: 1,
  });

  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState("all");
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [isLedgerOpen, setIsLedgerOpen] = useState(false);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [deletingCustomer, setDeletingCustomer] = useState(null);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  // Filter Bar States
  const [activeFilters, setActiveFilters] = useState({});
  const [createdDate, setCreatedDate] = useState({
    from: undefined,
    to: undefined,
  });
  const [lastPurchaseDate, setLastPurchaseDate] = useState({
    from: undefined,
    to: undefined,
  });

  // Summary Metrics State (True server-wide numbers)
  const [summaryData, setSummaryData] = useState(null);
  const [summaryLoading, setSummaryLoading] = useState(false);

  // Optimistic cell-loading state: Set of customer IDs currently updating inline
  const [updatingCustomerIds, setUpdatingCustomerIds] = useState(new Set());

  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const fetchSummary = useCallback(async () => {
    if (!session?.accessToken) return;
    setSummaryLoading(true);
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/customers/summary`,
        {
          headers: { Authorization: `Bearer ${session.accessToken}` },
        },
      );
      if (res.ok) {
        const json = await res.json();
        if (json.status === "success" && json.data) {
          setSummaryData(json.data);
        }
      }
    } catch (err) {
      console.error("Failed to load customer summary:", err);
    } finally {
      setSummaryLoading(false);
    }
  }, [session?.accessToken]);

  const _createQueryString = useCallback(
    (name, value) => {
      const params = new URLSearchParams(searchParams);
      params.set(name, value);
      return params.toString();
    },
    [searchParams],
  );

  const customerRequestRef = useRef(null);
  const fetchData = useCallback(async () => {
    if (!session?.accessToken) return;
    customerRequestRef.current?.abort();
    const controller = new AbortController();
    customerRequestRef.current = controller;
    setLoading(true);
    try {
      const queryParams = new URLSearchParams({
        page: String(pagination.page),
        size: String(pagination.limit),
      });

      if (activeTab !== "all") {
        queryParams.set("status", activeTab);
      }
      if (defaultSource) {
        queryParams.set("source", defaultSource);
      } else if (activeFilters.source && activeFilters.source !== "all") {
        queryParams.set("source", activeFilters.source);
      }
      if (activeFilters.status && activeFilters.status !== "all") {
        queryParams.set("status", activeFilters.status);
      }
      if (searchQuery.trim()) {
        queryParams.set("search", searchQuery.trim());
      }

      // Created Date Filter
      if (createdDate?.from) {
        queryParams.set("created_from", createdDate.from.toISOString());
      }
      if (createdDate?.to) {
        queryParams.set("created_to", createdDate.to.toISOString());
      }

      // Last Purchase Date Filter
      if (lastPurchaseDate?.from) {
        queryParams.set(
          "last_purchase_from",
          lastPurchaseDate.from.toISOString(),
        );
      }
      if (lastPurchaseDate?.to) {
        queryParams.set("last_purchase_to", lastPurchaseDate.to.toISOString());
      }

      // Total Spent Range Filter
      if (
        activeFilters.totalSpent?.min !== undefined &&
        activeFilters.totalSpent?.min !== ""
      ) {
        queryParams.set("min_spent", String(activeFilters.totalSpent.min));
      }
      if (
        activeFilters.totalSpent?.max !== undefined &&
        activeFilters.totalSpent?.max !== ""
      ) {
        queryParams.set("max_spent", String(activeFilters.totalSpent.max));
      }

      // Loyalty Points Range Filter
      if (
        activeFilters.loyaltyPoints?.min !== undefined &&
        activeFilters.loyaltyPoints?.min !== ""
      ) {
        queryParams.set("min_loyalty", String(activeFilters.loyaltyPoints.min));
      }
      if (
        activeFilters.loyaltyPoints?.max !== undefined &&
        activeFilters.loyaltyPoints?.max !== ""
      ) {
        queryParams.set("max_loyalty", String(activeFilters.loyaltyPoints.max));
      }

      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/customers?${queryParams}`,
        {
          headers: { Authorization: `Bearer ${session.accessToken}` },
          signal: controller.signal,
        },
      );
      if (!res.ok) throw new Error(`Customers request failed (${res.status})`);
      const result = await res.json();
      if (result.status === "success") {
        const rawData = Array.isArray(result.data)
          ? result.data
          : result.data?.data || [];
        const serverPagination = result.data?.pagination;
        if (controller.signal.aborted) return;
        // Flatten data for display
        const flattenedData = rawData.map((item) => ({
          ...item,
          searchText:
            `${item.name} ${item.phone || ""} ${item.email || ""} ${item.id}`.toLowerCase(),
        }));
        setData(flattenedData);
        if (serverPagination) {
          setPagination((prev) => ({
            ...prev,
            total: serverPagination.total,
            pages: Math.max(
              1,
              serverPagination.pages ||
                Math.ceil(serverPagination.total / pagination.limit),
            ),
          }));
        }
      } else {
        toast.error(result.message || "Failed to fetch customers");
      }
    } catch (error) {
      if (controller.signal.aborted) return;
      console.error("Error fetching customers:", error);
      toast.error("Failed to load customers");
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [
    session?.accessToken,
    activeTab,
    defaultSource,
    searchQuery,
    pagination.page,
    pagination.limit,
    activeFilters,
    createdDate,
    lastPurchaseDate,
  ]);

  useEffect(() => {
    fetchData();
    return () => customerRequestRef.current?.abort();
  }, [fetchData]);

  useEffect(() => {
    fetchSummary();
  }, [fetchSummary]);

  // Deep Link Handling
  useEffect(() => {
    const customerId = searchParams.get("customerId");
    if (customerId) {
      const customer = data.find((c) => c.id === customerId);
      if (customer) {
        setSelectedCustomer(customer);
        setIsLedgerOpen(true);
      } else if (data.length > 0) {
        // Option to fetch single if not in current page
        const fetchSingle = async () => {
          try {
            const res = await fetch(
              `${process.env.NEXT_PUBLIC_API_BASE_URL}/customers/${customerId}`,
              {
                headers: { Authorization: `Bearer ${session.accessToken}` },
              },
            );
            const rs = await res.json();
            if (rs.status === "success") {
              setSelectedCustomer(rs.data);
              setIsLedgerOpen(true);
            }
          } catch (_e) {}
        };
        fetchSingle();
      }
    } else {
      setIsLedgerOpen(false);
    }
  }, [searchParams, data, session]);

  const exportData = useMemo(() => {
    if (!data || data.length === 0) return [];
    return data.map((c) => ({
      Name: c.name,
      Email: c.email || "N/A",
      Phone: c.phone || "N/A",
      Address: c.address || "N/A",
      Status: c.is_active ? "Active" : "Archived",
      "Total Spent": c.totalSpent || 0,
      "Loyalty Points": c.loyaltyPoints || 0,
    }));
  }, [data]);

  const handleDelete = useCallback(
    (customer) => {
      if (!session?.accessToken) return;
      setDeletingCustomer(customer);
      setIsDeleteOpen(true);
    },
    [session?.accessToken],
  );

  const confirmDelete = async () => {
    if (!session?.accessToken || !deletingCustomer) return;

    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/customers/${deletingCustomer.id}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${session.accessToken}`,
          },
        },
      );
      const result = await response.json();
      if (result.status === "success") {
        toast.success("Customer profile removed");
        fetchData();
        fetchSummary();
      } else {
        toast.error(result.message || "Failed to delete customer");
      }
    } catch (error) {
      console.error("Error deleting customer:", error);
      toast.error("Failed to delete record");
    }
  };

  const handleViewLedger = useCallback(
    (customer) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set("customerId", customer.id);
      router.push(`${pathname}?${params.toString()}`, { scroll: false });
    },
    [searchParams, pathname, router],
  );

  const handleCloseLedger = (open) => {
    if (!open) {
      const params = new URLSearchParams(searchParams.toString());
      params.delete("customerId");
      const newSearch = params.toString();
      router.push(`${pathname}${newSearch ? `?${newSearch}` : ""}`, {
        scroll: false,
      });
    }
    setIsLedgerOpen(open);
  };

  // Quick single-customer inline source update (Optimistic with cell-level loading)
  const handleUpdateSingleSource = useCallback(
    async (customerId, newSource) => {
      if (!session?.accessToken) return;

      // Find previous customer state for rollback
      let previousCustomer = null;
      setData((prev) => {
        return prev.map((c) => {
          if (c.id === customerId) {
            previousCustomer = { ...c };
            return { ...c, source: newSource };
          }
          return c;
        });
      });

      // Mark this customer as updating (shows micro-skeleton / loader in badge only)
      setUpdatingCustomerIds((prev) => new Set(prev).add(customerId));
      const startTime = Date.now();

      try {
        const res = await fetch(
          `${process.env.NEXT_PUBLIC_API_BASE_URL}/customers/${customerId}`,
          {
            method: "PUT",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${session.accessToken}`,
            },
            body: JSON.stringify({ source: newSource }),
          },
        );
        const result = await res.json();
        if (result.status === "success") {
          // Guarantee a minimum smooth 400ms feedback duration so the loading animation is visible and polished
          const elapsed = Date.now() - startTime;
          if (elapsed < 400) {
            await new Promise((resolve) => setTimeout(resolve, 400 - elapsed));
          }
          // Refresh true summary metrics silently in the background without refreshing table
          fetchSummary();
        } else {
          // Rollback on error
          if (previousCustomer) {
            setData((prev) =>
              prev.map((c) => (c.id === customerId ? previousCustomer : c)),
            );
          }
          toast.error(result.message || "Failed to update source");
        }
      } catch (_err) {
        // Rollback on error
        if (previousCustomer) {
          setData((prev) =>
            prev.map((c) => (c.id === customerId ? previousCustomer : c)),
          );
        }
        toast.error("Error updating customer source");
      } finally {
        setUpdatingCustomerIds((prev) => {
          const next = new Set(prev);
          next.delete(customerId);
          return next;
        });
      }
    },
    [session?.accessToken, fetchSummary],
  );

  // Bulk customer updates (Optimistic with cell-level loading)
  const handleBulkUpdate = useCallback(
    async (customerIds, payload) => {
      if (!session?.accessToken || !customerIds.length) return;

      // Snapshot previous rows for rollback
      const previousRows = [];
      setData((prev) =>
        prev.map((c) => {
          if (customerIds.includes(c.id)) {
            previousRows.push({ ...c });
            return { ...c, ...payload };
          }
          return c;
        }),
      );

      // Mark affected customers as updating
      setUpdatingCustomerIds((prev) => {
        const next = new Set(prev);
        for (const id of customerIds) next.add(id);
        return next;
      });
      const startTime = Date.now();

      try {
        const res = await fetch(
          `${process.env.NEXT_PUBLIC_API_BASE_URL}/customers/bulk`,
          {
            method: "PATCH",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${session.accessToken}`,
            },
            body: JSON.stringify({ customer_ids: customerIds, data: payload }),
          },
        );
        const result = await res.json();
        if (result.status === "success") {
          const elapsed = Date.now() - startTime;
          if (elapsed < 400) {
            await new Promise((resolve) => setTimeout(resolve, 400 - elapsed));
          }
          fetchSummary();
        } else {
          // Rollback
          const prevMap = new Map(previousRows.map((r) => [r.id, r]));
          setData((prev) =>
            prev.map((c) => (prevMap.has(c.id) ? prevMap.get(c.id) : c)),
          );
          toast.error(result.message || "Failed to bulk update customers");
        }
      } catch (_err) {
        const prevMap = new Map(previousRows.map((r) => [r.id, r]));
        setData((prev) =>
          prev.map((c) => (prevMap.has(c.id) ? prevMap.get(c.id) : c)),
        );
        toast.error("Error executing bulk action");
      } finally {
        setUpdatingCustomerIds((prev) => {
          const next = new Set(prev);
          for (const id of customerIds) next.delete(id);
          return next;
        });
      }
    },
    [session?.accessToken, fetchSummary],
  );

  // Filter Definitions for Zoho-style filter bar
  const customerFilterDefinitions = useMemo(
    () => [
      {
        key: "source",
        label: "Source",
        type: "select",
        options: [
          { value: "all", label: "All Sources" },
          { value: "pos", label: "POS" },
          ...(business?.daraz_enabled
            ? [{ value: "daraz", label: "Daraz" }]
            : []),
          ...(business?.post_office_enabled
            ? [{ value: "post-office", label: "Post Office" }]
            : []),
          ...(business?.woocommerce_enabled
            ? [{ value: "woocommerce", label: "WooCommerce" }]
            : []),
          ...(business?.shopify_enabled
            ? [{ value: "shopify", label: "Shopify" }]
            : []),
          ...(business?.custom_ecommerce_enabled
            ? [{ value: "custom-ecommerce", label: "Custom E-Commerce" }]
            : []),
        ],
      },
      {
        key: "status",
        label: "Status",
        type: "select",
        options: [
          { value: "all", label: "All Statuses" },
          { value: "active", label: "Active" },
          { value: "inactive", label: "Archived" },
        ],
      },
      {
        key: "totalSpent",
        label: "Total Spent",
        type: "range",
      },
      ...(isLoyaltyEnabled
        ? [
            {
              key: "loyaltyPoints",
              label: "Loyalty Points",
              type: "range",
            },
          ]
        : []),
      {
        key: "created_date",
        label: "Customer Since (Created Date)",
        type: "custom",
        contentClassName: "w-auto max-w-[calc(100vw-2rem)]",
        getSummary: (range) =>
          range?.from && range?.to
            ? `${format(range.from, "MMM dd, yyyy")} – ${format(range.to, "MMM dd, yyyy")}`
            : range?.from
              ? `${format(range.from, "MMM dd, yyyy")}`
              : null,
        renderContent: ({ onChange }) => (
          <div className="flex flex-col sm:flex-row">
            <div className="flex flex-row sm:flex-col gap-1 border-b sm:border-b-0 sm:border-r border-border p-2 overflow-x-auto">
              {[
                {
                  id: "today",
                  label: "Today",
                  get: () => ({ from: new Date(), to: new Date() }),
                },
                {
                  id: "last7",
                  label: "Last 7 Days",
                  get: () => ({
                    from: new Date(Date.now() - 7 * 86400000),
                    to: new Date(),
                  }),
                },
                {
                  id: "last30",
                  label: "Last 30 Days",
                  get: () => ({
                    from: new Date(Date.now() - 30 * 86400000),
                    to: new Date(),
                  }),
                },
                {
                  id: "allTime",
                  label: "All Time",
                  get: () => ({ from: undefined, to: undefined }),
                },
              ].map((preset) => (
                <Button
                  key={preset.id}
                  variant="ghost"
                  size="sm"
                  className="justify-start text-xs h-8 shrink-0"
                  onClick={() => {
                    const range = preset.get();
                    setCreatedDate(range);
                    onChange(range);
                    setPagination((p) => ({ ...p, page: 1 }));
                  }}
                >
                  {preset.label}
                </Button>
              ))}
            </div>
            <Calendar
              mode="range"
              captionLayout="dropdown-buttons"
              fromYear={2020}
              toYear={new Date().getFullYear() + 2}
              selected={createdDate}
              onSelect={(range) => {
                setCreatedDate(range || { from: undefined, to: undefined });
                onChange(range || { from: undefined, to: undefined });
                setPagination((p) => ({ ...p, page: 1 }));
              }}
              numberOfMonths={2}
              className="p-3"
            />
          </div>
        ),
      },
      {
        key: "last_purchase_date",
        label: "Last Purchase Date",
        type: "custom",
        contentClassName: "w-auto max-w-[calc(100vw-2rem)]",
        getSummary: (range) =>
          range?.from && range?.to
            ? `${format(range.from, "MMM dd, yyyy")} – ${format(range.to, "MMM dd, yyyy")}`
            : range?.from
              ? `${format(range.from, "MMM dd, yyyy")}`
              : null,
        renderContent: ({ onChange }) => (
          <div className="flex flex-col sm:flex-row">
            <div className="flex flex-row sm:flex-col gap-1 border-b sm:border-b-0 sm:border-r border-border p-2 overflow-x-auto">
              {[
                {
                  id: "today",
                  label: "Today",
                  get: () => ({ from: new Date(), to: new Date() }),
                },
                {
                  id: "last7",
                  label: "Last 7 Days",
                  get: () => ({
                    from: new Date(Date.now() - 7 * 86400000),
                    to: new Date(),
                  }),
                },
                {
                  id: "last30",
                  label: "Last 30 Days",
                  get: () => ({
                    from: new Date(Date.now() - 30 * 86400000),
                    to: new Date(),
                  }),
                },
                {
                  id: "allTime",
                  label: "All Time",
                  get: () => ({ from: undefined, to: undefined }),
                },
              ].map((preset) => (
                <Button
                  key={preset.id}
                  variant="ghost"
                  size="sm"
                  className="justify-start text-xs h-8 shrink-0"
                  onClick={() => {
                    const range = preset.get();
                    setLastPurchaseDate(range);
                    onChange(range);
                    setPagination((p) => ({ ...p, page: 1 }));
                  }}
                >
                  {preset.label}
                </Button>
              ))}
            </div>
            <Calendar
              mode="range"
              captionLayout="dropdown-buttons"
              fromYear={2020}
              toYear={new Date().getFullYear() + 2}
              selected={lastPurchaseDate}
              onSelect={(range) => {
                setLastPurchaseDate(
                  range || { from: undefined, to: undefined },
                );
                onChange(range || { from: undefined, to: undefined });
                setPagination((p) => ({ ...p, page: 1 }));
              }}
              numberOfMonths={2}
              className="p-3"
            />
          </div>
        ),
      },
    ],
    [
      business?.daraz_enabled,
      business?.post_office_enabled,
      business?.woocommerce_enabled,
      business?.shopify_enabled,
      business?.custom_ecommerce_enabled,
      isLoyaltyEnabled,
      createdDate,
      lastPurchaseDate,
    ],
  );

  const handleFilterChange = useCallback((key, value) => {
    setActiveFilters((prev) => ({ ...prev, [key]: value }));
    setPagination((p) => ({ ...p, page: 1 }));
  }, []);

  const handleRemoveFilter = useCallback((key) => {
    setActiveFilters((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
    if (key === "created_date")
      setCreatedDate({ from: undefined, to: undefined });
    if (key === "last_purchase_date")
      setLastPurchaseDate({ from: undefined, to: undefined });
    setPagination((p) => ({ ...p, page: 1 }));
  }, []);

  const handleClearFilters = useCallback(() => {
    setSearchQuery("");
    setActiveTab("all");
    setActiveFilters({});
    setCreatedDate({ from: undefined, to: undefined });
    setLastPurchaseDate({ from: undefined, to: undefined });
    setPagination((prev) => ({ ...prev, page: 1 }));
  }, []);

  const isAnyFilterActive = useMemo(() => {
    return (
      searchQuery !== "" ||
      activeTab !== "all" ||
      Object.keys(activeFilters).length > 0 ||
      Boolean(createdDate?.from) ||
      Boolean(lastPurchaseDate?.from)
    );
  }, [searchQuery, activeTab, activeFilters, createdDate, lastPurchaseDate]);

  const handleSearchChange = useCallback((v) => {
    setSearchQuery(v);
    setPagination((p) => ({ ...p, page: 1 }));
  }, []);

  const columns = useMemo(
    () =>
      [
        {
          id: "select",
          size: 40,
          minSize: 40,
          maxSize: 40,
          enableResizing: false,
          header: ({ table }) => (
            <div className="flex items-center justify-center">
              <Checkbox
                checked={
                  table.getIsAllPageRowsSelected() ||
                  (table.getIsSomePageRowsSelected() && "indeterminate")
                }
                onCheckedChange={(value) =>
                  table.toggleAllPageRowsSelected(!!value)
                }
                aria-label="Select all"
                className="cursor-pointer"
              />
            </div>
          ),
          cell: ({ row }) => (
            <div className="flex items-center justify-center">
              <Checkbox
                checked={row.getIsSelected()}
                onCheckedChange={(value) => row.toggleSelected(!!value)}
                aria-label="Select row"
                className="cursor-pointer"
              />
            </div>
          ),
          enableSorting: false,
          enableHiding: false,
        },
        {
          accessorKey: "name",
          header: "Customer",
          cell: ({ row }) => (
            <div className="flex items-center gap-3 py-1">
              <Avatar className="h-8 w-8 border border-border shadow-xs">
                <AvatarFallback className="bg-muted text-muted-foreground font-bold text-[10px]">
                  {row.getValue("name")?.substring(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="flex flex-col">
                <button
                  type="button"
                  onClick={() => handleViewLedger(row.original)}
                  className="text-[13px] font-medium text-foreground hover:text-emerald-600 hover:underline cursor-pointer transition-colors text-left leading-none"
                >
                  {row.getValue("name")}
                </button>
              </div>
            </div>
          ),
        },
        {
          accessorKey: "contact",
          header: "Contact Details",
          cell: ({ row }) => (
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2 text-[11px] font-medium text-foreground/80 leading-none">
                <Mail className="h-3 w-3 text-muted-foreground/60" />
                {row.original.email || "No Email"}
              </div>
              <div className="flex items-center gap-2 text-[11px] font-medium text-emerald-600 leading-none mt-0.5">
                <Phone className="h-3 w-3 text-emerald-600/30" />
                {row.original.phone || "--- --- ----"}
              </div>
            </div>
          ),
        },
        {
          accessorKey: "searchText",
          header: () => null,
          enableHiding: false,
          enableSorting: false,
          cell: () => null,
        },
        {
          accessorKey: "totalSpent",
          header: ({ column }) => (
            <div className="flex justify-end">
              <Button
                variant="ghost"
                onClick={() =>
                  column.toggleSorting(column.getIsSorted() === "asc")
                }
                className="h-8 hover:bg-emerald-500/5 group px-2 -mr-2"
              >
                <span className="text-xs font-semibold text-muted-foreground group-hover:text-emerald-600 transition-colors">
                  Lifetime Value
                </span>
                <ArrowUpDown className="ml-2 size-3 text-muted-foreground/30 transition-colors group-hover:text-emerald-500/50" />
              </Button>
            </div>
          ),
          cell: ({ row }) => {
            const spent = parseFloat(row.getValue("totalSpent") || 0);
            const visits = row.original.visits || 0;
            return (
              <div className="flex w-full min-w-0 flex-col items-end gap-0.5">
                <span
                  className="max-w-full truncate text-[13px] font-medium tabular-nums text-foreground"
                  title={formatCurrency(spent)}
                >
                  {formatCurrency(spent)}
                </span>
                <span className="max-w-full truncate text-[11px] tabular-nums text-muted-foreground">
                  {visits} {visits === 1 ? "invoice" : "invoices"}
                </span>
              </div>
            );
          },
        },
        {
          accessorKey: "loyaltyPoints",
          header: () => <div className="text-center">Tier Status</div>,
          cell: ({ row }) => (
            <div className="flex justify-center">
              <StatusBadge
                value={
                  (row.getValue("loyaltyPoints") || 0) >= 1000
                    ? "Active"
                    : "Neutral"
                }
                showIcon={(row.getValue("loyaltyPoints") || 0) >= 1000}
                label={`${row.getValue("loyaltyPoints") || 0} Points`}
                className={
                  (row.getValue("loyaltyPoints") || 0) < 1000 &&
                  "bg-slate-100/50 text-slate-500 border-slate-200 dark:bg-slate-800/20"
                }
              />
            </div>
          ),
        },
        {
          id: "source",
          accessorFn: (row) => row.source || "pos",
          header: ({ column }) => (
            <div className="flex justify-center">
              <Button
                variant="ghost"
                onClick={() =>
                  column.toggleSorting(column.getIsSorted() === "asc")
                }
                className="h-8 hover:bg-emerald-500/5 group px-2"
              >
                <span className="text-xs font-semibold text-muted-foreground group-hover:text-emerald-600 transition-colors">
                  Source
                </span>
                <ArrowUpDown className="ml-2 size-3 text-muted-foreground/30 transition-colors group-hover:text-emerald-500/50" />
              </Button>
            </div>
          ),
          cell: ({ row }) => {
            const s = (row.original.source || "pos").toLowerCase();
            const config = {
              daraz: {
                label: "Daraz",
                pill: "bg-orange-50 dark:bg-orange-950/40 text-orange-700 dark:text-orange-400 border-orange-200 dark:border-orange-800/40",
                dot: "bg-orange-500",
              },
              "post-office": {
                label: "Post Office",
                pill: "bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border-rose-200 dark:border-rose-800/40",
                dot: "bg-rose-500",
              },
              post_office: {
                label: "Post Office",
                pill: "bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border-rose-200 dark:border-rose-800/40",
                dot: "bg-rose-500",
              },
              shopify: {
                label: "Shopify",
                pill: "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/40",
                dot: "bg-emerald-500",
              },
              woocommerce: {
                label: "WooCommerce",
                pill: "bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-400 border-purple-200 dark:border-purple-800/40",
                dot: "bg-purple-500",
              },
              "custom-ecommerce": {
                label: "Custom E-Com",
                pill: "bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800/40",
                dot: "bg-indigo-500",
              },
              pos: {
                label: "POS",
                pill: "bg-slate-100 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700/60",
                dot: "bg-slate-500",
              },
            };
            const current = config[s] || {
              label: s.toUpperCase(),
              pill: "bg-slate-100 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700/60",
            };

            const isRowUpdating = updatingCustomerIds.has(row.original.id);

            if (isRowUpdating) {
              return (
                <div className="flex justify-center items-center">
                  <div
                    className={cn(
                      "inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium border animate-pulse select-none",
                      current.pill,
                    )}
                  >
                    <Loader2 className="size-2.5 animate-spin" />
                    <span>{current.label}</span>
                  </div>
                </div>
              );
            }

            if (!canUpdate(CUSTOMER)) {
              return (
                <div className="flex justify-center">
                  <span
                    className={cn(
                      "inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-normal border transition-colors",
                      current.pill,
                    )}
                  >
                    {current.label}
                  </span>
                </div>
              );
            }

            return (
              <div className="flex justify-center">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      title="Click to change source"
                      className={cn(
                        "group inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium border transition-colors cursor-pointer hover:opacity-85",
                        current.pill,
                      )}
                    >
                      <span>{current.label}</span>
                      <ChevronDown className="size-2.5 opacity-40 group-hover:opacity-100 transition-opacity" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent
                    align="center"
                    className="w-44 rounded-xl p-1 shadow-lg"
                  >
                    <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground/70">
                      Switch Origin
                    </div>
                    <DropdownMenuItem
                      onClick={() =>
                        handleUpdateSingleSource(row.original.id, "pos")
                      }
                      className={cn(
                        "text-xs cursor-pointer font-medium",
                        s === "pos" && "bg-muted font-bold text-emerald-600",
                      )}
                    >
                      In-Store / Direct (POS)
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() =>
                        handleUpdateSingleSource(row.original.id, "shopify")
                      }
                      className={cn(
                        "text-xs cursor-pointer font-medium",
                        s === "shopify" &&
                          "bg-muted font-bold text-emerald-600",
                      )}
                    >
                      Shopify Store
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() =>
                        handleUpdateSingleSource(row.original.id, "woocommerce")
                      }
                      className={cn(
                        "text-xs cursor-pointer font-medium",
                        s === "woocommerce" &&
                          "bg-muted font-bold text-emerald-600",
                      )}
                    >
                      WooCommerce
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() =>
                        handleUpdateSingleSource(row.original.id, "daraz")
                      }
                      className={cn(
                        "text-xs cursor-pointer font-medium",
                        s === "daraz" && "bg-muted font-bold text-emerald-600",
                      )}
                    >
                      Daraz Shop
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() =>
                        handleUpdateSingleSource(row.original.id, "post-office")
                      }
                      className={cn(
                        "text-xs cursor-pointer font-medium",
                        (s === "post-office" || s === "post_office") &&
                          "bg-muted font-bold text-emerald-600",
                      )}
                    >
                      Post Office
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() =>
                        handleUpdateSingleSource(
                          row.original.id,
                          "custom-ecommerce",
                        )
                      }
                      className={cn(
                        "text-xs cursor-pointer font-medium",
                        s === "custom-ecommerce" &&
                          "bg-muted font-bold text-emerald-600",
                      )}
                    >
                      Custom E-Commerce
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            );
          },
        },
        {
          accessorKey: "is_active",
          header: ({ column }) => (
            <div className="flex justify-center">
              <Button
                variant="ghost"
                onClick={() =>
                  column.toggleSorting(column.getIsSorted() === "asc")
                }
                className="h-8 hover:bg-emerald-500/5 group px-2"
              >
                <span className="text-xs font-semibold text-muted-foreground group-hover:text-emerald-600 transition-colors">
                  Status
                </span>
                <ArrowUpDown className="ml-2 size-3 text-muted-foreground/30 transition-colors group-hover:text-emerald-500/50" />
              </Button>
            </div>
          ),
          cell: ({ row }) => {
            const isActive = Boolean(row.original.is_active);
            return (
              <div className="flex justify-center">
                <Badge
                  variant={isActive ? "success" : "slate"}
                  className="h-5 px-2 py-0 text-[11px] font-semibold shadow-none"
                >
                  {isActive ? "Active" : "Archived"}
                </Badge>
              </div>
            );
          },
        },
        {
          id: "actions",
          header: () => <div className="text-right pr-4">Operations</div>,
          cell: ({ row }) => (
            <div className="flex justify-end gap-1">
              {canUpdate(CUSTOMER) && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-muted-foreground hover:text-blue-600 hover:bg-blue-50"
                  onClick={() => {
                    setEditingCustomer(row.original);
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
                  onClick={() => handleDelete(row.original)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              )}
            </div>
          ),
        },
      ].filter((col) => {
        if (col.accessorKey === "loyaltyPoints" && !isLoyaltyEnabled)
          return false;
        return true;
      }),
    [
      formatCurrency,
      canUpdate,
      canDelete,
      isLoyaltyEnabled,
      handleUpdateSingleSource,
      handleDelete,
      handleViewLedger,
      updatingCustomerIds,
    ],
  );

  // Bulk actions dropdown component
  const bulkActionsComponent = useMemo(() => {
    const CustomerBulkActions = ({ table }) => {
      if (!table) return null;
      const selectedRows = table.getFilteredSelectedRowModel().rows;
      const numSelected = selectedRows.length;
      const selectedIds = selectedRows.map((r) => r.original.id);

      const triggerBulkSource = (sourceKey, label) => {
        handleBulkUpdate(
          selectedIds,
          { source: sourceKey },
          `Changed ${numSelected} customer(s) to ${label}`,
        );
        table.resetRowSelection();
      };

      const triggerBulkStatus = (isActive) => {
        handleBulkUpdate(
          selectedIds,
          { is_active: isActive },
          `Marked ${numSelected} customer(s) as ${isActive ? "Active" : "Archived"}`,
        );
        table.resetRowSelection();
      };

      return (
        <>
          <div className="px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-muted-foreground/70">
            Set Origin ({numSelected})
          </div>
          <DropdownMenuItem
            className="text-xs cursor-pointer font-medium"
            disabled={numSelected === 0}
            onClick={() => triggerBulkSource("shopify", "Shopify")}
          >
            <span className="size-2 rounded-full bg-emerald-500 mr-2" />
            Set to Shopify
          </DropdownMenuItem>
          <DropdownMenuItem
            className="text-xs cursor-pointer font-medium"
            disabled={numSelected === 0}
            onClick={() => triggerBulkSource("pos", "POS (In-Store)")}
          >
            <span className="size-2 rounded-full bg-slate-500 mr-2" />
            Set to POS (In-Store)
          </DropdownMenuItem>
          <DropdownMenuItem
            className="text-xs cursor-pointer font-medium"
            disabled={numSelected === 0}
            onClick={() => triggerBulkSource("woocommerce", "WooCommerce")}
          >
            <span className="size-2 rounded-full bg-purple-500 mr-2" />
            Set to WooCommerce
          </DropdownMenuItem>
          <DropdownMenuItem
            className="text-xs cursor-pointer font-medium"
            disabled={numSelected === 0}
            onClick={() => triggerBulkSource("daraz", "Daraz")}
          >
            <span className="size-2 rounded-full bg-orange-500 mr-2" />
            Set to Daraz
          </DropdownMenuItem>
          <DropdownMenuItem
            className="text-xs cursor-pointer font-medium"
            disabled={numSelected === 0}
            onClick={() => triggerBulkSource("post-office", "Post Office")}
          >
            <span className="size-2 rounded-full bg-rose-500 mr-2" />
            Set to Post Office
          </DropdownMenuItem>
          <DropdownMenuItem
            className="text-xs cursor-pointer font-medium"
            disabled={numSelected === 0}
            onClick={() =>
              triggerBulkSource("custom-ecommerce", "Custom E-Com")
            }
          >
            <span className="size-2 rounded-full bg-indigo-500 mr-2" />
            Set to Custom E-Commerce
          </DropdownMenuItem>

          <DropdownMenuSeparator className="my-1" />

          <div className="px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-muted-foreground/70">
            Status
          </div>
          <DropdownMenuItem
            className="text-xs cursor-pointer font-medium text-emerald-600"
            disabled={numSelected === 0}
            onClick={() => triggerBulkStatus(true)}
          >
            <CheckCircle2 className="size-3.5 mr-2" />
            Mark as Active
          </DropdownMenuItem>
          <DropdownMenuItem
            className="text-xs cursor-pointer font-medium text-amber-600"
            disabled={numSelected === 0}
            onClick={() => triggerBulkStatus(false)}
          >
            <XCircle className="size-3.5 mr-2" />
            Archive Selection
          </DropdownMenuItem>
        </>
      );
    };

    return <CustomerBulkActions />;
  }, [handleBulkUpdate]);

  return (
    <>
      <ResourceManagementLayout
        data={data}
        columns={columns}
        isLoading={loading}
        headerTitle={<PageHeader title="Customer Registry" icon={Users} />}
        statCardsComponent={
          <CustomerStats
            summary={summaryData}
            totalTotal={pagination.total}
            loading={summaryLoading}
          />
        }
        searchPlaceholder="Search Name, Email, or Phone..."
        searchColumn="searchText"
        initialColumnVisibility={{ searchText: false }}
        bulkActionsComponent={bulkActionsComponent}
        searchValue={searchQuery}
        onSearchChange={handleSearchChange}
        filterDefinitions={customerFilterDefinitions}
        activeFilters={activeFilters}
        onFilterChange={handleFilterChange}
        onRemoveFilter={handleRemoveFilter}
        onClearAllFilters={handleClearFilters}
        onExportClick={null}
        exportData={exportData}
        exportFileName="Customers_Registry_Export"
        isFiltered={isAnyFilterActive}
        onClearFilters={handleClearFilters}
        extraActions={
          <>
            {canCreate(CUSTOMER) && (
              <Button
                onClick={() => setIsAddOpen(true)}
                className="h-9 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg text-xs gap-2"
              >
                <Plus className="h-4 w-4" /> Add Customer
              </Button>
            )}
            <Button
              onClick={() => {
                fetchData();
                fetchSummary();
              }}
              variant="outline"
              size="sm"
              className="h-9 w-9 p-0 rounded-lg"
              title="Refresh Customers"
            >
              <RefreshCcw
                className={cn(
                  "h-4 w-4",
                  (loading || summaryLoading) && "animate-spin",
                )}
              />
            </Button>
          </>
        }
        pageCount={Math.max(1, pagination.pages)}
        totalRows={pagination.total}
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
        /* filterComponents={() => (
          <div className="flex gap-2">
            {[
              { id: "all", label: "All" },
              { id: "active", label: "Active" },
              { id: "vip", label: "VIP Tier" },
              { id: "inactive", label: "Archived" },
            ].filter(tab => tab.id !== "vip" || isLoyaltyEnabled).map((tab) => (
              <button
                key={tab.id}
                onClick={() => {
                  setActiveTab(tab.id);
                  setPagination(p => ({ ...p, page: 1 }));
                }}
                className={cn(
                  "px-4 py-1.5 rounded-lg text-[11px] font-black transition-all border uppercase tracking-wider",
                  activeTab === tab.id
                    ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                    : "bg-background text-muted-foreground border-border hover:border-emerald-500/30 hover:text-emerald-600"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )} */
      />

      <AddCustomerSheet
        open={isAddOpen}
        onOpenChange={setIsAddOpen}
        onAdd={() => {
          fetchData();
          fetchSummary();
        }}
        defaultSource={defaultSource}
      />

      <EditCustomerSheet
        customer={editingCustomer}
        open={isEditOpen}
        onOpenChange={setIsEditOpen}
        onSave={() => {
          fetchData();
          fetchSummary();
        }}
      />

      <CustomerLedgerSheet
        customer={selectedCustomer}
        open={isLedgerOpen}
        onOpenChange={handleCloseLedger}
        accessToken={session?.accessToken}
      />

      <DeleteCustomerDialog
        open={isDeleteOpen}
        onOpenChange={setIsDeleteOpen}
        onConfirm={confirmDelete}
        customerName={deletingCustomer?.name}
      />
    </>
  );
}
