"use client";

import {
  Check,
  KeyRound,
  Lock,
  Pencil,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserMinus,
  UsersRound,
} from "lucide-react";
import { useSession } from "next-auth/react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { formatDay, platformRequest, usePlatform } from "@/lib/platform";
import { cn } from "@/lib/utils";
import {
  AdminPage,
  Blank,
  cardClass,
  initials,
  inputClass,
  KpiCard,
  LoadError,
  Panel,
  primaryButton,
  quietButton,
} from "./ui";

const makePassword = () => {
  const letters = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint32Array(12));
  return `${Array.from(bytes, (b) => letters[b % letters.length]).join("")}#7`;
};

function Field({ label, htmlFor, hint, children }) {
  return (
    <div>
      <label
        htmlFor={htmlFor}
        className="mb-1 block text-[12px] font-semibold text-foreground"
      >
        {label}
      </label>
      {children}
      {hint && (
        <p className="mt-1 text-[11.5px] text-muted-foreground">{hint}</p>
      )}
    </div>
  );
}

function RoleSelect({
  id,
  value,
  onChange,
  roles,
  disabled,
  label,
  className,
}) {
  return (
    <select
      id={id}
      aria-label={label}
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
      className={cn(
        inputClass,
        "h-8 cursor-pointer py-0 text-[12.5px] disabled:cursor-default",
        className,
      )}
    >
      {roles.map((r) => (
        <option key={r.id} value={r.id}>
          {r.name}
        </option>
      ))}
    </select>
  );
}

