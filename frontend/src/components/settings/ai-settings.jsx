"use client";

import {
  CheckCircle2,
  CircleAlert,
  Eye,
  EyeOff,
  History,
  KeyRound,
  Search,
  SlidersHorizontal,
  XCircle,
} from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList } from "@/components/ui/tabs";
import { usePermission } from "@/hooks/use-permission";
import { PERMISSIONS } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import {
  fieldLabelCls,
  hintCls,
  inputCls,
  SettingsCard,
  SettingsTabTrigger,
  saveButtonCls,
  selectTriggerCls,
  tabListCls,
} from "./settings-primitives";

const providers = [
  {
    id: "openai",
    name: "OpenAI",
    models: { "gpt-4o": "GPT-4o", "gpt-4o-mini": "GPT-4o mini" },
  },
  {
    id: "claude",
    name: "Anthropic",
    models: {
      "claude-3-5-sonnet-20240620": "Claude 3.5 Sonnet",
      "claude-3-haiku-20240307": "Claude 3 Haiku",
    },
  },
];
const defaults = {
  openai_key: "",
  claude_key: "",
  active_model: "gpt-4o",
  enabled_features: ["ocr", "predictions"],
};
const muted = cn(hintCls, "leading-5");
const labelCls = cn(fieldLabelCls, "font-medium");
const field = cn(inputCls, "font-normal max-md:text-base max-md:h-10");
const trigger = cn(
  selectTriggerCls,
  "w-full min-w-0 @2xl:max-w-md font-normal max-md:min-h-10",
);
const secondary = "h-9 text-[12.5px] font-medium max-md:h-10";
const primary = cn(saveButtonCls, "h-9 text-[12.5px] max-md:h-10");
const row =
  "grid items-start gap-3 py-4 @2xl:grid-cols-[minmax(190px,28%)_minmax(0,1fr)] @2xl:gap-8";

async function request(token, path, body, signal, attempt = 0) {
  const response = await fetch(
    `${process.env.NEXT_PUBLIC_API_BASE_URL}/${path}`,
    {
      signal,
      cache: attempt ? "reload" : "default",
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body && { "Content-Type": "application/json" }),
      },
      ...(body && { method: "POST", body: JSON.stringify(body) }),
    },
  );
  const result = await response.json();
  if (!response.ok)
    throw new Error(result.message || "Request failed. Please try again.");
  return result.data;
}

