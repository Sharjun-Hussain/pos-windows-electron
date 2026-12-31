"use client";

import { Gem } from "lucide-react";
import { PageHeader } from "@/components/general/page-header";
import GoldDashboard from "./gold-dashboard";

/**
 * The Gold Overview page content now lives in the main dashboard
 * (`gold-dashboard.jsx`) for gold-business-type orgs. This route stays alive
 * for the sidebar's parent `/gold` link and simply renders the shared panel.
 */
export default function GoldOverview() {
  return (
    <div className="flex flex-col gap-6 p-6">
      <PageHeader title="Gold Shop" icon={Gem} />
      <GoldDashboard />
    </div>
  );
}
