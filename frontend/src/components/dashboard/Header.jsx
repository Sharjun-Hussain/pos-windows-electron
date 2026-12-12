"use client";

import { 
  Bell, Sun, Moon, LogOut, UserCircle, Settings, 
  Maximize, Minimize, ChevronDown, Building2, Sparkles, Truck,
  LayoutDashboard, Store, LayoutGrid
} from "lucide-react";
import { useTheme } from "next-themes";
import { useSession } from "next-auth/react";
import { handleAppLogout } from "@/lib/authUtils";
import { useRouter } from "next/navigation";
import useSWR from "swr";
import api from "@/lib/axios";
import { useFullscreen } from "@/hooks/use-fullscreen";
import { useSettings } from "@/app/hooks/swr/useSettings";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { NotificationDropdown } from "@/components/notifications/NotificationDropdown";
import { UserWorkspaceMenu } from "@/components/navigation/UserWorkspaceMenu";
import { useEffect, useRef } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { getImageUrl } from "@/lib/utils";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useMemo, useState } from "react";
import { getBranchIdClient, setBranchIdClient } from "@/lib/branch-cookie";

export default function Header({ activeSection, onSectionChange }) {
  const { setTheme, theme } = useTheme();
  const { data: session } = useSession();
  const { isFullscreen, toggleFullscreen } = useFullscreen();
  const { business, general, refreshSettings } = useAppSettings();
  const { updateModularSettings } = useSettings();
  const router = useRouter();
  const handleThemeToggle = async () => {
    const newTheme = theme === "dark" ? "light" : "dark";
    setTheme(newTheme);
    if (general) {
      await updateModularSettings('general', {
        ...general,
        interface: {
          ...(general.interface || {}),
          theme: newTheme
        }
      });
      if (refreshSettings) refreshSettings();
    }
  };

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

  const handleLogout = async () => {
    await handleAppLogout(session, { callbackUrl: "/login" });
  };

  const getUserInitials = (name) => {
    if (!name) return "U";
    return name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2);
  };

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
    <header className="sticky top-0 z-50 w-full bg-background border-b border-border">
      <div className="px-6 h-16 flex items-center justify-between">
        {/* Left Side: Organization Branding */}
        <div className="flex items-center gap-3">
          {orgLogo ? (
            <img
              src={orgLogo}
              alt={orgName}
              className="h-8 w-8 rounded-lg object-contain border border-border bg-muted"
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
          <div className="flex flex-col">
            <h1 className="text-sm font-bold text-foreground tracking-tight leading-none">{orgName}</h1>
            <span className="text-[11px] text-muted-foreground font-medium mt-0.5">Store Dashboard</span>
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
              <SelectTrigger className="h-9 w-[220px]">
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
              <SelectTrigger className="h-8 w-[190px] bg-muted/30 border-border/70 text-xs font-normal">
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

        {/* Right Side Actions: Default Styles */}
        <div className="flex items-center gap-2">
          <NotificationDropdown session={session} />
          

          <Button 
            id="dashboard-theme-toggle"
            variant="ghost" 
            size="icon" 
            onClick={handleThemeToggle}
            className="text-muted-foreground hover:text-foreground"
          >
            {theme === "dark" ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
          </Button>

          <Button 
            id="dashboard-fullscreen"
            variant="ghost" 
            size="icon" 
            onClick={toggleFullscreen}
            className="text-muted-foreground hover:text-foreground hidden sm:flex"
          >
            {isFullscreen ? <Minimize className="w-5 h-5" /> : <Maximize className="w-5 h-5" />}
          </Button>

          <div className="h-6 w-px bg-border mx-2" />

          {/* User Profile & Workspace Switcher */}
          <UserWorkspaceMenu />
        </div>
      </div>
    </header>
  );
}
