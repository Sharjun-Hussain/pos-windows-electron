import { useEffect } from "react";
import { useSettingsStore } from "@/store/useSettingsStore";

export default function ZoomEffect() {
  const zoomLevel = useSettingsStore((s) => s.global?.zoomLevel ?? 1);

  useEffect(() => {
    const clamped = Math.min(2, Math.max(0.5, Number(zoomLevel) || 1));
    try {
      document.documentElement.style.setProperty("--zoom-level", String(clamped));
      if (typeof window !== "undefined" && window.api?.setZoomFactor) {
        window.api.setZoomFactor(clamped);
      } else {
        document.body.style.zoom = String(clamped);
      }
    } catch {
      /* ignore */
    }
  }, [zoomLevel]);

  return null;
}

