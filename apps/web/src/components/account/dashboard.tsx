"use client";

import { gameBySlug, SLUG_BY_GAME_TYPE, type StatsDto } from "@stakeclone/shared";
import { Alert, Card, CardHeader, EmptyState, PageHeader, Progress, Skeleton, Stat } from "@stakeclone/ui";
import Link from "next/link";
import { credits, fmtDateTime, formatMultiplier, signedCredits } from "@/lib/format";
import { useApi } from "@/lib/use-api";
import { useAuth } from "@/providers/auth";
import { IconCrown } from "../icons";

export function AccountDashboard() {
  const { me } = useAuth();
  const stats = useApi<StatsDto>("/v1/account/stats");
  if (!me) return null;
  const s = stats.data;
  return (
    <>
      <PageHeader title="Dashboard" description={`Member since ${fmtDateTime(me.user.createdAt)}`} />
      <Card className="mb-6 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm text-fg-muted">Signed in as</p>
            <p className="text-xl font-bold">{me.user.username}</p>
            <p className="text-xs text-fg-subtle">{me.user.email}</p>
          </div>
          <div className="min-w-64 flex-1 sm:max-w-sm">
            <div className="mb-1 flex justify-between text-xs">
              <span className="flex items-center gap-1 font-semibold text-gold">
                <IconCrown className="size-3.5" /> {me.vip.name}
              </span>
              <span className="text-fg-subtle">{me.vip.nextName ? `${(me.vip.progressBp / 100).toFixed(1)}% to ${me.vip.nextName}` : "Top tier"}</span>
            </div>
            <Progress value={me.vip.progressBp / 100} label="VIP progress" />
          </div>
        </div>
      </Card>
      {stats.error ? (
        <Alert tone="danger">{stats.error.message}</Alert>
      ) : !s ? (
        <div className="grid gap-4 sm:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-20" />)}</div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Balance" value={credits(me.balance)} />
            <Stat label="Total wagered" value={credits(s.totalWagered)} hint={`${s.betsCount} bets`} />
            <Stat label="Net result" value={signedCredits(s.netProfit)} hint={`${s.winsCount} wins`} />
            <Stat label="Best multiplier" value={s.highestMultiplierBp ? formatMultiplier(s.highestMultiplierBp) : "–"} hint={`Biggest win ${credits(s.biggestWin)}`} />
          </div>
          <Card className="mt-6">
            <CardHeader title="By game" />
            {s.byGame.length === 0 ? (
              <div className="p-4">
                <EmptyState title="No rounds played yet" action={<Link href="/casino" className="text-sm font-semibold text-brand hover:underline">Open the casino</Link>} />
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead className="text-left text-xs uppercase tracking-wide text-fg-subtle">
                  <tr>
                    <th className="px-5 py-2 font-medium">Game</th>
                    <th className="px-3 py-2 text-right font-medium">Rounds</th>
                    <th className="px-3 py-2 text-right font-medium">Wagered</th>
                    <th className="px-5 py-2 text-right font-medium">Net</th>
                  </tr>
                </thead>
                <tbody>
                  {s.byGame.map((g) => {
                    const slug = (SLUG_BY_GAME_TYPE as Record<string, string>)[g.game] ?? g.game;
                    return (
                      <tr key={g.game} className="border-t border-line/60">
                        <td className="px-5 py-2.5">{gameBySlug(slug)?.name ?? slug}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums">{g.rounds}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums">{credits(g.wagered)}</td>
                        <td className="px-5 py-2.5 text-right tabular-nums">{signedCredits((BigInt(g.payout) - BigInt(g.wagered)).toString())}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </Card>
        </>
      )}
    </>
  );
}
