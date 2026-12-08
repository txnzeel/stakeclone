"use client";

import { MINES_TILES, minesMultiplierBp } from "@stakeclone/game-engines/rules";
import { applyMultiplier, minorToInput, type RoundDto } from "@stakeclone/shared";
import { Button, cx, Field, Select } from "@stakeclone/ui";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { credits, formatMultiplier } from "@/lib/format";
import { useAuth } from "@/providers/auth";
import { IconBomb, IconGem } from "../icons";
import { BetInput, betError } from "./bet-input";
import { GameShell, PlayButton, ReadOut } from "./game-shell";
import { usePlay } from "./use-play";

interface MinesView {
  mines: number;
  revealed: number[];
  multiplierBp: number;
  nextMultiplierBp: number | null;
  minePositions: number[] | null;
}

export function MinesGame() {
  const { send, busy, history, record, config } = usePlay("mines");
  const { me } = useAuth();
  const [amount, setAmount] = useState("1.00");
  const [mines, setMines] = useState(3);
  const [round, setRound] = useState<RoundDto<MinesView> | null>(null);
  const [pending, setPending] = useState<number | null>(null);
  const userId = me?.user.id;

  // Resume an unfinished round after a reload.
  useEffect(() => {
    if (!userId) return;
    let alive = true;
    api<RoundDto<MinesView> | null>("/v1/games/mines/active")
      .then((r) => {
        if (alive && r) {
          setRound(r);
          setMines(r.state.mines);
          setAmount(minorToInput(r.betAmount));
        }
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [userId]);

  const active = round?.status === "ACTIVE";
  const invalid = betError(amount, config, me?.balance);
  const view = round?.state;
  const revealedSafe = view ? view.revealed.filter((t) => !view.minePositions?.includes(t)).length : 0;

  async function start() {
    const r = await send<MinesView>("/v1/games/mines/start", { amount, mines });
    if (r) setRound(r);
  }
  async function reveal(tile: number) {
    if (!active || busy || view?.revealed.includes(tile)) return;
    setPending(tile);
    const r = await send<MinesView>("/v1/games/mines/reveal", { tile });
    setPending(null);
    if (r) {
      setRound(r);
      if (r.status !== "ACTIVE") record(r);
    }
  }
  async function cashout() {
    const r = await send<MinesView>("/v1/games/mines/cashout");
    if (r) {
      setRound(r);
      record(r);
    }
  }

  const nextBp = active ? view?.nextMultiplierBp : minesMultiplierBp(mines, 1);
  const currentPayout = round && active && view && view.revealed.length > 0 ? applyMultiplier(BigInt(round.betAmount), view.multiplierBp) : null;

  return (
    <GameShell
      slug="mines"
      history={history}
      disabled={config?.enabled === false}
      controls={
        <>
          <BetInput value={amount} onChange={setAmount} config={config} disabled={busy || active} />
          <Field label="Mines" htmlFor="mines-count">
            <Select id="mines-count" value={mines} onChange={(e) => setMines(Number(e.target.value))} disabled={busy || active}>
              {Array.from({ length: 24 }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </Select>
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <ReadOut label="Current" value={active && view ? formatMultiplier(view.multiplierBp) : "1.00x"} />
            <ReadOut label="Next tile" value={nextBp ? formatMultiplier(nextBp) : "–"} />
            <ReadOut label="Gems found" value={`${active ? (view?.revealed.length ?? 0) : revealedSafe} / ${MINES_TILES - (view?.mines ?? mines)}`} />
            <ReadOut label="Cash-out value" value={currentPayout !== null ? credits(currentPayout) : "–"} tone="win" />
          </div>
          {active ? (
            <Button block size="lg" onClick={cashout} loading={busy && pending === null} disabled={busy || !view?.revealed.length} data-testid="cashout">
              {view?.revealed.length ? `Cash out ${credits(currentPayout ?? 0n)}` : "Pick a tile first"}
            </Button>
          ) : (
            <PlayButton onClick={start} loading={busy} disabled={!!invalid || config?.enabled === false} data-testid="play">
              Start round
            </PlayButton>
          )}
        </>
      }
      stage={
        <div className="flex w-full max-w-md flex-col items-center gap-4">
          <div className="grid w-full grid-cols-5 gap-2" data-testid="mines-grid">
            {Array.from({ length: MINES_TILES }, (_, i) => {
              const revealed = view?.revealed.includes(i);
              const mine = view?.minePositions?.includes(i);
              const settled = round && round.status !== "ACTIVE";
              const showGem = revealed && !mine;
              const showMine = settled && mine;
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => void reveal(i)}
                  disabled={!active || busy || revealed}
                  aria-label={`Tile ${i + 1}${showGem ? ", gem" : showMine ? ", mine" : ""}`}
                  data-testid={`tile-${i}`}
                  className={cx(
                    "grid aspect-square place-items-center rounded-xl transition-all duration-150",
                    !revealed && !showMine && "bg-surface-4 shadow-[inset_0_-4px_0_rgba(0,0,0,0.35)]",
                    active && !revealed && "hover:-translate-y-0.5 hover:bg-line-strong",
                    showGem && "animate-pop bg-emerald-900/70 ring-1 ring-win/50",
                    showMine && (revealed ? "animate-pop bg-red-600/80" : "bg-red-950/60"),
                    settled && !revealed && !mine && "bg-surface-3 opacity-60",
                    pending === i && "animate-pulse",
                  )}
                >
                  {showGem ? <IconGem className="size-1/2 text-win" /> : showMine ? <IconBomb className="size-1/2 text-red-200" /> : settled && !mine ? <IconGem className="size-1/3 text-fg-subtle" /> : null}
                </button>
              );
            })}
          </div>
          <div className="h-7 text-center" aria-live="polite">
            {round?.status === "WON" ? (
              <p className="text-lg font-bold text-win">Cashed out {credits(round.payout)} ({formatMultiplier(round.multiplierBp)})</p>
            ) : round?.status === "LOST" ? (
              <p className="text-lg font-bold text-red-400">Boom. That tile was a mine.</p>
            ) : active ? (
              <p className="text-sm text-fg-muted">Pick tiles to find gems. Cash out any time.</p>
            ) : (
              <p className="text-sm text-fg-muted">Choose your bet and mine count, then start.</p>
            )}
          </div>
        </div>
      }
    />
  );
}
