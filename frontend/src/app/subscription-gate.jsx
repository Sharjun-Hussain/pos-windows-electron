"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { useSubscriptionStore } from "@/store/useSubscriptionStore";
import { Button } from "@/components/ui/button";
import { Clock, ArrowUpCircle, Phone } from "lucide-react";
import { SuiteLink } from "@/components/navigation/SuiteLink";

// Central subscription gate: mounts in Providers so it covers EVERY route
// (/, /crm/*, /(system)/*) — per-layout gates miss pages outside their segment.
// Mirrors backend login enforcement (status 'Expired' or past expiry date,
// master orgs bypassed). Expired orgs keep their session until next login,
// so the shell gates them here.
const PASSTHROUGH_PREFIXES = [
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/verify-token",
  "/privacy-policy",
  "/terms-and-conditions",
  "/subscription",
  "/console",
];

export default function SubscriptionGate({ children }) {
  const { data: session, status } = useSession();
  const pathname = usePathname();
  const { business } = useAppSettings();
  // Backend suspension signal: API 403s carry it when /settings/global itself
  // is blocked, so the gate works even with an unreadable business payload.
  const blocked = useSubscriptionStore((s) => s.blocked);
  const clearBlocked = useSubscriptionStore((s) => s.clearBlocked);

  const subStatus = business?.subscription_status;
  const expiryMs = business?.subscription_expiry_date
    ? new Date(business.subscription_expiry_date).getTime()
    : NaN;
  // Paid plans go on for a few extra days; the server says when the shop locks.
  const locksMs = business?.subscription_locks_at
    ? new Date(business.subscription_locks_at).getTime()
    : expiryMs;
  const isPastExpiry = Number.isFinite(locksMs) && Date.now() > locksMs;
  const isTrialExpired = !business?.is_master && subStatus === "Trial" && isPastExpiry;
  const isPlanExpired =
    !business?.is_master && (subStatus === "Expired" || (subStatus !== "Trial" && isPastExpiry));
  const isSuspended = !business?.is_master && subStatus === "Suspended";

  // Renewal reconciliation: only when the business payload is actually
  // readable (has an id) AND valid — an empty {} from blocked endpoints
  // must never clear the flag, or the gate flickers in a loop.
  const businessReadable = business && (business.id != null || subStatus != null);
  useEffect(() => {
    if (!blocked) return;
    if (businessReadable && !isTrialExpired && !isPlanExpired && !isSuspended) {
      clearBlocked();
    }
  }, [blocked, businessReadable, isTrialExpired, isPlanExpired, isSuspended, clearBlocked]);

  if (status !== "authenticated") return <>{children}</>;
  if (PASSTHROUGH_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + "/"))) {
    return <>{children}</>;
  }
  // Business payload may be unreadable (settings endpoints 403 for suspended
  // orgs) — the backend suspension flag covers that case.
  if (!business && !blocked) return <>{children}</>;

  const gatedByBusiness = isTrialExpired || isPlanExpired || isSuspended;
  if (!gatedByBusiness && !blocked) return <>{children}</>;

  const effectiveSuspended = isSuspended || (blocked && blocked.status === "Suspended");
  const effectiveTrial = isTrialExpired;
  const blockedExpiryMs =
    blocked?.expiryDate && !Number.isFinite(expiryMs) ? new Date(blocked.expiryDate).getTime() : NaN;
  const shownExpiryMs = Number.isFinite(expiryMs) ? expiryMs : blockedExpiryMs;
  // Only the shop's admin can renew; the server says the same.
  const isOwner = (session?.user?.roles || []).some((role) =>
    ["Organization Admin", "Super Admin"].includes(role?.name || role),
  );
  const plan = business?.subscription_tier ? `${business.subscription_tier} ` : "";
  const expiryLabel = Number.isFinite(shownExpiryMs) ? new Date(shownExpiryMs).toLocaleDateString() : null;
  const on = expiryLabel ? ` on ${expiryLabel}` : "";
  const next = isOwner
    ? "Your data is safe. Renew to open your shop again."
    : "Your data is safe. Ask your shop's admin to log in and renew it.";
  const gateCopy = effectiveSuspended
    ? {
        title: "Your account is switched off",
        desc: "Call us and we'll sort it out together.",
      }
    : effectiveTrial
      ? { title: "Your free trial has ended", desc: `${on ? `It ended${on}. ` : ""}${next}` }
      : { title: "Your plan has ended", desc: `${on ? `Your ${plan}plan ended${on}. ` : ""}${next}` };

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-background/60 px-4 text-center backdrop-blur-xl select-none animate-in fade-in duration-300">
      {/* ambient blurred blobs behind the card */}
      <div className="pointer-events-none absolute -top-24 left-1/4 h-72 w-72 rounded-full bg-amber-500/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 right-1/4 h-72 w-72 rounded-full bg-emerald-500/20 blur-3xl" />
      <div className="relative w-full max-w-md rounded-3xl border border-border/60 bg-card/80 p-8 shadow-2xl backdrop-blur-xl">
        <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full border border-amber-500/20 bg-amber-500/10 text-amber-600">
          <Clock className="h-9 w-9" />
        </div>
        <h1 className="mb-3 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          {gateCopy.title}
        </h1>
        <p className="mb-8 text-sm text-muted-foreground">{gateCopy.desc}</p>
        <div className="flex flex-col gap-3">
          {isOwner && !effectiveSuspended && (
            <Button
              asChild
              className="h-11 w-full gap-2 rounded-xl bg-emerald-600 font-bold text-white shadow-sm transition-colors hover:bg-emerald-700"
            >
              <SuiteLink href="/subscription" suite="erp">
                <ArrowUpCircle className="h-4 w-4" />
                Renew plan
              </SuiteLink>
            </Button>
          )}
          <Button asChild variant="outline" className="h-11 w-full gap-2 rounded-xl font-semibold">
            <a href="tel:+94785706441">
              <Phone className="h-4 w-4" />
              Call +94 78 570 6441
            </a>
          </Button>
        </div>
      </div>
    </div>
  );
}
