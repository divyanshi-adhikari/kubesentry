import { useCallback, useEffect, useState } from "react";
import type { ControlCenterSettings, ThemeMode } from "../types/api";
import { DEFAULT_SETTINGS, SETTINGS_STORAGE_KEY } from "../utils/constants";

function loadSettings(): ControlCenterSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<ControlCenterSettings>;
    return {
      apiBaseUrl: parsed.apiBaseUrl?.trim() || DEFAULT_SETTINGS.apiBaseUrl,
      pollingIntervalMs:
        typeof parsed.pollingIntervalMs === "number" && parsed.pollingIntervalMs >= 1000
          ? parsed.pollingIntervalMs
          : DEFAULT_SETTINGS.pollingIntervalMs,
      theme: parsed.theme === "light" ? "light" : "dark",
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function useControlCenterSettings() {
  const [settings, setSettings] = useState<ControlCenterSettings>(loadSettings);

  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
  }, [settings.theme]);

  const updateSettings = useCallback((next: ControlCenterSettings) => {
    setSettings(next);
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
  }, []);

  const toggleTheme = useCallback(() => {
    setSettings((prev) => {
      const nextTheme: ThemeMode = prev.theme === "dark" ? "light" : "dark";
      const updated = { ...prev, theme: nextTheme };
      window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
  }, []);

  const resetSettings = useCallback(() => {
    setSettings(DEFAULT_SETTINGS);
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(DEFAULT_SETTINGS));
  }, []);

  return {
    settings,
    updateSettings,
    toggleTheme,
    resetSettings,
  };
}
