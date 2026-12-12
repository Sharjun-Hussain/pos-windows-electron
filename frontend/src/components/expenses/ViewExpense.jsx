"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import { 
  ArrowLeft, 
  Receipt, 
  Calendar, 
  Tag, 
  CreditCard, 
  User, 
  FileText, 
  Printer,
  Building2,
  ExternalLink,
  Edit,
  DollarSign,
  Clock,
  CheckCircle2,
  Paperclip
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";
import { format } from "@/lib/date-utils";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { useReactToPrint } from "react-to-print";
import { PaymentVoucherPrintTemplate } from "@/components/Template/accounting/PaymentVoucherPrintTemplate";

export default function ViewExpense({ id }) {
  const router = useRouter();
  const { data: session } = useSession();
  const { formatCurrency } = useAppSettings();
  const [expense, setExpense] = useState(null);
  const [loading, setLoading] = useState(true);

  const printVoucherRef = useRef(null);
  const handlePrint = useReactToPrint({
    contentRef: printVoucherRef,
    documentTitle: expense?.reference_no ? `Expense_Voucher_${expense.reference_no}` : "Expense_Voucher",
  });

  useEffect(() => {
    async function fetchExpense() {
      if (!session?.accessToken || !id) return;
      try {
        setLoading(true);
        const response = await fetch(
          `${process.env.NEXT_PUBLIC_API_BASE_URL}/expenses/${id}`,
          {
            headers: { Authorization: `Bearer ${session.accessToken}` },
          }
        );
        const data = await response.json();
        if (data.status === "success") {
          setExpense(data.data);
        } else {
          throw new Error(data.message || "Failed to fetch expense");
        }
      } catch (error) {
        console.error(error);
        toast.error(error.message);
      } finally {
        setLoading(false);
      }
    }
    fetchExpense();
  }, [session, id]);

  if (loading) {
    return (
      <div className="flex h-[350px] items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-600"></div>
      </div>
    );
  }

  if (!expense) {
    return (
      <div className="flex flex-col items-center justify-center h-[350px] gap-3">
        <p className="text-sm text-muted-foreground">Expense record not found.</p>
        <Button size="sm" variant="outline" onClick={() => router.back()}>
          <ArrowLeft className="mr-1.5 h-3.5 w-3.5" /> Go Back
        </Button>
      </div>
    );
  }

  const formatDateSafe = (dateStr, formatStr) => {
    if (!dateStr) return "N/A";
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return "N/A";
    return format(date, formatStr);
  };

  const displayRef = expense.reference_no || `EXP-${expense.id.substring(0, 8).toUpperCase()}`;

  const voucherData = {
    id: expense.id,
    voucher_number: displayRef,
    date: expense.expense_date,
    payee: expense.category?.name || "Operating Expense",
    type: "Operating Expense",
    total_amount: expense.amount,
    status: "Completed",
    notes: expense.notes,
    methods: expense.payment_methods?.length > 0 
      ? expense.payment_methods.map(m => ({ method: m.payment_method, amount: m.amount }))
      : [{ method: expense.payment_method || "cash", amount: expense.amount }]
  };

  return (
    <div className="p-4 sm:p-6 space-y-4">
      {/* Hidden Voucher Print Engine */}
      <PaymentVoucherPrintTemplate
        ref={printVoucherRef}
        voucher={voucherData}
      />

      {/* Top Banner & Action Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-card border border-border rounded-xl p-3 sm:px-4 sm:py-3 shadow-xs">
        <div className="flex items-center gap-3 min-w-0">
          <div className="size-9 rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 flex items-center justify-center shrink-0">
            <Receipt className="size-4.5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-base sm:text-lg font-bold tracking-tight text-foreground truncate">
                {displayRef}
              </h1>
              <Badge variant="outline" className="text-[11px] font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20 gap-1 px-2 py-0.5">
                <CheckCircle2 className="size-3" /> Completed
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              Disbursed on {formatDateSafe(expense.expense_date, "MMMM dd, yyyy")}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={handlePrint}
            className="h-8 text-xs font-medium gap-1.5 border-border shadow-xs"
          >
            <Printer className="size-3.5 text-muted-foreground" />
            Print Voucher
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => router.push(`/expenses/${expense.id}/edit`)}
            className="h-8 text-xs font-medium gap-1.5 border-border hover:border-emerald-500/30 hover:text-emerald-600 shadow-xs"
          >
            <Edit className="size-3.5" />
            Edit
          </Button>
        </div>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-card rounded-xl p-4 border border-border shadow-xs flex items-center gap-3.5 min-w-0">
          <div className="size-10 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 flex items-center justify-center shrink-0">
            <DollarSign className="size-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider truncate">Total Paid</p>
            <p className="text-lg sm:text-xl font-bold text-rose-600 tabular-nums truncate">
              {formatCurrency(expense.amount)}
            </p>
          </div>
        </div>

        <div className="bg-card rounded-xl p-4 border border-border shadow-xs flex items-center gap-3.5 min-w-0">
          <div className="size-10 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 flex items-center justify-center shrink-0">
            <Tag className="size-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider truncate">Category</p>
            <p className="text-sm font-semibold text-foreground truncate" title={expense.category?.name || "Uncategorized"}>
              {expense.category?.name || "Uncategorized"}
            </p>
          </div>
        </div>

        <div className="bg-card rounded-xl p-4 border border-border shadow-xs flex items-center gap-3.5 min-w-0">
          <div className="size-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center justify-center shrink-0">
            <CreditCard className="size-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider truncate">Payment Mode</p>
            <p className="text-sm font-semibold text-foreground capitalize truncate">
              {expense.payment_method?.replace(/_/g, " ") || "Cash"}
            </p>
          </div>
        </div>

        <div className="bg-card rounded-xl p-4 border border-border shadow-xs flex items-center gap-3.5 min-w-0">
          <div className="size-10 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 flex items-center justify-center shrink-0">
            <Building2 className="size-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider truncate">Serving Branch</p>
            <p className="text-sm font-semibold text-foreground truncate" title={expense.branch?.name || "Main Branch"}>
              {expense.branch?.name || "Main Branch"}
            </p>
          </div>
        </div>
      </div>

      {/* Main Grid: Details + Receipt */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Left Section: 2 Columns */}
        <div className="lg:col-span-2 space-y-4">
          <Card className="border border-border shadow-xs rounded-xl overflow-hidden bg-card">
            <div className="px-4 py-3 border-b border-border bg-muted/20 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="size-7 rounded-lg bg-indigo-50 dark:bg-indigo-950/70 border border-indigo-200 dark:border-indigo-800 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                  <FileText className="size-3.5" />
                </div>
                <div>
                  <h3 className="text-xs font-semibold text-foreground tracking-tight leading-none">
                    Disbursement Particulars
                  </h3>
                  <p className="text-[10px] text-muted-foreground mt-0.5 leading-none">
                    Payment details & audit trail
                  </p>
                </div>
              </div>
              <Badge variant="outline" className="font-mono text-[11px] font-medium bg-background border-border text-foreground px-2 py-0.5">
                {displayRef}
              </Badge>
            </div>
            <CardContent className="p-4 space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3 rounded-lg bg-muted/30 border border-border/50">
                  <span className="text-[11px] text-muted-foreground block mb-0.5">Payment Date</span>
                  <span className="text-xs font-semibold text-foreground">
                    {formatDateSafe(expense.expense_date, "MMM dd, yyyy")}
                  </span>
                </div>

                <div className="p-3 rounded-lg bg-muted/30 border border-border/50">
                  <span className="text-[11px] text-muted-foreground block mb-0.5">Recorded By</span>
                  <span className="text-xs font-semibold text-foreground">
                    {expense.recorded_by_user?.name || "System"}
                  </span>
                </div>

                <div className="p-3 rounded-lg bg-muted/30 border border-border/50">
                  <span className="text-[11px] text-muted-foreground block mb-0.5">Last Updated</span>
                  <span className="text-xs font-semibold text-foreground">
                    {formatDateSafe(expense.updated_at || expense.updatedAt, "MMM dd, yyyy hh:mm a")}
                  </span>
                </div>
              </div>

              {/* Multi-payment methods breakdown (if split payment) */}
              {expense.payment_methods?.length > 1 && (
                <div className="pt-2 border-t border-border/60">
                  <p className="text-xs font-semibold text-muted-foreground mb-1.5">Payment Split Breakdown</p>
                  <div className="space-y-1">
                    {expense.payment_methods.map((pm, idx) => (
                      <div key={idx} className="flex justify-between items-center text-xs py-1.5 px-3 rounded bg-muted/20 border border-border/40">
                        <span className="capitalize font-medium text-foreground">{pm.payment_method}</span>
                        <span className="font-bold tabular-nums text-foreground">{formatCurrency(pm.amount)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Note / Remarks */}
              <div className="p-3.5 rounded-lg bg-muted/20 border border-border/60">
                <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide mb-1">
                  Description / Remarks
                </p>
                <p className="text-xs text-foreground/90 leading-relaxed whitespace-pre-wrap font-sans">
                  {expense.notes || "No additional remarks recorded for this payment."}
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Cheque Details (if paid by cheque) */}
          {expense.payment_method === "cheque" && (
            <Card className="border border-border shadow-xs rounded-xl overflow-hidden bg-card">
            <div className="px-4 py-3 border-b border-border bg-muted/20 flex items-center gap-2.5">
              <div className="size-7 rounded-lg bg-blue-50 dark:bg-blue-950/70 border border-blue-200 dark:border-blue-800 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                <CreditCard className="size-3.5" />
              </div>
              <div>
                <h3 className="text-xs font-semibold text-foreground tracking-tight leading-none">
                  Cheque Details
                </h3>
                <p className="text-[10px] text-muted-foreground mt-0.5 leading-none">
                  Banking settlement instrument
                </p>
              </div>
            </div>
              <CardContent className="p-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <p className="text-[11px] text-muted-foreground">Bank Name</p>
                  <p className="font-semibold text-foreground mt-0.5">{expense.cheque_details?.bank_name || "—"}</p>
                </div>
                <div>
                  <p className="text-[11px] text-muted-foreground">Cheque Number</p>
                  <p className="font-semibold text-foreground font-mono mt-0.5">{expense.cheque_details?.cheque_number || "—"}</p>
                </div>
                <div>
                  <p className="text-[11px] text-muted-foreground">Cheque Date</p>
                  <p className="font-semibold text-foreground mt-0.5">{expense.cheque_details?.cheque_date || "—"}</p>
                </div>
                <div>
                  <p className="text-[11px] text-muted-foreground">Payee</p>
                  <p className="font-semibold text-foreground mt-0.5">{expense.cheque_details?.payee_payor_name || "—"}</p>
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Right Section: Attached Receipt */}
        <div>
          <Card className="border border-border shadow-xs rounded-xl overflow-hidden bg-card">
            <div className="px-4 py-3 border-b border-border bg-muted/20 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="size-7 rounded-lg bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-200 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <Paperclip className="size-3.5" />
                </div>
                <div>
                  <h3 className="text-xs font-semibold text-foreground tracking-tight leading-none">
                    Receipt Attachment
                  </h3>
                  <p className="text-[10px] text-muted-foreground mt-0.5 leading-none">
                    Uploaded voucher proof
                  </p>
                </div>
              </div>
              {expense.receipt_image && (
                <Badge variant="outline" className="text-[10px] font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20 px-1.5 py-0">
                  Attached
                </Badge>
              )}
            </div>
            <CardContent className="p-4">
              {expense.receipt_image ? (
                <div className="space-y-3">
                  <div className="rounded-lg border border-border/60 bg-muted/30 flex items-center justify-center overflow-hidden p-2">
                    <img 
                      src={`${process.env.NEXT_PUBLIC_IMAGE_BASE_URL}/${expense.receipt_image}`} 
                      alt="Expense Receipt" 
                      className="object-contain max-h-56 rounded"
                    />
                  </div>
                  <Button variant="outline" size="sm" className="w-full text-xs font-medium h-8 border-border gap-1.5 shadow-xs" asChild>
                    <a href={`${process.env.NEXT_PUBLIC_IMAGE_BASE_URL}/${expense.receipt_image}`} target="_blank" rel="noopener noreferrer">
                      <ExternalLink className="size-3.5" />
                      View Full Size
                    </a>
                  </Button>
                </div>
              ) : (
                <div className="py-10 flex flex-col items-center justify-center gap-2 text-muted-foreground/60">
                  <Receipt className="size-9 stroke-1" />
                  <p className="text-xs font-medium">No receipt uploaded</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
