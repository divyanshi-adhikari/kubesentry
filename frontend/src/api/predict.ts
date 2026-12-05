import { apiRequest } from "./client";
import type { PredictRequest, PredictResponse } from "../types/api";

export async function postPredict(payload: PredictRequest): Promise<PredictResponse> {
  return apiRequest<PredictResponse>("/predict", {
    method: "POST",
    body: payload,
  });
}
