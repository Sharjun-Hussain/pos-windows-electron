"use client";

import Link from "next/link";

import { MoreHorizontal, Pencil, Trash2, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { format } from "@/lib/date-utils";
import { cn } from "@/lib/utils";

export const getExpenseColumns = ({ onEdit, onDelete, onView, formatCurrency }) => [
  {
    accessorKey: "date",
    header: "Date",
    cell: ({ row }) => {
      const dateVal = row.getValue("date") || row.original.expense_date;
      if (!dateVal) return <div className="text-[13px] font-medium text-foreground/40">-</div>;
      
      const dateObj = new Date(dateVal);
      const isInvalid = isNaN(dateObj.getTime());
      
      return (
        <div className="text-[13px] font-medium text-foreground/80">
          {isInvalid ? "-" : format(dateObj, "MMM dd, yyyy")}
        </div>
      );
    },
  },
  {
    accessorKey: "category_name",
    header: "Category & Origin",
    cell: ({ row }) => {
      const isDaraz = row.original.origin === "Daraz";
      const isPostOffice = row.original.origin === "Post Office";
      return (
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="text-xs font-medium border-border/60 bg-background px-2.5 py-0.5">
            {row.getValue("category_name") || row.original.category?.name || "Uncategorized"}
          </Badge>
          <Badge variant="secondary" className={cn("text-[10px] font-medium px-2 py-0.5 shadow-none", 
            isDaraz ? "bg-orange-100 text-orange-700 hover:bg-orange-100" : 
            isPostOffice ? "bg-red-100 text-red-700 hover:bg-red-100" : 
            "bg-emerald-100 text-emerald-700 hover:bg-emerald-100"
          )}>
            {isDaraz ? "Daraz" : isPostOffice ? "Post Office" : "POS"}
          </Badge>
        </div>
      );
    },
  },
  {
    accessorKey: "amount",
    header: "Amount",
    cell: ({ row }) => {
      const amount = parseFloat(row.getValue("amount"));
      return (
        <div className="flex flex-col items-start">
          <div className="font-medium text-foreground text-[14px] tabular-nums">{formatCurrency ? formatCurrency(amount) : amount}</div>
        </div>
      );
    },
  },
  {
    accessorKey: "payment_method",
    header: "Payment Method",
    cell: ({ row }) => (
      <div className="text-sm font-medium text-muted-foreground capitalize">
        {(row.getValue("payment_method") || "-").toLowerCase()}
      </div>
    ),
  },
  {
    accessorKey: "reference_no",
    header: "Reference Number",
    cell: ({ row }) => (
      <div className="text-sm text-foreground/80 tabular-nums">
        {row.getValue("reference_no") || "-"}
      </div>
    ),
  },
  {
    id: "actions",
    cell: ({ row }) => {
      const expense = row.original;
      return (
        <div className="flex items-center justify-end gap-1">
          <Link href={`/expenses/${expense.id}`}>
            <Button variant="ghost" size="icon" className="h-8 w-8 rounded-xl hover:bg-emerald-500/5 transition-all">
              <Eye className="h-4 w-4 text-muted-foreground" />
            </Button>
          </Link>
          <Link href={`/expenses/${expense.id}/edit`}>
            <Button variant="ghost" size="icon" className="h-8 w-8 rounded-xl hover:bg-emerald-500/5 transition-all text-[#10b981]">
              <Pencil className="h-4 w-4" />
            </Button>
          </Link>
          <Button variant="ghost" size="icon" className="h-8 w-8 rounded-xl hover:bg-red-500/5 transition-all text-red-500" onClick={() => onDelete(expense.id)}>
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      );
    },
  },
];
