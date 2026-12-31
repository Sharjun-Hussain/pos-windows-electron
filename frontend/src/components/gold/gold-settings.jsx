"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Settings, Save } from "lucide-react";
import { PageHeader } from "@/components/general/page-header";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { usePermission } from "@/hooks/use-permission";
import { PERMISSIONS } from "@/lib/permissions";
import { useGoldApi, SL_PURITY_PRESETS } from "./gold-api";

export default function GoldSettings() {
  const { request, ready } = useGoldApi();
  const { hasPermission } = usePermission();
  const canManage = hasPermission(PERMISSIONS.GOLD_MANAGE);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [viaCap, setViaCap] = useState(false);
  const [form, setForm] = useState({
    enabled: false,
    default_purity: 916,
    rate_lock_validity_hours: 24,
    allow_rate_lock_expiry_honor: true,
    credit: {
      default_mode: "fixed_money",
      default_interest_type: "none",
      default_interest_rate_pct: 0,
    },
    rate_api: {
      provider: "",
      auto_apply: false,
    },
    market_spread: {
      premium_pct: 0,
      buy_margin_pct: 2.5,
      sell_margin_pct: 0.5,
    },
  });

  useEffect(() => {
    if (!ready) return;
    setLoading(true);
    request("/config")
      .then((data) => {
        if (data?.settings) setForm(data.settings);
        setViaCap(Boolean(data?.enabled_via_capability));
      })
      .catch((err) => toast.error(err.message))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        enabled: Boolean(form.enabled),
        default_purity: Number(form.default_purity),
        rate_lock_validity_hours: Number(form.rate_lock_validity_hours),
        allow_rate_lock_expiry_honor: Boolean(
          form.allow_rate_lock_expiry_honor
        ),
        credit: {
          default_mode: form.credit.default_mode,
          default_interest_type: form.credit.default_interest_type,
          default_interest_rate_pct: Number(
            form.credit.default_interest_rate_pct || 0
          ),
        },
        rate_api: {
          provider: form.rate_api.provider || "",
          auto_apply: Boolean(form.rate_api.auto_apply),
        },
        market_spread: {
          premium_pct: Number(form.market_spread?.premium_pct ?? 0),
          buy_margin_pct: Number(form.market_spread?.buy_margin_pct ?? 2.5),
          sell_margin_pct: Number(form.market_spread?.sell_margin_pct ?? 0.5),
        },
      };
      const res = await request("/config", { method: "PUT", body: payload });
      if (res?.settings) setForm(res.settings);
      toast.success("Gold shop settings saved");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col gap-6 p-6">
        <PageHeader title="Gold Settings" icon={Settings} />
        <Skeleton className="h-64 w-full max-w-2xl" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 p-6">
      <PageHeader title="Gold Settings" icon={Settings} />

      <form onSubmit={save} className="grid gap-6 max-w-2xl">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Defaults</CardTitle>
            {viaCap && (
              <CardDescription>
                Gold Shop is automatically enabled for jewelry businesses.
              </CardDescription>
            )}
          </CardHeader>
          <CardContent className="grid gap-4">
            {!viaCap && (
              <div className="flex items-center justify-between">
                <div>
                  <Label>Enable Gold Shop</Label>
                  <p className="text-xs text-muted-foreground">
                    Show gold sales, purchases, rates and jobs for this organization.
                  </p>
                </div>
                <Switch
                  checked={Boolean(form.enabled)}
                  disabled={!canManage}
                  onCheckedChange={(v) => setForm({ ...form, enabled: v })}
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="default_purity">Default Karat</Label>
                <Select
                  disabled={!canManage}
                  value={String(form.default_purity)}
                  onValueChange={(v) =>
                    setForm({ ...form, default_purity: Number(v) })
                  }
                >
                  <SelectTrigger id="default_purity">
                    <SelectValue placeholder="Select karat" />
                  </SelectTrigger>
                  <SelectContent>
                    {SL_PURITY_PRESETS.map((p) => (
                      <SelectItem key={p.purity} value={String(p.purity)}>
                        {p.label} · {p.purity}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="lock_hours">Rate Lock Validity (hours)</Label>
                <Input
                  id="lock_hours"
                  type="number"
                  min="1"
                  max="720"
                  disabled={!canManage}
                  value={form.rate_lock_validity_hours}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      rate_lock_validity_hours: e.target.value,
                    })
                  }
                />
              </div>
            </div>

            <div className="flex items-center justify-between">
              <div>
                <Label>Honor Expired Rate Locks</Label>
                <p className="text-xs text-muted-foreground">
                  Allow converting an expired lock during a sale.
                </p>
              </div>
              <Switch
                checked={Boolean(form.allow_rate_lock_expiry_honor)}
                disabled={!canManage}
                onCheckedChange={(v) =>
                  setForm({ ...form, allow_rate_lock_expiry_honor: v })
                }
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Credit / Loan Defaults</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4">
            <div className="grid grid-cols-3 gap-4">
              <div className="grid gap-2">
                <Label>Default Mode</Label>
                <Select
                  value={form.credit.default_mode}
                  disabled={!canManage}
                  onValueChange={(v) =>
                    setForm({
                      ...form,
                      credit: { ...form.credit, default_mode: v },
                    })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="fixed_money">Fixed Money</SelectItem>
                    <SelectItem value="fixed_weight">Fixed Weight</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Market Margin</CardTitle>
            <CardDescription>
              Adjusts buy and sell margins on the live market board fallback feed.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="grid gap-2">
              <Label htmlFor="ms_premium">SL Premium (%)</Label>
              <Input
                id="ms_premium"
                type="number"
                step="0.1"
                min="-50"
                max="100"
                disabled={!canManage}
                value={form.market_spread?.premium_pct ?? 0}
                onChange={(e) =>
                  setForm({
                    ...form,
                    market_spread: {
                      ...form.market_spread,
                      premium_pct: e.target.value,
                    },
                  })
                }
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="ms_buy">Buy Margin (-%)</Label>
              <Input
                id="ms_buy"
                type="number"
                step="0.1"
                min="0"
                max="50"
                disabled={!canManage}
                value={form.market_spread?.buy_margin_pct ?? 2.5}
                onChange={(e) =>
                  setForm({
                    ...form,
                    market_spread: {
                      ...form.market_spread,
                      buy_margin_pct: e.target.value,
                    },
                  })
                }
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="ms_sell">Sell Margin (+%)</Label>
              <Input
                id="ms_sell"
                type="number"
                step="0.1"
                min="0"
                max="50"
                disabled={!canManage}
                value={form.market_spread?.sell_margin_pct ?? 0.5}
                onChange={(e) =>
                  setForm({
                    ...form,
                    market_spread: {
                      ...form.market_spread,
                      sell_margin_pct: e.target.value,
                    },
                  })
                }
              />
            </div>
          </CardContent>
        </Card>

        {canManage && (
          <div>
            <Button type="submit" disabled={saving}>
              <Save className="h-4 w-4 mr-2" />
              {saving ? "Saving…" : "Save Settings"}
            </Button>
          </div>
        )}
      </form>
    </div>
  );
}

