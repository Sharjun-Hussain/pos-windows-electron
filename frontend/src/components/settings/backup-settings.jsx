"use client";

import {
  AlertCircle,
  ArrowUpCircle,
  CheckCircle2,
  Clock,
  Download,
  Loader2,
  Lock,
  Mail,
  Settings,
  ShieldCheck,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useSettings } from "@/app/hooks/swr/useSettings";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { usePermission } from "@/hooks/use-permission";
import { PERMISSIONS } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import {
  fieldLabelCls,
  inputCls,
  SaveBar,
  SettingsCard,
  selectTriggerCls,
} from "./settings-primitives";

export function BackupSettings() {
  const { hasPermission } = usePermission();
  const { useBusinessSettings, updateBackupConfig, manualDownloadBackup } =
    useSettings();
  const { data: response, isLoading } = useBusinessSettings();
  const [isSaving, setIsSaving] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const { business } = useAppSettings();

  const isEssential = business?.subscription_tier === "Essential";
  const _isProfessional = business?.subscription_tier === "Professional";
  const isEnterprise = business?.subscription_tier === "Enterprise";

  // Essential: No backups at all
  // Professional: Manual only
  // Enterprise: Manual + Automatic

  const canUseManual = !isEssential;
  const canUseAuto = isEnterprise; // Only Enterprise for auto backup per request (Professional is "premium" here but only manual allowed)

  const [formData, setFormData] = useState({
    auto_backup_enabled: false,
    backup_frequency: "Weekly",
    backup_email: "",
  });

  useEffect(() => {
    if (response?.data) {
      const org = response.data;
      setFormData({
        auto_backup_enabled: !!org.auto_backup_enabled,
        backup_frequency: org.backup_frequency || "Weekly",
        backup_email: org.backup_email || org.email || "",
      });
    }
  }, [response]);

  const handleSave = async () => {
    if (!hasPermission(PERMISSIONS.BACKUP_CONFIG)) {
      toast.error(
        "Unauthorized: You do not have permission to modify backup configurations",
      );
      return;
    }
    setIsSaving(true);
    const result = await updateBackupConfig(formData);
    if (result.success) {
      toast.success("Backup configuration synchronized successfully");
    } else {
      toast.error(result.error || "Failed to synchronize backup configuration");
    }
    setIsSaving(false);
  };

  const handleDownload = async () => {
    if (!hasPermission(PERMISSIONS.BACKUP_MANUAL)) {
      toast.error(
        "Unauthorized: You do not have permission to trigger manual backups",
      );
      return;
    }
    setIsDownloading(true);
    toast.info("Generating secure data snapshot. This may take a moment...");
    const result = await manualDownloadBackup();
    if (!result.success) {
      toast.error(result.error || "Failed to generate manual backup");
    } else {
      toast.success("Snapshot generated and download initialized.");
    }
    setIsDownloading(false);
  };

  const updateField = (field, value) =>
    setFormData((prev) => ({ ...prev, [field]: value }));

  if (isLoading)
    return (
      <div className="flex justify-center p-12">
        <Loader2 className="w-8 h-8 animate-spin text-gray-200" />
      </div>
    );

  const org = response?.data;

  return (
    <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-500">
      {/* Feature Status Banner */}
      {isEssential && (
        <Card className="rounded-lg border border-amber-200 dark:border-amber-500/20 bg-amber-50/20 dark:bg-amber-500/5 overflow-hidden mb-6">
          <div className="h-1 bg-amber-500 w-full" />
          <CardContent className="p-4 sm:p-5 flex flex-col items-center text-center space-y-3">
            <div className="p-2 bg-amber-100 dark:bg-amber-500/10 rounded-full">
              <Lock className="w-5 h-5 text-amber-600 dark:text-amber-400" />
            </div>
            <div className="space-y-1">
              <h2 className="text-[14px] font-semibold text-gray-900 dark:text-gray-100 leading-tight">
                Backups unavailable
              </h2>
              <p className="text-[11.5px] font-medium text-gray-500 dark:text-gray-400 max-w-sm mx-auto leading-relaxed">
                Your organization is on the{" "}
                <span className="font-semibold text-amber-700 dark:text-amber-400 underline decoration-amber-300">
                  Essential Plan
                </span>
                . Automated backups are a premium feature.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-xl pt-1">
              <div className="p-3 bg-white dark:bg-[#1a1b1e] border border-gray-100 dark:border-white/[0.06] rounded-lg shadow-sm flex items-start gap-2 text-left">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <div className="text-[11.5px] font-semibold text-gray-900 dark:text-gray-100 leading-none">
                    Professional
                  </div>
                  <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-1 leading-tight">
                    Manual snapshots and data exports enabled.
                  </p>
                </div>
              </div>
              <div className="p-3 bg-white dark:bg-[#1a1b1e] border border-gray-100 dark:border-white/[0.06] rounded-lg shadow-sm flex items-start gap-2 text-left">
                <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 shrink-0 mt-0.5" />
                <div>
                  <div className="text-[11.5px] font-semibold text-gray-900 dark:text-gray-100 leading-none">
                    Enterprise
                  </div>
                  <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-1 leading-tight">
                    Automated hourly snapshots and cloud sync.
                  </p>
                </div>
              </div>
            </div>

            <div className="pt-2">
              <Button
                size="sm"
                className="h-8 px-4 rounded-md bg-amber-600 hover:bg-amber-700 text-white shadow-md shadow-amber-600/10 font-semibold text-[11px] gap-1.5 transition-all active:scale-95"
                onClick={() => {
                  window.location.href = "/settings?tab=subscription";
                }}
              >
                <ArrowUpCircle className="w-3.5 h-3.5 mr-2" /> Upgrade Plan
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {isEssential ? (
        <div className="opacity-40 grayscale pointer-events-none select-none space-y-4">
          <SettingsCard
            icon={Download}
            tint="emerald"
            title="Manual Data Snapshot"
            description="Generate and download a complete backup archive of your organization"
            bodyClassName="p-4 sm:p-5"
          >
            <div className="p-4 sm:p-5 rounded-lg border border-gray-100 dark:border-white/[0.06] bg-gray-50/30 dark:bg-[#141518]/20 flex flex-col md:flex-row items-center justify-between gap-4 sm:p-5">
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-gray-400 dark:text-gray-500">
                  <ShieldCheck className="w-4 h-4" />
                  <h4 className="text-sm font-semibold leading-none">
                    Instant Export
                  </h4>
                </div>
                <p className="text-[11.5px] font-medium text-gray-400 dark:text-gray-500 leading-relaxed max-w-md">
                  Creates a complete ZIP archive with JSON exports of every
                  record in your organization.
                </p>
              </div>
              <Button
                disabled
                className="h-10 px-8 rounded-md bg-gray-200 dark:bg-gray-800 text-gray-400 font-semibold text-[13px]"
              >
                Generate Snapshot
              </Button>
            </div>
          </SettingsCard>

          <SettingsCard
            className="opacity-50"
            icon={Settings}
            tint="indigo"
            title="Automatic Backups"
            description="Schedule automatic backups and email notifications"
            bodyClassName="p-4 sm:p-5"
          >
            <div className="flex items-center justify-between p-4 rounded-lg border border-gray-100 dark:border-white/[0.06] bg-gray-50/20">
              <div className="space-y-1">
                <h4 className="text-sm font-semibold text-gray-400 dark:text-gray-500">
                  Automatic backups
                </h4>
                <p className="text-[11.5px] font-medium text-gray-400 dark:text-gray-500">
                  Runs backups on a schedule
                </p>
              </div>
              <div className="w-11 h-6 rounded-full bg-gray-200 relative" />
            </div>
          </SettingsCard>
        </div>
      ) : (
        <>
          {/* Manual Snapshot Section */}
          <SettingsCard
            icon={Download}
            tint="emerald"
            title="Manual Data Snapshot"
            description="Generate and download a complete backup archive of your organization"
            className={cn(!canUseManual && "opacity-50 pointer-events-none")}
            bodyClassName="p-4 sm:p-5"
          >
            <div className="p-4 sm:p-5 rounded-lg border border-gray-100 dark:border-white/[0.06] bg-gray-50/30 dark:bg-[#141518]/20 flex flex-col md:flex-row items-center justify-between gap-4 sm:p-5">
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-500" />
                  <h4 className="text-sm font-semibold text-gray-900 dark:text-gray-100 leading-none">
                    Instant Export
                  </h4>
                </div>
                <p className="text-[11.5px] font-medium text-gray-500 dark:text-gray-400 leading-relaxed max-w-md">
                  Creates a complete ZIP archive with JSON exports of every
                  record in your organization. Highly recommended before major
                  bulk operations.
                </p>
              </div>

              <Button
                disabled={
                  (!org?.manual_download_enabled &&
                    !hasPermission(PERMISSIONS.BACKUP_ADMIN)) ||
                  isDownloading ||
                  !hasPermission(PERMISSIONS.BACKUP_MANUAL) ||
                  !canUseManual
                }
                onClick={handleDownload}
                className="w-full md:w-auto shrink-0 h-9 px-4 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-[13px] gap-2 transition-all active:scale-95"
              >
                {isDownloading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Download className="w-4 h-4" />
                )}
                Generate Snapshot
              </Button>
            </div>

            {!org?.manual_download_enabled &&
              !hasPermission(PERMISSIONS.BACKUP_ADMIN) && (
                <p className="text-[11.5px] font-medium text-rose-600 dark:text-rose-400 mt-3 flex items-center gap-1.5 ml-1">
                  <AlertCircle className="w-3 h-3" /> Manual downloads are
                  disabled by Super Admin policy.
                </p>
              )}
            {/* ... other manual messages ... */}
          </SettingsCard>

          {/* Automation Protocol Section */}
          <SettingsCard
            icon={Settings}
            tint="indigo"
            title="Automatic Backups"
            description="Schedule automatic backups and email notifications"
            action={
              !canUseAuto && !isEssential ? (
                <Badge className="bg-amber-100 dark:bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-500/20 text-[10px] h-5 px-2 font-semibold uppercase tracking-[0.06em]">
                  Enterprise Exclusive
                </Badge>
              ) : null
            }
            className={cn(
              "transition-opacity duration-300",
              (!org?.backup_enabled ||
                !hasPermission(PERMISSIONS.BACKUP_CONFIG) ||
                !canUseAuto) &&
                "opacity-50 pointer-events-none",
            )}
            bodyClassName="p-4 sm:p-5"
          >
            <div className="space-y-4">
              {/* Toggle Switch */}
              <div className="flex items-center justify-between p-4 rounded-lg border border-indigo-100 dark:border-indigo-900/20 bg-indigo-50/20 dark:bg-indigo-500/5">
                <div className="space-y-1">
                  <h4 className="text-sm font-semibold text-gray-900 dark:text-gray-100">
                    Automatic backups
                  </h4>
                  <p className="text-[11.5px] font-medium text-gray-500 dark:text-gray-400">
                    Runs backups on a schedule for this organization
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={!!formData.auto_backup_enabled}
                  disabled={!canUseAuto}
                  className={cn(
                    "w-11 h-6 rounded-full relative cursor-pointer transition-all duration-300 border-0 p-0",
                    formData.auto_backup_enabled
                      ? "bg-indigo-600"
                      : "bg-gray-200 dark:bg-gray-700",
                    !canUseAuto && "cursor-not-allowed opacity-50",
                  )}
                  onClick={() =>
                    canUseAuto &&
                    updateField(
                      "auto_backup_enabled",
                      !formData.auto_backup_enabled,
                    )
                  }
                >
                  <div
                    className={cn(
                      "absolute top-1 w-4 h-4 rounded-full bg-white transition-all duration-300",
                      formData.auto_backup_enabled ? "left-6" : "left-1",
                    )}
                  />
                </button>
              </div>

              {/* Config Fields */}
              <div
                className={cn(
                  "grid grid-cols-1 lg:grid-cols-2 gap-4 sm:p-5 transition-all duration-300",
                  !formData.auto_backup_enabled && "opacity-40 grayscale",
                )}
              >
                <div className="space-y-1.5">
                  <Label
                    className={cn(fieldLabelCls, "flex items-center gap-2")}
                  >
                    <Mail className="w-3.5 h-3.5 text-gray-400" /> Recipient
                    Email
                  </Label>
                  <Input
                    value={formData.backup_email}
                    onChange={(e) =>
                      updateField("backup_email", e.target.value)
                    }
                    disabled={!formData.auto_backup_enabled}
                    placeholder="e.g. backup@organization.com"
                    className={cn(
                      inputCls,
                      "focus-visible:ring-emerald-500/30",
                    )}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label
                    className={cn(fieldLabelCls, "flex items-center gap-2")}
                  >
                    <Clock className="w-3.5 h-3.5 text-gray-400" /> Backup
                    Frequency
                  </Label>
                  <Select
                    value={formData.backup_frequency}
                    onValueChange={(v) => updateField("backup_frequency", v)}
                    disabled={!formData.auto_backup_enabled}
                  >
                    <SelectTrigger className={selectTriggerCls}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="rounded-md border border-gray-200/80 dark:border-white/[0.08] bg-white dark:bg-[#16171a] shadow-xl">
                      <SelectItem value="Daily" className="text-xs font-medium">
                        Every 24 Hours (Daily)
                      </SelectItem>
                      <SelectItem
                        value="Weekly"
                        className="text-xs font-medium"
                      >
                        Every 7 Days (Weekly)
                      </SelectItem>
                      <SelectItem
                        value="Monthly"
                        className="text-xs font-medium"
                      >
                        Every 30 Days (Monthly)
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Last Execution Info */}
              {org?.last_backup_date && (
                <div className="pt-4 border-t border-gray-100 dark:border-white/[0.06] flex items-center justify-between text-[11.5px] font-medium text-gray-500 dark:text-gray-400">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                    Last Snapshot Success
                  </div>
                  <div className="tabular-nums">
                    {new Date(org.last_backup_date).toLocaleString("en-US", {
                      dateStyle: "long",
                      timeStyle: "short",
                    })}
                  </div>
                </div>
              )}
            </div>
          </SettingsCard>

          {/* Footer Actions */}
          {canUseAuto &&
            org?.backup_enabled &&
            hasPermission(PERMISSIONS.BACKUP_CONFIG) && (
              <SaveBar
                onSave={handleSave}
                isSaving={isSaving}
                saveLabel="Save Backup Settings"
              />
            )}
        </>
      )}
    </div>
  );
}
