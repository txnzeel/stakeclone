"use client";

import {
  BLACKJACK_NATURAL_RETURN_BP,
  diceMultiplierBp,
  limboWinChance,
  minesMultiplierBp,
  PAYTABLE,
  plinkoTableBp,
  ROULETTE_RETURN_BP,
} from "@stakeclone/game-engines/rules";
import { applyMultiplier, gameBySlug, type GameSlug } from "@stakeclone/shared";
import { Button, cx } from "@stakeclone/ui";
import Link from "next/link";
import { useRef, useState } from "react";
import { credits, formatMultiplier } from "@/lib/format";

/** Example stake used in every walkthrough: 10.00 demo credits. */
const BET = 1000n;
const ret = (bp: number, bet = BET) => credits(applyMultiplier(bet, bp));
const pctOf = (fraction: number) => `${(fraction * 100).toFixed(2).replace(/\.?0+$/, "")}%`;

interface Example {
  setup: { label: string; value: string }[];
  outcomes: { win: boolean; text: string }[];
  tip: string;
}

function binomialProbability(n: number, k: number): number {
  let r = 1;
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
  return r / 2 ** n;
}

/** Worked examples, computed from the same rule functions the server uses to settle bets. */
const EXAMPLES: Record<GameSlug, () => Example> = {
  dice: () => {
    const m = diceMultiplierBp({ target: 5000, direction: "under" });
    return {
      setup: [
        { label: "Bet", value: credits(BET) },
        { label: "Roll under", value: "50.00" },
        { label: "Win chance", value: "50%" },
        { label: "Pays", value: formatMultiplier(m) },
      ],
      outcomes: [
        { win: true, text: `The roll is 31.07, under 50.00. You get back ${ret(m)}.` },
        { win: false, text: "The roll is 72.15, over 50.00. The bet is lost." },
      ],
      tip: "Drag the slider to trade win chance for a bigger multiplier. Roll over works the same way from the other side.",
    };
  },
  limbo: () => {
    const chance = limboWinChance(20_000);
    return {
      setup: [
        { label: "Bet", value: credits(BET) },
        { label: "Target", value: "2.00x" },
        { label: "Win chance", value: pctOf(chance) },
        { label: "Pays", value: "2.00x" },
      ],
      outcomes: [
        { win: true, text: `The result is 3.41x, at or above your 2.00x target. You get back ${ret(20_000)}.` },
        { win: false, text: "The result is 1.37x, below your target. The bet is lost." },
      ],
      tip: "You are paid your target, not the result. A higher target wins less often.",
    };
  },
  crash: () => {
    const chance = limboWinChance(15_000);
    return {
      setup: [
        { label: "Bet", value: credits(BET) },
        { label: "Auto cash-out", value: "1.50x" },
        { label: "Chance to reach 1.50x", value: pctOf(chance) },
        { label: "Pays", value: "1.50x" },
      ],
      outcomes: [
        { win: true, text: `The curve climbs past 1.50x and your auto cash-out fires. You get back ${ret(15_000)}.` },
        { win: false, text: "The curve breaks at 1.22x before reaching your cash-out. The bet is lost." },
      ],
      tip: "Without an auto cash-out, press Cash out while the curve is still climbing. The crash point is fixed before launch.",
    };
  },
  mines: () => {
    const one = minesMultiplierBp(3, 1);
    const two = minesMultiplierBp(3, 2);
    return {
      setup: [
        { label: "Bet", value: credits(BET) },
        { label: "Mines", value: "3 of 25" },
        { label: "After 1 gem", value: formatMultiplier(one) },
        { label: "After 2 gems", value: formatMultiplier(two) },
      ],
      outcomes: [
        { win: true, text: `You find two gems, then cash out at ${formatMultiplier(two)}. You get back ${ret(two)}.` },
        { win: false, text: "You find one gem, then hit a mine on the second tile. The bet is lost." },
      ],
      tip: "More mines raise the multiplier for each gem, and the risk of every click.",
    };
  },
  plinko: () => {
    const table = plinkoTableBp(12, "medium");
    const centre = table[6]!;
    const edge = table[0]!;
    return {
      setup: [
        { label: "Bet", value: credits(BET) },
        { label: "Rows · risk", value: "12 · Medium" },
        { label: "Centre slot", value: `${formatMultiplier(centre)} (${pctOf(binomialProbability(12, 6))})` },
        { label: "Edge slot", value: `${formatMultiplier(edge)} (${pctOf(binomialProbability(12, 0))})` },
      ],
      outcomes: [
        { win: false, text: `The ball lands in the centre slot. You get back ${ret(centre)}.` },
        { win: true, text: `The ball lands in an edge slot. You get back ${ret(edge)}.` },
      ],
      tip: "The centre is most likely and pays least. Higher risk moves value out to the rare edge slots.",
    };
  },
  roulette: () => {
    const red = ROULETTE_RETURN_BP.red;
    const straight = ROULETTE_RETURN_BP.straight;
    return {
      setup: [
        { label: "Chip on Red", value: credits(BET) },
        { label: "Chip on 17", value: credits(BET) },
        { label: "Red pays", value: "1:1" },
        { label: "Straight pays", value: "35:1" },
      ],
      outcomes: [
        { win: true, text: `The ball lands on 17, a red number. Both bets win: ${ret(red)} + ${ret(straight)}.` },
        { win: false, text: "The ball lands on 0. Both bets lose." },
      ],
      tip: "Click the table to place chips, and click again to add more. Undo removes the last chip.",
    };
  },
  blackjack: () => ({
    setup: [
      { label: "Bet", value: credits(BET) },
      { label: "Your hand", value: "10 + 7 = 17" },
      { label: "Dealer shows", value: "6" },
      { label: "Blackjack pays", value: "6:5" },
    ],
    outcomes: [
      { win: true, text: `You stand. The dealer draws to 22 and busts. You get back ${ret(20_000)}.` },
      { win: true, text: `You are dealt A + K, a blackjack. You get back ${ret(BLACKJACK_NATURAL_RETURN_BP)}.` },
      { win: false, text: "You hit on 17 and draw a 9 for 26. You bust and the bet is lost." },
    ],
    tip: "Double on your first two cards to double the bet for exactly one more card. The dealer stands on all 17s.",
  }),
  slots: () => {
    const line = BET / 5n;
    return {
      setup: [
        { label: "Bet", value: credits(BET) },
        { label: "Lines", value: "5" },
        { label: "Per line", value: credits(line) },
        { label: "Three acorns", value: `${PAYTABLE.acorn}x line bet` },
      ],
      outcomes: [
        { win: true, text: `Three acorns land on a line. That line pays ${credits(line * BigInt(PAYTABLE.acorn))}.` },
        { win: true, text: "Two acorns and a Vine wild also count as three acorns." },
        { win: false, text: "No line matches. The bet is lost." },
      ],
      tip: "Lines are the three rows and the two diagonals. Wins on several lines add up.",
    };
  },
};

