"use client";

import {
  differenceInMinutes,
  format,
  isThisYear,
  isToday,
  isYesterday,
} from "date-fns";
import {
  Banknote,
  Bell,
  BellOff,
  CalendarClock,
  CalendarDays,
  Check,
  CheckCheck,
  GraduationCap,
  Info,
  Laptop,
  LifeBuoy,
  PackageCheck,
  PackageSearch,
  ShieldAlert,
  ShoppingBag,
  Star,
  Trash2,
  Users,
  WifiOff,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import { toast } from "sonner";
import useSWR from "swr";
import css from "@/components/navigation/topbar.module.css";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import api from "@/lib/axios";
import { cn } from "@/lib/utils";

const fetcher = ([url, token]) =>
  api
    .get(url, { headers: { Authorization: `Bearer ${token}` } })
    .then((res) => res.data);

const FIRST = 20;
const MOST = 50; // the server never sends more than this

const ICONS = {
  low_stock: PackageSearch,
  expiry: CalendarClock,
  login_alert: ShieldAlert,
  purchase_order: ShoppingBag,
  leave_request: CalendarDays,
  leave_approved: CalendarDays,
  leave_rejected: CalendarDays,
  leave_block_list: CalendarDays,
  payslip_ready: Banknote,
  payroll_completed: Banknote,
  appraisal_assigned: Star,
  appraisal_due: Star,
  appraisal_completed: Star,
  training_assigned: GraduationCap,
  training_completed: GraduationCap,
  asset_disposal: Laptop,
  asset_assigned: Laptop,
  asset_returned: Laptop,
  separation: Users,
  probation_ending: Users,
  onboarding_task: Users,
  transfer_promotion: Users,
};
const iconOf = ({ type, reference_type: about }) => {
  if (about === "GRN") return PackageCheck;
  if (/ticket/i.test(about || "")) return LifeBuoy;
  return ICONS[type] || Info;
};

// Colour only says how urgent it is.
const TONES = {
  critical: "bg-red-500/10 text-red-600 dark:text-red-400",
  warning: "bg-amber-500/15 text-amber-700 dark:text-amber-400",
  info: "bg-emerald-600/10 text-emerald-700 dark:text-emerald-400",
};

const dayOf = (date) =>
  isToday(date) ? "Today" : isYesterday(date) ? "Yesterday" : "Earlier";

const timeOf = (date) => {
  const minutes = differenceInMinutes(new Date(), date);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  if (isToday(date) || isYesterday(date)) return format(date, "h:mm a");
  return format(date, isThisYear(date) ? "d MMM" : "d MMM yyyy");
};

/** Pages of the ERP open here. The CRM, HR and other sites open in a new tab. */
const openLink = (link, router) => {
  let url;
  try {
    url = new URL(link, window.location.origin);
  } catch {
    return;
  }
  if (!/^https?:$/.test(url.protocol)) return;
  const suite = /^\/(crm|hrm)(\/|$)/.test(url.pathname);
  if (url.origin === window.location.origin && !suite)
    router.push(url.pathname + url.search + url.hash);
  else window.open(url.href, "_blank", "noopener,noreferrer");
};

function Note({ note, order, onOpen, onRead, onDelete }) {
  const Icon = iconOf(note);
  const unread = !note.is_read;
  const action =
    "flex size-8 cursor-pointer items-center justify-center rounded-lg text-muted-foreground outline-none transition-colors hover:bg-background hover:text-foreground focus-visible:ring-2 focus-visible:ring-emerald-600";

  return (
    <li
      className={cn(
        css.note,
        "group relative rounded-xl transition-colors animate-in fade-in slide-in-from-top-1 duration-300 hover:bg-muted motion-reduce:animate-none",
      )}
      style={{
        animationFillMode: "both",
        animationDelay: `${Math.min(order, 8) * 25}ms`,
      }}
    >
      <button
        type="button"
        onClick={() => onOpen(note)}
        className="flex w-full cursor-pointer items-start gap-3 rounded-xl p-2.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-600"
      >
        <span
          className={cn(
            css.rowIcon,
            "relative flex size-9 shrink-0 items-center justify-center rounded-xl",
            unread
              ? TONES[note.severity] || TONES.info
              : "bg-muted text-muted-foreground group-hover:bg-background",
          )}
        >
          <Icon className="size-[18px]" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-start gap-2">
            <span
              className={cn(
                "min-w-0 flex-1 text-sm leading-5",
                unread ? "font-medium text-foreground" : "text-foreground/75",
              )}
            >
              {note.title}
            </span>
            {unread && (
              <span className="mt-1.5 size-2 shrink-0 rounded-full bg-emerald-600">
                <span className="sr-only">Not read</span>
              </span>
            )}
          </span>
          <span className="mt-0.5 line-clamp-2 text-[13px] leading-[18px] text-muted-foreground">
            {note.body}
          </span>
          <span className="mt-1 block text-xs text-muted-foreground">
            {timeOf(new Date(note.created_at))}
          </span>
        </span>
      </button>
      {/* Always there on touch screens, where nothing can be pointed at. */}
      <span className="absolute bottom-1 right-1 flex rounded-lg bg-muted opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100 pointer-coarse:bg-transparent pointer-coarse:opacity-100">
        {unread && (
          <button
            type="button"
            aria-label={`Mark as read: ${note.title}`}
            title="Mark as read"
            onClick={() => onRead(note)}
            className={action}
          >
            <Check className="size-4" />
          </button>
        )}
        <button
          type="button"
          aria-label={`Delete: ${note.title}`}
          title="Delete"
          onClick={() => onDelete(note)}
          className={cn(action, "hover:text-red-600 dark:hover:text-red-400")}
        >
          <Trash2 className="size-4" />
        </button>
      </span>
    </li>
  );
}

function Message({ icon: Icon, title, children }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <span className="flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
        <Icon className="size-6" strokeWidth={1.75} aria-hidden="true" />
      </span>
      <p className="mt-3 text-sm font-medium text-foreground">{title}</p>
      <p className="mt-1 max-w-[240px] text-[13px] leading-[18px] text-muted-foreground">
        {children}
      </p>
    </div>
  );
}

