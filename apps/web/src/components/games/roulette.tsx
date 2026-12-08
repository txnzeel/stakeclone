"use client";

import { RED_NUMBERS, type RouletteBetType } from "@stakeclone/game-engines/rules";
import { CREDIT_AMOUNT_PATTERN, minorToInput, parseCredits } from "@stakeclone/shared";
import { Button, cx } from "@stakeclone/ui";
import { useState } from "react";
import { credits } from "@/lib/format";
import { useAuth } from "@/providers/auth";
import { BetInput } from "./bet-input";
import { GameShell, PlayButton, ReadOut } from "./game-shell";
import { usePlay } from "./use-play";

interface RouletteState {
  number: number;
  results: { type: RouletteBetType; value: number | null; amount: string; payout: string }[];
}

interface PlacedBet {
  type: RouletteBetType;
  value?: number;
  amount: bigint;
}

const key = (b: { type: string; value?: number }) => `${b.type}:${b.value ?? ""}`;
const colorOf = (n: number) => (n === 0 ? "green" : RED_NUMBERS.has(n) ? "red" : "black");
const MAX_BETS = 40;

export function RouletteGame() {
  const { send, busy, history, record, config } = usePlay("roulette");
  const { me } = useAuth();
  const [chip, setChip] = useState("1.00");
  const [bets, setBets] = useState<PlacedBet[]>([]);
  const [placedStack, setPlacedStack] = useState<string[]>([]);
  const [last, setLast] = useState<{ state: RouletteState; payout: string } | null>(null);
  const [spinKey, setSpinKey] = useState(0);

  const total = bets.reduce((s, b) => s + b.amount, 0n);
  const chipValid = CREDIT_AMOUNT_PATTERN.test(chip) && parseCredits(chip) > 0n;
  const overBalance = me ? total > BigInt(me.balance) : false;

  function place(type: RouletteBetType, value?: number) {
    if (!chipValid || busy) return;
    const amt = parseCredits(chip);
    setBets((bs) => {
      const k = key({ type, value });
      const existing = bs.find((b) => key(b) === k);
      if (existing) return bs.map((b) => (key(b) === k ? { ...b, amount: b.amount + amt } : b));
      if (bs.length >= MAX_BETS) return bs;
      return [...bs, { type, value, amount: amt }];
    });
    setPlacedStack((s) => [...s, `${key({ type, value })}|${amt}`]);
  }

  function undo() {
    const lastPlaced = placedStack[placedStack.length - 1];
    if (!lastPlaced) return;
    const [k, amt] = lastPlaced.split("|") as [string, string];
    setBets((bs) => bs.map((b) => (key(b) === k ? { ...b, amount: b.amount - BigInt(amt) } : b)).filter((b) => b.amount > 0n));
    setPlacedStack((s) => s.slice(0, -1));
  }

  async function spin() {
    const r = await send<RouletteState>("/v1/games/roulette", {
      bets: bets.map((b) => ({ type: b.type, ...(b.value !== undefined ? { value: b.value } : {}), amount: minorToInput(b.amount) })),
    });
    if (r) {
      setSpinKey((k) => k + 1);
      setLast({ state: r.state, payout: r.payout });
      record(r, String(r.state.number));
    }
  }

  const amountOn = (type: RouletteBetType, value?: number) => bets.find((b) => key(b) === key({ type, value }))?.amount;
  const winning = (type: RouletteBetType, value?: number) => last?.state.results.some((x) => x.type === type && (x.value ?? undefined) === value && BigInt(x.payout) > 0n);

  // A render helper rather than a component: it closes over the board state.
  const cell = ({ key, type, value, label, className }: { key?: React.Key; type: RouletteBetType; value?: number; label: React.ReactNode; className?: string }) => {
    const amt = amountOn(type, value);
    const isResult = type === "straight" && last?.state.number === value;
    return (
      <button
        key={key}
        type="button"
        onClick={() => place(type, value)}
        disabled={busy}
        aria-label={`Bet on ${typeof label === "string" || typeof label === "number" ? label : type}${amt ? `, ${credits(amt)} placed` : ""}`}
        className={cx(
          "relative grid min-h-9 place-items-center rounded-md text-xs font-bold text-white ring-1 ring-white/10 transition hover:brightness-125 sm:text-sm",
          className,
          winning(type, value) && "ring-2 ring-win",
          isResult && "ring-2 ring-gold",
        )}
      >
        {label}
        {amt ? (
          <span className="absolute -right-1 -top-1 z-10 grid min-w-5 place-items-center rounded-full bg-gold px-1 text-[9px] font-black text-brand-ink shadow">
            {credits(amt, true)}
          </span>
        ) : null}
      </button>
    );
  };

  const numColor = (n: number) => (colorOf(n) === "red" ? "bg-red-700" : colorOf(n) === "black" ? "bg-zinc-800" : "bg-emerald-700");

  return (
    <GameShell
      slug="roulette"
      history={history}
      disabled={config?.enabled === false}
      controls={
        <>
          <BetInput value={chip} onChange={setChip} config={config} disabled={busy} label="Chip value" id="chip" />
          <div className="grid grid-cols-2 gap-2">
            <ReadOut label="Total bet" value={credits(total)} />
            <ReadOut label="Bets placed" value={`${bets.length} / ${MAX_BETS}`} />
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" className="flex-1" onClick={undo} disabled={busy || placedStack.length === 0}>
              Undo
            </Button>
            <Button
              variant="secondary"
              size="sm"
              className="flex-1"
              onClick={() => {
                setBets([]);
                setPlacedStack([]);
              }}
              disabled={busy || bets.length === 0}
            >
              Clear
            </Button>
          </div>
          {overBalance ? <p className="text-xs text-red-300">Total bet is more than your balance.</p> : null}
          <PlayButton onClick={spin} loading={busy} disabled={bets.length === 0 || overBalance || config?.enabled === false} data-testid="play">
            Spin
          </PlayButton>
          <p className="text-[11px] text-fg-subtle">Single-zero wheel. Click the table to place chips; click again to add more.</p>
        </>
      }
      stage={
        <div className="flex w-full flex-col items-center gap-6">
          <div className="flex items-center gap-5" aria-live="polite">
            <div key={spinKey} className={cx("grid size-24 place-items-center rounded-full border-4 border-dashed border-gold/60", spinKey > 0 && "animate-[spin_0.7s_ease-out_1]")}>
              <div
                className={cx("grid size-16 place-items-center rounded-full font-mono text-2xl font-black text-white", last ? numColor(last.state.number) : "bg-surface-4")}
                data-testid="roulette-number"
              >
                {last ? last.state.number : "?"}
              </div>
            </div>
            {last ? (
              <div>
                <p className={cx("text-lg font-bold", BigInt(last.payout) > 0n ? "text-win" : "text-fg-muted")}>
                  {BigInt(last.payout) > 0n ? `Returned ${credits(last.payout)}` : "No win this spin"}
                </p>
                <p className="text-xs capitalize text-fg-subtle">{colorOf(last.state.number)}</p>
              </div>
            ) : (
              <p className="text-sm text-fg-muted">Place your chips, then spin.</p>
            )}
          </div>
          <div className="w-full overflow-x-auto">
            <div className="mx-auto grid min-w-[560px] max-w-3xl grid-cols-[40px_repeat(12,1fr)_44px] gap-1">
              {cell({ type: "straight", value: 0, label: "0", className: "row-span-3 bg-emerald-700" })}
              {[3, 2, 1].map((rowTop) =>
                Array.from({ length: 12 }, (_, c) => {
                  const n = c * 3 + rowTop;
                  return cell({ key: n, type: "straight", value: n, label: n, className: numColor(n) });
                }).concat(cell({ key: `col${rowTop}`, type: "column", value: rowTop, label: "2:1", className: "bg-surface-4" })),
              )}
              <div />
              {[1, 2, 3].map((d) => (
                cell({ key: `d${d}`, type: "dozen", value: d, label: `${d === 1 ? "1st" : d === 2 ? "2nd" : "3rd"} 12`, className: "col-span-4 bg-surface-4" })
              ))}
              <div />
              <div />
              {cell({ type: "low", label: "1-18", className: "col-span-2 bg-surface-4" })}
              {cell({ type: "even", label: "Even", className: "col-span-2 bg-surface-4" })}
              {cell({ type: "red", label: "Red", className: "col-span-2 bg-red-700" })}
              {cell({ type: "black", label: "Black", className: "col-span-2 bg-zinc-800" })}
              {cell({ type: "odd", label: "Odd", className: "col-span-2 bg-surface-4" })}
              {cell({ type: "high", label: "19-36", className: "col-span-2 bg-surface-4" })}
            </div>
          </div>
        </div>
      }
    />
  );
}
