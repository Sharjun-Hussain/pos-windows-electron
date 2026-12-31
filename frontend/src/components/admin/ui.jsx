import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  PauseCircle,
  RefreshCw,
} from "lucide-react";
import Link from "next/link";
import { CUSTOMER_STATES } from "@/lib/platform";
import { cn } from "@/lib/utils";

export const cardClass =
  "rounded-xl border border-border/80 bg-card text-card-foreground shadow-[0_1px_2px_rgba(0,0,0,0.03)] dark:shadow-none";

export const primaryButton =
  "inline-flex h-8.5 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 text-[13px] font-medium text-white shadow-xs transition-colors hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 active:scale-[0.99] disabled:pointer-events-none disabled:opacity-50 dark:bg-emerald-600 dark:hover:bg-emerald-500 dark:focus-visible:ring-offset-background";

export const quietButton =
  "inline-flex h-8.5 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-border bg-card px-3 text-[13px] font-medium text-foreground transition-colors hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 disabled:pointer-events-none disabled:opacity-50";

export const dangerButton =
  "inline-flex h-8.5 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-rose-600 px-3.5 text-[13px] font-medium text-white shadow-xs transition-colors hover:bg-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600 disabled:pointer-events-none disabled:opacity-50";

export const inputClass =
  "h-8.5 w-full rounded-lg border border-border bg-background px-3 text-[13px] text-foreground placeholder:text-muted-foreground transition-colors focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/15 disabled:cursor-not-allowed disabled:opacity-60";

export function AdminPage({
  title,
  text,
  icon: Icon,
  badge,
  meta,
  action,
  maxWidth = "max-w-[1440px]",
  children,
}) {
  return (
    <div
      className={cn(
        "mx-auto w-full animate-page-enter px-4 py-4 sm:px-5 lg:px-6 lg:py-5",
        maxWidth,
      )}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          {Icon && (
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
              <Icon className="size-[18px]" aria-hidden="true" />
            </span>
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-lg font-semibold tracking-tight text-foreground sm:text-[19px]">
                {title}
              </h1>
              {badge}
            </div>
            {(text || meta) && (
              <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[12px] text-muted-foreground">
                {text && <span>{text}</span>}
                {meta}
              </p>
            )}
          </div>
        </div>
        {action && (
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {action}
          </div>
        )}
      </div>
      {children}
    </div>
  );
}

const KPI_TONES = {
  emerald: {
    iconWrap:
      "border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
    bar: "bg-emerald-500",
    note: "text-emerald-700 dark:text-emerald-400",
    ring: "hover:border-emerald-500/40",
  },
  blue: {
    iconWrap:
      "border-blue-500/20 bg-blue-500/10 text-blue-700 dark:text-blue-400",
    bar: "bg-blue-500",
    note: "text-blue-700 dark:text-blue-400",
    ring: "hover:border-blue-500/40",
  },
  amber: {
    iconWrap:
      "border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-400",
    bar: "bg-amber-500",
    note: "text-amber-700 dark:text-amber-400",
    ring: "hover:border-amber-500/45",
  },
  rose: {
    iconWrap:
      "border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-400",
    bar: "bg-rose-500",
    note: "text-rose-700 dark:text-rose-400",
    ring: "hover:border-rose-500/45",
  },
  slate: {
    iconWrap: "border-border bg-muted text-muted-foreground",
    bar: "bg-slate-400 dark:bg-slate-500",
    note: "text-muted-foreground",
    ring: "hover:border-foreground/20",
  },
};

export function KpiCard({
  label,
  value,
  sublabel,
  hint,
  icon: Icon,
  tone = "slate",
  progress,
  href,
  pulse,
  active,
  onClick,
  className,
}) {
  const t = KPI_TONES[tone] || KPI_TONES.slate;
  const pct =
    typeof progress === "number"
      ? Math.max(0, Math.min(100, Math.round(progress)))
      : null;

  const content = (
    <div className="flex h-full flex-col justify-between gap-2.5">
      <div className="flex items-start justify-between gap-2.5">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {label}
            </span>
            {pulse && (
              <span className="relative flex size-2 shrink-0">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-75" />
                <span className="relative inline-flex size-2 rounded-full bg-rose-500" />
              </span>
            )}
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-[22px] font-bold leading-none tracking-tight text-foreground tabular-nums">
              {value}
            </span>
            {sublabel && (
              <span className="truncate text-[11px] font-medium text-muted-foreground tabular-nums">
                {sublabel}
              </span>
            )}
          </div>
        </div>
        {Icon && (
          <span
            className={cn(
              "flex size-8 shrink-0 items-center justify-center rounded-lg border",
              t.iconWrap,
            )}
          >
            <Icon className="size-4" aria-hidden="true" />
          </span>
        )}
      </div>

      <div className="space-y-1.5">
        {pct !== null && (
          <div className="h-1 w-full overflow-hidden rounded-full bg-muted">
            <div
              className={cn(
                "h-full rounded-full transition-all duration-500",
                t.bar,
              )}
              style={{ width: `${pct}%` }}
            />
          </div>
        )}
        {hint && (
          <p
            className={cn(
              "truncate text-[11.5px] font-medium",
              pulse ? t.note : "text-muted-foreground",
            )}
          >
            {hint}
          </p>
        )}
      </div>
    </div>
  );

  const box = cn(
    cardClass,
    "block w-full p-3.5 text-left transition-all duration-150",
    active && "border-emerald-500/60 ring-1 ring-emerald-500/25",
    (href || onClick) && cn("cursor-pointer", t.ring),
    className,
  );

  if (href) {
    return (
      <Link
        href={href}
        className={cn(
          box,
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600",
        )}
      >
        {content}
      </Link>
    );
  }
  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={cn(
          box,
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600",
        )}
      >
        {content}
      </button>
    );
  }
  return <div className={box}>{content}</div>;
}

