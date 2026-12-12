"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useSession } from "next-auth/react";
import {
  DollarSign,
  Boxes,
  Hammer,
  TrendingUp,
  Receipt,
  Truck,
  ShoppingCart,
  BadgeDollarSign,
} from "lucide-react";
import { toast } from "sonner";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { Skeleton } from "@/components/ui/skeleton";

const API = process.env.NEXT_PUBLIC_API_BASE_URL;

const num = (v) => parseFloat(v || 0) || 0;

export function ProjectFinancials({ projectId, contractValue }) {
  const { data: session } = useSession();
  const { formatCurrency } = useAppSettings();

  const [boq, setBoq] = useState([]);
  const [labour, setLabour] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchAll() {
      if (!session?.accessToken) return;
      setLoading(true);
      try {
        const headers = { Authorization: `Bearer ${session.accessToken}` };
        const [boqRes, labourRes] = await Promise.all([
          fetch(`${API}/projects/${projectId}/boq`, { headers }).catch(
            () => null,
          ),
          fetch(`${API}/projects/${projectId}/labour`, { headers }).catch(
            () => null,
          ),
        ]);
        const boqJson = boqRes ? await boqRes.json().catch(() => []) : [];
        const labourJson = labourRes
          ? await labourRes.json().catch(() => [])
          : [];
        setBoq(Array.isArray(boqJson) ? boqJson : boqJson?.data || []);
        setLabour(
          Array.isArray(labourJson) ? labourJson : labourJson?.data || [],
        );
      } catch {
        toast.error("Failed to load financials");
      } finally {
        setLoading(false);
      }
    }
    fetchAll();
  }, [projectId, session]);

  const totals = useMemo(() => {
    const boqEst = boq.reduce((s, i) => s + num(i.estimated_cost), 0);
    const boqAct = boq.reduce((s, i) => s + num(i.actual_cost), 0);
    const labourHours = labour.reduce((s, l) => s + num(l.hours_worked), 0);
    const labourCost = labour.reduce((s, l) => s + num(l.total_wage), 0);
    const contract = num(contractValue);
    const spent = boqAct + labourCost;
    return {
      boqEst,
      boqAct,
      labourHours,
      labourCost,
      contract,
      spent,
      margin: contract - boqEst - labourCost,
    };
  }, [boq, labour, contractValue]);

  if (loading) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-28 rounded-2xl" />
        ))}
      </div>
    );
  }

  const cards = [
    {
      icon: BadgeDollarSign,
      label: "Contract Value",
      value: formatCurrency(totals.contract),
      color: "text-emerald-600",
      bg: "bg-emerald-500/10 border-emerald-500/20",
    },
    {
      icon: Boxes,
      label: "BOQ Estimated",
      value: formatCurrency(totals.boqEst),
      color: "text-blue-600",
      bg: "bg-blue-500/10 border-blue-500/20",
    },
    {
      icon: Hammer,
      label: "Labour Cost",
      value: `${formatCurrency(totals.labourCost)} · ${totals.labourHours} hrs`,
      color: "text-amber-600",
      bg: "bg-amber-500/10 border-amber-500/20",
    },
    {
      icon: TrendingUp,
      label: "Est. Margin",
      value: formatCurrency(totals.margin),
      color: totals.margin >= 0 ? "text-emerald-600" : "text-rose-600",
      bg:
        totals.margin >= 0
          ? "bg-emerald-500/10 border-emerald-500/20"
          : "bg-rose-500/10 border-rose-500/20",
    },
  ];

  const pendingLinks = [
    {
      icon: Receipt,
      label: "Expenses",
      hint: "Tag expenses with this project from the Expenses module",
    },
    {
      icon: Truck,
      label: "GRNs",
      hint: "Receive stock against this project from the GRN module",
    },
    {
      icon: ShoppingCart,
      label: "Purchase Orders",
      hint: "Raise POs against this project from the Purchasing module",
    },
    {
      icon: DollarSign,
      label: "Sales Billed",
      hint: "Bill sales against this project from the Sales module",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {cards.map((kpi) => (
          <div
            key={kpi.label}
            className="bg-card border border-border rounded-2xl p-5 flex flex-col gap-3 shadow-xs"
          >
            <div className={`p-2.5 rounded-xl w-fit border ${kpi.bg}`}>
              <kpi.icon className={`w-5 h-5 ${kpi.color}`} />
            </div>
            <div>
              <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest">
                {kpi.label}
              </p>
              <h3 className="text-lg font-black text-foreground mt-1">
                {kpi.value}
              </h3>
            </div>
          </div>
        ))}
      </div>

      <div className="bg-card border border-border rounded-3xl p-6 shadow-xs">
        <h3 className="text-lg font-bold mb-1">Linked Finance Records</h3>
        <p className="text-xs font-medium text-muted-foreground mb-4">
          BOQ and labour roll up automatically. Expenses, GRNs, purchase orders
          and sales appear here once they are tagged with this project.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="flex items-center justify-between p-3 rounded-xl bg-muted/40 border border-border">
            <span className="text-[13px] font-semibold flex items-center gap-2">
              <Boxes className="w-4 h-4 text-blue-600" /> BOQ actuals posted
            </span>
            <span className="text-[13px] font-black">
              {formatCurrency(totals.boqAct)}
            </span>
          </div>
          <div className="flex items-center justify-between p-3 rounded-xl bg-muted/40 border border-border">
            <span className="text-[13px] font-semibold flex items-center gap-2">
              <Hammer className="w-4 h-4 text-amber-600" /> Labour posted
            </span>
            <span className="text-[13px] font-black">
              {formatCurrency(totals.labourCost)}
            </span>
          </div>
          {pendingLinks.map((row) => (
            <div
              key={row.label}
              className="flex items-center justify-between gap-3 p-3 rounded-xl border border-dashed border-border"
            >
              <span className="text-[13px] font-semibold flex items-center gap-2 text-muted-foreground">
                <row.icon className="w-4 h-4" /> {row.label}
              </span>
              <span className="text-[11px] text-muted-foreground text-right max-w-[60%]">
                {row.hint}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
