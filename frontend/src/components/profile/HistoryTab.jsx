"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { dateOf, Failed, Group, timeOf, useApi, Waiting } from "./parts";

const FILTERS = [
  ["all", "Everything"],
  ["logins", "Logins"],
  ["failed", "Failed logins"],
  ["changes", "Account changes"],
];
const KINDS = {
  LOGIN: "Logged in",
  LOGOUT: "Logged out",
  PASSWORD_CHANGE: "Password changed",
  PASSWORD_RESET: "Password reset by email link",
  PROFILE_UPDATE: "Profile details changed",
  TOTP_ENABLE: "Two-step login turned on",
  TOTP_DISABLE: "Two-step login turned off",
  BACKUP_CODES: "New backup codes made",
  SESSION_REVOKE: "Another device signed out",
};
const REASONS = {
  "Invalid password": "wrong password",
  "Invalid authenticator code": "wrong code",
  "Authenticator code required": "no code entered",
};

/** The address, or plain words when it was this very computer. */
const placeOf = (ip) =>
  /^(::1|127\.|::ffff:127\.)/.test(ip || "") ? "This computer" : ip;

const dayOf = (iso) => {
  const day = dateOf(iso);
  if (day === dateOf(Date.now())) return "Today";
  if (day === dateOf(Date.now() - 86400000)) return "Yesterday";
  return day;
};

export default function HistoryTab({ changes }) {
  const { call, ready } = useApi();
  const [show, setShow] = useState("all");
  const [list, setList] = useState(null); // { items, page, more }
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  // Only the newest request may fill the list.
  const latest = useRef(0);

  const load = useCallback(
    async (page) => {
      latest.current += 1;
      const mine = latest.current;
      setBusy(true);
      try {
        const data = await call("get", "/auth/me/activity", undefined, {
          show,
          page,
          limit: 20,
        });
        if (mine !== latest.current) return;
        setFailed(false);
        setList((old) => {
          const kept = page > 1 ? old.items : [];
          const known = new Set(kept.map((item) => item.id));
          return {
            items: [
              ...kept,
              ...data.activity.filter((item) => !known.has(item.id)),
            ],
            page,
            more: data.has_more,
          };
        });
      } catch {
        if (mine === latest.current) setFailed(true);
      } finally {
        if (mine === latest.current) setBusy(false);
      }
    },
    [call, show],
  );
  // biome-ignore lint/correctness/useExhaustiveDependencies: a security change adds rows
  useEffect(() => {
    if (ready) load(1);
  }, [ready, load, changes]);

  return (
    <Group
      title="Login history"
      note="Don't recognise one? Change your password in Security."
    >
      <fieldset className="flex flex-wrap gap-1 border-b border-border/60 py-3">
        <legend className="sr-only">What to show</legend>
        {FILTERS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={show === id}
            onClick={() => {
              if (id === show) return;
              setList(null);
              setShow(id);
            }}
            className={cn(
              "h-9 rounded-lg px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500",
              show === id
                ? "bg-muted text-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {label}
          </button>
        ))}
      </fieldset>
      {!list && (
        <div className="pt-5">
          {failed ? <Failed onRetry={() => load(1)} /> : <Waiting rows={5} />}
        </div>
      )}
      {list?.items.length === 0 && (
        <p className="py-12 text-center text-sm text-muted-foreground">
          {show === "failed" ? "No failed logins. Good." : "Nothing here yet."}
        </p>
      )}
      {list?.items.length > 0 && (
        <table className="w-full table-fixed text-left text-sm">
          <thead className="text-[13px] text-muted-foreground max-sm:sr-only">
            <tr className="border-b border-border/60">
              <th className="w-[40%] py-2.5 pr-4 font-medium">What happened</th>
              <th className="py-2.5 pr-4 font-medium">Device</th>
              <th className="w-[21%] py-2.5 pr-4 font-medium">IP address</th>
              <th className="w-[19%] py-2.5 text-right font-medium">When</th>
            </tr>
          </thead>
          <tbody>
            {list.items.map((item) => {
              const bad = item.status === "failure";
              const why = REASONS[item.reason];
              return (
                <tr
                  key={item.id}
                  className="border-b border-border/60 align-top last:border-b-0 max-sm:grid max-sm:grid-cols-[minmax(0,1fr)_auto] max-sm:gap-y-0.5 max-sm:py-3 sm:[&>td]:py-3"
                >
                  <td
                    className={cn(
                      "break-words pr-4 font-medium",
                      bad && "text-destructive",
                    )}
                  >
                    {bad
                      ? `Login failed${why ? `, ${why}` : ""}`
                      : KINDS[item.action] || item.description}
                  </td>
                  <td className="break-words pr-4 text-muted-foreground max-sm:text-[13px]">
                    {item.device}
                  </td>
                  <td className="break-words text-muted-foreground max-sm:text-right max-sm:text-[13px] sm:pr-4">
                    {placeOf(item.ip)}
                  </td>
                  <td className="text-right text-muted-foreground max-sm:col-start-2 max-sm:row-start-1 max-sm:text-[13px]">
                    <time dateTime={item.at} className="tabular-nums">
                      {dayOf(item.at)}, {timeOf(item.at)}
                    </time>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {failed && list && (
        <div className="mt-4">
          <Failed onRetry={() => load(list.page + 1)} />
        </div>
      )}
      {list?.more && !failed && (
        <div className="border-t border-border/60 pt-4">
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => load(list.page + 1)}
          >
            {busy ? "Loading…" : "Show more"}
          </Button>
        </div>
      )}
    </Group>
  );
}
