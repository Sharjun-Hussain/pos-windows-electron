"use client";

import {
  CircleAlert,
  Eye,
  EyeOff,
  History,
  Search,
  SlidersHorizontal,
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
const labelCls = cn(fieldLabelCls, "font-normal");
const field = cn(inputCls, "font-normal max-md:text-base max-md:h-10");
const trigger = cn(
  selectTriggerCls,
  "w-full min-w-0 @2xl:max-w-md font-normal max-md:min-h-10",
);
const secondary = "text-[12.5px] font-normal max-md:h-10";
const primary = cn(saveButtonCls, secondary);
const row =
  "grid items-start gap-3 py-4 @lg:py-5 @2xl:grid-cols-[minmax(180px,30%)_minmax(0,1fr)] @2xl:gap-8";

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

export function AiSettings() {
  const router = useRouter();
  const params = useSearchParams();
  const pathname = usePathname();
  const usageTab = params.get("subtab") === "usage";
  const { business, isLoading } = useAppSettings();
  const essential = business?.subscription_tier === "Essential";
  const { data: session } = useSession();
  const token = session?.user?.accessToken || session?.accessToken;
  const { hasPermission } = usePermission();
  const canEdit = hasPermission(PERMISSIONS.SETTINGS_AI);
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
      className="@container min-w-0 text-[13px] font-normal text-foreground"
      bodyClassName="p-0"
    >
      {isLoading ? (
        <p className="p-5">Loading AI settings…</p>
      ) : essential ? (
        <div className="space-y-3 p-5">
          <h2 className="text-sm font-normal">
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
          <TabsList
            aria-label="AI settings"
            className={cn(
              tabListCls,
              "w-full flex-none justify-evenly border-b border-border px-2 @sm:justify-start @sm:px-5",
            )}
          >
            {[
              { id: "config", label: "Configuration", icon: SlidersHorizontal },
              { id: "usage", label: "Usage history", icon: History },
            ].map(({ id, label, icon }) => {
              return (
                <SettingsTabTrigger value={id} key={id} icon={icon}>
                  {label}
                  {id === "usage" && logCount > 0 && ` (${count(logCount)})`}
                </SettingsTabTrigger>
              );
            })}
          </TabsList>
          <TabsContent
            value={usageTab ? "usage" : "config"}
            className="mt-0 min-w-0"
          >
            {current === null ? (
              <p className="p-5" aria-live="polite">
                Loading {usageTab ? "usage history" : "AI settings"}…
              </p>
            ) : current === false ? (
              <div className="flex flex-col gap-4 px-4 py-6 @lg:flex-row @lg:items-center @lg:justify-between @lg:px-6">
                <div role="alert" className="flex items-start gap-3">
                  <CircleAlert
                    aria-hidden="true"
                    className="mt-0.5 size-4 shrink-0 text-amber-700 dark:text-amber-400"
                  />
                  <div>
                    <p>
                      Couldn’t load {usageTab ? "usage history" : "AI settings"}
                      .
                    </p>
                    <p className={cn(muted, "mt-1")}>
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
                <div className="divide-y divide-gray-200 px-4 @lg:px-6 dark:divide-white/10">
                  <div className={row}>
                    <div>
                      <Label className={labelCls} htmlFor="ai-provider">
                        Provider
                      </Label>
                      <p className={cn(muted, "mt-1")}>
                        Choose which connection to manage.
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
                      <p className={cn(muted, "mt-1")}>
                        Find this key in your {provider.name} account. Keep it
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
                            className={cn(field, "pr-11")}
                            disabled={locked}
                            value={key}
                            placeholder="Enter API key"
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
                            className="absolute inset-y-0 right-0 h-full text-muted-foreground"
                          >
                            {visible ? <EyeOff size={17} /> : <Eye size={17} />}
                          </Button>
                        </div>
                        <Button
                          variant="outline"
                          type="button"
                          className={secondary}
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
                          muted,
                          tested === true &&
                            "text-emerald-600 dark:text-emerald-400",
                          tested === false &&
                            "text-destructive dark:text-destructive",
                        )}
                      >
                        {tested === true
                          ? "Connection verified."
                          : tested === false
                            ? "Connection failed. Check the key and try again."
                            : ready
                              ? "A key is saved for this provider."
                              : "Test the connection to select a model."}
                      </p>
                    </div>
                  </div>
                  <div className={row}>
                    <div>
                      <Label className={labelCls} htmlFor="ai-model">
                        Default model
                      </Label>
                      <p className={cn(muted, "mt-1")}>
                        Used for product generation and processing.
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
                        <p className={cn(muted, "mt-2 break-all")}>
                          Current selection: {modelName}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
                <div className="border-t border-gray-200 px-4 @lg:px-6 dark:border-white/10">
                  <div className={row}>
                    <div>
                      <h2 className={labelCls}>Organization usage</h2>
                      <p className={cn(muted, "mt-1")}>
                        Across all users in your organization.
                      </p>
                    </div>
                    {stats || usage ? (
                      <dl className="grid grid-cols-2 gap-y-4 @3xl:grid-cols-4 @3xl:divide-x @3xl:divide-gray-200 @3xl:dark:divide-white/10 @3xl:[&>div:not(:first-child)]:pl-4">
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
                          <div key={name}>
                            <dt className={muted}>{name}</dt>
                            <dd className="mt-1 break-all text-sm tabular-nums">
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
            <div className="flex flex-wrap items-center justify-end gap-2 rounded-b-lg border-t border-gray-200 bg-gray-50 px-4 py-3 @lg:px-6 dark:border-white/10 dark:bg-white/[0.025] [&>button]:grow @lg:[&>button]:grow-0">
              {changed && (
                <>
                  <span className={cn(muted, "mr-auto w-full @lg:w-auto")}>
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
        <h2 className="mb-3 text-sm font-normal">Usage by organization</h2>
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
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-normal">Request history</h2>
          {logs.length > 0 && (
            <div className="relative w-full @lg:max-w-64">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-500 dark:text-gray-400"
              />
              <Input
                type="search"
                placeholder="Search requests"
                aria-label="Search requests"
                className={cn(field, "pl-9")}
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
            className={cn(
              muted,
              "border-t border-gray-200 py-6 text-center dark:border-white/10",
            )}
          >
            {logs.length
              ? "No requests match your search."
              : "No AI requests yet."}
          </p>
        )}
      </div>
    </div>
  );
}

function UsageTable({ headers, rows }) {
  return (
    <Table className="block table-fixed text-left text-[13px] [overflow-wrap:anywhere] @4xl:table">
      <TableHeader className="hidden bg-muted/50 @4xl:table-header-group">
        <TableRow>
          {headers.map((label) => (
            <TableHead
              key={label}
              scope="col"
              className={cn(labelCls, "whitespace-normal p-2")}
            >
              {label}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody className="block border-y @4xl:table-row-group">
        {rows.map(({ id, cells }) => (
          <TableRow
            key={id ?? cells.join("|")}
            className="block py-3 @4xl:table-row"
          >
            {headers.map((label, i) => (
              <TableCell
                key={label}
                className="grid grid-cols-[38%_1fr] gap-3 whitespace-normal px-0 py-1 text-right align-top tabular-nums @4xl:table-cell @4xl:px-2 @4xl:py-3 @4xl:text-left"
              >
                <span className={cn(muted, "text-left @4xl:hidden")}>
                  {label}
                </span>
                {cells[i]}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
