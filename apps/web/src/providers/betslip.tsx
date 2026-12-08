"use client";

import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";

export interface SlipPick {
  selectionId: string;
  eventId: string;
  eventName: string;
  marketName: string;
  selectionName: string;
  oddsMilli: number;
}

interface BetSlipValue {
  picks: SlipPick[];
  open: boolean;
  setOpen: (o: boolean) => void;
  toggle: (p: SlipPick) => void;
  remove: (selectionId: string) => void;
  clear: () => void;
  has: (selectionId: string) => boolean;
}

const BetSlipContext = createContext<BetSlipValue | null>(null);
const KEY = "verdant.betslip";
export const MAX_PICKS = 12;

export function BetSlipProvider({ children }: { children: ReactNode }) {
  const [picks, setPicks] = useState<SlipPick[]>([]);
  const [open, setOpen] = useState(false);

  const [restored, setRestored] = useState(false);
  // Restore after hydration so server and first client render match (deferred to a frame callback).
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      try {
        const raw = sessionStorage.getItem(KEY);
        if (raw) setPicks(JSON.parse(raw) as SlipPick[]);
      } catch {
        /* ignore corrupt storage */
      }
      setRestored(true);
    });
    return () => cancelAnimationFrame(id);
  }, []);
  useEffect(() => {
    if (restored) sessionStorage.setItem(KEY, JSON.stringify(picks));
  }, [picks, restored]);

  const toggle = useCallback((p: SlipPick) => {
    setPicks((cur) => {
      if (cur.some((c) => c.selectionId === p.selectionId)) return cur.filter((c) => c.selectionId !== p.selectionId);
      // One pick per event: a new pick on the same event replaces the old one.
      const rest = cur.filter((c) => c.eventId !== p.eventId);
      return rest.length >= MAX_PICKS ? rest : [...rest, p];
    });
  }, []);

  const value = useMemo<BetSlipValue>(
    () => ({
      picks,
      open,
      setOpen,
      toggle,
      remove: (id) => setPicks((cur) => cur.filter((c) => c.selectionId !== id)),
      clear: () => setPicks([]),
      has: (id) => picks.some((p) => p.selectionId === id),
    }),
    [picks, open, toggle],
  );
  return <BetSlipContext.Provider value={value}>{children}</BetSlipContext.Provider>;
}

export function useBetSlip() {
  const ctx = useContext(BetSlipContext);
  if (!ctx) throw new Error("useBetSlip must be used inside BetSlipProvider");
  return ctx;
}
