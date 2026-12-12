"use client";

import {
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Download,
  LayoutGrid,
  LayoutList,
  LoaderIcon,
  PlusCircle,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { DataGrid } from "@/components/general/data-grid";
import { DataTable } from "@/components/general/data-table";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { AccessDenied } from "./access-denied";
import { DataTableViewOptions } from "./data-table-view-options";
import {
  AddFilterDropdown,
  AdvancedFilterSheet,
  FilterChip,
  FilterPresetTabs,
} from "./enterprise-filter-bar";

// Pagination Component - Memoized
const PaginationControls = React.memo(
  ({ table, paginationState, pageCount, totalRows, currentPageIndex, currentPageSize }) => {
    const currentPage =
      paginationState?.pageIndex ?? currentPageIndex ?? table.getState().pagination.pageIndex;
    const pageSize =
      paginationState?.pageSize ?? currentPageSize ?? table.getState().pagination.pageSize;
    const totalPages = Math.max(1, pageCount ?? table.getPageCount());
    const canPreviousPage = table.getCanPreviousPage();
    const canNextPage = table.getCanNextPage();
    const loadedRows = table.getRowModel().rows.length;
    const resolvedTotal =
      totalRows !== undefined &&
      totalRows !== null &&
      Number.isFinite(totalRows)
        ? totalRows
        : table.getFilteredRowModel().rows.length;

    const sizeOptions = Array.from(
      new Set([10, 15, 20, 30, 40, 50, 100, pageSize]),
    )
      .filter(Boolean)
      .sort((a, b) => a - b);

    if (resolvedTotal === 0 && loadedRows === 0) return null;

    const start = currentPage * pageSize + 1;
    const end = Math.min(start + Math.max(loadedRows, 1) - 1, resolvedTotal);

    const navButtonClass =
      "h-7 w-7 border-border/70 bg-transparent text-muted-foreground hover:bg-muted hover:text-foreground";

    return (
      <div className="flex flex-col gap-3 border-t border-border/60 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-muted-foreground">
          Showing{" "}
          <span className="font-medium text-foreground">
            {start.toLocaleString()}
          </span>
          –
          <span className="font-medium text-foreground">
            {end.toLocaleString()}
          </span>{" "}
          of{" "}
          <span className="font-medium text-foreground">
            {resolvedTotal.toLocaleString()}
          </span>
        </p>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
              Rows
            </span>
            <Select
              value={pageSize.toString()}
              onValueChange={(value) => {
                const nextSize = Number(value);
                if (!Number.isFinite(nextSize) || nextSize <= 0) return;
                table.setPagination((prev) => ({
                  ...prev,
                  pageIndex: 0,
                  pageSize: nextSize,
                }));
              }}
            >
              <SelectTrigger
                size="sm"
                aria-label="Rows per page"
                className="h-7 w-[64px] rounded-md border-border/70 bg-transparent px-2 py-0 text-xs font-medium shadow-none transition-all duration-200 hover:bg-muted/60 data-[size=sm]:h-7 [&_svg]:size-3.5"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {sizeOptions.map((size) => (
                  <SelectItem key={size} value={size.toString()}>
                    {size}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="icon"
              className={navButtonClass}
              onClick={() => table.setPageIndex(0)}
              disabled={!canPreviousPage}
              aria-label="First page"
            >
              <ChevronsLeft className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              className={navButtonClass}
              onClick={() => table.previousPage()}
              disabled={!canPreviousPage}
              aria-label="Previous page"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </Button>

            {/* Page number buttons */}
            <div className="flex items-center gap-1 mx-1">
              {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                let pageNum;
                if (totalPages <= 5) {
                  pageNum = i;
                } else if (currentPage <= 2) {
                  pageNum = i;
                } else if (currentPage >= totalPages - 2) {
                  pageNum = totalPages - 5 + i;
                } else {
                  pageNum = currentPage - 2 + i;
                }

                if (pageNum >= 0 && pageNum < totalPages) {
                  return (
                    <Button
                      key={pageNum}
                      variant={currentPage === pageNum ? "default" : "outline"}
                      size="icon"
                      className={cn(
                        "h-7 w-7 text-xs font-medium",
                        currentPage === pageNum
                          ? "bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600 shadow-xs"
                          : "border-border/70 bg-transparent text-muted-foreground hover:bg-muted hover:text-foreground",
                      )}
                      onClick={() => table.setPageIndex(pageNum)}
                    >
                      {pageNum + 1}
                    </Button>
                  );
                }
                return null;
              })}
            </div>

            <Button
              variant="outline"
              size="icon"
              className={navButtonClass}
              onClick={() => table.nextPage()}
              disabled={!canNextPage}
              aria-label="Next page"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              className={navButtonClass}
              onClick={() => table.setPageIndex(totalPages - 1)}
              disabled={!canNextPage}
              aria-label="Last page"
            >
              <ChevronsRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </div>
    );
  },
);

// A filter is only "active" once it has a real value. Empty chips are still
// rendered so the user can fill them in, but they don't count towards the
// active-filter badge or the reset button.
const hasFilterValue = (value) => {
  if (value === null || value === undefined) return false;
  if (typeof value === "string") return value.trim().length > 0;
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === "object") {
    return Object.values(value).some(
      (entry) => entry !== "" && entry !== null && entry !== undefined,
    );
  }
  return true;
};

// ResourceTableToolbar - Uncontrolled Input & Maximum Optimization
const ResourceTableToolbar = React.memo(
  ({
    table,
    searchColumn,
    searchPlaceholder,
    searchValue,
    bulkActionsComponent,
    filterComponents,
    isFiltered: externalIsFiltered,
    onClearFilters,
    onSearchChange,
    sortOptions,
    sortValue,
    onSortChange,
    viewMode,
    onViewModeChange,
    enableBulkActions = true,
    selectedRowCount = 0,
    autoFocusSearch = false,
    viewOptionsCustomToggles,
    density = "compact",
    onDensityChange,
    filterPresets,
    activePresetId,
    onSelectPreset,
    filterDefinitions = [],
    activeFilters = {},
    onFilterChange,
    onRemoveFilter,
    onClearAllFilters,
    advancedRules = [],
    onOpenAdvanced,
    onResetView,
  }) => {
    const [filtersOpen, setFiltersOpen] = useState(false);
    const inputRef = useRef(null);
    const searchTimeoutRef = useRef(null);
    const [hasValue, setHasValue] = useState(false);

    const filterValue =
      searchValue ?? table.getColumn(searchColumn)?.getFilterValue() ?? "";

    // Cleanup pending search debounce on unmount
    useEffect(() => {
      return () => {
        if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
      };
    }, []);

    // Sync ref with table state ONLY when the filter value actually changes (e.g. on external reset/mount)
    useEffect(() => {
      if (inputRef.current && inputRef.current.value !== filterValue) {
        inputRef.current.value = filterValue;
        setHasValue(!!filterValue);
      }
    }, [filterValue]);

    const handleClear = useCallback(() => {
      if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
      if (inputRef.current) inputRef.current.value = "";
      setHasValue(false);
      table.getColumn(searchColumn)?.setFilterValue("");
      if (onSearchChange) onSearchChange("");
      inputRef.current?.focus();
    }, [table, searchColumn, onSearchChange]);

    const columnFilters = table.getState().columnFilters;
    const activeFilterEntries = (filterDefinitions || []).filter(
      (def) =>
        def.key in activeFilters && hasFilterValue(activeFilters[def.key]),
    );
    const hasAnyFilterKey = Object.keys(activeFilters).length > 0;
    const meaningfulColumnFilters = columnFilters.filter((filter) =>
      hasFilterValue(filter.value),
    );
    const activeFilterCount =
      activeFilterEntries.length +
      (Array.isArray(advancedRules) ? advancedRules.length : 0);
    const showClearButton =
      hasValue ||
      meaningfulColumnFilters.length > 0 ||
      activeFilterEntries.length > 0 ||
      Boolean(externalIsFiltered);

    return (
      <div className="flex flex-col">
        {/* Layer 1: Preset View Tabs (Zoho & Shopify Style) */}
        {filterPresets && filterPresets.length > 0 && (
          <FilterPresetTabs
            presets={filterPresets}
            activePresetId={activePresetId}
            onSelectPreset={onSelectPreset}
          />
        )}

        {selectedRowCount > 0 && enableBulkActions && bulkActionsComponent ? (
          /* Contextual selection bar — replaces the toolbar while rows are selected */
          <div className="flex flex-wrap items-center gap-2 border-b border-emerald-100 bg-emerald-50/70 px-4 py-2 dark:border-emerald-900/40 dark:bg-emerald-950/20">
            <button
              type="button"
              onClick={() => table.resetRowSelection()}
              className="flex h-6 w-6 items-center justify-center rounded-md text-emerald-700 transition-colors hover:bg-emerald-100 dark:text-emerald-300 dark:hover:bg-emerald-900/40"
              title="Clear selection"
            >
              <X className="h-3.5 w-3.5" />
            </button>

            <span className="text-xs font-medium text-emerald-800 dark:text-emerald-300">
              {selectedRowCount} selected
            </span>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 gap-1.5 rounded-lg border-emerald-200 bg-card px-2.5 text-xs font-normal text-foreground hover:bg-emerald-50 dark:border-emerald-900/50 dark:hover:bg-emerald-950/30"
                >
                  Bulk actions
                  <ChevronDown className="h-3.5 w-3.5 opacity-60" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="start"
                className="w-52 rounded-xl p-1"
              >
                {bulkActionsComponent}
              </DropdownMenuContent>
            </DropdownMenu>

            <button
              type="button"
              onClick={() => table.resetRowSelection()}
              className="ml-auto text-xs font-medium text-emerald-700 transition-colors hover:text-emerald-900 dark:text-emerald-300 dark:hover:text-emerald-100"
            >
              Clear selection
            </button>
          </div>
        ) : (
          /* Main toolbar row */
          <div className="flex flex-wrap items-center gap-2 px-4 py-2">
            <div className="group relative w-full min-w-[200px] max-w-[360px] flex-1 rounded-lg border border-border bg-card transition-all focus-within:border-emerald-500/60 focus-within:ring-2 focus-within:ring-emerald-500/10">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground transition-colors group-focus-within:text-emerald-600 dark:group-focus-within:text-emerald-400" />
              <Input
                ref={inputRef}
                placeholder={searchPlaceholder || "Search..."}
                onChange={(e) => {
                  const val = e.target.value;
                  setHasValue(!!val);
                  if (searchTimeoutRef.current)
                    clearTimeout(searchTimeoutRef.current);
                  searchTimeoutRef.current = setTimeout(() => {
                    table.getColumn(searchColumn)?.setFilterValue(val);
                    if (onSearchChange) onSearchChange(val);
                  }, 300);
                }}
                autoFocus={autoFocusSearch}
                className="h-8 border-0 bg-transparent pl-8 pr-8 text-xs font-normal text-foreground shadow-none placeholder:text-muted-foreground focus-visible:ring-0 focus-visible:ring-offset-0"
              />
              {hasValue && (
                <button
                  type="button"
                  onClick={handleClear}
                  className="absolute right-2 top-1/2 flex h-4 w-4 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  aria-label="Clear search"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>

            <div className="ml-auto flex flex-wrap items-center gap-1.5">
              {/* Add Filter Button */}
              {filterDefinitions && filterDefinitions.length > 0 && (
                <AddFilterDropdown
                  definitions={filterDefinitions}
                  activeFilterKeys={Object.keys(activeFilters)}
                  advancedRulesCount={
                    Array.isArray(advancedRules) ? advancedRules.length : 0
                  }
                  onAddFilter={(key) => {
                    const def = filterDefinitions.find((d) => d.key === key);
                    if (def && onFilterChange) {
                      onFilterChange(
                        key,
                        def.type === "multi-select"
                          ? []
                          : def.type === "range"
                            ? { min: "", max: "" }
                            : "",
                      );
                    }
                  }}
                  onOpenAdvanced={onOpenAdvanced}
                />
              )}

              {filterComponents && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setFiltersOpen((p) => !p)}
                  className={cn(
                    "h-8 shrink-0 gap-1.5 rounded-lg border border-transparent px-2.5 text-xs font-normal transition-colors",
                    filtersOpen || activeFilterCount > 0
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800/40 dark:bg-emerald-500/10 dark:text-emerald-400 dark:hover:bg-emerald-500/20"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  Filters
                  {activeFilterCount > 0 && (
                    <span className="ml-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-emerald-600 px-1 text-[10px] font-semibold text-white">
                      {activeFilterCount}
                    </span>
                  )}
                </Button>
              )}

              {sortOptions && onSortChange && (
                <Select value={sortValue} onValueChange={onSortChange}>
                  <SelectTrigger className="h-8 w-auto shrink-0 gap-1.5 rounded-lg border-0 bg-transparent px-2.5 text-xs font-normal text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus:ring-0 focus:ring-offset-0">
                    <span className="font-normal text-muted-foreground/70">
                      Sort:
                    </span>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-border bg-card p-1 shadow-xl">
                    {sortOptions.map((opt) => (
                      <SelectItem
                        key={opt.value}
                        value={opt.value}
                        className="cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-normal"
                      >
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}

              <div className="mx-0.5 h-4 w-px shrink-0 bg-border" />

              {onViewModeChange && (
                <div className="flex shrink-0 items-center gap-0.5 rounded-lg border border-border/70 bg-muted/40 p-0.5">
                  <button
                    type="button"
                    onClick={() => onViewModeChange("list")}
                    className={cn(
                      "flex h-7 w-7 items-center justify-center rounded-md transition-all",
                      viewMode === "list"
                        ? "bg-card text-emerald-600 shadow-xs dark:text-emerald-400"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                    aria-label="List view"
                  >
                    <LayoutList className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onViewModeChange("grid")}
                    className={cn(
                      "flex h-7 w-7 items-center justify-center rounded-md transition-all",
                      viewMode === "grid"
                        ? "bg-card text-emerald-600 shadow-xs dark:text-emerald-400"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                    aria-label="Grid view"
                  >
                    <LayoutGrid className="h-4 w-4" />
                  </button>
                </div>
              )}

              <DataTableViewOptions
                table={table}
                customToggles={viewOptionsCustomToggles}
                density={density}
                onDensityChange={onDensityChange}
                onResetView={onResetView}
              />

              {showClearButton && (
                <button
                  type="button"
                  onClick={() => {
                    table.resetColumnFilters();
                    handleClear();
                    if (onClearAllFilters) onClearAllFilters();
                    if (onClearFilters) onClearFilters();
                  }}
                  title="Reset all search and filters"
                  className="flex h-7 shrink-0 items-center gap-1 rounded-md px-2 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Reset</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Layer 2: Filter Chips Bar (Shopify & Linear style) */}
        {filterDefinitions &&
          filterDefinitions.length > 0 &&
          hasAnyFilterKey && (
            <div className="flex flex-wrap items-center gap-2 border-t border-border/50 bg-muted/20 px-4 py-1.5 text-xs">
              <span className="mr-1 shrink-0 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                Filters
              </span>
              {filterDefinitions.map((def) => {
                if (!(def.key in activeFilters)) return null;

                return (
                  <div
                    key={def.key}
                    className="animate-in fade-in zoom-in-95 duration-200"
                  >
                    <FilterChip
                      definition={def}
                      value={activeFilters[def.key]}
                      onChange={(newVal) => onFilterChange?.(def.key, newVal)}
                      onRemove={() => onRemoveFilter?.(def.key)}
                    />
                  </div>
                );
              })}

              <button
                type="button"
                onClick={() => {
                  if (onClearAllFilters) onClearAllFilters();
                }}
                className="group ml-1 flex cursor-pointer items-center gap-1 text-[11px] font-medium text-muted-foreground transition-colors hover:text-rose-600"
              >
                <X className="h-3 w-3 transition-transform duration-300 group-hover:rotate-90" />
                <span>Clear all</span>
              </button>
            </div>
          )}

        {/* Legacy filterComponents fallback */}
        {filtersOpen && filterComponents && (
          <div className="flex items-center gap-3 flex-wrap px-4 pt-2 pb-3 border-t border-gray-100 dark:border-white/5 animate-in slide-in-from-top-1 fade-in duration-200">
            {filterComponents(table)}
          </div>
        )}
      </div>
    );
  },
);

import { DataActions } from "@/components/general/DataActions";

export const ResourceManagementLayout = React.memo(
  ({
    data,
    columns,
    isLoading,
    keepLayoutOnLoading = false,
    isError,
    errorMessage,
    onRetry,
    headerTitle,
    addButtonLabel = "Add New",
    onAddClick,
    onExportClick,
    showExport = true,
    exportFileName,
    exportData,
    isAdding,
    statCardsComponent,
    bulkActionsComponent,
    searchColumn = "name",
    searchPlaceholder = "Search...",
    searchValue,
    loadingSkeleton,
    filterComponents,
    extraActions,
    isFiltered,
    onClearFilters,
    onPrint,
    showPrint = false,
    onRowClick,
    rowClassName,
    pageCount,
    totalRows,
    paginationState,
    onPaginationChange,
    enablePagination = true,
    defaultPageSize = 25,
    onSearchChange,
    sortOptions,
    sortValue,
    onSortChange,
    viewMode = "list",
    onViewModeChange,
    renderGridItem,
    gridClassName,
    enableBulkActions = true,
    tableMeta,
    initialColumnVisibility = {},
    storageKey,
    autoFocusSearch = false,
    viewOptionsCustomToggles,
    tableRef,
    // Enterprise Filter System Props
    filterPresets,
    activePresetId,
    onSelectPreset,
    filterDefinitions,
    activeFilters,
    onFilterChange,
    onRemoveFilter,
    onClearAllFilters,
    advancedRules,
    matchType,
    onApplyAdvancedRules,
    containerClassName,
    contentClassName,
    children,
  }) => {
    const [advancedSheetOpen, setAdvancedSheetOpen] = useState(false);
    const [sorting, setSorting] = useState([]);
    const [columnFilters, setColumnFilters] = useState([]);
    const [rowSelection, setRowSelection] = useState({});
    const isManualPagination = Boolean(pageCount && onPaginationChange);
    const [internalPagination, setInternalPagination] = useState(() => {
      let initialPage = paginationState?.pageIndex ?? 0;
      let initialSize = paginationState?.pageSize ?? defaultPageSize ?? 25;

      if (typeof window !== "undefined") {
        try {
          const params = new URLSearchParams(window.location.search);
          const p = params.get("page");
          const s = params.get("size") || params.get("pageSize") || params.get("rows");
          if (p) {
            const parsedPage = parseInt(p, 10);
            if (!isNaN(parsedPage) && parsedPage >= 1) {
              initialPage = parsedPage - 1; // Convert 1-indexed URL to 0-indexed tanstack
            }
          }
          if (s) {
            const parsedSize = parseInt(s, 10);
            if (!isNaN(parsedSize) && parsedSize > 0) {
              initialSize = parsedSize;
            }
          }
        } catch (e) {}
      }

      return {
        pageIndex: initialPage,
        pageSize: initialSize,
      };
    });

    // Track whether the pagination update came from browser back/forward (popstate)
    const isPopStateRef = useRef(false);
    const isInitialMountRef = useRef(true);

    // Sync pagination changes to URL query parameters & push history so "Back" button works
    useEffect(() => {
      if (typeof window === "undefined" || !enablePagination || isManualPagination) return;
      if (isPopStateRef.current) {
        isPopStateRef.current = false;
        return;
      }

      try {
        const url = new URL(window.location.href);
        const currentPage1Indexed = internalPagination.pageIndex + 1;
        const currentSize = internalPagination.pageSize;

        const urlPage = url.searchParams.get("page");
        const urlSize = url.searchParams.get("size");

        let changed = false;
        if (urlPage !== String(currentPage1Indexed)) {
          url.searchParams.set("page", String(currentPage1Indexed));
          changed = true;
        }
        if (urlSize !== String(currentSize)) {
          url.searchParams.set("size", String(currentSize));
          changed = true;
        }

        if (changed) {
          const nextUrl = `${url.pathname}?${url.searchParams.toString()}${url.hash}`;
          if (isInitialMountRef.current) {
            window.history.replaceState({ pageIndex: internalPagination.pageIndex, pageSize: currentSize }, "", nextUrl);
          } else {
            // Push history entry so clicking the browser Back button steps back to the previous page
            window.history.pushState({ pageIndex: internalPagination.pageIndex, pageSize: currentSize }, "", nextUrl);
          }
        }
        isInitialMountRef.current = false;
      } catch (e) {}
    }, [internalPagination.pageIndex, internalPagination.pageSize, enablePagination, isManualPagination]);

    // Handle browser Back / Forward buttons (popstate)
    useEffect(() => {
      if (typeof window === "undefined" || !enablePagination || isManualPagination) return;

      const handlePopState = () => {
        try {
          const params = new URLSearchParams(window.location.search);
          const p = params.get("page");
          const s = params.get("size") || params.get("pageSize") || params.get("rows");

          let newPageIndex = 0;
          let newPageSize = defaultPageSize ?? 25;

          if (p) {
            const parsed = parseInt(p, 10);
            if (!isNaN(parsed) && parsed >= 1) newPageIndex = parsed - 1;
          }
          if (s) {
            const parsed = parseInt(s, 10);
            if (!isNaN(parsed) && parsed > 0) newPageSize = parsed;
          }

          isPopStateRef.current = true;
          setInternalPagination({
            pageIndex: newPageIndex,
            pageSize: newPageSize,
          });
        } catch (e) {}
      };

      window.addEventListener("popstate", handlePopState);
      return () => window.removeEventListener("popstate", handlePopState);
    }, [enablePagination, defaultPageSize, isManualPagination]);

    const sizingStorageKey = storageKey ? `${storageKey}_column_sizing` : null;
    const densityStorageKey = storageKey ? `${storageKey}_row_density` : null;

    const [persistedColumnVisibility] = useState(() => {
      if (typeof window !== "undefined" && storageKey) {
        const saved = localStorage.getItem(storageKey);
        if (saved) {
          try {
            return JSON.parse(saved);
          } catch (e) {}
        }
      }
      return initialColumnVisibility;
    });

    const [columnSizing, setColumnSizing] = useState(() => {
      if (typeof window !== "undefined" && sizingStorageKey) {
        const saved = localStorage.getItem(sizingStorageKey);
        if (saved) {
          try {
            return JSON.parse(saved);
          } catch (e) {}
        }
      }
      return {};
    });

    // Row Density state (compact | high-density | comfortable) with localStorage persistence
    const [density, setDensity] = useState(() => {
      if (typeof window !== "undefined" && densityStorageKey) {
        const saved = localStorage.getItem(densityStorageKey);
        if (
          saved &&
          ["compact", "high-density", "comfortable"].includes(saved)
        ) {
          return saved;
        }
      }
      return "compact";
    });

    const handleDensityChange = useCallback(
      (newDensity) => {
        setDensity(newDensity);
        if (typeof window !== "undefined" && densityStorageKey) {
          localStorage.setItem(densityStorageKey, newDensity);
        }
      },
      [densityStorageKey],
    );

    const pagination = isManualPagination
      ? paginationState
      : internalPagination;

    const handlePaginationChange = useCallback(
      (updater) => {
        if (isManualPagination && onPaginationChange) {
          onPaginationChange(updater);
        } else {
          setInternalPagination((prev) =>
            typeof updater === "function" ? updater(prev) : updater,
          );
        }
      },
      [isManualPagination, onPaginationChange],
    );

    // MAXIMUM TABLE OPTIMIZATION - Stable instance with column resizing support
    const table = useReactTable({
      data: useMemo(() => data || [], [data]),
      columns: useMemo(() => columns, [columns]),
      meta: tableMeta,
      pageCount: isManualPagination ? pageCount : undefined,
      manualPagination: isManualPagination,
      enableColumnResizing: true,
      columnResizeMode: "onEnd",
      getCoreRowModel: getCoreRowModel(),
      getPaginationRowModel: enablePagination
        ? getPaginationRowModel()
        : undefined,
      getSortedRowModel: getSortedRowModel(),
      getFilteredRowModel: getFilteredRowModel(),
      onSortingChange: setSorting,
      onColumnFiltersChange: setColumnFilters,
      onRowSelectionChange: setRowSelection,
      onPaginationChange: handlePaginationChange,
      onColumnSizingChange: setColumnSizing,
      state: { sorting, columnFilters, rowSelection, pagination, columnSizing },
      initialState: { columnVisibility: persistedColumnVisibility },
      getRowId: (row, index) =>
        row.id || row.uuid || row._id || index.toString(),
    });

    useEffect(() => {
      if (tableRef) {
        tableRef.current = table;
      }
    }, [table, tableRef]);

    useEffect(() => {
      if (typeof window !== "undefined" && storageKey) {
        localStorage.setItem(
          storageKey,
          JSON.stringify(table.getState().columnVisibility),
        );
      }
    }, [table.getState().columnVisibility, storageKey]);

    useEffect(() => {
      if (
        typeof window !== "undefined" &&
        sizingStorageKey &&
        Object.keys(columnSizing).length > 0
      ) {
        localStorage.setItem(sizingStorageKey, JSON.stringify(columnSizing));
      }
    }, [columnSizing, sizingStorageKey]);

    const handleResetView = useCallback(() => {
      table.resetColumnSizing();
      table.setColumnVisibility(initialColumnVisibility || {});
      if (typeof window !== "undefined") {
        if (sizingStorageKey) localStorage.removeItem(sizingStorageKey);
        if (storageKey) localStorage.removeItem(storageKey);
      }
    }, [table, initialColumnVisibility, sizingStorageKey, storageKey]);

    const renderedBulkActions = useMemo(
      () =>
        bulkActionsComponent && enableBulkActions
          ? React.cloneElement(bulkActionsComponent, { table })
          : null,
      [bulkActionsComponent, enableBulkActions, table],
    );

    const isEmpty = !data || (Array.isArray(data) && data.length === 0);

    if (isLoading && isEmpty && !keepLayoutOnLoading)
      return (
        loadingSkeleton || (
          <div className="flex h-[50vh] flex-col items-center justify-center space-y-4">
            <LoaderIcon className="h-8 w-8 animate-spin text-emerald-600" />
            <p className="text-muted-foreground">Loading...</p>
          </div>
        )
      );
    if (isError)
      return <AccessDenied errorMessage={errorMessage} onRetry={onRetry} />;

    return (
      <div className={cn("min-h-screen bg-background px-4 py-2.5 md:px-6 md:py-3.5 w-full", containerClassName)}>
        <div className={cn("flex flex-col w-full max-w-full mx-auto", statCardsComponent ? "gap-6" : "gap-2.5", contentClassName)}>
          {(headerTitle || extraActions || (showExport && (onExportClick || data)) || onAddClick) && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              {headerTitle}
              <div className="flex flex-wrap items-center justify-end gap-2 w-full sm:w-auto">
                {extraActions}
                {showExport && (onExportClick || data) && (
                  <div id="inventory-export" className="shrink-0">
                    {onExportClick ? (
                      <Button
                        variant="outline"
                        className="gap-2 border-gray-200 hover:border-emerald-200 hover:bg-emerald-50"
                        onClick={onExportClick}
                      >
                        <Download className="h-4 w-4" /> Export
                      </Button>
                    ) : (
                      <DataActions
                        data={exportData || data}
                        table={exportData ? null : table}
                        fileName={exportFileName}
                        onPrint={onPrint}
                        showPrint={showPrint}
                      />
                    )}
                  </div>
                )}
                {onAddClick && (
                  <Button
                    onClick={onAddClick}
                    disabled={isAdding}
                    className="gap-2 bg-emerald-600 hover:bg-emerald-700"
                  >
                    {isAdding ? (
                      <LoaderIcon className="h-4 w-4 animate-spin" />
                    ) : (
                      <PlusCircle className="h-4 w-4" />
                    )}{" "}
                    {addButtonLabel}
                  </Button>
                )}
              </div>
            </div>
          )}

          {statCardsComponent && (
            <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
              {statCardsComponent}
            </div>
          )}

          <Card className="w-full overflow-hidden rounded-xl border border-border/70 bg-card shadow-xs py-0 gap-0">
            <CardContent className="p-0">
              <div className="border-b border-border/60 bg-card">
                <ResourceTableToolbar
                  table={table}
                  searchColumn={searchColumn}
                  searchPlaceholder={searchPlaceholder}
                  searchValue={searchValue}
                  bulkActionsComponent={renderedBulkActions}
                  filterComponents={filterComponents}
                  isFiltered={isFiltered}
                  onClearFilters={onClearFilters}
                  onSearchChange={onSearchChange}
                  sortOptions={sortOptions}
                  sortValue={sortValue}
                  onSortChange={onSortChange}
                  viewMode={viewMode}
                  onViewModeChange={onViewModeChange}
                  enableBulkActions={enableBulkActions}
                  selectedRowCount={
                    table.getFilteredSelectedRowModel().rows.length
                  }
                  columnVisibility={table.getState().columnVisibility}
                  autoFocusSearch={autoFocusSearch}
                  viewOptionsCustomToggles={viewOptionsCustomToggles}
                  density={density}
                  onDensityChange={handleDensityChange}
                  filterPresets={filterPresets}
                  activePresetId={activePresetId}
                  onSelectPreset={onSelectPreset}
                  filterDefinitions={filterDefinitions}
                  activeFilters={activeFilters}
                  onFilterChange={onFilterChange}
                  onRemoveFilter={onRemoveFilter}
                  onClearAllFilters={onClearAllFilters}
                  advancedRules={advancedRules}
                  onResetView={handleResetView}
                  onOpenAdvanced={
                    onApplyAdvancedRules
                      ? () => setAdvancedSheetOpen(true)
                      : undefined
                  }
                />
              </div>
              <div
                className={cn(
                  "transition-all duration-300",
                  viewMode === "grid" && "bg-gray-50/30 dark:bg-slate-950/20",
                )}
              >
                {viewMode === "grid" && renderGridItem ? (
                  <DataGrid
                    table={table}
                    renderGridItem={renderGridItem}
                    isLoading={isLoading}
                    gridClassName={gridClassName}
                  />
                ) : (
                  <DataTable
                    table={table}
                    columns={columns}
                    isLoading={isLoading}
                    onRowClick={onRowClick}
                    rowClassName={rowClassName}
                    density={density}
                    bordered={false}
                  />
                )}
              </div>
              {enablePagination && (
                <PaginationControls
                  table={table}
                  paginationState={isManualPagination ? pagination : undefined}
                  pageCount={isManualPagination ? pageCount : undefined}
                  totalRows={totalRows}
                  currentPageIndex={table.getState().pagination.pageIndex}
                  currentPageSize={table.getState().pagination.pageSize}
                />
              )}
            </CardContent>
          </Card>
          {children}

          {/* Zoho-style Advanced Criteria Builder Sheet */}
          {filterDefinitions &&
            filterDefinitions.length > 0 &&
            onApplyAdvancedRules && (
              <AdvancedFilterSheet
                open={advancedSheetOpen}
                onOpenChange={setAdvancedSheetOpen}
                definitions={filterDefinitions}
                rules={advancedRules}
                matchType={matchType}
                onApplyRules={onApplyAdvancedRules}
              />
            )}
        </div>
      </div>
    );
  },
);
