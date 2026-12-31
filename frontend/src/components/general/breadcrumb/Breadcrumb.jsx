"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  ArrowLeft, Home, Settings, Users, Package,
  ShoppingCart, Calculator, LayoutDashboard,
  Plus, Monitor, PlusCircle, Tag, Wallet,
  UserPlus,
  Store, LayoutGrid
} from "lucide-react";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";

import { useBreadcrumbStore } from "@/store/useBreadcrumbStore";
import { useNavigationStore } from "@/store/useNavigationStore";
import { NEW_DASHBOARD_PATH } from "@/lib/dashboard-version";
import { cn } from "@/lib/utils";
import { TopbarActions } from "@/components/navigation/TopbarActions";
import css from "@/components/navigation/topbar.module.css";

export function SystemBreadcrumb() {
  const pathname = usePathname();
  const router = useRouter();
  const { data: session } = useSession();
  const [breadcrumbItems, setBreadcrumbItems] = useState([]);
  const [showBackButton, setShowBackButton] = useState(false);
  const { breadcrumbs } = useBreadcrumbStore();
  const { getBackPath } = useNavigationStore();
  const getSegmentIcon = (segment) => {
    const iconCls = "h-3.5 w-3.5 opacity-60";
    switch (segment.toLowerCase()) {
      case "home": return <Home className={iconCls} />;
      case "inventory": return <Package className={iconCls} />;
      case "purchase": return <ShoppingCart className={iconCls} />;
      case "accounting": return <Calculator className={iconCls} />;
      case "settings": return <Settings className={iconCls} />;
      case "users": return <Users className={iconCls} />;
      case "dashboard": return <LayoutDashboard className={iconCls} />;
      default: return null;
    }
  };

  const formatSegmentName = (segment) => {
    if (breadcrumbs[segment]) return breadcrumbs[segment];
    return segment.split("-").map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(" ");
  };

  useEffect(() => {
    if (pathname === "/" || pathname === "/pos" || pathname === "/dashboard") {
      setBreadcrumbItems([]);
      setShowBackButton(false);
      return;
    }

    const pathSegments = pathname.split("/").filter((segment) => segment !== "" && segment !== "pos");
    if (pathSegments.length === 0) {
      setBreadcrumbItems([]);
      setShowBackButton(false);
      return;
    }

    setShowBackButton(pathSegments.length >= 1);
    const items = [];

    items.push(
      <BreadcrumbItem key="home" className="hidden sm:inline-flex">
        <BreadcrumbLink asChild>
          <Link href="/" className="flex items-center gap-1.5 hover:text-emerald-600 transition-colors">
            <Home className="h-3.5 w-3.5 opacity-60" />
            <span className="hidden md:inline text-[13px] font-medium">Home</span>
          </Link>
        </BreadcrumbLink>
      </BreadcrumbItem>
    );

    if (pathSegments.length > 0) items.push(<BreadcrumbSeparator key="sep-home" className="hidden sm:block" />);

    pathSegments.forEach((segment, index) => {
      let href = "/" + pathSegments.slice(0, index + 1).join("/");
      const isLast = index === pathSegments.length - 1;
      const formattedName = formatSegmentName(segment);
      const icon = getSegmentIcon(segment);

      // Intelligent Redirection for Reports Hub
      // If we are at /reports/[category]/[report-name], and this segment is [category]
      if (pathSegments[0] === "reports" && index === 1 && !isLast) {
        const categoryMap = {
          stocks: "Stocks",
          sales: "Sales",
          finance: "Finance",
          customer: "Customer",
          purchase: "Purchase"
        };
        const mappedTab = categoryMap[segment.toLowerCase()];
        if (mappedTab) {
          href = `/reports?tab=${mappedTab}`;
        }
      }

      items.push(
        <BreadcrumbItem key={href} className={isLast ? "min-w-0" : "hidden sm:inline-flex"}>
          {!isLast ? (
            <BreadcrumbLink asChild>
              <Link href={href} className="flex items-center gap-1.5 hover:text-emerald-600 transition-colors">
                {icon}
                <span className="text-[13px] font-medium">{formattedName}</span>
              </Link>
            </BreadcrumbLink>
          ) : (
            <BreadcrumbPage className="flex min-w-0 items-center gap-1.5 font-medium text-foreground">
              {icon}
              <span className="truncate text-sm sm:text-[13px]">{formattedName}</span>
            </BreadcrumbPage>
          )}
        </BreadcrumbItem>
      );

      if (!isLast) items.push(<BreadcrumbSeparator key={`sep-${href}`} className="hidden sm:block" />);
    });

    setBreadcrumbItems(items);
  }, [pathname, breadcrumbs]);

  const renderHeader = (content) => (
    <header className="sticky top-0 z-30 w-full border-b bg-background/95 backdrop-blur-md">
      <div className="flex h-14 items-center gap-2 px-3 sm:gap-3 sm:px-5">
        <div className="flex shrink-0 items-center">
          {showBackButton && (
            <Button
              variant="ghost"
              size="icon"
              aria-label="Go back"
              title="Go back"
              onClick={() => {
                // 1. Try to go back using stored history
                const backPath = getBackPath();
                if (backPath) {
                  return router.push(backPath);
                }

                // 2. Fallback to Intelligent Logical Parent Redirection
                if (pathname.startsWith('/purchase/')) {
                  if (pathname === '/purchase/suppliers') return router.push('/');
                  return router.push('/purchase/suppliers');
                }
                
                if (pathname.startsWith('/inventory/')) {
                  return router.push('/products');
                }

                if (pathname.startsWith('/reports/')) {
                  // If we are deep in a report, go back to the main reports hub
                  const segments = pathname.split('/').filter(Boolean);
                  if (segments.length > 2) {
                     // Try to map back to the specific tab if possible
                     const category = segments[1].toLowerCase();
                     const categoryMap = { stocks: "Stocks", sales: "Sales", finance: "Finance", customer: "Customer", purchase: "Purchase" };
                     return router.push(`/reports?tab=${categoryMap[category] || 'Sales'}`);
                  }
                  return router.push('/reports');
                }

                if (pathname.startsWith('/settings/')) {
                  return router.push('/settings');
                }

                // 2. Default Hierarchy Popping
                const segments = pathname.split("/").filter((segment) => segment !== "" && segment !== "pos");
                if (segments.length > 1) {
                  segments.pop();
                  router.push("/" + segments.join("/"));
                } else {
                  router.push("/");
                }
              }}
              className={cn(css.back, "size-9 text-muted-foreground hover:text-foreground")}
            >
              <ArrowLeft className="size-4" />
            </Button>
          )}
        </div>

        <div className="min-w-0 flex-1 overflow-hidden">
          <Breadcrumb>
            <BreadcrumbList className="flex-nowrap">
              {content}
            </BreadcrumbList>
          </Breadcrumb>
        </div>

        <TopbarActions />
      </div>
    </header>
  );

  if (pathname === NEW_DASHBOARD_PATH) return null;
  if (breadcrumbItems.length === 0 && pathname !== "/dashboard") return null;
  return renderHeader(breadcrumbItems);
}
