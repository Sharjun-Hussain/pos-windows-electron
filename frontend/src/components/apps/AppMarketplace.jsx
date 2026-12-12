"use client";

import {
  ArrowDownToLine,
  ArrowRight,
  Blocks,
  Briefcase,
  Calendar,
  Check,
  CheckCheck,
  ChevronRight,
  CircleHelp,
  Clock,
  Code2,
  CreditCard,
  ExternalLink,
  FileText,
  Fingerprint,
  FolderKanban,
  Globe,
  IdCard,
  Landmark,
  LayoutGrid,
  Linkedin,
  Loader2,
  Lock,
  Mail,
  Megaphone,
  MessageCircle,
  MessageSquare,
  Package,
  PenTool,
  Puzzle,
  Radar,
  RotateCw,
  Search,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  SlidersHorizontal,
  Sparkles,
  Truck,
  Users,
  Wallet,
  WifiOff,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { BRAND } from "@/config/brand";
import {
  actionForApp,
  disableApp,
  enableApp,
  fetchMarketplace,
  installApp,
  isMine,
  mapApiApp,
  mapApiWorkspace,
  STATE_META,
} from "@/lib/app-marketplace";
import { cn } from "@/lib/utils";
import {
  filterApps,
  apps as previewApps,
  categories as previewCategories,
  previewCounts,
  workspaces as previewWorkspaces,
} from "./marketplace-catalog";

const icons = {
  sales: ShoppingCart,
  "shopping-cart": ShoppingCart,
  inventory: Package,
  package: Package,
  purchasing: Truck,
  truck: Truck,
  accounting: Wallet,
  wallet: Wallet,
  crm: Users,
  users: Users,
  hrm: IdCard,
  "id-card": IdCard,
  projects: FolderKanban,
  "folder-kanban": FolderKanban,
  shopify: ShoppingBag,
  commerce: ShoppingBag,
  code: Code2,
  whatsapp: MessageCircle,
  sms: MessageSquare,
  chat: MessageSquare,
  mail: Mail,
  calendar: Calendar,
  linkedin: Linkedin,
  form: FileText,
  "message-circle": MessageCircle,
  radar: Radar,
  megaphone: Megaphone,
  "credit-card": CreditCard,
  fingerprint: Fingerprint,
  landmark: Landmark,
  "pen-tool": PenTool,
  briefcase: Briefcase,
};

const colors = {
  blue: "bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400",
  amber: "bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400",
  orange:
    "bg-orange-50 text-orange-600 dark:bg-orange-500/15 dark:text-orange-400",
  emerald:
    "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400",
  violet:
    "bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-400",
  rose: "bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400",
  indigo:
    "bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400",
  lime: "bg-lime-50 text-lime-700 dark:bg-lime-500/15 dark:text-lime-400",
  slate: "bg-slate-100 text-slate-600 dark:bg-slate-500/15 dark:text-slate-400",
  green: "bg-green-50 text-green-600 dark:bg-green-500/15 dark:text-green-400",
  cyan: "bg-cyan-50 text-cyan-600 dark:bg-cyan-500/15 dark:text-cyan-400",
  teal: "bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-400",
  sky: "bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400",
  pink: "bg-pink-50 text-pink-600 dark:bg-pink-500/15 dark:text-pink-400",
  fuchsia:
    "bg-fuchsia-50 text-fuchsia-600 dark:bg-fuchsia-500/15 dark:text-fuchsia-400",
};

const heroIconColors = {
  blue: "bg-blue-100 text-blue-700",
  emerald: "bg-emerald-100 text-emerald-800",
  violet: "bg-violet-100 text-violet-700",
  amber: "bg-amber-100 text-amber-800",
  indigo: "bg-indigo-100 text-indigo-700",
  lime: "bg-lime-100 text-lime-800",
  teal: "bg-teal-100 text-teal-800",
};

const PREVIEW_CATALOG = {
  apps: previewApps,
  workspaces: previewWorkspaces,
  categories: previewCategories,
  counts: previewCounts,
  organization: null,
};

function AppIcon({ icon, color, size = "default", onDark = false }) {
  if (icon === "sms" || icon === "textlk") {
    const isCompact = size === "compact";
    const isLarge = size === "large";
    return (
      <div
        className={cn(
          "flex shrink-0 items-center justify-center rounded-xl bg-white p-1.5 shadow-2xs border border-sky-100 dark:border-sky-950 dark:bg-slate-900",
          isLarge ? "size-16 rounded-2xl p-2.5" : isCompact ? "size-10 p-1" : "size-12 rounded-2xl p-1.5",
        )}
      >
        <img
          src="/icons/textlk.svg"
          alt="Text.lk"
          className={cn(
            "w-full h-auto object-contain",
            isLarge ? "max-h-10" : isCompact ? "max-h-6" : "max-h-8"
          )}
        />
      </div>
    );
  }

  const Icon = icons[icon] || Puzzle;
  const isCompact = size === "compact";
  const isLarge = size === "large";
  return (
    <div
      className={cn(
        "flex shrink-0 items-center justify-center rounded-xl ring-1 ring-inset ring-black/[0.03]",
        onDark
          ? heroIconColors[color] || "bg-white text-emerald-800"
          : colors[color] || colors.slate,
        isLarge ? "size-16 rounded-2xl" : isCompact ? "size-10" : "size-12 rounded-2xl",
      )}
    >
      <Icon className={isLarge ? "size-8" : isCompact ? "size-5" : "size-6"} strokeWidth={1.7} />
    </div>
  );
}

function StatusBadge({ app }) {
  const meta = STATE_META[app.state];
  if (!meta) return null;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-1 text-[10px] font-medium",
        meta.tone,
      )}
    >
      {meta.dot ? (
        <span className={cn("size-1.5 rounded-full", meta.dot)} />
      ) : app.state === "coming_soon" ? (
        <Clock className="size-3" />
      ) : app.state === "disabled" ? (
        <Lock className="size-3" />
      ) : (
        <Check className="size-3" />
      )}
      {meta.label}
    </span>
  );
}

