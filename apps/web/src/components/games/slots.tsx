"use client";

import { PAYLINES, PAYTABLE, REELS, type SlotSymbol } from "@stakeclone/game-engines/rules";
import { cx } from "@stakeclone/ui";
import { useEffect, useRef, useState } from "react";
import { credits } from "@/lib/format";
import { useAuth } from "@/providers/auth";
import { BetInput, betError } from "./bet-input";
import { GameShell, PlayButton } from "./game-shell";
import { SlotGlyph } from "./slot-symbols";
import { usePlay } from "./use-play";

interface SlotsState {
  stops: number[];
  grid: SlotSymbol[][];
  wins: { line: number; symbol: SlotSymbol; pay: number }[];
  multiplierBp: number;
}

const INITIAL: SlotSymbol[][] = REELS.map((strip) => [strip[0]!, strip[1]!, strip[2]!]);
const STOP_AT = [700, 1000, 1300];

export function SlotsGame() {
  const { send, busy, history, record, config } = usePlay("slots");
  const { me } = useAuth();
  const [amount, setAmount] = useState("1.00");
  const [grid, setGrid] = useState<SlotSymbol[][]>(INITIAL);
  const [result, setResult] = useState<{ state: SlotsState; payout: string } | null>(null);
  const [spinning, setSpinning] = useState<boolean[]>([false, false, false]);
  const offset = useRef([0, 0, 0]);
  const invalid = betError(amount, config, me?.balance);

  // While a reel spins, scroll through its real strip; stop on the server's result in sequence.
  useEffect(() => {
    if (!spinning.some(Boolean)) return;
    const t = setInterval(() => {
      offset.current = offset.current.map((o, r) => (spinning[r] ? (o + 1) % REELS[r]!.length : o));
      setGrid((g) =>
        g.map((col, r) => {
          if (!spinning[r]) return col;
          const strip = REELS[r]!;
          const o = offset.current[r]!;
          return [strip[o]!, strip[(o + 1) % strip.length]!, strip[(o + 2) % strip.length]!];
        }),
      );
    }, 60);
    return () => clearInterval(t);
  }, [spinning]);

  async function spin() {
    setResult(null);
    setSpinning([true, true, true]);
    const r = await send<SlotsState>("/v1/games/slots", { amount });
    if (!r) {
      setSpinning([false, false, false]);
      return;
    }
    STOP_AT.forEach((ms, reel) =>
      setTimeout(() => {
        setSpinning((s) => s.map((v, i) => (i === reel ? false : v)));
        setGrid((g) => g.map((col, i) => (i === reel ? r.state.grid[reel]! : col)));
        if (reel === 2) {
          setResult({ state: r.state, payout: r.payout });
          record(r);
        }
      }, ms),
    );
  }

  const winningCells = new Set<string>();
  result?.state.wins.forEach((w) => PAYLINES[w.line]!.forEach((row, reel) => winningCells.add(`${reel}-${row}`)));
  const rolling = spinning.some(Boolean);

  return (
    <GameShell
      slug="slots"
      history={history}
      disabled={config?.enabled === false}
      controls={
        <>
          <BetInput value={amount} onChange={setAmount} config={config} disabled={busy || rolling} label="Total bet (5 lines)" />
          <PlayButton onClick={spin} loading={busy} disabled={rolling || !!invalid || config?.enabled === false} data-testid="play">
            Spin
          </PlayButton>
          <div className="rounded-lg bg-surface-1 p-3 ring-1 ring-line">
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-fg-subtle">Pays per line (3 of a kind)</p>
            <ul className="grid grid-cols-2 gap-x-3 gap-y-1.5">
              {(Object.entries(PAYTABLE) as [SlotSymbol, number][]).reverse().map(([sym, pay]) => (
                <li key={sym} className="flex items-center gap-2 text-xs">
                  <SlotGlyph symbol={sym} className="size-5" />
                  <span className="font-mono text-fg-muted">×{pay}</span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-[11px] text-fg-subtle">Wild substitutes for any symbol. Lines: 3 rows and 2 diagonals; stake is split evenly.</p>
          </div>
        </>
      }
      stage={
        <div className="flex flex-col items-center gap-5">
          <div className="grid grid-cols-3 gap-2 rounded-2xl bg-gradient-to-b from-emerald-900/60 to-surface-1 p-3 ring-1 ring-line-strong" data-testid="slots-grid">
            {grid.map((col, reel) => (
              <div key={reel} className="flex flex-col gap-2 overflow-hidden rounded-xl bg-surface-1 p-1.5">
                {col.map((sym, row) => (
                  <div
                    key={row}
                    className={cx(
                      "grid size-20 place-items-center rounded-lg bg-surface-3 transition sm:size-24",
                      spinning[reel] && "blur-[1.5px]",
                      winningCells.has(`${reel}-${row}`) && "animate-glow bg-brand/20 ring-2 ring-win",
                    )}
                  >
                    <SlotGlyph symbol={sym} className="size-12 sm:size-14" />
                  </div>
                ))}
              </div>
            ))}
          </div>
          <div className="h-8 text-center" aria-live="polite">
            {result ? (
              result.state.wins.length ? (
                <p className="text-lg font-bold text-win">
                  Won {credits(result.payout)} on {result.state.wins.length} line{result.state.wins.length > 1 ? "s" : ""}
                </p>
              ) : (
                <p className="text-sm text-fg-muted">No winning lines. Spin again?</p>
              )
            ) : null}
          </div>
        </div>
      }
    />
  );
}
