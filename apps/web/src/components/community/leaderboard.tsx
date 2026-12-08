"use client";

import type { LeaderboardEntryDto } from "@stakeclone/shared";
import { Alert, Badge, Card, cx, EmptyState, PageHeader, Segmented, Skeleton } from "@stakeclone/ui";
import { useState } from "react";
import { credits, formatMultiplier, signedCredits } from "@/lib/format";
import { useApi } from "@/lib/use-api";
import { useAuth } from "@/providers/auth";
import { IconTrophy } from "../icons";

type Metric = "wagered" | "profit" | "multiplier";
type Period = "week" | "all";

const METRICS = [
  { value: "wagered", label: "Most wagered" },
  { value: "profit", label: "Top profit" },
  { value: "multiplier", label: "Best multiplier" },
] as const;
const PERIODS = [
  { value: "week", label: "Last 7 days" },
  { value: "all", label: "All time" },
] as const;

const MEDAL = ["text-gold", "text-zinc-300", "text-amber-600"];

export function Leaderboard() {
  const { me } = useAuth();
  const [metric, setMetric] = useState<Metric>("wagered");
  const [period, setPeriod] = useState<Period>("week");
  const { data, error, loading } = useApi<LeaderboardEntryDto[]>(`/v1/leaderboard?metric=${metric}&period=${period}`, { pollMs: 30_000 });

  const show = (v: string) => (metric === "multiplier" ? formatMultiplier(Number(v)) : metric === "profit" ? signedCredits(v) : credits(v));

  return (
    <>
      <PageHeader title="Leaderboard" description="Top 25 players by demo play. Only usernames are shown. Updated every 30 seconds." />
      <div className="mb-4 flex flex-wrap gap-3">
        <Segmented label="Ranking" value={metric} options={METRICS} onChange={setMetric} className="min-w-80" />
        <Segmented label="Period" value={period} options={PERIODS} onChange={setPeriod} className="min-w-56" />
      </div>
      <Card className="overflow-hidden">
        {error ? (
          <div className="p-4">
            <Alert tone="danger">{error.message}</Alert>
          </div>
        ) : loading ? (
          <div className="flex flex-col gap-2 p-4">
            {Array.from({ length: 8 }, (_, i) => (
              <Skeleton key={i} className="h-9" />
            ))}
          </div>
        ) : !data?.length ? (
          <div className="p-6">
            <EmptyState icon={<IconTrophy className="size-8" />} title="No rankings yet">
              Play a few rounds and the board will fill up.
            </EmptyState>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead className="border-b border-line text-left text-xs uppercase tracking-wide text-fg-subtle">
              <tr>
                <th className="w-16 px-5 py-3 font-medium">Rank</th>
                <th className="px-3 py-3 font-medium">Player</th>
                <th className="hidden px-3 py-3 font-medium sm:table-cell">Tier</th>
                <th className="px-5 py-3 text-right font-medium">{METRICS.find((m) => m.value === metric)!.label}</th>
              </tr>
            </thead>
            <tbody>
              {data.map((r) => {
                const mine = r.username === me?.user.username;
                return (
                  <tr key={r.username} className={cx("border-b border-line/60 last:border-0", mine && "bg-brand/10")}>
                    <td className="px-5 py-2.5">
                      {r.rank <= 3 ? <IconTrophy className={cx("size-5", MEDAL[r.rank - 1])} aria-label={`Rank ${r.rank}`} /> : <span className="font-mono text-fg-muted">{r.rank}</span>}
                    </td>
                    <td className="px-3 py-2.5 font-semibold">
                      {r.username} {mine ? <Badge tone="brand">You</Badge> : null}
                    </td>
                    <td className="hidden px-3 py-2.5 text-fg-muted sm:table-cell">{r.vipName}</td>
                    <td className={cx("px-5 py-2.5 text-right font-mono tabular-nums", metric === "profit" && (BigInt(r.value) >= 0n ? "text-win" : "text-red-300"))}>{show(r.value)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Card>
    </>
  );
}
