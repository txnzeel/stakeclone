"use client";

import type { RoundDto } from "@stakeclone/shared";
import { Button, cx } from "@stakeclone/ui";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { credits } from "@/lib/format";
import { useAuth } from "@/providers/auth";
import { BetInput, betError } from "./bet-input";
import { GameShell, PlayButton, ReadOut } from "./game-shell";
import { usePlay } from "./use-play";

type Suit = "spades" | "hearts" | "diamonds" | "clubs";
interface CardView {
  rank: string;
  suit: Suit;
  index: number;
}
interface HandTotal {
  total: number;
  soft: boolean;
}
interface BlackjackView {
  player: (CardView | null)[];
  dealer: (CardView | null)[];
  playerTotal: HandTotal;
  dealerTotal: HandTotal;
  doubled: boolean;
  phase: "player" | "settled";
  result: "blackjack" | "win" | "push" | "lose" | null;
  canDouble: boolean;
}

const SUIT_GLYPH: Record<Suit, string> = { spades: "♠", hearts: "♥", diamonds: "♦", clubs: "♣" };
const RESULT_TEXT = {
  blackjack: "Blackjack! Pays 3 to 2.",
  win: "You win.",
  push: "Push. Stake returned.",
  lose: "Dealer wins.",
} as const;

function PlayingCard({ card, delay }: { card: CardView | null; delay: number }) {
  if (!card) {
    return (
      <div
        className="animate-rise grid h-28 w-20 place-items-center rounded-lg bg-gradient-to-br from-emerald-700 to-emerald-950 ring-1 ring-emerald-400/30 sm:h-32 sm:w-24"
        style={{ animationDelay: `${delay}ms` }}
        aria-label="Face-down card"
      >
        <div className="size-10 rounded-full border-2 border-emerald-300/30" />
      </div>
    );
  }
  const red = card.suit === "hearts" || card.suit === "diamonds";
  return (
    <div
      className={cx(
        "animate-rise relative h-28 w-20 rounded-lg bg-zinc-50 shadow-lg ring-1 ring-black/10 sm:h-32 sm:w-24",
        red ? "text-red-600" : "text-zinc-900",
      )}
      style={{ animationDelay: `${delay}ms` }}
      aria-label={`${card.rank} of ${card.suit}`}
    >
      <span className="absolute left-1.5 top-1 text-base font-bold leading-none">
        {card.rank}
        <br />
        {SUIT_GLYPH[card.suit]}
      </span>
      <span className="absolute inset-0 grid place-items-center text-4xl">{SUIT_GLYPH[card.suit]}</span>
    </div>
  );
}

function Hand({ label, cards, total, hidden }: { label: string; cards: (CardView | null)[]; total: HandTotal; hidden: boolean }) {
  return (
    <div className="flex flex-col items-center gap-2">
      <p className="text-xs font-semibold uppercase tracking-wider text-fg-subtle">
        {label} <span className="ml-1 rounded bg-surface-4 px-1.5 py-0.5 font-mono text-fg">{hidden ? `${total.total}+` : `${total.soft && total.total <= 21 ? "soft " : ""}${total.total}`}</span>
      </p>
      <div className="flex -space-x-8 sm:-space-x-10">
        {cards.map((c, i) => (
          <PlayingCard key={c ? c.index : `hidden-${i}`} card={c} delay={i * 90} />
        ))}
      </div>
    </div>
  );
}

export function BlackjackGame() {
  const { send, busy, history, record, config } = usePlay("blackjack");
  const { me } = useAuth();
  const [amount, setAmount] = useState("1.00");
  const [round, setRound] = useState<RoundDto<BlackjackView> | null>(null);
  const userId = me?.user.id;

  useEffect(() => {
    if (!userId) return;
    let alive = true;
    api<RoundDto<BlackjackView> | null>("/v1/games/blackjack/active")
      .then((r) => {
        if (alive && r) setRound(r);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [userId]);

  const view = round?.state;
  const active = round?.status === "ACTIVE";
  const invalid = betError(amount, config, me?.balance);
  const doubleInvalid = round && me && BigInt(round.betAmount) > BigInt(me.balance) ? "Not enough demo credits to double" : null;

  function apply(r: RoundDto<BlackjackView> | null) {
    if (!r) return;
    setRound(r);
    if (r.status !== "ACTIVE") record(r, r.state.result === "blackjack" ? "BJ" : undefined);
  }
  const start = async () => apply(await send<BlackjackView>("/v1/games/blackjack/start", { amount }));
  const act = async (action: "hit" | "stand" | "double") => apply(await send<BlackjackView>("/v1/games/blackjack/action", { action }));

  return (
    <GameShell
      slug="blackjack"
      history={history}
      disabled={config?.enabled === false}
      controls={
        <>
          <BetInput value={amount} onChange={setAmount} config={config} disabled={busy || active} />
          {active ? (
            <div className="grid grid-cols-2 gap-2">
              <Button size="lg" onClick={() => void act("hit")} disabled={busy} data-testid="hit">
                Hit
              </Button>
              <Button size="lg" variant="secondary" onClick={() => void act("stand")} disabled={busy} data-testid="stand">
                Stand
              </Button>
              <Button
                size="lg"
                variant="secondary"
                className="col-span-2"
                onClick={() => void act("double")}
                disabled={busy || !view?.canDouble || !!doubleInvalid}
                title={view?.canDouble ? (doubleInvalid ?? undefined) : "Double is only allowed on your first two cards"}
                data-testid="double"
              >
                Double down
              </Button>
            </div>
          ) : (
            <PlayButton onClick={start} loading={busy} disabled={!!invalid || config?.enabled === false} data-testid="play">
              Deal
            </PlayButton>
          )}
          <div className="grid grid-cols-2 gap-2">
            <ReadOut label="Stake" value={round ? credits(round.betAmount) : "–"} />
            <ReadOut label="Return" value={round && !active ? credits(round.payout) : "–"} tone="win" />
          </div>
          <p className="text-xs text-fg-subtle">Dealer stands on all 17s. Blackjack pays 3:2. One deck, reshuffled every round.</p>
        </>
      }
      stage={
        <div className="flex w-full flex-col items-center gap-8 rounded-2xl bg-[radial-gradient(ellipse_at_center,rgba(16,185,129,0.12),transparent_70%)] py-4">
          {view ? (
            <>
              <Hand label="Dealer" cards={view.dealer} total={view.dealerTotal} hidden={view.phase === "player"} />
              <div className="h-7 text-center" aria-live="polite">
                {view.result ? (
                  <p className={cx("animate-pop text-lg font-bold", view.result === "lose" ? "text-red-400" : view.result === "push" ? "text-fg" : "text-win")}>
                    {view.result === "lose" && view.playerTotal.total > 21 ? "Bust. Dealer wins." : view.result === "win" && view.dealerTotal.total > 21 ? "Dealer busts. You win." : RESULT_TEXT[view.result]} {round && round.status !== "LOST" ? `+${credits(round.payout)}` : ""}
                  </p>
                ) : (
                  <p className="text-sm text-fg-muted">Hit, stand or double.</p>
                )}
              </div>
              <Hand label="You" cards={view.player} total={view.playerTotal} hidden={false} />
            </>
          ) : (
            <p className="text-sm text-fg-muted">Place a bet and deal to start a hand.</p>
          )}
        </div>
      }
    />
  );
}
