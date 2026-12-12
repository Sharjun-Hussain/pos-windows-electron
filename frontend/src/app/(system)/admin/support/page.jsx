"use client";
import { pageTitle } from "@/config/brand";

import {
  Building2,
  ExternalLink,
  ImagePlus,
  Inbox,
  Info,
  LifeBuoy,
  Loader2,
  Moon,
  PanelLeft,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  Sun,
  UserCheck,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { useThemeTransition } from "@/hooks/use-theme-transition";
import {
  getSupportTicket,
  hasSupportConsoleAccess,
  isSupportStaffViewer,
  listAllSupportTickets,
  replySupportTicket,
  SUPPORT_TICKET_CATEGORIES,
  SUPPORT_TICKET_PRIORITIES,
  SUPPORT_TICKET_STATUSES,
  supportFileUrl,
  updateSupportTicket,
} from "@/lib/support-tickets";
import { cn } from "@/lib/utils";

const MAX_FILES = 5;
const MAX_MB = 5;

const STAFF_STATUSES = [
  "open",
  "in_progress",
  "waiting_customer",
  "resolved",
  "closed",
];

function StatusBadge({ status }) {
  const s = SUPPORT_TICKET_STATUSES[status] || SUPPORT_TICKET_STATUSES.open;
  return (
    <span
      className={cn(
        "rounded-md border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide",
        s.className,
      )}
    >
      {s.label}
    </span>
  );
}

const PRIORITY_STYLES = {
  urgent: "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20",
  high: "bg-orange-500/10 text-orange-600 dark:text-orange-400 border-orange-500/20",
  medium: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20",
  low: "bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20",
};

function PriorityBadge({ priority }) {
  if (!priority) return null;
  const pKey = (priority || "").toLowerCase();
  const style = PRIORITY_STYLES[pKey] || PRIORITY_STYLES.medium;
  const label =
    SUPPORT_TICKET_PRIORITIES.find((p) => p.id === pKey)?.label || priority;

  return (
    <span
      className={cn(
        "rounded-md border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide",
        style,
      )}
    >
      {label}
    </span>
  );
}

function Attachments({ items }) {
  if (!items?.length) return null;
  return (
    <div className="mt-1.5 flex flex-wrap gap-1.5">
      {items.map((a) => {
        const url = supportFileUrl(a.url);
        const isImg =
          (a.type || "").startsWith("image/") ||
          /\.(png|jpe?g|webp|gif)$/i.test(a.name || "");
        return (
          <a
            key={a.url || a.name}
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            title={a.name}
            className="block"
          >
            {isImg ? (
              // eslint-disable-next-line @next/next/no-img-element
              // biome-ignore lint/performance/noImgElement: user-uploaded backend files can't use next/image
              <img
                src={url}
                alt={a.name || "screenshot"}
                className="h-16 w-16 rounded-lg border border-border/60 object-cover hover:opacity-90"
                loading="lazy"
              />
            ) : (
              <span className="flex h-16 max-w-[140px] items-center rounded-lg border border-border/60 bg-muted px-2 text-[11px] font-semibold text-muted-foreground">
                <span className="truncate">{a.name || "file"}</span>
              </span>
            )}
          </a>
        );
      })}
    </div>
  );
}

export default function AdminSupportPage({ mode = "staff" }) {
  const { data: session, status } = useSession();
  const router = useRouter();
  const { resolvedTheme, toggleTheme } = useThemeTransition();
  // "staff"  = inside ERP: master org or Super Admin (existing /admin/support).
  // "console" = support.inzeedo.lk: only "Support Admin" / Super Admin roles.
  const isStaff =
    mode === "console"
      ? hasSupportConsoleAccess(session)
      : isSupportStaffViewer(session);

  const [tickets, setTickets] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [active, setActive] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [sending, setSending] = useState(false);
  const [reply, setReply] = useState("");
  const [replyFiles, setReplyFiles] = useState([]);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("open");
  const [orgFilter, setOrgFilter] = useState("all");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [detailsOpen, setDetailsOpen] = useState(false);

  const scrollRef = useRef(null);
  const myId = session?.user?.id;

  const fetchList = useCallback(
    async (silent) => {
      if (!isStaff) return;
      if (silent) setRefreshing(true);
      else setLoading(true);
      try {
        // Fetch everything (server caps at 200) so metric counts stay correct;
        // status/org/search filter client-side below.
        const data = await listAllSupportTickets(session);
        setTickets(data);
      } catch (err) {
        if (!silent)
          toast.error(err?.response?.data?.message || "Failed to load tickets");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [isStaff, session],
  );

  const fetchActive = useCallback(
    async (id) => {
      if (!isStaff || !id) return;
      try {
        const data = await getSupportTicket(session, id);
        setActive(data);
      } catch {
        toast.error("Couldn't open ticket");
      }
    },
    [isStaff, session],
  );

  useEffect(() => {
    document.title = pageTitle("Support Inbox");
  }, []);

  useEffect(() => {
    if (status === "authenticated" && isStaff) fetchList(false);
  }, [status, isStaff, fetchList]);

  useEffect(() => {
    if (!isStaff) return;
    const t = setInterval(() => fetchList(true), 20000);
    return () => clearInterval(t);
  }, [isStaff, fetchList]);

  useEffect(() => {
    if (!activeId || !isStaff) return;
    const t = setInterval(() => fetchActive(activeId), 10000);
    return () => clearInterval(t);
  }, [activeId, isStaff, fetchActive]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: scroll down when active ticket or message count changes
  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [active?.messages?.length, activeId]);

  const orgs = useMemo(() => {
    const map = new Map();
    for (const t of tickets) {
      if (t.organization?.id)
        map.set(t.organization.id, t.organization.name || "Unknown org");
    }
    return [...map.entries()].map(([id, name]) => ({ id, name }));
  }, [tickets]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tickets.filter((t) => {
      if (statusFilter !== "all" && t.status !== statusFilter) return false;
      if (
        orgFilter !== "all" &&
        t.organization_id !== orgFilter &&
        t.organization?.id !== orgFilter
      )
        return false;
      if (!q) return true;
      return (
        (t.ticket_no || "").toLowerCase().includes(q) ||
        (t.title || "").toLowerCase().includes(q) ||
        (t.organization?.name || "").toLowerCase().includes(q) ||
        (t.creator?.name || "").toLowerCase().includes(q)
      );
    });
  }, [tickets, search, orgFilter, statusFilter]);

  const counts = useMemo(() => {
    const c = {
      open: 0,
      in_progress: 0,
      waiting_customer: 0,
      resolved: 0,
      closed: 0,
    };
    for (const t of tickets) {
      if (c[t.status] !== undefined) c[t.status] += 1;
    }
    return c;
  }, [tickets]);

  if (status === "loading") {
    return (
      <div className="flex h-full items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin" /> Loading…
      </div>
    );
  }

  if (status === "authenticated" && !isStaff) {
    return (
      <div className="flex h-full flex-col items-center justify-center px-4 text-center">
        <div className="mb-6 flex h-24 w-24 items-center justify-center rounded-full border border-red-500/20 bg-red-500/10 text-red-600">
          <ShieldAlert className="h-10 w-10" />
        </div>
        <h1 className="mb-3 text-2xl font-bold tracking-tight sm:text-3xl">
          Access Denied
        </h1>
        <p className="mb-8 max-w-md text-sm text-muted-foreground">
          {mode === "console"
            ? "This console is restricted to the Inzeedo support team (Support Admin role). Please ask your administrator for access."
            : "The Support Inbox is restricted to the Inzeedo support team (master organization or Super Admin). If you need help, use the Need Help chat at the bottom instead."}
        </p>
        <button
          type="button"
          onClick={() => router.push("/")}
          className="h-10 rounded-lg bg-red-600 px-8 font-semibold text-white transition-colors hover:bg-red-700"
        >
          Go Back
        </button>
      </div>
    );
  }

  const openTicket = (t) => {
    setActiveId(t.id);
    setActive(t);
    fetchActive(t.id);
    setReply("");
    setReplyFiles([]);
  };

  const pickFiles = (files) => {
    const valid = [];
    for (const f of Array.from(files || [])) {
      if (!f.type.startsWith("image/") && f.type !== "application/pdf") {
        toast.error(`${f.name}: only images or PDF allowed`);
        continue;
      }
      if (f.size > MAX_MB * 1024 * 1024) {
        toast.error(`${f.name}: max ${MAX_MB}MB`);
        continue;
      }
      valid.push(f);
    }
    const merged = [...replyFiles, ...valid].slice(0, MAX_FILES);
    if ([...replyFiles, ...valid].length > MAX_FILES)
      toast.error(`Max ${MAX_FILES} files`);
    setReplyFiles(merged);
  };

  const handleReply = async (e) => {
    e.preventDefault();
    if (!reply.trim() && !replyFiles.length) return;
    setSending(true);
    try {
      await replySupportTicket(session, activeId, {
        message: reply.trim(),
        files: replyFiles,
      });
      setReply("");
      setReplyFiles([]);
      toast.success("Reply sent — customer is notified");
      await fetchActive(activeId);
      await fetchList(true);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Couldn't send reply");
    } finally {
      setSending(false);
    }
  };

  const handlePatch = async (patch, successMsg) => {
    try {
      const updated = await updateSupportTicket(session, activeId, patch);
      setActive((prev) => (prev ? { ...prev, ...updated } : prev));
      await fetchList(true);
      if (successMsg) toast.success(successMsg);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Update failed");
    }
  };

  return (
    <div className="flex h-full flex-col bg-[#f8f9fc] [color-scheme:light] dark:bg-[#0a0a0f] dark:[color-scheme:dark]">
      {/* Main */}
      <div
        className={cn(
          "flex min-h-0 flex-1 overflow-hidden p-4 transition-all duration-300",
          sidebarOpen || detailsOpen ? "gap-4" : "gap-0",
        )}
      >
        {/* Ticket sidebar */}
        <div
          className={cn(
            "flex shrink-0 flex-col overflow-hidden transition-all duration-300",
            sidebarOpen
              ? "w-[300px] opacity-100 sm:w-[360px]"
              : "w-0 opacity-0",
          )}
        >
          <div className="flex h-full w-[300px] flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white sm:w-[360px] dark:border-slate-800 dark:bg-[#13151f]">
            {/* Sidebar header */}
            <div className="flex items-center gap-2 border-b border-slate-100 px-3 py-2.5 dark:border-slate-800/80">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10">
                <LifeBuoy className="h-3.5 w-3.5 text-emerald-500" />
              </span>
              <p className="text-[13px] font-bold text-slate-900 dark:text-white">
                Inbox
              </p>
              <span className="rounded-full bg-slate-100 px-1.5 text-[11px] font-bold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                {tickets.length}
              </span>
              <div className="flex-1" />
              <button
                type="button"
                onClick={toggleTheme}
                title={
                  resolvedTheme === "dark"
                    ? "Switch to Light mode"
                    : "Switch to Dark mode"
                }
                aria-label="Toggle theme"
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                {resolvedTheme === "dark" ? (
                  <Sun className="h-3.5 w-3.5 text-amber-400" />
                ) : (
                  <Moon className="h-3.5 w-3.5" />
                )}
              </button>
              <button
                type="button"
                onClick={() => fetchList(false)}
                title="Refresh"
                aria-label="Refresh tickets"
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <RefreshCw
                  className={cn("h-3.5 w-3.5", refreshing && "animate-spin")}
                />
              </button>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                title="Hide ticket list"
                aria-label="Hide ticket list"
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <PanelLeft className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="space-y-2 border-b border-slate-100 p-3 dark:border-slate-800/80">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search ticket no, title, org…"
                  className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-[13px] outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-[#1a1d2b]"
                />
              </div>
              <div className="flex gap-1.5 overflow-x-auto pb-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {[
                  { id: "all", label: "All", count: tickets.length },
                  { id: "open", label: "Open", count: counts.open },
                  {
                    id: "in_progress",
                    label: "In prog",
                    count: counts.in_progress,
                  },
                  {
                    id: "waiting_customer",
                    label: "Waiting",
                    count: counts.waiting_customer,
                  },
                  { id: "resolved", label: "Done", count: counts.resolved },
                  { id: "closed", label: "Closed", count: counts.closed },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setStatusFilter(m.id)}
                    className={cn(
                      "inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold transition-colors",
                      statusFilter === m.id
                        ? "border-emerald-500 bg-emerald-500 text-white"
                        : "border-slate-200 text-slate-500 hover:border-emerald-500/40 dark:border-slate-700 dark:text-slate-400",
                    )}
                  >
                    {m.label} · {m.count}
                  </button>
                ))}
              </div>
              <select
                aria-label="Filter by organization"
                value={orgFilter}
                onChange={(e) => setOrgFilter(e.target.value)}
                className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2 text-[13px] outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-[#1a1d2b]"
              >
                <option value="all">All orgs</option>
                {orgs.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex-1 space-y-2 overflow-y-auto p-3">
              {loading ? (
                <div className="flex h-40 items-center justify-center gap-2 text-sm text-slate-500">
                  <Loader2 className="h-4 w-4 animate-spin" /> Loading tickets…
                </div>
              ) : filtered.length === 0 ? (
                <div className="flex h-40 flex-col items-center justify-center text-center">
                  <Inbox className="mb-2 h-6 w-6 text-slate-300" />
                  <p className="text-[13px] font-semibold text-slate-500">
                    No tickets here
                  </p>
                </div>
              ) : (
                filtered.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => openTicket(t)}
                    className={cn(
                      "w-full rounded-xl border p-3 text-left transition-colors",
                      activeId === t.id
                        ? "border-emerald-500 bg-emerald-500/5"
                        : "border-slate-200/80 hover:border-emerald-500/50 dark:border-slate-800",
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-[11px] font-bold text-slate-400 shrink-0">
                          {t.ticket_no}
                        </span>
                        {t.priority && <PriorityBadge priority={t.priority} />}
                      </div>
                      <StatusBadge status={t.status} />
                    </div>
                    <p className="mt-1 line-clamp-2 text-[13px] font-semibold leading-snug text-slate-900 dark:text-white">
                      {t.title}
                    </p>
                    <p className="mt-1 flex items-center gap-1 truncate text-[11px] text-slate-500">
                      <Building2 className="h-3 w-3 shrink-0" />
                      <span className="truncate">
                        {t.organization?.name || "Unknown org"} ·{" "}
                        {t.creator?.name || "?"}
                      </span>
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {new Date(t.updated_at).toLocaleString()}
                    </p>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Detail */}
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-[#13151f]">
          {!activeId || !active ? (
            <div className="flex flex-1 flex-col">
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5 dark:border-slate-800/80">
                {!sidebarOpen ? (
                  <button
                    type="button"
                    onClick={() => setSidebarOpen(true)}
                    title="Show ticket list"
                    aria-label="Show ticket list"
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-600 shadow-sm transition-colors hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
                  >
                    <PanelLeft className="h-4 w-4 text-emerald-500" />
                    <span>Show Tickets</span>
                  </button>
                ) : (
                  <div />
                )}
                <button
                  type="button"
                  onClick={toggleTheme}
                  title={
                    resolvedTheme === "dark"
                      ? "Switch to Light mode"
                      : "Switch to Dark mode"
                  }
                  aria-label="Toggle theme"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                >
                  {resolvedTheme === "dark" ? (
                    <Sun className="h-4 w-4 text-amber-400" />
                  ) : (
                    <Moon className="h-4 w-4" />
                  )}
                </button>
              </div>
              <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/10">
                  <LifeBuoy className="h-6 w-6 text-emerald-500" />
                </span>
                <p className="mt-3 text-sm font-bold text-slate-900 dark:text-white">
                  Pick a ticket to start helping
                </p>
                <p className="mt-1 max-w-sm text-xs text-slate-500">
                  Your reply lands in the customer&apos;s Need Help chat + their
                  notification bell instantly.
                </p>
              </div>
            </div>
          ) : (
            <div
              key={active.ticket_no || activeId}
              className="flex min-h-0 flex-1 animate-in fade-in slide-in-from-right-8 flex-col duration-300"
            >
              {/* Slim chat header */}
              <div className="flex items-center gap-2 border-b border-slate-100 px-4 py-2.5 dark:border-slate-800/80">
                {!sidebarOpen && (
                  <button
                    type="button"
                    onClick={() => setSidebarOpen(true)}
                    title="Show ticket list"
                    aria-label="Show ticket list"
                    className="inline-flex h-8 items-center gap-1.5 shrink-0 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-600 shadow-sm transition-colors hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
                  >
                    <PanelLeft className="h-4 w-4 text-emerald-500" />
                    <span className="hidden sm:inline">Show Tickets</span>
                  </button>
                )}
                <span className="text-[12px] font-black text-slate-400">
                  {active.ticket_no}
                </span>
                <StatusBadge status={active.status} />
                {active.priority && (
                  <PriorityBadge priority={active.priority} />
                )}
                <h2 className="min-w-0 flex-1 truncate text-[14px] font-bold text-slate-900 dark:text-white">
                  {active.title}
                </h2>
                <button
                  type="button"
                  onClick={toggleTheme}
                  title={
                    resolvedTheme === "dark"
                      ? "Switch to Light mode"
                      : "Switch to Dark mode"
                  }
                  aria-label="Toggle theme"
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                >
                  {resolvedTheme === "dark" ? (
                    <Sun className="h-3.5 w-3.5 text-amber-400" />
                  ) : (
                    <Moon className="h-3.5 w-3.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setDetailsOpen((v) => !v)}
                  title={detailsOpen ? "Hide details" : "Show details"}
                  aria-label={detailsOpen ? "Hide details" : "Show details"}
                  className={cn(
                    "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors",
                    detailsOpen
                      ? "bg-emerald-500 text-white"
                      : "text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200",
                  )}
                >
                  <Info className="h-4 w-4" />
                </button>
              </div>

              {/* Thread */}
              <div
                ref={scrollRef}
                className="flex-1 space-y-3 overflow-y-auto bg-slate-50/60 p-5 sm:p-6 dark:bg-black/20"
              >
                {active.description && (
                  <div className="max-w-[80%] animate-in fade-in slide-in-from-bottom-2 rounded-xl rounded-tl-sm border border-slate-200 bg-white p-3 text-sm leading-relaxed duration-200 dark:border-slate-700 dark:bg-[#1a1d2b]">
                    <p className="mb-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-400">
                      {active.creator?.name || "Customer"} · initial report
                    </p>
                    <p className="whitespace-pre-wrap">
                      {active.description.split("\n\n[Attachments:")[0]}
                    </p>
                  </div>
                )}
                {(active.messages || []).map((m, idx) => {
                  const mine = m.is_staff_reply;
                  return (
                    <div
                      key={m.id}
                      style={{
                        animationDelay: `${Math.min(idx * 45, 315)}ms`,
                        animationFillMode: "both",
                      }}
                      className={cn(
                        "flex animate-in fade-in duration-200",
                        mine ? "justify-end" : "justify-start",
                        mine ? "slide-in-from-right-3" : "slide-in-from-left-3",
                      )}
                    >
                      <div
                        className={cn(
                          "max-w-[80%] rounded-xl p-3 text-sm leading-relaxed",
                          mine
                            ? "rounded-tr-sm bg-emerald-500 text-white"
                            : "rounded-tl-sm border border-slate-200 bg-white dark:border-slate-700 dark:bg-[#1a1d2b]",
                        )}
                      >
                        <p
                          className={cn(
                            "mb-0.5 text-[10px] font-bold uppercase tracking-wide",
                            mine ? "text-white/80" : "text-slate-400",
                          )}
                        >
                          {mine
                            ? `You (Support)`
                            : `${m.user?.name || "Customer"}`}
                        </p>
                        <p className="whitespace-pre-wrap">{m.message}</p>
                        <Attachments items={m.attachments} />
                        <p
                          className={cn(
                            "mt-1 text-right text-[10px]",
                            mine ? "text-white/70" : "text-slate-400",
                          )}
                        >
                          {new Date(m.created_at).toLocaleString()}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Reply */}
              {replyFiles.length > 0 && (
                <div className="flex flex-wrap gap-1.5 border-t border-slate-100 px-4 pt-2 dark:border-slate-800">
                  {replyFiles.map((f) => (
                    <span
                      key={`${f.name}-${f.size}-${f.lastModified}`}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-medium dark:bg-slate-800"
                    >
                      <span className="max-w-[140px] truncate">{f.name}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setReplyFiles(replyFiles.filter((x) => x !== f))
                        }
                        aria-label="Remove file"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
              <form
                onSubmit={handleReply}
                className="flex items-center gap-1.5 border-t border-slate-100 bg-white p-3 dark:border-slate-800 dark:bg-[#13151f]"
              >
                <label
                  className="cursor-pointer rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                  title="Attach screenshot"
                >
                  <ImagePlus className="h-4 w-4" />
                  <input
                    type="file"
                    accept="image/*,application/pdf"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      pickFiles(e.target.files);
                      e.target.value = "";
                    }}
                  />
                </label>
                <input
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  placeholder="Reply as Inzeedo Support…"
                  className="h-10 min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-[13px] outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-[#1a1d2b]"
                />
                <button
                  type="submit"
                  disabled={sending || (!reply.trim() && !replyFiles.length)}
                  className="flex h-10 items-center gap-1.5 rounded-xl bg-emerald-500 px-4 text-[13px] font-bold text-white hover:bg-emerald-600 disabled:opacity-50"
                >
                  {sending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  Send
                </button>
              </form>
            </div>
          )}
        </div>

        {/* Details sidebar — extra info, opens from the right */}
        <div
          className={cn(
            "flex shrink-0 flex-col overflow-hidden transition-all duration-300",
            detailsOpen
              ? "w-[260px] opacity-100 sm:w-[300px]"
              : "w-0 opacity-0",
          )}
        >
          <div className="flex h-full w-[260px] flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white sm:w-[300px] dark:border-slate-800 dark:bg-[#13151f]">
            <div className="flex items-center gap-2 border-b border-slate-100 px-3 py-2.5 dark:border-slate-800/80">
              <p className="text-[13px] font-bold text-slate-900 dark:text-white">
                Details
              </p>
              <div className="flex-1" />
              <button
                type="button"
                onClick={() => setDetailsOpen(false)}
                title="Hide details"
                aria-label="Hide details"
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            {active && (
              <div className="flex-1 space-y-4 overflow-y-auto p-4">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Organization
                  </p>
                  <p className="mt-1 flex items-center gap-1.5 text-[13px] font-semibold text-slate-700 dark:text-slate-200">
                    <Building2 className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    <span className="break-words">
                      {active.organization?.name || "Unknown org"}
                    </span>
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Reported by
                  </p>
                  <p className="mt-1 text-[13px] font-semibold text-slate-700 dark:text-slate-200">
                    {active.creator?.name || "unknown"}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Created
                  </p>
                  <p className="mt-1 text-[13px] font-semibold text-slate-700 dark:text-slate-200">
                    {new Date(active.created_at).toLocaleString()}
                  </p>
                </div>
                {active.page_url && (
                  <a
                    href={active.page_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[13px] font-semibold text-emerald-600 hover:underline"
                  >
                    <ExternalLink className="h-3.5 w-3.5" /> Open their page
                  </a>
                )}
                <div className="space-y-3 border-t border-slate-100 pt-4 dark:border-slate-800/80">
                  <div>
                    <label
                      htmlFor="admin-ticket-status"
                      className="mb-1 block text-[11px] font-bold text-slate-400"
                    >
                      Status
                    </label>
                    <select
                      id="admin-ticket-status"
                      value={active.status}
                      onChange={(e) =>
                        handlePatch(
                          { status: e.target.value },
                          "Status updated",
                        )
                      }
                      className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2 text-[13px] font-semibold outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-[#1a1d2b] dark:text-slate-200"
                    >
                      {STAFF_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {SUPPORT_TICKET_STATUSES[s]?.label || s}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="admin-ticket-priority"
                      className="mb-1 block text-[11px] font-bold text-slate-400"
                    >
                      Priority
                    </label>
                    <select
                      id="admin-ticket-priority"
                      value={active.priority}
                      onChange={(e) =>
                        handlePatch(
                          { priority: e.target.value },
                          "Priority updated",
                        )
                      }
                      className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2 text-[13px] font-semibold outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-[#1a1d2b] dark:text-slate-200"
                    >
                      {SUPPORT_TICKET_PRIORITIES.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="admin-ticket-category"
                      className="mb-1 block text-[11px] font-bold text-slate-400"
                    >
                      Area
                    </label>
                    <select
                      id="admin-ticket-category"
                      value={active.category || "general"}
                      onChange={(e) =>
                        handlePatch(
                          { category: e.target.value },
                          "Area updated",
                        )
                      }
                      className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2 text-[13px] font-semibold outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-[#1a1d2b] dark:text-slate-200"
                    >
                      {[
                        { id: "general", label: "General" },
                        ...SUPPORT_TICKET_CATEGORIES,
                      ].map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  {active.assigned_user_id !== myId ? (
                    <button
                      type="button"
                      onClick={() =>
                        handlePatch(
                          { assigned_user_id: myId },
                          "Assigned to you",
                        )
                      }
                      className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3 text-[13px] font-bold text-white hover:bg-indigo-700"
                    >
                      <UserCheck className="h-4 w-4" /> Assign to me
                    </button>
                  ) : (
                    <span className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-indigo-500/10 px-3 text-[13px] font-bold text-indigo-600 dark:text-indigo-400">
                      <UserCheck className="h-4 w-4" /> Assigned to you
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
