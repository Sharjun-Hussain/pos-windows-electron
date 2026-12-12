"use client";

import { useSettings } from "@/app/hooks/swr/useSettings";
import { useState, useEffect } from "react";
import { Card, CardContent, CardFooter, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Gift, Coins, DollarSign, Activity, Save, Loader2, Info } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export function LoyaltySettings() {
  const { useModularSettings, updateModularSettings } = useSettings();
  const { data: response, isLoading } = useModularSettings('loyalty');
  const [isSaving, setIsSaving] = useState(false);
  const [settings, setSettings] = useState({
    points_per_currency: 1,
    redemption_rate: 0.01,
    min_redemption_points: 0,
    is_active: true
  });

  useEffect(() => {
    if (response?.data) {
      setSettings(response.data);
    }
  }, [response]);

  const handleSave = async () => {
    setIsSaving(true);
    const result = await updateModularSettings('loyalty', settings);
    if (result.success) {
      toast.success("Loyalty settings saved successfully");
    } else {
      toast.error("Failed to update loyalty settings");
    }
    setIsSaving(false);
  };

  const updateField = (field, value) => {
    setSettings(prev => ({ ...prev, [field]: value }));
  };

  const pointsPerCurrency = Number(settings.points_per_currency) || 0;
  const redemptionRate = Number(settings.redemption_rate) || 0;
  const minRedemptionPoints = Number(settings.min_redemption_points) || 0;
  const samplePointsEarned = Math.round(100 * pointsPerCurrency);
  const sampleDiscountValue = (samplePointsEarned * redemptionRate).toFixed(2);
  const effectiveRewardPct = (pointsPerCurrency * redemptionRate * 100).toFixed(1);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-16">
        <Loader2 className="w-6 h-6 animate-spin text-emerald-700" />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start animate-in fade-in duration-300">
      {/* Left: Accrual & Redemption Rules */}
      <Card className="lg:col-span-2 border-slate-300 dark:border-slate-700 shadow-sm rounded-xl bg-white dark:bg-[#1a1b1e] overflow-hidden">
        <CardHeader className="px-6 py-4 border-b border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-[#141518]/60">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/30">
              <Coins className="w-4 h-4" />
            </div>
            <div>
              <CardTitle className="text-sm font-bold text-slate-900 dark:text-white">
                Earning & Redemption Rules
              </CardTitle>
              <CardDescription className="text-xs font-normal text-slate-600 dark:text-slate-300 mt-0.5">
                Define how customers earn points on purchases and redeem them at checkout.
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-6 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="space-y-2">
              <Label className="text-[13px] font-bold text-slate-900 dark:text-slate-100">
                Points per currency unit
              </Label>
              <div className="relative group">
                <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none">
                  <Coins className="w-4 h-4 text-slate-500 group-focus-within:text-emerald-700 transition-colors" />
                </div>
                <Input
                  type="number"
                  min="0"
                  step="0.1"
                  value={settings.points_per_currency}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value);
                    updateField('points_per_currency', Number.isNaN(val) ? 0 : val);
                  }}
                  className="pl-9 h-10 bg-white dark:bg-[#141518] border-slate-300 dark:border-slate-700 focus-visible:ring-emerald-600 font-semibold text-sm text-slate-900 dark:text-white rounded-lg"
                />
              </div>
              <p className="text-xs font-normal text-slate-600 dark:text-slate-400 leading-relaxed">
                Example: At {pointsPerCurrency}, a 100.00 purchase earns {samplePointsEarned} points.
              </p>
            </div>

            <div className="space-y-2">
              <Label className="text-[13px] font-bold text-slate-900 dark:text-slate-100">
                Redemption rate (value per point)
              </Label>
              <div className="relative group">
                <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none">
                  <DollarSign className="w-4 h-4 text-slate-500 group-focus-within:text-emerald-700 transition-colors" />
                </div>
                <Input
                  type="number"
                  min="0"
                  step="0.001"
                  value={settings.redemption_rate}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value);
                    updateField('redemption_rate', Number.isNaN(val) ? 0 : val);
                  }}
                  className="pl-9 h-10 bg-white dark:bg-[#141518] border-slate-300 dark:border-slate-700 focus-visible:ring-emerald-600 font-semibold text-sm text-slate-900 dark:text-white rounded-lg"
                />
              </div>
              <p className="text-xs font-normal text-slate-600 dark:text-slate-400 leading-relaxed">
                Example: At {redemptionRate}, 100 points equal {(100 * redemptionRate).toFixed(2)} in discount.
              </p>
            </div>
          </div>

          <div className="pt-5 border-t border-slate-200 dark:border-slate-700">
            <div className="max-w-sm space-y-2">
              <Label className="text-[13px] font-bold text-slate-900 dark:text-slate-100">
                Minimum redemption threshold
              </Label>
              <div className="relative group">
                <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none">
                  <Activity className="w-4 h-4 text-slate-500 group-focus-within:text-emerald-700 transition-colors" />
                </div>
                <Input
                  type="number"
                  min="0"
                  step="1"
                  value={settings.min_redemption_points}
                  onChange={(e) => {
                    const val = parseInt(e.target.value, 10);
                    updateField('min_redemption_points', Number.isNaN(val) ? 0 : val);
                  }}
                  className="pl-9 h-10 bg-white dark:bg-[#141518] border-slate-300 dark:border-slate-700 focus-visible:ring-emerald-600 font-semibold text-sm text-slate-900 dark:text-white rounded-lg"
                />
              </div>
              <p className="text-xs font-normal text-slate-600 dark:text-slate-400 leading-relaxed">
                Customers must accumulate at least this many points before redeeming.
              </p>
            </div>
          </div>

          {/* Live Calculation Preview */}
          <div className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100/80 dark:bg-[#141518] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs font-normal text-slate-800 dark:text-slate-200">
              Sample calculation: A 100.00 order earns{" "}
              <span className="text-slate-950 dark:text-white font-medium">{samplePointsEarned} points</span>
              {" "}worth{" "}
              <span className="text-emerald-700 dark:text-emerald-400 font-medium">{sampleDiscountValue}</span>
              {" "}off future orders.
            </div>
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300 tabular-nums">
              {effectiveRewardPct}% reward rate
            </span>
          </div>
        </CardContent>

        <CardFooter className="px-6 py-4 border-t border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-[#141518]/60 flex justify-end">
          <Button
            onClick={handleSave}
            disabled={isSaving}
            className="bg-emerald-700 hover:bg-emerald-800 text-white font-semibold gap-2 h-9 px-5 rounded-lg shadow-xs"
          >
            {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Save changes
          </Button>
        </CardFooter>
      </Card>

      {/* Right: Program Status */}
      <Card className="border-slate-300 dark:border-slate-700 shadow-sm rounded-xl bg-white dark:bg-[#1a1b1e] overflow-hidden">
        <CardHeader className="px-5 py-4 border-b border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-[#141518]/60">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Gift className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              <CardTitle className="text-sm font-bold text-slate-900 dark:text-white">
                Program Status
              </CardTitle>
            </div>
            <span
              className={cn(
                "text-xs font-medium px-2.5 py-0.5 rounded-full border",
                settings.is_active
                  ? "bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-500/30"
                  : "bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-300 dark:border-slate-600"
              )}
            >
              {settings.is_active ? "Active" : "Paused"}
            </span>
          </div>
        </CardHeader>

        <CardContent className="p-5 space-y-4">
          <div className="flex items-center justify-between gap-4 p-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#141518]">
            <div className="space-y-0.5">
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                Enable loyalty system
              </p>
              <p className="text-xs font-normal text-slate-600 dark:text-slate-300">
                Allow earning and redeeming points
              </p>
            </div>
            <Switch
              checked={settings.is_active}
              onCheckedChange={(v) => updateField('is_active', v)}
              className="data-[state=checked]:bg-emerald-700"
            />
          </div>

          <div className="p-3.5 rounded-lg bg-slate-100/80 dark:bg-[#141518] border border-slate-200 dark:border-slate-700 flex gap-2.5">
            <Info className="w-4 h-4 text-slate-600 dark:text-slate-400 shrink-0 mt-0.5" />
            <p className="text-xs font-normal text-slate-700 dark:text-slate-300 leading-relaxed">
              When paused, customers will not earn or redeem points at checkout, while existing point balances remain preserved.
            </p>
          </div>

          <div className="pt-3 border-t border-slate-200 dark:border-slate-700 space-y-2 text-xs font-normal">
            <div className="flex items-center justify-between text-slate-700 dark:text-slate-300">
              <span>Minimum to redeem</span>
              <span className="text-slate-950 dark:text-white font-medium tabular-nums">{minRedemptionPoints} pts</span>
            </div>
            <div className="flex items-center justify-between text-slate-700 dark:text-slate-300">
              <span>Effective return</span>
              <span className="text-slate-950 dark:text-white font-medium tabular-nums">{effectiveRewardPct}%</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
