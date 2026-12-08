"use client";

import { formatOdds, parseCredits, type SportsBetDto } from "@stakeclone/shared";
import { Alert, Button, cx, Input } from "@stakeclone/ui";
import Link from "next/link";
import { useState } from "react";
import { api, ApiError, errorMessage } from "@/lib/api";
import { credits } from "@/lib/format";
import { useAuth } from "@/providers/auth";
import { useBetSlip } from "@/providers/betslip";
import { useToast } from "@/providers/toast";
import { IconTicket, IconX } from "./icons";

function combinedOdds(odds: number[]): number {
  return odds.reduce((acc, o) => Math.floor((acc * o) / 1000), 1000);
}

export function BetSlipDrawer() {
  const slip = useBetSlip();
  const { me, setBalance, touch } = useAuth();
  const toast = useToast();
  const [stake, setStake] = useState("10");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const total = combinedOdds(slip.picks.map((p) => p.oddsMilli));
  let potential: string | null = null;
  try {
    potential = ((parseCredits(stake) * BigInt(total)) / 1000n).toString();
  } catch {
    potential = null;
  }

  async function place() {
    setError(null);
    setBusy(true);
    try {
      const res = await api<{ bet: SportsBetDto; balance: string }>("/v1/sports/bets", {
        body: { stake, selectionIds: slip.picks.map((p) => p.selectionId) },
      });
      setBalance(res.balance);
      touch();
      slip.clear();
      slip.setOpen(false);
      toast({ tone: "success", title: "Bet placed", body: `Potential return ${credits(res.bet.potentialPayout)} demo credits` });
    } catch (err) {
      setError(err instanceof ApiError && err.fields?.stake ? err.fields.stake : errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {slip.picks.length > 0 && !slip.open ? (
        <button
          type="button"
          onClick={() => slip.setOpen(true)}
          className="fixed bottom-6 right-6 z-40 hidden items-center gap-2 rounded-full bg-brand px-5 py-3 font-semibold text-brand-ink shadow-2xl lg:flex"
        >
          <IconTicket /> Bet slip · {slip.picks.length}
        </button>
      ) : null}
      <div className={cx("fixed inset-0 z-50", slip.open ? "pointer-events-auto" : "pointer-events-none")} aria-hidden={!slip.open}>
        <div className={cx("absolute inset-0 bg-black/60 transition-opacity", slip.open ? "opacity-100" : "opacity-0")} onClick={() => slip.setOpen(false)} />
        <aside
          role="dialog"
          aria-label="Bet slip"
          className={cx(
            "absolute inset-y-0 right-0 flex w-full max-w-sm flex-col border-l border-line bg-surface-1 transition-transform duration-200",
            slip.open ? "translate-x-0" : "translate-x-full",
          )}
        >
          <div className="flex h-16 items-center justify-between border-b border-line px-4">
            <h2 className="flex items-center gap-2 font-semibold">
              <IconTicket className="text-brand" /> Bet slip
              <span className="rounded-full bg-surface-4 px-2 text-xs">{slip.picks.length}</span>
            </h2>
            <button type="button" onClick={() => slip.setOpen(false)} className="rounded-lg p-2 text-fg-muted hover:bg-surface-3" aria-label="Close bet slip">
              <IconX />
            </button>
          </div>
          <div className="scrollbar-thin flex-1 overflow-y-auto p-4">
            {slip.picks.length === 0 ? (
              <div className="py-16 text-center text-sm text-fg-muted">
                <p className="font-semibold text-fg">Your slip is empty</p>
                <p className="mt-1">Tap any odds on the sportsbook to add a pick. Add several to build a multi.</p>
                <Link href="/sports" onClick={() => slip.setOpen(false)} className="mt-4 inline-block text-brand hover:underline">
                  Browse events
                </Link>
              </div>
            ) : (
              <ul className="flex flex-col gap-2">
                {slip.picks.map((p) => (
                  <li key={p.selectionId} className="rounded-lg border border-line bg-surface-2 p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">{p.selectionName}</p>
                        <p className="truncate text-xs text-fg-muted">{p.marketName}</p>
                        <p className="truncate text-xs text-fg-subtle">{p.eventName}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-semibold text-brand-soft">{formatOdds(p.oddsMilli)}</span>
                        <button type="button" onClick={() => slip.remove(p.selectionId)} className="text-fg-subtle hover:text-fg" aria-label={`Remove ${p.selectionName}`}>
                          <IconX />
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
          {slip.picks.length > 0 ? (
            <div className="border-t border-line p-4">
              <div className="mb-3 flex items-center justify-between text-sm">
                <span className="text-fg-muted">{slip.picks.length > 1 ? `Multi (${slip.picks.length} legs)` : "Single"}</span>
                <span className="font-mono font-semibold">{formatOdds(total)}</span>
              </div>
              <label htmlFor="slip-stake" className="text-xs font-semibold uppercase tracking-wide text-fg-muted">
                Stake (demo credits)
              </label>
              <Input id="slip-stake" inputMode="decimal" value={stake} onChange={(e) => setStake(e.target.value)} className="mt-1.5" />
              <div className="mt-3 flex items-center justify-between text-sm">
                <span className="text-fg-muted">Potential return</span>
                <span className="font-semibold tabular-nums text-win">{potential ? credits(potential) : "–"}</span>
              </div>
              {error ? (
                <Alert tone="danger" className="mt-3">
                  {error}
                </Alert>
              ) : null}
              {me ? (
                <Button block size="lg" className="mt-4" loading={busy} onClick={place} disabled={!potential}>
                  Place bet
                </Button>
              ) : (
                <Link href="/login?next=/sports" onClick={() => slip.setOpen(false)}>
                  <Button block size="lg" className="mt-4">
                    Log in to place bets
                  </Button>
                </Link>
              )}
              <button type="button" onClick={slip.clear} className="mt-2 w-full text-center text-xs text-fg-subtle hover:text-fg">
                Clear slip
              </button>
              <p className="mt-3 text-center text-[11px] text-fg-subtle">Mock fixtures and simulated results. Play money only.</p>
            </div>
          ) : null}
        </aside>
      </div>
    </>
  );
}
