"use client";

import {
  Activity,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CheckCircle2,
  CreditCard,
  Edit,
  MoreHorizontal,
  Trash2,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

const formatCurrency = (amount) => {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "LKR",
  }).format(parseFloat(amount || 0));
};

const DataTableColumnHeader = ({
  column,
  title,
  className,
  align = "left",
}) => {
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

export const getSupplierColumns = ({
  onDelete,
  onToggleStatus,
  onEdit,
  onViewLedger,
  onSettle,
  onViewDetails,
}) => [
  {
    id: "select",
    size: 40,
    minSize: 40,
    maxSize: 40,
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
    size: 220,
    minSize: 180,
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Supplier" />
    ),
    filterFn: (row, _columnId, filterValue) => {
      const name = row.getValue("name")?.toLowerCase() || "";
      const code = row.original.code?.toLowerCase() || "";
      const query = filterValue?.toLowerCase() || "";
      return name.includes(query) || code.includes(query);
    },
    cell: ({ row }) => {
      const supplier = row.original;
      return (
        <button
          type="button"
          className="group flex min-w-0 cursor-pointer flex-col text-left"
          onClick={() => onViewDetails(supplier)}
        >
          <span className="truncate text-[13px] font-medium text-foreground transition-colors group-hover:text-emerald-600 dark:group-hover:text-emerald-400">
            {supplier.name}
          </span>
          <span className="truncate text-[11px] text-muted-foreground">
            {supplier.code ? supplier.code : "No code"}
          </span>
        </button>
      );
    },
  },
  {
    accessorKey: "contact_person",
    size: 160,
    minSize: 130,
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Contact Person" />
    ),
    cell: ({ row }) => {
      const contact = row.original.contact_person;
      return (
        <span
          className={cn(
            "block truncate text-[13px]",
            contact ? "text-foreground" : "text-muted-foreground",
          )}
        >
          {contact || "—"}
        </span>
      );
    },
  },
  {
    accessorKey: "phone",
    size: 170,
    minSize: 140,
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Contact Info" />
    ),
    cell: ({ row }) => {
      const supplier = row.original;
      return (
        <div className="flex min-w-0 flex-col">
          <span
            className={cn(
              "truncate text-[13px] tabular-nums",
              supplier.phone
                ? "font-medium text-foreground"
                : "text-muted-foreground",
            )}
          >
            {supplier.phone || "—"}
          </span>
          {supplier.email && (
            <span className="truncate text-[11px] text-muted-foreground">
              {supplier.email}
            </span>
          )}
        </div>
      );
    },
  },
  {
    accessorKey: "address",
    size: 200,
    minSize: 150,
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Address" />
    ),
    cell: ({ row }) => {
      const address = row.original.address;
      return (
        <span
          className={cn(
            "block max-w-[200px] truncate text-xs",
            address ? "text-foreground" : "text-muted-foreground",
          )}
          title={address || undefined}
        >
          {address || "—"}
        </span>
      );
    },
  },
  {
    accessorKey: "current_balance",
    size: 150,
    minSize: 130,
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Balance" align="right" />
    ),
    cell: ({ row }) => {
      const balance = parseFloat(row.getValue("current_balance") || 0);
      return (
        <div className="flex w-full min-w-0 flex-col items-end">
          <span
            className={cn(
              "text-[13px] font-medium tabular-nums",
              balance > 0
                ? "text-rose-600 dark:text-rose-400"
                : balance < 0
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-muted-foreground",
            )}
          >
            {formatCurrency(Math.abs(balance))}
          </span>
          <span className="text-[11px] text-muted-foreground">
            {balance > 0 ? "Payable" : balance < 0 ? "Credit" : "Settled"}
          </span>
        </div>
      );
    },
  },
  {
    accessorKey: "is_active",
    size: 100,
    minSize: 90,
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Status" />
    ),
    cell: ({ row }) => {
      const isActive = Boolean(row.getValue("is_active"));
      return (
        <Badge
          variant={isActive ? "success" : "slate"}
          className="h-5 px-2 py-0 text-[11px] font-semibold shadow-none"
        >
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
      const supplier = row.original;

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
            <DropdownMenuContent
              align="end"
              className="w-48 border-border shadow-md"
            >
              <DropdownMenuLabel className="px-2 py-1.5 text-xs font-semibold text-muted-foreground">
                Actions
              </DropdownMenuLabel>

              {onEdit && (
                <DropdownMenuItem
                  onClick={() => onEdit(supplier)}
                  className="cursor-pointer text-sm font-medium"
                >
                  <Edit className="mr-2 h-4 w-4 text-muted-foreground" />
                  Edit Supplier
                </DropdownMenuItem>
              )}

              <DropdownMenuItem
                onClick={() => onViewLedger(supplier)}
                className="cursor-pointer text-sm font-medium"
              >
                <Activity className="mr-2 h-4 w-4 text-muted-foreground" />
                View Ledger
              </DropdownMenuItem>

              <DropdownMenuItem
                onClick={() => onSettle(supplier)}
                className="cursor-pointer text-sm font-medium"
              >
                <CreditCard className="mr-2 h-4 w-4 text-muted-foreground" />
                Record Payment
              </DropdownMenuItem>

              {onToggleStatus && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="cursor-pointer text-sm font-medium"
                    onClick={() => onToggleStatus(supplier)}
                  >
                    {supplier.is_active ? (
                      <>
                        <XCircle className="mr-2 h-4 w-4 text-amber-600" />
                        <span className="text-amber-600">
                          Deactivate Supplier
                        </span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="mr-2 h-4 w-4 text-emerald-600" />
                        <span className="text-emerald-600">
                          Activate Supplier
                        </span>
                      </>
                    )}
                  </DropdownMenuItem>
                </>
              )}

              {onDelete && (
                <DropdownMenuItem
                  className="mt-1 cursor-pointer text-sm font-medium text-red-600 focus:bg-red-50 focus:text-red-700 dark:focus:bg-red-500/10"
                  onClick={() => onDelete(supplier.id)}
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  Delete Supplier
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      );
    },
  },
];
