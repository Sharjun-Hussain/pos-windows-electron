"use client";

import {
  ChevronLeft,
  ImagePlus,
  LifeBuoy,
  Loader2,
  Plus,
  Send,
  X,
} from "lucide-react";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import { toast } from "sonner";
import { SUPPORT_WHATSAPP_URL } from "@/lib/support";
import {
  createSupportTicket,
  getSupportTicket,
  listSupportTickets,
  openSupportWidget,
  replySupportTicket,
  SUPPORT_TICKET_CATEGORIES,
  SUPPORT_TICKET_PRIORITIES,
  SUPPORT_TICKET_STATUSES,
  supportFileUrl,
} from "@/lib/support-tickets";
import { cn } from "@/lib/utils";

const LAST_SEEN_KEY = "support-last-seen-v1";
const MAX_FILES = 5;
const MAX_MB = 5;

function readLastSeen() {
  try {
    return JSON.parse(localStorage.getItem(LAST_SEEN_KEY) || "{}");
  } catch {
    return {};
  }
}

function statusBadge(status) {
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
                className="h-14 w-14 rounded-lg border border-border/60 object-cover hover:opacity-90"
                loading="lazy"
              />
            ) : (
              <span className="flex h-14 max-w-[120px] items-center rounded-lg border border-border/60 bg-muted px-2 text-[10px] font-semibold text-muted-foreground">
                <span className="truncate">{a.name || "file"}</span>
              </span>
            )}
          </a>
        );
      })}
    </div>
  );
}

