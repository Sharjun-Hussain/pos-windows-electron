"use client";
import {
  Briefcase,
  CalendarCheck,
  CalendarDays,
  ChevronsLeft,
  ChevronsRight,
  ClipboardList,
  Contact,
  FileText,
  GraduationCap,
  History,
  LayoutDashboard,
  Search,
  Settings,
  Star,
  Target,
  Wallet,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { useEffect, useMemo, useState } from "react";
import useSWR from "swr";
import { useHrmLayout } from "@/app/hrm/HrmLayoutContext";
import { cn } from "@/lib/utils";

const NAV = [
  { section: "MY SPACE" },
  { name: "Home", path: "/hrm/dashboard", icon: LayoutDashboard },
  {
    name: "My Attendance",
    path: "/hrm/attendance?scope=me",
    icon: CalendarCheck,
  },
  { name: "My Leave", path: "/hrm/leave?scope=me", icon: CalendarDays },
  { name: "My Payslips", path: "/hrm/payroll?scope=me", icon: Wallet },
  { name: "My Expenses", path: "/hrm/expenses?scope=me", icon: ClipboardList },
  { section: "TEAM" },
  { name: "Directory", path: "/hrm/employees", icon: Contact },
  {
    name: "Team Attendance",
    path: "/hrm/attendance?scope=team",
    icon: CalendarCheck,
  },
  {
    name: "Approvals",
    path: "/hrm/leave?scope=approvals",
    icon: CalendarDays,
    badge: "approvals",
  },
  { section: "HR ADMIN" },
  { name: "Attendance", path: "/hrm/attendance", icon: CalendarCheck },
  { name: "Leave & Holidays", path: "/hrm/leave", icon: CalendarDays },
  { name: "Payroll (LK)", path: "/hrm/payroll", icon: Wallet },
  { name: "Recruitment", path: "/hrm/recruitment", icon: Briefcase },
  { name: "Performance", path: "/hrm/performance", icon: Target },
  { name: "Learning", path: "/hrm/training", icon: GraduationCap },
  { name: "Assets", path: "/hrm/assets", icon: FileText },
  { name: "Documents", path: "/hrm/documents", icon: FileText },
  { name: "Reports", path: "/hrm/reports", icon: ClipboardList },
  { name: "Settings", path: "/hrm/settings", icon: Settings },
];

const ALL_ITEMS = NAV.filter((n) => n.path);
const PATH_LABEL = Object.fromEntries(ALL_ITEMS.map((n) => [n.path, n.name]));

const api = async (url, token) => {
  const r = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  const j = await r.json().catch(() => ({}));
  return j?.data ?? j;
};

function initials(name) {
  const p = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!p.length) return "?";
  if (p.length === 1) return p[0].slice(0, 2).toUpperCase();
  return (p[0][0] + p[p.length - 1][0]).toUpperCase();
}

