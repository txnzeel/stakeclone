"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError } from "./api";

export interface ApiState<T> {
  data: T | undefined;
  error: ApiError | undefined;
  loading: boolean;
  /** Re-fetch, keeping the current data visible meanwhile. */
  reload: () => Promise<void>;
  setData: (d: T | ((prev: T | undefined) => T)) => void;
}

const toApiError = (err: unknown) => (err instanceof ApiError ? err : new ApiError(0, "UNKNOWN", (err as Error).message));

/**
 * Minimal client-side fetching hook: load on mount and when `path` changes, abort stale requests,
 * optional polling while the tab is visible. Pass `null` to skip (e.g. until the user is known).
 */
export function useApi<T>(path: string | null, opts: { pollMs?: number } = {}): ApiState<T> {
  const [data, setData] = useState<T | undefined>(undefined);
  const [error, setError] = useState<ApiError | undefined>(undefined);
  // Loading = no request has settled yet for the current path.
  const [settledFor, setSettledFor] = useState<string | null>(null);
  const ctrl = useRef<AbortController | null>(null);

  const start = useCallback((p: string) => {
    ctrl.current?.abort();
    const c = new AbortController();
    ctrl.current = c;
    return api<T>(p, { signal: c.signal }).then(
      (d) => {
        if (c.signal.aborted) return;
        setData(d);
        setError(undefined);
        setSettledFor(p);
      },
      (err: unknown) => {
        if (c.signal.aborted || (err as Error).name === "AbortError") return;
        setError(toApiError(err));
        setSettledFor(p);
      },
    );
  }, []);

  useEffect(() => {
    if (path === null) return;
    void start(path);
    return () => ctrl.current?.abort();
  }, [path, start]);

  useEffect(() => {
    if (!opts.pollMs || path === null) return;
    const t = setInterval(() => {
      if (document.visibilityState === "visible") void start(path);
    }, opts.pollMs);
    return () => clearInterval(t);
  }, [opts.pollMs, path, start]);

  const reload = useCallback(async () => {
    if (path !== null) await start(path);
  }, [path, start]);

  return { data, error, loading: path !== null && settledFor !== path, reload, setData };
}
