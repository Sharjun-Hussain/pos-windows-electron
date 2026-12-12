"use client";

import { ArrowUpDown, MoreHorizontal, Layers, Trash2, Edit3, Power } from "lucide-react";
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

export const getModifierColumns = ({
  onDelete,
  onToggleStatus,
  onEdit,
  canEdit = true,
  canDelete = true,
}) => [
  {
    id: "select",
    header: ({ table }) => (
      <Checkbox
        checked={
          table.getIsAllPageRowsSelected() ||
          (table.getIsSomePageRowsSelected() && "indeterminate")
        }
        onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
        aria-label="Select all"
        className="translate-y-[2px]"
      />
    ),
    cell: ({ row }) => (
      <Checkbox
        checked={row.getIsSelected()}
        onCheckedChange={(value) => row.toggleSelected(!!value)}
        aria-label="Select row"
        className="translate-y-[2px]"
      />
    ),
    enableSorting: false,
    enableHiding: false,
  },
  {
    accessorKey: "name",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Group Name" />
    ),
    cell: ({ row }) => {
      const group = row.original;
      return (
        <div className="flex items-center gap-3 py-1">
          <div className="size-8 rounded-lg bg-emerald-500/10 dark:bg-emerald-500/15 flex items-center justify-center border border-emerald-500/20 shrink-0 text-emerald-600 dark:text-emerald-400">
            <Layers className="size-4" />
          </div>
          <div className="flex flex-col min-w-0">
            <button
              type="button"
              onClick={() => canEdit && onEdit(group)}
              className={cn(
                "font-semibold text-foreground text-sm truncate text-left",
                canEdit && "hover:text-emerald-600 dark:hover:text-emerald-400 cursor-pointer"
              )}
            >
              {group.name}
            </button>
            <span className="text-[11px] text-muted-foreground truncate">
              {group.description || "No description"}
            </span>
          </div>
        </div>
      );
    },
  },
  {
    accessorKey: "rules",
    header: "Selection Rules",
    cell: ({ row }) => {
      const group = row.original;
      const isSingle = group.max_selection === 1;
      return (
        <div className="flex items-center gap-1.5 flex-wrap">
          <Badge variant="outline" className="text-[11px] font-medium bg-muted/30">
            {isSingle ? "Single Choice (Radio)" : `Multi (Up to ${group.max_selection})`}
          </Badge>
          {group.is_required ? (
            <Badge className="text-[10px] bg-rose-500 text-white font-semibold px-1.5 py-0">
              Required
            </Badge>
          ) : (
            <Badge variant="outline" className="text-[10px] text-muted-foreground font-normal px-1.5 py-0">
              Optional
            </Badge>
          )}
        </div>
      );
    },
  },
  {
    accessorKey: "modifiers",
    header: "Options & Extra Pricing",
    cell: ({ row }) => {
      const mods = row.original.modifiers || [];
      if (mods.length === 0) {
        return <span className="text-xs text-muted-foreground italic">No options</span>;
      }
      return (
        <div className="flex items-center gap-1.5 flex-wrap max-w-md">
          {mods.slice(0, 3).map((m) => (
            <span
              key={m.id || m.name}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-secondary text-secondary-foreground"
            >
              <span>{m.name}</span>
              <span className="font-mono text-emerald-600 dark:text-emerald-400 font-semibold">
                +{parseFloat(m.price) > 0 ? parseFloat(m.price).toFixed(2) : "0"}
              </span>
            </span>
          ))}
          {mods.length > 3 && (
            <span className="text-[10px] text-muted-foreground font-semibold px-1">
              +{mods.length - 3} more
            </span>
          )}
        </div>
      );
    },
  },
  {
    accessorKey: "products_count",
    header: "Attached Items",
    cell: ({ row }) => {
      const count = row.original.products?.length || 0;
      return (
        <Badge
          variant="outline"
          className="text-xs font-semibold text-foreground bg-muted/20 border-border"
        >
          {count} {count === 1 ? "Product" : "Products"}
        </Badge>
      );
    },
  },
  {
    accessorKey: "is_active",
    header: "Status",
    cell: ({ row }) => {
      const isActive = row.original.is_active;
      return (
        <StatusBadge
          status={isActive ? "active" : "inactive"}
          customLabel={isActive ? "Active" : "Disabled"}
        />
      );
    },
  },
  {
    id: "actions",
    cell: ({ row }) => {
      const group = row.original;
      return (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="h-8 w-8 p-0">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-[160px]">
            {canEdit && (
              <DropdownMenuItem
                onClick={() => onEdit(group)}
                className="cursor-pointer text-[13px]"
              >
                <Edit3 className="mr-2 h-3.5 w-3.5 text-muted-foreground" />
                Edit Group
              </DropdownMenuItem>
            )}
            {canEdit && (
              <DropdownMenuItem
                onClick={() => onToggleStatus(group)}
                className="cursor-pointer text-[13px]"
              >
                <Power className="mr-2 h-3.5 w-3.5 text-muted-foreground" />
                {group.is_active ? "Disable" : "Activate"}
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            {canDelete && (
              <DropdownMenuItem
                onClick={() => onDelete(group)}
                className="cursor-pointer text-[13px] text-rose-600 focus:text-rose-600 focus:bg-rose-50 dark:focus:bg-rose-950/40"
              >
                <Trash2 className="mr-2 h-3.5 w-3.5 text-rose-600" />
                Delete
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      );
    },
  },
];
