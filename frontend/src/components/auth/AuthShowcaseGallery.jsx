"use client";

import {
  Boxes,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Pause,
  Play,
  Receipt,
  Scale,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Terminal,
  TrendingUp,
  Users,
  Zap,
} from "lucide-react";
import { memo, useCallback, useEffect, useState } from "react";
import { BRAND } from "@/config/brand";
import BackgroundMotionCanvas from "./BackgroundMotionCanvas";

// Default ERP showcase modules with rich, interactive software micro-previews
const ERP_MODULES = [
  {
    id: "pos",
    tag: "High-Speed POS Engine",
    title: "Sub-Second Checkout.\nZero-Downtime Offline Sync.",
    description:
      "Handle thousands of concurrent transactions with local indexed caching, automatic peripheral hardware binding, and instantaneous electronic receipt dispatch.",
    statPrimary: "$54,320",
    statPrimaryLabel: "Today's GMV",
    statSecondary: "28ms",
    statSecondaryLabel: "Avg Scan Speed",
    statHighlight: "< 0.3s Checkout",
    icon: ShoppingCart,
    preview: {
      type: "pos",
      register: "Register #04 · Central Store",
      cashier: "Marcus Vance",
      recentItem: "Industrial Barcode Scanner X2",
      total: "$189.50",
      status: "NFC Contactless · Paid",
      queue: "0 Pending (Synced)",
    },
  },
  {
    id: "inventory",
    tag: "Multi-Hub Inventory",
    title: "Real-Time Stock Accuracy.\nPredictive Safety Thresholds.",
    description:
      "Gain full visibility across all distribution centers, central fulfillment hubs, transit batches, and automated supplier replenishment triggers.",
    statPrimary: "99.8%",
    statPrimaryLabel: "Stock Accuracy",
    statSecondary: "3 Hubs",
    statSecondaryLabel: "Synchronized",
    statHighlight: "Zero Stockouts",
    icon: Boxes,
    preview: {
      type: "inventory",
      hubs: [
        { name: "Main Logistics Hub", capacity: "92%", color: "emerald" },
        { name: "Metro Depot #02", capacity: "78%", color: "teal" },
        { name: "Airport Cargo Hub", capacity: "54%", color: "cyan" },
      ],
      alert: "Auto-PO #894 Dispatched · 250 Units En Route",
    },
  },
  {
    id: "finance",
    tag: "Automated Ledger & Tax",
    title: "Continuous Reconciliations.\nReal-Time Cashflow Visibility.",
    description:
      "Automate sales journalization, purchase accruals, supplier returns, and tax compliance. Generate compliant VAT/GST filings and forward-looking EBITDA forecasts.",
    statPrimary: "+32.4%",
    statPrimaryLabel: "Net EBITDA Margin",
    statSecondary: "$1.42M",
    statSecondaryLabel: "Reconciled Today",
    statHighlight: "GAAP & IFRS Compliant",
    icon: TrendingUp,
    preview: {
      type: "finance",
      balanced: "$1,429,800.00",
      auditStatus: "Balanced & Verified",
      margin: "41.2% Gross Margin",
      trend: "+14.8% vs last month",
    },
  },
  {
    id: "hrm",
    tag: "Workforce & Biometrics",
    title: "Biometric Attendance.\nDynamic Roster & Payroll Sync.",
    description:
      "Empower branch managers with automated shift optimization, biometric punch logs, overtime calculators, and strict role-based access tiers.",
    statPrimary: "156",
    statPrimaryLabel: "Active Staff On-Duty",
    statSecondary: "98.9%",
    statSecondaryLabel: "Roster Adherence",
    statHighlight: "Automated Payroll",
    icon: Users,
    preview: {
      type: "hrm",
      branches: "8 Active Branch Locations",
      lastPunch: "Sarah Jenkins · Floor 2 · On Time",
      overtime: "0 Overtime Deviations",
    },
  },
];

const AUTOPLAY_DURATION = 7000; // 7 seconds per slide

