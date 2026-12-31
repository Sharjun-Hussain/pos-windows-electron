import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Building,
  CheckCircle2,
  Clock,
  MapPin,
  MoreHorizontal,
  Phone,
  XCircle,
} from "lucide-react";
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
import { cn } from "@/lib/utils";

/**
 * Sortable column header.
 *
 * Mirrors the Products table header so every resource page shares the same
 * 11px uppercase, muted-until-hovered typography and sort affordance.
 */
const DataTableColumnHeader = ({ column, title, className, align = "left" }) => {
  const isRight = align === "right";
  const sorted = column.getIsSorted();

  if (!column.getCanSort()) {
    return (
      <div
        className={cn(
          "w-full text-[11px] font-medium uppercase tracking-wide text-muted-foreground",
          isRight ? "text-right" : "text-left",
          className,
        )}
      >
        {title}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex w-full items-center",
        isRight ? "justify-end" : "justify-start",
      )}
    >
      <button
        type="button"
        onClick={() => column.toggleSorting(sorted === "asc")}
        className={cn(
          "group/hdr -mx-1 inline-flex cursor-pointer items-center gap-1 rounded-md px-1 py-0.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground transition-colors hover:text-foreground",
          isRight && "flex-row-reverse",
          sorted && "text-foreground",
          className,
        )}
      >
        <span className="truncate">{title}</span>
        {sorted === "asc" ? (
          <ArrowUp className="h-3 w-3 shrink-0" />
        ) : sorted === "desc" ? (
          <ArrowDown className="h-3 w-3 shrink-0" />
        ) : (
          <ArrowUpDown className="h-3 w-3 shrink-0 opacity-0 transition-opacity group-hover/hdr:opacity-60" />
        )}
      </button>
    </div>
  );
};

