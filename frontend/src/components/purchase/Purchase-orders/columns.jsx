"use client";

import {
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  MoreHorizontal,
  Eye,
  Edit,
  Trash2,
  Download,
  Copy,
  ClipboardCheck,
  Building2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { StatusBadge } from "@/components/ui/status-badge";
import Link from "next/link";
import { format } from "@/lib/date-utils";
import { cn } from "@/lib/utils";

// Helper for Currency
const formatCurrency = (amount) => {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "LKR",
  }).format(parseFloat(amount || 0));
};

const DataTableColumnHeader = ({ column, title }) => {
  const sorted = column.getIsSorted();
  return (
    <button
      type="button"
      onClick={() => column.toggleSorting(sorted === "asc")}
      className={cn(
        "inline-flex items-center gap-1.5 py-1 pl-0 pr-1.5 rounded-md text-[11px] font-medium uppercase tracking-wide transition-colors cursor-pointer select-none",
        sorted
          ? "text-foreground"
          : "text-muted-foreground hover:text-foreground"
      )}
    >
      <span className="truncate">{title}</span>
      {sorted === "asc" ? (
        <ArrowUp className="h-3 w-3 shrink-0 text-emerald-600" />
      ) : sorted === "desc" ? (
        <ArrowDown className="h-3 w-3 shrink-0 text-emerald-600" />
      ) : (
        <ArrowUpDown className="h-3 w-3 shrink-0 opacity-50" />
      )}
    </button>
  );
};

