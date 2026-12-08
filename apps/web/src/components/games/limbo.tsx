"use client";

import { limboWinChance } from "@stakeclone/game-engines/rules";
import { applyMultiplier, CREDIT_AMOUNT_PATTERN, parseCredits } from "@stakeclone/shared";
import { cx, Field, Input } from "@stakeclone/ui";
import { useEffect, useState } from "react";
import { credits, formatMultiplier } from "@/lib/format";
import { useAuth } from "@/providers/auth";
import { BetInput, betError } from "./bet-input";
import { GameShell, PlayButton, ReadOut } from "./game-shell";
import { usePlay } from "./use-play";

interface LimboState {
  targetBp: number;
  resultBp: number;
  win: boolean;
}

export function LimboGame() {
  const { send, busy, history, record, config } = usePlay("limbo");
  const { me } = useAuth();
  const [amount, setAmount] = useState("1.00");
  const [targetInput, setTargetInput] = useState("2.00");
  const [last, setLast] = useState<LimboState | null>(null);
  const [shown, setShown] = useState(10000);

  const t = Number(targetInput);
  const targetBp = Number.isFinite(t) ? Math.round(t * 100) * 100 : 0;
  const valid = targetBp >= 10100 && targetBp <= 10_000_000;
  const payout = valid && CREDIT_AMOUNT_PATTERN.test(amount) ? applyMultiplier(parseCredits(amount), targetBp) : null;
  const invalid = betError(amount, config, me?.balance);

  // Count up quickly to the result for a bit of drama (purely visual; the result is already final).
  useEffect(() => {
    if (!last) return;
    let raf = 0;
    const start = performance.now();
    const end = last.resultBp;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / 500);
      setShown(Math.round(10000 + (end - 10000) * (1 - (1 - p) ** 3)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [last]);

  async function play() {
    const r = await send<LimboState>("/v1/games/limbo", { amount, targetBp });
    if (r) {
      setLast(r.state);
      record(r, formatMultiplier(r.state.resultBp));
    }
  }

  return (
    <GameShell
      slug="limbo"
      history={history}
      disabled={config?.enabled === false}
      controls={
        <>
          <BetInput value={amount} onChange={setAmount} config={config} disabled={busy} />
          <Field label="Target multiplier" htmlFor="limbo-target" error={valid ? undefined : "Between 1.01x and 1,000x"}>
            <Input id="limbo-target" inputMode="decimal" value={targetInput} onChange={(e) => setTargetInput(e.target.value)} disabled={busy} />
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <ReadOut label="Win chance" value={valid ? `${(limboWinChance(targetBp) * 100).toFixed(2)}%` : "–"} />
            <ReadOut label="Payout on win" value={payout !== null ? credits(payout) : "–"} tone="win" />
          </div>
          <PlayButton onClick={play} loading={busy} disabled={!valid || !!invalid || config?.enabled === false} data-testid="play">
            Play
          </PlayButton>
        </>
      }
      stage={
        <div className="flex flex-col items-center gap-3 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-fg-subtle">Result</p>
          <p
            className={cx("font-mono text-7xl font-extrabold tabular-nums sm:text-8xl", !last ? "text-fg-subtle" : shown >= last.resultBp && last.win ? "text-win" : shown >= last.resultBp ? "text-red-400" : "text-fg")}
            aria-live="polite"
            data-testid="limbo-result"
          >
            {last ? formatMultiplier(shown) : "1.00x"}
          </p>
          <p className="text-sm text-fg-muted">Target {valid ? formatMultiplier(targetBp) : "–"}</p>
        </div>
      }
    />
  );
}
