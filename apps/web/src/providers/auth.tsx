"use client";

import type { MeDto } from "@stakeclone/shared";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, ApiError } from "@/lib/api";

type Status = "loading" | "authenticated" | "anonymous";

interface AuthContextValue {
  status: Status;
  me: MeDto | null;
  refresh: () => Promise<MeDto | null>;
  /** Set the session from a login/register response. */
  signedIn: (me: MeDto) => void;
  logout: () => Promise<void>;
  /** Apply a balance returned by a bet or wallet call without a round trip. */
  setBalance: (balance: string) => void;
  /** Re-fetch me shortly after an action that may have created notifications or changed VIP. */
  touch: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<MeDto | null>(null);
  const [status, setStatus] = useState<Status>("loading");

  const refresh = useCallback(async () => {
    try {
      const { me: m } = await api<{ me: MeDto | null }>("/v1/auth/session");
      setMe(m);
      setStatus(m ? "authenticated" : "anonymous");
      return m;
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        setMe(null);
        setStatus("anonymous");
        return null;
      }
      // Network or server error: keep whatever we had, but stop showing a spinner forever.
      setStatus((s) => (s === "loading" ? "anonymous" : s));
      return null;
    }
  }, []);

  useEffect(() => {
    let alive = true;
    api<{ me: MeDto | null }>("/v1/auth/session")
      .then(({ me: m }) => {
        if (!alive) return;
        setMe(m);
        setStatus(m ? "authenticated" : "anonymous");
      })
      .catch(() => alive && setStatus("anonymous"));
    // Keep balance and notification count fresh when the tab regains focus.
    const onFocus = () => void refresh();
    window.addEventListener("focus", onFocus);
    return () => {
      alive = false;
      window.removeEventListener("focus", onFocus);
    };
  }, [refresh]);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      me,
      refresh,
      signedIn: (m) => {
        setMe(m);
        setStatus("authenticated");
      },
      logout: async () => {
        await api("/v1/auth/logout", { method: "POST" }).catch(() => undefined);
        setMe(null);
        setStatus("anonymous");
      },
      setBalance: (balance) => setMe((m) => (m ? { ...m, balance } : m)),
      touch: () => {
        setTimeout(() => void refresh(), 700);
      },
    }),
    [status, me, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
