"use client";

import {
  Building2,
  FileText,
  ChevronRight,
  ChevronsUpDown,
  ExternalLink,
  History,
  LayoutDashboard,
  LifeBuoy,
  Loader2,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  ServerCog,
  ShieldAlert,
  Sparkles,
  Store,
  Sun,
  Target,
  UsersRound,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useEffect, useMemo, useState } from "react";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command";
import {
  AccountFace,
  AccountMenuContent,
} from "@/components/navigation/UserWorkspaceMenu";
import { DropdownMenu, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { BRAND } from "@/config/brand";
import { useThemeTransition } from "@/hooks/use-theme-transition";
import {
  appLink,
  canOpenAdmin,
  canPlatform,
  isSuperAdmin,
  PLATFORM,
} from "@/lib/platform";
import { cn } from "@/lib/utils";

const NAV_GROUPS = [
  {
    label: "Platform",
    items: [
      { href: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
      {
        href: "/admin/customers",
        label: "Customers",
        icon: Building2,
        needs: PLATFORM.CUSTOMERS,
      },
      {
        href: "/admin/plans",
        label: "Plans",
        icon: Sparkles,
        needs: PLATFORM.PLANS,
      },
      {
        href: "/admin/invoices",
        label: "Invoices",
        icon: FileText,
        needs: PLATFORM.CUSTOMERS,
      },
      {
        href: "/admin/support",
        label: "Support",
        icon: LifeBuoy,
        needs: PLATFORM.SUPPORT,
      },
      {
        href: "/admin/activity",
        label: "Activity",
        icon: History,
        needs: PLATFORM.AUDIT,
      },
    ],
  },
  {
    label: "Access",
    items: [
      {
        href: "/admin/team",
        label: "Team & Roles",
        icon: UsersRound,
        superOnly: true,
      },
      {
        href: "/admin/system",
        label: "System",
        icon: ServerCog,
        superOnly: true,
      },
    ],
  },
];

const ALL_NAV = NAV_GROUPS.flatMap((g) => g.items);

const SUB_LABELS = {
  new: "New",
  edit: "Edit",
};

const allowed = (item, session) =>
  item.superOnly
    ? isSuperAdmin(session)
    : !item.needs || canPlatform(session, item.needs);

const isHere = (item, pathname) =>
  item.exact
    ? pathname === item.href
    : pathname === item.href || pathname.startsWith(`${item.href}/`);

const STORAGE_KEY = "admin_sidebar_collapsed";

function Notice({ title, children }) {
  return (
    <div className="flex h-full min-h-[60vh] flex-col items-center justify-center px-6 text-center">
      <span className="mb-4 flex size-12 items-center justify-center rounded-2xl border border-rose-500/20 bg-rose-500/10 text-rose-600 dark:text-rose-400">
        <ShieldAlert className="size-6" />
      </span>
      <h1 className="text-base font-semibold text-foreground">{title}</h1>
      <p className="mt-1.5 max-w-sm text-[13px] text-muted-foreground">
        {children}
      </p>
    </div>
  );
}

function Brand({ collapsed = false }) {
  return (
    <Link
      href="/admin"
      className={cn(
        "flex items-center gap-2 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600",
        collapsed && "justify-center",
      )}
    >
      {/* biome-ignore lint/performance/noImgElement: small static brand mark */}
      <img
        src={BRAND.symbol}
        alt={BRAND.name}
        className="size-6 shrink-0 object-contain"
      />
      {!collapsed && (
        <>
          <span className="truncate text-[14px] font-bold tracking-tight text-foreground">
            {BRAND.name}
          </span>
          <span className="rounded border border-emerald-500/25 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
            Admin
          </span>
        </>
      )}
    </Link>
  );
}

function NavLink({ item, active, collapsed, onClick }) {
  const link = (
    <Link
      href={item.href}
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group relative flex h-8.5 items-center rounded-lg text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600",
        collapsed ? "justify-center px-0" : "gap-2.5 px-2.5",
        active
          ? "bg-emerald-500/10 font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400"
          : "font-medium text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
    >
      {active && !collapsed && (
        <span
          aria-hidden="true"
          className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-emerald-600 dark:bg-emerald-400"
        />
      )}
      <item.icon
        className={cn(
          "size-4 shrink-0 transition-colors",
          active
            ? "text-emerald-600 dark:text-emerald-400"
            : "text-muted-foreground group-hover:text-foreground",
        )}
      />
      {!collapsed && <span className="truncate">{item.label}</span>}
    </Link>
  );

  if (!collapsed) return link;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{link}</TooltipTrigger>
      <TooltipContent side="right" className="text-xs font-medium">
        {item.label}
      </TooltipContent>
    </Tooltip>
  );
}

function AppSwitchLink({ href, icon: Icon, label, collapsed }) {
  const isExternal = /^https?:\/\//i.test(href);
  const className = cn(
    "flex h-8.5 items-center rounded-lg text-[13px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600",
    collapsed ? "justify-center px-0" : "gap-2.5 px-2.5",
  );
  const inner = (
    <>
      <Icon className="size-4 shrink-0" />
      {!collapsed && (
        <>
          <span className="flex-1 truncate">{label}</span>
          <ExternalLink className="size-3 shrink-0 opacity-45" />
        </>
      )}
    </>
  );
  const el = isExternal ? (
    <a href={href} className={className}>
      {inner}
    </a>
  ) : (
    <Link href={href} className={className}>
      {inner}
    </Link>
  );
  if (!collapsed) return el;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{el}</TooltipTrigger>
      <TooltipContent side="right" className="text-xs font-medium">
        {label}
      </TooltipContent>
    </Tooltip>
  );
}

