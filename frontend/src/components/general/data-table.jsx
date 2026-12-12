"use client";

import React from "react";
import { flexRender } from "@tanstack/react-table";
import {
  Table as UITable,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

// --- Enhanced Pagination Component ---
export const DataTablePagination = ({
  table,
  showPageNumbers = true,
  pageSizeOptions = [10, 20, 30, 40, 50],
}) => {
  const totalRows = table.getFilteredRowModel().rows.length;
  const selectedRows = table.getFilteredSelectedRowModel().rows.length;
  const currentPage = table.getState().pagination.pageIndex + 1;
  const totalPages = table.getPageCount();
  const canPreviousPage = table.getCanPreviousPage();
  const canNextPage = table.getCanNextPage();

  if (totalPages <= 1 && totalRows === 0) return null;

  // Generate page numbers to display
  const getPageNumbers = () => {
    const pages = [];
    const maxVisible = 5;

    if (totalPages <= maxVisible) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      if (currentPage <= 3) {
        for (let i = 1; i <= 4; i++) pages.push(i);
        pages.push("...");
        pages.push(totalPages);
      } else if (currentPage >= totalPages - 2) {
        pages.push(1);
        pages.push("...");
        for (let i = totalPages - 3; i <= totalPages; i++) pages.push(i);
      } else {
        pages.push(1);
        pages.push("...");
        for (let i = currentPage - 1; i <= currentPage + 1; i++) pages.push(i);
        pages.push("...");
        pages.push(totalPages);
      }
    }
    return pages;
  };

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between px-4 py-3 gap-3 border-t border-gray-100 dark:border-border/50 bg-gray-50/30 dark:bg-muted/10">
      <div className="text-xs text-muted-foreground">
        {selectedRows > 0 ? (
          <span>
            <span className="font-semibold text-emerald-600">
              {selectedRows}
            </span>{" "}
            of <span className="font-semibold">{totalRows}</span> row(s)
            selected
          </span>
        ) : (
          <span className="text-muted-foreground">
            {totalRows} total row(s)
          </span>
        )}
      </div>

      <div className="flex items-center gap-4 flex-wrap justify-center">
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground hidden sm:inline">
            Rows
          </span>
          <Select
            value={`${table.getState().pagination.pageSize}`}
            onValueChange={(value) => {
              table.setPageSize(Number(value));
            }}
          >
            <SelectTrigger className="h-8 w-[70px] border-gray-200 dark:border-border/50 focus:ring-emerald-500/20 dark:bg-transparent">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {pageSizeOptions.map((pageSize) => (
                <SelectItem key={pageSize} value={`${pageSize}`}>
                  {pageSize}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {showPageNumbers && (
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8 border-gray-200 dark:border-border/50 hover:border-emerald-200 dark:hover:border-emerald-500/30 hover:bg-emerald-50 dark:hover:bg-emerald-500/10 dark:bg-transparent"
              onClick={() => table.setPageIndex(0)}
              disabled={!canPreviousPage}
            >
              <ChevronsLeft className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8 border-gray-200 dark:border-border/50 hover:border-emerald-200 dark:hover:border-emerald-500/30 hover:bg-emerald-50 dark:hover:bg-emerald-500/10 dark:bg-transparent"
              onClick={() => table.previousPage()}
              disabled={!canPreviousPage}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>

            {getPageNumbers().map((pageNum, idx) =>
              pageNum === "..." ? (
                <span
                  key={`dots-${idx}`}
                  className="px-2 text-muted-foreground"
                >
                  ...
                </span>
              ) : (
                <Button
                  key={pageNum}
                  variant={currentPage === pageNum ? "default" : "outline"}
                  size="icon"
                  className={cn(
                    "h-8 w-8",
                    currentPage === pageNum
                      ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                      : "border-gray-200 dark:border-border/50 hover:border-emerald-200 dark:hover:border-emerald-500/30 hover:bg-emerald-50 dark:hover:bg-emerald-500/10 dark:bg-transparent",
                  )}
                  onClick={() => table.setPageIndex(pageNum - 1)}
                >
                  {pageNum}
                </Button>
              ),
            )}

            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8 border-gray-200 dark:border-border/50 hover:border-emerald-200 dark:hover:border-emerald-500/30 hover:bg-emerald-50 dark:hover:bg-emerald-500/10 dark:bg-transparent"
              onClick={() => table.nextPage()}
              disabled={!canNextPage}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8 border-gray-200 dark:border-border/50 hover:border-emerald-200 dark:hover:border-emerald-500/30 hover:bg-emerald-50 dark:hover:bg-emerald-500/10 dark:bg-transparent"
              onClick={() => table.setPageIndex(totalPages - 1)}
              disabled={!canNextPage}
            >
              <ChevronsRight className="h-4 w-4" />
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};

// --- Loading Skeleton ---
const TableSkeleton = ({ columns, rows = 5 }) => (
  <>
    {Array.from({ length: rows }).map((_, i) => (
      <TableRow key={i} className="border-b border-gray-100">
        {columns.map((col, j) => (
          <TableCell
            key={j}
            className="py-4 px-4 border-b border-gray-100 dark:border-border/50"
          >
            <div className="h-4 w-full bg-gray-100 dark:bg-muted animate-pulse rounded" />
          </TableCell>
        ))}
      </TableRow>
    ))}
  </>
);

// --- Empty State ---
const EmptyState = ({ columns, message = "No results found." }) => (
  <TableRow className="hover:bg-transparent">
    <TableCell
      colSpan={columns?.length || 1}
      className="h-[260px] text-center p-0 align-middle whitespace-normal"
    >
      <div className="flex flex-col items-center justify-center w-full h-full min-h-[240px] px-4 py-6 select-none text-center">
        {/* Modern Vector SVG Illustration */}
        <div className="relative mb-3 flex items-center justify-center">
          {/* SVG Canvas */}
          <svg
            className="w-24 h-24 relative z-10 drop-shadow-md"
            viewBox="0 0 160 160"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            {/* Background Dotted Circle */}
            <circle
              cx="80"
              cy="80"
              r="62"
              className="fill-slate-100/60 dark:fill-slate-800/30 stroke-slate-200 dark:stroke-slate-700/60"
              strokeWidth="1.5"
              strokeDasharray="4 4"
            />

            {/* Back Document Card */}
            <rect
              x="42"
              y="45"
              width="58"
              height="74"
              rx="8"
              className="fill-slate-200/90 dark:fill-slate-800 stroke-slate-300 dark:stroke-slate-700"
              strokeWidth="1.5"
              transform="rotate(-7 42 45)"
            />
            {/* Front Document Card */}
            <rect
              x="52"
              y="38"
              width="62"
              height="78"
              rx="9"
              className="fill-white dark:fill-slate-900 stroke-slate-200 dark:stroke-slate-700/80"
              strokeWidth="1.5"
            />

            {/* Document Header Accent */}
            <rect
              x="64"
              y="52"
              width="26"
              height="4"
              rx="2"
              className="fill-indigo-500/80 dark:fill-indigo-400"
            />

            {/* Skeleton lines on document */}
            <rect
              x="64"
              y="64"
              width="38"
              height="3"
              rx="1.5"
              className="fill-slate-200 dark:fill-slate-800"
            />
            <rect
              x="64"
              y="73"
              width="30"
              height="3"
              rx="1.5"
              className="fill-slate-200 dark:fill-slate-800"
            />
            <rect
              x="64"
              y="82"
              width="34"
              height="3"
              rx="1.5"
              className="fill-slate-200 dark:fill-slate-800"
            />

            {/* Magnifying Glass Lens */}
            <circle
              cx="98"
              cy="98"
              r="20"
              className="fill-white/95 dark:fill-slate-900/95 stroke-indigo-500 dark:stroke-indigo-400"
              strokeWidth="3"
            />
            {/* Magnifying Glass Inner Reflection */}
            <path
              d="M90 92 A12 12 0 0 1 104 90"
              className="stroke-indigo-300 dark:stroke-indigo-500/60"
              strokeWidth="2"
              strokeLinecap="round"
            />
            {/* Handle */}
            <path
              d="M112 112L126 126"
              className="stroke-indigo-600 dark:stroke-indigo-400"
              strokeWidth="4"
              strokeLinecap="round"
            />

            {/* Sparkles / Floating Details */}
            <circle cx="34" cy="58" r="2.5" className="fill-indigo-400/80" />
            <circle cx="132" cy="48" r="3" className="fill-emerald-400/80" />
            <path
              d="M124 74L126 78L130 80L126 82L124 86L122 82L118 80L122 78Z"
              className="fill-amber-400/80"
            />
          </svg>
        </div>

        {/* Text Details */}
        <div className="space-y-1.5 max-w-sm text-center">
          <h3 className="text-base font-semibold text-foreground tracking-tight text-center">
            {message}
          </h3>
          <p className="text-xs text-muted-foreground/80 leading-relaxed  mx-auto text-center">
            No matching records were found. Try refining your search terms or
            clearing active filters.
          </p>
        </div>
      </div>
    </TableCell>
  </TableRow>
);

// --- Table Row (Optimized with React.memo & Custom Equality Check) ---
const areRowPropsEqual = (prevProps, nextProps) => {
  // 1. Identity & Data reference check
  if (prevProps.row.id !== nextProps.row.id) return false;
  if (prevProps.row.original !== nextProps.row.original) return false;

  // 2. Selection state check
  if (prevProps.isSelected !== nextProps.isSelected) return false;

  // 3. Layout, click handler & density styling
  if (prevProps.density !== nextProps.density) return false;
  if (prevProps.onRowClick !== nextProps.onRowClick) return false;
  if (prevProps.rowClassName !== nextProps.rowClassName) return false;

  // 4. Columns reference check (if parent columns definition re-renders e.g. state change in closures)
  if (prevProps.columns !== nextProps.columns) return false;

  // 5. Column layout state (visibility, sizing, order) — row.getVisibleCells() reads live
  // table state, so comparing prevProps.row vs nextProps.row alone misses visibility/sizing changes.
  if (prevProps.columnVisibility !== nextProps.columnVisibility) return false;
  if (prevProps.columnSizing !== nextProps.columnSizing) return false;
  if (prevProps.columnOrder !== nextProps.columnOrder) return false;

  return true;
};

const DataTableRow = React.memo(function DataTableRow({
  row,
  columns,
  isSelected,
  onRowClick,
  rowClassName,
  density = "compact",
}) {
  const selected = isSelected ?? row.getIsSelected();
  const visibleCells = row.getVisibleCells();

  // Compute sticky offsets for left-pinned columns
  let currentLeftOffset = 0;
  const leftOffsets = {};
  for (const cell of visibleCells) {
    if (cell.column.id === "select" || cell.column.id === "name") {
      leftOffsets[cell.column.id] = currentLeftOffset;
      currentLeftOffset += cell.column.getSize();
    }
  }

  // Row density padding classes
  const densityCellPadding =
    density === "high-density"
      ? "py-1 px-2.5 text-[11px]"
      : density === "comfortable"
        ? "py-3 px-3.5 text-xs"
        : "py-2 px-3 text-xs"; // compact (Zoho CRM default 40px)

  return (
    <TableRow
      data-state={selected && "selected"}
      className={cn(
        "border-b border-border/60 transition-colors group/row hover:bg-[#f7f8fa] dark:hover:bg-[#1f2126]",
        selected &&
          "bg-[#f0fdf4] hover:bg-[#e8fbf0] dark:bg-[#12201c] dark:hover:bg-[#16261f]",
        onRowClick && "cursor-pointer",
        typeof rowClassName === "function" ? rowClassName(row) : rowClassName,
      )}
      onClick={() => onRowClick?.(row.original)}
    >
      {visibleCells.map((cell) => {
        const colWidth = cell.column.getSize();
        const colId = cell.column.id;

        const isPinnedLeft = colId === "select" || colId === "name";
        const isPinnedRight =
          colId === "actions" || colId === "action" || colId === "confirmation";
        const isSelectCol = colId === "select";
        const isLastLeftPinned = colId === "name";

        return (
          <TableCell
            key={cell.id}
            className={cn(
              "overflow-hidden font-normal text-foreground",
              isSelectCol ? "p-0 text-center" : densityCellPadding,
              isPinnedLeft &&
                "sticky z-[2] bg-card group-hover/row:bg-[#f7f8fa] dark:group-hover/row:bg-[#1f2126]",
              selected &&
                isPinnedLeft &&
                "bg-[#f0fdf4] group-hover/row:bg-[#e8fbf0] dark:bg-[#12201c] dark:group-hover/row:bg-[#16261f]",
              isPinnedRight &&
                "sticky right-0 z-[2] bg-card shadow-[-6px_0_8px_-6px_rgba(0,0,0,0.12)] group-hover/row:bg-[#f7f8fa] dark:shadow-[-6px_0_8px_-6px_rgba(0,0,0,0.5)] dark:group-hover/row:bg-[#1f2126]",
              selected &&
                isPinnedRight &&
                "bg-[#f0fdf4] group-hover/row:bg-[#e8fbf0] dark:bg-[#12201c] dark:group-hover/row:bg-[#16261f]",
              isLastLeftPinned &&
                "border-r border-border/60 shadow-[6px_0_8px_-6px_rgba(0,0,0,0.12)] dark:shadow-[6px_0_8px_-6px_rgba(0,0,0,0.5)]",
            )}
            style={{
              position: isPinnedLeft || isPinnedRight ? "sticky" : undefined,
              right: isPinnedRight ? 0 : undefined,
              width: colWidth ? `${colWidth}px` : undefined,
              minWidth: cell.column.columnDef.minSize
                ? `${cell.column.columnDef.minSize}px`
                : undefined,
              maxWidth: cell.column.columnDef.maxSize
                ? `${cell.column.columnDef.maxSize}px`
                : undefined,
              left: isPinnedLeft ? `${leftOffsets[colId] ?? 0}px` : undefined,
            }}
            onClick={(e) => {
              if (
                ["select", "action", "actions", "confirmation"].includes(
                  cell.column.id,
                )
              ) {
                e.stopPropagation();
              }
            }}
          >
            {flexRender(cell.column.columnDef.cell, cell.getContext())}
          </TableCell>
        );
      })}
    </TableRow>
  );
}, areRowPropsEqual);
DataTableRow.displayName = "DataTableRow";

// --- Main Data Table Component ---
export function DataTable({
  table,
  columns,
  isLoading = false,
  emptyMessage = "No results found.",
  onRowClick,
  rowClassName,
  showPagination = false,
  maxHeight = "max-h-[calc(100vh-360px)]",
  density = "compact",
  bordered = true,
}) {
  const rows = table?.getRowModel().rows ?? [];
  const headerGroups = table?.getHeaderGroups() ?? [];
  const tableState = table?.getState();
  const columnVisibility = tableState?.columnVisibility;
  const columnSizing = tableState?.columnSizing;
  const columnOrder = tableState?.columnOrder;

  const densityHeaderHeight =
    density === "high-density"
      ? "h-7 text-[11px]"
      : density === "comfortable"
        ? "h-10 text-xs"
        : "h-8 text-xs"; // compact

  return (
    <div className="relative w-full max-w-full">
      <div
        className={cn(
          "relative overflow-auto bg-card scrollbar scrollbar-thumb-gray-300 dark:scrollbar-thumb-slate-700 data-table-scrollbar",
          bordered
            ? "rounded-lg border border-border shadow-xs"
            : "rounded-none border-0",
          maxHeight,
        )}
      >
        <UITable
          wrapperClassName="overflow-visible"
          className="table-fixed min-w-full w-full"
          style={{
            minWidth: table?.getCenterTotalSize?.()
              ? `${table.getCenterTotalSize()}px`
              : "100%",
          }}
        >
          <TableHeader className="bg-[#fafafa] dark:bg-[#17181b] sticky top-0 z-20 border-b border-border">
            {headerGroups.map((headerGroup) => {
              let currentHeaderLeftOffset = 0;
              const headerLeftOffsets = {};
              for (const header of headerGroup.headers) {
                if (
                  header.column.id === "select" ||
                  header.column.id === "name"
                ) {
                  headerLeftOffsets[header.column.id] = currentHeaderLeftOffset;
                  currentHeaderLeftOffset += header.getSize();
                }
              }

              return (
                <TableRow
                  key={headerGroup.id}
                  className="border-b border-border/70 hover:bg-transparent"
                >
                  {headerGroup.headers.map((header) => {
                    const isResizing = header.column.getIsResizing();
                    const canResize = header.column.getCanResize();
                    const colWidth = header.getSize();
                    const colId = header.column.id;

                    const isPinnedLeft = colId === "select" || colId === "name";
                    const isPinnedRight =
                      colId === "actions" ||
                      colId === "action" ||
                      colId === "confirmation";
                    const isLastLeftPinned = colId === "name";

                    const isSelectCol = colId === "select";

                    return (
                      <TableHead
                        key={header.id}
                        className={cn(
                          "relative select-none text-[11px] font-medium uppercase tracking-wide text-muted-foreground group/th",
                          isSelectCol ? "p-0" : "px-3",
                          densityHeaderHeight,
                          isPinnedLeft &&
                            "sticky z-30 bg-[#fafafa] dark:bg-[#17181b]",
                          isPinnedRight &&
                            "sticky right-0 z-30 bg-[#fafafa] dark:bg-[#17181b] shadow-[-6px_0_8px_-6px_rgba(0,0,0,0.12)] dark:shadow-[-6px_0_8px_-6px_rgba(0,0,0,0.5)]",
                          isLastLeftPinned &&
                            "border-r border-border/70 shadow-[6px_0_8px_-6px_rgba(0,0,0,0.12)] dark:shadow-[6px_0_8px_-6px_rgba(0,0,0,0.5)]",
                        )}
                        style={{
                          position:
                            isPinnedLeft || isPinnedRight
                              ? "sticky"
                              : undefined,
                          right: isPinnedRight ? 0 : undefined,
                          width: colWidth ? `${colWidth}px` : undefined,
                          minWidth: header.column.columnDef.minSize
                            ? `${header.column.columnDef.minSize}px`
                            : undefined,
                          maxWidth: header.column.columnDef.maxSize
                            ? `${header.column.columnDef.maxSize}px`
                            : undefined,
                          left: isPinnedLeft
                            ? `${headerLeftOffsets[colId] ?? 0}px`
                            : undefined,
                        }}
                      >
                        <div
                          className={cn(
                            "flex items-center h-full w-full overflow-hidden",
                            isSelectCol ? "justify-center" : "justify-between",
                          )}
                        >
                          {header.isPlaceholder
                            ? null
                            : flexRender(
                                header.column.columnDef.header,
                                header.getContext(),
                              )}
                        </div>

                        {/* Industrial Click-and-Drag Column Resizer */}
                        {canResize && (
                          <div
                            onMouseDown={header.getResizeHandler()}
                            onTouchStart={header.getResizeHandler()}
                            onClick={(e) => e.stopPropagation()}
                            style={{
                              transform:
                                isResizing &&
                                table.options.columnResizeMode === "onEnd"
                                  ? `translateX(${table.getState().columnSizingInfo.deltaOffset ?? 0}px)`
                                  : undefined,
                            }}
                            className={cn(
                              "absolute right-0 top-0 h-full w-2.5 cursor-col-resize select-none touch-none flex items-center justify-center transition-colors group-hover/th:opacity-100",
                              isResizing
                                ? "bg-emerald-500 w-1 opacity-100 z-40"
                                : "opacity-0 hover:bg-emerald-500/20",
                            )}
                            title="Drag to resize column"
                          >
                            {/* Subtle vertical divider pin */}
                            <div
                              className={cn(
                                "w-[2px] h-4 rounded-full transition-colors",
                                isResizing
                                  ? "bg-white"
                                  : "bg-[#c9cccf] dark:bg-[#4b5563] group-hover/th:bg-emerald-500",
                              )}
                            />
                          </div>
                        )}
                      </TableHead>
                    );
                  })}
                </TableRow>
              );
            })}
          </TableHeader>

          <TableBody>
            {isLoading ? (
              <TableSkeleton columns={columns} />
            ) : rows.length ? (
              rows.map((row) => (
                <DataTableRow
                  key={row.id}
                  row={row}
                  columns={columns}
                  isSelected={row.getIsSelected()}
                  onRowClick={onRowClick}
                  rowClassName={rowClassName}
                  density={density}
                  columnVisibility={columnVisibility}
                  columnSizing={columnSizing}
                  columnOrder={columnOrder}
                />
              ))
            ) : (
              <EmptyState columns={columns} message={emptyMessage} />
            )}
          </TableBody>
        </UITable>
      </div>

      {showPagination && <DataTablePagination table={table} />}
    </div>
  );
}
