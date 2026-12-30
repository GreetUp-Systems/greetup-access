import { publicEnv } from "../env";

/**
 * An API failure, carried as the response's `code` so screens map it to a state (SPEC-014 §7).
 * `status` 0 means the request never got an HTTP answer (offline, DNS, CORS).
 */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly body: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export interface ApiRequestOptions {
  method?: "GET" | "POST" | "PATCH" | "PUT";
  /** The Privy access token; omitted on public endpoints. */
  token?: string | null;
  /** Sent as JSON; a FormData goes as multipart, with the boundary the browser writes. */
  body?: unknown;
  /** Same key for a repeated attempt, so the API answers the first result (SPEC-005 §9). */
  idempotencyKey?: string;
  signal?: AbortSignal;
}

/** Calls the API straight from the browser with `Authorization: Bearer` (SPEC-014 §7). */
export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const response = await call(path, options);
  return answer<T>(response.status, response.statusText, await response.text());
}

/** The same call, for a route that answers with a file; its failures are the ones of `apiRequest`. */
export async function apiFile(path: string, options: ApiRequestOptions = {}): Promise<Blob> {
  const response = await call(path, options);
  return response.ok
    ? response.blob()
    : answer<never>(response.status, response.statusText, await response.text());
}

async function call(path: string, options: ApiRequestOptions): Promise<Response> {
  const { method = "GET", token, body, idempotencyKey, signal } = options;
  const headers: Record<string, string> = { Accept: "application/json" };
  if (token !== undefined && token !== null) {
    headers.Authorization = `Bearer ${token}`;
  }
  const form = body instanceof FormData;
  if (body !== undefined && !form) {
    headers["Content-Type"] = "application/json";
  }
  if (idempotencyKey !== undefined) {
    headers["Idempotency-Key"] = idempotencyKey;
  }

  try {
    return await fetch(`${publicEnv.apiUrl}${path}`, {
      method,
      headers,
      body: body === undefined ? null : form ? body : JSON.stringify(body),
      signal: signal ?? null,
      cache: "no-store",
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw error;
    }
    throw new ApiError(0, "network_error", "The API could not be reached.", null);
  }
}

/**
 * Sends a form with its files and reports how much of it has gone, 0 to 100 (fetch has no upload
 * progress). The answer and the failures are the ones of `apiRequest`.
 */
export function apiUpload<T>(
  path: string,
  {
    token,
    body,
    idempotencyKey,
    onProgress,
  }: {
    token: string;
    body: FormData;
    idempotencyKey: string;
    onProgress: (percent: number) => void;
  },
): Promise<T> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("POST", `${publicEnv.apiUrl}${path}`);
    request.setRequestHeader("Accept", "application/json");
    request.setRequestHeader("Authorization", `Bearer ${token}`);
    request.setRequestHeader("Idempotency-Key", idempotencyKey);
    request.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onProgress(Math.min(100, (event.loaded / event.total) * 100));
      }
    };
    request.onload = () => {
      try {
        resolve(answer<T>(request.status, request.statusText, request.responseText));
      } catch (error) {
        reject(error instanceof Error ? error : new Error(String(error)));
      }
    };
    request.onerror = () =>
      reject(new ApiError(0, "network_error", "The API could not be reached.", null));
    request.send(body);
  });
}

/** The API's answer, or its failure with the response's `code`. */
function answer<T>(status: number, statusText: string, text: string): T {
  const payload = parseJson(text);
  if (status < 200 || status >= 300) {
    throw new ApiError(
      status,
      stringField(payload, "code") ?? `http_${status}`,
      stringField(payload, "message") ?? statusText,
      payload,
    );
  }
  return payload as T;
}

function parseJson(text: string): unknown {
  if (text === "") {
    return null;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

function stringField(payload: unknown, field: string): string | undefined {
  if (typeof payload !== "object" || payload === null) {
    return undefined;
  }
  const value = (payload as Record<string, unknown>)[field];
  return typeof value === "string" ? value : undefined;
}
