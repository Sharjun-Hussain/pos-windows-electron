"use client";

import {
  Boxes,
  Check,
  ChevronDown,
  Coins,
  Lock,
  LogOut,
  Maximize,
  Minimize,
  Minus,
  Moon,
  Plus,
  Receipt,
  Settings,
  ShieldCheck,
  Sun,
  Target,
  UserRound,
  Users,
} from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { BRAND } from "@/config/brand";
import { useFullscreen } from "@/hooks/use-fullscreen";
import { useThemeTransition } from "@/hooks/use-theme-transition";
import { useTranslation } from "@/hooks/useTranslation";
import { handleAppLogout } from "@/lib/authUtils";
import { canOpen } from "@/lib/planAccess";
import { canOpenAdmin } from "@/lib/platform";
import { checkSuiteAccess } from "@/lib/suiteAccess";
import { getActiveSuiteId, navigateToSuite } from "@/lib/suiteUrls";
import { cn, getImageUrl } from "@/lib/utils";
import { useSettingsStore } from "@/store/useSettingsStore";
import css from "./workspace-menu.module.css";

const SUITES = [
  {
    id: "erp",
    name: "ERP",
    about: "Sales, stock",
    path: "/",
    icon: Boxes,
    move: css.boxes,
    color: "bg-[#6a2ff0] text-white",
  },
  {
    id: "accounting",
    name: "Accounts",
    about: "Books",
    path: "/accounting/dashboard",
    icon: Coins,
    move: css.coins,
    color: "bg-[#1ec98b] text-[#150e33]",
  },
  {
    id: "crm",
    name: "CRM",
    about: "Customers",
    path: "/crm/deals",
    settings: "/crm/settings",
    icon: Target,
    move: css.target,
    color: "bg-[#ff5fa8] text-[#150e33]",
  },
  {
    id: "hrm",
    name: "HR",
    about: "Staff, payroll",
    path: "/hrm/dashboard",
    settings: "/hrm/settings",
    icon: Users,
    move: css.users,
    color: "bg-[#ffd640] text-[#150e33]",
  },
];
const ADMIN = {
  id: "admin",
  name: "Admin",
  color: "bg-[#150e33] text-white dark:bg-white dark:text-[#150e33]",
};

const initialsOf = (name) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join("") || "U";

function usePlace() {
  const pathname = usePathname();
  const [host, setHost] = useState("");
  useEffect(() => setHost(window.location.host), []);
  if (pathname.startsWith("/admin")) return ADMIN;
  const id = getActiveSuiteId(pathname, host);
  return SUITES.find((suite) => suite.id === id) || SUITES[0];
}

/** The person's picture, or the first letters of the name. */
export function AccountFace({ className }) {
  const { data: session } = useSession();
  return (
    <Avatar className={className}>
      <AvatarImage src={getImageUrl(session?.user?.image)} alt="" />
      <AvatarFallback className="bg-[#6a2ff0] font-medium text-white">
        {initialsOf(session?.user?.name || "User")}
      </AvatarFallback>
    </Avatar>
  );
}

function Icon({ as: Shape, move, className }) {
  return (
    <span
      className={cn(
        css.icon,
        move,
        "flex size-9 shrink-0 items-center justify-center rounded-xl",
        className,
      )}
    >
      <Shape className="size-[18px] text-current" aria-hidden="true" />
    </span>
  );
}

function LinkItem({ icon, move, label, order, danger, onClick }) {
  return (
    <DropdownMenuItem
      onClick={onClick}
      style={{ "--i": order }}
      className={cn(
        css.item,
        css.in,
        "cursor-pointer gap-3 rounded-xl px-2 py-1.5 text-sm",
        danger
          ? "text-red-700 focus:bg-red-50 focus:text-red-700 dark:text-red-300 dark:focus:bg-red-500/15 dark:focus:text-red-300"
          : "text-foreground focus:bg-muted focus:text-foreground",
      )}
    >
      <Icon
        as={icon}
        move={move}
        className={
          danger
            ? "bg-red-100 dark:bg-red-500/15"
            : "bg-[#6a2ff0]/10 text-[#6a2ff0] dark:bg-[#a47bff]/15 dark:text-[#c3a6ff]"
        }
      />
      {label}
    </DropdownMenuItem>
  );
}

// The menu stays open while these are changed.
const stay = (event) => event.preventDefault();
const BOX =
  "cursor-pointer justify-center rounded-lg text-[13px] text-foreground focus:bg-muted focus:text-foreground";

