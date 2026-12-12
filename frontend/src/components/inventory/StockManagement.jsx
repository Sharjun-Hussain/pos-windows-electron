"use client";

import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { useSession } from "next-auth/react";
import { useReactToPrint } from "react-to-print";
import {
    Box,
    Barcode,
    Calendar as CalendarIcon,
    RotateCcw,
} from "lucide-react";
import { format } from "@/lib/date-utils";
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/input";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { usePermission } from "@/hooks/use-permission";
import { PERMISSIONS } from "@/lib/permissions";
import { StockAdjustmentSheet } from "./StockAdjustmentSheet";
import { StockBatchSheet } from "./StockBatchSheet";
import { ResourceManagementLayout } from "@/components/general/resource-management-layout";
import { getStockColumns } from "./stock-column";
import { Button } from "../ui/button";
import { useDebounce } from "@/hooks/useDebounce";
import { getBranchIdClient, setBranchIdClient } from "@/lib/branch-cookie";
import { useSettingsStore } from "@/store/useSettingsStore";
import { getLowStockThreshold } from "@/lib/stock-threshold";
import { PageHeader } from "@/components/general/page-header";
import { StockInventoryPrintTemplate } from "@/components/Template/stocks/StockInventoryPrintTemplate";
import ProductSkeleton from "@/app/skeletons/products/product-listing-skeleton";

const HeaderContent = () => (
    <PageHeader
        title="Inventory Management"
        icon={Box}
    />
);

