import {
  DEFAULT_API_BASE_URL,
  REQUEST_TIMEOUT_MS,
  SETTINGS_STORAGE_KEY,
} from "../utils/constants";

export class ApiError extends Error {
  readonly status: number;
  readonly path: string;
  readonly detail: unknown;

  constructor(message: string, status: number, path: string, detail?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.path = path;
    this.detail = detail;
  }
}

export interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: unknown;
  timeoutMs?: number;
  retries?: number;
  baseUrl?: string;
}

export function getActiveApiBaseUrl(): string {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { apiBaseUrl?: string };
      if (parsed.apiBaseUrl && parsed.apiBaseUrl.trim()) {
        return parsed.apiBaseUrl.trim().replace(/\/+$/, "");
      }
    }
  } catch {
    // Ignore malformed localStorage entries and fall back to env/default URL.
  }
  return DEFAULT_API_BASE_URL.replace(/\/+$/, "");
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const method = options.method ?? "GET";
  const baseUrl = (options.baseUrl ?? getActiveApiBaseUrl()).replace(/\/+$/, "");
  const timeoutMs = options.timeoutMs ?? REQUEST_TIMEOUT_MS;
  // Retry only safe idempotent GET requests.
  const maxRetries = method === "GET" ? (options.retries ?? 2) : 0;
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const url = `${baseUrl}${normalizedPath}`;

  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url, {
        method,
        headers: {
          Accept: "application/json, text/plain;q=0.9",
          ...(options.body !== undefined ? { "Content-Type": "application/json" } : {}),
        },
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
        signal: controller.signal,
      });

      const contentType = response.headers.get("content-type") ?? "";
      const payload = contentType.includes("application/json")
        ? await response.json().catch(() => null)
        : await response.text();

      if (!response.ok) {
        const detailMessage =
          typeof payload === "object" && payload !== null && "detail" in payload
            ? String((payload as { detail: unknown }).detail)
            : `HTTP ${response.status} from ${normalizedPath}`;
        const apiError = new ApiError(detailMessage, response.status, normalizedPath, payload);

        if (method === "GET" && response.status >= 500 && attempt < maxRetries) {
          lastError = apiError;
          await sleep(250 * (attempt + 1));
          continue;
        }
        throw apiError;
      }

      return payload as T;
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }

      const isAbort = error instanceof DOMException && error.name === "AbortError";
      const message = isAbort
        ? `Request to ${normalizedPath} timed out after ${timeoutMs}ms`
        : `Unable to reach KubeSentry API at ${baseUrl}`;

      lastError = new ApiError(message, 0, normalizedPath, error);
      if (method === "GET" && attempt < maxRetries) {
        await sleep(250 * (attempt + 1));
        continue;
      }
      throw lastError;
    } finally {
      window.clearTimeout(timer);
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new ApiError(`Request failed for ${normalizedPath}`, 0, normalizedPath);
}
