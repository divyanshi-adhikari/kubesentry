import { ExternalLink, RefreshCw } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { getActiveApiBaseUrl } from "../api/client";
import { ErrorRateChart } from "../components/charts/ErrorRateChart";
import { LatencyChart } from "../components/charts/LatencyChart";
import { RequestRateChart } from "../components/charts/RequestRateChart";
import { ResourceUsageChart } from "../components/charts/ResourceUsageChart";
import { AlertFeed } from "../components/service/AlertFeed";
import { PodStatusCard } from "../components/service/PodStatusCard";
import { ServiceHealthCard } from "../components/service/ServiceHealthCard";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { StatusBadge } from "../components/ui/StatusBadge";
import { useHealth } from "../hooks/useHealth";
import { useMetrics } from "../hooks/useMetrics";
import { EXTERNAL_TOOL_URLS } from "../utils/constants";
import { formatLatencyMs, formatPercent } from "../utils/format";

interface DashboardProps {
  pollingIntervalMs: number;
}

export function Dashboard({ pollingIntervalMs }: DashboardProps) {
  const healthQuery = useHealth(pollingIntervalMs);
  const metricsQuery = useMetrics(pollingIntervalMs);

  const apiBaseUrl = getActiveApiBaseUrl();
  const statusData = healthQuery.data;
  const metricsData = metricsQuery.data;
  const isError = healthQuery.isError || metricsQuery.isError;
  const errorMessage =
    healthQuery.error?.message || metricsQuery.error?.message || "Unable to load telemetry";

  const handleRetryAll = () => {
    void healthQuery.refetch();
    void metricsQuery.refetch();
  };

  const quickLinks = [
    { label: "Grafana Dashboards", href: EXTERNAL_TOOL_URLS.grafana },
    { label: "Prometheus UI", href: EXTERNAL_TOOL_URLS.prometheus },
    { label: "FastAPI Docs", href: `${apiBaseUrl}/docs` },
  ];

  return (
    <div className="space-y-6">
      {isError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-700 dark:text-rose-300"
        >
          <div>
            <p className="font-semibold">Backend Connection Error</p>
            <p className="text-xs opacity-90">
              {errorMessage}. Ensure the FastAPI service is running at{" "}
              <span className="font-mono">{apiBaseUrl}</span>.
            </p>
          </div>
          <Button variant="danger" size="sm" onClick={handleRetryAll}>
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </Button>
        </div>
      )}

      {/* Top KPI Row */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <ServiceHealthCard statusData={statusData} isLoading={healthQuery.isLoading} />
        <PodStatusCard
          statusData={statusData}
          metricsData={metricsData}
          isLoading={healthQuery.isLoading || metricsQuery.isLoading}
        />

        <Card
          title="Traffic & Reliability"
          subtitle="Live request rate and 5xx error % "
          action={
            metricsData?.is_simulated ? (
              <StatusBadge variant="info" label="Simulated data" />
            ) : undefined
          }
        >
          <div className="grid grid-cols-2 gap-3 pt-1">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Request Rate</p>
              <p className="mt-1 font-mono text-xl font-semibold text-slate-900 dark:text-slate-100">
                {metricsData ? `${metricsData.request_rate} req/s` : "--"}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Error Rate</p>
              <p className="mt-1 font-mono text-xl font-semibold text-slate-900 dark:text-slate-100">
                {metricsData ? formatPercent(metricsData.error_rate * 100, 2) : "--"}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">p95 Latency</p>
              <p className="mt-1 font-mono text-sm font-medium text-amber-500">
                {metricsData ? formatLatencyMs(metricsData.p95_latency_ms) : "--"}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Polling</p>
              <p className="mt-1 font-mono text-sm font-medium text-slate-700 dark:text-slate-300">
                Every {pollingIntervalMs / 1000}s
              </p>
            </div>
          </div>
        </Card>

        <Card title="Observability Quick Links" subtitle="Local cluster tools & API docs">
          <div className="flex flex-col gap-2">
            {quickLinks.map((item) => (
              <a
                key={item.label}
                href={item.href}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:border-sky-500/40 hover:bg-sky-500/5 hover:text-sky-600 dark:border-slate-800 dark:text-slate-300 dark:hover:text-sky-400"
              >
                <span>{item.label}</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            ))}
          </div>
        </Card>
      </div>

      {/* Primary Charts Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <RequestRateChart
          data={metricsQuery.history}
          isLoading={metricsQuery.isLoading}
          errorMessage={metricsQuery.error?.message}
          onRetry={handleRetryAll}
          isSimulated={metricsData?.is_simulated}
        />
        <ErrorRateChart
          data={metricsQuery.history}
          isLoading={metricsQuery.isLoading}
          errorMessage={metricsQuery.error?.message}
          onRetry={handleRetryAll}
          isSimulated={metricsData?.is_simulated}
        />
        <LatencyChart
          data={metricsQuery.history}
          isLoading={metricsQuery.isLoading}
          errorMessage={metricsQuery.error?.message}
          onRetry={handleRetryAll}
          isSimulated={metricsData?.is_simulated}
        />
        <ResourceUsageChart
          data={metricsQuery.history}
          isLoading={metricsQuery.isLoading}
          errorMessage={metricsQuery.error?.message}
          onRetry={handleRetryAll}
          isSimulated={metricsData?.is_simulated}
        />
      </div>

      {/* Pod Availability Chart & Alerts Feed */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card
          title="Pod Availability Timeline"
          subtitle="Available vs desired replicas"
          action={
            metricsData?.is_simulated ? (
              <StatusBadge variant="info" label="Simulated data" />
            ) : undefined
          }
        >
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={metricsQuery.history}
                margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.35} />
                <XAxis dataKey="time" tick={{ fontSize: 11, fill: "#94a3b8" }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#94a3b8" }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0f172a",
                    borderColor: "#334155",
                    color: "#f8fafc",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="available_replicas" name="Available" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="desired_replicas" name="Desired" fill="#334155" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <AlertFeed alerts={statusData?.alerts ?? []} />
      </div>
    </div>
  );
}