export function AiSettings({ platform = false }) {
  const router = useRouter();
  const params = useSearchParams();
  const pathname = usePathname();
  const usageTab = params.get("subtab") === "usage";
  const { business, isLoading } = useAppSettings();
  const essential = !platform && business?.subscription_tier === "Essential";
  const { data: session } = useSession();
  const token = session?.user?.accessToken || session?.accessToken;
  const { hasPermission } = usePermission();
  const canEdit = platform || hasPermission(PERMISSIONS.SETTINGS_AI);
  const [saved, setSaved] = useState(null);
  const [settings, setSettings] = useState(defaults);
  const [usage, setUsage] = useState(null);
  const [settingsAttempt, setSettingsAttempt] = useState(0);
  const [usageAttempt, setUsageAttempt] = useState(0);
  const [provider, setProvider] = useState(providers[0]);
  const [visible, setVisible] = useState(false);
  const [tests, setTests] = useState({});
  const [busy, setBusy] = useState(null);

  useEffect(() => {
    if (!token || isLoading || essential) return;
    const controller = new AbortController();
    setSaved(null);
    request(token, "settings/ai", null, controller.signal, settingsAttempt)
      .then((data) => {
        if (controller.signal.aborted) return;
        const initial = { ...defaults, ...data };
        setSaved(initial);
        setSettings(initial);
        setProvider(
          providers.find((p) =>
            Object.hasOwn(p.models, initial.active_model),
          ) || providers[0],
        );
        setVisible(false);
        setTests({});
      })
      .catch(() => {
        if (!controller.signal.aborted) setSaved(false);
      });
    return () => controller.abort();
  }, [token, isLoading, essential, settingsAttempt]);

  useEffect(() => {
    if (!token || isLoading || essential) return;
    const controller = new AbortController();
    setUsage(null);
    request(token, "ai/usage", null, controller.signal, usageAttempt)
      .then((data) => {
        if (!controller.signal.aborted) setUsage(data ?? {});
      })
      .catch(() => {
        if (!controller.signal.aborted) setUsage(false);
      });
    return () => controller.abort();
  }, [token, isLoading, essential, usageAttempt]);

  const keyField = `${provider.id}_key`;
  const key = settings[keyField] || "";
  const tested = tests[provider.id];
  const ready = tested ?? Boolean(key && key === saved?.[keyField]);
  const changed = ["openai_key", "claude_key", "active_model"].some(
    (name) => settings[name] !== saved?.[name],
  );
  const locked = !canEdit || Boolean(busy);
  const model = settings.active_model;
  const modelName =
    providers.find((p) => Object.hasOwn(p.models, model))?.models[model] ||
    model;

  async function testConnection() {
    setBusy("test");
    try {
      await request(token, "settings/test-connection", {
        type: "ai",
        provider: provider.id,
        config: { apiKey: key },
      });
      setTests((prev) => ({ ...prev, [provider.id]: true }));
      toast.success(`${provider.name} connection verified`);
    } catch (error) {
      setTests((prev) => ({ ...prev, [provider.id]: false }));
      toast.error(error.message);
    } finally {
      setBusy(null);
    }
  }

  async function save(event) {
    event.preventDefault();
    if (locked || !changed) return;
    setBusy("save");
    try {
      const data = await request(token, "settings/ai", {
        category: "ai",
        settings_data: settings,
      });
      const next = { ...settings, ...data };
      setSettings(next);
      setSaved(next);
      setVisible(false);
      toast.success("AI settings saved");
    } catch (error) {
      toast.error(error.message);
    } finally {
      setBusy(null);
    }
  }

  const current = usageTab ? usage : saved;
  const stats = usage?.stats ?? settings.usage_stats;
  const logCount = usage?.logs?.length || 0;

  return (
    <SettingsCard
      className="@container min-w-0 rounded-xl border-border/80 text-[13px] font-normal text-foreground"
      bodyClassName="p-0"
    >
      {isLoading ? (
        <div className="space-y-3 p-4">
          <div className="h-10 animate-skeleton-shimmer rounded-lg bg-muted/60" />
          <div className="h-36 animate-skeleton-shimmer rounded-lg bg-muted/60" />
        </div>
      ) : essential ? (
        <div className="space-y-3 p-5">
          <h2 className="text-sm font-semibold">
            AI is available on the Professional plan
          </h2>
          <p className={muted}>
            Upgrade from Essential to scan invoices, generate product details
            and forecast inventory demand.
          </p>
          <Button
            type="button"
            className={primary}
            onClick={() => router.push("/settings?tab=subscription")}
          >
            View plans
          </Button>
        </div>
      ) : (
        <Tabs
          value={usageTab ? "usage" : "config"}
          onValueChange={(id) => {
            const next = new URLSearchParams(params.toString());
            next.set("tab", "ai");
            next.set("subtab", id);
            setVisible(false);
            window.history.replaceState(null, "", `${pathname}?${next}`);
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 bg-muted/20 px-4">
            <TabsList
              aria-label="AI settings"
              className={cn(
                tabListCls,
                "w-auto flex-none justify-start border-b-0",
              )}
            >
              {[
                {
                  id: "config",
                  label: "Configuration",
                  icon: SlidersHorizontal,
                },
                { id: "usage", label: "Usage history", icon: History },
              ].map(({ id, label, icon }) => (
                <SettingsTabTrigger value={id} key={id} icon={icon}>
                  {label}
                  {id === "usage" && logCount > 0 && (
                    <span className="ml-1 rounded bg-muted px-1.5 py-0 text-[10.5px] font-semibold text-muted-foreground tabular-nums">
                      {count(logCount)}
                    </span>
                  )}
                </SettingsTabTrigger>
              ))}
            </TabsList>

            {saved && (
              <div className="hidden items-center gap-1.5 py-2 @lg:flex">
                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10.5px] font-semibold",
                    ready
                      ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                      : "border-border bg-muted text-muted-foreground",
                  )}
                >
                  <KeyRound className="size-3" />
                  {provider.name}: {ready ? "Configured" : "No key"}
                </span>
                {modelName && (
                  <span className="rounded-md border border-border bg-background px-2 py-0.5 font-mono text-[10.5px] font-medium text-muted-foreground">
                    {modelName}
                  </span>
                )}
              </div>
            )}
          </div>

          <TabsContent
            value={usageTab ? "usage" : "config"}
            className="mt-0 min-w-0"
          >
            {current === null ? (
              <div className="space-y-3 p-4">
                <div className="h-14 animate-skeleton-shimmer rounded-lg bg-muted/60" />
                <div className="h-14 animate-skeleton-shimmer rounded-lg bg-muted/60" />
                <div className="h-20 animate-skeleton-shimmer rounded-lg bg-muted/60" />
              </div>
            ) : current === false ? (
              <div className="flex flex-col gap-4 px-4 py-6 @lg:flex-row @lg:items-center @lg:justify-between @lg:px-5">
                <div role="alert" className="flex items-start gap-3">
                  <CircleAlert
                    aria-hidden="true"
                    className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400"
                  />
                  <div>
                    <p className="font-semibold text-foreground">
                      Couldn’t load {usageTab ? "usage history" : "AI settings"}
                      .
                    </p>
                    <p className={cn(muted, "mt-0.5")}>
                      Try again, or refresh the page if the problem continues.
                    </p>
                  </div>
                </div>
                <Button
                  variant="outline"
                  type="button"
                  className={secondary}
                  onClick={() => {
                    if (usageTab) setUsageAttempt((n) => n + 1);
                    else setSettingsAttempt((n) => n + 1);
                  }}
                >
                  Try again
                </Button>
              </div>
            ) : usageTab ? (
              <Usage
                data={usage}
                fallback={saved?.usage_stats}
                organization={
                  session?.user?.organization_name ||
                  session?.user?.organization?.name ||
                  "Your organization"
                }
              />
            ) : (
              <form id="ai-settings-form" onSubmit={save}>
                <div className="divide-y divide-border/60 px-4 @lg:px-5">
                  <div className={row}>
                    <div>
                      <Label className={labelCls} htmlFor="ai-provider">
                        Provider
                      </Label>
                      <p className={cn(muted, "mt-0.5")}>
                        Choose which AI connection to manage.
                      </p>
                    </div>
                    <Select
                      value={provider.id}
                      disabled={Boolean(busy)}
                      onValueChange={(id) => {
                        setProvider(providers.find((p) => p.id === id));
                        setVisible(false);
                      }}
                    >
                      <SelectTrigger id="ai-provider" className={trigger}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {providers.map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            {p.name}
                            {tests[p.id]
                              ? " · Verified"
                              : settings[`${p.id}_key`] &&
                                  settings[`${p.id}_key`] ===
                                    saved[`${p.id}_key`]
                                ? " · Key saved"
                                : ""}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className={row}>
                    <div>
                      <Label className={labelCls} htmlFor="ai-key">
                        {provider.name} API key
                      </Label>
                      <p className={cn(muted, "mt-0.5")}>
                        Find this key in your {provider.name} dashboard. Keep it
                        private.
                      </p>
                    </div>
                    <div className="min-w-0 space-y-2">
                      <div className="flex flex-col gap-2 @xl:flex-row">
                        <div className="relative min-w-0 flex-1">
                          <Input
                            id="ai-key"
                            aria-describedby="ai-key-status"
                            autoComplete="off"
                            spellCheck={false}
                            type={visible ? "text" : "password"}
                            className={cn(
                              field,
                              "pr-11 font-mono text-[12.5px]",
                            )}
                            disabled={locked}
                            value={key}
                            placeholder="sk-…"
                            onChange={(e) => {
                              setSettings({
                                ...settings,
                                [keyField]: e.target.value,
                              });
                              setTests({ ...tests, [provider.id]: undefined });
                            }}
                          />
                          <Button
                            variant="ghost"
                            size="icon"
                            type="button"
                            aria-label={
                              visible ? "Hide API key" : "Show API key"
                            }
                            onClick={() => setVisible(!visible)}
                            className="absolute inset-y-0 right-0 h-full text-muted-foreground hover:text-foreground"
                          >
                            {visible ? <EyeOff size={16} /> : <Eye size={16} />}
                          </Button>
                        </div>
                        <Button
                          variant="outline"
                          type="button"
                          className={cn(secondary, "shrink-0")}
                          disabled={locked || !key.trim()}
                          onClick={testConnection}
                        >
                          {busy === "test" ? "Testing…" : "Test connection"}
                        </Button>
                      </div>
                      <p
                        id="ai-key-status"
                        aria-live="polite"
                        className={cn(
                          "inline-flex items-center gap-1.5 text-[11.5px] font-medium",
                          tested === true || ready
                            ? "text-emerald-700 dark:text-emerald-400"
                            : tested === false
                              ? "text-rose-600 dark:text-rose-400"
                              : "text-muted-foreground",
                        )}
                      >
                        {tested === true ? (
                          <>
                            <CheckCircle2 className="size-3.5" /> Connection
                            verified.
                          </>
                        ) : tested === false ? (
                          <>
                            <XCircle className="size-3.5" /> Connection failed.
                            Check the key and try again.
                          </>
                        ) : ready ? (
                          <>
                            <CheckCircle2 className="size-3.5" /> A key is saved
                            for this provider.
                          </>
                        ) : (
                          "Test the connection to unlock model selection."
                        )}
                      </p>
                    </div>
                  </div>

                  <div className={row}>
                    <div>
                      <Label className={labelCls} htmlFor="ai-model">
                        Default model
                      </Label>
                      <p className={cn(muted, "mt-0.5")}>
                        Used for invoice scanning, generation, and forecasts.
                      </p>
                    </div>
                    <div className="min-w-0">
                      <Select
                        disabled={locked || !ready}
                        value={
                          Object.hasOwn(provider.models, model) ? model : ""
                        }
                        onValueChange={(id) =>
                          setSettings({
                            ...settings,
                            active_model: id,
                          })
                        }
                      >
                        <SelectTrigger id="ai-model" className={trigger}>
                          <SelectValue placeholder="Select a model" />
                        </SelectTrigger>
                        <SelectContent>
                          {Object.entries(provider.models).map(
                            ([id, label]) => (
                              <SelectItem key={id} value={id}>
                                {label} —{" "}
                                {id.includes("mini") || id.includes("haiku")
                                  ? "Fast and economical"
                                  : "High performance"}
                              </SelectItem>
                            ),
                          )}
                        </SelectContent>
                      </Select>
                      {!Object.hasOwn(provider.models, model) && (
                        <p className={cn(muted, "mt-1.5 break-all")}>
                          Current selection: {modelName}
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Usage Snapshot Strip */}
                <div className="border-t border-border/60 bg-muted/15 px-4 py-4 @lg:px-5">
                  <div className={cn(row, "py-0")}>
                    <div>
                      <h2 className={labelCls}>
                        {platform ? "Platform usage" : "Organization usage"}
                      </h2>
                      <p className={cn(muted, "mt-0.5")}>
                        Cumulative tokens and request count.
                      </p>
                    </div>
                    {stats || usage ? (
                      <dl className="grid grid-cols-2 gap-2.5 @3xl:grid-cols-4">
                        {[
                          [
                            "Total tokens",
                            stats?.total_tokens ??
                              settings.usage_stats?.total_tokens,
                          ],
                          [
                            "Requests",
                            (stats?.total_requests ??
                              settings.usage_stats?.total_requests) ||
                              logCount,
                          ],
                          [
                            "Input tokens",
                            stats?.prompt_tokens ??
                              settings.usage_stats?.prompt_tokens,
                          ],
                          [
                            "Output tokens",
                            stats?.completion_tokens ??
                              settings.usage_stats?.completion_tokens,
                          ],
                        ].map(([name, value]) => (
                          <div
                            key={name}
                            className="rounded-lg border border-border/70 bg-card px-3 py-2"
                          >
                            <dt className="text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                              {name}
                            </dt>
                            <dd className="mt-0.5 break-all text-[15px] font-bold text-foreground tabular-nums">
                              {count(value)}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    ) : (
                      <p className={muted}>
                        {usage === false
                          ? "Usage is unavailable."
                          : "Loading usage…"}
                      </p>
                    )}
                  </div>
                </div>
              </form>
            )}
          </TabsContent>

          {saved && (!usageTab || changed) && (
            <div className="flex flex-wrap items-center justify-end gap-2 rounded-b-xl border-t border-border/70 bg-muted/25 px-4 py-2.5 @lg:px-5 [&>button]:grow @lg:[&>button]:grow-0">
              {changed && (
                <>
                  <span className="mr-auto w-full text-[11.5px] font-semibold text-amber-700 @lg:w-auto dark:text-amber-400">
                    Unsaved changes
                  </span>
                  <Button
                    variant="outline"
                    type="button"
                    className={secondary}
                    disabled={locked}
                    onClick={() => {
                      setSettings(saved);
                      setTests({});
                      setVisible(false);
                    }}
                  >
                    Discard
                  </Button>
                </>
              )}
              <Button
                type={usageTab ? "button" : "submit"}
                form="ai-settings-form"
                onClick={usageTab ? save : undefined}
                disabled={locked || !changed}
                className={primary}
              >
                {busy === "save" ? "Saving…" : "Save changes"}
              </Button>
            </div>
          )}
        </Tabs>
      )}
    </SettingsCard>
  );
}

function count(value) {
  return Number(value ?? 0).toLocaleString();
}
function date(value) {
  return value ? new Date(value).toLocaleString() : "—";
}

function Usage({ data, fallback, organization }) {
  const logs = data.logs || [];
  const stats = { ...fallback, ...data.stats };
  const organizations = data.org_summaries?.length
    ? data.org_summaries
    : [
        {
          ...stats,
          organization_name: organization,
          total_requests: stats.total_requests || logs.length,
          last_used_at:
            stats.last_used_at || logs[0]?.created_at || logs[0]?.createdAt,
        },
      ];
  const [filter, setFilter] = useState("");
  const requests = logs
    .map((log) => {
      const user = log.user;
      const tokens = log.metadata?.usage;
      return {
        id: log.id,
        cells: [
          date(log.created_at || log.createdAt),
          log.organization?.name || organization,
          user?.name ||
            [user?.first_name, user?.last_name].filter(Boolean).join(" ") ||
            user?.email ||
            "System",
          log.metadata?.feature || log.action || "AI request",
          log.metadata?.model || "—",
          `${count(tokens?.prompt_tokens)} / ${count(tokens?.completion_tokens)} / ${count(tokens?.total_tokens)}`,
          log.status || log.metadata?.status || "—",
        ],
      };
    })
    .filter(({ cells }) =>
      cells.join(" ").toLowerCase().includes(filter.trim().toLowerCase()),
    );

  return (
    <div className="space-y-4 p-4 @lg:p-5">
      <div>
        <h2 className="mb-2 text-[12px] font-bold uppercase tracking-wider text-muted-foreground">
          Usage by organization
        </h2>
        <UsageTable
          headers={[
            "Organization",
            "Requests",
            "Input tokens",
            "Output tokens",
            "Total tokens",
            "Last used",
          ]}
          rows={organizations.map((org) => ({
            id: org.organization_id,
            cells: [
              org.organization_name,
              count(org.total_requests),
              count(org.prompt_tokens),
              count(org.completion_tokens),
              count(org.total_tokens),
              date(org.last_used_at),
            ],
          }))}
        />
      </div>
      <div>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2.5">
          <h2 className="text-[12px] font-bold uppercase tracking-wider text-muted-foreground">
            Request history
          </h2>
          {logs.length > 0 && (
            <div className="relative w-full @lg:max-w-64">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                type="search"
                placeholder="Search requests…"
                aria-label="Search requests"
                className="h-8 rounded-lg border-border bg-background pl-8 text-[12.5px]"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              />
            </div>
          )}
        </div>
        {requests.length ? (
          <UsageTable
            headers={[
              "Date and time",
              "Organization",
              "User",
              "Feature",
              "Model",
              "Tokens (in / out / total)",
              "Status",
            ]}
            rows={requests}
          />
        ) : (
          <p
            aria-live="polite"
            className="rounded-lg border border-dashed border-border py-8 text-center text-[12.5px] text-muted-foreground"
          >
            {logs.length
              ? "No requests match your search."
              : "No AI requests recorded yet."}
          </p>
        )}
      </div>
    </div>
  );
}

function UsageTable({ headers, rows }) {
  return (
    <div className="overflow-hidden rounded-lg border border-border/70">
      <Table className="block table-fixed text-left text-[12.5px] [overflow-wrap:anywhere] @4xl:table">
        <TableHeader className="hidden bg-muted/50 @4xl:table-header-group">
          <TableRow className="border-border/70 hover:bg-transparent">
            {headers.map((label) => (
              <TableHead
                key={label}
                scope="col"
                className="whitespace-normal px-3 py-2 text-[10.5px] font-bold uppercase tracking-wider text-muted-foreground"
              >
                {label}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody className="block divide-y divide-border/50 @4xl:table-row-group">
          {rows.map(({ id, cells }) => (
            <TableRow
              key={id ?? cells.join("|")}
              className="block py-2.5 transition-colors hover:bg-muted/35 @4xl:table-row"
            >
              {headers.map((label, i) => (
                <TableCell
                  key={label}
                  className="grid grid-cols-[38%_1fr] gap-3 whitespace-normal px-3 py-1 text-right align-top tabular-nums @4xl:table-cell @4xl:py-2.5 @4xl:text-left"
                >
                  <span className={cn(muted, "text-left @4xl:hidden")}>
                    {label}
                  </span>
                  <span className="text-foreground">{cells[i]}</span>
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
