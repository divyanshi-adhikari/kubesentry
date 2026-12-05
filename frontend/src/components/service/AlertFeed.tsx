import { AlertTriangle, CheckCircle2 } from "lucide-react";
import type { AlertItem, AlertSeverity } from "../../types/api";
import { Card } from "../ui/Card";
import { EmptyState } from "../ui/EmptyState";
import { StatusBadge } from "../ui/StatusBadge";

interface AlertFeedProps {
  alerts: AlertItem[];
}

function mapSeverityToBadge(severity: AlertSeverity): "down" | "degraded" | "info" {
  if (severity === "critical") return "down";
  if (severity === "warning") return "degraded";
  return "info";
}

export function AlertFeed({ alerts }: AlertFeedProps) {
  return (
    <Card title="Recent Alerts" subtitle="Active Alertmanager & probe alerts">
      {alerts.length === 0 ? (
        <EmptyState
          icon={<CheckCircle2 className="h-7 w-7 text-emerald-500" />}
          title="No active alerts"
          description="All monitored error-rate, latency, and availability checks are within thresholds."
        />
      ) : (
        <ul className="space-y-2.5">
          {alerts.map((alert) => (
            <li
              key={alert.id}
              className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950/60"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {alert.name}
                    </span>
                    <StatusBadge
                      variant={mapSeverityToBadge(alert.severity)}
                      label={alert.severity.toUpperCase()}
                    />
                    {alert.source === "simulated" && (
                      <StatusBadge variant="info" label="Simulated data" />
                    )}
                  </div>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                    {alert.description}
                  </p>
                </div>
              </div>
              <span className="font-mono text-[11px] text-slate-500">
                {new Date(alert.triggered_at).toLocaleTimeString()}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
