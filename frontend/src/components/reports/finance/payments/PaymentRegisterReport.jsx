"use client";

import { useAppSettings } from "@/app/hooks/useAppSettings";
import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { useReactToPrint } from "react-to-print";
import { PaymentVoucherPrintTemplate } from "@/components/Template/accounting/PaymentVoucherPrintTemplate";
import { startOfMonth, endOfMonth } from "date-fns";
import { format } from "@/lib/date-utils";
import {
    Activity,
    Building2,
    Calendar as CalendarIcon,
    ChevronDown,
    CreditCard,
    MoreHorizontal,
    Printer,
    Receipt,
    RefreshCw,
    TrendingUp,
    Users,
    Wallet,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@/components/ui/popover";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { AutoFitText } from "@/components/ui/auto-fit-text";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";

import { useSession } from "next-auth/react";
import { toast } from "sonner";
import { ResourceManagementLayout } from "@/components/general/resource-management-layout";

export default function PaymentRegisterReport() {
    const { data: session } = useSession();
    const { formatCurrency, formatDate, formatDateTime } = useAppSettings();
    const router = useRouter();

    const [selectedVoucherForPrint, setSelectedVoucherForPrint] = useState(null);
    const printVoucherRef = useRef(null);

    const handlePrintVoucher = useReactToPrint({
        contentRef: printVoucherRef,
        documentTitle: selectedVoucherForPrint ? `Payment_Voucher_${selectedVoucherForPrint.voucher_number}` : "Payment_Voucher",
    });

    const triggerPrintVoucher = (voucher) => {
        setSelectedVoucherForPrint(voucher);
        setTimeout(() => {
            handlePrintVoucher();
        }, 150);
    };

    const handleViewLedger = (item) => {
        if (item.entity_type === "supplier" || item.supplier_id || (item.type || "").includes("Supplier")) {
            const url = item.supplier_id 
                ? `/accounting/supplier-ledgers?supplierId=${item.supplier_id}`
                : `/accounting/supplier-ledgers`;
            router.push(url);
        } else {
            // Expense or other payment
            if (item.id) {
                router.push(`/expenses/${item.id}`);
            } else {
                router.push(`/expenses`);
            }
        }
    };

    const [date, setDate] = useState({
        from: startOfMonth(new Date()),
        to: endOfMonth(new Date()),
    });
    const [data, setData] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState("");
    const [filterType, setFilterType] = useState("all");

    const fetchData = useCallback(async () => {
        if (!session?.accessToken) return;
        setIsLoading(true);
        try {
            const queryParams = new URLSearchParams({
                start_date: date?.from ? format(date.from, 'yyyy-MM-dd') : '',
                end_date: date?.to ? format(date.to, 'yyyy-MM-dd') : '',
                type: filterType
            });

            const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/reports/finance/payments?${queryParams}`, {
                headers: { Authorization: `Bearer ${session.accessToken}` }
            });
            const result = await res.json();

            if (result.status === 'success') {
                setData(result.data || []);
            } else {
                toast.error(result.message || "Failed to fetch payment register");
            }
        } catch (error) {
            console.error("Error fetching report:", error);
            toast.error("Failed to load payment register");
        } finally {
            setIsLoading(false);
        }
    }, [session?.accessToken, date, filterType]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    const filteredData = useMemo(() => {
        if (!searchQuery) return data;
        const q = searchQuery.toLowerCase();
        return data.filter(item =>
            item.voucher_number?.toLowerCase().includes(q) ||
            item.payee?.toLowerCase().includes(q) ||
            item.type?.toLowerCase().includes(q)
        );
    }, [data, searchQuery]);

    const stats = useMemo(() => {
        const total = filteredData.reduce((sum, item) => sum + Number(item.total_amount), 0);
        const supplierTotal = filteredData
            .filter(i => (i.type || '').includes('Supplier'))
            .reduce((sum, item) => sum + Number(item.total_amount), 0);
        const expenseTotal = filteredData
            .filter(i => (i.type || '').includes('Expense'))
            .reduce((sum, item) => sum + Number(item.total_amount), 0);

        return { total, supplierTotal, expenseTotal, count: filteredData.length };
    }, [filteredData]);

    const isSupplier = (type) => (type || '').includes('Supplier');

    const columns = useMemo(() => [
        {
            accessorKey: "payee",
            header: "Payee",
            cell: ({ row }) => (
                <div className="flex items-center gap-3">
                    <div
                        className={cn(
                            "flex size-8 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold",
                            isSupplier(row.original.type)
                                ? "bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400"
                                : "bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400"
                        )}
                    >
                        {(row.original.payee || '?').substring(0, 1).toUpperCase()}
                    </div>
                    <div className="flex min-w-0 flex-col">
                        <span className="truncate text-[13px] font-medium text-foreground">
                            {row.original.payee || "Unknown"}
                        </span>
                        <span className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                            {isSupplier(row.original.type)
                                ? <Building2 className="size-3 shrink-0" />
                                : <Users className="size-3 shrink-0" />}
                            <span className="truncate">{row.original.type}</span>
                        </span>
                    </div>
                </div>
            )
        },
        {
            accessorKey: "date",
            header: "Date",
            cell: ({ row }) => (
                <div className="flex min-w-0 flex-col">
                    <span className="text-[13px] font-medium text-foreground">
                        {row.original.date ? (formatDateTime ? formatDateTime(row.original.date).split(' ')[0] : formatDate(row.original.date)) : "-"}
                    </span>
                    <span className="text-[11px] text-muted-foreground mt-0.5">
                        {row.original.date && formatDateTime ? (formatDateTime(row.original.date).split(' ').slice(1).join(' ') || "") : ""}
                    </span>
                </div>
            )
        },
        {
            accessorKey: "voucher_number",
            header: "Reference",
            cell: ({ row }) => (
                <div className="font-semibold text-sm text-foreground flex items-center gap-2 group-hover:text-emerald-600 transition-colors">
                    <Receipt className="size-3.5 opacity-40 text-muted-foreground group-hover:text-emerald-600" />
                    <span>{row.original.voucher_number || "-"}</span>
                </div>
            )
        },
        {
            accessorKey: "methods",
            header: "Payment Method",
            cell: ({ row }) => (
                <div className="flex flex-wrap gap-1.5">
                    {row.original.methods?.map((m, idx) => (
                        <Badge
                            key={idx}
                            variant="outline"
                            className="rounded-md border-border/70 bg-muted/40 px-2 py-0.5 text-[11px] font-medium capitalize text-foreground/80 shadow-none"
                        >
                            {m.method} &middot; <span className="ml-1 tabular-nums">{formatCurrency(m.amount)}</span>
                        </Badge>
                    ))}
                    {(!row.original.methods || row.original.methods.length === 0) && (
                        <span className="text-[11px] text-muted-foreground">-</span>
                    )}
                </div>
            )
        },
        {
            accessorKey: "total_amount",
            header: () => <div className="w-full text-right">Amount</div>,
            cell: ({ row }) => (
                <div className="text-right text-[13px] font-semibold tabular-nums text-foreground">
                    {formatCurrency(row.original.total_amount)}
                </div>
            )
        },
        {
            id: "actions",
            header: () => <div className="w-full text-right">Actions</div>,
            cell: ({ row }) => (
                <div className="flex justify-end">
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button
                                variant="ghost"
                                size="icon"
                                className="size-8 rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                            >
                                <MoreHorizontal className="size-4" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-44 rounded-lg border-border p-1 shadow-lg">
                            <DropdownMenuItem 
                                className="cursor-pointer text-xs font-medium"
                                onClick={() => triggerPrintVoucher(row.original)}
                            >
                                <Printer className="mr-2 size-3.5 text-muted-foreground" /> Print voucher
                            </DropdownMenuItem>
                            <DropdownMenuItem 
                                className="cursor-pointer text-xs font-medium"
                                onClick={() => handleViewLedger(row.original)}
                            >
                                <CreditCard className="mr-2 size-3.5 text-muted-foreground" /> View ledger
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            )
        }
    ], [formatCurrency, formatDate]);

    const statItems = [
        { label: "Total Outflow", value: formatCurrency(stats.total), desc: "Payments made this period", icon: Wallet, iconBg: "bg-slate-100 text-slate-700 dark:bg-slate-800/60 dark:text-slate-300" },
        { label: "Suppliers", value: formatCurrency(stats.supplierTotal), desc: "Supplier settlements", icon: Building2, iconBg: "bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400" },
        { label: "Expenses", value: formatCurrency(stats.expenseTotal), desc: "Operating expense payments", icon: TrendingUp, iconBg: "bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400" },
        { label: "Vouchers", value: stats.count, desc: "Payment records", icon: Activity, iconBg: "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400" }
    ];

    const exportData = useMemo(() => {
        return filteredData.map((item) => ({
            "Payee": item.payee || "Unknown",
            "Type": item.type,
            "Date": item.date ? formatDate(item.date) : "",
            "Voucher No": item.voucher_number,
            "Payment Methods": (item.methods || [])
                .map(m => `${m.method} ${formatCurrency(m.amount)}`)
                .join(", "),
            "Amount": Number(item.total_amount || 0),
        }));
    }, [filteredData, formatCurrency, formatDate]);

    return (
        <>
        <PaymentVoucherPrintTemplate
            ref={printVoucherRef}
            voucher={selectedVoucherForPrint}
        />
        <ResourceManagementLayout
            data={filteredData}
            columns={columns}
            isLoading={isLoading}
            headerTitle={
                <div className="flex items-center gap-3">
                    <div className="rounded-md border border-emerald-500/20 bg-emerald-500/10 p-2 text-emerald-600 dark:text-emerald-400">
                        <Receipt className="size-5" />
                    </div>
                    <div>
                        <h1 className="text-xl font-bold tracking-tight text-foreground">Payment Register</h1>
                        <p className="mt-0.5 text-sm text-muted-foreground">
                            Supplier settlements and operating expense payments
                        </p>
                    </div>
                </div>
            }
            statCardsComponent={
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                    {statItems.map((item) => (
                        <div
                            key={item.label}
                            className="flex items-center gap-3.5 sm:gap-4 rounded-xl border border-border bg-card p-4 sm:p-5 shadow-xs transition-all hover:shadow-md hover:border-emerald-500/30 min-w-0"
                        >
                            <div className={cn("shrink-0 self-start rounded-lg p-2.5 flex items-center justify-center", item.iconBg)}>
                                <item.icon className="size-5" />
                            </div>
                            <div className="flex min-w-0 flex-1 flex-col justify-center">
                                <p className="text-xs font-medium text-muted-foreground truncate" title={item.label}>{item.label}</p>
                                {isLoading ? (
                                    <Skeleton className="mt-1 h-7 w-28" />
                                ) : (
                                    <div className="mt-0.5 w-full min-w-0">
                                        <AutoFitText maxFontSize={24} minFontSize={13}>
                                            {item.value}
                                        </AutoFitText>
                                    </div>
                                )}
                                <p className="mt-0.5 text-[11px] text-muted-foreground truncate">{item.desc}</p>
                            </div>
                        </div>
                    ))}
                </div>
            }
            searchPlaceholder="Search payee, voucher or type..."
            onSearchChange={setSearchQuery}
            searchValue={searchQuery}
            // Filtering is done globally in `filteredData` (payee + voucher + type).
            // A column id that does not exist keeps the toolbar from also filtering
            // a single column, which would hide voucher/type matches.
            searchColumn="__global__"
            exportData={exportData}
            exportFileName="Payment_Register"
            storageKey="report-payment-register"
            isFiltered={filterType !== "all" || searchQuery !== ""}
            onClearFilters={() => {
                setFilterType("all");
                setSearchQuery("");
            }}
            extraActions={
                <Button
                    onClick={fetchData}
                    variant="outline"
                    size="icon"
                    className="h-9 w-9 border-border hover:border-emerald-200 hover:bg-emerald-50"
                    disabled={isLoading}
                >
                    <RefreshCw className={cn("size-4", isLoading && "animate-spin")} />
                </Button>
            }
            filterComponents={() => (
                <div className="flex flex-wrap items-end gap-3">
                    <div className="flex flex-col gap-1.5">
                        <label className="text-xs font-medium text-muted-foreground">Date range</label>
                        <Popover>
                            <PopoverTrigger asChild>
                                <Button
                                    variant="outline"
                                    className="h-9 w-[220px] justify-between gap-2 border-border bg-background text-xs font-normal hover:bg-muted"
                                >
                                    <span className="flex items-center gap-2">
                                        <CalendarIcon className="size-3.5 text-muted-foreground" />
                                        {date?.from
                                            ? (date.to
                                                ? <>{format(date.from, "MMM dd, yyyy")} - {format(date.to, "MMM dd, yyyy")}</>
                                                : format(date.from, "MMM dd, yyyy"))
                                            : "Select range"}
                                    </span>
                                    <ChevronDown className="size-3.5 opacity-50" />
                                </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto rounded-lg border-border p-0 shadow-xl" align="start">
                                <Calendar mode="range" selected={date} onSelect={setDate} numberOfMonths={2} />
                            </PopoverContent>
                        </Popover>
                    </div>

                    <div className="flex flex-col gap-1.5">
                        <label className="text-xs font-medium text-muted-foreground">Category</label>
                        <Select value={filterType} onValueChange={setFilterType}>
                            <SelectTrigger className="h-9 w-[190px] text-xs font-normal">
                                <SelectValue placeholder="All categories" />
                            </SelectTrigger>
                            <SelectContent className="rounded-lg border-border shadow-lg">
                                <SelectItem value="all" className="text-xs">All payments</SelectItem>
                                <SelectItem value="supplier" className="text-xs">Supplier settlements</SelectItem>
                                <SelectItem value="expense" className="text-xs">Operating expenses</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                </div>
            )}
        />
        </>
    );
}
