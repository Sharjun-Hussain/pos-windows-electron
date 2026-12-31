"use client";

import axios from "axios";
import {
  AlertCircle,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronsUpDown,
  FileText,
  Plus,
  RotateCcw,
  Save,
  Search,
  Trash2,
} from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { memo, useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { format } from "@/lib/date-utils";
import { cn } from "@/lib/utils";

const createNewEntry = () => ({
  account_id: "",
  debit: "",
  credit: "",
  description: "",
  key: `entry_${Date.now()}_${Math.random()}`,
});

const INITIAL_ENTRIES = [createNewEntry(), createNewEntry()];

// Single Line Item in Journal Voucher
const JournalEntryRow = memo(function JournalEntryRow({
  entry,
  accounts,
  onUpdate,
  onRemove,
  isRemoveDisabled,
  currencySymbol,
}) {
  const [open, setOpen] = useState(false);
  const handleUpdate = (field, value) => {
    onUpdate(entry.key, field, value);
    if (field === "account_id") setOpen(false);
  };
  const handleRemove = () => onRemove(entry.key);

  const isDebit = parseFloat(entry.debit) > 0;
  const isCredit = parseFloat(entry.credit) > 0;

  return (
    <div className="flex flex-col md:flex-row items-start md:items-center gap-3 bg-card rounded-xl p-3.5 border border-border/80 shadow-2xs transition-all hover:border-foreground/30 relative group">
      {/* Account Combobox Selector */}
      <div className="flex-1 w-full min-w-[220px]">
        <label className="text-[11px] font-medium text-muted-foreground mb-1 block md:hidden">
          Account
        </label>
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              role="combobox"
              aria-expanded={open}
              className={cn(
                "w-full justify-between h-9 text-xs font-normal bg-background border-border",
                !entry.account_id && "text-muted-foreground",
              )}
            >
              {entry.account_id
                ? accounts.find((a) => a.id === entry.account_id)?.code +
                  " - " +
                  accounts.find((a) => a.id === entry.account_id)?.name
                : "Select ledger account..."}
              <ChevronsUpDown className="ml-2 h-3.5 w-3.5 shrink-0 opacity-50" />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-[380px] p-0" align="start">
            <Command>
              <CommandInput
                placeholder="Search account by name or code..."
                className="text-xs"
              />
              <CommandList>
                <CommandEmpty>No accounts found.</CommandEmpty>
                <CommandGroup>
                  {accounts.map((a) => (
                    <CommandItem
                      key={a.id}
                      value={`${a.code} ${a.name}`}
                      onSelect={() => handleUpdate("account_id", a.id)}
                      className="text-xs cursor-pointer"
                    >
                      <Check
                        className={cn(
                          "mr-2 h-3.5 w-3.5 text-emerald-600",
                          entry.account_id === a.id
                            ? "opacity-100"
                            : "opacity-0",
                        )}
                      />
                      <span className="font-mono font-semibold text-foreground mr-1.5">
                        {a.code}
                      </span>
                      <span className="truncate">{a.name}</span>
                      <span className="ml-auto text-[10px] text-muted-foreground uppercase">
                        {a.type}
                      </span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
      </div>

      {/* Line Note / Description */}
      <div className="flex-1 w-full min-w-[180px]">
        <label className="text-[11px] font-medium text-muted-foreground mb-1 block md:hidden">
          Line Note
        </label>
        <Input
          placeholder="Line note / remark (optional)..."
          className="h-9 text-xs bg-background border-border"
          value={entry.description || ""}
          onChange={(e) => handleUpdate("description", e.target.value)}
        />
      </div>

      {/* Debit Amount */}
      <div className="w-full md:w-[150px]">
        <label className="text-[11px] font-medium text-muted-foreground mb-1 block md:hidden">
          Debit ({currencySymbol})
        </label>
        <div className="relative">
          <Input
            type="number"
            placeholder="0.00"
            className={cn(
              "h-9 rounded-lg font-sans text-xs font-semibold text-right pr-3 pl-6 transition-all border",
              isDebit
                ? "bg-background border-foreground text-foreground ring-1 ring-foreground/20"
                : "bg-background border-border text-foreground",
            )}
            value={entry.debit}
            onChange={(e) => handleUpdate("debit", e.target.value)}
          />
          {isDebit && (
            <div className="absolute left-2.5 top-1/2 -translate-y-1/2 size-1.5 rounded-full bg-emerald-600" />
          )}
        </div>
      </div>

      {/* Credit Amount */}
      <div className="w-full md:w-[150px]">
        <label className="text-[11px] font-medium text-muted-foreground mb-1 block md:hidden">
          Credit ({currencySymbol})
        </label>
        <div className="relative">
          <Input
            type="number"
            placeholder="0.00"
            className={cn(
              "h-9 rounded-lg font-sans text-xs font-semibold text-right pr-3 pl-6 transition-all border",
              isCredit
                ? "bg-background border-foreground text-foreground ring-1 ring-foreground/20"
                : "bg-background border-border text-foreground",
            )}
            value={entry.credit}
            onChange={(e) => handleUpdate("credit", e.target.value)}
          />
          {isCredit && (
            <div className="absolute left-2.5 top-1/2 -translate-y-1/2 size-1.5 rounded-full bg-emerald-600" />
          )}
        </div>
      </div>

      {/* Delete Line Button */}
      <div className="w-full md:w-auto text-right">
        <Button
          size="icon"
          variant="ghost"
          className="size-8 text-muted-foreground hover:text-rose-600 hover:bg-rose-500/10 rounded-lg cursor-pointer"
          onClick={handleRemove}
          disabled={isRemoveDisabled}
        >
          <Trash2 className="size-3.5" />
        </Button>
      </div>
    </div>
  );
});

export default function ManualJournalPage() {
  const { localization, canOpen } = useAppSettings();
  const mayPost = canOpen("/accounting/journal?new=1");
  const currencySymbol = localization?.currency || "Rs";
  const { data: session, status: authStatus } = useSession();
  const searchParams = useSearchParams();
  const shouldOpenNew = searchParams.get("new") === "1";

  const [openTab, setActiveTab] = useState(
    shouldOpenNew ? "new-entry" : "register",
  );
  const activeTab = mayPost ? openTab : "register";
  const [accounts, setAccounts] = useState([]);
  const [journalHistory, setJournalHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historySearch, setHistorySearch] = useState("");
  const [expandedJournalId, setExpandedJournalId] = useState(null);

  const [posting, setPosting] = useState(false);
  const [journalDate, setJournalDate] = useState(
    format(new Date(), "yyyy-MM-dd"),
  );
  const [description, setDescription] = useState("");
  const [entries, setEntries] = useState(INITIAL_ENTRIES);

  // Fetch accounts on mount
  const fetchAccounts = useCallback(async () => {
    if (!session?.accessToken) return;
    try {
      const response = await axios.get(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/accounting/accounts`,
        {
          headers: { Authorization: `Bearer ${session.accessToken}` },
        },
      );
      setAccounts(response.data.data || []);
    } catch (error) {
      console.error(
        "Error fetching accounts:",
        error.response?.status,
        error.response?.data || error.message,
      );
      const errMsg =
        error.response?.data?.message || "Failed to fetch accounts list.";
      toast.error(errMsg);
    }
  }, [session?.accessToken]);

  // Fetch posted journals history
  const fetchJournalHistory = useCallback(async () => {
    if (!session?.accessToken) return;
    try {
      setHistoryLoading(true);
      const response = await axios.get(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/accounting/journal-entries`,
        {
          headers: { Authorization: `Bearer ${session.accessToken}` },
          params: { search: historySearch || undefined, size: 50 },
        },
      );
      const rows = response.data?.data?.data || response.data?.data || [];
      setJournalHistory(
        rows.map((jv) => {
          const lines = (jv.lines || []).map((line) => ({
            id: line.id,
            account: line.account,
            description: line.description,
            type: Number(line.debit || 0) > 0 ? "debit" : "credit",
            amount:
              Number(line.debit || 0) > 0
                ? Number(line.debit)
                : Number(line.credit || 0),
          }));
          const totalDebit = Number(
            jv.total_debit ??
              lines
                .filter((l) => l.type === "debit")
                .reduce((s, l) => s + l.amount, 0),
          );
          return {
            ...jv,
            date: jv.entry_date || jv.created_at,
            lines,
            totalDebit,
          };
        }),
      );
    } catch (error) {
      console.error(
        "Error fetching journal history:",
        error.response?.status,
        error.response?.data || error.message,
      );
    } finally {
      setHistoryLoading(false);
    }
  }, [session?.accessToken, historySearch]);

  useEffect(() => {
    if (authStatus === "authenticated" && session?.accessToken) {
      fetchAccounts();
      fetchJournalHistory();
    }
  }, [authStatus, session?.accessToken, fetchAccounts, fetchJournalHistory]);

  const totals = useMemo(() => {
    return entries.reduce(
      (acc, e) => {
        acc.debit += parseFloat(e.debit) || 0;
        acc.credit += parseFloat(e.credit) || 0;
        return acc;
      },
      { debit: 0, credit: 0 },
    );
  }, [entries]);

  const isBalanced = useMemo(() => {
    return totals.debit > 0 && Math.abs(totals.debit - totals.credit) < 0.01;
  }, [totals]);

  const hasValidEntries = useMemo(() => {
    return entries.some(
      (e) =>
        (parseFloat(e.debit) > 0 || parseFloat(e.credit) > 0) && e.account_id,
    );
  }, [entries]);

  const canPost = useMemo(() => {
    const activeEntries = entries.filter(
      (e) => parseFloat(e.debit) > 0 || parseFloat(e.credit) > 0,
    );
    return (
      isBalanced &&
      description.trim() &&
      hasValidEntries &&
      activeEntries.every((e) => e.account_id)
    );
  }, [isBalanced, description, hasValidEntries, entries]);

  const addEntry = useCallback(() => {
    setEntries((prev) => [...prev, createNewEntry()]);
  }, []);

  const removeEntry = useCallback((key) => {
    setEntries((prev) => {
      if (prev.length <= 2) {
        toast.error(
          "A minimum of two entries (Debit and Credit) are required for a double entry.",
        );
        return prev;
      }
      return prev.filter((e) => e.key !== key);
    });
  }, []);

  const updateEntry = useCallback((key, field, value) => {
    setEntries((prev) =>
      prev.map((e) => {
        if (e.key === key) {
          const updated = { ...e, [field]: value };
          if (field === "debit" && value) updated.credit = "";
          if (field === "credit" && value) updated.debit = "";
          return updated;
        }
        return e;
      }),
    );
  }, []);

  const handleSubmit = async (submitStatus = "posted") => {
    if (!canPost) {
      if (!description.trim())
        toast.error("General journal reference/description is required.");
      else if (!isBalanced)
        toast.error("Journal entry must balance: Debits must equal Credits.");
      else
        toast.error(
          "Please select an account for every entered debit/credit line.",
        );
      return;
    }

    setPosting(true);
    try {
      const lines = entries
        .filter(
          (e) =>
            (parseFloat(e.debit) > 0 || parseFloat(e.credit) > 0) &&
            e.account_id,
        )
        .map((e) => ({
          account_id: e.account_id,
          debit: e.debit ? parseFloat(e.debit) : 0,
          credit: e.credit ? parseFloat(e.credit) : 0,
          description: e.description || description,
        }));

      await axios.post(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/accounting/journal-entries`,
        {
          entry_date: journalDate,
          description,
          status: submitStatus,
          lines,
        },
        { headers: { Authorization: `Bearer ${session.accessToken}` } },
      );

      toast.success(
        submitStatus === "draft"
          ? "Draft journal entry saved!"
          : "Journal entry posted!",
      );
      setDescription("");
      setEntries(INITIAL_ENTRIES);
      setActiveTab("register");
      fetchJournalHistory();
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Failed to record journal entry",
      );
    } finally {
      setPosting(false);
    }
  };

  const handleJournalAction = async (id, action) => {
    if (!session?.accessToken) return;
    try {
      const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL;
      const headers = { Authorization: `Bearer ${session.accessToken}` };
      if (action === "delete") {
        await axios.delete(`${baseUrl}/accounting/journal-entries/${id}`, {
          headers,
        });
        toast.success("Draft journal deleted");
      } else if (action === "post") {
        await axios.post(
          `${baseUrl}/accounting/journal-entries/${id}/post`,
          {},
          { headers },
        );
        toast.success("Draft journal posted");
      } else if (action === "reverse") {
        await axios.post(
          `${baseUrl}/accounting/journal-entries/${id}/reverse`,
          { reason: "Reversed from General Journal register" },
          { headers },
        );
        toast.success("Journal entry reversed");
      }
      fetchJournalHistory();
    } catch (error) {
      toast.error(
        error.response?.data?.message || `Failed to ${action} journal entry`,
      );
    }
  };

  const toggleExpandJournal = (id) => {
    setExpandedJournalId((prev) => (prev === id ? null : id));
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300 pb-12 font-sans">
      {/* 1. Header Section */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-border/70">
        <div className="flex items-center gap-2.5">
          <div className="size-9 rounded-xl bg-slate-900 text-white dark:bg-white dark:text-slate-900 flex items-center justify-center font-bold shadow-2xs">
            <BookOpen className="size-4.5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-foreground">
              General Journal
            </h1>
            <p className="text-xs text-muted-foreground">
              Direct double-entry ledger vouchers, adjustments, and opening
              balances.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {mayPost && (
            <Button
              size="sm"
              onClick={() =>
                setActiveTab(activeTab === "new-entry" ? "register" : "new-entry")
              }
              className={cn(
                "h-8.5 px-3.5 text-xs font-medium gap-1.5 shadow-2xs border-none cursor-pointer transition-all",
                activeTab === "new-entry"
                  ? "bg-muted text-foreground hover:bg-muted/80"
                  : "bg-emerald-600 hover:bg-emerald-700 text-white",
              )}
            >
              {activeTab === "new-entry" ? (
                <>
                  <FileText className="size-3.5" />
                  <span>View Journal Register</span>
                </>
              ) : (
                <>
                  <Plus className="size-3.5" />
                  <span>Record New Entry</span>
                </>
              )}
            </Button>
          )}
        </div>
      </div>

      {/* 2. Main Tab Content (Register vs New Entry Form) */}
      <Tabs
        value={activeTab}
        onValueChange={setActiveTab}
        className="w-full space-y-4"
      >
        {/* TAB 1: JOURNAL REGISTER / HISTORY */}
        <TabsContent
          value="register"
          className="mt-0 space-y-4 focus-visible:ring-0"
        >
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-card p-3 rounded-xl border border-border/70 shadow-2xs">
            <div className="relative flex-1 max-w-md">
              <Search className="size-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search posted entries by description, account name or code..."
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                className="h-8.5 pl-8.5 text-xs bg-background border-border/80"
              />
            </div>
            <div className="text-xs text-muted-foreground">
              {journalHistory.length} posted{" "}
              {journalHistory.length === 1 ? "voucher" : "vouchers"} found
            </div>
          </div>

          {historyLoading ? (
            <Card className="border-border/80 p-12 flex flex-col items-center justify-center text-center">
              <RotateCcw className="size-7 animate-spin text-muted-foreground/40 mb-3" />
              <p className="text-xs font-medium text-muted-foreground">
                Loading journal history...
              </p>
            </Card>
          ) : journalHistory.length === 0 ? (
            <Card className="border-border/80 p-12 flex flex-col items-center justify-center text-center">
              <BookOpen className="size-10 text-muted-foreground/30 mb-3" />
              <p className="text-sm font-semibold text-foreground">
                No Journal Entries Recorded
              </p>
              <p className="text-xs text-muted-foreground mt-1 max-w-sm">
                You have not posted any manual double-entry vouchers yet. Click
                "Record New Entry" to post adjustments, equity, or expense
                journals.
              </p>
              {mayPost && (
                <Button
                  size="sm"
                  className="mt-4 h-8 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-xs gap-1.5"
                  onClick={() => setActiveTab("new-entry")}
                >
                  <Plus className="size-3.5" />
                  <span>Create First Entry</span>
                </Button>
              )}
            </Card>
          ) : (
            <div className="space-y-3">
              {journalHistory.map((jv) => {
                const isExpanded = expandedJournalId === jv.id;
                return (
                  <Card
                    key={jv.id}
                    className="border-border/80 shadow-2xs overflow-hidden transition-all hover:border-foreground/30"
                  >
                    {/* Header Row of Voucher */}
                    <button
                      type="button"
                      onClick={() => toggleExpandJournal(jv.id)}
                      className="w-full flex items-center justify-between p-3.5 bg-card hover:bg-muted/30 transition-colors text-left cursor-pointer border-b border-border/50"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="size-7 rounded-lg bg-muted flex items-center justify-center text-foreground shrink-0 shadow-2xs">
                          {isExpanded ? (
                            <ChevronDown className="size-4 text-muted-foreground" />
                          ) : (
                            <ChevronRight className="size-4 text-muted-foreground" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            {jv.entry_number && (
                              <span className="text-[11px] font-mono font-semibold text-primary bg-primary/10 px-2 py-0.5 rounded">
                                {jv.entry_number}
                              </span>
                            )}
                            <span className="text-xs font-mono font-semibold text-foreground bg-muted/60 px-2 py-0.5 rounded border border-border/50">
                              {format(new Date(jv.date), "dd MMM yyyy")}
                            </span>
                            {jv.status && (
                              <Badge
                                variant={
                                  jv.status === "posted"
                                    ? "success"
                                    : jv.status === "draft"
                                      ? "warning"
                                      : "slate"
                                }
                                className="h-5 px-2 py-0 text-[10px] font-semibold capitalize shadow-none"
                              >
                                {jv.status}
                              </Badge>
                            )}
                            <span className="text-xs font-semibold text-foreground truncate">
                              {jv.description}
                            </span>
                          </div>
                          <span className="text-[11px] text-muted-foreground mt-0.5 block truncate">
                            {jv.lines.length} ledger split{" "}
                            {jv.lines.length === 1 ? "line" : "lines"}
                            {jv.source_type ? ` • ${jv.source_type}` : ""}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0 pl-2">
                        {jv.status === "draft" && (
                          <div className="flex items-center gap-1.5">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="h-7 px-2.5 text-[11px]"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleJournalAction(jv.id, "post");
                              }}
                            >
                              Post
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              className="h-7 px-2 text-[11px] text-rose-600 hover:text-rose-700"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleJournalAction(jv.id, "delete");
                              }}
                            >
                              Delete
                            </Button>
                          </div>
                        )}
                        {jv.status === "posted" && !jv.reversal_of_id && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-7 px-2.5 text-[11px]"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleJournalAction(jv.id, "reverse");
                            }}
                          >
                            Reverse
                          </Button>
                        )}
                        <div className="text-right">
                          <span className="text-[10px] text-muted-foreground block font-medium">
                            Total Amount
                          </span>
                          <span className="text-sm font-bold font-sans text-foreground tabular-nums">
                            {currencySymbol}{" "}
                            {jv.totalDebit.toLocaleString("en-US", {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })}
                          </span>
                        </div>
                      </div>
                    </button>

                    {/* Expandable Line Items Table */}
                    {isExpanded && (
                      <div className="bg-muted/10 p-0 border-t border-border/50">
                        <Table>
                          <TableHeader className="bg-muted/20">
                            <TableRow className="hover:bg-transparent border-border/40">
                              <TableHead className="text-[11px] font-medium text-muted-foreground py-2 px-6 w-[120px]">
                                Account Code
                              </TableHead>
                              <TableHead className="text-[11px] font-medium text-muted-foreground py-2 px-4">
                                Account Name
                              </TableHead>
                              <TableHead className="text-[11px] font-medium text-muted-foreground py-2 px-4">
                                Line Note
                              </TableHead>
                              <TableHead className="text-right text-[11px] font-medium text-muted-foreground py-2 px-4">
                                Debit
                              </TableHead>
                              <TableHead className="text-right text-[11px] font-medium text-muted-foreground py-2 px-6">
                                Credit
                              </TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {jv.lines.map((line) => (
                              <TableRow
                                key={line.id}
                                className="border-border/30 hover:bg-transparent"
                              >
                                <TableCell className="py-2 px-6">
                                  <code className="text-xs font-mono font-semibold text-foreground">
                                    {line.account?.code || "-"}
                                  </code>
                                </TableCell>
                                <TableCell className="py-2 px-4">
                                  <span className="text-xs font-medium text-foreground">
                                    {line.account?.name || "-"}
                                  </span>
                                </TableCell>
                                <TableCell className="py-2 px-4 text-xs text-muted-foreground">
                                  {line.description}
                                </TableCell>
                                <TableCell className="py-2 px-4 text-right font-sans text-xs font-medium text-foreground tabular-nums">
                                  {line.type === "debit"
                                    ? parseFloat(line.amount).toLocaleString(
                                        "en-US",
                                        {
                                          minimumFractionDigits: 2,
                                          maximumFractionDigits: 2,
                                        },
                                      )
                                    : "-"}
                                </TableCell>
                                <TableCell className="py-2 px-6 text-right font-sans text-xs font-medium text-foreground tabular-nums">
                                  {line.type === "credit"
                                    ? parseFloat(line.amount).toLocaleString(
                                        "en-US",
                                        {
                                          minimumFractionDigits: 2,
                                          maximumFractionDigits: 2,
                                        },
                                      )
                                    : "-"}
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* TAB 2: RECORD NEW JOURNAL ENTRY FORM */}
        <TabsContent
          value="new-entry"
          className="mt-0 space-y-6 focus-visible:ring-0"
        >
          <Card className="border-border/80 shadow-2xs bg-card">
            <CardHeader className="p-4 sm:p-5 border-b border-border/60">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5 text-left">
                  <Label className="text-xs font-medium text-muted-foreground">
                    Posting Date
                  </Label>
                  <Input
                    type="date"
                    className="h-9 text-xs bg-background border-border"
                    value={journalDate}
                    onChange={(e) => setJournalDate(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5 text-left">
                  <Label className="text-xs font-medium text-muted-foreground">
                    General Reference / Description
                  </Label>
                  <Input
                    placeholder="e.g. Monthly Rent Allocation, Owner Equity Adjustment, Equipment Purchase..."
                    className="h-9 text-xs bg-background border-border"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </div>
              </div>
            </CardHeader>

            <CardContent className="p-4 sm:p-5 space-y-3">
              {/* Header Labels on Desktop */}
              <div className="hidden md:flex items-center gap-3 px-3 text-[11px] font-medium text-muted-foreground mb-1">
                <div className="flex-1 min-w-[220px]">Account Name & Code</div>
                <div className="flex-1 min-w-[180px]">
                  Line Description / Note
                </div>
                <div className="w-[150px] text-right">
                  Debit ({currencySymbol})
                </div>
                <div className="w-[150px] text-right">
                  Credit ({currencySymbol})
                </div>
                <div className="size-8"></div>
              </div>

              {/* Rows */}
              {entries.map((entry) => (
                <JournalEntryRow
                  key={entry.key}
                  entry={entry}
                  accounts={accounts}
                  onUpdate={updateEntry}
                  onRemove={removeEntry}
                  isRemoveDisabled={entries.length <= 2}
                  currencySymbol={currencySymbol}
                />
              ))}

              {/* Add New Line Button */}
              <div className="pt-2 flex justify-start">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={addEntry}
                  className="h-8 px-3 text-xs font-medium gap-1.5 border-dashed border-border hover:border-foreground/50 text-muted-foreground hover:text-foreground"
                >
                  <Plus className="size-3.5" />
                  <span>Add Another Line</span>
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Sticky Balanced Bottom Bar */}
          <div className="sticky bottom-4 z-30 bg-card rounded-xl border border-border/80 shadow-lg p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              {isBalanced ? (
                <CheckCircle2 className="size-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              ) : (
                <AlertCircle className="size-5 text-rose-600 shrink-0" />
              )}
              <div>
                <p
                  className={cn(
                    "text-xs font-bold",
                    isBalanced
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-rose-600",
                  )}
                >
                  {isBalanced
                    ? "Journal Entry Balanced"
                    : "Journal Out of Balance"}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {isBalanced
                    ? "Total Debits match Total Credits. Ready to post."
                    : `Difference: ${currencySymbol} ${Math.abs(totals.debit - totals.credit).toFixed(2)} (Debits must equal Credits)`}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-6 w-full sm:w-auto justify-end">
              <div className="text-right">
                <span className="text-[10px] text-muted-foreground block font-medium">
                  Total Debit
                </span>
                <span className="text-sm font-bold font-sans text-foreground tabular-nums">
                  {currencySymbol}{" "}
                  {totals.debit.toLocaleString("en-US", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </span>
              </div>

              <div className="text-right">
                <span className="text-[10px] text-muted-foreground block font-medium">
                  Total Credit
                </span>
                <span className="text-sm font-bold font-sans text-foreground tabular-nums">
                  {currencySymbol}{" "}
                  {totals.credit.toLocaleString("en-US", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="h-9 px-4 font-semibold text-xs rounded-xl"
                  disabled={!canPost || posting}
                  onClick={() => handleSubmit("draft")}
                >
                  Save Draft
                </Button>
                <Button
                  className={cn(
                    "h-9 px-5 font-semibold text-xs rounded-xl shadow-xs transition-all",
                    canPost
                      ? "bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:hover:bg-slate-100 dark:text-slate-900 cursor-pointer"
                      : "bg-muted text-muted-foreground cursor-not-allowed",
                  )}
                  disabled={!canPost || posting}
                  onClick={() => handleSubmit("posted")}
                >
                  {posting ? (
                    <RotateCcw className="size-3.5 mr-1.5 animate-spin" />
                  ) : (
                    <Save className="size-3.5 mr-1.5" />
                  )}
                  <span>Post Journal Entry</span>
                </Button>
              </div>
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
