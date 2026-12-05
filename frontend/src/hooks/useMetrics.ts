import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getMetricsSummary } from "../api/health";
import type { MetricTimePoint } from "../types/api";
import { MAX_CHART_POINTS } from "../utils/constants";
import { formatTimeLabel } from "../utils/format";

export function useMetrics(pollingIntervalMs: number) {
  const [history, setHistory] = useState<MetricTimePoint[]>([]);

  const query = useQuery({
    queryKey: ["metrics-summary"],
    queryFn: getMetricsSummary,
    refetchInterval: pollingIntervalMs,
  });

  useEffect(() => {
    if (!query.data) return;
    const summary = query.data;
    const point: MetricTimePoint = {
      time: formatTimeLabel(new Date()),
      request_rate: summary.request_rate,
      error_rate: Number((summary.error_rate * 100).toFixed(2)),
      p95_latency_ms: summary.p95_latency_ms,
      cpu_usage_percent: summary.cpu_usage_percent,
      memory_usage_percent: summary.memory_usage_percent,
      available_replicas: summary.available_replicas,
      desired_replicas: summary.desired_replicas,
    };

    setHistory((prev) => [...prev.slice(-(MAX_CHART_POINTS - 1)), point]);
  }, [query.data, query.dataUpdatedAt]);

  return {
    ...query,
    history,
  };
}
