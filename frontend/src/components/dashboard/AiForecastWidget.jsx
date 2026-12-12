"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { 
  Brain, 
  Sparkles, 
  TrendingUp, 
  AlertTriangle, 
  RefreshCw, 
  ArrowUpRight, 
  ShoppingBag, 
  PackageCheck, 
  Layers, 
  Zap, 
  CheckCircle2,
  Calendar,
  DollarSign
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useSession } from "next-auth/react";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { toast } from "sonner";

export default function AiForecastWidget() {
  const { data: session } = useSession();
  const { business } = useAppSettings();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [data, setData] = useState(null);
  const [shouldLoad, setShouldLoad] = useState(false);
  const widgetRef = useRef(null);

  const currencySymbol = business?.currency_symbol || (business?.currency === 'LKR' || !business?.currency ? 'Rs.' : business?.currency);

  const fetchForecast = async (isManual = false) => {
    if (isManual) setRefreshing(true);
    else if (!data) setLoading(true);

    try {
      const token = session?.user?.accessToken || session?.accessToken;
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/ai/forecast`, {
        headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) }
      });
      const result = await res.json();
      if (res.ok && result.data) {
        setData(result.data);
        if (isManual) toast.success("AI Sales Forecast updated with latest store data");
      }
    } catch (err) {
      console.error("Failed to load AI Sales Forecast", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (!shouldLoad) return;
    fetchForecast();
  }, [shouldLoad, session]);

  // Lazy-load: only request the forecast once the widget scrolls near the
  // viewport, so this heavy AI call never blocks the initial page render.
  useEffect(() => {
    const el = widgetRef.current;
    if (!el || shouldLoad) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldLoad(true);
          observer.disconnect();
        }
      },
      { rootMargin: "300px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [shouldLoad]);

  if (!shouldLoad) {
    return (
      <div ref={widgetRef}>
        <Card className="bg-slate-900 border-slate-800 text-white rounded-2xl p-6 shadow-md">
          <div className="flex items-center gap-3.5">
            <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
              <Brain className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold tracking-tight text-white">AI Demand & Sales Forecast</h3>
              <p className="text-xs text-slate-400 mt-0.5 font-medium">Smart inventory forecasting loads as you scroll.</p>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  if (loading) {
    return (
      <Card className="bg-slate-900 border-slate-800 text-white rounded-2xl p-6 shadow-md animate-skeleton-shimmer">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-8 h-8 rounded-lg bg-slate-800" />
          <div className="h-4 w-48 bg-slate-800 rounded" />
        </div>
        <div className="h-32 bg-slate-800/50 rounded-xl" />
      </Card>
    );
  }

  // Hide the AI Forecast Widget completely from the Dashboard if no AI API key is configured in settings
  if (!data || data.has_ai_key === false || data.enabled === false) {
    return null;
  }

  const maxRevenue = Math.max(...(data?.daily_forecast?.map(d => d.predicted_revenue) || [100]));

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 text-white shadow-xl space-y-6 relative overflow-hidden">
      
      {/* Background ambient glow */}
      <div className="absolute top-0 right-0 -mt-10 -mr-10 w-72 h-72 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

      {/* ─── WIDGET HEADER ─── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-10">
        <div className="flex items-center gap-3.5">
          <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
            <Brain className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-extrabold tracking-tight text-white">AI Demand & Sales Forecast</h3>
              <Badge className="bg-emerald-500/20 text-emerald-300 border-emerald-500/30 text-[10px] font-bold uppercase tracking-wider">
                7-Day Predictive Engine
              </Badge>
            </div>
            <p className="text-xs text-slate-400 mt-0.5 font-medium">
              Neural demand trajectory analysis & smart inventory stockout warnings
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Button
            size="sm"
            onClick={() => fetchForecast(true)}
            disabled={refreshing}
            className="h-8 px-3 text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-lg gap-1.5 transition-all"
          >
            <RefreshCw className={cn("w-3.5 h-3.5 text-emerald-400", refreshing && "animate-spin")} />
            <span>{refreshing ? "Analysing..." : "Refresh Forecast"}</span>
          </Button>
        </div>
      </div>

      {/* ─── INSIGHT SUMMARY BANNER ─── */}
      {data?.insight_summary && (
        <div className="bg-slate-800/80 border border-slate-700/60 rounded-xl p-4 flex items-start gap-3 relative z-10">
          <Sparkles className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <div className="flex-1 text-xs text-slate-300 font-medium leading-relaxed">
            <span className="font-bold text-emerald-400 mr-1.5">AI Executive Insight:</span>
            {data.insight_summary}
          </div>
          {data?.growth_trend && (
            <div className="px-2.5 py-1 bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 rounded-lg font-bold text-xs shrink-0 flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5" />
              {data.growth_trend}
            </div>
          )}
        </div>
      )}

      {/* ─── MAIN CONTENT GRID (FORECAST CHART + REORDER ALERTS) ─── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 relative z-10">
        
        {/* 7-DAY FORECAST BAR CHART */}
        <div className="lg:col-span-2 bg-slate-950/60 border border-slate-800/80 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-300 uppercase tracking-wider">
              <Calendar className="w-3.5 h-3.5 text-emerald-400" />
              Predicted Revenue Trajectory
            </div>
            <div className="text-xs font-semibold text-slate-400">
              Total 7D Forecast: <span className="font-bold text-emerald-400">{currencySymbol} {(data.predicted_total_7d_revenue || 0).toLocaleString()}</span>
            </div>
          </div>

          {/* Bar Chart Visualization Area */}
          <div className="pt-2">
            <div className="flex items-end justify-between gap-3 h-36 border-b border-slate-800/80 pb-1">
              {data.daily_forecast?.map((item, idx) => {
                const heightPercent = maxRevenue > 0 ? Math.round((item.predicted_revenue / maxRevenue) * 100) : 10;
                const isTopDay = heightPercent >= 90;

                return (
                  <div key={idx} className="flex-1 flex flex-col items-center justify-end h-full group relative">
                    {/* Amount Tag */}
                    <span className={cn(
                      "text-[10px] font-bold mb-1 transition-all whitespace-nowrap",
                      isTopDay ? "text-emerald-400" : "text-slate-400 group-hover:text-emerald-300"
                    )}>
                      {currencySymbol} {(item.predicted_revenue / 1000).toFixed(1)}k
                    </span>

                    {/* Gradient Bar */}
                    <div 
                      className={cn(
                        "w-full rounded-t-lg transition-all duration-500 relative overflow-hidden shadow-sm",
                        isTopDay 
                          ? "bg-gradient-to-t from-emerald-700 via-emerald-600 to-emerald-400 shadow-emerald-500/20" 
                          : "bg-slate-800 group-hover:bg-gradient-to-t group-hover:from-emerald-800 group-hover:to-emerald-500"
                      )}
                      style={{ height: `${Math.max(heightPercent, 15)}%` }}
                    >
                      <div className="absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-white/10" />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* X-Axis Labels Row */}
            <div className="flex items-center justify-between gap-3 pt-2">
              {data.daily_forecast?.map((item, idx) => (
                <div key={idx} className="flex-1 text-center">
                  <p className="text-xs font-bold text-slate-200 leading-none">{item.day}</p>
                  <p className="text-[9px] font-medium text-slate-500 mt-1">{item.confidence}% conf</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* SMART REORDER ALERTS PANEL */}
        <div className="bg-slate-950/60 border border-slate-800/80 rounded-xl p-5 space-y-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-slate-300 uppercase tracking-wider mb-3">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
              Smart Reorder Alerts
            </div>

            <div className="space-y-2.5 max-h-52 overflow-y-auto thin-scrollbar pr-1">
              {data.reorder_alerts && data.reorder_alerts.length > 0 ? (
                data.reorder_alerts.map((alert, i) => (
                  <div key={i} className="p-2.5 bg-slate-900 border border-slate-800/90 rounded-lg flex items-center justify-between gap-3">
                    <div className="flex flex-col min-w-0">
                      <span className="text-xs font-bold text-white truncate">{alert.product_name}</span>
                      <span className="text-[10px] text-slate-400 font-medium">
                        Stock: <span className="text-amber-400 font-bold">{alert.current_stock}</span> • Depletion in {alert.depletion_days}d
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[10px] font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                        +{alert.recommended_reorder} Qty
                      </span>
                    </div>
                  </div>
                ))
              ) : (
                <div className="p-4 text-center text-xs text-slate-500 font-medium">
                  <CheckCircle2 className="w-5 h-5 text-emerald-400 mx-auto mb-1 opacity-80" />
                  All inventory levels optimal. No stockouts expected.
                </div>
              )}
            </div>
          </div>

          <Link href="/purchase/purchase-orders/create">
            <Button size="sm" className="w-full h-8 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg gap-1.5 transition-all">
              <ShoppingBag className="w-3.5 h-3.5" />
              Create Reorder Purchase Order
            </Button>
          </Link>
        </div>

      </div>

    </div>
  );
}
