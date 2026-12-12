"use client"
import { useState, useEffect, useCallback, useMemo } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Wallet,
  Receipt,
  TrendingDown,
  Calendar,
  Plus,
  Search,
  RefreshCcw,
  Download,
  Tag,
  CreditCard,
  Hash,
  Users,
  Check,
  ChevronsUpDown,
  TrendingUp,
  X
} from "lucide-react";
import { cn } from "@/lib/utils";
import { usePermission } from "@/hooks/use-permission";
import { MODULES } from "@/lib/permissions";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { ResourceManagementLayout } from "@/components/general/resource-management-layout";
import { PageHeader } from "@/components/general/page-header";
import { AVAILABLE_PAYMENTS } from "@/lib/constants";

import { Button } from "@/components/ui/button";
import { 
  Popover, 
  PopoverContent, 
  PopoverTrigger 
} from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { getExpenseColumns } from "./expense-column";

export default function ExpenseManagement({ defaultOrigin = "all", hideOriginFilter = false }) {
  const { data: session, status } = useSession();
  const router = useRouter();
  const { canCreate, canUpdate, canDelete } = usePermission();
  const { EXPENSE } = MODULES;
  const { formatCurrency, pos } = useAppSettings();
  const activeMethods = pos?.activePaymentMethods || ["cash", "card"];


  const [expenses, setExpenses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [expenseToDelete, setExpenseToDelete] = useState(null);
  
  const [filters, setFilters] = useState({
    category_id: "all",
    payment_method: "all",
    origin: defaultOrigin,
    search: ""
  });

  const fetchCategories = useCallback(async () => {
    if (!session?.accessToken) return;
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/expense-categories?size=100`, {
        headers: { Authorization: `Bearer ${session.accessToken}` },
      });
      const result = await response.json();
      if (result.status === "success") {
        setCategories(result.data.data || result.data || []);
      }
    } catch (error) {
      console.error("Failed to fetch expense categories", error);
    }
  }, [session?.accessToken]);

  const fetchExpenses = useCallback(async () => {
    if (!session?.accessToken) return;
    try {
      setLoading(true);
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/expenses`, {
        headers: { Authorization: `Bearer ${session.accessToken}` },
      });
      if (!response.ok) throw new Error("Failed to fetch expenses");
      const data = await response.json();
      if (data.status === "success") {
        const rawData = data?.data?.data || data?.data || [];
        setExpenses(rawData.map(item => {
          let origin = "POS";
          // Check multiple possible note fields the backend might return
          const noteRaw = item.note || item.notes || "";
          const cleanNote = noteRaw.trim();
          
          if (cleanNote.includes("[DARAZ]")) {
            origin = "Daraz";
          } else if (cleanNote.includes("[POST-OFFICE]")) {
            origin = "Post Office";
          } else if (cleanNote.includes("[POS]")) {
            origin = "POS";
          }

          return {
            ...item,
            date: item.expense_date,
            category_name: item.category?.name || "Uncategorized",
            origin,
            cleanNote: cleanNote.replace(/\[(DARAZ|POST-OFFICE|POS)\]/g, "").trim()
          };
        }));
      } else {
        throw new Error(data.message || "Failed to fetch expenses");
      }
    } catch (err) {
      console.error(err);
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [session?.accessToken]);

  useEffect(() => {
    if (status === "authenticated") {
      fetchExpenses();
      fetchCategories();
    }
  }, [status, session, fetchExpenses, fetchCategories]);

  const handleEdit = (expense) => router.push(`/expenses/${expense.id}/edit`);
  const handleView = (expense) => router.push(`/expenses/${expense.id}`);
  const handleDeleteTrigger = (id) => setExpenseToDelete(id);
  
  const confirmDelete = async () => {
    if (!expenseToDelete) return;
    toast.promise(
      fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/expenses/${expenseToDelete}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${session.accessToken}` },
      }).then((res) => {
        if (!res.ok) throw new Error("Delete failed");
        fetchExpenses();
      }).finally(() => {
        setExpenseToDelete(null);
      }),
      { loading: "Deleting...", success: "Expense deleted!", error: "Failed to delete expense." }
    );
  };

  const columns = useMemo(() => getExpenseColumns({ 
    onEdit: handleEdit, 
    onDelete: handleDeleteTrigger, 
    onView: handleView,
    formatCurrency
  }), [session?.accessToken, formatCurrency]);

  const handleClearFilters = () => {
    setFilters({
      category_id: "all",
      payment_method: "all",
      origin: defaultOrigin,
      search: ""
    });
  };

  const selectedCategoryName = categories.find(c => c.id === filters.category_id)?.name || "All Categories";
  const isFiltered = filters.category_id !== "all" || filters.payment_method !== "all" || filters.origin !== defaultOrigin || !!filters.search;
  
  const filteredExpenses = useMemo(() => {
    if (filters.origin === "all") return expenses;
    return expenses.filter(e => e.origin.toLowerCase().replace(/ /g, '-') === filters.origin.toLowerCase());
  }, [expenses, filters.origin]);

  const totalExpenses = filteredExpenses.reduce((acc, e) => acc + parseFloat(e.amount || 0), 0);
  const thisMonthTotal = useMemo(() => {
    const now = new Date();
    return filteredExpenses
      .filter(e => {
        const d = new Date(e.date || e.expense_date);
        return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
      })
      .reduce((acc, e) => acc + parseFloat(e.amount || 0), 0);
  }, [filteredExpenses]);

  const stats = useMemo(() => {
    return [
      {
        label: "Total Expenses",
        val: formatCurrency(totalExpenses),
        icon: TrendingDown,
        gradient: "from-red-600 to-rose-500",
        desc: "All-time cost outflow",
      },
      {
        label: "This Month",
        val: formatCurrency(thisMonthTotal),
        icon: Calendar,
        gradient: "from-orange-600 to-amber-500",
        desc: "Current month totals",
      },
      {
        label: "Total Records",
        val: filteredExpenses.length,
        icon: Receipt,
        gradient: "from-blue-600 to-indigo-500",
        desc: "Individual entries",
      },
      {
        label: "Categories",
        val: new Set(filteredExpenses.map(e => e.category_name)).size,
        icon: Tag,
        gradient: "from-purple-600 to-violet-500",
        desc: "Distinct cost types",
      },
    ];
  }, [filteredExpenses, totalExpenses, thisMonthTotal, formatCurrency]);

  const exportData = useMemo(() => {
    if (!filteredExpenses || filteredExpenses.length === 0) return [];
    return filteredExpenses.map((e) => ({
      "Date": e.date,
      "Category": e.category_name,
      "Origin": e.origin,
      "Amount": e.amount,
      "Payment Method": e.payment_method,
      "Reference #": e.reference_no,
    }));
  }, [filteredExpenses]);

  return (
    <>
    <ResourceManagementLayout
      data={filteredExpenses}
      columns={columns}
      isLoading={loading}
      isFiltered={isFiltered}
      onClearFilters={handleClearFilters}
      headerTitle={
        <PageHeader
          title="Expense Registry"
          icon={Receipt}
        />
      }
      addButtonLabel="Add Expense"
      onAddClick={canCreate(EXPENSE) ? () => router.push(`/expenses/new?origin=${defaultOrigin}`) : null}
      onExportClick={null}
      exportData={exportData}
      exportFileName="Expenses_Registry"
      searchLabel="Search Expenses"
      searchPlaceholder="Filter by reference #, category..."
      searchColumn="reference_no"
      statCardsComponent={
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {stats.map((card, idx) => (
            <div 
              key={idx} 
              className="bg-card rounded-xl p-6 border border-border shadow-xs flex items-center gap-4 animate-in fade-in slide-in-from-bottom-2 duration-300"
            >
              <div className={`p-3 rounded-lg bg-linear-to-br ${card.gradient} text-white shadow-sm`}>
                <card.icon className="w-5 h-5" />
              </div>
              <div className="flex flex-col">
                <p className="text-[12px] font-medium text-muted-foreground uppercase tracking-wider">{card.label}</p>
                <h3 className="text-2xl font-bold text-foreground tabular-nums leading-none mt-1">
                  {card.val}
                </h3>
              </div>
            </div>
          ))}
        </div>
      }
      filterComponents={(table) => (
        <div className="flex flex-col md:flex-row gap-4 items-end">
          {!hideOriginFilter && (
            <div className="flex flex-col gap-2 w-full md:w-[200px]">
              <div className="flex items-center gap-1.5 ml-1">
                <Hash className="size-3.5 text-orange-600/70" />
                <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground/60">Origin</label>
              </div>
              <Select 
                value={filters.origin} 
                onValueChange={(v) => {
                  setFilters(prev => ({ ...prev, origin: v }))
                }}
              >
                <SelectTrigger className="h-10 font-medium text-[13px] shadow-sm">
                  <SelectValue placeholder="All Origins" />
                </SelectTrigger>
                <SelectContent className="rounded-xl border border-border shadow-lg">
                  <SelectItem value="all" className="text-[13px]">Any Origin</SelectItem>
                  <SelectItem value="pos" className="text-[13px]">POS (In-Store)</SelectItem>
                  <SelectItem value="daraz" className="text-[13px]">Daraz E-Commerce</SelectItem>
                  <SelectItem value="post-office" className="text-[13px]">Post Office</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}
          <div className="flex flex-col gap-2 w-full md:w-[280px]">
            <div className="flex items-center gap-1.5 ml-1">
              <Tag className="size-3.5 text-red-600/70" />
              <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground/60">Category</label>
            </div>
            <Popover open={categoryOpen} onOpenChange={setCategoryOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  role="combobox"
                  aria-expanded={categoryOpen}
                  className="w-full h-10 justify-between font-medium text-[13px] shadow-sm transition-all"
                >
                  <span className="truncate">{selectedCategoryName}</span>
                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-[280px] p-0 rounded-xl border border-border shadow-lg" align="start">
                <Command>
                  <CommandInput placeholder="Search category..." className="h-9 text-[13px]" />
                  <CommandList className="max-h-[300px]">
                    <CommandEmpty className="py-4 text-[12px] text-muted-foreground text-center">No category found.</CommandEmpty>
                    <CommandGroup>
                      <CommandItem
                        value="all"
                        onSelect={() => {
                          setFilters(prev => ({ ...prev, category_id: "all" }))
                          setCategoryOpen(false)
                        }}
                        className="text-[13px] py-2 cursor-pointer"
                      >
                        <Check className={cn("mr-2 h-4 w-4 text-red-600", filters.category_id === "all" ? "opacity-100" : "opacity-0")} />
                        All Categories
                      </CommandItem>
                      {categories.map((c) => (
                        <CommandItem
                          key={c.id}
                          value={c.name}
                          onSelect={() => {
                            setFilters(prev => ({ ...prev, category_id: c.id }))
                            setCategoryOpen(false)
                          }}
                          className="text-[13px] py-2 cursor-pointer"
                        >
                          <Check className={cn("mr-2 h-4 w-4 text-red-600", filters.category_id === c.id ? "opacity-100" : "opacity-0")} />
                          {c.name}
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </div>

          <div className="flex flex-col gap-2 w-full md:w-[200px]">
            <div className="flex items-center gap-1.5 ml-1">
              <CreditCard className="size-3.5 text-red-600/70" />
              <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground/60">Payment</label>
            </div>
            <Select 
              value={filters.payment_method} 
              onValueChange={(v) => {
                setFilters(prev => ({ ...prev, payment_method: v }))
                table.getColumn("payment_method")?.setFilterValue(v === "all" ? undefined : v)
              }}
            >
              <SelectTrigger className="h-10 font-medium text-[13px] shadow-sm">
                <SelectValue placeholder="All Methods" />
              </SelectTrigger>
              <SelectContent className="rounded-xl border border-border shadow-lg">
                <SelectItem value="all" className="text-[13px]">All Methods</SelectItem>
                {AVAILABLE_PAYMENTS.filter(p => activeMethods.includes(p.id)).map(p => (
                  <SelectItem key={p.id} value={p.id} className="text-[13px]">
                    <div className="flex items-center gap-2">
                      <p.icon className="h-3.5 w-3.5 text-muted-foreground" />
                      <span>{p.label}</span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      )}
    />
    
    <AlertDialog open={!!expenseToDelete} onOpenChange={(open) => !open && setExpenseToDelete(null)}>
      <AlertDialogContent className="rounded-xl">
        <AlertDialogHeader>
          <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
          <AlertDialogDescription>
            This action cannot be undone. This will permanently delete the expense record
            and remove its corresponding transactions from the ledger.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className="h-10">Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={confirmDelete} className="h-10 bg-red-600 hover:bg-red-700 text-white">
            Delete Expense
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    </>
  );
}
