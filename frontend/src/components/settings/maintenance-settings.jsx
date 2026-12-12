"use client";
import { format } from "date-fns";
import {
  AlertTriangle,
  Bell,
  Calendar as CalendarIcon,
  Globe,
  HardDrive,
  Settings2,
} from "lucide-react";
import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import api from "@/lib/axios";
import { cn } from "@/lib/utils";
import {
  fieldLabelCls,
  iconTileCls,
  inputCls,
  saveButtonCls,
  sectionHeadingCls,
  switchCls,
} from "./settings-primitives";

export function MaintenanceSettings() {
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
        if (c) {
          setConfig(c);
        }
      })
      .finally(() => setIsLoading(false));
  }, [session]);

  const handleSave = async () => {
    try {
      await api.post("/maintenance/config", config, {
        headers: { Authorization: `Bearer ${session.accessToken}` },
      });
      toast.success("System maintenance schedule updated remotely.");
    } catch (_error) {
      toast.error("Failed to update maintenance settings.");
    }
  };

  if (isLoading)
    return (
      <div className="h-40 w-full animate-pulse bg-gray-100 rounded-lg"></div>
    );

  // Time picker helpers
  const handleDateUpdate = (field, newDate) => {
    if (!newDate) return;
    const current = config[field] ? new Date(config[field]) : new Date();
    newDate.setHours(current.getHours());
    newDate.setMinutes(current.getMinutes());

    // Output in format recognized by the API/local string (ISO fallback)
    setConfig({ ...config, [field]: newDate.toISOString() });
  };

  const handleTimeUpdate = (field, timeStr) => {
    if (!timeStr) return;
    const [hours, minutes] = timeStr.split(":");
    const current = config[field] ? new Date(config[field]) : new Date();
    current.setHours(Number(hours), Number(minutes));
    setConfig({ ...config, [field]: current.toISOString() });
  };

  const getTimeStr = (field) => {
    if (!config[field]) return "00:00";
    const d = new Date(config[field]);
    return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  };

  const getDateObj = (field) => {
    return config[field] ? new Date(config[field]) : undefined;
  };

  return (
    <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Main Controller Block */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left Side: Scheduling Config */}
        <div className="lg:col-span-8 space-y-4">
          <div className="relative overflow-hidden rounded-lg border border-gray-200/80 dark:border-white/[0.07] bg-white dark:bg-[#1a1b1e] shadow-none p-4 sm:p-5 sm:p-8">
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-white/[0.06] pb-6 mb-6">
              <div>
                <h3 className="text-[14px] font-semibold text-gray-900 dark:text-gray-100 tracking-tight">
                  Maintenance Engine Status
                </h3>
                <p className="text-[12.5px] text-gray-500 dark:text-gray-400 mt-0.5">
                  Master switch to enable or disable maintenance mode.
                </p>
              </div>
              <Switch
                checked={config.enabled}
                onCheckedChange={(v) => setConfig({ ...config, enabled: v })}
                className={switchCls}
              />
            </div>

            {/* Config Panels */}
            <div
              className={cn(
                "space-y-4 transition-all duration-300",
                !config.enabled && "opacity-50 pointer-events-none",
              )}
            >
              {/* Triggers */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="border border-gray-200/80 dark:border-white/[0.07] rounded-lg p-4 sm:p-5 hover:border-emerald-200 dark:hover:border-emerald-500/30 transition-colors">
                  <div className="flex items-center justify-between mb-4">
                    <div
                      className={cn(
                        iconTileCls,
                        "bg-blue-500/10 text-blue-600 dark:text-blue-400",
                      )}
                    >
                      <Bell className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                    </div>
                    <Switch
                      checked={config.enable_before_alert}
                      onCheckedChange={(v) =>
                        setConfig({
                          ...config,
                          enable_before_alert: v,
                          ...(v ? { is_maintenance_time: false } : {}),
                        })
                      }
                    />
                  </div>
                  <h4 className="text-[13px] font-semibold text-gray-900 dark:text-gray-100">
                    Pre-Maintenance Alert
                  </h4>
                  <p className="text-[11.5px] font-medium text-gray-500 dark:text-gray-400 mt-2 leading-relaxed">
                    Show a dismissible alert in the header to notify online
                    users about upcoming maintenance.
                  </p>
                </div>
                <div className="border border-gray-200/80 dark:border-white/[0.07] rounded-lg p-4 sm:p-5 hover:border-red-200 dark:hover:border-red-500/30 transition-colors">
                  <div className="flex items-center justify-between mb-4">
                    <div
                      className={cn(
                        iconTileCls,
                        "bg-red-500/10 text-red-600 dark:text-red-400",
                      )}
                    >
                      <HardDrive className="w-5 h-5 text-red-600 dark:text-red-400" />
                    </div>
                    <Switch
                      checked={config.is_maintenance_time}
                      onCheckedChange={(v) =>
                        setConfig({
                          ...config,
                          is_maintenance_time: v,
                          ...(v ? { enable_before_alert: false } : {}),
                        })
                      }
                    />
                  </div>
                  <h4 className="text-[13px] font-semibold text-gray-900 dark:text-gray-100">
                    Immediate Lockout
                  </h4>
                  <p className="text-[11.5px] font-medium text-gray-500 dark:text-gray-400 mt-2 leading-relaxed">
                    Immediately lock out all users except Super Admins,
                    regardless of the schedule.
                  </p>
                </div>
              </div>

              {/* Shadcn Calendars */}
              <div className="space-y-4 pt-4">
                <h4
                  className={cn(sectionHeadingCls, "flex items-center gap-2")}
                >
                  <CalendarIcon className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  Execution Schedule Window
                </h4>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:p-5 bg-gray-50/70 dark:bg-white/[0.03] p-4 sm:p-5 rounded-lg border border-gray-100 dark:border-white/[0.06]">
                  {/* Start Time Config */}
                  <div className="space-y-3 min-w-0">
                    <Label className={fieldLabelCls}>
                      Start Execution (UTC)
                    </Label>
                    <div className="flex flex-col gap-3">
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button
                            variant={"outline"}
                            className={cn(
                              "w-full justify-start text-left font-normal h-10 rounded-md border-gray-200/80 dark:border-white/[0.08] bg-white dark:bg-[#16171a] font-medium text-sm shadow-none transition-colors hover:bg-gray-50 dark:hover:bg-white/[0.03] overflow-hidden",
                              !config.start_time && "text-muted-foreground",
                            )}
                          >
                            <CalendarIcon className="mr-2 h-4 w-4 shrink-0" />
                            <span className="truncate">
                              {getDateObj("start_time") ? (
                                format(getDateObj("start_time"), "MMM d, yyyy")
                              ) : (
                                <span>Pick a date</span>
                              )}
                            </span>
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <Calendar
                            mode="single"
                            selected={getDateObj("start_time")}
                            onSelect={(d) => handleDateUpdate("start_time", d)}
                            initialFocus
                          />
                        </PopoverContent>
                      </Popover>
                      <div className="relative shrink-0">
                        <Input
                          type="time"
                          className="w-full h-10 rounded-md border-gray-200/80 dark:border-white/[0.08] bg-white dark:bg-[#16171a] font-medium text-sm"
                          value={getTimeStr("start_time")}
                          onChange={(e) =>
                            handleTimeUpdate("start_time", e.target.value)
                          }
                        />
                      </div>
                    </div>
                  </div>

                  {/* End Time Config */}
                  <div className="space-y-3 min-w-0">
                    <Label className={fieldLabelCls}>
                      Service Restoration (UTC)
                    </Label>
                    <div className="flex flex-col gap-3">
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button
                            variant={"outline"}
                            className={cn(
                              "w-full justify-start text-left font-normal h-10 rounded-md border-gray-200/80 dark:border-white/[0.08] bg-white dark:bg-[#16171a] font-medium text-sm shadow-none transition-colors hover:bg-gray-50 dark:hover:bg-white/[0.03] overflow-hidden",
                              !config.end_time && "text-muted-foreground",
                            )}
                          >
                            <CalendarIcon className="mr-2 h-4 w-4 shrink-0" />
                            <span className="truncate">
                              {getDateObj("end_time") ? (
                                format(getDateObj("end_time"), "MMM d, yyyy")
                              ) : (
                                <span>Pick a date</span>
                              )}
                            </span>
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <Calendar
                            mode="single"
                            selected={getDateObj("end_time")}
                            onSelect={(d) => handleDateUpdate("end_time", d)}
                            initialFocus
                          />
                        </PopoverContent>
                      </Popover>
                      <div className="relative shrink-0">
                        <Input
                          type="time"
                          className="w-full h-10 rounded-md border-gray-200/80 dark:border-white/[0.08] bg-white dark:bg-[#16171a] font-medium text-sm"
                          value={getTimeStr("end_time")}
                          onChange={(e) =>
                            handleTimeUpdate("end_time", e.target.value)
                          }
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Multilingual Communications */}
              <div className="space-y-4 pt-4 border-t border-gray-100 dark:border-white/[0.06]">
                <h4
                  className={cn(sectionHeadingCls, "flex items-center gap-2")}
                >
                  <Globe className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  Multilingual Display Messages
                </h4>

                <div className="space-y-4">
                  <div className="grid gap-2">
                    <Label
                      className={cn(fieldLabelCls, "flex items-center gap-2")}
                    >
                      <div className="w-1.5 h-1.5 rounded-full bg-blue-500"></div>{" "}
                      English Message
                    </Label>
                    <Input
                      value={config.messages?.en || ""}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          messages: { ...config.messages, en: e.target.value },
                        })
                      }
                      placeholder="e.g. We are performing scheduled maintenance..."
                      className={inputCls}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label
                      className={cn(fieldLabelCls, "flex items-center gap-2")}
                    >
                      <div className="w-1.5 h-1.5 rounded-full bg-amber-500"></div>{" "}
                      Tamil Message
                    </Label>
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
                  </div>
                  <div className="grid gap-2">
                    <Label
                      className={cn(fieldLabelCls, "flex items-center gap-2")}
                    >
                      <div className="w-1.5 h-1.5 rounded-full bg-rose-500"></div>{" "}
                      Sinhala Message
                    </Label>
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
              </div>
            </div>
          </div>
        </div>

        {/* Right Side: Overview & Save */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-gray-50/70 dark:bg-white/[0.03] border border-gray-200/80 dark:border-white/[0.07] rounded-lg p-4 sm:p-5 shadow-none sticky top-24">
            <div
              className={cn(
                iconTileCls,
                "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
                "mb-6",
              )}
            >
              <Settings2 className="w-5 h-5" />
            </div>

            <h3 className="text-[14px] font-semibold text-gray-900 dark:text-gray-100 tracking-tight mb-2">
              Deploy Schedule
            </h3>
            <p className="text-[12.5px] text-gray-500 dark:text-gray-400 mb-8 leading-relaxed">
              Saving the schedule applies it to all active sessions immediately.
              If &quot;Immediate Lockout&quot; is on, users are signed out right
              away.
            </p>

            <div className="bg-amber-50 dark:bg-amber-500/10 border border-amber-100 dark:border-amber-500/20 p-4 rounded-lg mb-6">
              <div className="flex gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0" />
                <div>
                  <h4 className="text-[13px] font-semibold text-amber-900 dark:text-amber-400">
                    Super Admin Access
                  </h4>
                  <p className="text-[11.5px] font-medium text-amber-700/80 dark:text-amber-400/80 mt-1 leading-relaxed">
                    Super Admins can bypass the lockout via the overlay button
                    at any time.
                  </p>
                </div>
              </div>
            </div>

            <Button
              size="lg"
              onClick={handleSave}
              className={cn(saveButtonCls, "w-full")}
            >
              Save Schedule
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
