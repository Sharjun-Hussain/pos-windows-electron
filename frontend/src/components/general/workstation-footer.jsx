"use client";

import {
  BookOpenText,
  Building2,
  CircleHelp,
  LayoutDashboard,
  MessagesSquare,
  ReceiptText,
  ShoppingCart,
  Store,
} from "lucide-react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import { BRAND } from "@/config/brand";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { useTranslation } from "@/hooks/useTranslation";
import { getBranchIdClient } from "@/lib/branch-cookie";
import {
  HELP_CENTER_PATH,
  SETUP_GUIDE_PATH,
} from "@/lib/support";
import { openSupportWidget } from "@/lib/support-tickets";
import { cn } from "@/lib/utils";

/**
 * Zoho-style workstation footer.
 * Dark premium bar with colourful support actions on the right.
 */
export function WorkstationFooter() {
  const { t } = useTranslation();
  const { data: session } = useSession();
  const { business, canOpen } = useAppSettings();
  const [branchName, setBranchName] = useState("");

  const orgName =
    session?.user?.organization?.name || business?.name || BRAND.companyName;
  const userBranches = session?.user?.branches;

  useEffect(() => {
    const list = userBranches || [];
    const activeId = getBranchIdClient();
    const match = activeId
      ? list.find((b) => String(b?.id ?? b) === String(activeId))
      : null;
    setBranchName(match?.name || list?.[0]?.name || "");
  }, [userBranches]);

  return (
    <footer className="shrink-0 select-none border-t border-border bg-white text-slate-500 dark:border-white/10 dark:bg-[#0a0f1e] dark:text-slate-400">
      {/* Thin brand accent line */}
      <div className="h-[2px] w-full bg-gradient-to-r from-emerald-500 via-teal-400 to-amber-400" />
      <div className="flex flex-col sm:px-6 lg:flex-row lg:items-stretch lg:justify-between">
        {/* Left: business + branch + shortcuts */}
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 px-4 py-1.5 text-[11px] font-medium sm:px-0">
          <span className="inline-flex min-w-0 items-center gap-1.5 text-slate-700 dark:text-slate-300">
            <Building2 className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span className="max-w-[180px] truncate font-semibold">
              {orgName}
            </span>
          </span>
          {branchName ? (
            <span className="inline-flex min-w-0 items-center gap-1.5 text-slate-500 dark:text-slate-400">
              <Store className="h-3.5 w-3.5 shrink-0 text-teal-600 dark:text-teal-400" />
              <span className="max-w-[160px] truncate">{branchName}</span>
            </span>
          ) : null}
          <span className="hidden h-3.5 w-px bg-black/10 sm:inline-block dark:bg-white/15" />
          <nav
            className="inline-flex items-center gap-1"
            aria-label="Footer shortcuts"
          >
            <Link href="/" className={shortcutClass}>
              <LayoutDashboard className="h-3 w-3" />
              {t("sidebar.dashboard")}
            </Link>
            {canOpen("/pos") && (
              <Link href="/pos" className={shortcutClass}>
                <ShoppingCart className="h-3 w-3" />
                {t("sidebar.pos")}
              </Link>
            )}
            {canOpen("/sales") && (
              <Link href="/sales" className={shortcutClass}>
                <ReceiptText className="h-3 w-3" />
                {t("sidebar.sales")}
              </Link>
            )}
          </nav>
        </div>

        {/* Zoho-style actions + rights */}
        <div className="flex items-stretch gap-0 self-stretch">
          <button
            type="button"
            onClick={() => openSupportWidget()}
            title={t("footer.chat_tooltip")}
            className="inline-flex items-center gap-1.5 border-l border-black/10 bg-emerald-500 px-4 text-[12px] font-bold text-white transition-colors hover:bg-emerald-600 active:bg-emerald-700 dark:border-white/10"
          >
            <MessagesSquare className="h-3.5 w-3.5" strokeWidth={2.5} />
            {t("footer.chat_with_us")}
          </button>

          <Link
            href={HELP_CENTER_PATH}
            title={t("footer.help_tooltip")}
            className="inline-flex items-center gap-1.5 border-l border-amber-500/40 bg-amber-500/10 px-4 text-[12px] font-bold text-amber-700 transition-colors hover:bg-amber-500/20 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-300 dark:hover:bg-amber-400/20"
          >
            <CircleHelp className="h-3.5 w-3.5" strokeWidth={2.5} />
            {t("footer.need_help")}
          </Link>

          {canOpen(SETUP_GUIDE_PATH) && (
            <Link
              href={SETUP_GUIDE_PATH}
              title={t("footer.guides")}
              aria-label={t("footer.guides")}
              className={iconBtnClass}
            >
              <BookOpenText className="h-4 w-4" strokeWidth={2.25} />
            </Link>
          )}

          <p className="inline-flex items-center border-l border-black/10 px-3 text-[10px] font-semibold tracking-wide text-slate-400 dark:border-white/10 dark:text-slate-500">
            {t("footer.rights_reserved")}
          </p>
        </div>
      </div>
    </footer>
  );
}

const shortcutClass = cn(
  "inline-flex items-center gap-1 rounded px-1.5 py-0.5",
  "text-slate-500 transition-colors hover:bg-black/5 hover:text-slate-900",
  "dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white",
);

const iconBtnClass = cn(
  "inline-flex items-center justify-center border-l border-black/10 px-3",
  "text-slate-500 transition-colors hover:bg-black/5 hover:text-slate-900",
  "dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white",
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-500/60",
);
