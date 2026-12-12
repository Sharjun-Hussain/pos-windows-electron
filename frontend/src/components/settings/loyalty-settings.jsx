"use client";

import { Activity, Coins, DollarSign, Gift, Info, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useSettings } from "@/app/hooks/swr/useSettings";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import {
  fieldLabelCls,
  hintCls,
  inputCls,
  SaveBar,
  SettingsCard,
  switchCls,
} from "./settings-primitives";

export function LoyaltySettings() {
  const { useModularSettings, updateModularSettings } = useSettings();
  const { data: response, isLoading } = useModularSettings("loyalty");
  const [isSaving, setIsSaving] = useState(false);
  const [settings, setSettings] = useState({
    points_per_currency: 1,
    redemption_rate: 0.01,
    min_redemption_points: 0,
    is_active: true,
  });

  useEffect(() => {
    if (response?.data) {
      setSettings(response.data);
    }
  }, [response]);

  const handleSave = async () => {
    setIsSaving(true);
    const result = await updateModularSettings("loyalty", settings);
    if (result.success) {
      toast.success("Loyalty settings saved successfully");
    } else {
      toast.error("Failed to update loyalty settings");
    }
    setIsSaving(false);
  };

  const updateField = (field, value) => {
    setSettings((prev) => ({ ...prev, [field]: value }));
  };

  const pointsPerCurrency = Number(settings.points_per_currency) || 0;
  const redemptionRate = Number(settings.redemption_rate) || 0;
  const minRedemptionPoints = Number(settings.min_redemption_points) || 0;
  const samplePointsEarned = Math.round(100 * pointsPerCurrency);
  const sampleDiscountValue = (samplePointsEarned * redemptionRate).toFixed(2);
  const effectiveRewardPct = (pointsPerCurrency * redemptionRate * 100).toFixed(
    1,
  );

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-16">
        <Loader2 className="w-6 h-6 animate-spin text-emerald-600/70" />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:p-5 items-start animate-in fade-in duration-300">
      {/* Left: Accrual & Redemption Rules */}
      <SettingsCard
        className="col-span-full"
        icon={Coins}
        title="Earning & Redemption Rules"
        description="Define how customers earn points on purchases and redeem them at checkout."
        bodyClassName="p-4 sm:p-5 space-y-4"
        footer={
          <SaveBar
            onSave={handleSave}
            isSaving={isSaving}
            className="justify-end pt-0"
          />
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:p-5">
          <div className="space-y-2">
            <Label className={fieldLabelCls}>Points per currency unit</Label>
            <div className="relative group">
              <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none">
                <Coins className="w-4 h-4 text-gray-400 group-focus-within:text-emerald-600 transition-colors" />
              </div>
              <Input
                type="number"
                min="0"
                step="0.1"
                value={settings.points_per_currency}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  updateField(
                    "points_per_currency",
                    Number.isNaN(val) ? 0 : val,
                  );
                }}
                className={cn(
                  inputCls,
                  "pl-9 text-gray-900 dark:text-white focus-visible:ring-emerald-500/30",
                )}
              />
            </div>
            <p className={cn(hintCls, "leading-relaxed")}>
              Example: At {pointsPerCurrency}, a 100.00 purchase earns{" "}
              {samplePointsEarned} points.
            </p>
          </div>

          <div className="space-y-2">
            <Label className={fieldLabelCls}>
              Redemption rate (value per point)
            </Label>
            <div className="relative group">
              <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none">
                <DollarSign className="w-4 h-4 text-gray-400 group-focus-within:text-emerald-600 transition-colors" />
              </div>
              <Input
                type="number"
                min="0"
                step="0.001"
                value={settings.redemption_rate}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  updateField("redemption_rate", Number.isNaN(val) ? 0 : val);
                }}
                className={cn(
                  inputCls,
                  "pl-9 text-gray-900 dark:text-white focus-visible:ring-emerald-500/30",
                )}
              />
            </div>
            <p className={cn(hintCls, "leading-relaxed")}>
              Example: At {redemptionRate}, 100 points equal{" "}
              {(100 * redemptionRate).toFixed(2)} in discount.
            </p>
          </div>
        </div>

        <div className="pt-5 border-t border-gray-100 dark:border-white/[0.06]">
          <div className="max-w-sm space-y-2">
            <Label className={fieldLabelCls}>
              Minimum redemption threshold
            </Label>
            <div className="relative group">
              <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none">
                <Activity className="w-4 h-4 text-gray-400 group-focus-within:text-emerald-600 transition-colors" />
              </div>
              <Input
                type="number"
                min="0"
                step="1"
                value={settings.min_redemption_points}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10);
                  updateField(
                    "min_redemption_points",
                    Number.isNaN(val) ? 0 : val,
                  );
                }}
                className={cn(
                  inputCls,
                  "pl-9 text-gray-900 dark:text-white focus-visible:ring-emerald-500/30",
                )}
              />
            </div>
            <p className={cn(hintCls, "leading-relaxed")}>
              Customers must accumulate at least this many points before
              redeeming.
            </p>
          </div>
        </div>

        {/* Live Calculation Preview */}
        <div className="rounded-lg border border-gray-200/80 dark:border-white/[0.07] bg-gray-50/70 dark:bg-white/[0.03] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="text-[12.5px] text-gray-600 dark:text-gray-300">
            Sample calculation: A 100.00 order earns{" "}
            <span className="text-gray-900 dark:text-gray-100 font-semibold">
              {samplePointsEarned} points
            </span>{" "}
            worth{" "}
            <span className="text-emerald-700 dark:text-emerald-400 font-medium">
              {sampleDiscountValue}
            </span>{" "}
            off future orders.
          </div>
          <span className="text-[11.5px] font-medium text-gray-600 dark:text-gray-300 tabular-nums">
            {effectiveRewardPct}% reward rate
          </span>
        </div>
      </SettingsCard>

      {/* Right: Program Status */}
      <SettingsCard
        title={
          <span className="flex items-center gap-2.5">
            <Gift className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            Program Status
          </span>
        }
        action={
          <span
            className={cn(
              "text-[11.5px] font-semibold px-2.5 py-0.5 rounded-full border",
              settings.is_active
                ? "bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-500/30"
                : "bg-gray-200 dark:bg-gray-800 text-gray-800 dark:text-gray-200 border-gray-300 dark:border-gray-600",
            )}
          >
            {settings.is_active ? "Active" : "Paused"}
          </span>
        }
        bodyClassName="p-4 sm:p-5 space-y-4"
      >
        <div className="flex items-center justify-between gap-4 p-3.5 rounded-lg border border-gray-200/80 dark:border-white/[0.07] bg-gray-50/70 dark:bg-[#16171a]">
          <div className="space-y-0.5">
            <p className="text-[13px] font-semibold text-gray-900 dark:text-gray-100">
              Enable loyalty system
            </p>
            <p className="text-[11.5px] font-medium text-gray-500 dark:text-gray-400">
              Allow earning and redeeming points
            </p>
          </div>
          <Switch
            checked={settings.is_active}
            onCheckedChange={(v) => updateField("is_active", v)}
            className={switchCls}
          />
        </div>

        <div className="p-3.5 rounded-lg bg-gray-50/70 dark:bg-white/[0.03] border border-gray-100 dark:border-white/[0.06] flex gap-2.5">
          <Info className="w-4 h-4 text-gray-500 dark:text-gray-400 shrink-0 mt-0.5" />
          <p className="text-[12.5px] text-gray-600 dark:text-gray-300 leading-relaxed">
            When paused, customers will not earn or redeem points at checkout,
            while existing point balances remain preserved.
          </p>
        </div>

        <div className="pt-3 border-t border-gray-100 dark:border-white/[0.06] space-y-2 text-[12.5px] text-gray-500 dark:text-gray-400">
          <div className="flex items-center justify-between">
            <span>Minimum to redeem</span>
            <span className="text-gray-900 dark:text-gray-100 font-semibold tabular-nums">
              {minRedemptionPoints} pts
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span>Effective return</span>
            <span className="text-gray-900 dark:text-gray-100 font-semibold tabular-nums">
              {effectiveRewardPct}%
            </span>
          </div>
        </div>
      </SettingsCard>
    </div>
  );
}
