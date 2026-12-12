"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Calendar as CalendarIcon,
  Check,
  Landmark,
  Loader2,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useFormRestore } from "@/hooks/use-form-restore";
import { format } from "@/lib/date-utils";
import { cn } from "@/lib/utils";

const formSchema = z.object({
  type: z.enum(["receivable", "payable"], {
    required_error: "Type is required",
  }),
  cheque_number: z.string().min(1, "Cheque number is required"),
  bank_name: z.string().min(1, "Bank name is required"),
  branch_name: z.string().optional(),
  amount: z.coerce.number().min(0.01, "Amount must be greater than 0"),
  cheque_date: z.date({ required_error: "Cheque date is required" }),
  received_issued_date: z.date({
    required_error: "Received/Issued date is required",
  }),
  payee_payor_name: z.string().min(1, "Payee/Payor name is required"),
  note: z.string().optional(),
});

export default function RecordCheque() {
  const router = useRouter();
  const pathname = usePathname();
  const { data: session } = useSession();
  const { formatCurrency, localization } = useAppSettings();
  const currencyCode = localization?.currency || "LKR";
  const chequesBasePath = pathname?.startsWith("/accounting")
    ? "/accounting/cheques"
    : "/cheques";

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [parties, setParties] = useState([]);

  const form = useForm({
    resolver: zodResolver(formSchema),
    defaultValues: {
      type: "receivable",
      cheque_number: "",
      bank_name: "",
      branch_name: "",
      amount: "",
      cheque_date: new Date(),
      received_issued_date: new Date(),
      payee_payor_name: "",
      note: "",
    },
  });

  const { clearSavedData } = useFormRestore(form, "record_cheque_form");

  const chequeType = form.watch("type");
  const watchedNumber = form.watch("cheque_number");
  const watchedBank = form.watch("bank_name");
  const watchedBranch = form.watch("branch_name");
  const watchedAmount = form.watch("amount");
  const watchedChequeDate = form.watch("cheque_date");
  const watchedPayee = form.watch("payee_payor_name");

  useEffect(() => {
    if (!session?.accessToken) return;
    const partyType = chequeType === "receivable" ? "customer" : "supplier";
    fetch(
      `${process.env.NEXT_PUBLIC_API_BASE_URL}/accounting/parties?type=${partyType}`,
      { headers: { Authorization: `Bearer ${session.accessToken}` } },
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (json?.status === "success" && Array.isArray(json.data)) {
          setParties(json.data);
        } else {
          setParties([]);
        }
      })
      .catch(() => setParties([]));
  }, [session?.accessToken, chequeType]);

  const onSubmit = useCallback(
    async (data) => {
      if (!session?.accessToken) {
        toast.error("Not authenticated");
        return;
      }

      try {
        setIsSubmitting(true);

        const payload = {
          ...data,
          amount: Number(data.amount),
          cheque_date: format(data.cheque_date, "yyyy-MM-dd"),
          received_issued_date: format(data.received_issued_date, "yyyy-MM-dd"),
        };

        const response = await fetch(
          `${process.env.NEXT_PUBLIC_API_BASE_URL}/cheques`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${session.accessToken}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify(payload),
          },
        );

        const result = await response.json();

        if (!response.ok || result.status !== "success") {
          throw new Error(result.message || "Failed to record cheque");
        }

        toast.success("Cheque recorded successfully");
        clearSavedData();
        router.push(chequesBasePath);
      } catch (error) {
        console.error(error);
        toast.error(error.message || "Failed to record cheque");
      } finally {
        setIsSubmitting(false);
      }
    },
    [session?.accessToken, router, chequesBasePath, clearSavedData],
  );

  const isPostDated =
    watchedChequeDate &&
    new Date(watchedChequeDate).setHours(0, 0, 0, 0) >
      new Date().setHours(0, 0, 0, 0);

  return (
    <div className="flex-1 w-full space-y-5 pb-10">
      {/* HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border/70">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-emerald-500/10 border border-emerald-500/20 rounded-lg shrink-0">
            <Landmark className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold text-foreground">
                Record Cheque Instrument
              </h1>
              <Badge
                variant={chequeType === "receivable" ? "success" : "warning"}
                className="h-5 px-2 py-0 text-[10px] font-semibold shadow-none"
              >
                {chequeType === "receivable"
                  ? "Inward (Receivable)"
                  : "Outward (Payable)"}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              Register a receivable or payable cheque into the clearing
              register.
            </p>
          </div>
        </div>
      </div>

      <Form {...form}>
        <form
          id="record-cheque-form"
          onSubmit={form.handleSubmit(onSubmit)}
          className="space-y-5"
        >
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
            {/* LEFT COLUMN: Instrument & Financial Fields */}
            <div className="lg:col-span-2 space-y-5">
              {/* Direction Selector */}
              <FormField
                control={form.control}
                name="type"
                render={({ field }) => (
                  <FormItem className="space-y-2">
                    <div className="grid grid-cols-2 gap-3">
                      {[
                        {
                          value: "receivable",
                          title: "Receivable (Inward)",
                          desc: "Cheque received from a customer",
                          icon: ArrowDownLeft,
                        },
                        {
                          value: "payable",
                          title: "Payable (Outward)",
                          desc: "Cheque issued to a supplier",
                          icon: ArrowUpRight,
                        },
                      ].map((opt) => {
                        const Icon = opt.icon;
                        const active = field.value === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => field.onChange(opt.value)}
                            className={cn(
                              "flex items-start gap-3 rounded-xl border p-3.5 text-left transition-all cursor-pointer",
                              active
                                ? "border-emerald-500/60 bg-emerald-500/5 ring-1 ring-emerald-500/30"
                                : "border-border/70 bg-card hover:bg-muted/30",
                            )}
                          >
                            <div
                              className={cn(
                                "p-2 rounded-lg shrink-0",
                                active
                                  ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                                  : "bg-muted text-muted-foreground",
                              )}
                            >
                              <Icon className="h-4 w-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-foreground">
                                {opt.title}
                              </div>
                              <div className="text-[11px] text-muted-foreground mt-0.5">
                                {opt.desc}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Instrument Routing */}
              <Card className="shadow-2xs border-border/70">
                <CardHeader className="px-5 py-3.5 border-b border-border/60">
                  <CardTitle className="text-sm font-semibold text-foreground">
                    Instrument & Bank Details
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Cheque leaf serial number and issuing bank information.
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-5 grid grid-cols-1 md:grid-cols-3 gap-4">
                  <FormField
                    control={form.control}
                    name="cheque_number"
                    render={({ field }) => (
                      <FormItem className="space-y-1">
                        <FormLabel className="text-xs font-medium">
                          Cheque Number <span className="text-rose-500">*</span>
                        </FormLabel>
                        <FormControl>
                          <Input
                            placeholder="e.g. 482910"
                            className="h-9 text-xs font-mono"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage className="text-[11px]" />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="bank_name"
                    render={({ field }) => (
                      <FormItem className="space-y-1">
                        <FormLabel className="text-xs font-medium">
                          Bank Name <span className="text-rose-500">*</span>
                        </FormLabel>
                        <FormControl>
                          <Input
                            placeholder="e.g. Commercial Bank"
                            className="h-9 text-xs"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage className="text-[11px]" />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="branch_name"
                    render={({ field }) => (
                      <FormItem className="space-y-1">
                        <FormLabel className="text-xs font-medium">
                          Bank Branch
                        </FormLabel>
                        <FormControl>
                          <Input
                            placeholder="e.g. Colombo 03"
                            className="h-9 text-xs"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage className="text-[11px]" />
                      </FormItem>
                    )}
                  />
                </CardContent>
              </Card>

              {/* Financials, Stakeholder & Dates */}
              <Card className="shadow-2xs border-border/70">
                <CardHeader className="px-5 py-3.5 border-b border-border/60">
                  <CardTitle className="text-sm font-semibold text-foreground">
                    Amount, Stakeholder & Dates
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-5 space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="amount"
                      render={({ field }) => (
                        <FormItem className="space-y-1">
                          <FormLabel className="text-xs font-medium">
                            Amount ({currencyCode}){" "}
                            <span className="text-rose-500">*</span>
                          </FormLabel>
                          <FormControl>
                            <div className="relative">
                              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted-foreground">
                                {currencyCode}
                              </span>
                              <Input
                                type="number"
                                step="0.01"
                                min="0"
                                placeholder="0.00"
                                className="h-9 pl-12 text-xs font-semibold tabular-nums"
                                {...field}
                              />
                            </div>
                          </FormControl>
                          <FormMessage className="text-[11px]" />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="payee_payor_name"
                      render={({ field }) => (
                        <FormItem className="space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <FormLabel className="text-xs font-medium">
                              {chequeType === "receivable"
                                ? "Payor (Customer)"
                                : "Payee (Supplier)"}{" "}
                              <span className="text-rose-500">*</span>
                            </FormLabel>
                            {parties.length > 0 && (
                              <Select
                                onValueChange={(val) => field.onChange(val)}
                              >
                                <SelectTrigger className="h-6 w-36 text-[11px] px-2">
                                  <SelectValue placeholder="Quick pick..." />
                                </SelectTrigger>
                                <SelectContent>
                                  {parties.map((p) => (
                                    <SelectItem
                                      key={p.id}
                                      value={p.name}
                                      className="text-xs"
                                    >
                                      {p.name}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            )}
                          </div>
                          <FormControl>
                            <Input
                              placeholder="Enter legal entity or person name"
                              className="h-9 text-xs"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage className="text-[11px]" />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="cheque_date"
                      render={({ field }) => (
                        <FormItem className="flex flex-col space-y-1">
                          <FormLabel className="text-xs font-medium">
                            Cheque / Maturity Date{" "}
                            <span className="text-rose-500">*</span>
                          </FormLabel>
                          <Popover>
                            <PopoverTrigger asChild>
                              <FormControl>
                                <Button
                                  variant="outline"
                                  className={cn(
                                    "w-full h-9 pl-3 text-left text-xs font-normal",
                                    !field.value && "text-muted-foreground",
                                  )}
                                >
                                  {field.value ? (
                                    format(field.value, "PPP")
                                  ) : (
                                    <span>Pick a date</span>
                                  )}
                                  <CalendarIcon className="ml-auto h-3.5 w-3.5 opacity-50" />
                                </Button>
                              </FormControl>
                            </PopoverTrigger>
                            <PopoverContent
                              className="w-auto p-0"
                              align="start"
                            >
                              <Calendar
                                mode="single"
                                selected={field.value}
                                onSelect={field.onChange}
                                initialFocus
                              />
                            </PopoverContent>
                          </Popover>
                          <FormMessage className="text-[11px]" />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="received_issued_date"
                      render={({ field }) => (
                        <FormItem className="flex flex-col space-y-1">
                          <FormLabel className="text-xs font-medium">
                            {chequeType === "receivable"
                              ? "Received Date"
                              : "Issued Date"}{" "}
                            <span className="text-rose-500">*</span>
                          </FormLabel>
                          <Popover>
                            <PopoverTrigger asChild>
                              <FormControl>
                                <Button
                                  variant="outline"
                                  className={cn(
                                    "w-full h-9 pl-3 text-left text-xs font-normal",
                                    !field.value && "text-muted-foreground",
                                  )}
                                >
                                  {field.value ? (
                                    format(field.value, "PPP")
                                  ) : (
                                    <span>Pick a date</span>
                                  )}
                                  <CalendarIcon className="ml-auto h-3.5 w-3.5 opacity-50" />
                                </Button>
                              </FormControl>
                            </PopoverTrigger>
                            <PopoverContent
                              className="w-auto p-0"
                              align="start"
                            >
                              <Calendar
                                mode="single"
                                selected={field.value}
                                onSelect={field.onChange}
                                disabled={(date) => date > new Date()}
                                initialFocus
                              />
                            </PopoverContent>
                          </Popover>
                          <FormMessage className="text-[11px]" />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={form.control}
                    name="note"
                    render={({ field }) => (
                      <FormItem className="space-y-1">
                        <FormLabel className="text-xs font-medium">
                          Remarks / Reference Note
                        </FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="Invoice reference, settlement note, or clearing instructions..."
                            className="resize-none min-h-[76px] text-xs"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage className="text-[11px]" />
                      </FormItem>
                    )}
                  />
                </CardContent>
              </Card>
            </div>

            {/* RIGHT COLUMN: Live Instrument Summary & Submit */}
            <div className="space-y-4">
              <Card className="shadow-2xs border-border/70 overflow-hidden">
                <CardHeader className="px-5 py-3.5 border-b border-border/60 bg-muted/20">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-xs font-semibold text-muted-foreground">
                      Instrument Summary
                    </CardTitle>
                    {isPostDated && (
                      <Badge
                        variant="info"
                        className="h-4 px-1.5 py-0 text-[10px] shadow-none"
                      >
                        Post-Dated (PDC)
                      </Badge>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="p-5 space-y-3.5 text-xs">
                  <div className="p-3.5 rounded-lg border border-border/60 bg-muted/15 text-center">
                    <span className="text-[11px] text-muted-foreground block">
                      Nominal Value
                    </span>
                    <span className="text-xl font-bold tabular-nums text-foreground mt-0.5 block">
                      {formatCurrency(Number(watchedAmount || 0))}
                    </span>
                  </div>

                  <div className="space-y-2 pt-1">
                    <div className="flex justify-between gap-2">
                      <span className="text-muted-foreground">Serial #</span>
                      <span className="font-mono font-semibold text-foreground">
                        {watchedNumber || "—"}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-muted-foreground">Bank</span>
                      <span className="font-medium text-foreground text-right">
                        {watchedBank || "—"}
                        {watchedBranch ? ` (${watchedBranch})` : ""}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-muted-foreground">
                        {chequeType === "receivable" ? "From" : "Pay To"}
                      </span>
                      <span className="font-medium text-foreground text-right truncate max-w-[180px]">
                        {watchedPayee || "—"}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-muted-foreground">Maturity</span>
                      <span className="font-medium text-foreground">
                        {watchedChequeDate
                          ? format(watchedChequeDate, "dd MMM yyyy")
                          : "—"}
                      </span>
                    </div>
                  </div>
                </CardContent>
                <div className="px-5 py-3.5 border-t border-border/60 bg-muted/10 flex flex-col gap-2">
                  <Button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full h-9 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                        Recording...
                      </>
                    ) : (
                      <>
                        <Check className="mr-1.5 h-3.5 w-3.5" />
                        Record Cheque
                      </>
                    )}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full h-8 text-xs"
                    asChild
                  >
                    <Link href={chequesBasePath}>Cancel</Link>
                  </Button>
                </div>
              </Card>
            </div>
          </div>
        </form>
      </Form>
    </div>
  );
}
