"use client";

import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/hooks/useTranslation";
import { switchDashboard } from "@/lib/dashboard-version";

/** Invitation shown on the classic dashboard. Switching is always reversible. */
const SHOW_TRY_NEW_DASHBOARD = false;

export default function TryNewDashboard() {
  const { t } = useTranslation();
  if (!SHOW_TRY_NEW_DASHBOARD) return null;
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted/40 px-4 py-3">
      <p className="text-sm text-muted-foreground">
        <span className="font-semibold text-foreground">
          {t("dashboard.try_new_title")}
        </span>{" "}
        {t("dashboard.try_new_desc")}
      </p>
      <Button
        variant="outline"
        onClick={() => switchDashboard("new")}
        className="h-9"
      >
        {t("dashboard.try_new")}
        <ArrowRight className="size-4 rtl:rotate-180" />
      </Button>
    </div>
  );
}
