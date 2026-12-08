"use client";

import type { RoundStatusName } from "@stakeclone/shared";
import { gameBySlug } from "@stakeclone/shared";
import { Alert, Badge, cx, Skeleton } from "@stakeclone/ui";
import Link from "next/link";
import { useEffect } from "react";
import { credits, fmtDateTime, formatMultiplier, signedCredits } from "@/lib/format";
import { useApi } from "@/lib/use-api";
import { IconBomb, IconGem, IconX } from "../icons";
import { SeedValue } from "../fairness/copy-button";

export interface RoundDetailDto {
  id: string;
  game: string;
  status: RoundStatusName;
  betAmount: string;
  payout: string;
  multiplierBp: number;
  params: Record<string, unknown> | Record<string, unknown>[] | null;
  outcome: Record<string, unknown> | null;
  nonce: number;
  clientSeed: string;
  serverSeedHash: string;
  serverSeed: string | null;
  createdAt: string;
  settledAt: string | null;
}

const VERIFIABLE = new Set(["dice", "limbo", "plinko", "roulette", "slots", "crash"]);
const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
const SUITS = ["♠", "♥", "♦", "♣"];
const card = (i: number) => `${RANKS[i % 13]}${SUITS[Math.floor(i / 13)]}`;

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 py-1.5 text-sm">
      <span className="text-fg-muted">{label}</span>
      <span className="text-right font-mono">{children}</span>
    </div>
  );
}

/** Game-specific summary of what happened, from the stored params and outcome. */
function Outcome({ d }: { d: RoundDetailDto }) {
  const p = (d.params ?? {}) as Record<string, number | string | null>;
  const o = (d.outcome ?? {}) as Record<string, unknown>;
  switch (d.game) {
    case "dice":
      return (
        <>
          <Row label="Roll">{(Number(o.roll) / 100).toFixed(2)}</Row>
          <Row label="Target">
            {p.direction === "over" ? "over" : "under"} {(Number(p.target) / 100).toFixed(2)}
          </Row>
        </>
      );
    case "limbo":
      return (
        <>
          <Row label="Result">{formatMultiplier(Number(o.resultBp))}</Row>
          <Row label="Target">{formatMultiplier(Number(p.targetBp))}</Row>
        </>
      );
    case "plinko":
      return (
        <>
          <Row label="Landed in slot">{String(o.slot)}</Row>
          <Row label="Rows / risk">
            {String(p.rows)} / {String(p.risk)}
          </Row>
        </>
      );
    case "roulette":
      return (
        <>
          <Row label="Winning number">{String(o.number)}</Row>
          <Row label="Bets placed">{Array.isArray(d.params) ? d.params.length : "–"}</Row>
        </>
      );
    case "slots":
      return (
        <>
          <Row label="Reel stops">{(o.stops as number[] | undefined)?.join(" · ") ?? "–"}</Row>
          <Row label="Winning lines">{(o.wins as unknown[] | undefined)?.length ?? 0}</Row>
        </>
      );
    case "crash":
      return (
        <>
          <Row label="Crash point">{o.crashBp ? formatMultiplier(Number(o.crashBp)) : "–"}</Row>
          <Row label="Cashed out at">{o.cashoutBp ? formatMultiplier(Number(o.cashoutBp)) : "–"}</Row>
          <Row label="Auto cash-out">{p.autoCashoutBp ? formatMultiplier(Number(p.autoCashoutBp)) : "Off"}</Row>
        </>
      );
    case "mines": {
      const mines = (o.minePositions as number[] | undefined) ?? [];
      const hit = typeof o.hit === "number" ? o.hit : null;
      return (
        <>
          <Row label="Mines">{String(p.mines)}</Row>
          {mines.length ? (
            <div className="mt-2 grid w-44 grid-cols-5 gap-1" aria-label="Mine layout">
              {Array.from({ length: 25 }, (_, i) => (
                <span key={i} className={cx("grid aspect-square place-items-center rounded", mines.includes(i) ? (hit === i ? "bg-red-600/80" : "bg-red-950/60") : "bg-surface-3")}>
                  {mines.includes(i) ? <IconBomb className="size-3.5 text-red-200" /> : <IconGem className="size-3 text-fg-subtle" />}
                </span>
              ))}
            </div>
          ) : null}
        </>
      );
    }
    case "blackjack": {
      const player = (o.player as number[] | undefined) ?? [];
      const dealer = (o.dealer as number[] | undefined) ?? [];
      return (
        <>
          <Row label="Your hand">{player.map(card).join(" ") || "–"}</Row>
          <Row label="Dealer hand">{dealer.map(card).join(" ") || "–"}</Row>
          <Row label="Result">{String(o.result ?? "–")}</Row>
        </>
      );
    }
    default:
      return null;
  }
}

