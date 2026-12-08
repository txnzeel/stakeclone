"use client";

import { type PlinkoRisk, type PlinkoRows, plinkoTableBp } from "@stakeclone/game-engines/rules";
import { cx, Segmented } from "@stakeclone/ui";
import { useEffect, useRef, useState } from "react";
import { formatMultiplier } from "@/lib/format";
import { useAuth } from "@/providers/auth";
import { BetInput, betError } from "./bet-input";
import { GameShell, PlayButton } from "./game-shell";
import { usePlay } from "./use-play";

interface PlinkoState {
  rows: PlinkoRows;
  risk: PlinkoRisk;
  path: (0 | 1)[];
  slot: number;
  multiplierBp: number;
}

interface Ball {
  id: string;
  path: (0 | 1)[];
  slot: number;
  start: number;
}

const W = 600;
const STEP_MS = 110;

function bucketTone(bp: number) {
  if (bp >= 100_000) return "bg-lime-400 text-brand-ink";
  if (bp >= 30_000) return "bg-emerald-400 text-brand-ink";
  if (bp >= 10_000) return "bg-emerald-600 text-white";
  if (bp >= 5_000) return "bg-teal-800 text-teal-100";
  return "bg-surface-4 text-fg-muted";
}

export function PlinkoGame() {
  const { send, busy, history, record, config } = usePlay("plinko");
  const { me } = useAuth();
  const [amount, setAmount] = useState("1.00");
  const [rows, setRows] = useState<PlinkoRows>(12);
  const [risk, setRisk] = useState<PlinkoRisk>("medium");
  const [balls, setBalls] = useState<Ball[]>([]);
  const [hit, setHit] = useState<{ slot: number; at: number } | null>(null);
  // Animation clock, advanced by requestAnimationFrame (never read during render on the server).
  const [now, setNow] = useState(0);
  const raf = useRef(0);
  const invalid = betError(amount, config, me?.balance);
  const table = plinkoTableBp(rows, risk);
  const dx = W / (rows + 2);
  const dy = dx * 0.86;
  const H = dy * (rows + 1) + 10;

  // Drive the animation while any ball is in flight.
  useEffect(() => {
    if (balls.length === 0) return;
    const loop = () => {
      const now = performance.now();
      const done = balls.filter((b) => now - b.start > (b.path.length + 1) * STEP_MS);
      if (done.length) {
        setBalls((bs) => bs.filter((b) => !done.includes(b)));
        const last = done[done.length - 1]!;
        setHit({ slot: last.slot, at: now });
        setTimeout(() => setHit((h) => (h?.at === now ? null : h)), 450);
      }
      setNow(now);
      raf.current = requestAnimationFrame(loop);
    };
    raf.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf.current);
  }, [balls]);

  async function drop() {
    const r = await send<PlinkoState>("/v1/games/plinko", { amount, rows, risk });
    if (r) {
      setBalls((bs) => [...bs, { id: r.id, path: r.state.path, slot: r.state.slot, start: performance.now() }]);
      setTimeout(() => record(r), (r.state.path.length + 1) * STEP_MS);
    }
  }

  const pos = (b: Ball, now: number) => {
    const t = Math.max(0, (now - b.start) / STEP_MS);
    const k = Math.min(Math.floor(t), b.path.length);
    const f = Math.min(1, t - k);
    const xAt = (n: number) => W / 2 + (b.path.slice(0, n).reduce<number>((a, s) => a + s, 0) - n / 2) * dx;
    const x0 = xAt(k);
    const x1 = k < b.path.length ? xAt(k + 1) : x0;
    const y0 = dy * 0.6 + k * dy;
    const bounce = Math.sin(f * Math.PI) * dy * 0.35;
    return { x: x0 + (x1 - x0) * f, y: (k < b.path.length ? y0 + dy * f : y0 + dy * 0.6) - bounce };
  };
  const locked = busy || balls.length > 0;

  return (
    <GameShell
      slug="plinko"
      history={history}
      disabled={config?.enabled === false}
      controls={
        <>
          <BetInput value={amount} onChange={setAmount} config={config} disabled={busy} />
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold uppercase tracking-wide text-fg-muted">Risk</span>
            <Segmented label="Risk" value={risk} onChange={setRisk} disabled={locked} options={[{ value: "low", label: "Low" }, { value: "medium", label: "Medium" }, { value: "high", label: "High" }]} />
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold uppercase tracking-wide text-fg-muted">Rows</span>
            <Segmented label="Rows" value={rows} onChange={setRows} disabled={locked} options={[{ value: 8, label: "8" }, { value: 12, label: "12" }, { value: 16, label: "16" }]} />
          </div>
          <PlayButton onClick={drop} loading={busy} disabled={!!invalid || config?.enabled === false} data-testid="play">
            Drop ball
          </PlayButton>
        </>
      }
      stage={
        <div className="w-full max-w-2xl">
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Plinko board with ${rows} rows`}>
            {Array.from({ length: rows }, (_, i) =>
              Array.from({ length: i + 3 }, (_, j) => (
                <circle key={`${i}-${j}`} cx={W / 2 + (j - (i + 2) / 2) * dx} cy={dy * 0.6 + (i + 1) * dy - dy * 0.5} r={Math.max(2.5, dx * 0.09)} fill="#cfe9dc" opacity={0.75} />
              )),
            )}
            {balls.map((b) => {
              const p = pos(b, now);
              return <circle key={b.id} cx={p.x} cy={p.y} r={Math.max(5, dx * 0.2)} fill="#a3e635" stroke="#14532d" strokeWidth={1.5} />;
            })}
          </svg>
          <div className="mx-auto flex gap-[2px]" style={{ width: `${((rows + 1) * dx * 100) / W}%` }}>
            {table.map((bp, i) => (
              <div
                key={i}
                className={cx(
                  "flex h-7 flex-1 items-center justify-center rounded-md font-mono text-[9px] font-bold sm:text-[11px]",
                  bucketTone(bp),
                  hit?.slot === i && "-translate-y-1 ring-2 ring-white",
                )}
                data-testid={`plinko-bucket-${i}`}
              >
                {formatMultiplier(bp).replace(".00x", "x")}
              </div>
            ))}
          </div>
        </div>
      }
    />
  );
}
