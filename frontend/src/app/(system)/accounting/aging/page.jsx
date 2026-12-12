"use client";

import axios from "axios";
import {
  AlertTriangle,
  Building,
  ChevronDown,
  ChevronRight,
  Clock,
  Loader2,
  Network,
  RefreshCcw,
  Users,
} from "lucide-react";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { DataActions } from "@/components/general/DataActions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

const BUCKETS = [
  { key: "current", label: "Not Due" },
  { key: "1_30", label: "1–30 Days" },
  { key: "31_60", label: "31–60 Days" },
  { key: "61_90", label: "61–90 Days" },
  { key: "over_90", label: "90+ Days" },
];

export default function AgingReportsPage() {
  const { data: session } = useSession();
  const { formatCurrency, formatDate } = useAppSettings();

  const [activeTab, setActiveTab] = useState("ar");
  const [asOfDate, setAsOfDate] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [agingData, setAgingData] = useState(null);
  const [expandedParties, setExpandedParties] = useState(new Set());

  const fetchAging = useCallback(async () => {
    if (!session?.accessToken) return;
    const endpoint =
      activeTab === "ar"
        ? "/accounting/aging/ar"
        : activeTab === "ap"
          ? "/accounting/aging/ap"
          : "/accounting/aging/distributors";

    try {
      setLoading(true);
      const res = await axios.get(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}${endpoint}`,
        {
          headers: { Authorization: `Bearer ${session.accessToken}` },
          params: { as_of_date: asOfDate },
        },
      );
      setAgingData(res.data?.data || null);
      setExpandedParties(new Set());
    } catch (error) {
      console.error("Failed to fetch aging report:", error);
      toast.error(
        error.response?.data?.message || "Failed to load aging report",
      );
    } finally {
      setLoading(false);
    }
  }, [session?.accessToken, activeTab, asOfDate]);

  useEffect(() => {
    fetchAging();
  }, [fetchAging]);

  const parties = useMemo(() => {
    const list = agingData?.parties || [];
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter((p) => p.party_name?.toLowerCase().includes(q));
  }, [agingData, search]);

  const totals = agingData?.totals || {
    current: 0,
    "1_30": 0,
    "31_60": 0,
    "61_90": 0,
    over_90: 0,
  };
  const grandTotal = Number(agingData?.grand_total || 0);

  const exportData = useMemo(() => {
    return parties.map((p) => ({
      Party: p.party_name,
      "Not Due": Number(p.buckets?.current || 0),
      "1-30 Days": Number(p.buckets?.["1_30"] || 0),
      "31-60 Days": Number(p.buckets?.["31_60"] || 0),
      "61-90 Days": Number(p.buckets?.["61_90"] || 0),
      "90+ Days": Number(p.buckets?.over_90 || 0),
      Total: Number(p.total || 0),
    }));
  }, [parties]);

  const toggleParty = (key) => {
    setExpandedParties((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  return (
    <div className="space-y-5 pb-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border/70">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground">
            AR / AP Aging Analysis
          </h1>
          <p className="text-xs text-muted-foreground">
            Outstanding receivables and payables grouped by overdue buckets as
            of {formatDate(asOfDate)}.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Input
            type="date"
            value={asOfDate}
            onChange={(e) => setAsOfDate(e.target.value)}
            className="h-8 w-36 text-xs"
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 text-xs gap-1.5"
            onClick={fetchAging}
          >
            <RefreshCcw
              className={cn("h-3.5 w-3.5", loading && "animate-spin")}
            />
            Refresh
          </Button>
          <DataActions
            data={exportData}
            fileName={`${activeTab.toUpperCase()}_Aging_${asOfDate}`}
          />
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="h-9">
          <TabsTrigger value="ar" className="text-xs gap-1.5">
            <Users className="h-3.5 w-3.5" />
            Accounts Receivable (Customers)
          </TabsTrigger>
          <TabsTrigger value="ap" className="text-xs gap-1.5">
            <Building className="h-3.5 w-3.5" />
            Accounts Payable (Suppliers)
          </TabsTrigger>
          <TabsTrigger value="distributors" className="text-xs gap-1.5">
            <Network className="h-3.5 w-3.5" />
            Distributor AR
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {/* Summary Buckets */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <Card className="border-border/70 shadow-2xs">
          <CardContent className="p-3.5">
            <span className="text-[11px] text-muted-foreground block">
              Total Outstanding
            </span>
            <span className="text-base font-bold tabular-nums text-foreground mt-1 block">
              {formatCurrency(grandTotal)}
            </span>
          </CardContent>
        </Card>
        {BUCKETS.map((b) => {
          const val = Number(totals[b.key] || 0);
          const isOverdue = b.key !== "current" && val > 0;
          return (
            <Card
              key={b.key}
              className={cn(
                "border-border/70 shadow-2xs",
                isOverdue && "border-rose-500/30 bg-rose-500/5",
              )}
            >
              <CardContent className="p-3.5">
                <span className="text-[11px] text-muted-foreground block">
                  {b.label}
                </span>
                <span
                  className={cn(
                    "text-base font-bold tabular-nums mt-1 block",
                    isOverdue
                      ? "text-rose-600 dark:text-rose-400"
                      : "text-foreground",
                  )}
                >
                  {formatCurrency(val)}
                </span>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Filter Bar */}
      <div className="flex items-center justify-between gap-3">
        <Input
          placeholder="Search party name..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="h-8 max-w-xs text-xs"
        />
        <span className="text-xs text-muted-foreground">
          {parties.length} {parties.length === 1 ? "party" : "parties"} with
          open balance
        </span>
      </div>

      {/* Aging Table */}
      <div className="rounded-xl border border-border/70 bg-card overflow-x-auto">
        <Table>
          <TableHeader className="bg-muted/40">
            <TableRow>
              <TableHead className="text-[11px] font-medium uppercase tracking-wide">
                Party
              </TableHead>
              {BUCKETS.map((b) => (
                <TableHead
                  key={b.key}
                  className="text-right text-[11px] font-medium uppercase tracking-wide"
                >
                  {b.label}
                </TableHead>
              ))}
              <TableHead className="text-right text-[11px] font-medium uppercase tracking-wide">
                Total
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={7} className="h-32 text-center">
                  <Loader2 className="h-5 w-5 animate-spin text-muted-foreground mx-auto" />
                </TableCell>
              </TableRow>
            ) : parties.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={7}
                  className="h-32 text-center text-xs text-muted-foreground"
                >
                  No outstanding balances as of {formatDate(asOfDate)}.
                </TableCell>
              </TableRow>
            ) : (
              parties.map((party) => {
                const key = `${party.party_type}:${party.party_id || party.party_name}`;
                const expanded = expandedParties.has(key);
                return (
                  <>
                    <TableRow
                      key={key}
                      className="cursor-pointer hover:bg-muted/30 text-[13px]"
                      onClick={() => toggleParty(key)}
                    >
                      <TableCell className="font-medium text-foreground">
                        <div className="flex items-center gap-2">
                          {expanded ? (
                            <ChevronDown className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                          ) : (
                            <ChevronRight className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                          )}
                          <span>{party.party_name}</span>
                          <Badge
                            variant="slate"
                            className="h-4 px-1.5 py-0 text-[10px] shadow-none"
                          >
                            {party.documents?.length || 0} docs
                          </Badge>
                        </div>
                      </TableCell>
                      {BUCKETS.map((b) => {
                        const val = Number(party.buckets?.[b.key] || 0);
                        return (
                          <TableCell
                            key={b.key}
                            className={cn(
                              "text-right tabular-nums text-xs",
                              b.key !== "current" && val > 0
                                ? "text-rose-600 dark:text-rose-400 font-medium"
                                : "text-muted-foreground",
                            )}
                          >
                            {val > 0 ? formatCurrency(val) : "—"}
                          </TableCell>
                        );
                      })}
                      <TableCell className="text-right font-semibold tabular-nums">
                        {formatCurrency(party.total)}
                      </TableCell>
                    </TableRow>

                    {expanded &&
                      (party.documents || []).map((doc) => (
                        <TableRow
                          key={`${key}:${doc.document_id}`}
                          className="bg-muted/20 text-xs hover:bg-muted/30"
                        >
                          <TableCell className="pl-10" colSpan={2}>
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-medium text-foreground">
                                {doc.document_number}
                              </span>
                              <span className="text-muted-foreground">
                                ({doc.document_type})
                              </span>
                            </div>
                          </TableCell>
                          <TableCell className="text-right text-muted-foreground">
                            Doc: {formatDate(doc.document_date)}
                          </TableCell>
                          <TableCell className="text-right text-muted-foreground">
                            Due: {doc.due_date ? formatDate(doc.due_date) : "—"}
                          </TableCell>
                          <TableCell className="text-right">
                            {doc.days_overdue > 0 ? (
                              <Badge
                                variant="destructive"
                                className="h-4 px-1.5 py-0 text-[10px] shadow-none"
                              >
                                <AlertTriangle className="h-2.5 w-2.5 mr-1" />
                                {doc.days_overdue}d overdue
                              </Badge>
                            ) : (
                              <Badge
                                variant="success"
                                className="h-4 px-1.5 py-0 text-[10px] shadow-none"
                              >
                                <Clock className="h-2.5 w-2.5 mr-1" />
                                Current
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-right text-muted-foreground tabular-nums">
                            Paid: {formatCurrency(doc.paid)}
                          </TableCell>
                          <TableCell className="text-right font-medium tabular-nums">
                            {formatCurrency(doc.outstanding)}
                          </TableCell>
                        </TableRow>
                      ))}
                  </>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

