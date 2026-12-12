"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import { useSession } from "next-auth/react";
import {
    ArrowDown,
    ArrowUp,
    ArrowUpDown,
    RefreshCcw,
    QrCode,
} from "lucide-react";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { ResourceManagementLayout } from "@/components/general/resource-management-layout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useDebounce } from "@/hooks/useDebounce";
import { getBranchIdClient } from "@/lib/branch-cookie";
import { PageHeader } from "@/components/general/page-header";
import RegisterExistingStockDialog from "@/components/serials/RegisterExistingStockDialog";
import SaleDetailSheet from "@/components/pos/SaleDetailSheet";
import { CustomerLedgerSheet } from "@/components/customers/CustomerLedgerSheet";
import { cn } from "@/lib/utils";

const BASE_URL = (process.env.NEXT_PUBLIC_API_BASE_URL || "").replace(/\/api\/v[0-9]+/, "");

const getInitials = (name) => {
    if (!name) return "P";
    const words = name.trim().split(/\s+/);
    return words.length > 1
        ? (words[0][0] + words[words.length - 1][0]).toUpperCase()
        : name.substring(0, 2).toUpperCase();
};

const getImageUrl = (imageString) => {
    if (!imageString) return null;
    let path = imageString;
    if (typeof imageString === "string" && imageString.startsWith("[")) {
        try {
            const images = JSON.parse(imageString);
            if (Array.isArray(images) && images.length > 0) path = images[0];
        } catch {
            /* keep raw value */
        }
    }
    if (typeof path !== "string" || !path) return null;
    if (path.startsWith("http") || path.startsWith("//")) return path;
    return `${BASE_URL}/${path.replace(/^\//, "")}`;
};

const STATUS_BADGE = {
    available: { variant: "success", label: "Available" },
    reserved: { variant: "warning", label: "Reserved" },
    sold: { variant: "info", label: "Sold" },
    returned: { variant: "outline", label: "Returned", className: "border-purple-500/20 bg-purple-500/10 text-purple-600 dark:text-purple-400" },
    transferred: { variant: "outline", label: "Transferred", className: "border-cyan-500/20 bg-cyan-500/10 text-cyan-600 dark:text-cyan-400" },
    defective: { variant: "destructive", label: "Defective" },
    rma_supplier: { variant: "orange", label: "RMA to Supplier" },
    disposed: { variant: "slate", label: "Disposed" },
};

// Sortable header matching the product page table style
const SortHeader = ({ column, title }) => {
    const sorted = column?.getIsSorted?.();
    return (
        <button
            type="button"
            onClick={() => column?.toggleSorting?.(sorted === "asc")}
            className="group/hdr -mx-1 inline-flex cursor-pointer items-center gap-1 rounded-md px-1 py-0.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
            <span className="truncate">{title}</span>
            {sorted === "asc" ? (
                <ArrowUp className="size-3 shrink-0" />
            ) : sorted === "desc" ? (
                <ArrowDown className="size-3 shrink-0" />
            ) : (
                <ArrowUpDown className="size-3 shrink-0 opacity-0 transition-opacity group-hover/hdr:opacity-60" />
            )}
        </button>
    );
};

const StatusPill = ({ status }) => {
    const cfg = STATUS_BADGE[status] || { variant: "slate", label: status };
    return (
        <Badge variant={cfg.variant} className={cn("h-5 px-2 py-0 text-[11px] font-semibold shadow-none", cfg.className)}>
            {cfg.label}
        </Badge>
    );
};

const STATUS_LABELS = {
    available: "Available",
    reserved: "Reserved",
    sold: "Sold",
    returned: "Returned",
    transferred: "Transferred",
    defective: "Defective",
    rma_supplier: "RMA to Supplier",
    disposed: "Disposed",
};

// Guest sales are stored either without a customer or with a placeholder
// record — those must stay plain text (there is nothing to open).
const isWalkInName = (name) => !name || /^\s*walk[\s-]?in\b/i.test(name);

