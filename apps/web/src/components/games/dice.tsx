"use client";

import { DICE_MIN_CHANCE, diceChance, diceMaxChance, diceMultiplierBp } from "@stakeclone/game-engines/rules";

const DICE_MAX_CHANCE = diceMaxChance();
import { applyMultiplier, CREDIT_AMOUNT_PATTERN, parseCredits } from "@stakeclone/shared";
import { cx, Segmented } from "@stakeclone/ui";
import { useState } from "react";
import { credits, formatMultiplier } from "@/lib/format";
import { useAuth } from "@/providers/auth";
import { BetInput, betError } from "./bet-input";
import { GameShell, PlayButton, ReadOut } from "./game-shell";
import { usePlay } from "./use-play";

interface DiceState {
  target: number;
  direction: "under" | "over";
  roll: number;
  win: boolean;
}

export function DiceGame() {
  const { send, busy, history, record, config } = usePlay("dice");
  const { me } = useAuth();
  const [amount, setAmount] = useState("1.00");
  const [target, setTarget] = useState(5000);
  const [direction, setDirection] = useState<"under" | "over">("under");
  const [last, setLast] = useState<DiceState | null>(null);

  const chance = diceChance({ target, direction });
  const valid = chance >= DICE_MIN_CHANCE && chance <= DICE_MAX_CHANCE;
  const multiplierBp = valid ? diceMultiplierBp({ target, direction }) : 0;
  const payout = valid && CREDIT_AMOUNT_PATTERN.test(amount) ? applyMultiplier(parseCredits(amount), multiplierBp) : null;
  const invalid = betError(amount, config, me?.balance);

  async function roll() {
    const r = await send<DiceState>("/v1/games/dice", { amount, target, direction });
    if (r) {
      setLast(r.state);
      record(r, (r.state.roll / 100).toFixed(2));
    }
  }

  const winFrom = direction === "under" ? 0 : target / 100;
  const winTo = direction === "under" ? target / 100 : 100;

  return (
    <GameShell
      slug="dice"
      history={history}
      disabled={config?.enabled === false}
      controls={
        <>
          <BetInput value={amount} onChange={setAmount} config={config} disabled={busy} />
          <Segmented
            label="Direction"
            value={direction}
            onChange={(d) => {
              if (d !== direction) setTarget((t) => 9999 - t); // keep the same win chance
              setDirection(d);
            }}
            disabled={busy}
            options={[
              { value: "under", label: "Roll under" },
              { value: "over", label: "Roll over" },
            ]}
          />
          <div className="grid grid-cols-2 gap-2">
            <ReadOut label="Multiplier" value={valid ? formatMultiplier(multiplierBp) : "–"} />
            <ReadOut label="Win chance" value={`${(chance / 100).toFixed(2)}%`} />
            <ReadOut label="Target" value={(target / 100).toFixed(2)} />
            <ReadOut label="Payout on win" value={payout !== null ? credits(payout) : "–"} tone="win" />
          </div>
          {!valid ? <p className="text-xs text-red-300">Win chance must be between 1% and {DICE_MAX_CHANCE / 100}%.</p> : null}
          <PlayButton onClick={roll} loading={busy} disabled={!valid || !!invalid || config?.enabled === false} data-testid="play">
            Roll dice
          </PlayButton>
        </>
      }
      stage={
        <div className="flex w-full max-w-xl flex-col items-center gap-10">
          <div
            className={cx(
              "font-mono text-6xl font-extrabold tabular-nums transition-colors sm:text-7xl",
              !last ? "text-fg-subtle" : last.win ? "text-win" : "text-red-400",
            )}
            aria-live="polite"
            data-testid="dice-result"
          >
            {last ? (last.roll / 100).toFixed(2) : "--.--"}
          </div>
          <div className="w-full">
            <div className="relative h-3 rounded-full bg-red-500/40">
              <div className="absolute inset-y-0 rounded-full bg-win/80" style={{ left: `${winFrom}%`, width: `${winTo - winFrom}%` }} />
              {last ? (
                <div className="absolute -top-8 -translate-x-1/2 transition-[left] duration-500 ease-out" style={{ left: `${last.roll / 100}%` }}>
                  <div className={cx("rounded-md px-1.5 py-0.5 font-mono text-xs font-bold", last.win ? "bg-win text-brand-ink" : "bg-red-500 text-white")}>
                    {(last.roll / 100).toFixed(2)}
                  </div>
                </div>
              ) : null}
            </div>
            <input
              type="range"
              min={direction === "under" ? DICE_MIN_CHANCE : 9999 - DICE_MAX_CHANCE}
              max={direction === "under" ? DICE_MAX_CHANCE : 9999 - DICE_MIN_CHANCE}
              value={target}
              disabled={busy}
              onChange={(e) => setTarget(Number(e.target.value))}
              aria-label="Target"
              className="mt-3 w-full accent-[var(--color-brand)]"
            />
            <div className="mt-1 flex justify-between font-mono text-xs text-fg-subtle">
              {[0, 25, 50, 75, 100].map((n) => (
                <span key={n}>{n}</span>
              ))}
            </div>
          </div>
        </div>
      }
    />
  );
}
