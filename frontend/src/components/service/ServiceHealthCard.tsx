import { Activity, Clock } from "lucide-react";
import type { ServiceOverallStatus, SystemStatusResponse } from "../../types/api";
import { formatUptime } from "../../utils/format";
import { Card } from "../ui/Card";
import { Spinner } from "../ui/Spinner";
import { StatusBadge } from "../ui/StatusBadge";

interface ServiceHealthCardProps {
  statusData?: SystemStatusResponse;
  isLoading: boolean;
}

const STATUS_LABELS: Record<ServiceOverallStatus, string> = {
  healthy: "Healthy",
  degraded: "Degraded",
  down: "Down",
};

export function ServiceHealthCard({ statusData, isLoading }: ServiceHealthCardProps) {
  const status: ServiceOverallStatus = statusData?.status ?? "down";

  return (
    <Card
      title="Overall Service Status"
      subtitle="Live probe & error-rate health"
      action={
        statusData?.is_simulated ? <StatusBadge variant="info" label="Simulated data" /> : undefined
      }
    >
      {isLoading && !statusData ? (
        <Spinner label="Checking service health..." />
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="h-5 w-5 text-sky-500" />
              <span className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                {STATUS_LABELS[status]}
              </span>
            </div>
            <StatusBadge variant={status} label={STATUS_LABELS[status]} pulse={status !== "down"} />
          </div>

          <div className="grid grid-cols-2 gap-3 rounded-lg bg-slate-100 p-3 text-xs dark:bg-slate-800/70">
            <div>
              <p className="text-slate-500 dark:text-slate-400">Uptime</p>
              <p className="mt-0.5 flex items-center gap-1 font-mono font-medium text-slate-900 dark:text-slate-100">
                <Clock className="h-3.5 w-3.5 text-slate-400" />
                {formatUptime(statusData?.uptime_seconds ?? 0)}
              </p>
            </div>
            <div>
              <p className="text-slate-500 dark:text-slate-400">Environment</p>
              <p className="mt-0.5 font-mono font-medium text-slate-900 dark:text-slate-100">
                {statusData?.environment ?? "local"} (v{statusData?.version ?? "0.1.0"})
              </p>
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}
