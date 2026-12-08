"use client";

import { gameBySlug, type RoundSummaryDto } from "@stakeclone/shared";
import { Card, CardHeader, cx, EmptyState, Skeleton } from "@stakeclone/ui";
import { credits, formatMultiplier } from "@/lib/format";
import { useApi } from "@/lib/use-api";

/** Live feed of the latest settled casino rounds across all players. */
export function RecentRounds() {
  const { data, loading, error } = useApi<RoundSummaryDto[]>("/v1/games/recent", { pollMs: 5000 });
  return (
    <Card>
      <CardHeader title="Latest bets" description="Settled rounds across Verdant, updated live." />
      {loading ? (
        <div className="flex flex-col gap-2 p-4">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-8" />
          ))}
        </div>
      ) : error ? (
        <p className="p-5 text-sm text-fg-muted">The live feed is unavailable right now.</p>
      ) : !data?.length ? (
        <div className="p-4">
          <EmptyState title="No rounds yet">Be the first to play a round today.</EmptyState>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase tracking-wide text-fg-subtle">
              <tr>
                <th className="px-5 py-2 font-medium">Game</th>
                <th className="px-3 py-2 font-medium">Player</th>
                <th className="px-3 py-2 text-right font-medium">Bet</th>
                <th className="px-3 py-2 text-right font-medium">Multiplier</th>
                <th className="px-5 py-2 text-right font-medium">Payout</th>
              </tr>
            </thead>
            <tbody>
              {data.slice(0, 10).map((r) => {
                const won = BigInt(r.payout) > BigInt(r.betAmount);
                return (
                  <tr key={r.id} className="border-t border-line/60">
                    <td className="px-5 py-2.5 font-medium">{gameBySlug(r.game)?.name ?? r.game}</td>
                    <td className="max-w-32 truncate px-3 py-2.5 text-fg-muted">{r.username}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{credits(r.betAmount)}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-fg-muted">{formatMultiplier(r.multiplierBp)}</td>
                    <td className={cx("px-5 py-2.5 text-right font-semibold tabular-nums", won ? "text-win" : "text-fg-subtle")}>{won ? `+${credits(r.payout)}` : credits(r.payout)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