export const getColumns = ({ onDelete, session }) => [
  {
    id: "select",
    size: 44,
    minSize: 44,
    maxSize: 44,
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
    accessorKey: "po_number",
    size: 245,
    minSize: 215,
    filterFn: (row, _columnId, filterValue) => {
      const q = String(filterValue || "").toLowerCase().trim();
      if (!q) return true;
      const poNum = String(row.original.po_number || "").toLowerCase();
      const supName = String(row.original.supplier?.name || "").toLowerCase();
      const branchName = String(row.original.branch?.name || "").toLowerCase();
      return poNum.includes(q) || supName.includes(q) || branchName.includes(q);
    },
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="PO Number" />
    ),
    cell: ({ row }) => {
      const po = row.original;
      const poNumber = row.getValue("po_number");
      return (
        <div className="flex items-center justify-between gap-2 min-w-0 group/po">
          <div className="flex flex-col min-w-0">
            <Link
              href={`/purchase/purchase-orders/${po.id}`}
              className="font-semibold text-emerald-600 dark:text-emerald-400 text-[13px] tracking-tight hover:underline truncate"
              title={poNumber}
            >
              {poNumber}
            </Link>
            {po.branch?.name && (
              <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground truncate">
                <Building2 className="h-2.5 w-2.5 shrink-0 opacity-70" />
                <span className="truncate">{po.branch.name}</span>
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              navigator.clipboard?.writeText(poNumber);
              toast.success(`Copied ${poNumber}`);
            }}
            title="Copy PO Number"
            className="opacity-0 group-hover/po:opacity-100 p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-opacity shrink-0"
          >
            <Copy className="h-3 w-3" />
          </button>
        </div>
      );
    },
  },
  {
    accessorKey: "supplier.name",
    size: 210,
    minSize: 165,
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Supplier" />
    ),
    cell: ({ row }) => {
      const supplier = row.original.supplier;
      const name = supplier?.name || "Unknown Supplier";
      const sub = supplier?.phone || supplier?.email || null;
      return (
        <div className="flex flex-col min-w-0">
          <span className="font-semibold text-foreground text-[13px] truncate" title={name}>
            {name}
          </span>
          {sub && (
            <span className="text-[11px] text-muted-foreground truncate" title={sub}>
              {sub}
            </span>
          )}
        </div>
      );
    },
  },
  {
    accessorKey: "order_date",
    size: 140,
    minSize: 120,
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Order Date" />
    ),
    cell: ({ row }) => {
      const date = row.getValue("order_date");
      if (!date) return <span className="text-muted-foreground/60 text-[13px]">—</span>;
      const creator = row.original.created_by_user?.name;
      return (
        <div className="flex flex-col min-w-0">
          <span className="font-medium text-[13px] text-foreground/85 tabular-nums whitespace-nowrap">
            {format(new Date(date), "MMM dd, yyyy")}
          </span>
          {creator && (
            <span className="text-[11px] text-muted-foreground truncate" title={`Created by ${creator}`}>
              {creator}
            </span>
          )}
        </div>
      );
    },
  },
  {
    accessorKey: "expected_delivery_date",
    size: 155,
    minSize: 135,
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Expected Delivery" />
    ),
    cell: ({ row }) => {
      const date = row.getValue("expected_delivery_date");
      if (!date) return <span className="text-muted-foreground/60 text-[13px]">—</span>;
      const status = row.original.status;
      const d = new Date(date);
      const isOverdue =
        (status === "pending" || status === "approved") &&
        d.getTime() < new Date().setHours(0, 0, 0, 0);
      return (
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className={cn(
              "text-[13px] font-medium tabular-nums whitespace-nowrap",
              isOverdue ? "text-amber-600 dark:text-amber-400" : "text-muted-foreground"
            )}
          >
            {format(d, "MMM dd, yyyy")}
          </span>
          {isOverdue && (
            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400">
              Overdue
            </span>
          )}
        </div>
      );
    },
  },
  {
    accessorKey: "total_amount",
    size: 150,
    minSize: 130,
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Total" />
    ),
    cell: ({ row }) => {
      const amount = row.getValue("total_amount");
      return (
        <div className="font-semibold text-emerald-700 dark:text-emerald-400 text-[13px] tabular-nums whitespace-nowrap">
          {formatCurrency(amount)}
        </div>
      );
    },
  },
  {
    accessorKey: "status",
    size: 135,
    minSize: 120,
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Status" />
    ),
    cell: ({ row }) => {
      const status = row.getValue("status");
      return <StatusBadge value={status} />;
    },
  },
  {
    id: "actions",
    size: 170,
    minSize: 140,
    cell: ({ row, table }) => {
      const po = row.original;
      const canReceive = po.status !== 'cancelled' && po.status !== 'received';
      
      return (
        <div className="flex items-center justify-end gap-2">
          {canReceive && (
            <Link href={`/purchase/grn/${po.id}`}>
              <Button size="sm" className="h-8 gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm font-bold text-[11px] px-3 transition-all active:scale-95">
                <ClipboardCheck className="h-3.5 w-3.5" />
                Receive Goods
              </Button>
            </Link>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="h-8 w-8 p-0 rounded-full hover:bg-muted transition-colors">
                <span className="sr-only">Open actions</span>
                <MoreHorizontal className="h-4 w-4 text-muted-foreground" />
              </Button>
            </DropdownMenuTrigger>
          <DropdownMenuContent align="end" side={table.getRowModel().rows.length > 3 && row.index > (table.getRowModel().rows.length - 3) ? "top" : "bottom"}>
            <DropdownMenuLabel>
              PO Actions
            </DropdownMenuLabel>
            <DropdownMenuSeparator />

            <Link href={`/purchase/purchase-orders/${po.id}`} passHref>
              <DropdownMenuItem className="cursor-pointer">
                <Eye className="h-4 w-4 mr-2 text-muted-foreground" />
                <span>View PO</span>
              </DropdownMenuItem>
            </Link>

            {po.status !== 'cancelled' && po.status !== 'received' && (
              <Link href={`/purchase/purchase-orders/${po.id}/edit`} passHref>
                <DropdownMenuItem className="cursor-pointer">
                  <Edit className="h-4 w-4 mr-2 text-muted-foreground" />
                  <span>Edit PO</span>
                </DropdownMenuItem>
              </Link>
            )}

            <DropdownMenuSeparator />

            <DropdownMenuItem
              className="cursor-pointer"
              onClick={async () => {
                if (!session?.accessToken) {
                  toast.error("Authentication required");
                  return;
                }
                const toastId = toast.loading("Generating PDF...");
                try {
                  const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/purchase-orders/${po.id}/pdf`, {
                    headers: { Authorization: `Bearer ${session.accessToken}` }
                  });
                  if (response.ok) {
                    const blob = await response.blob();
                    const url = window.URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = `PO-${po.po_number}.pdf`;
                    document.body.appendChild(a);
                    a.click();
                    window.URL.revokeObjectURL(url);
                    a.remove();
                    toast.success("PDF downloaded successfully", { id: toastId });
                  } else {
                    toast.error("Failed to generate PDF", { id: toastId });
                  }
                } catch (error) {
                  toast.error("Error downloading PDF", { id: toastId });
                }
              }}
            >
              <Download className="h-4 w-4 mr-2 text-muted-foreground" />
              <span>Download PDF</span>
            </DropdownMenuItem>

            {/* <DropdownMenuItem
              className="rounded-lg gap-2 cursor-pointer py-2 text-emerald-600 focus:text-emerald-700 focus:bg-emerald-50/50"
              onClick={() => {
                // This will be handled by a dialog or state update in the parent component
                if (window.onSendPOWhatsApp) window.onSendPOWhatsApp(po);
              }}
            >
              <Zap className="h-4 w-4" />
              <span className="font-medium">Send via WhatsApp</span>
            </DropdownMenuItem> */}

            <DropdownMenuSeparator />

            <DropdownMenuItem
              className="cursor-pointer text-red-600 focus:text-red-700"
              onClick={() => {
                if (window.onDeletePO) window.onDeletePO(po);
              }}
            >
              <Trash2 className="h-4 w-4 mr-2" />
              <span>Delete PO</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        </div>
      );
    },
  },
];