const AuthShowcaseGallery = memo(
  ({
    customTitle,
    customDescription,
    customIcon: CustomIcon,
    customLogo,
    customStats,
    showErpGallery = false,
  }) => {
    const isCustomOverride = !showErpGallery && Boolean(customTitle);

    const [activeIndex, setActiveIndex] = useState(0);
    const [isPlaying, setIsPlaying] = useState(true);
    const [progress, setProgress] = useState(0);

    const nextSlide = useCallback(() => {
      setActiveIndex((prev) => (prev + 1) % ERP_MODULES.length);
      setProgress(0);
    }, []);

    const prevSlide = useCallback(() => {
      setActiveIndex(
        (prev) => (prev - 1 + ERP_MODULES.length) % ERP_MODULES.length,
      );
      setProgress(0);
    }, []);

    const selectSlide = useCallback((index) => {
      setActiveIndex(index);
      setProgress(0);
    }, []);

    // Auto-advance progress timer
    useEffect(() => {
      if (!isPlaying || isCustomOverride) return;

      const intervalMs = 100;
      const step = (intervalMs / AUTOPLAY_DURATION) * 100;

      const timer = setInterval(() => {
        setProgress((prev) => {
          if (prev >= 100) {
            nextSlide();
            return 0;
          }
          return prev + step;
        });
      }, intervalMs);

      return () => clearInterval(timer);
    }, [isPlaying, nextSlide, isCustomOverride]);

    const activeModule = ERP_MODULES[activeIndex];
    const _ActiveIcon = activeModule.icon;

    return (
      <section
        aria-label="Enterprise Product Showcase Gallery"
        className="hidden lg:flex lg:w-[54%] xl:w-[58%] relative bg-zinc-950 text-white p-8 xl:p-12 overflow-hidden flex-col justify-between border-r border-white/5 select-none"
        onMouseEnter={() => setIsPlaying(false)}
        onMouseLeave={() => setIsPlaying(true)}
      >
        {/* Dynamic Background Motion Mesh + Ambient Lighting */}
        <BackgroundMotionCanvas
          videoUrl="https://cdn.pixabay.com/video/2019/04/16/22818-331005892_large.mp4"
          isMotionActive={isPlaying}
        />

        {/* TOP BAR: Brand Identity & Telemetry Status */}
        <div className="relative z-10 flex items-center justify-between w-full">
          <div className="flex items-center gap-3">
            {customLogo ? (
              <img
                src={customLogo}
                alt={BRAND.name}
                className="h-9 w-auto object-contain brightness-110"
              />
            ) : (
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-400 p-0.5 shadow-lg shadow-emerald-500/20">
                  <div className="w-full h-full bg-zinc-950 rounded-[10px] flex items-center justify-center">
                    <Terminal className="h-4.5 w-4.5 text-emerald-400" />
                  </div>
                </div>
                <div className="flex flex-col">
                  <div className="flex items-center gap-2">
                    <span className="font-extrabold tracking-tight text-white text-base">
                      {BRAND.name}
                    </span>
                    <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                      Enterprise ERP
                    </span>
                  </div>
                  <span className="text-[11px] text-zinc-400">
                    Mission-Critical Operations
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Real-Time SLA Telemetry Pill */}
          <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/5 border border-white/10 backdrop-blur-md">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
            </span>
            <span className="text-[11px] font-semibold text-zinc-300 tracking-tight">
              All Systems Operational · 99.99% SLA
            </span>
          </div>
        </div>

        {/* MIDDLE SECTION: Custom Override (e.g. Password Reset) OR Rich ERP Carousel */}
        {isCustomOverride ? (
          <div className="relative z-10 max-w-xl my-auto py-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="mb-6">
              {CustomIcon ? (
                <div className="inline-flex items-center justify-center h-16 w-16 rounded-2xl bg-emerald-600/20 border border-emerald-500/30 backdrop-blur-md text-emerald-400 shadow-xl">
                  <CustomIcon className="h-8 w-8" />
                </div>
              ) : (
                <div className="inline-flex items-center justify-center h-16 w-16 rounded-2xl bg-emerald-600/20 border border-emerald-500/30 backdrop-blur-md text-emerald-400 shadow-xl">
                  <ShieldCheck className="h-8 w-8" />
                </div>
              )}
            </div>
            <h1 className="text-3xl xl:text-4xl font-bold text-white mb-4 tracking-tight whitespace-pre-line leading-tight">
              {customTitle}
            </h1>
            <p className="text-zinc-400 text-base xl:text-lg leading-relaxed mb-8">
              {customDescription}
            </p>

            {customStats && (
              <div className="grid grid-cols-2 gap-4">
                {customStats.map((stat, idx) => (
                  <div
                    key={stat.label || `stat-${idx}`}
                    className="p-4 rounded-xl bg-white/[0.04] border border-white/10 backdrop-blur-md"
                  >
                    <div
                      className={`text-2xl font-bold ${stat.highlight ? "text-emerald-400" : "text-white"}`}
                    >
                      {stat.value}
                    </div>
                    <div className="text-xs text-zinc-400 mt-1">
                      {stat.label}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="relative z-10 my-auto py-6 xl:py-10 flex flex-col justify-center">
            {/* Slide Category Badge */}
            <div className="flex items-center gap-2 mb-3">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 backdrop-blur-md">
                <Sparkles className="h-3 w-3" />
                {activeModule.tag}
              </span>
              <span className="text-[11px] text-zinc-500 uppercase tracking-widest font-mono">
                0{activeIndex + 1} / 0{ERP_MODULES.length}
              </span>
            </div>

            {/* Headline */}
            <h1 className="text-3xl xl:text-4xl font-extrabold text-white tracking-tight leading-[1.18] whitespace-pre-line mb-3 min-h-[5rem]">
              {activeModule.title}
            </h1>

            {/* Subtitle / Description */}
            <p className="text-zinc-300 text-sm xl:text-[15px] leading-relaxed max-w-xl mb-6">
              {activeModule.description}
            </p>

            {/* INTERACTIVE SOFTWARE MICRO-PREVIEW CARD */}
            <div className="relative max-w-xl rounded-2xl bg-zinc-900/80 border border-white/10 p-5 backdrop-blur-xl shadow-2xl overflow-hidden mb-6 group transition-all duration-300 hover:border-emerald-500/30">
              {/* Subtle top glare line */}
              <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-emerald-500/40 to-transparent" />

              {/* POS Preview */}
              {activeModule.preview.type === "pos" && (
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between pb-3 border-b border-white/5">
                    <div className="flex items-center gap-2">
                      <div className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                      <span className="text-xs font-mono font-semibold text-zinc-300">
                        {activeModule.preview.register}
                      </span>
                    </div>
                    <span className="text-[11px] text-zinc-400">
                      Cashier:{" "}
                      <strong className="text-white">
                        {activeModule.preview.cashier}
                      </strong>
                    </span>
                  </div>

                  <div className="flex items-center justify-between bg-black/40 rounded-xl p-3 border border-white/5">
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400">
                        <Receipt className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-white">
                          {activeModule.preview.recentItem}
                        </div>
                        <div className="text-[10px] text-zinc-400">
                          SKU-99214 · Instant Hardware Scan
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-mono font-bold text-emerald-400">
                        {activeModule.preview.total}
                      </div>
                      <div className="text-[9px] font-bold text-emerald-300 uppercase tracking-wider">
                        {activeModule.preview.status}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                    <div className="p-2 rounded-lg bg-white/[0.02] border border-white/5">
                      <div className="text-xs font-mono font-bold text-white">
                        {activeModule.statPrimary}
                      </div>
                      <div className="text-[10px] text-zinc-400">
                        {activeModule.statPrimaryLabel}
                      </div>
                    </div>
                    <div className="p-2 rounded-lg bg-white/[0.02] border border-white/5">
                      <div className="text-xs font-mono font-bold text-emerald-400">
                        {activeModule.statSecondary}
                      </div>
                      <div className="text-[10px] text-zinc-400">
                        {activeModule.statSecondaryLabel}
                      </div>
                    </div>
                    <div className="p-2 rounded-lg bg-white/[0.02] border border-white/5">
                      <div className="text-xs font-mono font-bold text-cyan-400">
                        {activeModule.statHighlight}
                      </div>
                      <div className="text-[10px] text-zinc-400">
                        SLA Target
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Inventory Preview */}
              {activeModule.preview.type === "inventory" && (
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between pb-3 border-b border-white/5">
                    <span className="text-xs font-mono font-semibold text-zinc-300">
                      Multi-Warehouse Live Telemetry
                    </span>
                    <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400">
                      Synced
                    </span>
                  </div>

                  <div className="space-y-2">
                    {activeModule.preview.hubs.map((hub, i) => (
                      <div
                        key={hub.name || `hub-${i}`}
                        className="flex items-center justify-between text-xs bg-black/40 rounded-lg p-2 px-3 border border-white/5"
                      >
                        <span className="text-zinc-300">{hub.name}</span>
                        <div className="flex items-center gap-2">
                          <div className="w-24 h-1.5 rounded-full bg-white/10 overflow-hidden">
                            <div
                              className="h-full bg-emerald-500 rounded-full"
                              style={{ width: hub.capacity }}
                            />
                          </div>
                          <span className="text-[11px] font-mono font-bold text-white">
                            {hub.capacity}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center gap-2 text-xs text-emerald-400 bg-emerald-500/10 p-2.5 rounded-lg border border-emerald-500/20">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span className="truncate">
                      {activeModule.preview.alert}
                    </span>
                  </div>
                </div>
              )}

              {/* Finance Preview */}
              {activeModule.preview.type === "finance" && (
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between pb-3 border-b border-white/5">
                    <span className="text-xs font-mono font-semibold text-zinc-300">
                      Automated General Ledger · Double-Entry
                    </span>
                    <span className="text-[11px] font-semibold text-emerald-400">
                      {activeModule.preview.auditStatus}
                    </span>
                  </div>

                  <div className="flex items-center justify-between bg-black/40 rounded-xl p-3 border border-white/5">
                    <div>
                      <div className="text-[10px] text-zinc-400 uppercase tracking-wider font-semibold">
                        Balanced Ledger Volume
                      </div>
                      <div className="text-xl font-mono font-bold text-white tracking-tight">
                        {activeModule.preview.balanced}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-xs font-semibold text-emerald-400">
                        {activeModule.preview.margin}
                      </div>
                      <div className="text-[10px] text-zinc-400">
                        {activeModule.preview.trend}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-center pt-1">
                    <div className="p-2 rounded-lg bg-white/[0.02] border border-white/5">
                      <div className="text-sm font-mono font-bold text-emerald-400">
                        {activeModule.statPrimary}
                      </div>
                      <div className="text-[10px] text-zinc-400">
                        {activeModule.statPrimaryLabel}
                      </div>
                    </div>
                    <div className="p-2 rounded-lg bg-white/[0.02] border border-white/5">
                      <div className="text-sm font-mono font-bold text-white">
                        {activeModule.statSecondary}
                      </div>
                      <div className="text-[10px] text-zinc-400">
                        {activeModule.statSecondaryLabel}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* HRM Preview */}
              {activeModule.preview.type === "hrm" && (
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between pb-3 border-b border-white/5">
                    <span className="text-xs font-mono font-semibold text-zinc-300">
                      Biometric Roster & Workforce Synchronization
                    </span>
                    <span className="text-[10px] text-emerald-400 font-semibold">
                      Live Stream
                    </span>
                  </div>

                  <div className="bg-black/40 rounded-xl p-3 border border-white/5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-white font-medium">
                        {activeModule.preview.branches}
                      </span>
                      <span className="text-[11px] font-mono text-emerald-400 font-bold">
                        100% In Sync
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-[11px] text-zinc-400 pt-1 border-t border-white/5">
                      <Clock className="h-3.5 w-3.5 text-emerald-400" />
                      <span>{activeModule.preview.lastPunch}</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-center pt-1">
                    <div className="p-2 rounded-lg bg-white/[0.02] border border-white/5">
                      <div className="text-sm font-mono font-bold text-white">
                        {activeModule.statPrimary} Active
                      </div>
                      <div className="text-[10px] text-zinc-400">
                        {activeModule.statPrimaryLabel}
                      </div>
                    </div>
                    <div className="p-2 rounded-lg bg-white/[0.02] border border-white/5">
                      <div className="text-sm font-mono font-bold text-emerald-400">
                        {activeModule.statSecondary}
                      </div>
                      <div className="text-[10px] text-zinc-400">
                        {activeModule.statSecondaryLabel}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* MODULE SELECTOR TABS WITH DYNAMIC PROGRESS INDICATORS */}
            <div className="flex items-center gap-2 max-w-xl">
              {ERP_MODULES.map((mod, idx) => {
                const isActive = idx === activeIndex;
                return (
                  <button
                    key={mod.id}
                    type="button"
                    onClick={() => selectSlide(idx)}
                    className={`flex-1 text-left relative py-2.5 px-3 rounded-xl border transition-all duration-300 ${
                      isActive
                        ? "bg-white/10 border-white/20 text-white shadow-lg"
                        : "bg-white/[0.03] border-white/5 text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.06]"
                    }`}
                  >
                    <div className="text-[11px] font-bold tracking-tight truncate">
                      {mod.tag.split(" ")[0]}
                    </div>
                    {/* Progress Bar under active tab */}
                    <div className="w-full h-1 bg-white/10 rounded-full mt-1.5 overflow-hidden">
                      <div
                        className="h-full bg-emerald-400 rounded-full transition-all duration-100"
                        style={{
                          width: isActive ? `${progress}%` : "0%",
                        }}
                      />
                    </div>
                  </button>
                );
              })}

              {/* Prev / Play / Next Controls */}
              <div className="flex items-center gap-1 pl-1">
                <button
                  type="button"
                  onClick={prevSlide}
                  title="Previous Slide"
                  className="p-2 rounded-lg bg-white/5 border border-white/10 text-zinc-400 hover:text-white hover:bg-white/10 transition-all"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setIsPlaying((p) => !p)}
                  title={isPlaying ? "Pause Autoplay" : "Resume Autoplay"}
                  className="p-2 rounded-lg bg-white/5 border border-white/10 text-zinc-400 hover:text-white hover:bg-white/10 transition-all"
                >
                  {isPlaying ? (
                    <Pause className="h-4 w-4 text-emerald-400" />
                  ) : (
                    <Play className="h-4 w-4" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={nextSlide}
                  title="Next Slide"
                  className="p-2 rounded-lg bg-white/5 border border-white/10 text-zinc-400 hover:text-white hover:bg-white/10 transition-all"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* BOTTOM SECTION: Enterprise Trust Marks & Verified Quote */}
        <div className="relative z-10 pt-5 pb-3 border-t border-white/5 flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-400">
            <div className="flex items-center gap-4">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                SOC 2 Type II
              </span>
              <span className="flex items-center gap-1.5">
                <Zap className="h-3.5 w-3.5 text-teal-400" />
                256-Bit TLS
              </span>
              <span className="flex items-center gap-1.5">
                <Scale className="h-3.5 w-3.5 text-cyan-400" />
                ISO 27001
              </span>
            </div>
            <span className="text-[11px] text-zinc-500 font-mono">
              Encrypted Datacenter Nodes
            </span>
          </div>

          <p className="text-[12px] italic text-zinc-400 leading-relaxed">
            &ldquo;CoDesk unified our 14 retail branches and central logistics
            hub into a single real-time ledger. Daily reconciliation time
            dropped by 85%.&rdquo;
          </p>
        </div>
      </section>
    );
  },
);

AuthShowcaseGallery.displayName = "AuthShowcaseGallery";

export default AuthShowcaseGallery;