export function Panel({
  title,
  note,
  icon: Icon,
  href,
  linkText = "View all",
  action,
  footer,
  bodyClassName,
  children,
  className,
}) {
  return (
    <section
      className={cn(
        cardClass,
        "flex min-w-0 flex-col overflow-hidden",
        className,
      )}
    >
      {(title || action || href) && (
        <header className="flex items-center justify-between gap-3 border-b border-border/60 bg-muted/20 px-4 py-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            {Icon && (
              <span className="flex size-7 shrink-0 items-center justify-center rounded-md border border-border/80 bg-background text-muted-foreground">
                <Icon className="size-3.5" aria-hidden="true" />
              </span>
            )}
            <div className="min-w-0">
              <h2 className="truncate text-[13.5px] font-semibold tracking-tight text-foreground">
                {title}
              </h2>
              {note && (
                <p className="truncate text-[11px] text-muted-foreground">
                  {note}
                </p>
              )}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {action}
            {href && (
              <Link
                href={href}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[12px] font-medium text-emerald-700 transition-colors hover:bg-emerald-500/10 dark:text-emerald-400"
              >
                {linkText}
                <ArrowRight className="size-3" />
              </Link>
            )}
          </div>
        </header>
      )}
      <div className={cn("min-w-0 flex-1 p-4", bodyClassName)}>{children}</div>
      {footer && (
        <footer className="border-t border-border/60 bg-muted/15 px-4 py-2 text-[11px] text-muted-foreground">
          {footer}
        </footer>
      )}
    </section>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center px-4 py-8 text-center",
        className,
      )}
    >
      {Icon && (
        <span className="mb-2.5 flex size-9 items-center justify-center rounded-lg border border-border/70 bg-muted/60 text-muted-foreground">
          <Icon className="size-4" aria-hidden="true" />
        </span>
      )}
      <p className="text-[13px] font-medium text-foreground">{title}</p>
      {description && (
        <p className="mt-0.5 max-w-xs text-[12px] text-muted-foreground">
          {description}
        </p>
      )}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

const ICONS = {
  good: CheckCircle2,
  info: Clock,
  bad: AlertTriangle,
  muted: PauseCircle,
};
const TONES = {
  good: "border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  info: "border-blue-500/20 bg-blue-500/10 text-blue-700 dark:text-blue-400",
  bad: "border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-400",
  muted: "border-border bg-muted text-muted-foreground",
};

export function StateBadge({ state, className }) {
  const s = CUSTOMER_STATES[state] || CUSTOMER_STATES.active;
  const Icon = ICONS[s.tone];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-1.5 py-0.5 text-[11px] font-semibold",
        TONES[s.tone],
        className,
      )}
    >
      <Icon className="size-3 shrink-0" aria-hidden="true" />
      {s.label}
    </span>
  );
}

export function LoadError({ error, onRetry }) {
  const old = error?.status === 404;
  return (
    <div className={cn(cardClass, "px-6 py-10 text-center")}>
      <span className="mx-auto mb-3 flex size-10 items-center justify-center rounded-xl border border-amber-500/25 bg-amber-500/10 text-amber-600 dark:text-amber-400">
        <AlertTriangle className="size-5" aria-hidden="true" />
      </span>
      <p className="text-[14px] font-semibold text-foreground">
        {old ? "The server needs the new update" : "Couldn't load this data"}
      </p>
      <p className="mx-auto mt-1 max-w-md text-[12.5px] text-muted-foreground">
        {old
          ? "This page is ready, but the API it talks to doesn't have the admin dashboard endpoint yet."
          : error?.message}
      </p>
      <button
        type="button"
        onClick={() => onRetry()}
        className={cn(quietButton, "mt-4")}
      >
        <RefreshCw className="size-3.5" /> Try again
      </button>
    </div>
  );
}

export const Blank = ({ className }) => (
  <div
    className={cn(
      "animate-skeleton-shimmer rounded-xl border border-border/50 bg-muted/60",
      className,
    )}
  />
);

export const initials = (name) =>
  String(name || "?")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("") || "?";
