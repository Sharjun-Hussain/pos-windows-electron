"use client";

import { useSession } from 'next-auth/react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useTransition } from 'react';
import dynamic from 'next/dynamic';
import { CustomSidebar } from "@/components/custom-sidebar";
import { DashboardLayoutSkeleton } from '../skeletons/dashboard/dashboard-skeleton';
import { SystemBreadcrumb } from '@/components/general/breadcrumb/Breadcrumb';
import { TrialBanner } from '@/components/trial-banner';
import { useAppSettings } from '@/app/hooks/useAppSettings';
import { useNavigationStore } from '@/store/useNavigationStore';
import { Button } from '@/components/ui/button';
import { ShieldAlert } from 'lucide-react';
import { useWakeLock } from '@/hooks/use-wake-lock';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { NEW_DASHBOARD_PATH } from '@/lib/dashboard-version';
import { useSettingsStore } from '@/store/useSettingsStore';
import { canOpen } from '@/lib/planAccess';

// Heavy / socket-driven widgets stay out of the initial bundle (Next 16:
// route shell stays interactive while these stream in).
const WorkstationFooter = dynamic(
  () =>
    import('@/components/general/workstation-footer').then((m) => ({
      default: m.WorkstationFooter,
    })),
  { ssr: false, loading: () => null }
);
const SupportChatWidget = dynamic(
  () =>
    import('@/components/support/SupportChatWidget').then((m) => ({
      default: m.SupportChatWidget,
    })),
  { ssr: false, loading: () => null }
);

// Isolated so useSearchParams has its own Suspense boundary (required by
// Next App Router) and tracking runs in a transition (React 19) without
// blocking the shell render.
function NavigationTracker() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { status } = useSession();
  const track = useNavigationStore((s) => s.track);
  const [, startTransition] = useTransition();

  useEffect(() => {
    if (status !== 'authenticated') return;
    const fullPath = searchParams.toString()
      ? `${pathname}?${searchParams.toString()}`
      : pathname;
    startTransition(() => {
      track(fullPath);
    });
  }, [pathname, searchParams, status, track]);

  return null;
}

