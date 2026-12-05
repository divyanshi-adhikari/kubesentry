import { apiRequest } from "./client";
import type { DebugStateResponse } from "../types/api";

export async function enableFailMode(): Promise<DebugStateResponse> {
  return apiRequest<DebugStateResponse>("/debug/fail", {
    method: "GET",
    retries: 0,
  });
}

export async function enableSlowMode(delayMs = 1000): Promise<DebugStateResponse> {
  return apiRequest<DebugStateResponse>(`/debug/slow?delay_ms=${encodeURIComponent(delayMs)}`, {
    method: "GET",
    retries: 0,
  });
}

export async function resetDebugModes(): Promise<DebugStateResponse> {
  return apiRequest<DebugStateResponse>("/debug/reset", {
    method: "GET",
    retries: 0,
  });
}