const StockManagement = () => {
    const { data: session, status } = useSession();
    const { hasPermission } = usePermission();
    // Global fallback (Settings > General > Inventory) for variants without a threshold
    const globalThreshold = useSettingsStore((s) => s.general?.inventory?.default_low_stock_threshold);
    const [loading, setLoading] = useState(true);
    const [stocks, setStocks] = useState([]);
    const [search, setSearch] = useState("");
    // Already debounced in toolbar (300ms), reducing this to 100ms for responsiveness
    const debouncedSearch = useDebounce(search, 100);
    const [branches, setBranches] = useState([]);
    const [error, setError] = useState(null);

    // Filters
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
    const [batchNumber, setBatchNumber] = useState("");
    const [expiryRange, setExpiryRange] = useState({ from: null, to: null });
    const [stockStatus, setStockStatus] = useState("all");
    const [selectedCategory, setSelectedCategory] = useState("all");
    const [activePreset, setActivePreset] = useState("all");
    const [categories, setCategories] = useState([]);
    const [sortValue, setSortValue] = useState(() => {
        if (typeof window !== "undefined") {
            try {
                const params = new URLSearchParams(window.location.search);
                return params.get("sort") || "newest";
            } catch {
                return "newest";
            }
        }
        return "newest";
    });

    // Dialog States
    const [adjustmentOpen, setAdjustmentOpen] = useState(false);
    const [batchSheetOpen, setBatchSheetOpen] = useState(false);
    const [selectedStock, setSelectedStock] = useState(null);

    // Print & Selection state
    const tableRef = useRef(null);
    const printComponentRef = useRef(null);
    const [itemsToPrint, setItemsToPrint] = useState([]);

    const hasEditPermission = hasPermission(PERMISSIONS.STOCK_EDIT);

    const fetchData = useCallback(async () => {
        if (!session?.accessToken) return;
        setLoading(true);
        setError(null);
        try {
            const queryParams = new URLSearchParams({
                page: 1,
                size: 500,
                branch_id: selectedBranch || "",
                batch_number: batchNumber,
                product_name: debouncedSearch, // Use debounced value
                expiry_start: expiryRange?.from ? format(expiryRange.from, 'yyyy-MM-dd') : '',
                expiry_end: expiryRange?.to ? format(expiryRange.to, 'yyyy-MM-dd') : '',
            });

            const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/stocks?${queryParams.toString()}`, {
                headers: { Authorization: `Bearer ${session.accessToken}` },
            });
            const data = await res.json();
            if (data.status === "success") {
                const stockList = data.data.data || [];
                const stocksWithSearch = stockList.map(stock => {
                    const attributes = stock.variant?.attribute_values?.map(av => av.value).join(" ") || "";
                    const barcode = stock.variant?.barcode || stock.product?.barcode || "";
                    return {
                        ...stock,
                        searchText: `${stock.product?.name || ""} ${stock.variant?.sku || ""} ${stock.variant?.name || ""} ${barcode} ${attributes}`.toLowerCase()
                    };
                });
                setStocks(stocksWithSearch);
            } else {
                throw new Error("Failed to load stocks");
            }
        } catch (error) {
            console.error("Error fetching stocks:", error);
            setError("Failed to load stock data");
            toast.error("Failed to load stock data");
        } finally {
            setLoading(false);
        }
    }, [session?.accessToken, selectedBranch, batchNumber, expiryRange, debouncedSearch]);

    const fetchBranches = async () => {
        if (!session?.accessToken) return;
        try {
            const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/branches`, {
                headers: { Authorization: `Bearer ${session.accessToken}` },
            });
            const data = await res.json();
            if (data.status === "success") {
                const branchList = data.data.data || [];
                setBranches(branchList);

                if (branchList.length > 0) {
                    const storedBranchId = getBranchIdClient() || null;
                    const isValidStored = branchList.some(b => String(b.id) === String(storedBranchId));
                    const mainBranch = branchList.find(b => b.is_main) || branchList[0];
                    const targetBranchId = (isValidStored ? storedBranchId : null) || session?.user?.branch_id || mainBranch?.id;

                    if (targetBranchId) {
                        if (!isValidStored || !storedBranchId) {
                            setSelectedBranch(targetBranchId);
                            setBranchIdClient(String(targetBranchId));
                        }
                    }
                }
            }
        } catch (error) {
            console.error("Error fetching branches:", error);
        }
    };

    const fetchCategories = async () => {
        if (!session?.accessToken) return;
        try {
            const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/main-categories?size=1000`, {
                headers: { Authorization: `Bearer ${session.accessToken}` },
            });
            const data = await res.json();
            if (data.status === "success") {
                setCategories(data.data.data || []);
            }
        } catch (error) {
            console.error("Error fetching categories:", error);
        }
    };

    useEffect(() => {
        if (status === "authenticated") {
            fetchData();
            fetchBranches();
            fetchCategories();
        }
    }, [status, fetchData]);

    // Handle Search Change
    const handleSearchChange = useCallback((value) => {
        setSearch(value);
    }, []);

    const openAdjustment = useCallback((stock) => {
        setSelectedStock(stock);
        setAdjustmentOpen(true);
    }, []);

    const openBatchDetails = useCallback((stock) => {
        setSelectedStock(stock);
        setBatchSheetOpen(true);
    }, []);

    const columns = useMemo(() => getStockColumns({
        onAdjust: openAdjustment,
        onViewBatches: openBatchDetails,
        hasEditPermission,
        globalThreshold
    }), [openAdjustment, openBatchDetails, hasEditPermission, globalThreshold]);

    // Filter presets (Zoho / Shopify Style Tabs)
    const filterPresets = useMemo(
        () => [
            { id: "all", label: "All Items" },
            { id: "in_stock", label: "In Stock" },
            { id: "low_stock", label: "Low Stock" },
            { id: "out_of_stock", label: "Out of Stock" },
            { id: "has_batches", label: "Has Batches" },
        ],
        [],
    );

    // Filtered data based on presets and filter dropdowns
    const filteredStocks = useMemo(() => {
        let result = stocks;

        // Apply Tab Presets
        if (activePreset === "in_stock") {
            result = result.filter((item) => {
                const qty = parseFloat(item.quantity) || 0;
                const threshold = getLowStockThreshold(item.variant?.low_stock_threshold, globalThreshold);
                return qty > threshold;
            });
        } else if (activePreset === "low_stock") {
            result = result.filter((item) => {
                const qty = parseFloat(item.quantity) || 0;
                const threshold = getLowStockThreshold(item.variant?.low_stock_threshold, globalThreshold);
                return qty > 0 && qty <= threshold;
            });
        } else if (activePreset === "out_of_stock") {
            result = result.filter((item) => (parseFloat(item.quantity) || 0) <= 0);
        } else if (activePreset === "has_batches") {
            result = result.filter((item) => parseInt(item.batch_count || 0, 10) > 0);
        }

        // Apply Stock Status dropdown
        if (stockStatus === "in_stock") {
            result = result.filter((item) => {
                const qty = parseFloat(item.quantity) || 0;
                const threshold = getLowStockThreshold(item.variant?.low_stock_threshold, globalThreshold);
                return qty > threshold;
            });
        } else if (stockStatus === "low_stock") {
            result = result.filter((item) => {
                const qty = parseFloat(item.quantity) || 0;
                const threshold = getLowStockThreshold(item.variant?.low_stock_threshold, globalThreshold);
                return qty > 0 && qty <= threshold;
            });
        } else if (stockStatus === "out_of_stock") {
            result = result.filter((item) => (parseFloat(item.quantity) || 0) <= 0);
        }

        // Apply Category Filter
        if (selectedCategory !== "all") {
            result = result.filter((item) => {
                const catId = item.product?.main_category_id || item.product?.main_category?.id;
                return String(catId) === String(selectedCategory);
            });
        }

        // Apply Sorting (Newest, Oldest, Name A-Z, Name Z-A, Stock High-Low, Stock Low-High)
        const sorted = [...result].sort((a, b) => {
            if (sortValue === "name_asc") {
                return (a.product?.name || "").localeCompare(b.product?.name || "");
            }
            if (sortValue === "name_desc") {
                return (b.product?.name || "").localeCompare(a.product?.name || "");
            }
            if (sortValue === "stock_desc") {
                return (parseFloat(b.quantity) || 0) - (parseFloat(a.quantity) || 0);
            }
            if (sortValue === "stock_asc") {
                return (parseFloat(a.quantity) || 0) - (parseFloat(b.quantity) || 0);
            }
            const aCreated = new Date(a.created_at || a.updated_at || 0).getTime();
            const bCreated = new Date(b.created_at || b.updated_at || 0).getTime();
            return sortValue === "oldest" ? aCreated - bCreated : bCreated - aCreated;
        });

        return sorted;
    }, [stocks, activePreset, stockStatus, selectedCategory, sortValue, globalThreshold]);

    const sortOptions = useMemo(() => [
        { label: "Newest first", value: "newest" },
        { label: "Oldest first", value: "oldest" },
        { label: "Name (A-Z)", value: "name_asc" },
        { label: "Name (Z-A)", value: "name_desc" },
        { label: "Stock (High to Low)", value: "stock_desc" },
        { label: "Stock (Low to High)", value: "stock_asc" },
    ], []);

    const hasActiveFilters = Boolean(
        (selectedBranch && selectedBranch !== "all") ||
        batchNumber.trim() !== "" ||
        expiryRange?.from ||
        stockStatus !== "all" ||
        selectedCategory !== "all" ||
        activePreset !== "all"
    );

    const handleResetFilters = useCallback(() => {
        setSelectedBranch("all");
        setBatchNumber("");
        setExpiryRange({ from: null, to: null });
        setStockStatus("all");
        setSelectedCategory("all");
        setActivePreset("all");
    }, []);

    // Custom Filters injected into Layout
    const inventoryFilters = useCallback(() => (
        <div className="flex flex-wrap items-center gap-2.5">
            {/* Branch Selector */}
            <Select 
                value={selectedBranch} 
                onValueChange={(val) => {
                    setSelectedBranch(val);
                    if (val && val !== "all") {
                        setBranchIdClient(String(val));
                    }
                }}
            >
                <SelectTrigger className="w-[145px] h-9 bg-background border-border/60 rounded-md font-semibold text-[13px] shadow-sm focus:ring-2 focus:ring-emerald-500/10 focus:border-emerald-500/40 transition-all">
                    <SelectValue placeholder="Select Branch" />
                </SelectTrigger>
                <SelectContent>
                    <SelectItem value="all">All Branches</SelectItem>
                    {branches.map(branch => (
                        <SelectItem key={branch.id} value={branch.id}>{branch.name}</SelectItem>
                    ))}
                </SelectContent>
            </Select>

            {/* Category Selector */}
            {categories.length > 0 && (
                <Select 
                    value={selectedCategory} 
                    onValueChange={setSelectedCategory}
                >
                    <SelectTrigger className="w-[155px] h-9 bg-background border-border/60 rounded-md font-semibold text-[13px] shadow-sm focus:ring-2 focus:ring-emerald-500/10 focus:border-emerald-500/40 transition-all">
                        <SelectValue placeholder="All Categories" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="all">All Categories</SelectItem>
                        {categories.map((cat) => (
                            <SelectItem key={cat.id} value={String(cat.id)}>
                                {cat.name}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            )}

            {/* Stock Health Status */}
            <Select 
                value={stockStatus} 
                onValueChange={setStockStatus}
            >
                <SelectTrigger className="w-[145px] h-9 bg-background border-border/60 rounded-md font-semibold text-[13px] shadow-sm focus:ring-2 focus:ring-emerald-500/10 focus:border-emerald-500/40 transition-all">
                    <SelectValue placeholder="Stock Status" />
                </SelectTrigger>
                <SelectContent>
                    <SelectItem value="all">All Stock Status</SelectItem>
                    <SelectItem value="in_stock">In Stock</SelectItem>
                    <SelectItem value="low_stock">Low Stock</SelectItem>
                    <SelectItem value="out_of_stock">Out of Stock</SelectItem>
                </SelectContent>
            </Select>

            {/* Batch Selector */}
            <div className="relative group w-[140px]">
                <Barcode className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground/60 group-focus-within:text-emerald-500 transition-colors pointer-events-none" />
                <Input
                    placeholder="Batch No..."
                    className="pl-8 h-9 rounded-md border-border/60 shadow-none focus-visible:ring-emerald-500/10 focus-visible:border-emerald-500/40 text-[13px] font-medium bg-background"
                    value={batchNumber}
                    onChange={(e) => setBatchNumber(e.target.value)}
                />
            </div>

            {/* Expiry Range */}
            <Popover>
                <PopoverTrigger asChild>
                    <Button
                        variant="outline"
                        className="w-[165px] justify-between h-9 rounded-md border-border/60 font-semibold text-[13px] hover:bg-emerald-50 hover:border-emerald-200 bg-background transition-all"
                    >
                        <div className="flex items-center gap-2 truncate">
                            <CalendarIcon className="h-3.5 w-3.5 text-muted-foreground/60" />
                            <span className="truncate">
                                {expiryRange?.from ? (
                                    expiryRange.to ? (
                                        <>{format(expiryRange.from, "MMM dd")} - {format(expiryRange.to, "MMM dd")}</>
                                    ) : (
                                        format(expiryRange.from, "MMM dd")
                                    )
                                ) : (
                                    "Expiry Range"
                                )}
                            </span>
                        </div>
                    </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                        initialFocus
                        mode="range"
                        defaultMonth={expiryRange?.from}
                        selected={expiryRange}
                        onSelect={setExpiryRange}
                        numberOfMonths={2}
                    />
                </PopoverContent>
            </Popover>

            {/* Reset Filters Button */}
            {hasActiveFilters && (
                <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleResetFilters}
                    className="h-9 px-2.5 text-xs font-semibold text-muted-foreground hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20 transition-all gap-1.5"
                    title="Reset all filters"
                >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Reset</span>
                </Button>
            )}
        </div>
    ), [
        selectedBranch,
        branches,
        categories,
        selectedCategory,
        stockStatus,
        batchNumber,
        expiryRange,
        hasActiveFilters,
        handleResetFilters,
    ]);

    const handleTriggerPrint = useReactToPrint({
        contentRef: printComponentRef,
        documentTitle: `Stock_Inventory_Report_${format(new Date(), "yyyyMMdd_HHmm")}`,
    });

    const handlePrintStockReport = useCallback(async () => {
        if (!session?.accessToken) return;

        try {
            // Check if rows are selected via tanstack table
            const selectedRows = tableRef.current?.getSelectedRowModel?.()?.rows || [];
            const targetItems = selectedRows.length > 0 
                ? selectedRows.map(r => r.original) 
                : filteredStocks;

            if (targetItems.length === 0) {
                toast.error("No products available to print");
                return;
            }

            // Fetch batch details in parallel for each item to populate batch-wise stock, supplier & prices
            const enrichedItems = await Promise.all(
                targetItems.map(async (item) => {
                    if (!item.product_variant_id) return item;
                    try {
                        const params = new URLSearchParams();
                        if (item.branch_id) params.set("branch_id", item.branch_id);

                        const res = await fetch(
                            `${process.env.NEXT_PUBLIC_API_BASE_URL}/products/variants/${item.product_variant_id}/batches?${params.toString()}`,
                            { headers: { Authorization: `Bearer ${session.accessToken}` } }
                        );
                        const resData = await res.json();
                        if (resData.status === "success" && Array.isArray(resData.data)) {
                            return { ...item, batches: resData.data };
                        }
                    } catch (e) {
                        console.error("Error fetching batches for item:", item.id, e);
                    }
                    return item;
                })
            );

            setItemsToPrint(enrichedItems);

            // Small delay to allow the hidden print template to render enriched batch data
            setTimeout(() => {
                handleTriggerPrint();
            }, 300);
        } catch (err) {
            console.error("Print generation error:", err);
            toast.error("Failed to generate print document");
        }
    }, [filteredStocks, handleTriggerPrint, session]);

    const activeBranchName = useMemo(() => {
        if (!selectedBranch || selectedBranch === "all") return "All Branches";
        const found = branches.find(b => String(b.id) === String(selectedBranch));
        return found?.name || "Selected Branch";
    }, [selectedBranch, branches]);

    const initialColumnVisibility = useMemo(() => ({
        searchText: false,
    }), []);

    return (
        <>
            <ResourceManagementLayout
                data={filteredStocks}
                columns={columns}
                isLoading={loading || status === "loading"}
                loadingSkeleton={<ProductSkeleton />}
                isError={!!error}
                errorMessage={error}
                onRetry={fetchData}
                headerTitle={<HeaderContent />}
                filterPresets={filterPresets}
                activePresetId={activePreset}
                onSelectPreset={setActivePreset}
                tableRef={tableRef}
                showExport={true}
                showPrint={true}
                onPrint={handlePrintStockReport}
                exportFileName={`Stock_Inventory_${format(new Date(), "yyyyMMdd")}`}
                storageKey="inventory-stock-columns"
                sortOptions={sortOptions}
                sortValue={sortValue}
                onSortChange={setSortValue}
                searchColumn="searchText"
                initialColumnVisibility={initialColumnVisibility}
                searchPlaceholder="Search products by name, sku or barcode..."
                onSearchChange={handleSearchChange}
                filterComponents={inventoryFilters}
                onRowClick={openBatchDetails}
                rowClassName="cursor-pointer"
                autoFocusSearch
            />

            {adjustmentOpen && (
                <StockAdjustmentSheet
                    open={adjustmentOpen}
                    onOpenChange={setAdjustmentOpen}
                    stock={selectedStock}
                    onSuccess={() => fetchData()}
                />
            )}

            {batchSheetOpen && (
                <StockBatchSheet
                    isOpen={batchSheetOpen}
                    onClose={() => setBatchSheetOpen(false)}
                    stock={selectedStock}
                />
            )}

            {/* Hidden Printable Document */}
            <div className="hidden">
                <StockInventoryPrintTemplate
                    ref={printComponentRef}
                    data={itemsToPrint}
                    branchName={activeBranchName}
                />
            </div>
        </>
    );
};

export default StockManagement;
