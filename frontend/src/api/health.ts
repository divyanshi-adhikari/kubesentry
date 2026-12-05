import { apiRequest, ApiError } from "./client";
import type {
  AlertItem,
  HealthResponse,
  MetricsSummaryResponse,
  ReadyResponse,
  ServiceOverallStatus,
  SystemStatusResponse,
} from "../types/api";
import { parsePrometheusMetricsText } from "../utils/format";

const CLIENT_BOOT_TIME = Date.now();
let previousTotalRequests: number | null = null;
let previousSampleMs: number | null = null;

export async function getHealth(): Promise<HealthResponse> {
  return apiRequest<HealthResponse>("/health", { method: "GET" });
}

export async function getReady(): Promise<ReadyResponse> {
  return apiRequest<ReadyResponse>("/ready", { method: "GET" });
}

export async function getRawMetricsText(): Promise<string> {
  return apiRequest<string>("/metrics", { method: "GET" });
}

/**
 * Fetch consolidated status from /api/status if available, otherwise derive
 * real probe state from /health + /metrics and label cluster metadata as simulated.
 */
export async function getSystemStatus(): Promise<SystemStatusResponse> {
  try {
    return await apiRequest<SystemStatusResponse>("/api/status", {
      method: "GET",
      retries: 0,
    });
  } catch (error) {
    if (error instanceof ApiError && error.status !== 404) {
      throw error;
    }
  }

  let healthOk = false;
  try {
    const health = await getHealth();
    healthOk = health.status === "healthy";
  } catch (error) {
    if (error instanceof ApiError && error.status === 0) {
      throw error;
    }
    healthOk = false;
  }

  const metricsText = await getRawMetricsText().catch(() => "");
  const parsed = parsePrometheusMetricsText(metricsText);

  let derivedStatus: ServiceOverallStatus = "healthy";
  if (!healthOk || parsed.failModeActive) {
    derivedStatus = "down";
  } else if (parsed.slowModeActive || parsed.errorRatePercent > 5) {
    derivedStatus = "degraded";
  }

  const alerts: AlertItem[] = [];
  if (parsed.failModeActive || !healthOk) {
    alerts.push({
      id: "sim-fail-mode",
      name: "HighHttp5xxErrorRate",
      severity: "critical",
      status: "firing",
      description: "Service /health probe is returning unhealthy (simulated fail mode active).",
      triggered_at: new Date().toISOString(),
      source: "simulated",
    });
  }
  if (parsed.slowModeActive) {
    alerts.push({
      id: "sim-slow-mode",
      name: "HighP95Latency",
      severity: "warning",
      status: "firing",
      description: "Artificial request latency enabled via /debug/slow.",
      triggered_at: new Date().toISOString(),
      source: "simulated",
    });
  }

  return {
    service: "kubesentry",
    status: derivedStatus,
    environment: "local",
    replicas: healthOk ? 2 : 0,
    uptime_seconds: Math.max(1, Math.floor((Date.now() - CLIENT_BOOT_TIME) / 1000)),
    version: "0.1.0",
    alerts,
    remediation: {
      enabled: false,
      dry_run: true,
    },
    is_simulated: true,
  };
}

/**
 * Fetch summary metrics from /api/metrics/summary when available, or compute live
 * API stats from /metrics combined with clearly labeled simulated cluster metrics.
 */
export async function getMetricsSummary(): Promise<MetricsSummaryResponse> {
  try {
    return await apiRequest<MetricsSummaryResponse>("/api/metrics/summary", {
      method: "GET",
      retries: 0,
    });
  } catch (error) {
    if (error instanceof ApiError && error.status !== 404) {
      throw error;
    }
  }

  const metricsText = await getRawMetricsText();
  const parsed = parsePrometheusMetricsText(metricsText);
  const now = Date.now();

  let requestRate = 0.8;
  if (previousTotalRequests !== null && previousSampleMs !== null) {
    const dtSec = Math.max(1, (now - previousSampleMs) / 1000);
    const delta = Math.max(0, parsed.totalRequests - previousTotalRequests);
    requestRate = Number((delta / dtSec).toFixed(2));
  }
  previousTotalRequests = parsed.totalRequests;
  previousSampleMs = now;

  // Deterministic simulated cluster CPU/memory baseline until /api/metrics/summary is wired.
  const wave = Math.sin(now / 15000);
  const cpuUsagePercent = Number((28 + wave * 6 + (parsed.slowModeActive ? 14 : 0)).toFixed(1));
  const memoryUsagePercent = Number((46 + Math.cos(now / 20000) * 4).toFixed(1));

  return {
    request_rate: requestRate,
    error_rate: Number((parsed.errorRatePercent / 100).toFixed(4)),
    p95_latency_ms: parsed.p95LatencyMs,
    cpu_usage_percent: cpuUsagePercent,
    memory_usage_percent: memoryUsagePercent,
    pod_restarts: parsed.failModeActive ? 1 : 0,
    available_replicas: parsed.failModeActive ? 1 : 2,
    desired_replicas: 2,
    is_simulated: true,
  };
}
