"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { Lock, Sparkles, ArrowLeft, ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";

export function SuiteUpgradePrompt({
  suiteTitle = "Module",
  description = "This module is not included in your current subscription plan. Upgrade your plan or add this suite to unlock it for your team.",
  upgradeUrl = "/subscription",
}) {
  const router = useRouter();

  return (
    <div className="fixed inset-0 flex flex-col items-center justify-center p-6 text-center bg-background/95 backdrop-blur-md z-50 animate-in fade-in duration-300">
      <div className="mb-6 p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400">
        <div className="p-3 bg-amber-500/20 rounded-xl">
          <Lock className="size-8" />
        </div>
      </div>

      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-xs font-medium mb-3 border border-emerald-500/20">
        <Sparkles className="size-3.5" />
        <span>Enterprise Suite</span>
      </div>

      <h2 className="text-2xl font-bold text-foreground mb-2 tracking-tight">
        Unlock {suiteTitle}
      </h2>

      <p className="text-muted-foreground text-sm max-w-[460px] mb-8 leading-relaxed">
        {description}
      </p>

      <div className="flex flex-wrap items-center justify-center gap-3">
        <Button
          variant="outline"
          onClick={() => router.push("/")}
          className="h-10 px-5 font-medium gap-2 cursor-pointer"
        >
          <ArrowLeft className="size-4" />
          <span>Back to Operations</span>
        </Button>

        <Button
          onClick={() => router.push(upgradeUrl)}
          className="h-10 px-6 font-medium bg-emerald-600 hover:bg-emerald-700 text-white gap-2 cursor-pointer shadow-md"
        >
          <span>View Upgrade Options</span>
          <ArrowUpRight className="size-4" />
        </Button>
      </div>
    </div>
  );
}

