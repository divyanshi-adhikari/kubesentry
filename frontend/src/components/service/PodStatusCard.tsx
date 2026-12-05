import { Server } from "lucide-react";
import type { MetricsSummaryResponse, SystemStatusResponse } from "../../types/api";
import { Card } from "../ui/Card";
import { Spinner } from "../ui/Spinner";
import { StatusBadge } from "../ui/StatusBadge";

interface PodStatusCardProps {
  statusData?: SystemStatusResponse;
  metricsData?: MetricsSummaryResponse;
  isLoading: boolean;
}

export function PodStatusCard({ statusData, metricsData, isLoading }: PodStatusCardProps) {
  const available = metricsData?.available_replicas ?? statusData?.replicas ?? 0;
  const desired = metricsData?.desired_replicas ?? 2;
  const restarts = metricsData?.pod_restarts ?? 0;
  const isFull = available >= desired && desired > 0;

  return (
    <Card
      title="Pod Replicas & Availability"
      subtitle="Deployment/kubesentry-api"
      action={
        metricsData?.is_simulated ? (
          <StatusBadge variant="info" label="Simulated data" />
        ) : undefined
      }
    >
      {isLoading && !metricsData && !statusData ? (
        <Spinner label="Checking pod replicas..." />
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Server className="h-5 w-5 text-emerald-500" />
              <span className="font-mono text-lg font-semibold text-slate-900 dark:text-slate-100">
                {available} / {desired} Ready
              </span>
            </div>
            <StatusBadge
              variant={isFull ? "healthy" : available > 0 ? "degraded" : "down"}
              label={isFull ? "Available" : available > 0 ? "Degraded" : "Unavailable"}
            />
          </div>

          <div className="grid grid-cols-2 gap-3 rounded-lg bg-slate-100 p-3 text-xs dark:bg-slate-800/70">
            <div>
              <p className="text-slate-500 dark:text-slate-400">Pod Restarts</p>
              <p className="mt-0.5 font-mono font-medium text-slate-900 dark:text-slate-100">
                {restarts}
              </p>
            </div>
            <div>
              <p className="text-slate-500 dark:text-slate-400">Remediation Mode</p>
              <p className="mt-0.5 font-mono font-medium text-slate-900 dark:text-slate-100">
                {statusData?.remediation.dry_run !== false ? "Dry-run" : "Active"}
              </p>
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}
