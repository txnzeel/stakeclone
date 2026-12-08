"use client";

import type { LeaderboardEntryDto } from "@stakeclone/shared";
import { Card, CardHeader, EmptyState, Skeleton } from "@stakeclone/ui";
import Link from "next/link";
import { credits } from "@/lib/format";
import { useApi } from "@/lib/use-api";
import { isReady } from "../shell/nav";

export function HomeLeaderboard() {
  const { data, loading } = useApi<LeaderboardEntryDto[]>("/v1/leaderboard?metric=wagered&period=week");
  return (
    <Card>
      <CardHeader
        title="Top players this week"
        description="By demo credits wagered."
        action={
          isReady("/leaderboard") ? (
            <Link href="/leaderboard" className="text-sm font-semibold text-brand hover:underline">
              Full board
            </Link>
          ) : undefined
        }
      />
      {loading ? (
        <div className="flex flex-col gap-2 p-4">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-8" />
          ))}
        </div>
      ) : !data?.length ? (
        <div className="p-4">
          <EmptyState title="The board is empty">Play a round to claim the top spot.</EmptyState>
        </div>
      ) : (
        <ol className="divide-y divide-line/60">
          {data.slice(0, 8).map((r) => (
            <li key={r.username} className="flex items-center gap-3 px-5 py-2.5 text-sm">
              <span className="w-6 text-right font-mono text-fg-subtle">{r.rank}</span>
              <span className="min-w-0 flex-1 truncate font-medium">{r.username}</span>
              <span className="text-xs text-fg-subtle">{r.vipName}</span>
              <span className="font-semibold tabular-nums">{credits(r.value, true)}</span>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}