const HeaderContent = () => (
    <PageHeader
        title="Serial / IMEI Units"
        icon={QrCode}
    />
);

const SerialManagement = () => {
    const { data: session, status } = useSession();
    const [loading, setLoading] = useState(true);
    const [serials, setSerials] = useState([]);
    const [search, setSearch] = useState("");
    const debouncedSearch = useDebounce(search, 300);
    const [branches, setBranches] = useState([]);
    const [error, setError] = useState(null);
    const [registerOpen, setRegisterOpen] = useState(false);

    // Drill-down sheets opened from the Sold to column
    const [saleSheetOpen, setSaleSheetOpen] = useState(false);
    const [selectedSale, setSelectedSale] = useState(null);
    const [loadingSaleId, setLoadingSaleId] = useState(null);
    const [customerSheetOpen, setCustomerSheetOpen] = useState(false);
    const [selectedCustomer, setSelectedCustomer] = useState(null);

    const [selectedStatus, setSelectedStatus] = useState("all");
    const [selectedBranch, setSelectedBranch] = useState(() => {
        if (typeof window !== "undefined") {
            try {
                return getBranchIdClient() || "all";
            } catch {
                return "all";
            }
        }
        return "all";
    });

    const fetchData = useCallback(async () => {
        if (!session?.accessToken) return;
        setLoading(true);
        setError(null);
        try {
            const queryParams = new URLSearchParams({
                page: 1,
                size: 500,
                status: selectedStatus !== "all" ? selectedStatus : "",
                branch_id: selectedBranch || "",
                search: debouncedSearch,
            });

            const res = await fetch(
                `${process.env.NEXT_PUBLIC_API_BASE_URL}/serials?${queryParams.toString()}`,
                { headers: { Authorization: `Bearer ${session.accessToken}` } },
            );
            const data = await res.json();
            if (data.status === "success") {
                const list = (data.data?.data || []).map((s) => ({
                    ...s,
                    searchText: `${s.imei_1 || ""} ${s.imei_2 || ""} ${s.serial_number || ""} ${s.product?.name || ""} ${s.product?.sku || ""} ${s.customer?.name || ""}`.toLowerCase(),
                }));
                setSerials(list);
            } else {
                throw new Error("Failed to load serial units");
            }
        } catch (err) {
            console.error("Error fetching serial units:", err);
            setError("Failed to load serial units");
            toast.error("Failed to load serial units");
        } finally {
            setLoading(false);
        }
    }, [session?.accessToken, selectedStatus, selectedBranch, debouncedSearch]);

    const fetchBranches = useCallback(async () => {
        if (!session?.accessToken) return;
        try {
            const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/branches`, {
                headers: { Authorization: `Bearer ${session.accessToken}` },
            });
            const data = await res.json();
            if (data.status === "success") {
                setBranches(data.data?.data || []);
            }
        } catch (err) {
            console.error("Error fetching branches:", err);
        }
    }, [session?.accessToken]);

    useEffect(() => {
        if (status === "authenticated") {
            fetchData();
            fetchBranches();
        }
    }, [status, fetchData, fetchBranches]);

    const handleSearchChange = useCallback((value) => {
        setSearch(value);
    }, []);

    // Invoice click → load the full sale (items, payments, serials) and open
    // the standard sale sheet. The list only carries id + invoice number.
    const openSaleSheet = useCallback(
        async (sale) => {
            if (!sale?.id || !session?.accessToken) return;
            setLoadingSaleId(sale.id);
            try {
                const res = await fetch(
                    `${process.env.NEXT_PUBLIC_API_BASE_URL}/sales/${sale.id}`,
                    { headers: { Authorization: `Bearer ${session.accessToken}` } },
                );
                const body = await res.json();
                if (body.status !== "success" || !body.data) {
                    throw new Error(body.message || "Could not load this sale");
                }
                setSelectedSale(body.data);
                setSaleSheetOpen(true);
            } catch (err) {
                toast.error(err.message || "Could not load this sale");
            } finally {
                setLoadingSaleId(null);
            }
        },
        [session?.accessToken],
    );

    const openCustomerSheet = useCallback((customer) => {
        if (!customer?.id) return;
        setSelectedCustomer(customer);
        setCustomerSheetOpen(true);
    }, []);

    const columns = useMemo(
        () => [
            {
                id: "product",
                size: 300,
                minSize: 240,
                accessorFn: (row) => `${row.product?.name || ""} ${row.variant?.name || ""} ${row.product?.sku || ""}`,
                header: ({ column }) => <SortHeader column={column} title="Product" />,
                cell: ({ row }) => {
                    const s = row.original;
                    const imageUrl = getImageUrl(s.product?.image || s.variant?.image);
                    const attributes = (s.variant?.attribute_values || [])
                        .map((av) => av?.value)
                        .filter(Boolean);
                    // Fall back to the variant name when attributes weren't stored
                    if (attributes.length === 0 && s.variant?.name && !/^default/i.test(s.variant.name)) {
                        attributes.push(s.variant.name);
                    }
                    const code = s.variant?.sku || s.product?.sku || s.product?.code;
                    const barcode = s.variant?.barcode;
                    return (
                        <div className="flex min-w-0 items-center gap-2.5 py-0.5">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border/70 bg-muted/40">
                                {imageUrl ? (
                                    <img
                                        src={imageUrl}
                                        alt={s.product?.name || "Product"}
                                        className="h-full w-full object-cover"
                                    />
                                ) : (
                                    <span className="text-[11px] font-semibold text-muted-foreground">
                                        {getInitials(s.product?.name)}
                                    </span>
                                )}
                            </div>
                            <div className="flex min-w-0 flex-col gap-1">
                                <div className="flex min-w-0 items-center gap-1.5">
                                    <span className="truncate text-[13px] font-medium text-foreground">
                                        {s.product?.name || "—"}
                                    </span>
                                    {attributes.map((value, index) => (
                                        <Badge
                                            key={`${value}-${index}`}
                                            variant="secondary"
                                            className="h-4 shrink-0 rounded-md border border-emerald-500/10 bg-emerald-500/5 px-1.5 py-0 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400"
                                        >
                                            {value}
                                        </Badge>
                                    ))}
                                </div>
                                {(code || barcode) && (
                                    <span className="truncate font-mono text-[11px] text-muted-foreground">
                                        {code || "—"}
                                        {barcode && <span className="text-muted-foreground/70"> · {barcode}</span>}
                                    </span>
                                )}
                            </div>
                        </div>
                    );
                },
            },
            {
                accessorKey: "imei_1",
                size: 230,
                minSize: 190,
                header: ({ column }) => <SortHeader column={column} title="IMEI / Serial" />,
                cell: ({ row }) => {
                    const s = row.original;
                    const subtitle = s.serial_number
                        ? `SN ${s.serial_number}`
                        : s.imei_2
                            ? `IMEI 2 ${s.imei_2}`
                            : null;
                    return (
                        <div className="flex min-w-0 flex-col">
                            <span className="truncate font-mono text-[13px] font-medium text-foreground">
                                {s.imei_1 || "—"}
                            </span>
                            {subtitle && (
                                <span className="mt-0.5 truncate font-mono text-[11px] text-muted-foreground">
                                    {subtitle}
                                </span>
                            )}
                        </div>
                    );
                },
            },
            {
                accessorKey: "status",
                size: 120,
                minSize: 100,
                header: ({ column }) => <SortHeader column={column} title="Status" />,
                cell: ({ row }) => <StatusPill status={row.original.status} />,
            },
            {
                accessorKey: "branch_name",
                size: 140,
                minSize: 110,
                accessorFn: (row) => row.branch?.name || "",
                header: ({ column }) => <SortHeader column={column} title="Branch" />,
                cell: ({ row }) => (
                    <span className="truncate text-[13px] text-muted-foreground">
                        {row.original.branch?.name || "—"}
                    </span>
                ),
            },
            {
                accessorKey: "customer_name",
                size: 170,
                minSize: 130,
                accessorFn: (row) => row.customer?.name || "",
                header: ({ column }) => <SortHeader column={column} title="Sold to" />,
                cell: ({ row }) => {
                    const s = row.original;
                    if (!s.customer?.name && !s.sale?.invoice_number) {
                        return <span className="text-[13px] text-muted-foreground">—</span>;
                    }
                    const customerName = s.customer?.name;
                    const canOpenCustomer = Boolean(s.customer?.id) && !isWalkInName(customerName);
                    const saleLoading = s.sale?.id && loadingSaleId === s.sale.id;

                    return (
                        <div className="flex min-w-0 flex-col">
                            {canOpenCustomer ? (
                                <button
                                    type="button"
                                    onClick={() => openCustomerSheet(s.customer)}
                                    title={`Open ${customerName}'s details`}
                                    className="max-w-full cursor-pointer truncate text-left text-[13px] text-foreground underline-offset-2 transition-colors hover:text-emerald-700 hover:underline dark:hover:text-emerald-400"
                                >
                                    {customerName}
                                </button>
                            ) : (
                                <span className="truncate text-[13px] text-foreground">
                                    {customerName || "Walk-in"}
                                </span>
                            )}
                            {s.sale?.invoice_number && (
                                <button
                                    type="button"
                                    onClick={() => openSaleSheet(s.sale)}
                                    disabled={saleLoading}
                                    title="Open invoice"
                                    className={cn(
                                        "mt-0.5 max-w-full cursor-pointer truncate text-left font-mono text-[11px] text-muted-foreground underline-offset-2 transition-colors hover:text-foreground hover:underline",
                                        saleLoading && "cursor-wait opacity-60",
                                    )}
                                >
                                    {s.sale.invoice_number}
                                </button>
                            )}
                        </div>
                    );
                },
            },
            {
                id: "warranty",
                size: 210,
                minSize: 170,
                header: ({ column }) => <SortHeader column={column} title="Warranty" />,
                cell: ({ row }) => {
                    const s = row.original;
                    const months = Number(
                        s.warranty_period_months ?? s.product?.default_warranty_months ?? 12
                    ) || 0;
                    const typeLabel = s.warranty_type_label || "Warranty";
                    const noWarranty = s.warranty_type === "no_warranty" || months <= 0;

                    // One accent (state) + one quiet line (the org's type name).
                    // Dates stay in the tooltip so rows never truncate mid-date.
                    if (noWarranty) {
                        return (
                            <div className="flex min-w-0 flex-col">
                                <Badge variant="slate" className="h-5 px-2 py-0 text-[11px] font-semibold shadow-none">
                                    No warranty
                                </Badge>
                            </div>
                        );
                    }

                    if (!s.warranty_end_date) {
                        return (
                            <div
                                className="flex min-w-0 flex-col"
                                title={`${typeLabel} · ${months} months, starts on the sale date`}
                            >
                                <Badge
                                    variant="outline"
                                    className="h-5 border-emerald-500/30 bg-emerald-500/10 px-2 py-0 text-[11px] font-semibold text-emerald-700 shadow-none dark:text-emerald-400"
                                >
                                    {months} months
                                </Badge>
                                <span className="mt-0.5 truncate text-[11px] text-muted-foreground">
                                    {typeLabel} · from sale
                                </span>
                            </div>
                        );
                    }

                    const end = new Date(s.warranty_end_date);
                    const days = Math.ceil((end.getTime() - Date.now()) / 86400000);
                    const endLabel = end.toLocaleDateString("en-GB", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                    });

                    if (days > 0) {
                        return (
                            <div
                                className="flex min-w-0 flex-col"
                                title={`${typeLabel} · ends ${endLabel}`}
                            >
                                <Badge variant="success" className="h-5 px-2 py-0 text-[11px] font-semibold shadow-none">
                                    {days}d left
                                </Badge>
                                <span className="mt-0.5 truncate text-[11px] text-muted-foreground">
                                    {typeLabel}
                                </span>
                            </div>
                        );
                    }

                    return (
                        <div className="flex min-w-0 flex-col" title={`${typeLabel} · ended ${endLabel}`}>
                            <Badge variant="destructive" className="h-5 px-2 py-0 text-[11px] font-semibold shadow-none">
                                Expired
                            </Badge>
                            <span className="mt-0.5 truncate text-[11px] text-muted-foreground">
                                {typeLabel}
                            </span>
                        </div>
                    );
                },
            },
            { accessorKey: "searchText", enableHiding: true, header: "Search" },
        ],
        [loadingSaleId, openSaleSheet, openCustomerSheet],
    );

    const filters = () => (
        <div className="flex flex-wrap items-center gap-3">
            <Select value={selectedStatus} onValueChange={setSelectedStatus}>
                <SelectTrigger className="w-[160px] h-9 bg-background border-border/60 rounded-md font-semibold text-[13px] shadow-sm">
                    <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                    <SelectItem value="all">All Statuses</SelectItem>
                    {Object.entries(STATUS_LABELS).map(([key, label]) => (
                        <SelectItem key={key} value={key}>{label}</SelectItem>
                    ))}
                </SelectContent>
            </Select>

            <Select value={selectedBranch} onValueChange={setSelectedBranch}>
                <SelectTrigger className="w-[160px] h-9 bg-background border-border/60 rounded-md font-semibold text-[13px] shadow-sm">
                    <SelectValue placeholder="Select Branch" />
                </SelectTrigger>
                <SelectContent>
                    <SelectItem value="all">All Branches</SelectItem>
                    {branches.map((branch) => (
                        <SelectItem key={branch.id} value={branch.id}>{branch.name}</SelectItem>
                    ))}
                </SelectContent>
            </Select>
        </div>
    );

    return (
        <>
        <ResourceManagementLayout
            data={serials}
            columns={columns}
            isLoading={loading}
            isError={!!error}
            errorMessage={error}
            onRetry={fetchData}
            headerTitle={<HeaderContent />}
            extraActions={
                <div className="flex items-center gap-2">
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setRegisterOpen(true)}
                        disabled={loading}
                        className="h-9 px-4 rounded-md border-emerald-500/30 bg-emerald-500/5 hover:bg-emerald-500/10 hover:border-emerald-500/40 font-semibold text-xs transition-all gap-2 text-emerald-700 dark:text-emerald-400"
                    >
                        <QrCode className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Register Existing Stock</span>
                    </Button>
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={fetchData}
                        disabled={loading}
                        className="h-9 px-4 rounded-md border-border/60 bg-background hover:bg-emerald-500/5 hover:border-emerald-500/30 font-semibold text-xs transition-all gap-2"
                    >
                        <RefreshCcw className={`h-3.5 w-3.5 text-muted-foreground/60 ${loading ? "animate-spin" : ""}`} />
                        <span className="hidden sm:inline">Reload Units</span>
                    </Button>
                </div>
            }
            searchColumn="searchText"
            initialColumnVisibility={useMemo(() => ({ searchText: false }), [])}
            searchPlaceholder="Search by IMEI, serial number, product or customer..."
            onSearchChange={handleSearchChange}
            filterComponents={filters}
            autoFocusSearch
            keepLayoutOnLoading
        />

        <RegisterExistingStockDialog
            open={registerOpen}
            onOpenChange={setRegisterOpen}
            branches={branches}
            defaultBranchId={selectedBranch !== "all" ? selectedBranch : ""}
            onRegistered={fetchData}
        />

        <SaleDetailSheet
            isOpen={saleSheetOpen}
            onOpenChange={(open) => {
                setSaleSheetOpen(open);
                if (!open) setSelectedSale(null);
            }}
            sale={selectedSale}
        />

        <CustomerLedgerSheet
            customer={selectedCustomer}
            open={customerSheetOpen}
            onOpenChange={(open) => {
                setCustomerSheetOpen(open);
                if (!open) setSelectedCustomer(null);
            }}
            accessToken={session?.accessToken}
        />
        </>
    );
};

export default SerialManagement;
