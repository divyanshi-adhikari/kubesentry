import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { MetricTimePoint } from "../../types/api";
import { Button } from "../ui/Button";
import { Card } from "../ui/Card";
import { Spinner } from "../ui/Spinner";
import { StatusBadge } from "../ui/StatusBadge";

interface ChartProps {
  data: MetricTimePoint[];
  isLoading: boolean;
  errorMessage?: string;
  onRetry?: () => void;
  isSimulated?: boolean;
}

export function LatencyChart({
  data,
  isLoading,
  errorMessage,
  onRetry,
  isSimulated,
}: ChartProps) {
  return (
    <Card
      title="p95 Request Latency"
      subtitle="Tail latency in milliseconds (alert threshold > 500 ms)"
      action={isSimulated ? <StatusBadge variant="info" label="Simulated data" /> : undefined}
    >
      {isLoading && data.length === 0 ? (
        <div className="flex h-56 items-center justify-center">
          <Spinner label="Loading latency metrics..." />
        </div>
      ) : errorMessage && data.length === 0 ? (
        <div className="flex h-56 flex-col items-center justify-center gap-3 text-center">
          <p className="text-xs text-rose-500">{errorMessage}</p>
          {onRetry && (
            <Button size="sm" onClick={onRetry}>
              Retry
            </Button>
          )}
        </div>
      ) : (
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.35} />
              <XAxis dataKey="time" tick={{ fontSize: 11, fill: "#94a3b8" }} />
              <YAxis unit="ms" tick={{ fontSize: 11, fill: "#94a3b8" }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#0f172a",
                  borderColor: "#334155",
                  color: "#f8fafc",
                  fontSize: "12px",
                }}
              />
              <Line
                type="monotone"
                dataKey="p95_latency_ms"
                name="p95 (ms)"
                stroke="#f59e0b"
                strokeWidth={2}
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}