function NavBody({ onNavigate, collapsedView }) {
  const pathname = usePathname();
  const { data: session } = useSession();
  const { favorites, toggleFavorite, recents, pushRecent } = useHrmLayout();
  const [q, setQ] = useState("");
  const [openSections, setOpenSections] = useState([
    "MY SPACE",
    "TEAM",
    "HR ADMIN",
  ]);
  const base =
    process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:5000/api/v1";
  const token = session?.accessToken;

  const { data: leaves } = useSWR(
    token ? [`${base}/hrm/leaves`, token] : null,
    ([u, t]) => api(u, t),
  );
  const pending = Array.isArray(leaves)
    ? leaves.filter((l) => String(l?.status).toLowerCase() === "pending").length
    : 0;

  const fullPath =
    typeof window !== "undefined"
      ? pathname + window.location.search
      : pathname;
  // biome-ignore lint/correctness/useExhaustiveDependencies: track-on-navigate only
  useEffect(() => {
    const label = PATH_LABEL[fullPath] || PATH_LABEL[pathname];
    if (label && fullPath.startsWith("/hrm/")) pushRecent(fullPath, label);
  }, [fullPath]);

  const toggleSection = (s) =>
    setOpenSections((p) =>
      p.includes(s) ? p.filter((x) => x !== s) : [...p, s],
    );

  const filtered = useMemo(() => {
    if (!q.trim()) return NAV;
    const needle = q.toLowerCase();
    return NAV.filter(
      (n) => n.section || n.name.toLowerCase().includes(needle),
    );
  }, [q]);

  const favItems = ALL_ITEMS.filter((n) => favorites.includes(n.path));
  const recentItems = recents
    .filter((r) => PATH_LABEL[r.path] || r.label)
    .slice(0, 4);

  const row = (item, opts = {}) => {
    const active =
      pathname === item.path.split("?")[0] &&
      (item.path === fullPath ||
        !item.path.includes("?") ||
        fullPath === item.path);
    const isActive =
      fullPath === item.path ||
      (!item.path.includes("?") && pathname === item.path);
    void active;
    const fav = favorites.includes(item.path);
    return (
      <div key={item.path + item.name} className="group/row relative">
        <Link
          href={item.path}
          title={collapsedView ? item.name : undefined}
          onClick={onNavigate}
          className={cn(
            "flex items-center gap-2.5 px-2.5 h-9 rounded-xl text-[12.5px] transition-all",
            isActive
              ? "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-900 dark:text-emerald-100 font-semibold border border-emerald-100 dark:border-emerald-500/20"
              : "text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60",
            collapsedView && "justify-center px-0",
          )}
        >
          <item.icon
            className={cn(
              "w-4 h-4 shrink-0",
              isActive
                ? "text-emerald-600 dark:text-emerald-300"
                : "text-slate-400",
            )}
            strokeWidth={1.8}
          />
          {!collapsedView && <span className="truncate">{item.name}</span>}
          {!collapsedView && item.badge === "approvals" && pending > 0 && (
            <span className="ml-auto min-w-5 h-5 px-1.5 rounded-full bg-amber-500 text-white text-[10px] font-extrabold flex items-center justify-center">
              {pending}
            </span>
          )}
          {!collapsedView && opts.star !== false && (
            <button
              type="button"
              title={fav ? "Unpin" : "Pin to favorites"}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                toggleFavorite(item.path);
              }}
              className={cn(
                "ml-auto opacity-0 group-hover/row:opacity-100 transition-opacity p-1 rounded-md hover:bg-slate-200 dark:hover:bg-slate-700",
                fav && "opacity-100",
                item.badge === "approvals" && pending > 0 && !fav && "ml-1",
                item.badge === "approvals" &&
                  pending > 0 &&
                  "hidden group-hover/row:block",
              )}
            >
              <Star
                className={cn(
                  "w-3.5 h-3.5",
                  fav ? "fill-amber-400 text-amber-400" : "text-slate-400",
                )}
              />
            </button>
          )}
        </Link>
      </div>
    );
  };

  if (collapsedView) {
    return (
      <div className="flex flex-col gap-1">
        {ALL_ITEMS.filter((n) =>
          [
            "/hrm/dashboard",
            "/hrm/attendance",
            "/hrm/leave",
            "/hrm/payroll",
            "/hrm/employees",
          ].includes(n.path),
        ).map((n) => row(n, { star: false }))}
      </div>
    );
  }

  return (
    <>
      <label className="flex items-center gap-2 h-8 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-[12px] mb-1">
        <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Filter menu…  ( ⌘K soon )"
          className="bg-transparent outline-none w-full placeholder:text-slate-400"
        />
        {q && (
          <button type="button" onClick={() => setQ("")} aria-label="Clear">
            <X className="w-3.5 h-3.5 text-slate-400" />
          </button>
        )}
      </label>

      {favItems.length > 0 && !q && (
        <>
          <p className="px-2.5 pt-2 pb-1 text-[10px] font-extrabold tracking-[0.08em] text-slate-400 flex items-center gap-1">
            <Star className="w-3 h-3 fill-amber-400 text-amber-400" /> FAVORITES
          </p>
          <div className="space-y-px">{favItems.map((n) => row(n))}</div>
        </>
      )}
      {recentItems.length > 0 && !q && (
        <>
          <p className="px-2.5 pt-2 pb-1 text-[10px] font-extrabold tracking-[0.08em] text-slate-400 flex items-center gap-1">
            <History className="w-3 h-3" /> RECENT
          </p>
          <div className="space-y-px">
            {recentItems.map((r) => (
              <Link
                key={r.path}
                href={r.path}
                onClick={onNavigate}
                className="flex items-center gap-2.5 px-2.5 h-8 rounded-xl text-[12px] text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60 truncate"
              >
                <History className="w-3.5 h-3.5 shrink-0" />
                {r.label}
              </Link>
            ))}
          </div>
        </>
      )}

      {/* grouped render: sections with their items */}
      {["MY SPACE", "TEAM", "HR ADMIN"].map((sec) => {
        const items = filtered.filter(
          (n) => !n.section && sectionOf(n.path) === sec,
        );
        if (q.trim() && items.length === 0) return null;
        if (!q.trim() && !openSections.includes(sec)) {
          return (
            <button
              key={sec}
              type="button"
              onClick={() => toggleSection(sec)}
              className="w-full flex items-center px-2.5 pt-2.5 pb-1 text-[10px] font-extrabold tracking-[0.08em] text-slate-400 hover:text-slate-600"
            >
              {sec}
              <span className="ml-auto -rotate-90">▾</span>
            </button>
          );
        }
        return (
          <div key={sec}>
            {!q.trim() && (
              <button
                type="button"
                onClick={() => toggleSection(sec)}
                className="w-full flex items-center px-2.5 pt-2.5 pb-1 text-[10px] font-extrabold tracking-[0.08em] text-slate-400 hover:text-slate-600 transition-colors"
              >
                {sec}
                <span className="ml-auto">▾</span>
              </button>
            )}
            {q.trim() && items.length > 0 && (
              <p className="px-2.5 pt-2 pb-1 text-[10px] font-extrabold tracking-[0.08em] text-slate-400">
                {sec}
              </p>
            )}
            <div className="space-y-px">{items.map((n) => row(n))}</div>
          </div>
        );
      })}
    </>
  );
}