function WorkspaceBadge({ workspace }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-1 text-[10px] font-medium",
        workspace.active
          ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400"
          : "bg-slate-100 text-slate-600 dark:bg-slate-500/15 dark:text-slate-300",
      )}
    >
      {workspace.active ? (
        <Check className="size-3" />
      ) : (
        <Lock className="size-3" />
      )}
      {workspace.active ? "Active" : "Off"}
    </span>
  );
}

function CardSkeleton() {
  return (
    <div className="rounded-xl border border-border/80 bg-background/90 p-4">
      <div className="flex items-start justify-between">
        <Skeleton className="size-10 rounded-xl" />
        <Skeleton className="h-4.5 w-16 rounded-full" />
      </div>
      <Skeleton className="mt-3.5 h-4 w-28" />
      <Skeleton className="mt-1.5 h-3 w-20" />
      <Skeleton className="mt-2.5 h-3 w-full" />
      <Skeleton className="mt-1.5 h-3 w-3/4" />
      <div className="mt-4 flex items-center justify-between border-t border-border/70 pt-3">
        <Skeleton className="h-3 w-12" />
        <Skeleton className="h-7 w-20 rounded-lg" />
      </div>
    </div>
  );
}

export default function AppMarketplace() {
  const router = useRouter();
  const { data: session, status: authStatus } = useSession();
  const token = session?.accessToken;

  const [catalog, setCatalog] = useState(null);
  const [source, setSource] = useState("loading");
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [confirmDisable, setConfirmDisable] = useState(null);

  const [tab, setTab] = useState("all");
  const [category, setCategory] = useState("all");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("recommended");
  const [selectedId, setSelectedId] = useState(null);
  const [helpOpen, setHelpOpen] = useState(false);

  const load = useCallback(
    async ({ silent = false } = {}) => {
      if (!token) return;
      if (!silent) setLoading(true);
      try {
        const data = await fetchMarketplace(token);
        setCatalog({
          apps: (data.apps || []).map(mapApiApp),
          workspaces: (data.workspaces || []).map(mapApiWorkspace),
          categories: [
            { id: "all", label: "All apps" },
            ...(data.categories || []),
          ],
          counts: data.counts || {},
          organization: data.organization || null,
        });
        setSource("live");
        setError(null);
      } catch (requestError) {
        if (silent) {
          toast.error("Could not refresh the app list.");
        } else {
          setSource("preview");
          setError(requestError?.message || "Could not reach the app service.");
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [token],
  );

  useEffect(() => {
    if (authStatus === "authenticated" && token) load();
  }, [authStatus, token, load]);

  const data = catalog || PREVIEW_CATALOG;
  const isLive = source === "live";
  const showPreviewNotice = !loading && source === "preview";

  const roles = session?.user?.roles || [];
  const permissions = session?.user?.permissions || [];
  const canManage =
    roles.includes("Super Admin") ||
    permissions.includes("*") ||
    permissions.includes("system:*") ||
    permissions.includes("system:settings");

  const selected = selectedId
    ? data.apps.find((app) => app.id === selectedId) || null
    : null;

  const mineCount = useMemo(() => data.apps.filter(isMine).length, [data.apps]);
  const comingSoonCount = useMemo(
    () => data.apps.filter((app) => app.state === "coming_soon").length,
    [data.apps],
  );
  const activeWorkspaces = useMemo(
    () => data.workspaces.filter((workspace) => workspace.active),
    [data.workspaces],
  );

  const filtered = useMemo(() => {
    if (tab === "workspaces") return [];
    const result = filterApps(data.apps, { tab, category, search });
    return sort === "name"
      ? [...result].sort((a, b) => a.name.localeCompare(b.name))
      : result;
  }, [data.apps, tab, category, search, sort]);

  const hasFilters = Boolean(search.trim()) || category !== "all";
  const showFeatured =
    tab === "all" && !hasFilters && sort === "recommended" && !loading;

  const featured = useMemo(() => {
    const pick = (id) => data.apps.find((app) => app.id === id);
    const pair = [pick("shopify"), pick("email")].filter(Boolean);
    if (pair.length === 2) return pair;
    return data.apps.filter((app) => app.status === "live").slice(0, 2);
  }, [data.apps]);

  function resetFilters() {
    setSearch("");
    setCategory("all");
    setTab("all");
    setSort("recommended");
  }

  function openDetails(app) {
    setActionError(null);
    setSelectedId(app.id);
  }

  function closeDetails() {
    setSelectedId(null);
    setActionError(null);
  }

  function goTo(url) {
    if (!url) return;
    router.push(url);
  }

  function describeActionError(requestError) {
    const missing = requestError?.details?.missingWorkspaces;
    if (missing?.length) {
      const names = missing
        .map(
          (id) =>
            data.workspaces.find((workspace) => workspace.id === id)?.name ||
            id,
        )
        .join(", ");
      return `Turn on the ${names} workspace first.`;
    }
    return requestError?.message || "That action could not be completed.";
  }

  async function runAction(app, action) {
    if (!isLive) {
      toast.error("Live app management is unavailable right now.");
      return;
    }
    if (!canManage) {
      toast.error("Only an administrator can change apps.");
      return;
    }
    if (busy) return;

    setBusy({ appId: app.id, action });
    setActionError(null);

    try {
      if (action === "install") {
        const result = await installApp(token, app.id);
        await load({ silent: true });
        if (result?.app?.state === "setup") {
          toast.success(`${app.name} is installed.`, {
            description: "Continue setup in the app to connect your account.",
          });
        } else {
          toast.success(`${app.name} is installed.`, {
            description: "No charge. You can disable it at any time.",
          });
        }
      } else if (action === "enable") {
        await enableApp(token, app.id);
        await load({ silent: true });
        toast.success(`${app.name} is on again.`, {
          description: "Your previous setup was kept.",
        });
      } else if (action === "disable") {
        await disableApp(token, app.id);
        await load({ silent: true });
        toast.success(`${app.name} is off.`, {
          description: "Your data, connection and history were kept.",
        });
      }
    } catch (requestError) {
      const message = describeActionError(requestError);
      setActionError(message);
      toast.error(message);
    } finally {
      setBusy(null);
      setConfirmDisable(null);
    }
  }

  const busyFor = (appId, action) =>
    busy?.appId === appId && busy?.action === action;

  const selectedAction = selected ? actionForApp(selected) : null;

  function renderPrimaryAction(app, { full = false } = {}) {
    const action = actionForApp(app);
    const disabled =
      loading ||
      !isLive ||
      !canManage ||
      action.kind === "none" ||
      Boolean(busy);

    if (action.kind === "open" || action.kind === "setup") {
      const target = action.kind === "open" ? app.launchUrl : app.manageUrl;
      return (
        <Button
          size={full ? "default" : "sm"}
          className={cn(
            "gap-1.5",
            !full && "h-8 rounded-lg text-xs",
            action.kind === "open"
              ? ""
              : "bg-emerald-600 text-white hover:bg-emerald-700",
          )}
          variant={action.kind === "open" ? "outline" : "default"}
          disabled={!target}
          onClick={() => goTo(target)}
        >
          {action.label}
          <ArrowRight className="size-3.5" />
        </Button>
      );
    }

    return (
      <Button
        size={full ? "default" : "sm"}
        className={cn(
          "gap-1.5",
          !full && "h-8 rounded-lg text-xs",
          action.kind === "install" || action.kind === "enable"
            ? "bg-emerald-600 text-white hover:bg-emerald-700"
            : "",
        )}
        variant={
          action.kind === "install" || action.kind === "enable"
            ? "default"
            : "outline"
        }
        disabled={disabled}
        onClick={() => {
          if (action.kind === "install" || action.kind === "enable") {
            runAction(app, action.kind);
          } else {
            openDetails(app);
          }
        }}
      >
        {busyFor(app.id, action.kind) ? (
          <Loader2 className="size-3.5 animate-spin" />
        ) : action.kind === "install" ? (
          <ArrowDownToLine className="size-3.5" />
        ) : action.kind === "enable" ? (
          <RotateCw className="size-3.5" />
        ) : null}
        {action.label}
      </Button>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-muted/30 via-background to-background">
      <div className="mx-auto max-w-[1480px] space-y-8 px-4 py-6 sm:px-7 lg:px-9 lg:py-8">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex size-11 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400 ring-1 ring-emerald-500/20">
              <Blocks className="size-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                App Marketplace
              </h1>
              <p className="text-xs text-muted-foreground mt-0.5">
                Integrations, channels, and superpowers tailored for your workspace.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            {isLive && (
              <Button
                variant="outline"
                size="sm"
                aria-label="Refresh apps"
                className="h-9 gap-2 rounded-xl border-border/80 bg-background/80 backdrop-blur-sm px-3 text-xs font-medium text-muted-foreground hover:text-foreground transition-all duration-200"
                onClick={() => load()}
                disabled={loading}
              >
                <RotateCw className={cn("size-3.5", loading && "animate-spin text-emerald-600")} />
                <span className="hidden sm:inline">Sync</span>
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              className="h-9 gap-2 rounded-xl border-border/80 bg-background/80 backdrop-blur-sm px-3.5 text-xs font-medium hover:border-emerald-500/40 hover:text-emerald-700 dark:hover:text-emerald-400 transition-all duration-200 shadow-xs"
              onClick={() => setHelpOpen(true)}
            >
              <CircleHelp className="size-3.5 text-emerald-600 dark:text-emerald-400" />
              How apps work
            </Button>
          </div>
        </header>

        <section
          className="relative isolate overflow-hidden rounded-3xl bg-gradient-to-br from-[#0c2421] via-[#0f342f] to-[#12423c] p-6 text-white shadow-xl shadow-emerald-950/10 sm:p-9 lg:p-10 border border-emerald-500/20"
          aria-label="Discover apps"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 -top-24 size-96 rounded-full bg-emerald-400/20 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 left-1/3 size-80 rounded-full bg-teal-400/15 blur-3xl"
          />
          <div className="relative max-w-2xl">
            <span className="mb-4 inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1 text-[11px] font-semibold text-emerald-300 backdrop-blur-md">
              <Sparkles className="size-3.5 animate-pulse text-emerald-300" />
              Next-Gen Integrations
            </span>
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl text-white leading-[1.15]">
              Your business.
              <br />
              <span className="bg-gradient-to-r from-emerald-200 via-teal-100 to-white bg-clip-text text-transparent">
                Unlimited possibilities.
              </span>
            </h2>
            <p className="mt-4 max-w-lg text-sm leading-relaxed text-emerald-100/75">
              From customer messaging to multi-channel commerce. Plug in the tools
              your team uses daily with seamless enterprise-grade synchronization.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Button
                className="gap-2 rounded-xl bg-white text-emerald-950 hover:bg-emerald-50 font-semibold shadow-md shadow-black/20 transition-all duration-200 hover:scale-[1.02] active:scale-[0.98]"
                onClick={() => {
                  setTab("installed");
                  setCategory("all");
                  setSearch("");
                }}
              >
                <LayoutGrid className="size-4 text-emerald-700" />
                My apps
                <span className="ml-1 rounded-full bg-emerald-900/10 px-2 py-0.5 text-[11px] font-bold">
                  {mineCount}
                </span>
                <ArrowRight className="size-3.5" />
              </Button>
              <Button
                variant="outline"
                className="rounded-xl border-white/20 bg-white/10 text-white hover:bg-white/15 hover:text-white backdrop-blur-sm transition-all duration-200"
                onClick={() => {
                  setTab("all");
                  setCategory("all");
                  setSearch("");
                }}
              >
                Browse all apps
              </Button>
            </div>
          </div>
        </section>

        {showPreviewNotice && (
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-500/25 bg-amber-500/5 px-4 py-3">
            <WifiOff className="size-4 shrink-0 text-amber-600" />
            <p className="min-w-0 flex-1 text-xs leading-5 text-muted-foreground">
              Live app management is unavailable right now. You are seeing a
              preview catalogue and no changes can be made.
              {error ? ` ${error}` : ""}
            </p>
            <Button
              variant="outline"
              size="sm"
              className="h-7 gap-1.5 bg-background text-xs"
              onClick={() => load()}
            >
              <RotateCw className="size-3" />
              Try again
            </Button>
          </div>
        )}

        <section aria-label="Browse the app catalogue" className="space-y-6">
          {/* Top Search & Filter Bar */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-border/80 pb-5">
            <div className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground/70" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search apps by name, capability, or vendor…"
                aria-label="Search apps"
                className="h-10.5 rounded-xl bg-background/80 backdrop-blur-sm pl-9.5 pr-9 text-xs border-border/80 shadow-2xs focus-visible:ring-emerald-500/20"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-3">
              {/* Status View Selector */}
              <div className="flex items-center gap-1 bg-muted/50 p-1 rounded-xl border border-border/70" role="tablist" aria-label="App views">
                {[
                  { id: "all", label: "Discover" },
                  { id: "installed", label: "My apps", count: mineCount },
                  { id: "coming-soon", label: "Coming soon", count: comingSoonCount },
                ].map((item) => {
                  const isActive = tab === item.id;
                  return (
                    <button
                      type="button"
                      key={item.id}
                      id={`apps-tab-${item.id}`}
                      role="tab"
                      aria-selected={isActive}
                      aria-controls="apps-panel"
                      tabIndex={isActive ? 0 : -1}
                      onClick={() => setTab(item.id)}
                      className={cn(
                        "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer",
                        isActive
                          ? "bg-background text-foreground shadow-2xs"
                          : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      <span>{item.label}</span>
                      {item.count !== undefined && (
                        <span
                          className={cn(
                            "text-[10px] font-bold tabular-nums rounded-full px-1.5 py-0.2",
                            isActive
                              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                              : "text-muted-foreground/70 bg-muted",
                          )}
                        >
                          {item.count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {hasFilters && (
                <button
                  type="button"
                  className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 cursor-pointer"
                  onClick={resetFilters}
                >
                  Clear filters
                </button>
              )}
              <div className="flex items-center gap-1.5 rounded-xl border border-border/80 bg-background/80 px-2.5 py-1.5 shadow-2xs">
                <SlidersHorizontal className="size-3.5 text-muted-foreground" />
                <Select value={sort} onValueChange={setSort}>
                  <SelectTrigger
                    aria-label="Sort apps"
                    className="h-7 w-[130px] border-0 bg-transparent text-xs shadow-none p-0 focus:ring-0"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="recommended">Recommended</SelectItem>
                    <SelectItem value="name">Name: A–Z</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          <div
            className={cn(
              "grid items-start gap-8",
              tab !== "workspaces" && "lg:grid-cols-[240px_minmax(0,1fr)]",
            )}
          >
            {tab !== "workspaces" && (
              <aside aria-label="App categories" className="space-y-6 lg:sticky lg:top-4">
                {/* Categories Navigation */}
                <div>
                  <h2 className="mb-3 text-[11px] font-bold uppercase tracking-wider text-muted-foreground/90 px-1">
                    Categories
                  </h2>
                  <div className="flex gap-1.5 overflow-x-auto pb-1 lg:flex-col lg:gap-1">
                    {data.categories.map((item) => {
                      const count =
                        item.id === "all"
                          ? filterApps(data.apps, { tab }).length
                          : filterApps(data.apps, {
                              tab,
                              category: item.id,
                            }).length;
                      const isCatActive = category === item.id;
                      return (
                        <button
                          type="button"
                          key={item.id}
                          onClick={() => setCategory(item.id)}
                          aria-pressed={isCatActive}
                          className={cn(
                            "flex shrink-0 items-center justify-between gap-3 rounded-xl px-3.5 py-3 text-left text-[13.5px] font-medium transition-all duration-150 cursor-pointer",
                            isCatActive
                              ? "bg-emerald-500/12 font-semibold text-emerald-800 dark:text-emerald-300 shadow-2xs"
                              : "text-muted-foreground hover:bg-muted/70 hover:text-foreground",
                          )}
                        >
                          <span>{item.label}</span>
                          <span
                            className={cn(
                              "text-xs font-bold tabular-nums rounded-full px-2 py-0.5",
                              isCatActive
                                ? "bg-emerald-500/25 text-emerald-900 dark:text-emerald-200"
                                : "text-muted-foreground/75 bg-muted/70",
                            )}
                          >
                            {count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Info Card */}
                <div className="hidden rounded-2xl border border-border/80 bg-background/70 backdrop-blur-sm p-5 shadow-xs lg:block">
                  <div className="size-9 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-3.5">
                    <ShieldCheck className="size-5" />
                  </div>
                  <h3 className="text-[13px] font-bold text-foreground">
                    Safe & Isolated Workspace
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                    Installed apps only access the specific channels you authorize. Your underlying business records remain fully secured.
                  </p>
                  <button
                    type="button"
                    onClick={() => setHelpOpen(true)}
                    className="mt-3.5 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 hover:text-emerald-700 hover:underline dark:text-emerald-400 cursor-pointer"
                  >
                    Learn more
                    <ArrowRight className="size-3" />
                  </button>
                </div>
              </aside>
            )}

            <div
              id="apps-panel"
              role="tabpanel"
              aria-labelledby={`apps-tab-${tab}`}
              className="min-w-0 space-y-7"
            >
              {tab === "workspaces" ? (
                <section aria-label="Workspaces" className="space-y-4">
                  <div>
                    <h2 className="text-sm font-semibold">Your workspaces</h2>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Workspaces are the core of your business. Apps plug into
                      them; they are not installed from this page.
                    </p>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {data.workspaces.map((workspace) => (
                      <article
                        key={workspace.id}
                        className="flex flex-col rounded-xl border border-border bg-background p-5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <AppIcon
                            icon={workspace.icon}
                            color={workspace.active ? "emerald" : "slate"}
                          />
                          <WorkspaceBadge workspace={workspace} />
                        </div>
                        <h3 className="mt-4 text-sm font-semibold">
                          {workspace.name}
                        </h3>
                        <p className="mt-2 flex-1 text-xs leading-[1.8] text-muted-foreground">
                          {workspace.description}
                        </p>
                        <div className="mt-5 border-t border-border/70 pt-4">
                          {workspace.active ? (
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-8 gap-1.5 rounded-lg text-xs"
                              onClick={() => goTo(workspace.launchUrl)}
                            >
                              Open workspace
                              <ArrowRight className="size-3" />
                            </Button>
                          ) : (
                            <p className="text-[11px] text-muted-foreground">
                              Turned off for your company. Ask your
                              administrator to enable it.
                            </p>
                          )}
                        </div>
                      </article>
                    ))}
                  </div>
                </section>
              ) : (
                <>
                  {showFeatured && featured.length === 2 && (
                    <section aria-label="Featured apps">
                      <div className="mb-3 flex items-center gap-2">
                        <Sparkles className="size-4 text-emerald-600" />
                        <h2 className="text-sm font-semibold">
                          Build your next chapter
                        </h2>
                        <span className="ml-auto text-[11px] text-muted-foreground">
                          Featured apps
                        </span>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2">
                        {featured.map((app, index) => (
                          <button
                            type="button"
                            key={app.id}
                            onClick={() => openDetails(app)}
                            className={cn(
                              "group flex items-center gap-4 rounded-xl border p-5 text-left transition-shadow hover:shadow-sm focus-visible:outline-2 focus-visible:outline-emerald-600",
                              index === 0
                                ? "border-violet-500/15 bg-violet-500/[0.04]"
                                : "border-emerald-500/15 bg-emerald-500/[0.04]",
                            )}
                          >
                            <AppIcon icon={app.icon} color={app.color} />
                            <div className="min-w-0">
                              <p className="text-[10px] font-medium text-muted-foreground">
                                {index === 0
                                  ? "Grow relationships"
                                  : "Connect your channels"}
                              </p>
                              <h3 className="mt-1 text-sm font-semibold">
                                {app.name}
                              </h3>
                              <p className="mt-1 text-xs text-muted-foreground">
                                {app.tagline}
                              </p>
                            </div>
                            <ArrowRight className="ml-auto size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-1" />
                          </button>
                        ))}
                      </div>
                    </section>
                  )}

                  <section aria-label="App results">
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <h2 className="text-sm font-semibold">
                          {category !== "all"
                            ? data.categories.find(
                                (item) => item.id === category,
                              )?.label
                            : tab === "installed"
                              ? "Your apps"
                              : tab === "coming-soon"
                                ? "Coming soon"
                                : "Explore all apps"}
                        </h2>
                        <span
                          className="text-xs text-muted-foreground"
                          aria-live="polite"
                        >
                          {loading ? "Loading…" : `${filtered.length} apps`}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        {hasFilters && (
                          <button
                            type="button"
                            className="text-xs text-muted-foreground hover:text-foreground"
                            onClick={resetFilters}
                          >
                            Clear filters
                          </button>
                        )}
                        <SlidersHorizontal className="size-3.5 text-muted-foreground" />
                        <Select value={sort} onValueChange={setSort}>
                          <SelectTrigger
                            aria-label="Sort apps"
                            className="h-8 w-[145px] border-0 bg-transparent text-xs shadow-none"
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="recommended">
                              Recommended
                            </SelectItem>
                            <SelectItem value="name">Name: A–Z</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    {loading ? (
                      <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
                        {["a", "b", "c", "d", "e", "f"].map((key) => (
                          <CardSkeleton key={key} />
                        ))}
                      </div>
                    ) : filtered.length ? (
                      <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
                        {filtered.map((app) => {
                          return (
                            <article
                              key={app.id}
                              className="group relative flex flex-col justify-between rounded-xl border border-border/80 bg-background/90 backdrop-blur-xs p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-500/40 hover:shadow-md hover:shadow-emerald-950/5 dark:hover:shadow-black/20"
                            >
                              <div>
                                <div className="flex items-start justify-between gap-3">
                                  <div className="transition-transform duration-200 group-hover:scale-105">
                                    <AppIcon icon={app.icon} color={app.color} size="compact" />
                                  </div>
                                  <StatusBadge app={app} />
                                </div>
                                <div className="mt-3 flex-1">
                                  <h3 className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => openDetails(app)}
                                      className="rounded-md text-left text-sm font-bold text-foreground transition-colors hover:text-emerald-600 focus-visible:outline-2 focus-visible:outline-emerald-600 dark:hover:text-emerald-400 cursor-pointer"
                                    >
                                      {app.name}
                                    </button>
                                  </h3>
                                  <p className="mt-0.5 text-[10.5px] font-medium text-muted-foreground/80 flex items-center gap-1.5">
                                    <span>By {app.vendor || BRAND.name}</span>
                                    <span className="text-border">•</span>
                                    <span className="text-emerald-600/90 dark:text-emerald-400/90 font-semibold">{app.kind}</span>
                                  </p>
                                  <p className="mt-2 text-[11.5px] leading-relaxed text-muted-foreground line-clamp-2">
                                    {app.description}
                                  </p>
                                </div>
                              </div>
                              <div className="mt-4 flex items-center justify-between gap-2 border-t border-border/60 pt-3">
                                <button
                                  type="button"
                                  onClick={() => openDetails(app)}
                                  className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors focus-visible:outline-2 focus-visible:outline-emerald-600 cursor-pointer"
                                >
                                  Details
                                  <ChevronRight className="size-3 text-muted-foreground/60 transition-transform group-hover:translate-x-0.5" />
                                </button>
                                <div className="transition-transform duration-150 active:scale-95">
                                  {renderPrimaryAction(app)}
                                </div>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="flex flex-col items-center rounded-xl border border-dashed bg-background px-5 py-16 text-center">
                        <Search className="mb-4 size-7 text-muted-foreground/50" />
                        <h3 className="text-sm font-semibold">No apps found</h3>
                        <p className="mt-2 text-xs text-muted-foreground">
                          {tab === "installed"
                            ? "You have not installed any apps yet. Browse Discover to add one."
                            : "Try another name or choose a different category."}
                        </p>
                        <Button
                          onClick={resetFilters}
                          variant="outline"
                          className="mt-5 h-8 text-xs"
                        >
                          Reset filters
                        </Button>
                      </div>
                    )}
                  </section>
                </>
              )}

              <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5 text-[11px] text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <Puzzle className="size-3.5" />
                  Apps plug into your workspaces. Disabling one keeps its data
                  and connections.
                </span>
                {data.organization?.plan && (
                  <span>Plan: {data.organization.plan}</span>
                )}
              </footer>
            </div>
          </div>
        </section>
      </div>

      <Dialog
        open={Boolean(selected)}
        onOpenChange={(open) => {
          if (!open) closeDetails();
        }}
      >
        <DialogContent className="max-h-[85vh] overflow-y-auto p-0 sm:max-w-2xl">
          {selected && (
            <>
              <DialogHeader className="border-b bg-muted/30 p-6 text-left sm:p-8">
                <div className="mb-4 flex items-center gap-4">
                  <AppIcon icon={selected.icon} color={selected.color} size="large" />
                  <div>
                    <div className="mb-2">
                      <StatusBadge app={selected} />
                    </div>
                    <DialogTitle className="text-2xl">
                      {selected.name}
                    </DialogTitle>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {selected.kind} · By {selected.vendor || BRAND.name}
                    </p>
                  </div>
                </div>
                <DialogDescription className="text-sm leading-6">
                  {selected.description}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-6 px-6 pb-6 sm:px-8 sm:pb-8">
                <div>
                  <h3 className="mb-3 text-sm font-semibold">What’s inside</h3>
                  <ul className="space-y-3">
                    {(selected.features || []).map((feature) => (
                      <li
                        key={feature}
                        className="flex items-center gap-2.5 text-sm text-muted-foreground"
                      >
                        <CheckCheck className="size-4 shrink-0 text-emerald-600" />
                        {feature}
                      </li>
                    ))}
                  </ul>
                </div>

                {(selected.workspaces || []).length > 0 && (
                  <div className="rounded-xl border p-4">
                    <h3 className="text-xs font-semibold">Works with</h3>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {selected.workspaces.map((id) => {
                        const workspace = data.workspaces.find(
                          (item) => item.id === id,
                        );
                        return (
                          <span
                            key={id}
                            className="rounded-md bg-muted px-2.5 py-1 text-xs text-muted-foreground"
                          >
                            {workspace?.name || id}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                )}

                {(selected.missingWorkspaces || []).length > 0 && (
                  <div className="rounded-xl border border-amber-500/25 bg-amber-500/5 p-4">
                    <p className="flex items-center gap-2 text-xs font-semibold">
                      <Lock className="size-4 text-amber-600" />
                      Turn on a workspace first
                    </p>
                    <p className="mt-2 text-xs leading-5 text-muted-foreground">
                      This app needs{" "}
                      {selected.missingWorkspaces
                        .map(
                          (id) =>
                            data.workspaces.find((item) => item.id === id)
                              ?.name || id,
                        )
                        .join(", ")}{" "}
                      before it can run.
                    </p>
                  </div>
                )}

                {(selected.missingApps || []).length > 0 && (
                  <div className="rounded-xl border border-amber-500/25 bg-amber-500/5 p-4">
                    <p className="flex items-center gap-2 text-xs font-semibold">
                      <Puzzle className="size-4 text-amber-600" />
                      Install another app first
                    </p>
                    <p className="mt-2 text-xs leading-5 text-muted-foreground">
                      {selected.missingApps
                        .map(
                          (id) =>
                            data.apps.find((item) => item.id === id)?.name ||
                            id,
                        )
                        .join(", ")}
                    </p>
                  </div>
                )}

                {selected.state === "disabled" && (
                  <div className="rounded-xl border border-slate-500/20 bg-slate-500/5 p-4">
                    <p className="flex items-center gap-2 text-xs font-semibold">
                      <Lock className="size-4 text-slate-500" />
                      This app is turned off
                    </p>
                    <p className="mt-2 text-xs leading-5 text-muted-foreground">
                      Its connection, settings and history are still here.
                      Enable it to start using it again.
                    </p>
                  </div>
                )}

                {selected.state === "coming_soon" && (
                  <div className="rounded-xl border p-4">
                    <p className="flex items-center gap-2 text-xs font-semibold">
                      <Clock className="size-4 text-muted-foreground" />
                      Not available yet
                    </p>
                    <p className="mt-2 text-xs leading-5 text-muted-foreground">
                      This app is being built. It cannot be installed until it
                      is ready.
                    </p>
                  </div>
                )}

                {actionError && (
                  <p
                    role="alert"
                    className="rounded-lg border border-destructive/25 bg-destructive/5 px-3 py-2 text-xs text-destructive"
                  >
                    {actionError}
                  </p>
                )}

                {selected.state === "available" && (
                  <p className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-4 py-3 text-xs leading-5 text-muted-foreground">
                    <span className="font-semibold text-foreground">
                      Installing does not charge you.
                    </span>{" "}
                    It switches the app on for your company. You can disable it
                    at any time without losing data.
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-[11px] text-muted-foreground">
                    {!isLive
                      ? "Live app management is unavailable"
                      : !canManage
                        ? "Only an administrator can change apps"
                        : "Changes apply to your whole company"}
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    {selectedAction &&
                      (selected.state === "installed" ||
                        selected.state === "setup") &&
                      isLive &&
                      canManage && (
                        <Button
                          variant="outline"
                          className="gap-2 text-destructive hover:text-destructive"
                          onClick={() => {
                            setConfirmDisable(selected);
                            closeDetails();
                          }}
                          disabled={Boolean(busy)}
                        >
                          Disable app
                        </Button>
                      )}

                    {selectedAction?.kind === "open" ||
                    selectedAction?.kind === "setup" ? (
                      <Button
                        className="gap-2 bg-emerald-600 text-white hover:bg-emerald-700"
                        disabled={Boolean(busy)}
                        onClick={() =>
                          goTo(
                            selectedAction.kind === "open"
                              ? selected.launchUrl
                              : selected.manageUrl,
                          )
                        }
                      >
                        <ExternalLink className="size-4" />
                        {selectedAction.label}
                      </Button>
                    ) : selectedAction?.kind === "install" ||
                      selectedAction?.kind === "enable" ? (
                      <Button
                        className="gap-2 bg-emerald-600 text-white hover:bg-emerald-700"
                        disabled={!isLive || !canManage || Boolean(busy)}
                        onClick={() => runAction(selected, selectedAction.kind)}
                      >
                        {busyFor(selected.id, selectedAction.kind) ? (
                          <Loader2 className="size-4 animate-spin" />
                        ) : selectedAction.kind === "install" ? (
                          <ArrowDownToLine className="size-4" />
                        ) : (
                          <RotateCw className="size-4" />
                        )}
                        {selectedAction.label}
                      </Button>
                    ) : (
                      <Button disabled className="gap-2">
                        {selectedAction?.label || "Unavailable"}
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={Boolean(confirmDisable)}
        onOpenChange={(open) => {
          if (!open) setConfirmDisable(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Disable {confirmDisable?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              The app stops running for your team. Your connection, settings,
              records and history stay exactly where they are, and you can
              enable it again at any time.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={Boolean(busy)}>
              Keep it on
            </AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={Boolean(busy)}
              onClick={(event) => {
                event.preventDefault();
                if (confirmDisable) runAction(confirmDisable, "disable");
              }}
            >
              {busyFor(confirmDisable?.id, "disable") ? (
                <Loader2 className="mr-2 size-4 animate-spin" />
              ) : null}
              Disable app
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={helpOpen} onOpenChange={setHelpOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>One home for all your apps</DialogTitle>
            <DialogDescription>
              Workspaces are the core of your business. Apps plug into them.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-5 py-3">
            {[
              {
                icon: LayoutGrid,
                title: "Discover",
                text: "Browse apps and connected services by category or search by name.",
              },
              {
                icon: ArrowDownToLine,
                title: "Install",
                text: "Installing switches the app on for your company. There is no charge and nothing is replaced.",
              },
              {
                icon: Globe,
                title: "Connect",
                text: "Open the app's own settings to add credentials. They are stored securely there, never on this page.",
              },
              {
                icon: Check,
                title: "Disable safely",
                text: "Turning an app off pauses it. Your connection, settings, records and history are kept.",
              },
            ].map(({ icon: Icon, title, text }) => (
              <div key={title} className="flex gap-3">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600">
                  <Icon className="size-4" />
                </div>
                <div>
                  <h3 className="text-sm font-medium">{title}</h3>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
                    {text}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
