"use client";

import {
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table";
import {
  ArrowRight,
  ArrowUpDown,
  Building2,
  CalendarDays,
  Check,
  ExternalLink,
  Kanban,
  MoreHorizontal,
  Trash2,
  User,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { DataTable } from "@/components/general/data-table";
import { DataTableViewOptions } from "@/components/general/data-table-view-options";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

function fmtDate(dateStr) {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function SortableHeader({ column, label }) {
  return (
    <button
      type="button"
      onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
      className="inline-flex items-center gap-1 uppercase tracking-wide text-[11px] font-semibold text-muted-foreground hover:text-foreground transition-colors whitespace-nowrap"
    >
      {label}
      <ArrowUpDown className="w-3 h-3 opacity-60" />
    </button>
  );
}

export default function DealsListView({
  ALL_DEALS = [],
  onMoveDeal,
  onDeleteDeal,
  onBulkDeleteDeals,
  onCrossMove,
  stages = [],
}) {
  const router = useRouter();
  const [sorting, setSorting] = useState([]);
  const [rowSelection, setRowSelection] = useState({});
  const [columnVisibility, setColumnVisibility] = useState({});
  const [columnSizing, setColumnSizing] = useState({});
  const [density, setDensity] = useState("compact");

  const stageNames = useMemo(() => {
    if (Array.isArray(stages) && stages.length > 0) {
      return stages.map((s) => s.name);
    }
    return [...new Set(ALL_DEALS.map((d) => d.stage).filter(Boolean))];
  }, [stages, ALL_DEALS]);

  const columns = useMemo(
    () => [
      {
        id: "select",
        size: 42,
        minSize: 42,
        maxSize: 42,
        enableSorting: false,
        enableHiding: false,
        enableResizing: false,
        header: ({ table }) => (
          <Checkbox
            checked={
              table.getIsAllPageRowsSelected() ||
              (table.getIsSomePageRowsSelected() && "indeterminate")
            }
            onCheckedChange={(value) =>
              table.toggleAllPageRowsSelected(!!value)
            }
            aria-label="Select all deals"
          />
        ),
        cell: ({ row }) => (
          <div className="flex items-center justify-center">
            <Checkbox
              checked={row.getIsSelected()}
              onCheckedChange={(value) => row.toggleSelected(!!value)}
              aria-label={`Select ${row.original.title}`}
            />
          </div>
        ),
      },
      {
        id: "name", // triggers pinned-left styling in ERP DataTable
        accessorKey: "title",
        size: 240,
        minSize: 160,
        enableHiding: false,
        header: ({ column }) => (
          <SortableHeader column={column} label="Title" />
        ),
        cell: ({ row }) => {
          const deal = row.original;
          return (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                router.push(`/crm/deals/${deal.id}`);
              }}
              className="text-[13px] font-semibold text-[#248259] dark:text-emerald-400 hover:underline truncate max-w-full text-left block"
              title={deal.title}
            >
              {deal.title}
            </button>
          );
        },
      },
      {
        accessorKey: "stage",
        size: 160,
        minSize: 120,
        header: ({ column }) => (
          <SortableHeader column={column} label="Stage" />
        ),
        cell: ({ row }) => {
          const stage = row.original.stage;
          return (
            <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 px-2 py-0.5 rounded-full whitespace-nowrap">
              <Kanban className="w-3 h-3 text-slate-400" />
              {stage || "—"}
            </span>
          );
        },
      },
      {
        accessorKey: "value",
        size: 140,
        minSize: 110,
        header: ({ column }) => (
          <SortableHeader column={column} label="Value" />
        ),
        cell: ({ row }) => {
          const deal = row.original;
          return (
            <span className="text-[13px] font-semibold text-slate-900 dark:text-slate-100 tabular-nums whitespace-nowrap">
              {deal.currency || "LKR"}{" "}
              {(Number(deal.value) || 0).toLocaleString()}
            </span>
          );
        },
      },
      {
        accessorKey: "company",
        size: 190,
        minSize: 130,
        header: ({ column }) => (
          <SortableHeader column={column} label="Organization" />
        ),
        cell: ({ row }) => {
          const company = row.original.company;
          return company ? (
            <span className="inline-flex items-center gap-1.5 text-[12.5px] text-slate-700 dark:text-slate-300 truncate max-w-full">
              <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="truncate">{company}</span>
            </span>
          ) : (
            <span className="text-[12.5px] text-muted-foreground">—</span>
          );
        },
      },
      {
        accessorKey: "contact",
        size: 180,
        minSize: 130,
        header: ({ column }) => (
          <SortableHeader column={column} label="Contact person" />
        ),
        cell: ({ row }) => {
          const contact = row.original.contact;
          return contact ? (
            <span className="inline-flex items-center gap-1.5 text-[12.5px] text-slate-700 dark:text-slate-300 truncate max-w-full">
              <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="truncate">{contact}</span>
            </span>
          ) : (
            <span className="text-[12.5px] text-muted-foreground">—</span>
          );
        },
      },
      {
        accessorKey: "closeDate",
        size: 155,
        minSize: 120,
        header: ({ column }) => (
          <SortableHeader column={column} label="Expected close" />
        ),
        cell: ({ row }) => (
          <span className="text-[12.5px] text-slate-600 dark:text-slate-400 whitespace-nowrap">
            {fmtDate(row.original.closeDate)}
          </span>
        ),
      },
      {
        accessorKey: "nextActivity",
        size: 165,
        minSize: 130,
        header: ({ column }) => (
          <SortableHeader column={column} label="Next activity" />
        ),
        cell: ({ row }) => {
          const val = row.original.nextActivity;
          return val ? (
            <span className="inline-flex items-center gap-1.5 text-[12.5px] text-slate-600 dark:text-slate-400 whitespace-nowrap">
              <CalendarDays className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              {fmtDate(val)}
            </span>
          ) : (
            <span className="text-[12.5px] text-muted-foreground">—</span>
          );
        },
      },
      {
        id: "actions",
        size: 56,
        minSize: 56,
        maxSize: 56,
        enableSorting: false,
        enableHiding: false,
        enableResizing: false,
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) => {
          const deal = row.original;
          return (
            <div className="flex items-center justify-center">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                    aria-label={`Actions for ${deal.title}`}
                  >
                    <MoreHorizontal className="w-4 h-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  <DropdownMenuItem
                    onClick={() => router.push(`/crm/deals/${deal.id}`)}
                    className="gap-2 text-[12.5px]"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
                    View deal
                  </DropdownMenuItem>

                  {stageNames.length > 0 && (
                    <DropdownMenuSub>
                      <DropdownMenuSubTrigger className="gap-2 text-[12.5px]">
                        <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                        Move to stage
                      </DropdownMenuSubTrigger>
                      <DropdownMenuSubContent className="w-44">
                        {stageNames.map((stageName) => {
                          const isCurrent = stageName === deal.stage;
                          return (
                            <DropdownMenuItem
                              key={stageName}
                              disabled={isCurrent}
                              onClick={() => onMoveDeal?.(deal.id, stageName)}
                              className="justify-between text-[12.5px]"
                            >
                              <span className="truncate">{stageName}</span>
                              {isCurrent && (
                                <Check className="w-3.5 h-3.5 text-[#248259] shrink-0" />
                              )}
                            </DropdownMenuItem>
                          );
                        })}
                      </DropdownMenuSubContent>
                    </DropdownMenuSub>
                  )}

                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => onCrossMove?.(deal)}
                    className="gap-2 text-[12.5px]"
                  >
                    <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                    Move to pipeline
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => {
                      if (
                        !window.confirm(
                          `Move "${deal.title}" to the recycle bin? You can restore it anytime.`,
                        )
                      ) {
                        return;
                      }
                      onDeleteDeal?.(deal.id);
                    }}
                    className="gap-2 text-[12.5px] text-red-600 focus:text-red-600 dark:text-red-400 dark:focus:text-red-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete deal
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          );
        },
      },
    ],
    [router, stageNames, onMoveDeal, onCrossMove, onDeleteDeal],
  );

  const table = useReactTable({
    data: ALL_DEALS,
    columns,
    state: {
      sorting,
      rowSelection,
      columnVisibility,
      columnSizing,
    },
    getRowId: (row) => String(row.id),
    enableRowSelection: true,
    enableColumnResizing: true,
    columnResizeMode: "onChange",
    onSortingChange: setSorting,
    onRowSelectionChange: setRowSelection,
    onColumnVisibilityChange: setColumnVisibility,
    onColumnSizingChange: setColumnSizing,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: {
      pagination: {
        pageSize: 20,
      },
    },
  });

  const selectedIds = table
    .getFilteredSelectedRowModel()
    .rows.map((r) => r.original.id);

  const totalValue = useMemo(
    () => ALL_DEALS.reduce((sum, d) => sum + (Number(d.value) || 0), 0),
    [ALL_DEALS],
  );

  const handleBulkDelete = () => {
    if (!selectedIds.length) return;
    if (
      !window.confirm(
        `Move ${selectedIds.length} selected deal(s) to the recycle bin? You can restore them anytime.`,
      )
    ) {
      return;
    }
    if (onBulkDeleteDeals) {
      onBulkDeleteDeals(selectedIds);
    } else {
      selectedIds.forEach((id) => {
        onDeleteDeal?.(id);
      });
    }
    setRowSelection({});
  };

  return (
    <div className="flex-1 flex flex-col overflow-hidden px-6 pb-5 pt-1 gap-3">
      {/* Toolbar: summary + bulk actions + view options */}
      <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-3 text-[12.5px] font-medium text-muted-foreground">
          <span>
            <span className="font-semibold text-foreground">
              {ALL_DEALS.length}
            </span>{" "}
            {ALL_DEALS.length === 1 ? "deal" : "deals"}
          </span>
          <span className="h-3.5 w-px bg-border" />
          <span>
            Total:{" "}
            <span className="font-semibold text-foreground tabular-nums">
              LKR {totalValue.toLocaleString()}
            </span>
          </span>

          {selectedIds.length > 0 && (
            <>
              <span className="h-3.5 w-px bg-border" />
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setRowSelection({})}
                  className="h-7 px-2.5 text-[11.5px]"
                >
                  Clear ({selectedIds.length})
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleBulkDelete}
                  className="h-7 px-2.5 text-[11.5px] text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/30 border-red-200 dark:border-red-900/50"
                >
                  <Trash2 className="w-3 h-3 mr-1" />
                  Delete selected
                </Button>
              </div>
            </>
          )}
        </div>

        <DataTableViewOptions
          table={table}
          density={density}
          onDensityChange={setDensity}
          onResetView={() => {
            setColumnVisibility({});
            setColumnSizing({});
            setSorting([]);
            setDensity("compact");
          }}
        />
      </div>

      {/* Reusable ERP DataTable */}
      <div className="flex-1 min-h-0">
        <DataTable
          table={table}
          columns={columns}
          emptyMessage="No deals match your filters."
          onRowClick={(deal) => router.push(`/crm/deals/${deal.id}`)}
          showPagination={true}
          maxHeight="max-h-[calc(100vh-280px)]"
          density={density}
        />
      </div>
    </div>
  );
}