const sectionOf = (path) => {
  if (
    [
      "/hrm/dashboard",
      "/hrm/attendance?scope=me",
      "/hrm/leave?scope=me",
      "/hrm/payroll?scope=me",
      "/hrm/expenses?scope=me",
    ].includes(path)
  )
    return "MY SPACE";
  if (
    [
      "/hrm/employees",
      "/hrm/attendance?scope=team",
      "/hrm/leave?scope=approvals",
    ].includes(path)
  )
    return "TEAM";
  return "HR ADMIN";
};

export function HrmSidebar() {
  const pathname = usePathname();
  void pathname;
  const { data: session } = useSession();
  const { collapsed, setCollapsed, mobileOpen, setMobileOpen } = useHrmLayout();
  const name = session?.user?.name || session?.user?.email || "Team member";
  const email = session?.user?.email || "";

  const profile = (
    <div className="p-3">
      <div
        className={cn(
          "relative overflow-hidden bg-gradient-to-br from-emerald-600 via-teal-600 to-cyan-700 text-white",
          collapsed ? "rounded-xl p-2 flex justify-center" : "rounded-2xl p-3",
        )}
      >
        <div className="absolute -right-8 -top-8 w-28 h-28 rounded-full bg-white/10" />
        <div
          className={cn(
            "relative flex items-center",
            collapsed ? "" : "gap-2.5",
          )}
        >
          <span
            title={name}
            className="w-10 h-10 rounded-xl bg-white text-emerald-700 font-extrabold flex items-center justify-center text-[13px] shadow shrink-0"
          >
            {session?.user?.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              // biome-ignore lint/performance/noImgElement: tiny external avatar, next/image overkill
              <img
                src={session.user.image}
                alt={name}
                className="w-full h-full object-cover rounded-xl"
              />
            ) : (
              initials(name)
            )}
          </span>
          {!collapsed && (
            <div className="min-w-0">
              <p className="text-[13px] font-bold truncate">{name}</p>
              <p className="text-[11px] text-white/80 truncate">
                {email || "Welcome back"}
              </p>
              <Link
                href="/hrm/employees?scope=me"
                className="inline-block mt-1 text-[10.5px] font-semibold bg-white/15 hover:bg-white/25 rounded-full px-2 py-0.5 transition-colors"
              >
                View profile
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop */}
      <aside
        className={cn(
          "shrink-0 h-screen sticky top-0 hidden lg:flex flex-col bg-white dark:bg-[#101223] border-r border-slate-200/80 dark:border-slate-800 transition-all duration-200",
          collapsed ? "w-16" : "w-60",
        )}
      >
        {profile}
        <nav className="flex-1 overflow-y-auto px-2.5 pb-2 custom-scrollbar">
          <NavBody collapsedView={collapsed} onNavigate={undefined} />
        </nav>
        <div className="p-2.5 border-t border-slate-100 dark:border-slate-800 flex flex-col gap-2">
          {!collapsed && (
            <div className="rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-100 dark:border-amber-500/20 p-2.5 text-[11.5px] text-amber-900 dark:text-amber-200">
              <span className="font-bold">Poya week?</span> Plan leave early.
            </div>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="flex items-center justify-center gap-1.5 h-8 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-emerald-600 hover:border-emerald-300 text-[11.5px] font-bold transition-colors"
          >
            {collapsed ? (
              <ChevronsRight className="w-4 h-4" />
            ) : (
              <>
                <ChevronsLeft className="w-4 h-4" /> Collapse
              </>
            )}
          </button>
        </div>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <>
          <button
            type="button"
            aria-label="Close menu"
            className="fixed inset-0 z-50 bg-black/40 lg:hidden cursor-default"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="fixed left-0 top-0 bottom-0 z-50 w-[280px] lg:hidden flex flex-col bg-white dark:bg-[#101223] shadow-2xl">
            <div className="flex items-center justify-between px-3 pt-3">
              <span className="text-[13px] font-extrabold text-slate-800 dark:text-white">
                HRM Menu
              </span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close menu"
                className="w-8 h-8 rounded-xl border flex items-center justify-center text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="px-0">{profile}</div>
            <nav className="flex-1 overflow-y-auto px-2.5 pb-3">
              <NavBody onNavigate={() => setMobileOpen(false)} />
            </nav>
          </aside>
        </>
      )}
    </>
  );
}
