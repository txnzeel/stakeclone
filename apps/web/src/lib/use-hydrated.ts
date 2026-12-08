import { useSyncExternalStore } from "react";

const noop = () => () => {};

/**
 * False during server render and hydration, true afterwards. Use it to gate client-only state
 * (session, sessionStorage) in components that hydrate late, e.g. inside a Suspense boundary.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
}
