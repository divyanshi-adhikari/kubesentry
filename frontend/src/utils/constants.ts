import type { ControlCenterSettings } from "../types/api";

export const SETTINGS_STORAGE_KEY = "kubesentry.controlCenter.settings.v1";

export const DEFAULT_API_BASE_URL: string =
  import.meta.env.VITE_API_BASE_URL?.trim() || "http://localhost:8000";

export const EXTERNAL_TOOL_URLS = {
  prometheus: import.meta.env.VITE_PROMETHEUS_URL?.trim() || "http://localhost:9090",
  grafana: import.meta.env.VITE_GRAFANA_URL?.trim() || "http://localhost:3000",
  alertmanager: import.meta.env.VITE_ALERTMANAGER_URL?.trim() || "http://localhost:9093",
};

export const DEFAULT_SETTINGS: ControlCenterSettings = {
  apiBaseUrl: DEFAULT_API_BASE_URL,
  pollingIntervalMs: 5000,
  theme: "dark",
};

export const REQUEST_TIMEOUT_MS = 5000;
export const MAX_CHART_POINTS = 20;

export const POLLING_INTERVAL_OPTIONS = [
  { label: "3s", value: 3000 },
  { label: "5s", value: 5000 },
  { label: "10s", value: 10000 },
  { label: "30s", value: 30000 },
];
