"use client";

import { SubscriptionDetails } from "@/components/settings/subscription-details";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Crown, Headset, ReceiptText } from "lucide-react";

export default function SubscriptionPage() {
  return (
    <div className="flex flex-1 w-full bg-background font-sans relative overflow-hidden">
      {/* Background wash */}
      <div className="fixed inset-0 -z-10 h-full w-full bg-background" />

      <div className="flex-1 flex flex-col h-full overflow-hidden min-w-0">
        {/* --- Industrial header --- */}
        <header className="px-8 py-6 z-10 shrink-0">
          <div className="flex items-center justify-between gap-6">
            <div className="flex items-center gap-4 min-w-0">
              <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-100 dark:border-emerald-500/20 shadow-sm shrink-0">
                <Crown className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
              </div>
              <div className="flex flex-col min-w-0">
                <div className="flex items-center gap-3 flex-wrap">
                  <h1 className="text-xl font-bold text-foreground tracking-tight">
                    Subscription Center
                  </h1>
                  <Badge
                    variant="success"
                    className="font-bold px-2.5 py-0.5 rounded-md shadow-none text-[10px] uppercase tracking-wider"
                  >
                    Billing & Plan Control
                  </Badge>
                </div>
                <p className="text-[11px] text-muted-foreground font-semibold mt-0.5">
                  Plan tier &bull; live quotas &bull; usage meters &bull;
                  payment invoices — full-width operations view
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <div className="text-right hidden xl:block">
                <p className="text-sm font-bold text-foreground">Workspace Plan</p>
                <p className="text-[10px] text-muted-foreground font-semibold">
                  Tier, limits & renewals
                </p>
              </div>
              <Separator
                orientation="vertical"
                className="h-8 hidden xl:block border-border/40"
              />
              <Button
                variant="outline"
                className="h-10 px-4 gap-2 rounded-md bg-background border-border/60 hover:bg-muted/50 font-semibold text-sm shadow-sm transition-all active:scale-95"
                asChild
              >
                <a href="tel:+94785706441">
                  <Headset className="h-4 w-4" />
                  <span className="hidden sm:inline">Talk to Sales</span>
                  <span className="sm:hidden">Sales</span>
                </a>
              </Button>
              <Button
                className="h-10 px-5 gap-2 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm shadow-sm transition-all active:scale-95"
                asChild
              >
                <a href="#payment-history">
                  <ReceiptText className="h-4 w-4" /> Invoices
                </a>
              </Button>
            </div>
          </div>
        </header>

        {/* --- Full-width body --- */}
        <div className="flex-1 overflow-y-auto scrollbar-thin">
          <div className="w-full max-w-[1440px] mx-auto px-8 pb-16 flex flex-col gap-6">
            <SubscriptionDetails />
          </div>
        </div>
      </div>
    </div>
  );
}

