"use client";

import { multiplierAt } from "@stakeclone/game-engines/rules";
import type { RoundDto } from "@stakeclone/shared";
import { Button, cx, Field, Input } from "@stakeclone/ui";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { credits, formatMultiplier } from "@/lib/format";
import { useAuth } from "@/providers/auth";
import { BetInput, betError } from "./bet-input";
import { GameShell, PlayButton, ReadOut } from "./game-shell";
import { usePlay } from "./use-play";

interface CrashView {
  startedAt: number;
  serverNow: number;
  autoCashoutBp: number | null;
  crashBp: number | null;
  cashoutBp: number | null;
}
interface RoundDetail {
  id: string;
  status: RoundDto["status"];
  betAmount: string;
  payout: string;
  multiplierBp: number;
  outcome: { crashBp?: number; cashoutBp?: number } | null;
}

const W = 600;
const H = 300;
const POLL_MS = 600;

/** Parse "2.5" / "2.50x" into basis points, or null when blank/invalid. */
function parseTarget(v: string): number | null {
  const n = Number(v.replace(/x$/i, "").trim());
  if (!v.trim() || !Number.isFinite(n)) return null;
  return Math.round(n * 100) * 100;
}

export function CrashGame() {
  const { send, busy, history, record, config } = usePlay("crash");
  const { me, refresh } = useAuth();
  const [amount, setAmount] = useState("1.00");
  const [auto, setAuto] = useState("2.00");
  const [round, setRound] = useState<RoundDto<CrashView> | null>(null);
  /** Final result of the last round: crash point and, when won, the cash-out multiplier. */
  const [final, setFinal] = useState<{ crashBp: number | null; cashoutBp: number | null; payout: string; won: boolean } | null>(null);
  /** Elapsed flight time in ms, driven by requestAnimationFrame while a round is active. */
  const [elapsed, setElapsed] = useState(-1);
  const offset = useRef(0);
  const userId = me?.user.id;

  const active = round?.status === "ACTIVE" && !final;
  const autoBp = parseTarget(auto);
  const autoInvalid = auto.trim() && (autoBp === null || autoBp < 10_100 || autoBp > 10_000_000) ? "Auto cash-out must be between 1.01x and 1000x" : null;
  const invalid = betError(amount, config, me?.balance) ?? autoInvalid;

  function adopt(r: RoundDto<CrashView>) {
    // Align the local clock with the server's so the curve matches the server's view of time.
    offset.current = r.state.serverNow - Date.now();
    setFinal(null);
    setRound(r);
  }

  function finish(r: { id: string; status: RoundDto["status"]; payout: string; multiplierBp: number }, crashBp: number | null, cashoutBp: number | null) {
    setFinal({ crashBp, cashoutBp, payout: r.payout, won: r.status === "WON" });
    record({ ...(round as RoundDto<unknown>), id: r.id, status: r.status, multiplierBp: r.status === "WON" ? r.multiplierBp : (crashBp ?? 0) }, r.status === "WON" ? undefined : `${formatMultiplier(crashBp ?? 0)}`);
  }

  // Resume a round in flight after a reload.
  useEffect(() => {
    if (!userId) return;
    let alive = true;
    api<RoundDto<CrashView> | null>("/v1/games/crash/active")
      .then((r) => {
        if (alive && r) adopt(r);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [userId]);

  // Animation clock.
  useEffect(() => {
    if (!active || !round) return;
    let raf = 0;
    const tick = () => {
      setElapsed(Date.now() + offset.current - round.state.startedAt);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [active, round]);

  // Poll the server: it settles the round once it crashes or hits the auto cash-out.
  useEffect(() => {
    if (!active || !round) return;
    let alive = true;
    const id = round.id;
    const timer = setInterval(() => {
      api<RoundDto<CrashView> | null>("/v1/games/crash/active")
        .then(async (r) => {
          if (!alive || (r && r.id === id)) return;
          const detail = await api<RoundDetail>(`/v1/games/rounds/${id}`);
          if (!alive || detail.status === "ACTIVE") return;
          finish(detail, detail.outcome?.crashBp ?? null, detail.outcome?.cashoutBp ?? null);
          void refresh();
        })
        .catch(() => undefined);
    }, POLL_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
    // finish/refresh are stable enough for the lifetime of one round.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, round]);

  async function start() {
    const r = await send<CrashView>("/v1/games/crash/start", { amount, ...(autoBp && !autoInvalid ? { autoCashoutBp: autoBp } : {}) });
    if (r) {
      setElapsed(-1);
      adopt(r);
    }
  }
  async function cashout() {
    const r = await send<CrashView>("/v1/games/crash/cashout");
    if (r) {
      setRound(r);
      finish(r, r.state.crashBp, r.state.cashoutBp);
    }
  }

  const flying = active && elapsed >= 0;
  const countdown = active && elapsed < 0 ? Math.ceil(-elapsed / 100) / 10 : null;
  const liveBp = flying ? multiplierAt(elapsed) : null;
  const shownBp = final ? (final.won ? (final.cashoutBp ?? 10_000) : (final.crashBp ?? 10_000)) : (liveBp ?? 10_000);
  const crashed = final && !final.won;

  // Curve: plot multiplier against time, scaling the axes as the round grows.
  const endMs = final ? Math.max(1, Math.log(Math.max(1.0001, (final.crashBp ?? shownBp) / 10_000)) / 0.00006) : Math.max(4000, elapsed);
  const topX = Math.max(2, (final?.crashBp ?? shownBp) / 10_000 + 0.5);
  const points: string[] = [];
  if (flying || final) {
    const span = final ? endMs : elapsed;
    for (let i = 0; i <= 60; i++) {
      const t = (span * i) / 60;
      const m = multiplierAt(t) / 10_000;
      points.push(`${((t / Math.max(endMs, span)) * (W - 40) + 20).toFixed(1)},${(H - 20 - ((m - 1) / (topX - 1)) * (H - 40)).toFixed(1)}`);
    }
  }
  const potential = round && flying && liveBp ? credits((BigInt(round.betAmount) * BigInt(liveBp)) / 10_000n) : null;

  return (
    <GameShell
      slug="crash"
      history={history}
      disabled={config?.enabled === false}
      controls={
        <>
          <BetInput value={amount} onChange={setAmount} config={config} disabled={busy || active} />
          <Field label="Auto cash-out (optional)" htmlFor="crash-auto" error={autoInvalid ?? undefined}>
            <Input id="crash-auto" inputMode="decimal" value={auto} onChange={(e) => setAuto(e.target.value)} disabled={busy || active} placeholder="e.g. 2.00" />
          </Field>
          {active ? (
            <Button block size="lg" onClick={cashout} disabled={busy || !flying} loading={busy} data-testid="cashout">
              {flying ? `Cash out ${potential ?? ""}` : "Launching…"}
            </Button>
          ) : (
            <PlayButton onClick={start} loading={busy} disabled={!!invalid || config?.enabled === false} data-testid="play">
              Launch
            </PlayButton>
          )}
          <div className="grid grid-cols-2 gap-2">
            <ReadOut label="Auto at" value={round?.state.autoCashoutBp ? formatMultiplier(round.state.autoCashoutBp) : autoBp && !autoInvalid ? formatMultiplier(autoBp) : "Off"} />
            <ReadOut label="Last result" value={final ? (final.won ? `+${credits(final.payout)}` : "Crashed") : "–"} tone={final?.won ? "win" : undefined} />
          </div>
        </>
      }
      stage={
        <div className="relative w-full max-w-2xl">
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Multiplier curve">
            <defs>
              <linearGradient id="crash-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={crashed ? "#ef4444" : "#10b981"} stopOpacity="0.35" />
                <stop offset="1" stopColor={crashed ? "#ef4444" : "#10b981"} stopOpacity="0" />
              </linearGradient>
            </defs>
            {[0.25, 0.5, 0.75].map((f) => (
              <line key={f} x1="20" x2={W - 20} y1={H - 20 - f * (H - 40)} y2={H - 20 - f * (H - 40)} stroke="currentColor" className="text-line" strokeDasharray="4 6" />
            ))}
            {points.length > 1 ? (
              <>
                <polygon points={`20,${H - 20} ${points.join(" ")} ${points.at(-1)!.split(",")[0]},${H - 20}`} fill="url(#crash-fill)" />
                <polyline points={points.join(" ")} fill="none" stroke={crashed ? "#ef4444" : "#34d399"} strokeWidth="4" strokeLinecap="round" />
              </>
            ) : null}
          </svg>
          <div className="pointer-events-none absolute inset-0 grid place-items-center" aria-live="polite">
            <div className="text-center">
              {countdown !== null ? (
                <p className="text-sm font-semibold uppercase tracking-widest text-fg-muted">Launching in {countdown.toFixed(1)}s</p>
              ) : (
                <p className={cx("font-mono text-5xl font-black tabular-nums sm:text-6xl", crashed ? "text-red-400" : final?.won ? "text-win" : "text-fg")} data-testid="crash-multiplier">
                  {formatMultiplier(shownBp)}
                </p>
              )}
              {final ? (
                <p className={cx("animate-pop mt-1 text-sm font-semibold", final.won ? "text-win" : "text-red-400")}>
                  {final.won ? `Cashed out ${credits(final.payout)} · crashed at ${final.crashBp ? formatMultiplier(final.crashBp) : "?"}` : "Crashed"}
                </p>
              ) : !round ? (
                <p className="mt-1 text-sm text-fg-muted">Set a bet, optionally an auto cash-out, and launch.</p>
              ) : null}
            </div>
          </div>
        </div>
      }
    />
  );
}