const EDGE_GAMES = new Set(["dice", "limbo", "plinko", "crash"]);

function verifyHref(d: RoundDetailDto): string | null {
  if (!d.serverSeed || !VERIFIABLE.has(d.game)) return null;
  const q = new URLSearchParams({ game: d.game, serverSeed: d.serverSeed, clientSeed: d.clientSeed, nonce: String(d.nonce) });
  const p = (d.params ?? {}) as Record<string, unknown>;
  for (const k of ["target", "direction", "targetBp", "rows", "risk"]) if (p[k] !== undefined && p[k] !== null) q.set(k, String(p[k]));
  // Rounds from before the edge was recorded were played at 1%.
  if (EDGE_GAMES.has(d.game)) q.set("edgeBp", String(typeof p.edgeBp === "number" ? p.edgeBp : 100));
  return `/fairness?${q.toString()}`;
}

export function RoundDetail({ id, onClose }: { id: string; onClose: () => void }) {
  const { data: d, error } = useApi<RoundDetailDto>(`/v1/games/rounds/${id}`);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const href = d ? verifyHref(d) : null;
  // betAmount already includes any extra stake (e.g. a blackjack double).
  const stake = d ? BigInt(d.betAmount) : 0n;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button type="button" aria-label="Close round details" className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <aside role="dialog" aria-modal="true" aria-label="Round details" className="animate-rise relative flex h-full w-full max-w-md flex-col overflow-y-auto border-l border-line bg-surface-2 p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold">{d ? `${gameBySlug(d.game)?.name ?? d.game} round` : "Round"}</h2>
          <button type="button" onClick={onClose} className="rounded-md p-1 text-fg-muted hover:bg-surface-4 hover:text-fg" aria-label="Close">
            <IconX className="size-5" />
          </button>
        </div>
        {error ? (
          <Alert tone="danger">{error.message}</Alert>
        ) : !d ? (
          <div className="flex flex-col gap-3">
            <Skeleton className="h-24" />
            <Skeleton className="h-40" />
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            <div className="rounded-xl bg-surface-1 p-4 ring-1 ring-line">
              <div className="mb-2 flex items-center justify-between">
                <Badge tone={d.status === "WON" ? "brand" : d.status === "LOST" ? "danger" : "neutral"}>{d.status}</Badge>
                <span className="text-xs text-fg-subtle">{fmtDateTime(d.settledAt ?? d.createdAt)}</span>
              </div>
              <Row label="Stake">{credits(stake)}</Row>
              <Row label="Multiplier">{formatMultiplier(d.multiplierBp)}</Row>
              <Row label="Payout">{credits(d.payout)}</Row>
              <Row label="Profit">
                <span className={BigInt(d.payout) - stake >= 0n ? "text-win" : "text-red-300"}>{signedCredits(BigInt(d.payout) - stake)}</span>
              </Row>
            </div>
            <div className="rounded-xl bg-surface-1 p-4 ring-1 ring-line">
              <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-fg-subtle">Outcome</p>
              {d.status === "ACTIVE" ? <p className="text-sm text-fg-muted">This round is still in progress.</p> : <Outcome d={d} />}
            </div>
            <div className="flex flex-col gap-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-fg-subtle">Fairness</p>
              <Row label="Nonce">{d.nonce}</Row>
              <SeedValue label="Client seed" value={d.clientSeed} />
              <SeedValue label="Server seed hash" value={d.serverSeedHash} />
              {d.serverSeed ? (
                <SeedValue label="Server seed (revealed)" value={d.serverSeed} />
              ) : (
                <p className="text-sm text-fg-muted">
                  The server seed is revealed once you{" "}
                  <Link href="/account/fairness" className="text-brand hover:underline">
                    rotate your seed pair
                  </Link>
                  .
                </p>
              )}
              {href ? (
                <Link href={href} className="rounded-lg bg-brand px-4 py-2 text-center text-sm font-semibold text-brand-ink hover:bg-brand-hover" data-testid="verify-round">
                  Verify this round
                </Link>
              ) : null}
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