function AdminCommandPalette({
  open,
  onOpenChange,
  items,
  crmHref,
  erpHref,
  session,
  toggleTheme,
  resolvedTheme,
}) {
  const router = useRouter();
  const run = (fn) => {
    onOpenChange(false);
    fn();
  };

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Admin Quick Jump"
      description="Navigate across platform pages and actions."
      className="sm:max-w-[460px]"
    >
      <CommandInput placeholder="Jump to page, customer filter, or action…" />
      <CommandList>
        <CommandEmpty>No matching commands.</CommandEmpty>
        <CommandGroup heading="Navigation">
          {items.map((item) => (
            <CommandItem
              key={item.href}
              value={item.label}
              onSelect={() => run(() => router.push(item.href))}
              className="cursor-pointer"
            >
              <item.icon className="size-4" />
              <span>{item.label}</span>
            </CommandItem>
          ))}
        </CommandGroup>

        {canPlatform(session, PLATFORM.CUSTOMERS) && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Quick Filters">
              <CommandItem
                onSelect={() =>
                  run(() => router.push("/admin/customers?state=ending"))
                }
                className="cursor-pointer"
              >
                <Building2 className="size-4" />
                <span>Customers ending in 7 days</span>
              </CommandItem>
              <CommandItem
                onSelect={() =>
                  run(() => router.push("/admin/customers?state=trial"))
                }
                className="cursor-pointer"
              >
                <Building2 className="size-4" />
                <span>Customers on trial</span>
              </CommandItem>
              <CommandItem
                onSelect={() =>
                  run(() => router.push("/admin/customers?state=expired"))
                }
                className="cursor-pointer"
              >
                <Building2 className="size-4" />
                <span>Expired customers</span>
              </CommandItem>
              {canPlatform(session, PLATFORM.CUSTOMERS_CREATE) && (
                <CommandItem
                  onSelect={() =>
                    run(() => router.push("/admin/customers/new"))
                  }
                  className="cursor-pointer"
                >
                  <Plus className="size-4" />
                  <span>Create new customer</span>
                </CommandItem>
              )}
            </CommandGroup>
          </>
        )}

        <CommandSeparator />
        <CommandGroup heading="Apps & Appearance">
          {canPlatform(session, PLATFORM.CRM) && (
            <CommandItem
              onSelect={() =>
                run(() => {
                  if (/^https?:\/\//i.test(crmHref)) window.location.href = crmHref;
                  else router.push(crmHref);
                })
              }
              className="cursor-pointer"
            >
              <Target className="size-4" />
              <span>Open Sales CRM</span>
              <CommandShortcut>↗</CommandShortcut>
            </CommandItem>
          )}
          <CommandItem
            onSelect={() =>
              run(() => {
                if (/^https?:\/\//i.test(erpHref)) window.location.href = erpHref;
                else router.push(erpHref);
              })
            }
            className="cursor-pointer"
          >
            <Store className="size-4" />
            <span>Open ERP Workspace</span>
            <CommandShortcut>↗</CommandShortcut>
          </CommandItem>
          <CommandItem
            onSelect={() => run(() => toggleTheme())}
            className="cursor-pointer"
          >
            {resolvedTheme === "dark" ? (
              <Sun className="size-4" />
            ) : (
              <Moon className="size-4" />
            )}
            <span>
              Switch to {resolvedTheme === "dark" ? "light" : "dark"} mode
            </span>
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}

export default function AdminShell({ children }) {
  const pathname = usePathname();
  const { data: session, status } = useSession();
  const { resolvedTheme, toggleTheme } = useThemeTransition();
  const [menuOpen, setMenuOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [place, setPlace] = useState({ host: "", protocol: "https:" });

  useEffect(() => {
    setMounted(true);
    setPlace({
      host: window.location.host,
      protocol: window.location.protocol,
    });
    try {
      setCollapsed(localStorage.getItem(STORAGE_KEY) === "1");
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((o) => !o);
      } else if (e.key === "Escape" && menuOpen) {
        setMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  const current = useMemo(
    () => [...ALL_NAV].reverse().find((item) => isHere(item, pathname)),
    [pathname],
  );

  const subCrumb = useMemo(() => {
    if (!current || pathname === current.href) return null;
    const rest = pathname.slice(current.href.length).split("/").filter(Boolean);
    const last = rest.at(-1);
    return SUB_LABELS[last] || null;
  }, [current, pathname]);

  if (status !== "authenticated") {
    return (
      <div className="flex h-dvh items-center justify-center bg-background">
        <Loader2 className="size-5 animate-spin text-emerald-600" />
      </div>
    );
  }

  const link = (app, path) => appLink(app, path, place.host, place.protocol);
  const crmHref = link("crm", "/crm");
  const erpHref = link("erp", "/");

  if (!canOpenAdmin(session)) {
    return (
      <div className="h-dvh bg-background">
        <Notice title="This area is for the admin team">
          Your login doesn't have an admin role. Ask a Super Admin to add you,
          or{" "}
          <a
            href={erpHref}
            className="font-medium text-emerald-700 underline dark:text-emerald-400"
          >
            go back to the app
          </a>
          .
        </Notice>
      </div>
    );
  }

  const groups = NAV_GROUPS.map((g) => ({
    ...g,
    items: g.items.filter((item) => allowed(item, session)),
  })).filter((g) => g.items.length > 0);
  const flatItems = groups.flatMap((g) => g.items);
  const blocked = current && !allowed(current, session);
  const close = () => setMenuOpen(false);
  const isSuper = isSuperAdmin(session);
  const isDark = mounted && resolvedTheme === "dark";

  const renderMenu = (isCompact) => (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex-1 overflow-y-auto px-2 py-2.5 thin-scrollbar">
        {groups.map((group, idx) => (
          <div key={group.label} className={cn(idx > 0 && "mt-4")}>
            {!isCompact ? (
              <p className="mb-1 px-2.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground/70">
                {group.label}
              </p>
            ) : (
              idx > 0 && <div className="mx-2 mb-2 border-t border-border/60" />
            )}
            <nav aria-label={group.label} className="flex flex-col gap-0.5">
              {group.items.map((item) => (
                <NavLink
                  key={item.href}
                  item={item}
                  active={isHere(item, pathname)}
                  collapsed={isCompact}
                  onClick={close}
                />
              ))}
            </nav>
          </div>
        ))}

        <div className="mt-4">
          {!isCompact ? (
            <p className="mb-1 px-2.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground/70">
              Connected Apps
            </p>
          ) : (
            <div className="mx-2 mb-2 border-t border-border/60" />
          )}
          <div className="flex flex-col gap-0.5">
            {canPlatform(session, PLATFORM.CRM) && (
              <AppSwitchLink
                href={crmHref}
                icon={Target}
                label="Sales CRM"
                collapsed={isCompact}
              />
            )}
            <AppSwitchLink
              href={erpHref}
              icon={Store}
              label="ERP Workspace"
              collapsed={isCompact}
            />
          </div>
        </div>
      </div>

      {/* Sidebar Footer User Block */}
      <div className="shrink-0 border-t border-border/70 p-2">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label="Your account and workspaces"
              className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl p-1.5 text-left outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-[#6a2ff0] data-[state=open]:bg-muted"
            >
              <AccountFace className="size-8 text-xs" />
              {!isCompact && (
                <>
                  <span className="min-w-0 flex-1 leading-tight">
                    <span className="block truncate text-[13px] font-medium text-foreground">
                      {session.user?.name}
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                      {isSuper ? "Super Admin" : session.user?.email}
                    </span>
                  </span>
                  <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" />
                </>
              )}
            </button>
          </DropdownMenuTrigger>
          <AccountMenuContent side="right" sideOffset={12} />
        </DropdownMenu>
      </div>
    </div>
  );

  return (
    <TooltipProvider delayDuration={120}>
      <div className="flex h-dvh overflow-hidden bg-[#f8f9fb] font-sans text-foreground dark:bg-[#0f0f11]">
        {/* Desktop Sidebar */}
        <aside
          className={cn(
            "hidden shrink-0 flex-col border-r border-border bg-card transition-[width] duration-200 ease-out lg:flex dark:bg-[#0b0b0d]",
            collapsed ? "w-[58px]" : "w-[224px]",
          )}
        >
          <div
            className={cn(
              "flex h-12 shrink-0 items-center border-b border-border/70 px-3",
              collapsed ? "justify-center px-0" : "justify-between",
            )}
          >
            <Brand collapsed={collapsed} />
          </div>
          {renderMenu(collapsed)}
        </aside>

        {/* Mobile Drawer */}
        {menuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <button
              type="button"
              aria-label="Close menu"
              onClick={close}
              className="animate-side-overlay-in absolute inset-0 bg-black/45 backdrop-blur-[1px]"
            />
            <aside className="relative flex h-full w-64 max-w-[82vw] flex-col border-r border-border bg-card shadow-2xl dark:bg-[#0b0b0d]">
              <div className="flex h-12 items-center justify-between border-b border-border/70 px-3">
                <Brand />
                <button
                  type="button"
                  aria-label="Close menu"
                  onClick={close}
                  className="flex size-8 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <X className="size-4" />
                </button>
              </div>
              {renderMenu(false)}
            </aside>
          </div>
        )}

        {/* Main Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Compact Topbar */}
          <header className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-border bg-card/95 px-3 backdrop-blur-sm sm:px-4 dark:bg-[#141518]/95">
            <div className="flex min-w-0 items-center gap-2">
              <button
                type="button"
                aria-label="Open menu"
                onClick={() => setMenuOpen(true)}
                className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground lg:hidden"
              >
                <Menu className="size-4" />
              </button>
              <button
                type="button"
                aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                onClick={toggleCollapsed}
                className="hidden size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground lg:flex"
              >
                {collapsed ? (
                  <PanelLeftOpen className="size-4" />
                ) : (
                  <PanelLeftClose className="size-4" />
                )}
              </button>

              <span className="hidden h-4 w-px bg-border sm:block" />

              {/* Breadcrumb */}
              <nav
                aria-label="Breadcrumb"
                className="flex min-w-0 items-center gap-1.5 text-[12.5px]"
              >
                <Link
                  href="/admin"
                  className="hidden shrink-0 font-medium text-muted-foreground transition-colors hover:text-foreground sm:inline"
                >
                  Admin
                </Link>
                <ChevronRight className="hidden size-3.5 shrink-0 text-muted-foreground/60 sm:inline" />
                <span
                  className={cn(
                    "truncate",
                    subCrumb
                      ? "font-medium text-muted-foreground"
                      : "font-semibold text-foreground",
                  )}
                >
                  {current?.label || "Console"}
                </span>
                {subCrumb && (
                  <>
                    <ChevronRight className="size-3.5 shrink-0 text-muted-foreground/60" />
                    <span className="truncate font-semibold text-foreground">
                      {subCrumb}
                    </span>
                  </>
                )}
              </nav>
            </div>

            {/* Right Controls */}
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                className="flex h-8 cursor-pointer items-center gap-2 rounded-lg border border-border bg-muted/40 px-2.5 text-[12px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground sm:w-48 lg:w-56"
              >
                <Search className="size-3.5 shrink-0" />
                <span className="hidden flex-1 truncate text-left sm:inline">
                  Quick jump…
                </span>
                <kbd className="hidden rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted-foreground sm:inline">
                  Ctrl K
                </kbd>
              </button>

              {canPlatform(session, PLATFORM.CUSTOMERS_CREATE) && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Link
                      href="/admin/customers/new"
                      aria-label="New customer"
                      className="hidden h-8 items-center gap-1 rounded-lg bg-emerald-600 px-2.5 text-[12px] font-medium text-white shadow-xs transition-colors hover:bg-emerald-700 sm:inline-flex"
                    >
                      <Plus className="size-3.5" />
                      <span className="hidden md:inline">New</span>
                    </Link>
                  </TooltipTrigger>
                  <TooltipContent side="bottom" className="text-xs">
                    Add customer
                  </TooltipContent>
                </Tooltip>
              )}

              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={toggleTheme}
                    aria-label={
                      isDark ? "Switch to light mode" : "Switch to dark mode"
                    }
                    className="flex size-8 cursor-pointer items-center justify-center rounded-lg border border-border/70 bg-background text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  >
                    {isDark ? (
                      <Sun className="size-3.5 text-amber-400" />
                    ) : (
                      <Moon className="size-3.5" />
                    )}
                  </button>
                </TooltipTrigger>
                <TooltipContent side="bottom" className="text-xs">
                  {isDark ? "Light mode" : "Dark mode"}
                </TooltipContent>
              </Tooltip>
            </div>
          </header>

          <main className="min-h-0 flex-1 overflow-y-auto scrollbar-thin">
            {blocked ? (
              <Notice title="Your role doesn't include this page">
                Ask a Super Admin if you need access to this module.
              </Notice>
            ) : (
              children
            )}
          </main>
        </div>

        <AdminCommandPalette
          open={paletteOpen}
          onOpenChange={setPaletteOpen}
          items={flatItems}
          crmHref={crmHref}
          erpHref={erpHref}
          session={session}
          toggleTheme={toggleTheme}
          resolvedTheme={resolvedTheme}
        />
      </div>
    </TooltipProvider>
  );
}
