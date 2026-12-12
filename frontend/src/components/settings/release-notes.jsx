"use client";

import {
  ArrowRight,
  Rocket,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BRAND } from "@/config/brand";
import { SectionHeading, SettingsCard } from "./settings-primitives";

export function ReleaseNotes() {
  const releases = [
    {
      version: "1.1.2",
      date: "June 27, 2026",
      title: "UI Standardisation & Insights Refinement",
      type: "Patch",
      changes: [
        {
          category: "UI/UX Enhancements",
          icon: Rocket,
          items: [
            "Renamed 'Inventory Insights' to 'Stock Reports' for clearer functional identification.",
            "Renamed 'Intelligent Insights' to 'Advanced Reports' to simplify analytical navigation.",
            "Standardized Supplier management interface with clean shadcn dropdowns and filters.",
            "Enhanced bulk action usability by implementing selective interaction based on row selection.",
          ],
        },
      ],
    },
    {
      version: "1.1.1",
      date: "May 10, 2026",
      title: "Authentication & Parity Update",
      type: "Patch",
      changes: [
        {
          category: "Security & Stability",
          icon: ShieldCheck,
          items: [
            "Resolved authentication session hydration issues causing redirect loops.",
            "Improved consistency between web and desktop session guards.",
            "Optimized route guarding for better performance on slow networks.",
          ],
        },
      ],
    },
    {
      version: "1.1.0",
      date: "May 09, 2026",
      title: "Organization Empowerment & UI Refinement",
      type: "Major Update",
      changes: [
        {
          category: "Administrative",
          icon: ShieldCheck,
          items: [
            "Added 'Reset Admin Password' functionality for Super Admins to securely manage organization credentials.",
            "Implemented PATCH-based API routing for administrative actions to ensure transaction integrity.",
            "Enhanced Organization Edit workflow with real-time plan tier synchronization.",
          ],
        },
        {
          category: "UI/UX Enhancements",
          icon: Rocket,
          items: [
            "Renamed 'Suppliers' to 'Vendor Registry' for better industry alignment.",
            "Renamed 'Branch Hierarchy' to 'Branch Registry' to standardize resource management terminology.",
            "Standardized dropdown selectors across management sheets for a more cohesive experience.",
          ],
        },
        {
          category: "Security & Stability",
          icon: ShieldAlert,
          items: [
            "Resolved 403 Forbidden access issues by refining subscription status enforcement during login.",
            "Optimized backend route ordering to prevent parameterized route shadowing.",
            "Enhanced audit logging for sensitive administrative actions.",
          ],
        },
      ],
    },
    {
      version: "1.0.2",
      date: "May 08, 2026",
      title: "Core Stability Patch",
      type: "Patch",
      changes: [
        {
          category: "Bug Fixes",
          icon: Zap,
          items: [
            "Fixed application visibility issues on Linux distributions.",
            "Resolved licensing activation proxy conflicts (HTTP to HTTPS migration).",
            "Stabilized desktop database bootstrapping wizard.",
          ],
        },
      ],
    },
  ];

  return (
    <div className="w-full space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-500">
      <SettingsCard
        icon={Rocket}
        title="Release Notes"
        description={`Latest updates and improvements to ${BRAND.name}`}
        action={
          <div className="flex items-center gap-2 px-3 py-1.5 bg-emerald-50 dark:bg-emerald-500/10 rounded-lg border border-emerald-100 dark:border-emerald-500/20">
            <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-emerald-600 dark:text-emerald-400">
              Current v1.1.2
            </span>
          </div>
        }
        bodyClassName="p-4 sm:p-5 sm:p-8"
        className="mb-0"
      >
        <div className="space-y-4">
          {releases.map((release, idx) => (
            <Card
              key={release.version}
              className="relative overflow-hidden rounded-lg border border-gray-200/80 dark:border-white/[0.07] bg-white dark:bg-[#1a1b1e] shadow-none group"
            >
              {idx === 0 && (
                <div className="absolute top-0 right-0 p-4 sm:p-5 opacity-[0.05] pointer-events-none group-hover:scale-110 transition-transform">
                  <Rocket className="w-24 h-24" />
                </div>
              )}

              <CardHeader className="px-6 py-5 border-b border-gray-100 dark:border-white/[0.06]">
                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center gap-3">
                      <Badge
                        className={
                          release.type === "Major Update"
                            ? "bg-emerald-500 text-white border-none"
                            : "bg-gray-200 dark:bg-gray-800 text-gray-600 dark:text-gray-400 border-none"
                        }
                      >
                        {release.version}
                      </Badge>
                      <span className="text-[11.5px] font-medium text-gray-500 dark:text-gray-400">
                        {release.date}
                      </span>
                    </div>
                    <CardTitle className="text-[14px] font-semibold text-gray-900 dark:text-gray-100 tracking-tight mt-2">
                      {release.title}
                    </CardTitle>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="pt-6 space-y-4">
                {release.changes.map((group) => (
                  <div key={group.category} className="space-y-3">
                    <div className="flex items-center gap-2">
                      <div className="p-1.5 rounded-md bg-gray-100 dark:bg-white/[0.06] text-gray-500 dark:text-gray-400">
                        <group.icon className="w-3.5 h-3.5" />
                      </div>
                      <SectionHeading>{group.category}</SectionHeading>
                    </div>
                    <ul className="space-y-2.5 ml-1">
                      {group.items.map((item) => (
                        <li key={item} className="flex items-start gap-3">
                          <div className="mt-1.5 size-1.5 rounded-full bg-emerald-500/40 shrink-0" />
                          <span className="text-[12.5px] text-gray-600 dark:text-gray-300 leading-relaxed">
                            {item}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="p-4 bg-gray-50/70 dark:bg-white/[0.03] rounded-lg border border-gray-100 dark:border-white/[0.06] flex items-center justify-between group cursor-pointer hover:border-emerald-500/30 transition-all">
          <div className="flex items-center gap-3">
            <div className="size-8 rounded-lg bg-white dark:bg-gray-800 shadow-sm flex items-center justify-center">
              <Settings2 className="w-4 h-4 text-gray-400" />
            </div>
            <div>
              <p className="text-[12.5px] font-medium text-gray-900 dark:text-gray-100 leading-none">
                Application Build
              </p>
              <p className="text-[11.5px] font-medium text-gray-500 dark:text-gray-400 mt-1">
                Version 1.1.2.83152 (Stable)
              </p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-gray-300 group-hover:text-emerald-500 group-hover:translate-x-1 transition-all" />
        </div>
      </SettingsCard>
    </div>
  );
}
