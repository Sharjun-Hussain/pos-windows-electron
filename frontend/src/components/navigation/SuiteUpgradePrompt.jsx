"use client";

import { useRouter } from "next/navigation";
import {
  Lock,
  Sparkles,
  ArrowLeft,
  ArrowUpRight,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { navigateToSuite } from "@/lib/suiteUrls";

export function SuiteUpgradePrompt({
  suiteTitle = "Module",
  description = "This module is not included in your current subscription plan. Upgrade your plan or add this suite to unlock it for your team.",
  upgradeUrl = "/subscription",
}) {
  const router = useRouter();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/90 p-6 backdrop-blur-md animate-in fade-in duration-300">
      <div className="relative w-full max-w-lg overflow-hidden rounded-2xl border border-gray-200 bg-white p-8 text-center shadow-2xl dark:border-white/[0.08] dark:bg-[#141518] dark:shadow-[0_28px_70px_-30px_rgba(0,0,0,0.8)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_60%_55%_at_50%_0%,rgba(16,185,129,0.12),transparent_70%)] dark:bg-[radial-gradient(ellipse_60%_55%_at_50%_0%,rgba(16,185,129,0.16),transparent_70%)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald-500/50 to-transparent"
        />

        <div className="relative flex flex-col items-center">
          <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl border border-gray-200 bg-gray-100 text-gray-700 dark:border-white/[0.08] dark:bg-white/[0.05] dark:text-gray-200">
            <Lock className="size-5" />
          </div>

          <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
            <Sparkles className="size-3" />
            <span>Enterprise Suite</span>
          </div>

          <h2 className="text-2xl font-semibold tracking-tight text-foreground">
            Unlock {suiteTitle}
          </h2>

          <p className="mt-2.5 max-w-[400px] text-[13.5px] leading-relaxed text-muted-foreground">
            {description}
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5">
            <Button
              variant="outline"
              onClick={() => navigateToSuite("/", router, { suite: "erp" })}
              className="h-10 cursor-pointer gap-2 rounded-lg border-gray-200 px-4 text-[13px] font-medium shadow-none dark:border-white/[0.1]"
            >
              <ArrowLeft className="size-4" />
              <span>Back to Operations</span>
            </Button>

            <Button
              onClick={() => navigateToSuite(upgradeUrl, router, { suite: "erp" })}
              className="h-10 cursor-pointer gap-2 rounded-lg bg-emerald-600 px-5 text-[13px] font-semibold text-white shadow-[0_1px_0_0_rgba(255,255,255,0.16)_inset,0_10px_24px_-10px_rgba(16,185,129,0.65)] transition-all hover:bg-emerald-500 active:scale-[0.98]"
            >
              <span>View Upgrade Options</span>
              <ArrowUpRight className="size-4" />
            </Button>
          </div>

          <p className="mt-5 flex items-center gap-1.5 text-[11.5px] text-muted-foreground">
            <ShieldCheck className="size-3.5 text-emerald-500/80" />
            <span>Instant activation · Your existing data stays intact</span>
          </p>
        </div>
      </div>
    </div>
  );
}

