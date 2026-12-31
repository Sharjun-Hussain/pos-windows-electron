"use client";

import { Check, Eye, EyeOff, Monitor, Smartphone } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  agoOf,
  Failed,
  fromOf,
  Group,
  Groups,
  messageOf,
  Row,
  useApi,
  usePart,
  Waiting,
} from "./parts";
import TwoStep from "./TwoStep";

function PasswordInput({ id, label, error, ...input }) {
  const [shown, setShown] = useState(false);
  const Icon = shown ? EyeOff : Eye;
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input
          id={id}
          type={shown ? "text" : "password"}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          className="h-10 pr-11"
          {...input}
        />
        <button
          type="button"
          aria-label={shown ? "Hide password" : "Show password"}
          onClick={() => setShown(!shown)}
          className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
        >
          <Icon className="h-4 w-4" />
        </button>
      </div>
      {error && (
        <p
          id={`${id}-error`}
          role="alert"
          className="text-[13px] font-medium text-destructive"
        >
          {error}
        </p>
      )}
    </div>
  );
}

function ChangePassword({ email, onDone }) {
  const [open, setOpen] = useState(false);
  const { call } = useApi();
  const { data } = usePart("/auth/password-policy");
  const policy = data || { minLength: 8 };
  const [old, setOld] = useState("");
  const [next, setNext] = useState("");
  const [error, setError] = useState({});
  const [busy, setBusy] = useState(false);

  const rules = [
    [`${policy.minLength} or more characters`, next.length >= policy.minLength],
    policy.requireNumber && ["A number", /\d/.test(next)],
    policy.requireSymbol && [
      "A symbol, like ! or #",
      /[^A-Za-z0-9]/.test(next),
    ],
  ].filter(Boolean);

  const close = () => {
    setOld("");
    setNext("");
    setError({});
    setOpen(false);
  };
  const save = async (event) => {
    event.preventDefault();
    if (!old) return setError({ old: "Enter your current password." });
    if (rules.some(([, met]) => !met))
      return setError({
        next: "The new password needs everything in the list.",
      });
    if (old === next)
      return setError({
        next: "This is your current password. Choose a new one.",
      });
    setError({});
    setBusy(true);
    try {
      await call("put", "/auth/me", {
        current_password: old,
        new_password: next,
      });
      close();
      toast.success("Password changed. Your other devices were signed out.");
      onDone();
    } catch (e) {
      const message = messageOf(e);
      setError(
        /current password/i.test(message)
          ? { old: message }
          : { next: message },
      );
    } finally {
      setBusy(false);
    }
  };
  const mailLink = async () => {
    try {
      await call("post", "/auth/forgot-password", { email });
      toast.success(`We sent a link to ${email}. It works for 1 hour.`);
    } catch (e) {
      toast.error(messageOf(e, "The email was not sent. Please try again."));
    }
  };

  if (!open)
    return (
      <div>
        <Button type="button" variant="outline" onClick={() => setOpen(true)}>
          Change password
        </Button>
      </div>
    );
  return (
    <form onSubmit={save} noValidate className="space-y-4">
      {/* Password managers need to know whose password this is. */}
      <input
        type="hidden"
        name="username"
        autoComplete="username"
        value={email || ""}
        readOnly
      />
      <PasswordInput
        id="old-password"
        label="Current password"
        autoComplete="current-password"
        autoFocus
        value={old}
        error={error.old}
        onChange={(e) => {
          setOld(e.target.value);
          setError({});
        }}
      />
      <PasswordInput
        id="new-password"
        label="New password"
        autoComplete="new-password"
        value={next}
        error={error.next}
        onChange={(e) => {
          setNext(e.target.value);
          setError({});
        }}
      />
      <ul className="space-y-1 text-[13px]">
        {rules.map(([text, met]) => (
          <li
            key={text}
            className={cn(
              "flex items-center gap-2",
              met
                ? "text-emerald-700 dark:text-emerald-400"
                : "text-muted-foreground",
            )}
          >
            <Check className={cn("h-3.5 w-3.5", !met && "opacity-40")} />
            {text}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={busy || !(old || next)}>
          {busy ? "Saving…" : "Save password"}
        </Button>
        <Button type="button" variant="ghost" disabled={busy} onClick={close}>
          Cancel
        </Button>
      </div>
      <button
        type="button"
        onClick={mailLink}
        className="text-left text-[13px] text-muted-foreground underline underline-offset-4 hover:text-foreground"
      >
        Forgot it, or never set one? Email me a link
      </button>
    </form>
  );
}

function Devices({ part, onActivity }) {
  const { call } = useApi();
  const [busy, setBusy] = useState(null);
  const [all, setAll] = useState(false);
  const { data, failed, load } = part;
  if (failed || !data)
    return (
      <div className="pt-5">
        {failed ? <Failed onRetry={load} /> : <Waiting />}
      </div>
    );

  const devices = [...data.tokens].sort((a, b) => b.is_current - a.is_current);
  const end = async (id) => {
    setBusy(id);
    try {
      await call(
        "post",
        id === "others"
          ? "/auth/sessions/revoke-others"
          : `/auth/sessions/${id}/revoke`,
      );
      toast.success(
        id === "others"
          ? "All other devices are signed out"
          : "Device signed out",
      );
      onActivity();
    } catch (e) {
      toast.error(messageOf(e));
    } finally {
      await load();
      setBusy(null);
    }
  };

  const shown = all ? devices : devices.slice(0, 4);
  return (
    <>
      <ul className="divide-y divide-border/60">
        {shown.map((device) => {
          const Icon = /iOS|Android/.test(device.device) ? Smartphone : Monitor;
          return (
            <li key={device.id} className="flex items-center gap-4 py-4">
              <Icon className="h-5 w-5 shrink-0 text-muted-foreground" />
              <div className="min-w-0 flex-1 text-sm">
                <p className="font-medium">{device.device}</p>
                <p className="mt-0.5 text-[13px] text-muted-foreground">
                  {device.is_current ? (
                    <span className="font-medium text-emerald-700 dark:text-emerald-400">
                      This device
                    </span>
                  ) : (
                    `Last used ${agoOf(device.last_used_at)}`
                  )}
                  {fromOf(device.ip)}
                </p>
              </div>
              {!device.is_current && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={Boolean(busy)}
                  aria-label={`Sign out ${device.device}`}
                  onClick={() => end(device.id)}
                >
                  Sign out
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      {devices.length > 2 && (
        <div className="flex flex-wrap gap-2 border-t border-border/60 pt-4">
          <Button
            size="sm"
            variant="outline"
            disabled={Boolean(busy)}
            onClick={() => end("others")}
          >
            Sign out all other devices
          </Button>
          {devices.length > shown.length && (
            <Button size="sm" variant="ghost" onClick={() => setAll(true)}>
              Show all {devices.length} devices
            </Button>
          )}
        </div>
      )}
    </>
  );
}

export default function SecurityTab({ onActivity }) {
  const me = usePart("/auth/me").data?.user;
  const devices = usePart("/auth/sessions");
  return (
    <Groups>
      <Group
        title="Security"
        note="How you log in, and where you are logged in."
      >
        <Row label="Password" hint="Changing it signs out your other devices.">
          <ChangePassword
            email={me?.email}
            onDone={() => {
              devices.load();
              onActivity();
            }}
          />
        </Row>
        <Row
          label="Two-step login"
          hint="Asks for a code from your phone after your password or Google."
        >
          <TwoStep onActivity={onActivity} />
        </Row>
      </Group>
      <Group
        title="Where you're logged in"
        note="See one you don't know? Sign it out, then change your password."
      >
        <Devices part={devices} onActivity={onActivity} />
      </Group>
    </Groups>
  );
}
