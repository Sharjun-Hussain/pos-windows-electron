"use client";

import { Check, Copy } from "lucide-react";
import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import Photo from "./Photo";
import {
  dateOf,
  Failed,
  Group,
  Groups,
  messageOf,
  Row,
  useApi,
  usePart,
  Waiting,
} from "./parts";

export default function DetailsTab({ onActivity }) {
  const { update } = useSession();
  const { call } = useApi();
  const { data, failed, load } = usePart("/auth/me");
  const me = data?.user;
  const [form, setForm] = useState(null);
  const [saved, setSaved] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!me) return;
    const now = { name: me.name || "", phone: me.phone || "" };
    setForm(now);
    setSaved(now);
  }, [me]);

  if (failed || !form)
    return (
      <Group title="Profile">
        <div className="pt-5">
          {failed ? <Failed onRetry={load} /> : <Waiting rows={4} />}
        </div>
      </Group>
    );

  const changed = form.name !== saved.name || form.phone !== saved.phone;
  const save = async (event) => {
    event.preventDefault();
    const next = { name: form.name.trim(), phone: form.phone.trim() };
    if (!next.name) return setError("Enter your name.");
    if (next.phone && !/^\+?[\d\s()-]{7,20}$/.test(next.phone))
      return setError("Enter a phone number like 077 123 4567.");
    setError("");
    setBusy(true);
    try {
      await call(
        "put",
        "/auth/me",
        me.name_locked ? { phone: next.phone } : next,
      );
      setForm(next);
      setSaved(next);
      await update({ name: next.name });
      toast.success("Details saved");
      onActivity();
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  };
  const type = (key) => (e) => {
    setError("");
    setForm({ ...form, [key]: e.target.value });
  };
  const copyEmail = () => {
    if (!me.email) return;
    navigator.clipboard?.writeText(me.email).then(
      () => {
        setCopied(true);
        toast.success("Email copied");
        setTimeout(() => setCopied(false), 1800);
      },
      () => toast.error("Could not copy email."),
    );
  };

  const branches = (me.branches || []).map((branch) => branch.name);
  const roles = (me.roles || []).map((role) => role.name || role);
  const facts = [
    ["Business", me.organization?.name],
    [roles.length > 1 ? "Roles" : "Role", roles.join(", ")],
    [
      branches.length === 1 ? "Branch" : "Branches",
      branches.join(", ") || "None set",
    ],
    ["Member since", me.created_at && dateOf(me.created_at)],
  ].filter(([, value]) => value);

  return (
    <Groups>
      <Group title="Profile" note="Your photo, name and phone number.">
        <Row label="Photo">
          <Photo />
        </Row>
        <form onSubmit={save} noValidate>
          <Row
            label="Name"
            htmlFor="profile-name"
            hint={
              me.name_locked &&
              "From your staff record. Ask your admin to change it."
            }
          >
            <Input
              id="profile-name"
              autoComplete="name"
              readOnly={me.name_locked}
              aria-describedby={
                me.name_locked ? "profile-name-hint" : undefined
              }
              maxLength={100}
              value={form.name}
              onChange={type("name")}
              className="h-10 read-only:bg-muted read-only:text-muted-foreground"
            />
          </Row>
          <Row label="Phone" htmlFor="profile-phone">
            <Input
              id="profile-phone"
              type="tel"
              autoComplete="tel"
              placeholder="077 123 4567"
              value={form.phone}
              onChange={type("phone")}
              className="h-10"
            />
          </Row>
          <Row label="Email" hint="You log in with this, so it stays the same.">
            <div className="flex items-center gap-1">
              <span className="min-w-0 break-words text-sm">{me.email}</span>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                aria-label="Copy email"
                onClick={copyEmail}
                className="h-9 w-9 shrink-0 text-muted-foreground"
              >
                {copied ? (
                  <Check className="h-4 w-4 text-emerald-600" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
              </Button>
            </div>
          </Row>
          <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-2 border-t border-border/60 pt-5">
            {error && (
              <p
                role="alert"
                className="mr-auto text-sm font-medium text-destructive"
              >
                {error}
              </p>
            )}
            {changed && !busy && (
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setForm(saved);
                  setError("");
                }}
              >
                Undo
              </Button>
            )}
            <Button type="submit" disabled={busy || !changed}>
              {busy ? "Saving…" : "Save changes"}
            </Button>
          </div>
        </form>
      </Group>

      <Group title="Work" note="Your admin sets these.">
        <dl>
          {facts.map(([label, value]) => (
            <div
              key={label}
              className="grid gap-x-10 gap-y-0.5 border-b border-border/60 py-3.5 text-sm last:border-b-0 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]"
            >
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="break-words font-medium">{value}</dd>
            </div>
          ))}
        </dl>
      </Group>
    </Groups>
  );
}
