"use client";
import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import api from "@/lib/axios";
import {
  fieldLabelCls,
  inputCls,
  SaveBar,
  SettingsCard,
  switchCls,
} from "./settings-primitives";

export function MaintenanceConfigCard() {
  const [config, setConfig] = useState({
    enabled: false,
    is_maintenance_time: false,
    enable_before_alert: false,
    start_time: "",
    end_time: "",
    messages: { en: "", ta: "", si: "" },
  });
  const [isLoading, setIsLoading] = useState(true);

  const { data: session } = useSession();

  useEffect(() => {
    if (!session?.accessToken) return;

    api
      .get("/system-maintenance/status", {
        headers: { Authorization: `Bearer ${session.accessToken}` },
      })
      .then((res) => {
        const c = res.data?.data || res.data;
        if (c) setConfig(c);
      })
      .finally(() => setIsLoading(false));
  }, [session]);

  const handleSave = async () => {
    try {
      await api.post("/maintenance/config", config, {
        headers: { Authorization: `Bearer ${session.accessToken}` },
      });
      toast.success("Maintenance settings updated successfully.");
    } catch (_error) {
      toast.error("Failed to update maintenance settings.");
    }
  };

  if (isLoading) return null;

  return (
    <SettingsCard
      title="Maintenance Mode"
      description="Set up maintenance alerts and scheduled access blocks for users."
      className="py-0 mb-6"
      bodyClassName="p-4 sm:p-5 space-y-4"
    >
      <div className="flex items-center space-x-2">
        <Switch
          checked={config.enabled}
          onCheckedChange={(v) => setConfig({ ...config, enabled: v })}
          className={switchCls}
        />
        <Label className={fieldLabelCls}>Enable Maintenance Features</Label>
      </div>

      {config.enabled && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-4 p-4 rounded-lg border border-gray-100 dark:border-white/[0.06] bg-gray-50/70 dark:bg-white/[0.03]">
          <div className="flex flex-col gap-2">
            <Label className={fieldLabelCls}>
              Upcoming Maintenance Alert (Dismissible)
            </Label>
            <Switch
              checked={config.enable_before_alert}
              onCheckedChange={(v) =>
                setConfig({ ...config, enable_before_alert: v })
              }
              className={switchCls}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label className={fieldLabelCls}>
              Active Maintenance Mode (Blocks Users)
            </Label>
            <Switch
              checked={config.is_maintenance_time}
              onCheckedChange={(v) =>
                setConfig({ ...config, is_maintenance_time: v })
              }
              className={switchCls}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label className={fieldLabelCls}>Start Time (UTC)</Label>
            <Input
              type="datetime-local"
              value={config.start_time || ""}
              onChange={(e) =>
                setConfig({ ...config, start_time: e.target.value })
              }
              className={inputCls}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label className={fieldLabelCls}>End Time (UTC)</Label>
            <Input
              type="datetime-local"
              value={config.end_time || ""}
              onChange={(e) =>
                setConfig({ ...config, end_time: e.target.value })
              }
              className={inputCls}
            />
          </div>
          <div className="col-span-full space-y-2 mt-2 border-t border-gray-100 dark:border-white/[0.06] pt-4">
            <Label className={fieldLabelCls}>English Message</Label>
            <Input
              value={config.messages?.en || ""}
              onChange={(e) =>
                setConfig({
                  ...config,
                  messages: { ...config.messages, en: e.target.value },
                })
              }
              className={inputCls}
            />
            <Label className={fieldLabelCls}>Tamil Message</Label>
            <Input
              value={config.messages?.ta || ""}
              onChange={(e) =>
                setConfig({
                  ...config,
                  messages: { ...config.messages, ta: e.target.value },
                })
              }
              className={inputCls}
            />
            <Label className={fieldLabelCls}>Sinhala Message</Label>
            <Input
              value={config.messages?.si || ""}
              onChange={(e) =>
                setConfig({
                  ...config,
                  messages: { ...config.messages, si: e.target.value },
                })
              }
              className={inputCls}
            />
          </div>
        </div>
      )}

      <SaveBar
        onSave={handleSave}
        saveLabel="Save Settings"
        className="justify-start pt-4"
      />
    </SettingsCard>
  );
}