/** "97.00" -> [97, 97]; "96.64-97.21" -> [96.64, 97.21]; "~98.3" -> [98.3, 98.3]. */
function rtpRange(rtp: string): [number, number] {
  const [a, b] = rtp.replace("~", "").split("-").map(Number) as [number, number | undefined];
  return [a, b ?? a];
}

const STEPS = ["How it works", "Example round", "Odds", "Fair play"] as const;

export function HowToPlay({ slug }: { slug: GameSlug }) {
  const game = gameBySlug(slug)!;
  const dialog = useRef<HTMLDialogElement>(null);
  const [step, setStep] = useState(0);
  const [example, setExample] = useState<Example | null>(null);
  const [lo, hi] = rtpRange(game.rtp);
  const approx = game.rtp.startsWith("~");
  const range = (f: (v: number) => string, [a, b] = [lo, hi]) => (a === b ? f(a) : `${f(a)}–${f(b)}`);
  const edge = (v: number) => `${approx ? "~" : ""}${v.toFixed(2)}%`;

  function open() {
    setStep(0);
    setExample(EXAMPLES[slug]());
    dialog.current?.showModal();
  }
  const close = () => dialog.current?.close();
  const last = step === STEPS.length - 1;

  return (
    <>
      <Button variant="ghost" size="sm" onClick={open} data-testid="how-to-play">
        How to play
      </Button>
      <dialog
        ref={dialog}
        aria-labelledby="htp-title"
        className="m-auto w-[min(560px,calc(100vw-2rem))] rounded-2xl bg-surface-2 p-0 text-fg shadow-2xl ring-1 ring-line backdrop:bg-black/70 backdrop:backdrop-blur-sm"
        onClick={(e) => {
          if (e.target === e.currentTarget) close();
        }}
      >
        <div className="flex flex-col gap-5 p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-brand">
                {game.name} · Step {step + 1} of {STEPS.length}
              </p>
              <h2 id="htp-title" className="mt-1 text-lg font-bold">
                {STEPS[step]}
              </h2>
            </div>
            <button type="button" onClick={close} className="rounded-lg px-2 py-1 text-sm text-fg-muted hover:bg-surface-3 hover:text-fg" aria-label="Close walkthrough">
              ✕
            </button>
          </div>

          <ol className="flex gap-1.5" aria-label="Walkthrough progress">
            {STEPS.map((s, i) => (
              <li key={s} className="flex-1">
                <button
                  type="button"
                  onClick={() => setStep(i)}
                  aria-label={`Go to step ${i + 1}: ${s}`}
                  aria-current={i === step ? "step" : undefined}
                  className={cx("block h-1.5 w-full rounded-full transition", i <= step ? "bg-brand" : "bg-surface-4")}
                />
              </li>
            ))}
          </ol>

          <div className="min-h-56 text-sm text-fg-muted" data-testid="how-to-play-step">
            {step === 0 ? (
              <div className="flex flex-col gap-3">
                <p className="text-fg">{game.tagline}</p>
                <ol className="flex flex-col gap-2">
                  {game.rules.map((r, i) => (
                    <li key={r} className="flex gap-3">
                      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-brand/15 text-xs font-bold text-brand">{i + 1}</span>
                      <span>{r}</span>
                    </li>
                  ))}
                </ol>
              </div>
            ) : step === 1 && example ? (
              <div className="flex flex-col gap-4">
                <dl className="grid grid-cols-2 gap-2">
                  {example.setup.map((row) => (
                    <div key={row.label} className="rounded-lg bg-surface-1 px-3 py-2 ring-1 ring-line">
                      <dt className="text-[10px] font-semibold uppercase tracking-wider text-fg-subtle">{row.label}</dt>
                      <dd className="font-mono text-sm font-semibold text-fg">{row.value}</dd>
                    </div>
                  ))}
                </dl>
                <ul className="flex flex-col gap-2">
                  {example.outcomes.map((o) => (
                    <li key={o.text} className={cx("rounded-lg border-l-2 px-3 py-2", o.win ? "border-win bg-win/10 text-fg" : "border-red-400 bg-red-500/10 text-fg")}>
                      {o.text}
                    </li>
                  ))}
                </ul>
                <p className="text-xs text-fg-subtle">Tip: {example.tip}</p>
              </div>
            ) : step === 2 ? (
              <div className="flex flex-col gap-3">
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-lg bg-surface-1 px-3 py-2 ring-1 ring-line">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-fg-subtle">Return to player</p>
                    <p className="font-mono text-lg font-bold text-fg">{range((v) => `${approx ? "~" : ""}${v.toFixed(2)}%`)}</p>
                  </div>
                  <div className="rounded-lg bg-surface-1 px-3 py-2 ring-1 ring-line">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-fg-subtle">House edge</p>
                    <p className="font-mono text-lg font-bold text-fg">{range(edge, [100 - hi, 100 - lo])}</p>
                  </div>
                </div>
                <p>
                  Over many rounds, every 1,000 credits wagered returns about {range((v) => (v * 10).toFixed(0))} credits on average. The house keeps
                  the rest. Single rounds swing widely in both directions.
                </p>
                <p>No strategy or betting pattern changes the edge in the long run{slug === "blackjack" ? ", though poor play in Blackjack raises it" : ""}.</p>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                <p>
                  Every result comes from your server seed, client seed and the round nonce. The seed&apos;s hash is shown before you play, and after
                  you rotate seeds you can check any round on the{" "}
                  <Link href="/fairness" className="text-brand hover:underline" onClick={close}>
                    fairness page
                  </Link>
                  .
                </p>
                <p>Verdant uses demo credits only. They have no cash value and can&apos;t be withdrawn as money.</p>
                <p>
                  Set loss, wager and deposit limits or take a break any time from{" "}
                  <Link href="/account/responsible-gaming" className="text-brand hover:underline" onClick={close}>
                    responsible gaming
                  </Link>
                  .
                </p>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-3">
            <Button variant="ghost" size="sm" onClick={() => setStep((s) => s - 1)} disabled={step === 0}>
              Back
            </Button>
            {last ? (
              <Button size="sm" onClick={close}>
                Start playing
              </Button>
            ) : (
              <Button size="sm" onClick={() => setStep((s) => s + 1)}>
                Next
              </Button>
            )}
          </div>
        </div>
      </dialog>
    </>
  );
}
