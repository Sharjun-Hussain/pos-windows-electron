"use client";

import { Building2, Store, Truck } from "lucide-react";
import { useSession } from "next-auth/react";
import useSWR from "swr";
import api from "@/lib/axios";
import { TopbarActions } from "@/components/navigation/TopbarActions";
import { useEffect, useRef } from "react";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useMemo, useState } from "react";
import { getBranchIdClient, setBranchIdClient } from "@/lib/branch-cookie";

export default function Header({ activeSection, onSectionChange }) {
  const { data: session } = useSession();
  const { business } = useAppSettings();

  // Build org logo URL — same approach as custom-sidebar.jsx
  const getOrgLogoUrl = () => {
    if (!business?.logo) return null;
    if (business.logo.startsWith("http")) return business.logo;
    const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL?.replace("/api/v1", "");
    return `${baseUrl}/${business.logo}`;
  };

  const orgName = business?.name || "My Store";
  const orgLogo = getOrgLogoUrl();
  const orgInitials = orgName.split(" ").map(w => w[0]).join("").toUpperCase().slice(0, 2);

  const accessToken = session?.accessToken;
  const branchesFetcher = async ([url, token]) => {
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.message || "Failed to fetch branches");
    return data?.data?.data || [];
  };

  const { data: branches = [] } = useSWR(
    accessToken ? [`${process.env.NEXT_PUBLIC_API_BASE_URL}/branches?size=1000`, accessToken] : null,
    branchesFetcher,
    { revalidateOnFocus: false }
  );

const [selectedBranchId, setSelectedBranchId] = useState(() => {
    return getBranchIdClient();
  });

  useEffect(() => {
    if (branches.length > 0) {
      const isValid = branches.some(b => String(b.id) === String(selectedBranchId));
      if (!isValid) {
        const fallback =
          session?.user?.branch_id ||
          branches.find(b => b?.is_main)?.id ||
          branches[0]?.id ||
          "";
        if (fallback) {
          setBranchIdClient(String(fallback));
          setSelectedBranchId(String(fallback));
        }
      }
    }
  }, [branches, session?.user?.branch_id, selectedBranchId]);

  const selectedBranchName = useMemo(() => {
    const b = branches.find(br => String(br.id) === String(selectedBranchId));
    return b?.name || "Select branch";
  }, [branches, selectedBranchId]);

  return (
    <header className="sticky top-0 z-30 w-full bg-background border-b border-border">
      <div className="flex h-14 items-center gap-2 px-3 sm:gap-3 sm:px-5">
        {/* Left Side: Organization Branding */}
        <div className="flex min-w-0 flex-1 items-center gap-3">
          {orgLogo ? (
            <img
              src={orgLogo}
              alt={orgName}
              className="h-8 w-8 shrink-0 rounded-lg object-contain border border-border bg-muted"
            />
          ) : (
            <div className="h-8 w-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center shrink-0">
              {orgInitials ? (
                <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">{orgInitials}</span>
              ) : (
                <Building2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              )}
            </div>
          )}
          <div className="flex min-w-0 flex-col leading-tight">
            <h1 className="truncate text-sm font-semibold text-foreground">{orgName}</h1>
            <span className="truncate text-xs text-muted-foreground">Store Dashboard</span>
          </div>
        </div>

        {/* Branch Selector (Only show if organization has more than 1 branch) */}
        {branches?.length > 1 && (
          <div className="hidden md:flex items-center gap-2">
            <Select
              value={selectedBranchId || undefined}
onValueChange={(val) => {
                setBranchIdClient(String(val));
                setSelectedBranchId(String(val));
                window.location.reload();
              }}
              disabled={!branches?.length}
            >
              <SelectTrigger className="h-9 w-[150px] xl:w-[220px]">
                <SelectValue placeholder={selectedBranchName} />
              </SelectTrigger>
              <SelectContent>
                {(branches || []).map((b) => (
                  <SelectItem key={b.id} value={String(b.id)}>
                    {b.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        {/* Dashboard Mode Switcher (Only visible for manufacturing businesses) */}
        {onSectionChange && (() => {
          const bType = String(business?.business_type || "").trim().toLowerCase();
          const isManufacturing = bType === "manufacturing" || bType === "manufacturer";
          if (!isManufacturing) return null;

          return (
            <div className="flex items-center">
              <Select
                value={activeSection || "dashboard"}
                onValueChange={(val) => onSectionChange(val)}
              >
              <SelectTrigger className="h-9 w-[130px] lg:w-[190px] bg-muted/30 border-border/70 text-xs font-normal">
                <SelectValue placeholder="Select view" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="dashboard" className="text-xs">
                  <div className="flex items-center gap-2">
                    <Store className="h-3.5 w-3.5 text-muted-foreground" />
                    <span>Store Overview</span>
                  </div>
                </SelectItem>
                <SelectItem value="distribution" className="text-xs">
                  <div className="flex items-center gap-2">
                    <Truck className="h-3.5 w-3.5 text-muted-foreground" />
                    <span>Distribution & Supply</span>
                  </div>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
          );
        })()}

        <TopbarActions />
      </div>
    </header>
  );
}
