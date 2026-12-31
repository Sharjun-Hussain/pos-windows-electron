"use client";

import axios from "axios";
import { Copy, Download } from "lucide-react";
import { useSession } from "next-auth/react";
import { QRCodeSVG } from "qrcode.react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const API = process.env.NEXT_PUBLIC_API_BASE_URL;
const digits = (value) => value.replace(/\D/g, "").slice(0, 6);
const copy = (text, message) =>
  navigator.clipboard?.writeText(text).then(
    () => toast.success(message),
    () => toast.error("Copy did not work. Select the text instead."),
  );

const Box = ({ title, children }) => (
  <div className="space-y-3 rounded-lg bg-muted/60 p-4">
    <p className="text-sm font-semibold">{title}</p>
    {children}
  </div>
);

function BackupCodes({ codes, onDone }) {
  const text = codes.join("\n");
  const download = () => {
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "backup-codes.txt";
    link.click();
    URL.revokeObjectURL(url);
  };
  return (
    <Box title="Save your backup codes">
      <p className="text-[13px] text-muted-foreground">
        Lost your phone? One of these gets you in. Each works once. You will not
        see them again.
      </p>
      <ul className="grid grid-cols-2 gap-2 font-mono text-sm font-semibold">
        {codes.map((code) => (
          <li
            key={code}
            className="rounded-lg border border-border bg-background px-3 py-1.5 text-center"
          >
            {code}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="outline"
          onClick={() => copy(text, "Codes copied")}
        >
          <Copy className="h-3.5 w-3.5" /> Copy
        </Button>
        <Button size="sm" variant="outline" onClick={download}>
          <Download className="h-3.5 w-3.5" /> Download
        </Button>
        <Button size="sm" onClick={onDone}>
          I saved them
        </Button>
      </div>
    </Box>
  );
}

/** Two-step login: turn on, backup codes, turn off. */
export default function TwoStep({ onActivity }) {
  const { data: session } = useSession();
  const token = session?.accessToken;
  const [status, setStatus] = useState(null); // { enabled, backup_codes_left }
  const [failed, setFailed] = useState(false);
  const [setup, setSetup] = useState(null);
  const [codes, setCodes] = useState(null);
  // What to do once the password is typed: "setup" | "codes" | "off"
  const [asking, setAsking] = useState(null);
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);

  const api = useCallback(
    async (method, path, data) => {
      const res = await axios({
        method,
        url: `${API}/auth/2fa/${path}`,
        headers: { Authorization: `Bearer ${token}` },
        data,
      });
      return res.data.data;
    },
    [token],
  );

  const load = useCallback(async () => {
    try {
      setStatus(await api("get", "status"));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [api]);
  useEffect(() => {
    if (token) load();
  }, [token, load]);

  const run = async (what, body = {}) => {
    setBusy(true);
    try {
      if (what === "setup") setSetup(await api("post", "setup", body));
      if (what === "enable")
        setCodes((await api("post", "enable", body)).backup_codes);
      if (what === "codes")
        setCodes((await api("post", "backup-codes", body)).backup_codes);
      if (what === "off") {
        await api("post", "disable", body);
        toast.success("Two-step login is off");
      }
      setAsking(null);
      setPassword("");
      setCode("");
      if (what !== "setup") {
        setSetup(null);
        await load();
        onActivity?.();
      }
    } catch (e) {
      const data = e.response?.data;
      if (data?.errors?.needs_password && asking !== what) setAsking(what);
      else toast.error(data?.message || "That did not work. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  if (failed)
    return (
      <p role="alert" className="text-sm text-muted-foreground">
        Could not load this.{" "}
        <button
          type="button"
          onClick={load}
          className="font-semibold underline"
        >
          Try again
        </button>
      </p>
    );
  if (!status) return <div className="h-9 animate-pulse rounded-lg bg-muted" />;

  const on = status.enabled;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <p className="mr-auto flex min-h-9 items-center gap-2 text-sm">
          <span
            aria-hidden="true"
            className={cn(
              "h-2 w-2 rounded-full",
              on ? "bg-emerald-600" : "bg-amber-500",
            )}
          />
          <strong className="font-medium">{on ? "On" : "Off"}</strong>
          {on && (
            <span className="text-muted-foreground">
              {status.backup_codes_left} backup codes left
            </span>
          )}
        </p>
        {!on && !setup && (
          <Button disabled={busy} onClick={() => run("setup")}>
            Turn on
          </Button>
        )}
        {on && !codes && (
          <>
            <Button
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => run("codes")}
            >
              New backup codes
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="text-destructive"
              disabled={busy}
              onClick={() => setAsking("off")}
            >
              Turn off
            </Button>
          </>
        )}
      </div>

      {asking && (
        <Box title="Is it you?">
          <form
            className="flex flex-wrap items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              run(asking, {
                password: password || undefined,
                code: code || undefined,
              });
            }}
          >
            <Input
              type="password"
              autoComplete="current-password"
              aria-label="Your password"
              placeholder="Your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="min-w-[160px] flex-1"
            />
            {asking === "off" && (
              <Input
                aria-label="Code from your app, or a backup code"
                placeholder="or a code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="w-36"
              />
            )}
            <Button
              size="sm"
              type="submit"
              variant={asking === "off" ? "destructive" : "default"}
              disabled={busy || !(password || code)}
            >
              {asking === "off" ? "Turn off" : "Continue"}
            </Button>
            <Button
              size="sm"
              type="button"
              variant="ghost"
              onClick={() => {
                setAsking(null);
                setPassword("");
                setCode("");
              }}
            >
              Cancel
            </Button>
          </form>
          {asking !== "off" && (
            <p className="text-[13px] text-muted-foreground">
              Only use Google to log in? Log out, log in again, and come back
              here within 10 minutes.
            </p>
          )}
        </Box>
      )}

      {setup && !on && (
        <Box title="1. Scan this with your authenticator app">
          <div className="flex flex-wrap items-center gap-4">
            <div className="rounded-xl bg-white p-3">
              <QRCodeSVG value={setup.otpauth_url} size={148} level="M" />
            </div>
            <div className="min-w-0 flex-1 space-y-2">
              <p className="text-[13px] text-muted-foreground">
                Cannot scan? Type this key into the app:
              </p>
              <button
                type="button"
                onClick={() => copy(setup.secret, "Key copied")}
                className="break-all text-left font-mono text-sm font-semibold"
              >
                {setup.secret.replace(/(.{4})/g, "$1 ").trim()}
              </button>
            </div>
          </div>
          <p className="text-sm font-semibold">
            2. Type the 6-digit code it shows
          </p>
          <form
            className="flex flex-wrap gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              run("enable", { code });
            }}
          >
            <Input
              aria-label="6-digit code"
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="123456"
              value={code}
              onChange={(e) => setCode(digits(e.target.value))}
              className="w-36 text-center font-mono"
            />
            <Button
              size="sm"
              type="submit"
              disabled={busy || code.length !== 6}
            >
              Turn on
            </Button>
            <Button
              size="sm"
              type="button"
              variant="ghost"
              onClick={() => {
                setSetup(null);
                setCode("");
              }}
            >
              Cancel
            </Button>
          </form>
        </Box>
      )}

      {codes && <BackupCodes codes={codes} onDone={() => setCodes(null)} />}
    </div>
  );
}