/** Dark mode, full screen and page size. */
function ScreenControls() {
  const { resolvedTheme, toggleTheme } = useThemeTransition();
  const { isFullscreen, toggleFullscreen } = useFullscreen();
  const zoom = useSettingsStore((state) => state.global.zoomLevel) || 1;
  const setGlobalSettings = useSettingsStore(
    (state) => state.setGlobalSettings,
  );
  const setZoom = (value) =>
    setGlobalSettings({
      zoomLevel: Number(Math.min(2, Math.max(0.5, value)).toFixed(1)),
    });
  const dark = resolvedTheme === "dark";

  return (
    <div className={cn(css.in, "p-2.5")} style={{ "--i": 9 }}>
      <div className="grid grid-cols-2 gap-2">
        <DropdownMenuItem
          onSelect={stay}
          onClick={toggleTheme}
          className={cn(css.item, BOX, "gap-2 border border-border py-2")}
        >
          <span className={cn(css.icon, css.gear)}>
            {dark ? (
              <Sun className="size-4 text-current" />
            ) : (
              <Moon className="size-4 text-current" />
            )}
          </span>
          {dark ? "Light mode" : "Dark mode"}
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={stay}
          onClick={toggleFullscreen}
          className={cn(css.item, BOX, "gap-2 border border-border py-2")}
        >
          <span className={css.icon}>
            {isFullscreen ? (
              <Minimize className="size-4 text-current" />
            ) : (
              <Maximize className="size-4 text-current" />
            )}
          </span>
          {isFullscreen ? "Exit full screen" : "Full screen"}
        </DropdownMenuItem>
      </div>
      <div className="mt-2 flex items-center rounded-lg border border-border p-1 pl-3">
        <span className="flex-1 text-[13px] text-foreground">Page size</span>
        <DropdownMenuItem
          onSelect={stay}
          onClick={() => setZoom(zoom - 0.1)}
          disabled={zoom <= 0.5}
          aria-label="Smaller"
          className={cn(BOX, "size-8 p-0")}
        >
          <Minus className="size-4 text-current" />
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={stay}
          onClick={() => setZoom(1)}
          aria-label={`Page size ${Math.round(zoom * 100)}%, set back to 100%`}
          title="Back to 100%"
          className={cn(BOX, "h-8 w-14 p-0 tabular-nums")}
        >
          {Math.round(zoom * 100)}%
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={stay}
          onClick={() => setZoom(zoom + 0.1)}
          disabled={zoom >= 2}
          aria-label="Bigger"
          className={cn(BOX, "size-8 p-0")}
        >
          <Plus className="size-4 text-current" />
        </DropdownMenuItem>
      </div>
    </div>
  );
}