function AddPerson({ open, onClose, others, roles, save, busy }) {
  const [mode, setMode] = useState("new");
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    user_id: "",
    role_id: "",
  });
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const role = roles.find((r) => r.id === form.role_id);

  const submit = async (e) => {
    e.preventDefault();
    const body =
      mode === "new"
        ? {
            name: form.name,
            email: form.email,
            password: form.password,
            role_id: form.role_id,
          }
        : { user_id: form.user_id, role_id: form.role_id };
    if (await save("POST", "/platform/team", body)) {
      setForm({ name: "", email: "", password: "", user_id: "", role_id: "" });
      onClose();
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-[16px]">Add team member</DialogTitle>
          <DialogDescription className="text-[12.5px]">
            They sign in with their own email and see only what their role
            allows.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-1 rounded-lg border border-border/60 bg-muted/60 p-1">
            {[
              ["new", "New login"],
              ["existing", "Existing user"],
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={mode === id}
                onClick={() => setMode(id)}
                className={cn(
                  "h-7.5 cursor-pointer rounded-md text-[12.5px] font-medium transition-colors",
                  mode === id
                    ? "bg-background font-semibold text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {label}
              </button>
            ))}
          </div>
          {mode === "new" ? (
            <>
              <Field label="Full name" htmlFor="tm-name">
                <input
                  id="tm-name"
                  required
                  value={form.name}
                  onChange={(e) => set({ name: e.target.value })}
                  placeholder="e.g. Ayesha Perera"
                  className={inputClass}
                />
              </Field>
              <Field label="Email address" htmlFor="tm-email">
                <input
                  id="tm-email"
                  type="email"
                  required
                  autoComplete="off"
                  value={form.email}
                  onChange={(e) => set({ email: e.target.value })}
                  placeholder="name@company.com"
                  className={inputClass}
                />
              </Field>
              <Field
                label="Initial password"
                htmlFor="tm-pass"
                hint="Copy and share this securely — we don't email it automatically."
              >
                <div className="flex gap-2">
                  <input
                    id="tm-pass"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={form.password}
                    onChange={(e) => set({ password: e.target.value })}
                    className={cn(inputClass, "font-mono text-[12.5px]")}
                  />
                  <button
                    type="button"
                    onClick={() => set({ password: makePassword() })}
                    className={cn(quietButton, "shrink-0 px-2.5 text-[12px]")}
                  >
                    <KeyRound className="size-3.5" /> Generate
                  </button>
                </div>
              </Field>
            </>
          ) : (
            <Field label="Select person" htmlFor="tm-person">
              <select
                id="tm-person"
                required
                value={form.user_id}
                onChange={(e) => set({ user_id: e.target.value })}
                className={inputClass}
              >
                <option value="">
                  {others.length
                    ? "Choose a person"
                    : "Nobody else in our company yet"}
                </option>
                {others.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name} ({o.email})
                  </option>
                ))}
              </select>
            </Field>
          )}
          <Field label="Admin role" htmlFor="tm-role" hint={role?.description}>
            <select
              id="tm-role"
              required
              value={form.role_id}
              onChange={(e) => set({ role_id: e.target.value })}
              className={inputClass}
            >
              <option value="">Choose a role</option>
              {roles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </Field>
          <button
            type="submit"
            disabled={busy}
            className={cn(primaryButton, "w-full")}
          >
            {busy ? "Adding…" : "Add team member"}
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function RoleEditor({ role, abilities, onClose, save, busy }) {
  const [name, setName] = useState(role.name || "");
  const [description, setDescription] = useState(role.description || "");
  const [on, setOn] = useState(new Set(role.abilities || []));

  const toggle = (ability, value) =>
    setOn((old) => {
      const next = new Set(old);
      if (value) {
        next.add(ability.id);
        if (ability.needs) next.add(ability.needs);
      } else {
        next.delete(ability.id);
        for (const a of abilities)
          if (a.needs === ability.id) next.delete(a.id);
      }
      return next;
    });

  const submit = async (e) => {
    e.preventDefault();
    const ok = await save(
      role.id ? "PUT" : "POST",
      role.id ? `/platform/roles/${role.id}` : "/platform/roles",
      { name, description, abilities: [...on] },
    );
    if (ok) onClose();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-[16px]">
            {role.id ? `Edit role: ${role.name}` : "Create admin role"}
          </DialogTitle>
          <DialogDescription className="text-[12.5px]">
            Enable only the capabilities this role requires.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3.5">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Role name" htmlFor="rl-name">
              <input
                id="rl-name"
                required
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Support Lead"
                className={inputClass}
              />
            </Field>
            <Field label="Purpose" htmlFor="rl-desc">
              <input
                id="rl-desc"
                maxLength={200}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Short description"
                className={inputClass}
              />
            </Field>
          </div>
          <div className="overflow-hidden rounded-lg border border-border/70">
            <ul className="divide-y divide-border/50">
              {abilities.map((a) => (
                <li
                  key={a.id}
                  className="flex items-center justify-between gap-4 px-3 py-2.5 transition-colors hover:bg-muted/30"
                >
                  <label htmlFor={`ab-${a.id}`} className="cursor-pointer">
                    <span className="block text-[12.5px] font-semibold text-foreground">
                      {a.label}
                    </span>
                    <span className="block text-[11.5px] text-muted-foreground">
                      {a.hint}
                    </span>
                  </label>
                  <Switch
                    id={`ab-${a.id}`}
                    checked={on.has(a.id)}
                    onCheckedChange={(v) => toggle(a, v)}
                    className="data-[state=checked]:bg-emerald-600"
                  />
                </li>
              ))}
            </ul>
          </div>
          <button
            type="submit"
            disabled={busy}
            className={cn(primaryButton, "w-full")}
          >
            {busy ? "Saving…" : "Save role"}
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function AdminTeam() {
  const { data: session } = useSession();
  const team = usePlatform("/platform/team");
  const access = usePlatform("/platform/roles");
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(false);
  const [confirmState, setConfirmState] = useState(null);

  const save = async (method, path, body) => {
    setBusy(true);
    try {
      const res = await platformRequest(session?.accessToken, path, {
        method,
        body,
      });
      toast.success(res.message || "Saved");
      await Promise.all([team.reload(), access.reload()]);
      return true;
    } catch (err) {
      toast.error(err.message);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const error = team.error || access.error;
  const members = team.data?.members || [];
  const roles = access.data?.roles || [];
  const abilities = access.data?.abilities || [];

  const stats = useMemo(() => {
    const active = members.filter((m) => m.is_active).length;
    const supers = members.filter((m) =>
      String(m.role?.name || "")
        .toLowerCase()
        .includes("super"),
    ).length;
    return { total: members.length, active, supers, roles: roles.length };
  }, [members, roles]);

  const reloadAll = () => {
    team.reload();
    access.reload();
  };

  return (
    <AdminPage
      title="Team & Roles"
      text="Control who can access the platform console and what they can do."
      icon={UsersRound}
      action={
        !error &&
        access.data && (
          <>
            <button
              type="button"
              onClick={reloadAll}
              disabled={team.refreshing || access.refreshing}
              aria-label="Refresh team"
              className={cn(quietButton, "w-8.5 px-0")}
            >
              <RefreshCw
                className={cn(
                  "size-3.5",
                  (team.refreshing || access.refreshing) && "animate-spin",
                )}
              />
            </button>
            <button
              type="button"
              onClick={() => setAdding(true)}
              className={primaryButton}
            >
              <Plus className="size-3.5" /> Add member
            </button>
          </>
        )
      }
    >
      {error ? (
        <LoadError error={error} onRetry={reloadAll} />
      ) : !team.data || !access.data ? (
        <div className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {["a", "b", "c", "d"].map((k) => (
              <Blank key={k} className="h-[92px]" />
            ))}
          </div>
          <Blank className="h-64" />
        </div>
      ) : (
        <div className="space-y-4">
          {!access.data.ready && (
            <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 px-4 py-2.5 text-[12.5px] font-medium text-amber-800 dark:text-amber-300">
              Roles need one database update first. Run the migration on the
              server, then reload this page.
            </div>
          )}

          {/* Compact KPI Strip */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <KpiCard
              label="Team members"
              value={stats.total}
              hint="People with console access"
              icon={UsersRound}
              tone="slate"
            />
            <KpiCard
              label="Active logins"
              value={stats.active}
              hint={
                stats.total - stats.active > 0
                  ? `${stats.total - stats.active} deactivated`
                  : "All accounts enabled"
              }
              icon={UserCheck}
              tone="emerald"
              progress={stats.total ? (stats.active / stats.total) * 100 : 0}
            />
            <KpiCard
              label="Super Admins"
              value={stats.supers}
              hint="Full unrestricted access"
              icon={ShieldCheck}
              tone="blue"
            />
            <KpiCard
              label="Roles defined"
              value={stats.roles}
              hint={`${abilities.length} granular permissions`}
              icon={Lock}
              tone="slate"
            />
          </div>

          {/* Members Table */}
          <Panel
            title="Admin team"
            note={`${members.length} member${members.length === 1 ? "" : "s"}`}
            icon={UsersRound}
            bodyClassName="p-0"
          >
            <div className="overflow-x-auto scrollbar-thin">
              <table className="w-full min-w-[640px] text-left text-[12.5px]">
                <thead>
                  <tr className="border-b border-border/60 bg-muted/15 text-[10.5px] font-bold uppercase tracking-wider text-muted-foreground">
                    <th className="px-4 py-2.5">Member</th>
                    <th className="px-3 py-2.5">Status / Activity</th>
                    <th className="px-3 py-2.5">Role</th>
                    <th className="w-24 px-4 py-2.5 text-right">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/50">
                  {members.map((m) => {
                    const me = m.id === session?.user?.id;
                    return (
                      <tr
                        key={m.id}
                        className="transition-colors hover:bg-muted/30"
                      >
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-2.5">
                            <span
                              aria-hidden="true"
                              className="flex size-8 shrink-0 items-center justify-center rounded-full border border-emerald-500/20 bg-emerald-500/10 text-[11px] font-bold text-emerald-700 dark:text-emerald-400"
                            >
                              {initials(m.name)}
                            </span>
                            <div className="min-w-0">
                              <p className="flex items-center gap-1.5 truncate font-semibold text-foreground">
                                <span className="truncate">{m.name}</span>
                                {me && (
                                  <span className="rounded bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                                    You
                                  </span>
                                )}
                              </p>
                              <p className="truncate text-[11.5px] text-muted-foreground">
                                {m.email}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={cn(
                                "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10.5px] font-semibold",
                                m.is_active
                                  ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                                  : "border-border bg-muted text-muted-foreground",
                              )}
                            >
                              {m.is_active ? "Active" : "Disabled"}
                            </span>
                            <span className="text-[11.5px] text-muted-foreground tabular-nums">
                              {m.last_login
                                ? `Last in ${formatDay(m.last_login)}`
                                : "Never signed in"}
                            </span>
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          {me ? (
                            <span className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-foreground">
                              <ShieldCheck className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                              {m.role.name}
                            </span>
                          ) : (
                            <RoleSelect
                              label={`Role of ${m.name}`}
                              className="w-44"
                              disabled={busy}
                              value={m.role.id}
                              roles={
                                roles.some((r) => r.id === m.role.id)
                                  ? roles
                                  : [m.role, ...roles]
                              }
                              onChange={(role_id) =>
                                save("PATCH", `/platform/team/${m.id}`, {
                                  role_id,
                                })
                              }
                            />
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          {!me && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                setConfirmState({
                                  title: `Remove ${m.name}?`,
                                  description:
                                    "They will lose access to the Admin console immediately. Their regular login account stays intact.",
                                  actionLabel: "Remove member",
                                  onConfirm: () =>
                                    save("PATCH", `/platform/team/${m.id}`, {
                                      role_id: null,
                                    }),
                                })
                              }
                              className="inline-flex h-7.5 cursor-pointer items-center gap-1 rounded-md border border-border px-2.5 text-[11.5px] font-medium text-muted-foreground transition-colors hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-600 disabled:opacity-50 dark:hover:text-rose-400"
                            >
                              <UserMinus className="size-3" />
                              Remove
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Panel>

          {/* Roles Matrix Grid */}
          <section>
            <div className="mb-2.5 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-[14px] font-semibold tracking-tight text-foreground">
                  Permission roles
                </h2>
                <p className="text-[11.5px] text-muted-foreground">
                  Reusable permission presets assigned to admin members
                </p>
              </div>
              <button
                type="button"
                disabled={!access.data.ready}
                onClick={() => setEditing({})}
                className={quietButton}
              >
                <Plus className="size-3.5" /> New role
              </button>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              {roles.map((r) => (
                <article
                  key={r.id}
                  className={cn(cardClass, "flex flex-col overflow-hidden")}
                >
                  <div className="flex items-start justify-between gap-3 border-b border-border/60 bg-muted/20 px-4 py-2.5">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="truncate text-[13.5px] font-semibold text-foreground">
                          {r.name}
                        </h3>
                        {r.locked && (
                          <span className="inline-flex items-center gap-1 rounded border border-border bg-background px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
                            <Lock className="size-2.5" /> System
                          </span>
                        )}
                      </div>
                      {r.description && (
                        <p className="mt-0.5 truncate text-[11.5px] text-muted-foreground">
                          {r.description}
                        </p>
                      )}
                    </div>
                    <span className="shrink-0 rounded-md border border-border/70 bg-background px-2 py-0.5 text-[11px] font-semibold text-foreground tabular-nums">
                      {r.people} {r.people === 1 ? "member" : "members"}
                    </span>
                  </div>

                  <ul className="grid flex-1 gap-x-3 gap-y-1.5 p-4 text-[12px] sm:grid-cols-2">
                    {abilities.map((a) => {
                      const has = r.abilities.includes(a.id);
                      return (
                        <li
                          key={a.id}
                          className={cn(
                            "flex items-center gap-2",
                            has
                              ? "font-medium text-foreground"
                              : "text-muted-foreground/60 line-through",
                          )}
                        >
                          {has ? (
                            <span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400">
                              <Check className="size-2.5 stroke-[3]" />
                            </span>
                          ) : (
                            <span className="size-4 shrink-0 rounded-full border border-dashed border-border" />
                          )}
                          <span className="truncate">{a.label}</span>
                          {!has && (
                            <span className="sr-only"> not allowed</span>
                          )}
                        </li>
                      );
                    })}
                  </ul>

                  {!r.locked && (
                    <div className="flex items-center justify-end gap-2 border-t border-border/60 bg-muted/15 px-4 py-2">
                      <button
                        type="button"
                        onClick={() => setEditing(r)}
                        className={cn(quietButton, "h-7.5 px-2.5 text-[12px]")}
                      >
                        <Pencil className="size-3" /> Edit
                      </button>
                      {r.people === 0 && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            setConfirmState({
                              title: `Delete "${r.name}" role?`,
                              description:
                                "This custom role has no members assigned and will be permanently removed.",
                              actionLabel: "Delete role",
                              onConfirm: () =>
                                save("DELETE", `/platform/roles/${r.id}`),
                            })
                          }
                          className="inline-flex h-7.5 cursor-pointer items-center gap-1 rounded-md border border-border px-2.5 text-[12px] font-medium text-rose-600 transition-colors hover:border-rose-500/40 hover:bg-rose-500/10 disabled:opacity-50 dark:text-rose-400"
                        >
                          <Trash2 className="size-3" /> Delete
                        </button>
                      )}
                    </div>
                  )}
                </article>
              ))}
            </div>
          </section>
        </div>
      )}

      <AddPerson
        open={adding}
        onClose={() => setAdding(false)}
        others={team.data?.others || []}
        roles={roles}
        save={save}
        busy={busy}
      />

      {editing && (
        <RoleEditor
          key={editing.id || "new"}
          role={editing}
          abilities={abilities}
          onClose={() => setEditing(null)}
          save={save}
          busy={busy}
        />
      )}

      <AlertDialog
        open={Boolean(confirmState)}
        onOpenChange={(open) => !open && setConfirmState(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirmState?.title}</AlertDialogTitle>
            <AlertDialogDescription>
              {confirmState?.description}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                const fn = confirmState?.onConfirm;
                setConfirmState(null);
                if (fn) await fn();
              }}
              className="bg-rose-600 text-white hover:bg-rose-700"
            >
              {confirmState?.actionLabel || "Confirm"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AdminPage>
  );
}
