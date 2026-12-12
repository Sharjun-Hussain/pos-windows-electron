"use client";

import { ArrowUpRight } from "lucide-react";
import { useSession } from "next-auth/react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Block, Btn, Row, SelectField, Toggle } from "./ui";

const API = process.env.NEXT_PUBLIC_API_BASE_URL;

const VISIBILITY_ROWS = [
  { key: "deals", item: "Deals" },
  { key: "contacts", item: "Contacts" },
  { key: "organizations", item: "Organizations" },
  { key: "activities", item: "Activities" },
  { key: "reports", item: "Reports (Insights)" },
];

const VISIBILITY_OPTIONS = ["Own records only", "Team records", "All records"];

const FEATURE_ROWS = [
  { key: "insights", name: "Insights" },
  { key: "projects", name: "Projects" },
  { key: "marketplace", name: "Marketplace" },
  { key: "pulse", name: "Pulse" },
  { key: "prospector", name: "Prospector" },
  { key: "web_visitors", name: "Web visitors" },
];

export default function PermissionSettings() {
  const { data: session, status: authStatus } = useSession();
  const api = useMemo(
    () => ({
      Authorization: `Bearer ${session?.accessToken}`,
      "Content-Type": "application/json",
    }),
    [session?.accessToken],
  );
  const authed = authStatus === "authenticated" && !!session?.accessToken;

  const [loading, setLoading] = useState(true);
  const [visibility, setVisibility] = useState({});
  const [features, setFeatures] = useState({});
  const [delegation, setDelegation] = useState({});
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!authed) return;
    setLoading(true);
    try {
      const res = await fetch(`${API}/crm/settings`, { headers: api });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Failed to load settings");
      const cfg = data?.data || {};
      setVisibility(cfg.visibility || {});
      setFeatures(cfg.features || {});
      setDelegation(cfg.delegation || {});
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [api, authed]);

  useEffect(() => {
    load();
  }, [load]);

  const saveConfig = async (patch, success) => {
    setSaving(true);
    try {
      const res = await fetch(`${API}/crm/settings`, {
        method: "POST",
        headers: api,
        body: JSON.stringify(patch),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.status !== "success")
        throw new Error(data.message || "Failed to save");
      const cfg = data.data || {};
      if (cfg.visibility) setVisibility(cfg.visibility);
      if (cfg.features) setFeatures(cfg.features);
      if (cfg.delegation) setDelegation(cfg.delegation);
      if (success) toast.success(success);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="px-4 py-10 text-center text-[13px] text-slate-400">
        Loading permissions…
      </div>
    );
  }

  return (
    <div className="w-full space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-500 pb-8">
      <Block
        title="Team & roles"
        desc="Users, roles and invites are managed at workspace level."
        action={
          <Link href="/users">
            <Btn variant="outline">
              Manage users <ArrowUpRight className="w-3.5 h-3.5" />
            </Btn>
          </Link>
        }
      >
        <div className="px-4 py-4 text-[12.5px] text-slate-500 dark:text-slate-400">
          Role assignment, guest invites and organization access live under
          User Management — this section only holds CRM-scoped defaults below.
        </div>
      </Block>

      <Block
        title="Visibility (read scope)"
        desc="Default record visibility per area. Stored per organization."
      >
        <div className="divide-y divide-slate-100 dark:divide-slate-800/60">
          {VISIBILITY_ROWS.map((v) => (
            <Row key={v.key} title={v.item}>
              <SelectField
                value={visibility[v.key] || VISIBILITY_OPTIONS[2]}
                onChange={(val) =>
                  saveConfig({ visibility: { [v.key]: val } })
                }
                options={VISIBILITY_OPTIONS}
                className="!py-1.5 !text-[12px]"
              />
            </Row>
          ))}
        </div>
      </Block>

      <Block
        title="Feature access"
        desc="Modules visible in the CRM sidebar. Turning one off hides it for everyone."
      >
        <div className="divide-y divide-slate-100 dark:divide-slate-800/60">
          {FEATURE_ROWS.map((f, i) => (
            <Row
              key={f.key}
              title={f.name}
              last={i === FEATURE_ROWS.length - 1}
            >
              <Toggle
                on={features[f.key] !== false}
                onChange={(v) => saveConfig({ features: { [f.key]: v } })}
                ariaLabel={`Toggle ${f.name}`}
              />
            </Row>
          ))}
        </div>
      </Block>

      <Block
        title="Admin delegation"
        desc="Allow admins to manage billing and security without owner access."
      >
        <Row title="Delegate billing" desc="Admins can view invoices and change plan.">
          <Toggle
            on={!!delegation.billing}
            onChange={(v) => saveConfig({ delegation: { billing: v } })}
            ariaLabel="Delegate billing"
          />
        </Row>
        <Row title="Delegate security" desc="Admins can manage security settings." last>
          <Toggle
            on={!!delegation.security}
            onChange={(v) => saveConfig({ delegation: { security: v } })}
            ariaLabel="Delegate security"
          />
        </Row>
      </Block>
      {saving && (
        <div className="fixed bottom-6 right-6 z-50 px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-[12px] font-bold shadow-lg">
          Saving…
        </div>
      )}
    </div>
  );
}
