import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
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

export function ResourceUsageChart({
  data,
  isLoading,
  errorMessage,
  onRetry,
  isSimulated,
}: ChartProps) {
  return (
    <Card
      title="CPU & Memory Utilization"
      subtitle="Pod resource saturation (% of limits)"
      action={isSimulated ? <StatusBadge variant="info" label="Simulated data" /> : undefined}
    >
      {isLoading && data.length === 0 ? (
        <div className="flex h-56 items-center justify-center">
          <Spinner label="Loading resource usage..." />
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
            <AreaChart data={data} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.35} />
              <XAxis dataKey="time" tick={{ fontSize: 11, fill: "#94a3b8" }} />
              <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: "#94a3b8" }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#0f172a",
                  borderColor: "#334155",
                  color: "#f8fafc",
                  fontSize: "12px",
                }}
              />
              <Legend wrapperStyle={{ fontSize: "12px" }} />
              <Area
                type="monotone"
                dataKey="cpu_usage_percent"
                name="CPU %"
                stroke="#38bdf8"
                fill="#38bdf8"
                fillOpacity={0.2}
              />
              <Area
                type="monotone"
                dataKey="memory_usage_percent"
                name="Memory %"
                stroke="#10b981"
                fill="#10b981"
                fillOpacity={0.2}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}
