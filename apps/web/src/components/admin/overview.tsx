"use client";

import { Alert, Card, CardHeader, cx, PageHeader, Skeleton, Stat } from "@stakeclone/ui";
import Link from "next/link";
import { credits, pct, signedCredits } from "@/lib/format";
import { useApi } from "@/lib/use-api";
import { td, th } from "./common";

interface Overview {
  users: number;
  active24h: number;
  signups7d: number;
  usersByStatus: Partial<Record<"ACTIVE" | "SUSPENDED" | "SELF_EXCLUDED" | "CLOSED", number>>;
  casino24h: { rounds: number; wagered: string; payout: string; houseNet: string };
  sports24h: { bets: number; staked: string; open: number };
  byGame7d: { slug: string; name: string; rounds: number; wagered: string; payout: string; rtpBp: number | null }[];
  signupsByDay: { day: string; count: number }[];
}

/** Last seven calendar days (UTC), oldest first, so empty days still show as zero. */
function lastWeek(rows: { day: string; count: number }[], today: string) {
  const end = new Date(`${today}T00:00:00Z`).getTime();
  return Array.from({ length: 7 }, (_, i) => {
    const day = new Date(end - (6 - i) * 86_400_000).toISOString().slice(0, 10);
    return { day, count: rows.find((r) => r.day === day)?.count ?? 0 };
  });
}

export function AdminOverview() {
  const { data: o, error } = useApi<Overview>("/v1/admin/overview", { pollMs: 60_000 });
  if (error) return <Alert tone="danger">{error.message}</Alert>;
  if (!o)
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} className="h-24" />
        ))}
      </div>
    );

  const days = lastWeek(o.signupsByDay, o.signupsByDay.at(-1)?.day ?? new Date().toISOString().slice(0, 10));
  const peak = Math.max(1, ...days.map((d) => d.count));
  return (
    <>
      <PageHeader title="Overview" description="Demo platform activity. All amounts are play-money demo credits." />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Players" value={o.users.toLocaleString()} hint={`${o.signups7d} new this week`} />
        <Stat label="Active (24h)" value={o.active24h.toLocaleString()} hint="Signed in during the last day" />
        <Stat label="Casino rounds (24h)" value={o.casino24h.rounds.toLocaleString()} hint={`${credits(o.casino24h.wagered)} wagered`} />
        <Stat label="House net (24h)" value={signedCredits(o.casino24h.houseNet)} hint={`${credits(o.casino24h.payout)} paid out`} />
        <Stat label="Sports bets (24h)" value={o.sports24h.bets.toLocaleString()} hint={`${credits(o.sports24h.staked)} staked`} />
        <Stat label="Open sports bets" value={o.sports24h.open.toLocaleString()} hint={<Link href="/admin/sports" className="text-brand hover:underline">Manage events</Link>} />
        <Stat label="Suspended" value={(o.usersByStatus.SUSPENDED ?? 0).toLocaleString()} hint={<Link href="/admin/users?status=SUSPENDED" className="text-brand hover:underline">View</Link>} />
        <Stat label="Self-excluded" value={(o.usersByStatus.SELF_EXCLUDED ?? 0).toLocaleString()} hint="Staff can't lift these" />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-[2fr_1fr]">
        <Card className="overflow-hidden">
          <CardHeader title="Games, last 7 days" description="Observed return to player against each game's design RTP." />
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] text-sm">
              <thead className="border-b border-line">
                <tr>
                  <th className={th}>Game</th>
                  <th className={cx(th, "text-right")}>Rounds</th>
                  <th className={cx(th, "text-right")}>Wagered</th>
                  <th className={cx(th, "text-right")}>Paid out</th>
                  <th className={cx(th, "text-right")}>Observed RTP</th>
                </tr>
              </thead>
              <tbody>
                {o.byGame7d.map((g) => (
                  <tr key={g.slug} className="border-b border-line/60 last:border-0">
                    <td className={cx(td, "font-semibold")}>{g.name}</td>
                    <td className={cx(td, "text-right font-mono")}>{g.rounds.toLocaleString()}</td>
                    <td className={cx(td, "text-right font-mono")}>{credits(g.wagered)}</td>
                    <td className={cx(td, "text-right font-mono")}>{credits(g.payout)}</td>
                    <td className={cx(td, "text-right font-mono")}>{g.rtpBp === null ? "–" : pct(g.rtpBp)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="border-t border-line px-5 py-2 text-xs text-fg-subtle">Small samples swing widely; RTP converges only over many rounds.</p>
        </Card>
        <Card>
          <CardHeader title="Sign-ups, last 7 days" />
          <div className="flex h-44 items-end gap-2 px-5 pb-2" role="img" aria-label={`Sign-ups per day: ${days.map((d) => `${d.day} ${d.count}`).join(", ")}`}>
            {days.map((d) => (
              <div key={d.day} className="flex flex-1 flex-col items-center justify-end gap-1">
                <span className="text-xs font-semibold tabular-nums">{d.count}</span>
                <div className="w-full rounded-t bg-brand/70" style={{ height: `${Math.max(2, (d.count / peak) * 120)}px` }} />
              </div>
            ))}
          </div>
          <div className="flex gap-2 px-5 pb-4">
            {days.map((d) => (
              <span key={d.day} className="flex-1 text-center text-[10px] text-fg-subtle">
                {new Date(`${d.day}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" })}
              </span>
            ))}
          </div>
        </Card>
      </div>
    </>
  );
}