export function SupportChatWidget() {
  const { data: session } = useSession();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [view, setView] = useState("list"); // list | detail | new
  const [tickets, setTickets] = useState([]);
  const [active, setActive] = useState(null);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [reply, setReply] = useState("");
  const [replyFiles, setReplyFiles] = useState([]);
  const [form, setForm] = useState({
    title: "",
    category: "bug",
    priority: "medium",
    description: "",
  });
  const [formFiles, setFormFiles] = useState([]);
  const [lastSeen, setLastSeen] = useState({});
  const socketRef = useRef(null);
  const scrollRef = useRef(null);
  const authed = !!(session?.accessToken || session?.user?.accessToken);

  const markSeen = useCallback((id) => {
    setLastSeen((prev) => {
      const next = { ...prev, [id]: new Date().toISOString() };
      try {
        localStorage.setItem(LAST_SEEN_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  const fetchList = useCallback(async () => {
    if (!authed) return;
    setLoading(true);
    try {
      const data = await listSupportTickets(session);
      setTickets(data);
    } catch {
      /* silent — widget must never break the page */
    } finally {
      setLoading(false);
    }
  }, [authed, session]);

  const fetchActive = useCallback(
    async (id) => {
      if (!authed || !id) return;
      try {
        const data = await getSupportTicket(session, id);
        setActive(data);
        markSeen(id);
      } catch {
        toast.error("Couldn't open ticket");
      }
    },
    [authed, session, markSeen],
  );

  // Initial load + polling while open
  useEffect(() => {
    setLastSeen(readLastSeen());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (authed) fetchList();
  }, [authed, fetchList]);

  useEffect(() => {
    if (!open || !authed) return;
    const t = setInterval(fetchList, 15000);
    return () => clearInterval(t);
  }, [open, authed, fetchList]);

  useEffect(() => {
    if (open && view === "detail" && active?.id) {
      const t = setInterval(() => fetchActive(active.id), 10000);
      return () => clearInterval(t);
    }
  }, [open, view, active?.id, fetchActive]);

  // Real-time refresh via existing socket rooms
  useEffect(() => {
    if (!authed || socketRef.current) return;
    try {
      const baseUrl =
        process.env.NEXT_PUBLIC_API_BASE_URL?.replace("/api/v1", "") ||
        "http://localhost:5000";
      const s = io(baseUrl, { transports: ["websocket"], reconnection: true });
      socketRef.current = s;
      s.on("connect", () => {
        const orgId = session?.user?.organization_id;
        if (orgId) s.emit("join_org", orgId);
      });
      s.on("support_ticket_update", () => {
        fetchList();
        if (active?.id) fetchActive(active.id);
      });
      // Support replies also arrive as normal notifications — refresh badge silently
      s.on("low_stock_alert", () => {});
    } catch {
      /* ignore */
    }
    return () => {
      try {
        socketRef.current?.disconnect();
      } catch {
        /* ignore */
      }
      socketRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authed]);

  // Global opener: footer + help page dispatch window event
  useEffect(() => {
    const handler = (e) => {
      setOpen(true);
      const prefill = e.detail || {};
      if (prefill.title || prefill.pageUrl) {
        setForm((f) => ({ ...f, title: prefill.title || f.title }));
        setView("new");
      } else if (prefill.ticketId) {
        setView("detail");
        fetchActive(prefill.ticketId);
      }
    };
    window.addEventListener("open-support-chat", handler);
    // Deep link: /help?support=<id>
    try {
      const id = new URLSearchParams(window.location.search).get("support");
      if (id) {
        setOpen(true);
        setView("detail");
        fetchActive(id);
      }
    } catch {
      /* ignore */
    }
    return () => window.removeEventListener("open-support-chat", handler);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetchActive]);

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [active?.messages?.length, view, open]);

  const unread = tickets.filter((t) => {
    if (!t.last_staff_reply_at) return false;
    if (["closed"].includes(t.status)) return false;
    const seen = lastSeen[t.id];
    return !seen || new Date(t.last_staff_reply_at) > new Date(seen);
  }).length;

  const pickFiles = (current, next, setter) => {
    const valid = [];
    for (const f of Array.from(next)) {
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
    const merged = [...current, ...valid].slice(0, MAX_FILES);
    if ([...current, ...valid].length > MAX_FILES)
      toast.error(`Max ${MAX_FILES} screenshots`);
    setter(merged);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) {
      toast.error("Give your issue a short title");
      return;
    }
    setSending(true);
    try {
      const pageUrl =
        typeof window !== "undefined"
          ? window.location.href.slice(0, 500)
          : pathname;
      const created = await createSupportTicket(session, {
        title: form.title.trim(),
        description: form.description.trim(),
        category: form.category,
        priority: form.priority,
        pageUrl,
        files: formFiles,
      });
      toast.success(`Ticket ${created.ticket_no} created — we'll reply here`);
      setForm({
        title: "",
        category: "bug",
        priority: "medium",
        description: "",
      });
      setFormFiles([]);
      await fetchList();
      setView("detail");
      await fetchActive(created.id);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Couldn't create ticket");
    } finally {
      setSending(false);
    }
  };

  const handleReply = async (e) => {
    e.preventDefault();
    if (!reply.trim() && !replyFiles.length) return;
    if (["resolved", "closed"].includes(active?.status)) {
      toast.error("This ticket is closed — please open a new one");
      return;
    }
    setSending(true);
    try {
      await replySupportTicket(session, active.id, {
        message: reply.trim(),
        files: replyFiles,
      });
      setReply("");
      setReplyFiles([]);
      await fetchActive(active.id);
      await fetchList();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Couldn't send reply");
    } finally {
      setSending(false);
    }
  };

  const openTicket = (t) => {
    setView("detail");
    setActive(t);
    fetchActive(t.id);
  };

  if (!authed) return null;

  return (
    <>
      {open && (
        <div className="fixed bottom-12 right-4 z-50 flex h-[520px] max-h-[calc(100dvh-70px)] w-[min(380px,calc(100vw-2rem))] origin-bottom-right flex-col overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-2xl animate-in fade-in slide-in-from-bottom-4 zoom-in-95 duration-200">
          {/* Header */}
          <div className="flex items-center gap-2.5 border-b border-border bg-muted/60 dark:bg-muted/30 px-4 py-3 text-foreground">
            {view === "detail" ? (
              <button
                type="button"
                onClick={() => setView("list")}
                className="rounded-md p-1 hover:bg-muted text-muted-foreground hover:text-foreground cursor-pointer transition-colors"
                aria-label="Back to tickets"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            ) : (
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <LifeBuoy className="h-4 w-4" />
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-foreground leading-tight">
                {view === "new"
                  ? "Report an issue"
                  : view === "detail" && active
                    ? active.ticket_no
                    : "Need help?"}
              </p>
              <p className="truncate text-[11px] text-muted-foreground">
                {view === "detail" && active
                  ? active.title
                  : "We usually reply within a few hours"}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              {view === "list" && (
                <button
                  type="button"
                  onClick={() => setView("new")}
                  className="inline-flex items-center gap-1 rounded-md bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground hover:bg-primary/90 cursor-pointer transition-colors"
                >
                  <Plus className="h-3.5 w-3.5" /> New
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-md p-1 hover:bg-muted text-muted-foreground hover:text-foreground cursor-pointer transition-colors"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* LIST */}
          {view === "list" && (
            <div className="flex-1 animate-in fade-in slide-in-from-right-2 overflow-y-auto p-3 duration-150">
              {loading ? (
                <div className="flex h-full items-center justify-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" /> Loading…
                </div>
              ) : tickets.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center px-6 text-center">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/10">
                    <LifeBuoy className="h-5 w-5 text-emerald-500" />
                  </span>
                  <p className="mt-3 text-sm font-bold">No tickets yet</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Stuck on something? Send us the page + a screenshot and
                    we&apos;ll fix it here.
                  </p>
                  <button
                    type="button"
                    onClick={() => setView("new")}
                    className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-medium text-primary-foreground hover:bg-primary/90 transition-colors shadow-xs cursor-pointer"
                  >
                    <Plus className="h-4 w-4" /> Report an issue
                  </button>
                  <a
                    href={SUPPORT_WHATSAPP_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2.5 text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline"
                  >
                    Urgent? WhatsApp us instead
                  </a>
                </div>
              ) : (
                <div className="space-y-2">
                  {tickets.map((t) => {
                    const seen = lastSeen[t.id];
                    const hasNew =
                      t.last_staff_reply_at &&
                      (!seen ||
                        new Date(t.last_staff_reply_at) > new Date(seen));
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => openTicket(t)}
                        className="w-full rounded-xl border border-border/60 bg-card p-3 text-left transition-colors hover:border-emerald-500/50"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold text-muted-foreground">
                            {t.ticket_no}
                          </span>
                          {statusBadge(t.status)}
                        </div>
                        <p className="mt-1 line-clamp-2 text-[13px] font-semibold leading-snug">
                          {hasNew && (
                            <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-red-500 align-middle" />
                          )}
                          {t.title}
                        </p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          Updated {new Date(t.updated_at).toLocaleString()}
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* NEW */}
          {view === "new" && (
            <form
              onSubmit={handleCreate}
              className="flex min-h-0 flex-1 animate-in fade-in slide-in-from-right-2 flex-col duration-150"
            >
              <div className="flex-1 space-y-3 overflow-y-auto p-4">
                <div>
                  <label
                    htmlFor="support-title"
                    className="mb-1 block text-[11px] font-bold text-muted-foreground"
                  >
                    What went wrong? *
                  </label>
                  <input
                    id="support-title"
                    value={form.title}
                    onChange={(e) =>
                      setForm({ ...form, title: e.target.value })
                    }
                    placeholder="e.g. POS receipt not printing"
                    maxLength={255}
                    className="h-9 w-full rounded-lg border border-border/70 bg-muted/40 px-3 text-[13px] outline-none focus:border-emerald-500"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label
                      htmlFor="support-category"
                      className="mb-1 block text-[11px] font-bold text-muted-foreground"
                    >
                      Area
                    </label>
                    <select
                      id="support-category"
                      value={form.category}
                      onChange={(e) =>
                        setForm({ ...form, category: e.target.value })
                      }
                      className="h-9 w-full rounded-lg border border-border/70 bg-muted/40 px-2 text-[13px] outline-none focus:border-emerald-500"
                    >
                      {SUPPORT_TICKET_CATEGORIES.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="support-priority"
                      className="mb-1 block text-[11px] font-bold text-muted-foreground"
                    >
                      Priority
                    </label>
                    <select
                      id="support-priority"
                      value={form.priority}
                      onChange={(e) =>
                        setForm({ ...form, priority: e.target.value })
                      }
                      className="h-9 w-full rounded-lg border border-border/70 bg-muted/40 px-2 text-[13px] outline-none focus:border-emerald-500"
                    >
                      {SUPPORT_TICKET_PRIORITIES.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label
                    htmlFor="support-details"
                    className="mb-1 block text-[11px] font-bold text-muted-foreground"
                  >
                    Details
                  </label>
                  <textarea
                    id="support-details"
                    value={form.description}
                    onChange={(e) =>
                      setForm({ ...form, description: e.target.value })
                    }
                    rows={4}
                    placeholder="What did you click? What did you expect? Page is captured automatically."
                    className="w-full resize-none rounded-lg border border-border/70 bg-muted/40 px-3 py-2 text-[13px] outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <p className="mb-1 text-[11px] font-bold text-muted-foreground">
                    Screenshots (max {MAX_FILES}, {MAX_MB}MB each)
                  </p>
                  <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-border px-3 py-3 text-[12px] font-semibold text-muted-foreground hover:border-emerald-500/60 hover:text-foreground">
                    <ImagePlus className="h-4 w-4" /> Attach screenshots
                    <input
                      type="file"
                      accept="image/*,application/pdf"
                      multiple
                      className="hidden"
                      onChange={(e) => {
                        pickFiles(formFiles, e.target.files, setFormFiles);
                        e.target.value = "";
                      }}
                    />
                  </label>
                  {formFiles.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {formFiles.map((f) => (
                        <span
                          key={`${f.name}-${f.size}-${f.lastModified}`}
                          className="inline-flex items-center gap-1 rounded-lg bg-muted px-2 py-1 text-[11px] font-medium"
                        >
                          <span className="max-w-[120px] truncate">
                            {f.name}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setFormFiles(formFiles.filter((x) => x !== f))
                            }
                            aria-label="Remove file"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2 border-t border-border/60 p-3">
                <button
                  type="button"
                  onClick={() => setView("list")}
                  className="rounded-lg px-3 py-2 text-[13px] font-semibold text-muted-foreground hover:bg-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={sending}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-[13px] font-bold text-white hover:bg-emerald-600 disabled:opacity-60"
                >
                  {sending && <Loader2 className="h-4 w-4 animate-spin" />}{" "}
                  Submit ticket
                </button>
              </div>
            </form>
          )}

          {/* DETAIL / CHAT */}
          {view === "detail" && (
            <div className="flex min-h-0 flex-1 animate-in fade-in slide-in-from-right-2 flex-col duration-150">
              {!active ? (
                <div className="flex flex-1 items-center justify-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" /> Opening…
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-2 border-b border-border/60 px-3 py-2">
                    {statusBadge(active.status)}
                    <span className="truncate text-[11px] text-muted-foreground">
                      {active.page_url
                        ? `from ${new URL(active.page_url).pathname}`
                        : ""}
                    </span>
                  </div>
                  <div
                    ref={scrollRef}
                    className="flex-1 space-y-2.5 overflow-y-auto bg-muted/30 p-3"
                  >
                    {active.description && (
                      <div className="max-w-[85%] animate-in fade-in slide-in-from-bottom-2 rounded-xl rounded-tl-sm border border-border/60 bg-card p-2.5 text-[13px] leading-relaxed duration-200">
                        <p className="whitespace-pre-wrap">
                          {active.description.split("\n\n[Attachments:")[0]}
                        </p>
                      </div>
                    )}
                    {(active.messages || []).map((m, idx) => {
                      const mine = !m.is_staff_reply;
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
                            mine
                              ? "slide-in-from-right-3"
                              : "slide-in-from-left-3",
                          )}
                        >
                          <div
                            className={cn(
                              "max-w-[85%] rounded-xl p-2.5 text-[13px] leading-relaxed",
                              mine
                                ? "rounded-tr-sm bg-emerald-500 text-white"
                                : "rounded-tl-sm border border-border/60 bg-card",
                            )}
                          >
                            {!mine && (
                              <p className="mb-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-600">
                                {m.user?.name || "Support"}
                              </p>
                            )}
                            <p className="whitespace-pre-wrap">{m.message}</p>
                            <Attachments items={m.attachments} />
                            <p
                              className={cn(
                                "mt-1 text-right text-[10px]",
                                mine
                                  ? "text-white/70"
                                  : "text-muted-foreground",
                              )}
                            >
                              {new Date(m.created_at).toLocaleString()}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  {replyFiles.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 border-t border-border/60 px-3 pt-2">
                      {replyFiles.map((f) => (
                        <span
                          key={`${f.name}-${f.size}-${f.lastModified}`}
                          className="inline-flex items-center gap-1 rounded-lg bg-muted px-2 py-1 text-[11px] font-medium"
                        >
                          <span className="max-w-[120px] truncate">
                            {f.name}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setReplyFiles(
                                replyFiles.filter((x) => x !== f),
                              )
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
                    className="flex items-center gap-1.5 border-t border-border/60 bg-background p-2.5"
                  >
                    <label
                      className="cursor-pointer rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
                      title="Attach screenshot"
                    >
                      <ImagePlus className="h-4 w-4" />
                      <input
                        type="file"
                        accept="image/*,application/pdf"
                        multiple
                        className="hidden"
                        onChange={(e) => {
                          pickFiles(replyFiles, e.target.files, setReplyFiles);
                          e.target.value = "";
                        }}
                      />
                    </label>
                    <input
                      value={reply}
                      onChange={(e) => setReply(e.target.value)}
                      placeholder={
                        ["resolved", "closed"].includes(active.status)
                          ? "Ticket closed — open a new one"
                          : "Type a reply…"
                      }
                      disabled={["resolved", "closed"].includes(active.status)}
                      className="h-9 min-w-0 flex-1 rounded-lg border border-border/70 bg-muted/40 px-3 text-[13px] outline-none focus:border-emerald-500 disabled:opacity-60"
                    />
                    <button
                      type="submit"
                      disabled={
                        sending || (!reply.trim() && !replyFiles.length)
                      }
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500 text-white hover:bg-emerald-600 disabled:opacity-50"
                      aria-label="Send reply"
                    >
                      {sending ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Send className="h-4 w-4" />
                      )}
                    </button>
                  </form>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </>
  );
}

export { openSupportWidget };