export function NotificationDropdown({ session }) {
  const router = useRouter();
  const socketRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [onlyUnread, setOnlyUnread] = useState(false);
  const [limit, setLimit] = useState(FIRST);
  const token = session?.accessToken;

  const { data: countData, mutate: mutateCount } = useSWR(
    token ? ["/notifications/unread-count", token] : null,
    fetcher,
    { refreshInterval: 60000 },
  );
  const {
    data: listData,
    error,
    mutate: mutateList,
  } = useSWR(
    token
      ? [
          `/notifications?limit=${limit}${onlyUnread ? "&is_read=false" : ""}`,
          token,
        ]
      : null,
    fetcher,
    { keepPreviousData: true },
  );

  const unreadCount = countData?.count || 0;
  const notes = listData?.data || [];
  const hasMore = (listData?.count || 0) > notes.length && limit < MOST;
  const days = ["Today", "Yesterday", "Earlier"]
    .map((day) => ({
      day,
      notes: notes.filter((note) => dayOf(new Date(note.created_at)) === day),
    }))
    .filter((group) => group.notes.length > 0);

  // Real-time WebSocket connection
  useEffect(() => {
    if (session?.accessToken && session?.user?.organization_id) {
      const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL?.replace("/api/v1", "") || "http://localhost:5000";
      const orgId = session.user.organization_id;
      const userBranches = session.user.branches || [];
      const isOrgAdmin = !userBranches || userBranches.length === 0;
      
      if (!socketRef.current) {
        socketRef.current = io(baseUrl, {
          transports: ['websocket'],
          reconnection: true
        });

        socketRef.current.on("connect", () => {
          if (isOrgAdmin) {
            socketRef.current.emit("join_org", orgId);
          } else {
            userBranches.forEach(branch => {
              const branchId = branch.id || branch;
              socketRef.current.emit("join_branch", { orgId, branchId });
            });
          }
        });

        socketRef.current.on("low_stock_alert", () => {
          // Silently update inbox without intrusive toasts
          mutateCount();
          mutateList();
        });

        socketRef.current.on("grn_received", () => {
          // Silently update inbox without intrusive toasts
          mutateCount();
          mutateList();
        });
      }
    }

    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
    };
  }, [session, router, mutateCount, mutateList]);

  const auth = { headers: { Authorization: `Bearer ${token}` } };
  const refresh = () => {
    mutateCount();
    mutateList();
  };

  const change = (next) => {
    setOpen(next);
    if (next) refresh();
    else {
      setLimit(FIRST);
      setOnlyUnread(false);
    }
  };

  const markRead = async (note) => {
    try {
      await api.patch(`/notifications/${note.id}/read`, {}, auth);
      refresh();
    } catch {
      toast.error("Could not mark it as read. Please try again.");
    }
  };

  const openNote = (note) => {
    if (!note.is_read) markRead(note);
    if (note.action_url) {
      change(false);
      openLink(note.action_url, router);
    }
  };

  const markAllRead = async () => {
    try {
      await api.patch("/notifications/read-all", {}, auth);
      refresh();
    } catch {
      toast.error("Could not mark them as read. Please try again.");
    }
  };

  const restore = async (note) => {
    try {
      await api.post(`/notifications/${note.id}/restore`, {}, auth);
      refresh();
    } catch {
      toast.error("Could not bring it back. Please try again.");
    }
  };

  const remove = async (note) => {
    try {
      await api.delete(`/notifications/${note.id}`, auth);
      refresh();
      toast.success("Notification deleted", {
        action: { label: "Undo", onClick: () => restore(note) },
      });
    } catch {
      toast.error("Could not delete it. Please try again.");
    }
  };

  let order = 0;

  return (
    <Popover open={open} onOpenChange={change}>
      <PopoverTrigger asChild>
        <Button
          id="dashboard-notifications"
          aria-label={
            unreadCount > 0
              ? `Notifications, ${unreadCount} new`
              : "Notifications"
          }
          variant="ghost"
          size="icon"
          className={cn(
            css.bell,
            unreadCount > 0 && css.bellNew,
            "relative shrink-0 text-muted-foreground hover:text-foreground data-[state=open]:bg-accent data-[state=open]:text-foreground",
          )}
        >
          <Bell className="size-5" />
          {unreadCount > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-background bg-red-600 px-1 text-[11px] font-medium leading-none text-white">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </Button>
      </PopoverTrigger>

      <PopoverContent
        align="end"
        sideOffset={8}
        collisionPadding={8}
        aria-label="Notifications"
        className="flex max-h-[min(600px,var(--radix-popover-content-available-height))] w-[400px] max-w-[calc(100vw-1rem)] flex-col overflow-hidden rounded-2xl p-0"
      >
        <div className="shrink-0 border-b border-border px-4 pb-3 pt-3">
          <div className="flex h-8 items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-foreground">
              Notifications
            </h2>
            {unreadCount > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={markAllRead}
                className="-mr-2 h-8 gap-1.5 px-2 text-[13px] font-normal text-emerald-700 hover:text-emerald-800 dark:text-emerald-400 dark:hover:text-emerald-300"
              >
                <CheckCheck className="size-4" />
                Mark all as read
              </Button>
            )}
          </div>
          <div className="mt-2.5 grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
            {[false, true].map((unread) => (
              <button
                key={String(unread)}
                type="button"
                aria-pressed={onlyUnread === unread}
                onClick={() => {
                  setOnlyUnread(unread);
                  setLimit(FIRST);
                }}
                className={cn(
                  "h-8 cursor-pointer rounded-lg text-[13px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-emerald-600",
                  onlyUnread === unread
                    ? "bg-background font-medium text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {unread
                  ? `Not read${unreadCount > 0 ? ` (${unreadCount})` : ""}`
                  : "All"}
              </button>
            ))}
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2 thin-scrollbar">
          {!listData && error ? (
            <Message icon={WifiOff} title="Could not load notifications">
              Check your internet, then open this again.
            </Message>
          ) : !listData ? (
            <div role="status" aria-label="Loading notifications">
              {[1, 2, 3, 4].map((row) => (
                <div key={row} className="flex gap-3 p-2.5">
                  <div className="size-9 shrink-0 animate-pulse rounded-xl bg-muted" />
                  <div className="flex-1 space-y-2 pt-1">
                    <div className="h-3.5 w-1/2 animate-pulse rounded bg-muted" />
                    <div className="h-3 w-5/6 animate-pulse rounded bg-muted" />
                  </div>
                </div>
              ))}
            </div>
          ) : notes.length === 0 ? (
            <Message
              icon={onlyUnread ? CheckCheck : BellOff}
              title={onlyUnread ? "You have read everything" : "Nothing here yet"}
            >
              Low stock, expiring items and other news about your shop will show
              here.
            </Message>
          ) : (
            days.map((group) => (
              <section key={group.day} className="pb-1">
                <h3 className="px-2.5 pb-1 pt-2 text-[13px] text-muted-foreground">
                  {group.day}
                </h3>
                <ul className="space-y-0.5">
                  {group.notes.map((note) => (
                    <Note
                      key={note.id}
                      note={note}
                      order={order++}
                      onOpen={openNote}
                      onRead={markRead}
                      onDelete={remove}
                    />
                  ))}
                </ul>
              </section>
            ))
          )}
          {hasMore && (
            <Button
              variant="ghost"
              onClick={() => setLimit(MOST)}
              className="mt-1 h-10 w-full rounded-xl text-[13px] font-normal"
            >
              Show older ones
            </Button>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
