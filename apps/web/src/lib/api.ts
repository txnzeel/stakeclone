import type { ApiErrorBody } from "@stakeclone/shared";

/** Error thrown for any non-2xx API response, carrying the server's code and field messages. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields?: Record<string, string>,
  ) {
    super(message);
  }
}

/**
 * Same-origin JSON client for the Verdant API (proxied by next.config rewrites). The session lives in
 * an httpOnly cookie, so no token is ever handled in JavaScript.
 */
export async function api<T>(path: string, init: { method?: string; body?: unknown; signal?: AbortSignal } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method: init.method ?? (init.body === undefined ? "GET" : "POST"),
      headers: init.body === undefined ? undefined : { "content-type": "application/json" },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      credentials: "same-origin",
      cache: "no-store",
      signal: init.signal,
    });
  } catch (err) {
    if ((err as Error).name === "AbortError") throw err;
    throw new ApiError(0, "NETWORK", "Can't reach the server. Check your connection and try again.");
  }
  const text = await res.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }
  if (!res.ok) {
    const body = data as Partial<ApiErrorBody> | null;
    const message =
      body?.error?.message ??
      (res.status >= 500 ? "The server had a problem. Please try again." : `Request failed (${res.status})`);
    throw new ApiError(res.status, body?.error?.code ?? "HTTP_ERROR", message, body?.error?.fields);
  }
  return data as T;
}

export const errorMessage = (err: unknown): string =>
  err instanceof ApiError ? err.message : err instanceof Error ? err.message : "Something went wrong";
