"use client";

import type { GameConfigDto, RoundDto } from "@stakeclone/shared";
import { useCallback, useState } from "react";
import { api, ApiError, errorMessage } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { useAuth } from "@/providers/auth";
import { useToast } from "@/providers/toast";

export interface HistoryItem {
  id: string;
  multiplierBp: number;
  won: boolean;
  label?: string;
}

/**
 * Shared request plumbing for a game screen: sends a play request, applies the server-returned
 * balance, keeps a short session history, and turns API errors into toasts.
 */
export function usePlay(slug: string) {
  const { setBalance, touch } = useAuth();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const configs = useApi<GameConfigDto[]>("/v1/games");
  const config = configs.data?.find((c) => c.slug === slug);

  const send = useCallback(
    async <S,>(path: string, body?: unknown): Promise<RoundDto<S> | null> => {
      setBusy(true);
      try {
        const round = await api<RoundDto<S>>(path, { method: "POST", body: body ?? {} });
        setBalance(round.balance);
        if (round.status !== "ACTIVE") touch();
        return round;
      } catch (err) {
        const title =
          err instanceof ApiError && err.status === 429
            ? "Slow down a little"
            : err instanceof ApiError && err.code === "INSUFFICIENT_FUNDS"
              ? "Not enough demo credits"
              : "Couldn't play that round";
        toast({ tone: "error", title, body: errorMessage(err) });
        return null;
      } finally {
        setBusy(false);
      }
    },
    [setBalance, touch, toast],
  );

  const record = useCallback((round: RoundDto<unknown>, label?: string) => {
    if (round.status === "ACTIVE") return;
    setHistory((h) => [{ id: round.id, multiplierBp: round.multiplierBp, won: round.status === "WON", label }, ...h].slice(0, 14));
  }, []);

  return { send, busy, history, record, config };
}
