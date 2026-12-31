"use client";

import { useTheme } from "next-themes";
import { useEffect, useRef } from "react";
import { useSettings } from "@/app/hooks/swr/useSettings";
import { useSettingsStore } from "@/store/useSettingsStore";

const SHOP_THEME_KEY = "shop-theme-applied";
const readShopTheme = () => {
  try {
    return localStorage.getItem(SHOP_THEME_KEY);
  } catch {
    return null;
  }
};
const saveShopTheme = (theme) => {
  try {
    localStorage.setItem(SHOP_THEME_KEY, theme);
  } catch {
    /* storage is blocked: the shop theme is applied again on the next load */
  }
};

export function GlobalSettingsObserver() {
  const { useModularSettings } = useSettings();
  const { data: response } = useModularSettings("general");
  const { setTheme } = useTheme();
  const setGeneralSettings = useSettingsStore(
    (state) => state.setGeneralSettings,
  );

  // We use a ref to prevent the observer from overriding the theme
  // if the user has manually changed it in this specific session/page-view
  // until the data from the server actually changes.
  const lastServerTheme = useRef(null);
  const lastServerFontSize = useRef(null);
  const lastGeneralData = useRef(null);

  useEffect(() => {
    if (response?.data) {
      const generalData = response.data;

      // Sync general settings (like localization, currency) to Zustand store
      if (JSON.stringify(generalData) !== lastGeneralData.current) {
        setGeneralSettings(generalData);
        lastGeneralData.current = JSON.stringify(generalData);
      }

      if (generalData.interface) {
        const { theme, fontSize } = generalData.interface;

        // Sync Theme: Only if the server theme has actually changed
        // since this browser last applied it. Remembered across reloads, so
        // a person's own dark/light choice is not undone by a refresh.
        lastServerTheme.current ??= readShopTheme();
        if (theme && theme !== lastServerTheme.current) {
          setTheme(theme);
          lastServerTheme.current = theme;
          saveShopTheme(theme);
        }

        // Sync Font Size
        if (fontSize && fontSize !== lastServerFontSize.current) {
          document.documentElement.style.fontSize = `${fontSize}px`;
          lastServerFontSize.current = fontSize;
        }
      }
    }
  }, [response, setTheme, setGeneralSettings]);

  return null;
}
