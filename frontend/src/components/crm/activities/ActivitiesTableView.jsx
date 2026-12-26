"use client";

import {
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table";
import {
  ArrowUpDown,
  Briefcase,
  Building2,
  CalendarDays,
  Check,
  CheckCircle2,
  Circle,
  Clock,
  ExternalLink,
  MoreHorizontal,
  Pencil,
  RotateCcw,
  Trash2,
  User,
  Users,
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
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

function fmtDate(ymd) {
  if (!ymd) return "—";
  const parts = String(ymd).split("-");
  if (parts.length !== 3) return String(ymd);
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(d.getTime())) return String(ymd);
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function todayYMD() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function dueBadge(act) {
  if (act.is_done) {
    return {
      label: "Done",
      cls: "bg-emerald-50 dark:bg-emerald-500/15 text-[#248259] dark:text-emerald-300 border-emerald-200/70 dark:border-emerald-500/30",
    };
  }
  if (!act.due_date) {
    return {
      label: "Unscheduled",
      cls: "bg-slate-100 dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-700",
    };
  }
  const t = todayYMD();
  if (act.due_date < t) {
    return {
      label: "Overdue",
      cls: "bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-200/70 dark:border-rose-500/30",
    };
  }
  if (act.due_date === t) {
    return {
      label: "Today",
      cls: "bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-200/70 dark:border-amber-500/30",
    };
  }
  return {
    label: "Upcoming",
    cls: "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700",
  };
}

function priorityStyle(p) {
  if (p === "High")
    return "bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-200/70 dark:border-rose-500/30";
  if (p === "Medium")
    return "bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-200/70 dark:border-amber-500/30";
  if (p === "Low")
    return "bg-slate-100 dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-700";
  return "";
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

export default function ActivitiesTableView({
  activities = [],
  users = [],
  typeIcon,
  onToggleDone,
  onEdit,
  onDelete,
  onBulkAction,
}) {
  const router = useRouter();
  const [sorting, setSorting] = useState([]);
  const [rowSelection, setRowSelection] = useState({});
  const [columnVisibility, setColumnVisibility] = useState({});
  const [columnSizing, setColumnSizing] = useState({});
  const [density, setDensity] = useState("compact");
  const [reassignUserId, setReassignUserId] = useState("");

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
            aria-label="Select all activities"
          />
        ),
        cell: ({ row }) => (
          <div className="flex items-center justify-center">
            <Checkbox
              checked={row.getIsSelected()}
              onCheckedChange={(value) => row.toggleSelected(!!value)}
              aria-label={`Select ${row.original.subject}`}
            />
          </div>
        ),
      },
      {
        id: "name",
        accessorKey: "subject",
        size: 260,
        minSize: 180,
        enableHiding: false,
        header: ({ column }) => (
          <SortableHeader column={column} label="Activity" />
        ),
        cell: ({ row }) => {
          const act = row.original;
          return (
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleDone?.(act.id, !act.is_done);
                }}
                aria-label={act.is_done ? "Mark as pending" : "Mark as done"}
                className="shrink-0 text-slate-400 hover:text-[#248259] dark:hover:text-emerald-400 transition-colors"
              >
                {act.is_done ? (
                  <CheckCircle2 className="w-4 h-4 text-[#248259] dark:text-emerald-400" />
                ) : (
                  <Circle className="w-4 h-4" />
                )}
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onEdit?.(act);
                }}
                className={cn(
                  "text-[13px] font-semibold truncate text-left hover:underline",
                  act.is_done
                    ? "line-through text-slate-400"
                    : "text-slate-900 dark:text-slate-100",
                )}
                title={act.subject}
              >
                {act.subject}
              </button>
            </div>
          );
        },
      },
      {
        accessorKey: "type",
        size: 130,
        minSize: 100,
        header: ({ column }) => <SortableHeader column={column} label="Type" />,
        cell: ({ row }) => {
          const t = row.original.type;
          return (
            <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 px-2 py-0.5 rounded-md whitespace-nowrap">
              {typeIcon?.(t, "w-3 h-3 text-slate-400")}
              {t}
            </span>
          );
        },
      },
      {
        accessorKey: "due_date",
        size: 175,
        minSize: 135,
        header: ({ column }) => <SortableHeader column={column} label="Due" />,
        cell: ({ row }) => {
          const act = row.original;
          const badge = dueBadge(act);
          return (
            <div className="flex flex-col gap-0.5">
              <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
                <CalendarDays className="w-3 h-3 text-slate-400" />
                {fmtDate(act.due_date)}
                {act.due_time ? ` · ${String(act.due_time).slice(0, 5)}` : ""}
              </span>
              <span
                className={cn(
                  "text-[10px] font-bold px-1.5 py-0.5 rounded border w-fit",
                  badge.cls,
                )}
              >
                {badge.label}
              </span>
            </div>
          );
        },
      },
      {
        accessorKey: "priority",
        size: 110,
        minSize: 90,
        header: ({ column }) => (
          <SortableHeader column={column} label="Priority" />
        ),
        cell: ({ row }) => {
          const p = row.original.priority;
          if (!p) return <span className="text-muted-foreground">—</span>;
          return (
            <span
              className={cn(
                "text-[11px] font-bold px-2 py-0.5 rounded-full border whitespace-nowrap",
                priorityStyle(p),
              )}
            >
              {p}
            </span>
          );
        },
      },
      {
        id: "linked",
        size: 200,
        minSize: 140,
        accessorFn: (row) =>
          row.deal?.title ||
          row.lead?.title ||
          row.company?.name ||
          row.contact?.name ||
          "",
        header: ({ column }) => (
          <SortableHeader column={column} label="Linked record" />
        ),
        cell: ({ row }) => {
          const act = row.original;
          if (act.deal?.title) {
            return (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  router.push(`/crm/deals/${act.deal.id}`);
                }}
                className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#248259] dark:text-emerald-400 hover:underline truncate max-w-full"
              >
                <Briefcase className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{act.deal.title}</span>
              </button>
            );
          }
          if (act.lead?.title) {
            return (
              <span className="inline-flex items-center gap-1.5 text-[12px] text-slate-600 dark:text-slate-300 truncate max-w-full">
                <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="truncate">{act.lead.title}</span>
              </span>
            );
          }
          if (act.company?.name) {
            return (
              <span className="inline-flex items-center gap-1.5 text-[12px] text-slate-600 dark:text-slate-300 truncate max-w-full">
                <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="truncate">{act.company.name}</span>
              </span>
            );
          }
          if (act.contact?.name) {
            return (
              <span className="inline-flex items-center gap-1.5 text-[12px] text-slate-600 dark:text-slate-300 truncate max-w-full">
                <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="truncate">{act.contact.name}</span>
              </span>
            );
          }
          return <span className="text-muted-foreground">—</span>;
        },
      },
      {
        id: "owner",
        size: 155,
        minSize: 120,
        accessorFn: (row) => row.assigned_user?.name || "",
        header: ({ column }) => (
          <SortableHeader column={column} label="Owner" />
        ),
        cell: ({ row }) => {
          const owner = row.original.assigned_user;
          if (!owner?.name)
            return <span className="text-muted-foreground">—</span>;
          return (
            <span className="inline-flex items-center gap-2 text-[12px] text-slate-700 dark:text-slate-300 truncate max-w-full">
              <span className="w-5 h-5 rounded-full bg-emerald-100 dark:bg-emerald-900/60 text-[#248259] dark:text-emerald-300 text-[10px] font-bold flex items-center justify-center shrink-0">
                {owner.name.charAt(0).toUpperCase()}
              </span>
              <span className="truncate">{owner.name}</span>
            </span>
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
          const act = row.original;
          return (
            <div className="flex items-center justify-center">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                    aria-label={`Actions for ${act.subject}`}
                  >
                    <MoreHorizontal className="w-4 h-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  <DropdownMenuItem
                    onClick={() => onEdit?.(act)}
                    className="gap-2 text-[12.5px]"
                  >
                    <Pencil className="w-3.5 h-3.5 text-slate-400" />
                    Edit activity
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => onToggleDone?.(act.id, !act.is_done)}
                    className="gap-2 text-[12.5px]"
                  >
                    {act.is_done ? (
                      <>
                        <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
                        Reopen
                      </>
                    ) : (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#248259]" />
                        Mark done
                      </>
                    )}
                  </DropdownMenuItem>
                  {act.deal?.id && (
                    <DropdownMenuItem
                      onClick={() => router.push(`/crm/deals/${act.deal.id}`)}
                      className="gap-2 text-[12.5px]"
                    >
                      <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
                      Open linked deal
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => onDelete?.(act)}
                    className="gap-2 text-[12.5px] text-red-600 focus:text-red-600 dark:text-red-400 dark:focus:text-red-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete activity
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          );
        },
      },
    ],
    [router, typeIcon, onToggleDone, onEdit, onDelete],
  );

  const table = useReactTable({
    data: activities,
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
    initialState: { pagination: { pageSize: 20 } },
  });

  const selectedIds = table
    .getFilteredSelectedRowModel()
    .rows.map((r) => r.original.id);

  const runBulk = async (action, extra = {}) => {
    if (!selectedIds.length) return;
    const ok = await onBulkAction?.(action, selectedIds, extra);
    if (ok !== false) {
      setRowSelection({});
      setReassignUserId("");
    }
  };

  return (
    <div className="flex-1 flex flex-col overflow-hidden px-6 pb-5 pt-3 gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-muted-foreground">
          <span>
            <span className="font-semibold text-foreground">
              {activities.length}
            </span>{" "}
            {activities.length === 1 ? "activity" : "activities"}
          </span>

          {selectedIds.length > 0 && (
            <>
              <span className="h-3.5 w-px bg-border" />
              <div className="flex flex-wrap items-center gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  onClick={() => runBulk("mark_done")}
                  className="h-7 px-2.5 text-[11.5px] bg-[#248259] hover:bg-[#1e6f4a] text-white"
                >
                  <Check className="w-3 h-3 mr-1" />
                  Mark done ({selectedIds.length})
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => runBulk("mark_undone")}
                  className="h-7 px-2.5 text-[11.5px]"
                >
                  <RotateCcw className="w-3 h-3 mr-1" />
                  Reopen
                </Button>
                {users.length > 0 && (
                  <div className="flex items-center gap-1">
                    <select
                      value={reassignUserId}
                      onChange={(e) => setReassignUserId(e.target.value)}
                      className="h-7 px-2 rounded-md border border-border bg-white dark:bg-[#1a1b1e] text-[11.5px] text-foreground outline-none"
                    >
                      <option value="">Reassign to…</option>
                      {users.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name}
                        </option>
                      ))}
                    </select>
                    {reassignUserId && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          runBulk("reassign", {
                            assigned_user_id: reassignUserId,
                          })
                        }
                        className="h-7 px-2 text-[11.5px]"
                      >
                        <Users className="w-3 h-3 mr-1" />
                        Apply
                      </Button>
                    )}
                  </div>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => runBulk("delete")}
                  className="h-7 px-2.5 text-[11.5px] text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/30 border-red-200 dark:border-red-900/50"
                >
                  <Trash2 className="w-3 h-3 mr-1" />
                  Delete
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setRowSelection({})}
                  className="h-7 px-2 text-[11.5px]"
                >
                  Clear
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

      <div className="flex-1 min-h-0">
        <DataTable
          table={table}
          columns={columns}
          emptyMessage="No activities match your filters."
          onRowClick={(act) => onEdit?.(act)}
          showPagination={true}
          maxHeight="max-h-[calc(100vh-290px)]"
          density={density}
        />
      </div>
    </div>
  );
}