/** What opens: who you are, the workspaces, your account. Goes inside a DropdownMenu. */
export function AccountMenuContent({ branch, ...position }) {
  const router = useRouter();
  const { t } = useTranslation();
  const { data: session } = useSession();
  const { business, capabilities } = useAppSettings();
  const place = usePlace();
  const user = session?.user;
  const shop = user?.organization?.name || business?.name || BRAND.companyName;
  const go = (path, suite = "erp") => navigateToSuite(path, router, { suite });

  const openSuite = (suite, open) => {
    if (!open) return go(`/subscription?upgrade=${suite.id}`);
    if (suite.id === place.id) return;
    // A CRM without deals starts on contacts.
    go(
      canOpen(capabilities, suite.path) ? suite.path : `/${suite.id}/contacts`,
      suite.id,
    );
  };

  return (
    <DropdownMenuContent
      align="end"
      sideOffset={8}
      collisionPadding={12}
      className="w-[min(340px,calc(100vw-24px))] rounded-2xl p-0"
      {...position}
    >
      <div className={css.head}>
        {["#6a2ff0", "#ef2fb8", "#ff8a1a"].map((color, i) => (
          <span
            key={color}
            aria-hidden="true"
            className={css.slat}
            style={{ "--slat": color, "--i": i }}
          />
        ))}
        <div className="relative flex items-center gap-3.5 p-4">
          <AccountFace className="size-12 text-base ring-2 ring-white/25" />
          <div className="min-w-0 flex-1 text-white">
            <p className="truncate text-base font-semibold leading-6">
              {user?.name || "User"}
            </p>
            <p className="truncate text-[13px] leading-5 text-[#cbc6df]">
              {user?.email}
            </p>
            <p className="truncate text-[13px] leading-5 text-[#ffd640]">
              {[shop, branch || user?.roles?.[0]?.name]
                .filter(Boolean)
                .join(", ")}
            </p>
          </div>
        </div>
      </div>
      <div className={css.line} />

      <div className="p-2.5">
        <p className="px-1.5 pb-2 pt-1 text-[13px] text-muted-foreground">
          Your workspaces
        </p>
        <div className="grid grid-cols-2 gap-2">
          {SUITES.map((suite, i) => {
            const here = suite.id === place.id;
            const open = checkSuiteAccess(
              suite.id,
              business,
              session,
              capabilities,
            ).hasAccess;
            return (
              <DropdownMenuItem
                key={suite.id}
                onClick={() => openSuite(suite, open)}
                aria-current={here ? "page" : undefined}
                style={{ "--i": i + 1 }}
                className={cn(
                  css.item,
                  css.in,
                  "relative cursor-pointer gap-2.5 rounded-xl border p-2.5 transition-colors",
                  here
                    ? "border-[#6a2ff0] bg-[#6a2ff0]/[0.07] focus:bg-[#6a2ff0]/[0.12] dark:border-[#a47bff] dark:bg-[#a47bff]/10 dark:focus:bg-[#a47bff]/20"
                    : "border-border focus:bg-muted",
                )}
              >
                <Icon
                  as={open ? suite.icon : Lock}
                  move={open ? suite.move : css.lock}
                  className={open ? suite.color : "bg-muted text-foreground/70"}
                />
                <span className="min-w-0 leading-tight">
                  <span className="block text-sm font-medium text-foreground">
                    {suite.name}
                  </span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    {open ? suite.about : "Add to plan"}
                  </span>
                </span>
                {here && (
                  <span className="absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full bg-[#6a2ff0] dark:bg-[#a47bff]">
                    <Check
                      className="size-3 text-white dark:text-[#130c2e]"
                      strokeWidth={3}
                      aria-hidden="true"
                    />
                  </span>
                )}
              </DropdownMenuItem>
            );
          })}
        </div>
        {canOpenAdmin(session) && (
          <div className="mt-2">
            <LinkItem
              order={5}
              icon={ShieldCheck}
              move={css.shield}
              label="Admin dashboard"
              onClick={() => go("/admin")}
            />
          </div>
        )}
      </div>

      <DropdownMenuSeparator className="m-0" />
      <div className="p-2.5">
        <LinkItem
          order={6}
          icon={UserRound}
          move={css.person}
          label={t("sidebar.profile")}
          onClick={() => go("/profile")}
        />
        <LinkItem
          order={7}
          icon={Receipt}
          move={css.bill}
          label="Plan and bills"
          onClick={() => go("/subscription")}
        />
        <LinkItem
          order={8}
          icon={Settings}
          move={css.gear}
          label={place.settings ? `${place.name} settings` : "Settings"}
          onClick={() =>
            place.settings ? go(place.settings, place.id) : go("/settings")
          }
        />
      </div>
      <DropdownMenuSeparator className="m-0" />
      <ScreenControls />
      <DropdownMenuSeparator className="m-0" />
      <div className="p-2.5">
        <LinkItem
          order={10}
          icon={LogOut}
          move={css.door}
          label={t("sidebar.logout")}
          danger
          onClick={() => handleAppLogout(session)}
        />
      </div>
    </DropdownMenuContent>
  );
}

/** The button in the top bar of every workspace. */
export function UserWorkspaceMenu({ className, id }) {
  const { data: session } = useSession();
  const place = usePlace();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          id={id}
          type="button"
          aria-label="Your account and workspaces"
          className={cn(
            "group flex cursor-pointer items-center gap-2 rounded-full border border-border bg-card py-1 pl-1 pr-2.5 outline-none transition-colors hover:border-[#6a2ff0]/50 focus-visible:ring-2 focus-visible:ring-[#6a2ff0] data-[state=open]:border-[#6a2ff0] dark:hover:border-[#a47bff]/60 dark:data-[state=open]:border-[#a47bff]",
            className,
          )}
        >
          <AccountFace className="size-8 text-xs transition-transform duration-300 group-hover:scale-105" />
          <span className="hidden max-w-[120px] flex-col text-left leading-tight sm:flex">
            <span className="truncate text-[13px] font-medium text-foreground">
              {session?.user?.name || "User"}
            </span>
            <span className="text-xs text-muted-foreground">{place.name}</span>
          </span>
          <ChevronDown
            aria-hidden="true"
            className="size-4 text-muted-foreground transition-transform duration-300 group-data-[state=open]:rotate-180"
          />
        </button>
      </DropdownMenuTrigger>
      <AccountMenuContent />
    </DropdownMenu>
  );
}
