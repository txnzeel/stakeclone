"use client";

import { GAMES, gameBySlug, type Page, type RoundSummaryDto } from "@stakeclone/shared";
import { Alert, Badge, Button, Card, cx, EmptyState, PageHeader, Select, Skeleton } from "@stakeclone/ui";
import Link from "next/link";
import { useCallback, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { credits, fmtDateTime, formatMultiplier, signedCredits } from "@/lib/format";
import { useApi } from "@/lib/use-api";
import { GAME_ICONS, IconHistory } from "../icons";
import { RoundDetail } from "./round-detail";

const PAGE = 25;

export function GameHistory() {
  const [game, setGame] = useState("");
  const first = useApi<Page<RoundSummaryDto>>(`/v1/games/history?limit=${PAGE}${game ? `&game=${game}` : ""}`);
  // Extra pages loaded with "Load more", keyed by the filter they belong to.
  const [more, setMore] = useState<{ game: string; items: RoundSummaryDto[]; cursor: string | null } | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const close = useCallback(() => setOpen(null), []);

  const extra = more?.game === game ? more : null;
  const items = [...(first.data?.items ?? []), ...(extra?.items ?? [])];
  const cursor = extra ? extra.cursor : (first.data?.nextCursor ?? null);

  async function loadMore() {
    if (!cursor) return;
    setLoadingMore(true);
    setMoreError(null);
    try {
      const p = await api<Page<RoundSummaryDto>>(`/v1/games/history?limit=${PAGE}&cursor=${cursor}${game ? `&game=${game}` : ""}`);
      setMore({ game, items: [...(extra?.items ?? []), ...p.items], cursor: p.nextCursor });
    } catch (err) {
      setMoreError(errorMessage(err));
    } finally {
      setLoadingMore(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Game history"
        description="Every casino round you've played. Open a round to see its outcome and seeds."
        action={
          <div className="w-44">
          <Select aria-label="Filter by game" value={game} onChange={(e) => setGame(e.target.value)}>
            <option value="">All games</option>
            {GAMES.map((g) => (
              <option key={g.slug} value={g.slug}>
                {g.name}
              </option>
            ))}
          </Select>
          </div>
        }
      />
      <Card className="overflow-hidden">
        {first.error ? (
          <div className="p-4">
            <Alert tone="danger">{first.error.message}</Alert>
          </div>
        ) : first.loading ? (
          <div className="flex flex-col gap-2 p-4">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-10" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<IconHistory className="size-8" />}
              title={game ? `No ${gameBySlug(game)?.name ?? game} rounds yet` : "No rounds yet"}
              action={
                <Link href={game ? `/casino/${game}` : "/casino"} className="text-sm font-semibold text-brand hover:underline">
                  {game ? "Play now" : "Open the casino"}
                </Link>
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead className="border-b border-line text-left text-xs uppercase tracking-wide text-fg-subtle">
                <tr>
                  <th className="px-5 py-3 font-medium">Game</th>
                  <th className="px-3 py-3 font-medium">Time</th>
                  <th className="px-3 py-3 text-right font-medium">Stake</th>
                  <th className="px-3 py-3 text-right font-medium">Multiplier</th>
                  <th className="px-5 py-3 text-right font-medium">Profit</th>
                </tr>
              </thead>
              <tbody>
                {items.map((r) => {
                  const g = gameBySlug(r.game);
                  const Icon = GAME_ICONS[r.game as keyof typeof GAME_ICONS];
                  const profit = BigInt(r.payout) - BigInt(r.betAmount);
                  return (
                    <tr key={r.id} className="cursor-pointer border-b border-line/60 last:border-0 hover:bg-surface-3/60" onClick={() => setOpen(r.id)}>
                      <td className="px-5 py-2.5">
                        <button type="button" className="flex items-center gap-2 font-semibold hover:text-brand" onClick={() => setOpen(r.id)} data-testid="history-row">
                          {Icon ? <Icon className="size-4 text-fg-muted" /> : null}
                          {g?.name ?? r.game}
                        </button>
                      </td>
                      <td className="px-3 py-2.5 text-fg-muted">{fmtDateTime(r.createdAt)}</td>
                      <td className="px-3 py-2.5 text-right font-mono">{credits(r.betAmount)}</td>
                      <td className="px-3 py-2.5 text-right font-mono">{r.status === "ACTIVE" ? <Badge tone="info">In play</Badge> : formatMultiplier(r.multiplierBp)}</td>
                      <td className={cx("px-5 py-2.5 text-right font-mono", r.status === "ACTIVE" ? "text-fg-subtle" : profit >= 0n ? "text-win" : "text-red-300")}>
                        {r.status === "ACTIVE" ? "–" : signedCredits(profit)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {moreError ? <Alert tone="danger" className="mt-3">{moreError}</Alert> : null}
      {cursor ? (
        <div className="mt-4 flex justify-center">
          <Button variant="secondary" onClick={() => void loadMore()} loading={loadingMore}>
            Load more
          </Button>
        </div>
      ) : null}
      {open ? <RoundDetail id={open} onClose={close} /> : null}
    </>
  );
}
