import { useQuery } from "@tanstack/react-query";
import { getSystemStatus } from "../api/health";

export function useHealth(pollingIntervalMs: number) {
  return useQuery({
    queryKey: ["system-status"],
    queryFn: getSystemStatus,
    refetchInterval: pollingIntervalMs,
  });
}
