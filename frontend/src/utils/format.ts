export interface ParsedPrometheusStats {
  totalRequests: number;
  totalErrors: number;
  errorRatePercent: number;
  p95LatencyMs: number;
  failModeActive: boolean;
  slowModeActive: boolean;
}

export function formatUptime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0s";
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);

  if (hrs > 0) return `${hrs}h ${mins}m ${secs}s`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}

export function formatTimeLabel(date: Date = new Date()): string {
  return date.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function formatPercent(value: number, decimals = 1): string {
  return `${value.toFixed(decimals)}%`;
}

export function formatLatencyMs(value: number): string {
  return `${Math.round(value)} ms`;
}

/**
 * Extract application-level counters and gauges from Prometheus /metrics exposition text.
 */
export function parsePrometheusMetricsText(metricsText: string): ParsedPrometheusStats {
  let totalRequests = 0;
  let totalErrors = 0;
  let failModeActive = false;
  let slowModeActive = false;
  const buckets: Array<{ le: number; count: number }> = [];

  for (const rawLine of metricsText.split("\n")) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;

    if (line.startsWith("kubesentry_http_requests_total{")) {
      const value = Number(line.split(" ").pop());
      if (Number.isFinite(value)) {
        totalRequests += value;
        if (line.includes('status_code="5')) {
          totalErrors += value;
        }
      }
    } else if (line.startsWith("kubesentry_http_request_duration_seconds_bucket{")) {
      const leMatch = line.match(/le="([^"]+)"/);
      const value = Number(line.split(" ").pop());
      if (leMatch?.[1] && Number.isFinite(value)) {
        const le = leMatch[1] === "+Inf" ? Infinity : Number(leMatch[1]);
        const existing = buckets.find((b) => b.le === le);
        if (existing) {
          existing.count += value;
        } else {
          buckets.push({ le, count: value });
        }
      }
    } else if (line.startsWith("kubesentry_debug_fail_mode ")) {
      failModeActive = Number(line.split(" ").pop()) >= 1;
    } else if (line.startsWith("kubesentry_debug_slow_mode ")) {
      slowModeActive = Number(line.split(" ").pop()) >= 1;
    }
  }

  buckets.sort((a, b) => a.le - b.le);
  const totalObservations = buckets.find((b) => b.le === Infinity)?.count ?? 0;
  let p95LatencyMs = slowModeActive ? 1000 : 18;

  if (totalObservations > 0) {
    const target = totalObservations * 0.95;
    const hit = buckets.find((b) => b.le !== Infinity && b.count >= target);
    if (hit) {
      p95LatencyMs = Math.round(hit.le * 1000);
    }
  }

  const errorRatePercent =
    totalRequests > 0 ? Number(((totalErrors / totalRequests) * 100).toFixed(2)) : 0;

  return {
    totalRequests,
    totalErrors,
    errorRatePercent,
    p95LatencyMs,
    failModeActive,
    slowModeActive,
  };
}