export const getBranchColumns = ({ onDelete, onToggleStatus, onEdit, isSuperAdmin }) => {
  const columns = [
    {
      id: "select",
      size: 40,
      minSize: 40,
      maxSize: 40,
      enableResizing: false,
      header: ({ table }) => (
        <div className="flex items-center justify-center">
          <Checkbox
            checked={table.getIsAllPageRowsSelected() || (table.getIsSomePageRowsSelected() && "indeterminate")}
            onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
            aria-label="Select all"
            className="cursor-pointer border-border/50 data-[state=checked]:bg-emerald-600 data-[state=checked]:border-emerald-600"
          />
        </div>
      ),
      cell: ({ row }) => (
        <div className="flex items-center justify-center">
          <Checkbox
            checked={row.getIsSelected()}
            onCheckedChange={(value) => row.toggleSelected(!!value)}
            aria-label="Select row"
            className="cursor-pointer border-border/50 data-[state=checked]:bg-emerald-600 data-[state=checked]:border-emerald-600"
          />
        </div>
      ),
      enableSorting: false,
      enableHiding: false,
    },
    {
      accessorKey: "name",
      size: 280,
      minSize: 220,
      enableHiding: false,
      header: ({ column }) => <DataTableColumnHeader column={column} title="Branch" />,
      cell: ({ row }) => {
        const branch = row.original;
        return (
          <div className="flex min-w-0 items-center gap-3 py-1">
            <div className={cn(
              "h-8 w-8 shrink-0 flex items-center justify-center rounded-lg transition-colors",
              branch.is_main ? "bg-emerald-500/10 text-emerald-600" : "bg-muted/40 text-muted-foreground"
            )}>
              <Building className="h-4 w-4" />
            </div>
            <div className="flex min-w-0 flex-col">
              <div className="flex min-w-0 items-center gap-2">
                <span className="truncate text-[13px] font-medium text-foreground" title={branch.name}>
                  {branch.name}
                </span>
                {branch.is_main && (
                  <Badge variant="outline" className="shrink-0 border-emerald-500/30 text-emerald-600 bg-emerald-500/5 text-xs font-medium">
                    Main
                  </Badge>
                )}
              </div>
              <div className="truncate text-xs font-medium text-muted-foreground/60">{branch.code}</div>
            </div>
          </div>
        );
      },
      filterFn: (row, id, value) => {
        const name = row.getValue(id)?.toLowerCase() || "";
        const code = row.original.code?.toLowerCase() || "";
        return value.toLowerCase().split(" ").every(t => name.includes(t) || code.includes(t));
      },
    },
    ...(isSuperAdmin
      ? [
          {
            accessorKey: "organization.name",
            size: 200,
            minSize: 160,
            header: ({ column }) => <DataTableColumnHeader column={column} title="Organization" />,
            cell: ({ row }) => {
              const org = row.original.organization;
              return (
                <div className="flex min-w-0 flex-col">
                  <div className="truncate text-[13px] font-medium text-foreground" title={org?.name || "—"}>
                    {org?.name || "—"}
                  </div>
                  <div className="truncate text-xs text-muted-foreground/60">{org?.code || ""}</div>
                </div>
              );
            },
          },
        ]
      : []),
    {
      accessorKey: "city",
      size: 220,
      minSize: 180,
      header: ({ column }) => <DataTableColumnHeader column={column} title="Location" />,
      cell: ({ row }) => {
        const branch = row.original;
        return (
          <div className="flex min-w-0 flex-col">
            <div className="flex min-w-0 items-center gap-1.5 text-[13px] font-medium text-foreground">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-muted-foreground/50" />
              <span className="truncate" title={branch.city || "—"}>{branch.city || "—"}</span>
            </div>
            {branch.address && (
              <div className="truncate pl-5 text-xs text-muted-foreground/60" title={branch.address}>
                {branch.address}
              </div>
            )}
          </div>
        );
      },
    },
    {
      accessorKey: "phone",
      size: 200,
      minSize: 160,
      header: ({ column }) => <DataTableColumnHeader column={column} title="Contact" />,
      cell: ({ row }) => {
        const branch = row.original;
        return (
          <div className="flex min-w-0 flex-col">
            <div className="flex min-w-0 items-center gap-1.5 text-[13px] font-medium text-foreground">
              <Phone className="h-3.5 w-3.5 shrink-0 text-muted-foreground/50" />
              <span className="truncate" title={branch.phone || "—"}>{branch.phone || "—"}</span>
            </div>
            {branch.email && (
              <div className="truncate pl-5 text-xs text-muted-foreground/60" title={branch.email}>
                {branch.email}
              </div>
            )}
          </div>
        );
      },
    },
    {
      accessorKey: "opening_time",
      size: 180,
      minSize: 150,
      header: ({ column }) => <DataTableColumnHeader column={column} title="Working Hours" />,
      cell: ({ row }) => {
        const branch = row.original;
        if (!branch.opening_time && !branch.closing_time) {
          return <span className="text-[13px] text-muted-foreground">—</span>;
        }
        return (
          <div className="flex min-w-0 flex-col">
            <div className="flex min-w-0 items-center gap-1.5 text-[13px] font-medium text-foreground">
              <Clock className="h-3.5 w-3.5 shrink-0 text-muted-foreground/50" />
              <span className="truncate">{branch.opening_time || "—"} - {branch.closing_time || "—"}</span>
            </div>
            <div className="pl-5 text-[10px] font-bold uppercase tracking-tight text-muted-foreground/60">
              Daily Schedule
            </div>
          </div>
        );
      },
    },
    {
      accessorKey: "is_active",
      size: 120,
      minSize: 100,
      header: ({ column }) => <DataTableColumnHeader column={column} title="Status" />,
      cell: ({ row }) => {
        const isActive = row.getValue("is_active");
        return (
          <Badge
            variant="outline"
            className={cn(
              "text-xs font-medium flex items-center gap-1.5 w-fit",
              isActive
                ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
                : "bg-muted/40 text-muted-foreground/60 border-border/40"
            )}
          >
            {isActive ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
            {isActive ? "Active" : "Inactive"}
          </Badge>
        );
      },
    },
    {
      id: "actions",
      size: 56,
      minSize: 56,
      maxSize: 56,
      enableResizing: false,
      enableHiding: false,
      header: () => null,
      cell: ({ row }) => {
        const branch = row.original;
        if (!onEdit && !onDelete && !onToggleStatus) return null;
        return (
          <div className="flex justify-end">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  className="h-7 w-7 cursor-pointer rounded-md p-0 text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <span className="sr-only">Open menu</span>
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48 rounded-xl p-1">
                {onEdit && (
                  <DropdownMenuItem className="cursor-pointer rounded-lg px-2.5 py-1.5" onClick={() => onEdit(branch)}>
                    Edit Branch
                  </DropdownMenuItem>
                )}
                {onToggleStatus && (
                  <DropdownMenuItem className="cursor-pointer rounded-lg px-2.5 py-1.5" onClick={() => onToggleStatus(branch)}>
                    {branch.is_active ? "Deactivate" : "Activate"}
                  </DropdownMenuItem>
                )}
                {onDelete && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      className="cursor-pointer rounded-lg px-2.5 py-1.5 text-red-500 focus:text-red-600"
                      onClick={() => onDelete(branch.id)}
                    >
                      Delete Branch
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

  return columns;
};
