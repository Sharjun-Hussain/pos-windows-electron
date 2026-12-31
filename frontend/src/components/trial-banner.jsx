"use client";

import { parseISO } from "date-fns";
import { X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { useState } from "react";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { cn } from "@/lib/utils";

const DAY = 86400000;

const dayOf = (value) =>
  new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

// Calm at first, louder as the end comes closer.
const TONES = {
  calm: {
    bar: "bg-violet-700 text-white",
    count: "bg-white text-violet-800",
    button: "bg-white text-violet-800 hover:bg-violet-100",
  },
  soon: {
    bar: "bg-amber-400 text-amber-950",
    count: "bg-amber-950 text-amber-50",
    button: "bg-amber-950 text-amber-50 hover:bg-amber-900",
  },
  last: {
    bar: "bg-red-700 text-white",
    count: "bg-white text-red-800",
    button: "bg-white text-red-800 hover:bg-red-100",
  },
};

function Bar({ tone, count, title, text, href, action, onClose }) {
  const look = TONES[tone];
  return (
    <div
      role="status"
      className={cn(
        "flex w-full animate-in items-center gap-3 px-4 py-2 fade-in slide-in-from-top-2 duration-500 motion-reduce:animate-none sm:px-6",
        look.bar,
      )}
    >
      {count > 0 && (
        <span
          aria-hidden="true"
          className={cn(
            "flex h-8 min-w-8 shrink-0 items-center justify-center rounded-lg px-1.5 text-base font-bold tabular-nums",
            look.count,
          )}
        >
          {count}
        </span>
      )}
      <p className="min-w-0 flex-1 text-sm leading-5">
        <strong className="font-semibold">
          {count > 0 && <span className="sr-only">{count} </span>}
          {title}
        </strong>
        <span className={cn("ml-2", tone === "calm" && "hidden md:inline")}>
          {text}
        </span>
      </p>
      {href && (
        <Link
          href={href}
          className={cn(
            "shrink-0 rounded-lg px-4 py-2 text-[13px] font-semibold leading-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current focus-visible:ring-offset-2 focus-visible:ring-offset-transparent",
            look.button,
          )}
        >
          {action}
        </Link>
      )}
      {onClose && (
        <button
          type="button"
          aria-label="Hide until tomorrow"
          title="Hide until tomorrow"
          onClick={onClose}
          className="-mr-2 shrink-0 rounded-md p-2 transition-colors hover:bg-black/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

const HIDDEN_ON = "trial-bar-hidden-on";
const today = () => new Date().toDateString();
const hiddenToday = () => {
  try {
    return localStorage.getItem(HIDDEN_ON) === today();
  } catch {
    return false;
  }
};

/** Tells the shop about its free trial, or that a paid plan is about to end. */
export function TrialBanner() {
  const { business } = useAppSettings();
  const { data: session } = useSession();
  const pathname = usePathname();
  const [hidden, setHidden] = useState(hiddenToday);

  const end = business?.subscription_expiry_date;
  if (!end || business.is_master) return null;

  const isOwner = (session?.user?.roles || []).some(
    (role) => (role?.name || role) === "Organization Admin",
  );
  const left = Math.ceil((parseISO(end) - Date.now()) / DAY);

  if (business.subscription_status === "Trial") {
    // The subscription pages already say this, with the plans next to it.
    if (pathname.startsWith("/subscription")) return null;
    // It can be hidden for a day, but not in the last 3 days.
    const canHide = left > 3;
    if (hidden && canHide) return null;
    return (
      <Bar
        tone={left <= 1 ? "last" : left <= 5 ? "soon" : "calm"}
        count={left}
        title={
          left > 0
            ? `${left === 1 ? "day" : "days"} left in your free trial`
            : "Your free trial has ended"
        }
        text={
          !isOwner
            ? "Ask your shop's admin to choose a plan."
            : left <= 5
              ? "Choose a plan so your shop does not stop. Your data stays safe."
              : "Like it? Choose the plan that fits your shop."
        }
        href={isOwner ? "/subscription/change-plan" : null}
        action="Choose a plan"
        onClose={
          canHide
            ? () => {
                setHidden(true);
                try {
                  localStorage.setItem(HIDDEN_ON, today());
                } catch {
                  // Private windows may refuse; it is hidden until a reload.
                }
              }
            : null
        }
      />
    );
  }

  if (
    business.subscription_status !== "Active" ||
    business.billing_cycle === "Lifetime" ||
    !isOwner ||
    left > 7
  )
    return null;
  const over = parseISO(end) < Date.now();
  return (
    <Bar
      tone={over ? "last" : "soon"}
      title={`Your plan ${over ? "ended" : "ends"} on ${dayOf(end)}.`}
      text={
        over
          ? `Your shop stays open until ${dayOf(business.subscription_locks_at || end)}.`
          : "Renew now so your shop does not stop."
      }
      href="/subscription"
      action="Renew"
    />
  );
}