function ShellContent({ children }) {
  const { data: session, status } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const { business: liveBusiness, general, capabilities, isLoading: settingsLoading } = useAppSettings();
  const history = useNavigationStore((s) => s.history);

  // Instant session org (from JWT token, zero network latency) with live settings fallback
  const sessionOrg = session?.user?.organization;
  const business = {
    ...sessionOrg,
    ...liveBusiness,
    business_type: liveBusiness?.business_type || sessionOrg?.business_type,
  };
  const isV2 = capabilities?.mode === 'v2' || business?.capability_mode === 'v2';

  const density = general?.interface?.density || 'comfortable';
  const performance = general?.interface?.performance || 'standard';
  const fontSize = general?.interface?.fontSize || 14;

  const isPosScreen = pathname === '/pos' || pathname === '/customer-display' || pathname === '/waiter';
  const isAccountingSuite = pathname === '/accounting' || pathname.startsWith('/accounting/');

  // Keep the screen awake on POS and customer-display screens
  useWakeLock(isPosScreen);

  // The dashboards show saved reports without a connection, so a session that
  // cannot be re-checked offline must not send the user to login (same rule as
  // SessionGuard).
  const isOnline = useOnlineStatus();
  const localSession = useSettingsStore((s) => s.session);
  const keepOffline =
    !isOnline &&
    Boolean(localSession?.accessToken) &&
    (pathname === '/' || pathname === NEW_DASHBOARD_PATH);

  useEffect(() => {
    if (status === 'unauthenticated' && !keepOffline) {
      router.push(`/login?redirect=${encodeURIComponent(pathname)}`);
    }
  }, [status, router, pathname, keepOffline]);

  const moduleGuards = [
    {
      enabled: business?.accounting_enabled,
      paths: ['/accounting', '/cheques', '/expenses', '/expense-categories']
    },
    {
      enabled: business?.shopify_enabled,
      paths: ['/integrations/shopify', '/settings/shopify']
    },
    {
      enabled: business?.daraz_enabled,
      paths: ['/integrations/daraz', '/daraz']
    },
    {
      enabled: business?.custom_ecommerce_enabled,
      paths: ['/integrations/custom-ecommerce', '/settings/custom-ecommerce']
    },
    {
      enabled: business?.woocommerce_enabled,
      paths: ['/integrations/woocommerce']
    },
    {
      enabled: business?.whatsapp_enabled,
      paths: ['/crm/whatsapp']
    },
    {
      enabled: business?.textlk_enabled,
      paths: ['/apps/text-lk']
    },
    {
      enabled: isV2
        ? Boolean(capabilities?.features?.recipe_costing || capabilities?.features?.production_orders)
        : (business?.business_type?.toLowerCase() === 'restaurant' || business?.business_type?.toLowerCase() === 'manufacturing'),
      paths: ['/production']
    },
    {
      enabled: isV2
        ? Boolean(capabilities?.features?.production_orders)
        : (business?.business_type?.toLowerCase() === 'manufacturing'),
      paths: ['/production/orders', '/production/raw-materials', '/production/wastage', '/distributors']
    },
    {
      enabled: isV2
        ? Boolean(capabilities?.features?.kitchen_display || capabilities?.features?.floor_plan || capabilities?.features?.waiter_app)
        : (business?.business_type?.toLowerCase() === 'restaurant'),
      paths: ['/dining', '/kitchen', '/waiter']
    },
    {
      enabled: business?.project_management_enabled,
      paths: ['/projects']
    },
    {
      enabled: isV2 ? (capabilities?.channels?.pos !== false) : (business?.pos_enabled !== false),
      paths: ['/pos']
    },
    {
      enabled: isV2 ? (capabilities?.channels?.b2b !== false) : true,
      paths: ['/sales/quotations', '/sales/orders', '/sales/deliveries', '/sales/invoices', '/invoice-builder']
    }
  ];

  // New plans: the plan decides alone. The checks above are for old plans.
  const isPathOff = (path) => capabilities?.access
    ? !canOpen(capabilities, path)
    : moduleGuards.some(guard => guard.enabled === false
      && guard.paths.some(p => path === p || path.startsWith(p + '/')));

  // If sessionOrg has business_type, we are ready instantly on frame 1 (zero network delay)
  const hasSessionType = Boolean(sessionOrg?.business_type);
  const settingsReady = hasSessionType || (!settingsLoading && business?.business_type != null);

  const isGuardedRoute = moduleGuards.some(guard =>
    guard.paths.some(path => pathname === path || pathname.startsWith(path + '/'))
  );

  const isBlocked = status === 'authenticated' && settingsReady && isPathOff(pathname);

  if ((status === 'loading' && !keepOffline) || (!settingsReady && isGuardedRoute)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <DashboardLayoutSkeleton />
      </div>
    );
  }

  if (status === 'unauthenticated' && !keepOffline) return null;

  if (isBlocked) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-background px-4 text-center select-none animate-in fade-in duration-300">
        <div className="relative flex items-center justify-center w-24 h-24 mb-6 rounded-full bg-red-500/10 border border-red-500/20 text-red-600">
          <ShieldAlert className="w-10 h-10" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl mb-3">
          Access Denied
        </h1>
        <p className="max-w-md text-sm text-muted-foreground mb-8">
          You do not have the required authority to perform this action. Please contact your system administrator if you believe this is an error.
        </p>
        <Button
          onClick={() => {
            let backPath = '/';
            if (history && history.length > 0) {
              for (let i = history.length - 1; i >= 0; i--) {
                const path = history[i];
                if (!isPathOff(path) && path !== pathname) {
                  backPath = path;
                  break;
                }
              }
            }
            router.push(backPath);
          }}
          className="px-8 h-10 bg-red-600 hover:bg-red-700 text-white font-semibold rounded-lg shadow-sm transition-colors duration-200"
        >
          Go Back
        </Button>
      </div>
    );
  }

  // POS Screen - Full width, optimized for touch/speed
  if (isPosScreen) {
    return (
      <div
        className="min-h-screen w-full bg-background font-sans selection:bg-[#10b981] selection:text-white relative flex flex-col"
        data-density={density}
        data-performance={performance}
        style={{ fontSize: `${fontSize}px` }}
      >
        <TrialBanner />
        <div className="flex-1 overflow-hidden">
          {children}
        </div>
      </div>
    );
  }

  // Dedicated Accounting Suite Screen - Renders its own financial sidebar & topbar
  if (isAccountingSuite) {
    return (
      <div
        className="min-h-screen w-full bg-background font-sans relative flex flex-col"
        data-density={density}
        data-performance={performance}
        style={{ fontSize: `${fontSize}px` }}
      >
        <TrialBanner />
        <div className="flex-1 overflow-hidden">
          {children}
        </div>
      </div>
    );
  }

  // Standard Dashboard Screens
  return (
    <div
      className="flex h-screen w-full bg-background text-foreground font-sans selection:bg-[#10b981] selection:text-white transition-colors duration-500 overflow-hidden"
      data-density={density}
      data-performance={performance}
      style={{ fontSize: `${fontSize}px` }}
    >
      <CustomSidebar />
      <div className="flex-1 flex flex-col min-w-0 relative">
        <TrialBanner />
        <SystemBreadcrumb />
        <main className="flex-1 overflow-y-auto scroll-smooth thin-scrollbar px-2">
          {children}
        </main>
        <WorkstationFooter />
        <SupportChatWidget />
      </div>
    </div>
  );
}

export default function SystemShell({ children }) {
  return (
    <>
      <Suspense fallback={null}>
        <NavigationTracker />
      </Suspense>
      <ShellContent>{children}</ShellContent>
    </>
  );
}
