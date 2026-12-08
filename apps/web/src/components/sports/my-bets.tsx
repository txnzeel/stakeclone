"use client";

import { formatOdds, type SportsBetDto } from "@stakeclone/shared";
import { Alert, Badge, Card, EmptyState, PageHeader, Segmented, Skeleton } from "@stakeclone/ui";
import Link from "next/link";
import { useState } from "react";
import { credits, fmtDateTime } from "@/lib/format";
import { useApi } from "@/lib/use-api";

const TONE = { OPEN: "info", WON: "brand", LOST: "neutral", VOID: "warning" } as const;

export function MyBets() {
  const [status, setStatus] = useState<"OPEN" | "SETTLED">("OPEN");
  const { data, loading, error } = useApi<SportsBetDto[]>(`/v1/sports/bets?status=${status}`, { pollMs: 20000 });
  return (
    <>
      <PageHeader title="My bets" description="Your sportsbook bets. Open bets settle automatically when their events finish." />
      <Segmented
        label="Bet status"
        className="mb-6 max-w-xs"
        value={status}
        onChange={setStatus}
        options={[
          { value: "OPEN", label: "Open" },
          { value: "SETTLED", label: "Settled" },
        ]}
      />
      {error ? (
        <Alert tone="danger">{error.message}</Alert>
      ) : loading ? (
        <div className="flex flex-col gap-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-32" />)}</div>
      ) : !data?.length ? (
        <EmptyState title={status === "OPEN" ? "No open bets" : "No settled bets yet"} action={<Link href="/sports" className="text-sm font-semibold text-brand hover:underline">Browse events</Link>} />
      ) : (
        <div className="flex flex-col gap-3">
          {data.map((b) => (
            <Card key={b.id} className="p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Badge tone={TONE[b.status]}>{b.status}</Badge>
                  <span className="text-sm font-semibold">{b.legs.length > 1 ? `Multi · ${b.legs.length} legs` : "Single"}</span>
                </div>
                <span className="text-xs text-fg-subtle">{fmtDateTime(b.createdAt)}</span>
              </div>
              <ul className="mb-3 flex flex-col gap-1.5">
                {b.legs.map((l) => (
                  <li key={l.id} className="flex items-center justify-between gap-2 text-sm">
                    <span className="min-w-0 truncate">
                      <span className="font-medium">{l.selectionName}</span>
                      <span className="text-fg-subtle"> · {l.marketName} · {l.eventName}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2">
                      <span className="font-mono">{formatOdds(l.oddsMilli)}</span>
                      <Badge tone={TONE[l.status]}>{l.status}</Badge>
                    </span>
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap gap-x-6 gap-y-1 border-t border-line pt-3 text-sm">
                <span className="text-fg-muted">Stake <b className="text-fg tabular-nums">{credits(b.stake)}</b></span>
                <span className="text-fg-muted">Odds <b className="font-mono text-fg">{formatOdds(b.totalOddsMilli)}</b></span>
                <span className="text-fg-muted">
                  {b.status === "OPEN" ? "Potential" : "Returned"} <b className="text-win tabular-nums">{credits(b.status === "OPEN" ? b.potentialPayout : b.payout)}</b>
                </span>
              </div>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
