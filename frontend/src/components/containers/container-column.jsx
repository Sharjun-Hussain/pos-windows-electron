"use client";

import { ArrowUpDown, MoreHorizontal, Package, Trash2, Edit3, Power } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/ui/status-badge";
import { cn } from "@/lib/utils";

// Reusable Header Component
const DataTableColumnHeader = ({ column, title, className }) => {
  return (
    <Button
      variant="ghost"
      onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
      className={cn(
        "hover:bg-slate-100 dark:hover:bg-zinc-800 text-muted-foreground hover:text-foreground font-semibold text-xs h-7 px-2 -ml-2 transition-colors group",
        className
      )}
    >
      <ArrowUpDown className="mr-1.5 h-3 w-3 text-muted-foreground/60 group-hover:text-emerald-500 transition-colors" />
      {title}
    </Button>
  );
};

export const getContainerColumns = ({
  onDelete,
  onToggleStatus,
  onEdit,
  canEdit = true,
  canDelete = true,
  canToggleStatus = true,
}) => [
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
          onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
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
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Container" />
    ),
    cell: ({ row }) => {
      const container = row.original;

      return (
        <div className="flex items-center gap-2.5 py-1 max-w-[260px]">
          <div className="size-8 rounded-lg bg-emerald-500/10 dark:bg-emerald-500/15 flex items-center justify-center border border-emerald-500/20 shrink-0">
            <Package className="size-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="flex flex-col min-w-0">
            <button
              type="button"
              onClick={() => canEdit && onEdit(container)}
              className={cn(
                "text-[13px] font-medium text-slate-900 dark:text-zinc-100 truncate text-left leading-tight",
                canEdit && "hover:text-emerald-600 dark:hover:text-emerald-400 cursor-pointer transition-colors"
              )}
            >
              {container.name}
            </button>
            <span className="text-[11px] text-slate-500 dark:text-zinc-400 font-mono mt-0.5 truncate">
              {container.slug || "container"}
            </span>
          </div>
        </div>
      );
    },
  },
  {
    accessorKey: "capacity",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Capacity" />
    ),
    cell: ({ row }) => {
      const capacity = row.getValue("capacity");
      const measurementUnit = row.original.measurement_unit;

      return (
        <div className="flex items-center gap-1.5 font-mono text-[12px] text-slate-700 dark:text-zinc-300">
          <span className="font-semibold tabular-nums">{capacity ?? "0"}</span>
          <span className="text-muted-foreground text-[11px] uppercase">
            {measurementUnit?.short_code || measurementUnit?.name || ""}
          </span>
        </div>
      );
    },
  },
  {
    accessorKey: "base_unit.name",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Base Unit" />
    ),
    cell: ({ row }) => {
      const baseUnit = row.original.base_unit;
      return (
        <Badge
          variant="outline"
          className="bg-muted/40 text-foreground font-medium text-[11px]"
        >
          {baseUnit?.name || "None"}
        </Badge>
      );
    },
  },
  {
    accessorKey: "description",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Description" />
    ),
    cell: ({ row }) => {
      const description = row.getValue("description");
      return (
        <div className="max-w-[280px] truncate text-[12px] text-slate-600 dark:text-zinc-400 leading-normal">
          {description ? (
            description
          ) : (
            <span className="text-slate-400 dark:text-zinc-600">—</span>
          )}
        </div>
      );
    },
  },
  {
    accessorKey: "is_active",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Status" />
    ),
    cell: ({ row }) => {
      const isActive = row.getValue("is_active");
      return (
        <div className="flex items-center">
          <StatusBadge
            value={isActive}
            showIcon={false}
            label={isActive ? "Active" : "Suspended"}
            className="border-none shadow-none font-semibold text-xs px-2.5 rounded-sm"
          />
        </div>
      );
    },
  },
  {
    id: "actions",
    header: () => <div className="text-right pr-2 text-xs font-semibold text-muted-foreground">Actions</div>,
    cell: ({ row }) => {
      const container = row.original;

      if (!canEdit && !canDelete && !canToggleStatus) return null;

      return (
        <div className="flex items-center justify-end gap-1">
          {/* Quick toggle status button */}
          {canToggleStatus && (
            <Button
              variant="ghost"
              size="icon"
              className={cn(
                "h-7 w-7 text-muted-foreground hover:bg-slate-100 dark:hover:bg-zinc-800 rounded-md transition-colors",
                container.is_active
                  ? "hover:text-amber-600 dark:hover:text-amber-400"
                  : "hover:text-emerald-600 dark:hover:text-emerald-400"
              )}
              title={container.is_active ? "Suspend Container" : "Activate Container"}
              onClick={() => onToggleStatus(container)}
            >
              <Power className="size-3.5" />
            </Button>
          )}

          {/* Quick edit button */}
          {canEdit && (
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 text-muted-foreground hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/50 dark:hover:text-blue-400 rounded-md transition-colors"
              title="Edit Container"
              onClick={() => onEdit(container)}
            >
              <Edit3 className="size-3.5" />
            </Button>
          )}

          {/* Quick delete button */}
          {canDelete && (
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 text-muted-foreground hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 dark:hover:text-rose-400 rounded-md transition-colors"
              title="Delete Container"
              onClick={() => onDelete(container)}
            >
              <Trash2 className="size-3.5" />
            </Button>
          )}

          {/* More options dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-muted-foreground hover:text-slate-900 dark:hover:text-zinc-100 hover:bg-slate-100 dark:hover:bg-zinc-800 rounded-md transition-colors"
              >
                <MoreHorizontal className="size-3.5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="w-44 rounded-lg border-border bg-popover shadow-lg p-1 text-[13px]"
            >
              {canEdit && (
                <DropdownMenuItem
                  onClick={() => onEdit(container)}
                  className="cursor-pointer rounded-md px-2.5 py-1.5 flex items-center gap-2 text-slate-700 dark:text-zinc-300"
                >
                  <Edit3 className="size-3.5 text-muted-foreground" />
                  <span>Edit Details</span>
                </DropdownMenuItem>
              )}

              {canToggleStatus && (
                <DropdownMenuItem
                  onClick={() => onToggleStatus(container)}
                  className={cn(
                    "cursor-pointer rounded-md px-2.5 py-1.5 flex items-center gap-2",
                    container.is_active
                      ? "text-amber-600 dark:text-amber-400"
                      : "text-emerald-600 dark:text-emerald-400"
                  )}
                >
                  <Power className="size-3.5" />
                  <span>{container.is_active ? "Suspend" : "Activate"}</span>
                </DropdownMenuItem>
              )}

              {canDelete && (
                <>
                  <DropdownMenuSeparator className="my-1" />
                  <DropdownMenuItem
                    onClick={() => onDelete(container)}
                    className="cursor-pointer rounded-md px-2.5 py-1.5 flex items-center gap-2 text-rose-600 dark:text-rose-400 focus:text-rose-600 focus:bg-rose-50 dark:focus:bg-rose-950/40"
                  >
                    <Trash2 className="size-3.5" />
                    <span>Delete Container</span>
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      );
    },
  },
];
