"use client";

import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { useSettingsStore } from "@/store/useSettingsStore";
import { Group, messageOf, Row, useApi, usePart } from "./parts";

const THEMES = [
  ["light", "Light"],
  ["dark", "Dark"],
  ["system", "Same as device"],
];

/** A tiny drawing of the app in that theme. */
const Drawing = ({ dark, half }) => (
  <svg
    viewBox="0 0 120 72"
    aria-hidden="true"
    className={cn("block w-full", half && "absolute inset-0")}
    style={
      half
        ? { clipPath: "polygon(50% 0, 100% 0, 100% 100%, 50% 100%)" }
        : undefined
    }
  >
    <rect width="120" height="72" fill={dark ? "#101113" : "#ffffff"} />
    <rect width="22" height="72" fill={dark ? "#1b1c1f" : "#f1f3f5"} />
    {[10, 22, 34].map((y) => (
      <rect
        key={y}
        x="6"
        y={y}
        width="10"
        height="4"
        rx="2"
        fill={dark ? "#3d4046" : "#cfd4da"}
      />
    ))}
    <rect
      x="32"
      y="12"
      width="34"
      height="6"
      rx="3"
      fill={dark ? "#e5e7eb" : "#1f2937"}
    />
    <rect
      x="32"
      y="26"
      width="76"
      height="4"
      rx="2"
      fill={dark ? "#3d4046" : "#d7dbe0"}
    />
    <rect
      x="32"
      y="36"
      width="60"
      height="4"
      rx="2"
      fill={dark ? "#3d4046" : "#d7dbe0"}
    />
    <rect x="32" y="50" width="26" height="10" rx="3" fill="#059669" />
  </svg>
);

/** Text size and motion live in the CRM. Plans without it have no such part. */
function CrmReading() {
  const { call } = useApi();
  const { data } = usePart("/crm/settings");
  const [prefs, setPrefs] = useState(null);
  useEffect(() => {
    if (data) setPrefs(data.preferences || {});
  }, [data]);
  if (!prefs) return null;

  const save = async (key, on) => {
    setPrefs((old) => ({ ...old, [key]: on }));
    try {
      await call("post", "/crm/settings", { preferences: { [key]: on } });
    } catch (e) {
      setPrefs((old) => ({ ...old, [key]: !on }));
      toast.error(messageOf(e));
    }
  };
  return (
    <Group title="In the CRM" note="These change the CRM screens only.">
      {[
        ["largeText", "Larger text"],
        ["reduceMotion", "Less animation"],
      ].map(([key, label]) => (
        <Row key={key} label={label} htmlFor={`crm-${key}`}>
          <Switch
            id={`crm-${key}`}
            checked={Boolean(prefs[key])}
            onCheckedChange={(on) => save(key, on)}
            className="data-[state=checked]:bg-emerald-600"
          />
        </Row>
      ))}
    </Group>
  );
}

export default function PreferencesTab() {
  const { theme, setTheme } = useTheme();
  const language = useSettingsStore((s) => s.global.language || "en");
  const setGlobalSettings = useSettingsStore((s) => s.setGlobalSettings);
  const current = ["light", "dark"].includes(theme) ? theme : "system";

  return (
    <div className="space-y-12">
      <Group title="Preferences" note="Saved on this device.">
        <Row label="Theme">
          <fieldset className="grid max-w-xl grid-cols-3 gap-3">
            <legend className="sr-only">Theme</legend>
            {THEMES.map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={current === id}
                onClick={() => setTheme(id)}
                className="group text-left text-[13px] font-medium text-muted-foreground hover:text-foreground focus-visible:outline-none aria-pressed:text-foreground"
              >
                <span className="relative mb-2 block overflow-hidden rounded-lg ring-1 ring-border transition-shadow group-hover:ring-muted-foreground/50 group-focus-visible:ring-2 group-focus-visible:ring-emerald-500 group-aria-pressed:ring-2 group-aria-pressed:ring-emerald-600">
                  <Drawing dark={id === "dark"} />
                  {id === "system" && <Drawing dark half />}
                </span>
                {label}
              </button>
            ))}
          </fieldset>
        </Row>
        <Row
          label="Language"
          htmlFor="profile-language"
          hint="Some screens are still in English only."
        >
          <select
            id="profile-language"
            aria-describedby="profile-language-hint"
            value={language}
            onChange={(e) => setGlobalSettings({ language: e.target.value })}
            className="h-10 w-full max-w-xl rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
          >
            <option value="en">English</option>
            <option value="ta">தமிழ் (Tamil)</option>
            <option value="ar">العربية (Arabic)</option>
          </select>
        </Row>
      </Group>
      <CrmReading />
    </div>
  );
}
