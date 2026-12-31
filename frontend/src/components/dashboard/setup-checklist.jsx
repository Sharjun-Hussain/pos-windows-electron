"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import useSWR from "swr";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import {
  CheckCircle2,
  Circle,
  Building2,
  Coins,
  Monitor,
  PackagePlus,
  ArrowRight,
  Sparkles,
  X,
  ChevronDown,
  ChevronUp,
  PartyPopper
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  getCookie,
  setCookie,
  SETUP_CHECKLIST_DISMISSED_COOKIE,
  SETUP_CHECKLIST_MANUAL_COOKIE,
  SETUP_CHECKLIST_CELEBRATED_COOKIE,
} from "@/lib/cookie-prefs";

const fetcher = (url, token) =>
  fetch(url, {
    headers: { Authorization: `Bearer ${token}` }
  }).then((res) => res.json());

// setupGuide is seeded by the server page (`/`) from the shared cookies so the
// first paint matches the real state — no late client-side flip/flash.
//   { celebrated: boolean, dismissed: boolean, manualSteps: object }
export default function SetupChecklist({ setupGuide = {}, inline = false } = {}) {
  const router = useRouter();
  const { data: session } = useSession();
  const { business, localization, pos, can, canOpen, isLoading } =
    useAppSettings();

  const [isVisible, setIsVisible] = useState(false);
  const [dismissed, setDismissed] = useState(() => Boolean(setupGuide?.dismissed));
  const [collapsed, setCollapsed] = useState(inline);
  const [completedSteps, setCompletedSteps] = useState(() => setupGuide?.manualSteps || {});

  // Helper for grand celebratory confetti burst with larger particle sizes (1.6x)
  const triggerConfettiBurst = async () => {
    try {
      const confettiModule = await import("canvas-confetti");
      const confetti = confettiModule.default || confettiModule;

      // Center grand cannon
      confetti({
        particleCount: 220,
        spread: 110,
        startVelocity: 50,
        scalar: 1.6, // 1.6x LARGER confetti size!
        origin: { y: 0.6 },
        colors: ["#10b981", "#14b8a6", "#3b82f6", "#f59e0b", "#ec4899", "#8b5cf6"]
      });

      // Side cannons after 200ms
      setTimeout(() => {
        confetti({
          particleCount: 100,
          angle: 60,
          spread: 80,
          scalar: 1.4,
          origin: { x: 0, y: 0.75 },
          colors: ["#10b981", "#14b8a6", "#3b82f6"]
        });
        confetti({
          particleCount: 100,
          angle: 120,
          spread: 80,
          scalar: 1.4,
          origin: { x: 1, y: 0.75 },
          colors: ["#f59e0b", "#ec4899", "#8b5cf6"]
        });
      }, 200);
    } catch (err) {
      console.warn("Confetti trigger notice:", err);
    }
  };

  // Query products from Database to check if organization has created at least 1 product
  const token = session?.user?.accessToken || session?.accessToken;
  const { data: productsRes } = useSWR(
    token && !isLoading && canOpen("/products")
      ? [`${process.env.NEXT_PUBLIC_API_BASE_URL}/products?size=1`, token]
      : null,
    ([url, t]) => fetcher(url, t)
  );

  useEffect(() => {
    // One-time migration from the old localStorage keys into cookies
    const migrateKey = (cookieKey) => {
      const legacy = localStorage.getItem(cookieKey);
      if (legacy !== null) {
        setCookie(cookieKey, legacy);
        localStorage.removeItem(cookieKey);
      }
    };
    migrateKey(SETUP_CHECKLIST_DISMISSED_COOKIE);
    migrateKey(SETUP_CHECKLIST_CELEBRATED_COOKIE);
    migrateKey(SETUP_CHECKLIST_MANUAL_COOKIE);

    // Check cookie for dismissal state
    const isDismissed = getCookie(SETUP_CHECKLIST_DISMISSED_COOKIE) === "true";
    if (isDismissed) {
      setDismissed(true);
    }

    // Load manually checked steps
    try {
      const savedSteps = JSON.parse(getCookie(SETUP_CHECKLIST_MANUAL_COOKIE) || "{}");
      setCompletedSteps(savedSteps);
    } catch {
      // fallback
    }

    // Trigger smooth linear slide-up animation on page load
    const animTimer = setTimeout(() => {
      setIsVisible(true);
    }, 150);

    return () => clearTimeout(animTimer);
  }, []);

  // Determine auto-completion states strictly from Database models
  const hasBusinessDetails = Boolean(business?.name && (business?.phone || business?.address || business?.email || business?.logo));
  const hasCurrencyConfigured = Boolean(localization?.currency);
  const hasPosConfigured = Boolean(pos && Object.keys(pos).length > 0);

  // Check if at least 1 product exists in the DB
  const productItems = productsRes?.data?.items || productsRes?.data?.rows || (Array.isArray(productsRes?.data) ? productsRes.data : []);
  const productTotal = productsRes?.data?.total || productsRes?.data?.count || productItems.length;
  const hasCreatedProducts = Boolean(productTotal > 0);

  const steps = [
    {
      id: "business",
      title: "Business & Store Identity",
      description: "Set business name, phone, address, and logo.",
      icon: Building2,
      link: "/settings?tab=business",
      actionText: "Configure Business",
      isAutoCompleted: hasBusinessDetails
    },
    {
      id: "currency",
      title: "Currency & Localization",
      description: "Set base currency (LKR, USD, AED), tax & date format.",
      icon: Coins,
      link: "/settings?tab=general",
      actionText: "Set Currency",
      isAutoCompleted: hasCurrencyConfigured
    },
    {
      id: "pos_layout",
      title: "POS Terminal Interface",
      description: "Select checkout interface (Retail / Restaurant / Wholesale).",
      icon: Monitor,
      needs: can(["pos_billing", "restaurant_pos", "manufacturing_pos"]),
      link: "/settings?tab=pos",
      actionText: "Configure POS",
      isAutoCompleted: hasPosConfigured
    },
    {
      id: "products",
      title: "Add Initial Products",
      description: "Initialize your catalog and opening stock levels.",
      icon: PackagePlus,
      needs: canOpen("/products"),
      link: "/products",
      actionText: "Go to Products",
      isAutoCompleted: hasCreatedProducts
    }
  ].filter((step) => step.needs !== false);

  const isStepDone = (step) => {
    return Boolean(completedSteps[step.id] || step.isAutoCompleted);
  };

  const toggleStepDone = (stepId) => {
    const updated = { ...completedSteps, [stepId]: !completedSteps[stepId] };
    setCompletedSteps(updated);
    setCookie("store_setup_checklist_manual", JSON.stringify(updated));
  };

  const totalSteps = steps.length;
  const completedCount = steps.filter(step => isStepDone(step)).length;
  const progressPercent = Math.round((completedCount / totalSteps) * 100);

  // Trigger celebration confetti when landing on dashboard after completing all steps
  useEffect(() => {
    if (progressPercent === 100 && isVisible && !isLoading) {
      const isAlreadyCelebrated =
        setupGuide?.celebrated || getCookie(SETUP_CHECKLIST_CELEBRATED_COOKIE) === "true";
      if (!isAlreadyCelebrated) {
        setCookie(SETUP_CHECKLIST_CELEBRATED_COOKIE, "true");

        triggerConfettiBurst();

        // Auto-close / dismiss the checklist permanently after celebration
        const dismissTimer = setTimeout(() => {
          setDismissed(true);
          setCookie(SETUP_CHECKLIST_DISMISSED_COOKIE, "true");
        }, 3500);

        return () => clearTimeout(dismissTimer);
      }
    }
  }, [progressPercent, isVisible, isLoading, setupGuide?.celebrated]);

  const handleDismiss = () => {
    setDismissed(true);
    setCookie(SETUP_CHECKLIST_DISMISSED_COOKIE, "true");
  };

  // Server-seeded flag: once celebrated, the guide is permanently hidden.
  // Evaluating it here (not just on state) means the first server-rendered HTML
  // already omits the widget — no flash of the card/button after hydration.
  if (setupGuide?.celebrated) {
    return null;
  }

  // Check if store setup is 100% completed and celebrated
  const isFullyCompletedAndCelebrated =
    progressPercent === 100 &&
    typeof window !== "undefined" &&
    (setupGuide?.celebrated || getCookie(SETUP_CHECKLIST_CELEBRATED_COOKIE) === "true");

  // If setup is 100% completed and celebrated, fully hide from dashboard (no floating button or checklist)
  if (isFullyCompletedAndCelebrated) {
    return null;
  }

  // If manually dismissed or timer hasn't fired yet
  if (dismissed || !isVisible) {
    if (dismissed) {
      return (
        <div className={inline ? "order-last flex justify-end" : "fixed right-4 bottom-24 z-20 md:right-6 md:bottom-12 animate-in fade-in slide-in-from-bottom-4 duration-500"}>
          <button
            onClick={() => {
              setDismissed(false);
              setIsVisible(true);
              setCookie(SETUP_CHECKLIST_DISMISSED_COOKIE, "");
            }}
            className="flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-full shadow-lg hover:shadow-xl transition-all border border-emerald-400/30"
          >
            <Sparkles className="w-4 h-4 animate-pulse" />
            <span>Store Setup Guide</span>
            <span className="bg-emerald-900/60 px-2 py-0.5 rounded-full text-[10px]">
              {completedCount}/{totalSteps}
            </span>
          </button>
        </div>
      );
    }
    return null;
  }

  return (
    <div
      className={
        inline
          ? "w-full"
          : "fixed right-4 bottom-24 z-20 w-[calc(100vw-2rem)] max-w-md md:right-6 md:bottom-12 transition-all duration-700 ease-out animate-in slide-in-from-bottom-10 fade-in duration-700"
      }
    >
      <div className={cn("relative overflow-hidden rounded-2xl border transition-all", inline ? "border-border bg-card p-4" : "border-emerald-300/80 dark:border-emerald-800/80 bg-white/95 dark:bg-slate-950/95 backdrop-blur-xl p-5 shadow-2xl shadow-emerald-950/20")}>
        {/* Background Decorative Gradient Highlights */}
        <div className="absolute top-0 right-0 -mt-8 -mr-8 w-36 h-36 bg-emerald-500/15 rounded-full blur-2xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 -mb-8 -ml-8 w-36 h-36 bg-teal-500/15 rounded-full blur-2xl pointer-events-none" />

        {/* Header Bar */}
        <div className="flex items-center justify-between gap-3 mb-3.5">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-gradient-to-br from-emerald-500 to-teal-600 text-white rounded-xl shadow-md shadow-emerald-500/30">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight">
                  Store Setup Guide
                </h3>
                <span className="px-2 py-0.5 text-[10px] font-extrabold bg-emerald-100 text-emerald-800 dark:bg-emerald-900/80 dark:text-emerald-300 rounded-full">
                  {progressPercent === 100 ? "Complete!" : `${completedCount}/${totalSteps} Done`}
                </span>
              </div>
              <p className="text-[11px] text-slate-700 dark:text-slate-300 font-medium">
                Configure essential settings for your store
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setCollapsed(!collapsed)}
              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200 transition-colors"
              title={collapsed ? "Expand Sheet" : "Collapse Sheet"}
            >
              {collapsed ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
            <button
              onClick={handleDismiss}
              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200 transition-colors"
              title="Close Guide"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Linear Progress Bar */}
        <div className="w-full bg-slate-200 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden mb-4">
          <div
            className="bg-gradient-to-r from-emerald-500 to-teal-400 h-full rounded-full transition-all duration-700 ease-in-out"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* Vertical Stack List (One by One) */}
        {!collapsed && (
          <div className="flex flex-col gap-2.5 max-h-[380px] overflow-y-auto pr-1 custom-scrollbar">
            {steps.map((step, idx) => {
              const Icon = step.icon;
              const done = isStepDone(step);

              return (
                <div
                  key={step.id}
                  className={cn(
                    "group flex items-center justify-between gap-3 p-3 rounded-xl border transition-all duration-300 ease-out",
                    done
                      ? "bg-slate-100/80 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800/80"
                      : "bg-white dark:bg-slate-900/90 border-slate-200 dark:border-slate-800 hover:border-emerald-400 dark:hover:border-emerald-600 shadow-xs hover:shadow-md"
                  )}
                  style={{
                    animationDelay: `${idx * 150}ms`
                  }}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      onClick={() => toggleStepDone(step.id)}
                      className="shrink-0 text-slate-400 hover:text-emerald-500 transition-colors focus:outline-none"
                    >
                      {done ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 fill-emerald-100 dark:fill-emerald-950/60" />
                      ) : (
                        <Circle className="w-4 h-4 text-slate-400 dark:text-slate-600 group-hover:text-emerald-500" />
                      )}
                    </button>

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <Icon className={cn("w-3.5 h-3.5 shrink-0", done ? "text-slate-500 dark:text-slate-400" : "text-emerald-600 dark:text-emerald-400")} />
                        <h4
                          className={cn(
                            "text-xs font-bold truncate",
                            done ? "line-through text-slate-600 dark:text-slate-400" : "text-slate-900 dark:text-white"
                          )}
                        >
                          {step.title}
                        </h4>
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate mt-0.5 font-medium">
                        {step.description}
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={() => router.push(step.link)}
                    className={cn(
                      "shrink-0 text-[11px] font-bold px-2.5 py-1 rounded-lg flex items-center gap-1 transition-all",
                      done
                        ? "bg-slate-200/90 text-slate-700 hover:bg-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                        : "bg-emerald-50 text-emerald-800 border border-emerald-200/80 hover:bg-emerald-600 hover:text-white dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800 dark:hover:bg-emerald-600 shadow-xs"
                    )}
                  >
                    <span>{step.actionText}</span>
                    <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
