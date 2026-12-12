"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { toast } from "sonner";
import { format } from "@/lib/date-utils";
import { 
  Loader2, 
  Save, 
  Calendar as CalendarIcon, 
  Upload, 
  Receipt,
  FileEdit,
  Building2,
  Tag,
  CreditCard as CardIcon,
  DollarSign,
  Paperclip,
  CheckCircle2,
  X
} from "lucide-react";
import { AVAILABLE_PAYMENTS } from "@/lib/constants";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import { useAppSettings } from "@/app/hooks/useAppSettings";

const formSchema = z.object({
  date: z.date({ required_error: "Date is required" }),
  category_id: z.string().min(1, "Category is required"),
  amount: z.coerce.number().min(0.01, "Amount must be greater than 0"),
  payment_method: z.string().min(1, "Payment method is required"),
  reference_no: z.string().optional(),
  note: z.string().optional(),
  attachment: z.any().optional(),
  cheque_details: z.object({
    bank_name: z.string().optional(),
    cheque_number: z.string().optional(),
    cheque_date: z.string().optional(),
    payee_payor_name: z.string().optional(),
  }).optional(),
});

export default function EditExpense({ id }) {
  const router = useRouter();
  const { data: session } = useSession();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [categories, setCategories] = useState([]);
  const [initialData, setInitialData] = useState(null);
  const { formatCurrency, pos } = useAppSettings();
  const activeMethods = pos?.activePaymentMethods || ["cash", "card"];

  const form = useForm({
    resolver: zodResolver(formSchema),
    defaultValues: {
      date: new Date(),
      category_id: "",
      amount: 0,
      payment_method: "cash",
      reference_no: "",
      note: "",
      cheque_details: {
        bank_name: "",
        cheque_number: "",
        cheque_date: "",
        payee_payor_name: "",
      },
    },
  });

  useEffect(() => {
    async function fetchData() {
      if (!session?.accessToken || !id) return;
      try {
        setFetching(true);
        const catRes = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/expense-categories`, {
          headers: { Authorization: `Bearer ${session.accessToken}` },
        });
        const catData = await catRes.json();
        if (catData.status === "success") {
          setCategories(catData?.data?.data || catData?.data || []);
        }

        const expRes = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/expenses/${id}`, {
          headers: { Authorization: `Bearer ${session.accessToken}` },
        });
        const expData = await expRes.json();
        if (expData.status === "success") {
          const exp = expData.data;
          setInitialData(exp);
          form.reset({
            date: new Date(exp.expense_date),
            category_id: exp.category_id?.toString() || exp.expense_category_id?.toString() || "",
            amount: parseFloat(exp.amount),
            payment_method: exp.payment_method || "cash",
            reference_no: exp.reference_no || "",
            note: exp.notes || "",
            cheque_details: exp.cheque_details || {
              bank_name: "",
              cheque_number: "",
              cheque_date: "",
              payee_payor_name: "",
            },
          });
        }
      } catch (error) {
        console.error(error);
        toast.error("Failed to load expense data");
      } finally {
        setFetching(false);
      }
    }
    fetchData();
  }, [session, id, form]);

  async function onSubmit(data) {
    try {
      setIsSubmitting(true);
      const payload = {
        ...data,
        expense_date: format(data.date, "yyyy-MM-dd"),
        notes: data.note,
        expense_category_id: data.category_id
      };
      
      const formData = new FormData();
      formData.append("data", JSON.stringify(payload));
      if (data.attachment) {
        formData.append("attachment", data.attachment);
      }
      
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/expenses/${id}`,
        {
          method: "PUT",
          headers: {
            Authorization: `Bearer ${session?.accessToken}`,
          },
          body: formData,
        }
      );

      const result = await response.json();

      if (!response.ok || result.status !== "success") {
        throw new Error(result.message || "Failed to update expense");
      }

      toast.success("Expense updated successfully");
      router.push(`/expenses/${id}`);
    } catch (error) {
      console.error(error);
      toast.error(error.message || "Failed to update expense");
    } finally {
      setIsSubmitting(false);
    }
  }

  if (fetching) {
    return (
      <div className="flex h-[350px] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-emerald-600" />
      </div>
    );
  }

  const displayRef = initialData?.reference_no || `EXP-${initialData?.id?.substring(0, 8)?.toUpperCase()}`;
  const watchedAmount = Number(form.watch("amount") || 0);

  return (
    <div className="p-4 sm:p-6 space-y-4">
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          {/* Top Banner & Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-card border border-border rounded-xl p-3 sm:px-4 sm:py-3 shadow-xs">
            <div className="flex items-center gap-3 min-w-0">
              <div className="size-9 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center justify-center shrink-0">
                <FileEdit className="size-4.5" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-base sm:text-lg font-bold tracking-tight text-foreground truncate">
                    Edit {displayRef}
                  </h1>
                  <Badge variant="outline" className="text-[11px] font-semibold bg-indigo-500/10 text-indigo-700 dark:text-indigo-400 border-indigo-500/20 px-2 py-0.5">
                    Modifying Record
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Update expenditure details, category, or replacement receipt
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
              <Button
                variant="outline"
                size="sm"
                type="button"
                onClick={() => router.push(`/expenses/${id}`)}
                disabled={isSubmitting}
                className="h-8 text-xs font-medium border-border shadow-xs"
              >
                Cancel
              </Button>
              <Button 
                type="submit" 
                size="sm"
                className="h-8 text-xs font-medium gap-1.5 shadow-xs bg-emerald-600 hover:bg-emerald-700 text-white"
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Save className="size-3.5" />
                )}
                {isSubmitting ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </div>

          {/* Form Content Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Left 2 Columns: Main Input Particulars */}
            <div className="lg:col-span-2 space-y-4">
              <Card className="border border-border shadow-xs rounded-xl overflow-hidden bg-card">
                <div className="px-4 py-3 border-b border-border bg-muted/20 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="size-7 rounded-lg bg-indigo-50 dark:bg-indigo-950/70 border border-indigo-200 dark:border-indigo-800 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                      <FileEdit className="size-3.5" />
                    </div>
                    <div>
                      <h3 className="text-xs font-semibold text-foreground tracking-tight leading-none">
                        Expense Details
                      </h3>
                      <p className="text-[10px] text-muted-foreground mt-0.5 leading-none">
                        Modify core financial fields
                      </p>
                    </div>
                  </div>
                  <Badge variant="outline" className="font-mono text-[11px] font-medium bg-background border-border text-foreground px-2 py-0.5">
                    {displayRef}
                  </Badge>
                </div>

                <CardContent className="p-4 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Date Picker */}
                    <FormField
                      control={form.control}
                      name="date"
                      render={({ field }) => (
                        <FormItem className="flex flex-col">
                          <FormLabel className="text-xs font-medium text-foreground">Expense Date</FormLabel>
                          <Popover>
                            <PopoverTrigger asChild>
                              <FormControl>
                                <Button
                                  variant="outline"
                                  className={cn(
                                    "w-full h-9 pl-3 text-left text-xs font-normal border-input hover:border-accent bg-background rounded-lg shadow-xs",
                                    !field.value && "text-muted-foreground"
                                  )}
                                >
                                  {field.value ? format(field.value, "MMM dd, yyyy") : <span>Pick a date</span>}
                                  <CalendarIcon className="ml-auto h-3.5 w-3.5 opacity-50" />
                                </Button>
                              </FormControl>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto p-0" align="start">
                              <Calendar
                                mode="single"
                                selected={field.value}
                                onSelect={field.onChange}
                                disabled={(date) => date > new Date() || date < new Date("1900-01-01")}
                                initialFocus
                              />
                            </PopoverContent>
                          </Popover>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    {/* Category */}
                    <FormField
                      control={form.control}
                      name="category_id"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-medium text-foreground">Category</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value}>
                            <FormControl>
                              <SelectTrigger className="h-9 border-input text-xs rounded-lg shadow-xs">
                                <SelectValue placeholder="Select a category" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent className="rounded-lg shadow-lg">
                              {categories.map((cat) => (
                                <SelectItem key={cat.id} value={cat.id.toString()} className="text-xs">
                                  {cat.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    {/* Amount */}
                    <FormField
                      control={form.control}
                      name="amount"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-medium text-foreground">Amount Paid</FormLabel>
                          <FormControl>
                            <Input 
                              type="number" 
                              step="0.01" 
                              className="h-9 border-input text-xs rounded-lg shadow-xs focus-visible:ring-emerald-500 font-semibold"
                              {...field} 
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    {/* Payment Mode */}
                    <FormField
                      control={form.control}
                      name="payment_method"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-medium text-foreground">Payment Mode</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value}>
                            <FormControl>
                              <SelectTrigger className="h-9 border-input text-xs bg-background rounded-lg shadow-xs">
                                <SelectValue placeholder="Select method" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent className="rounded-lg shadow-lg">
                              {AVAILABLE_PAYMENTS.filter(p => activeMethods.includes(p.id)).map((p) => (
                                <SelectItem key={p.id} value={p.id} className="text-xs">
                                  <div className="flex items-center gap-2">
                                    <p.icon className="h-3.5 w-3.5 text-muted-foreground" />
                                    <span>{p.label}</span>
                                  </div>
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    {/* Reference */}
                    <FormField
                      control={form.control}
                      name="reference_no"
                      render={({ field }) => (
                        <FormItem className="sm:col-span-2">
                          <FormLabel className="text-xs font-medium text-foreground">Reference / Invoice #</FormLabel>
                          <FormControl>
                            <Input placeholder="Invoice #, Receipt #, Voucher #" className="h-9 border-input text-xs rounded-lg shadow-xs focus-visible:ring-emerald-500" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    {/* Note / Remarks */}
                    <FormField
                      control={form.control}
                      name="note"
                      render={({ field }) => (
                        <FormItem className="sm:col-span-2">
                          <FormLabel className="text-xs font-medium text-foreground">Expenditure Note / Description</FormLabel>
                          <FormControl>
                            <Textarea 
                              className="resize-none min-h-[80px] border-input text-xs rounded-lg bg-background shadow-xs focus-visible:ring-emerald-500"
                              placeholder="Add reason, itemization or notes..."
                              {...field} 
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </CardContent>
              </Card>

              {/* Cheque Details (if payment_method === 'cheque') */}
              {form.watch("payment_method") === "cheque" && (
                <Card className="border border-border shadow-xs rounded-xl overflow-hidden bg-card">
                  <div className="px-4 py-3 border-b border-border bg-muted/20 flex items-center gap-2.5">
                    <div className="size-7 rounded-lg bg-blue-50 dark:bg-blue-950/70 border border-blue-200 dark:border-blue-800 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                      <CardIcon className="size-3.5" />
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
                  <CardContent className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <FormField
                      control={form.control}
                      name="cheque_details.bank_name"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-medium">Bank Name</FormLabel>
                          <FormControl>
                            <Input placeholder="e.g. Commercial Bank" className="h-9 text-xs rounded-lg" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="cheque_details.cheque_number"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-medium">Cheque Number</FormLabel>
                          <FormControl>
                            <Input placeholder="e.g. CHQ-10023" className="h-9 text-xs rounded-lg font-mono" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="cheque_details.cheque_date"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-medium">Cheque Date</FormLabel>
                          <FormControl>
                            <Input type="date" className="h-9 text-xs rounded-lg" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="cheque_details.payee_payor_name"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-medium">Payee Name</FormLabel>
                          <FormControl>
                            <Input placeholder="Payee name" className="h-9 text-xs rounded-lg" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </CardContent>
                </Card>
              )}
            </div>

            {/* Right Column: Receipt Upload & Preview */}
            <div className="space-y-4">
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
                        Upload or replace receipt
                      </p>
                    </div>
                  </div>
                  {initialData?.receipt_image && (
                    <Badge variant="outline" className="text-[10px] font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20 px-1.5 py-0">
                      Existing
                    </Badge>
                  )}
                </div>

                <CardContent className="p-4 space-y-3">
                  <FormField
                    control={form.control}
                    name="attachment"
                    render={({ field: { value, onChange, ...fieldProps } }) => (
                      <FormItem>
                        <FormControl>
                          <div className="flex flex-col items-center justify-center border border-dashed border-input rounded-xl p-4 hover:bg-accent/40 transition-all cursor-pointer relative group">
                            <input
                              type="file"
                              accept="image/*,.pdf"
                              className="absolute inset-0 opacity-0 cursor-pointer"
                              onChange={(e) => onChange(e.target.files?.[0])}
                              {...fieldProps}
                            />
                            {value ? (
                              <div className="flex flex-col items-center gap-2 text-center">
                                {value.type?.startsWith("image/") ? (
                                  <div className="relative w-20 h-20 rounded-lg overflow-hidden border border-border shadow-xs">
                                    <img
                                      src={URL.createObjectURL(value)}
                                      alt="Preview"
                                      className="w-full h-full object-cover"
                                      onLoad={(e) => URL.revokeObjectURL(e.target.src)}
                                    />
                                  </div>
                                ) : (
                                  <Receipt className="h-8 w-8 text-primary" />
                                )}
                                <span className="text-xs text-foreground truncate max-w-[180px] font-medium">
                                  {value.name}
                                </span>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  type="button"
                                  className="h-7 text-destructive hover:bg-destructive/10 text-[11px]"
                                  onClick={(e) => {
                                    e.preventDefault();
                                    onChange(null);
                                  }}
                                >
                                  <X className="size-3 mr-1" /> Remove File
                                </Button>
                              </div>
                            ) : (
                              <div className="flex flex-col items-center gap-2 text-muted-foreground text-center py-2">
                                <Upload className="h-5 w-5 opacity-40 group-hover:text-primary transition-all" />
                                <span className="text-xs text-foreground font-medium block">Click to upload or drag & drop</span>
                                <span className="text-[10px] text-muted-foreground">PNG, JPG or PDF up to 10MB</span>
                              </div>
                            )}
                          </div>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  {/* Current Stored Receipt (if exists and hasn't been replaced) */}
                  {initialData?.receipt_image && !form.watch("attachment") && (
                    <div className="space-y-1.5 pt-2 border-t border-border/50">
                      <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">
                        Current Document
                      </span>
                      <div className="rounded-lg border border-border/60 bg-muted/30 p-1 flex items-center justify-center max-h-44 overflow-hidden">
                        <img 
                          src={`${process.env.NEXT_PUBLIC_IMAGE_BASE_URL}/${initialData.receipt_image}`} 
                          alt="Current receipt" 
                          className="rounded object-contain max-h-40"
                        />
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        </form>
      </Form>
    </div>
  );
}
