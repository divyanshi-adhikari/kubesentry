export type ServiceOverallStatus = "healthy" | "degraded" | "down";

export type AlertSeverity = "critical" | "warning" | "info";

export type AlertStatus = "firing" | "resolved";

export type ThemeMode = "dark" | "light";

export interface HealthResponse {
  status: string;
}

export interface ReadyResponse {
  status: string;
}

export interface PredictRequest {
  text: string;
}

export interface PredictResponse {
  prediction: string;
  confidence: number;
  latency_ms: number;
}

export interface DebugStateResponse {
  status: string;
  fail_mode: boolean;
  slow_mode: boolean;
  slow_delay_ms: number;
}

export interface AlertItem {
  id: string;
  name: string;
  severity: AlertSeverity;
  status: AlertStatus;
  description: string;
  triggered_at: string;
  source?: "alertmanager" | "simulated";
}

export interface RemediationStatus {
  enabled: boolean;
  dry_run: boolean;
}

export interface SystemStatusResponse {
  service: string;
  status: ServiceOverallStatus;
  environment: string;
  replicas: number;
  uptime_seconds: number;
  version: string;
  alerts: AlertItem[];
  remediation: RemediationStatus;
  is_simulated?: boolean;
}

export interface MetricsSummaryResponse {
  request_rate: number;
  error_rate: number;
  p95_latency_ms: number;
  cpu_usage_percent: number;
  memory_usage_percent: number;
  pod_restarts: number;
  available_replicas: number;
  desired_replicas: number;
  is_simulated?: boolean;
}

export interface MetricTimePoint {
  time: string;
  request_rate: number;
  error_rate: number;
  p95_latency_ms: number;
  cpu_usage_percent: number;
  memory_usage_percent: number;
  available_replicas: number;
  desired_replicas: number;
}

export interface RemediationEvent {
  id: string;
  timestamp: string;
  action: string;
  target: string;
  dry_run: boolean;
  outcome: "simulated" | "recovered" | "failed";
  reason: string;
}

export interface ControlCenterSettings {
  apiBaseUrl: string;
  pollingIntervalMs: number;
  theme: ThemeMode;
}
