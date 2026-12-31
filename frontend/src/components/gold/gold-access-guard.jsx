"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Gem, ShieldAlert } from "lucide-react";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { usePermission } from "@/hooks/use-permission";
import { PERMISSIONS } from "@/lib/permissions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useGoldAccess } from "./gold-api";

/**
 * Route guard for `/gold/*` pages.
 * Mirrors backend `goldAccess` middleware so unauthorized users or disabled
 * organizations see a clear state instead of raw 403 errors.
 * Allows `gold:manage` holders onto `/gold/settings` so they can enable it.
 */
export default function GoldAccessGuard({ children }) {
  const pathname = usePathname();
  const { business, capabilities } = useAppSettings();
  const { hasPermission } = usePermission();
  const isMaster = business?.is_master === true;
  const canView = isMaster || hasPermission(PERMISSIONS.GOLD_VIEW);
  const canManage = isMaster || hasPermission(PERMISSIONS.GOLD_MANAGE);
  const isSettingsPage = pathname === "/gold/settings";
  const { enabled, checking } = useGoldAccess(capabilities, { canView });

  if (!isMaster && !isSettingsPage && checking) {
    return (
      <div className="flex flex-col gap-4 p-6">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (isSettingsPage && canManage) {
    return children;
  }

  if (!canView) {
    return (
      <div className="p-6">
        <Card className="max-w-lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldAlert className="h-5 w-5 text-destructive" />
              Access Restricted
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-muted-foreground">
            <p>
              You do not have permission to view the Gold Shop module. Ask an
              administrator to grant the <code>gold:view</code> permission.
            </p>
            <Button variant="outline" size="sm" asChild>
              <Link href="/">Back to Dashboard</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!isMaster && !enabled) {
    return (
      <div className="p-6">
        <Card className="max-w-lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Gem className="h-5 w-5 text-muted-foreground" />
              Gold Shop Not Enabled
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-muted-foreground">
            <p>
              The Gold Shop module is not active for this organization. Enable
              the <code>gold_trading</code> feature on your profile or turn on
              the <code>gold_shop</code> setting to start using it.
            </p>
            <Button variant="outline" size="sm" asChild>
              <Link href="/">Back to Dashboard</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return children;
}

