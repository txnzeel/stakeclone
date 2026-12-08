"use client";

import { formatOdds, type MarketDto, type SportEventDto } from "@stakeclone/shared";
import { Badge, cx } from "@stakeclone/ui";
import { fmtDay, fmtTime } from "@/lib/format";
import { useBetSlip } from "@/providers/betslip";

export function OddsButton({ event, market, selectionIndex }: { event: SportEventDto; market: MarketDto; selectionIndex: number }) {
  const slip = useBetSlip();
  const s = market.selections[selectionIndex]!;
  const picked = slip.has(s.id);
  const closed = market.suspended || s.status !== "OPEN";
  return (
    <button
      type="button"
      disabled={closed}
      aria-pressed={picked}
      onClick={() =>
        slip.toggle({
          selectionId: s.id,
          eventId: event.id,
          eventName: `${event.homeTeam} vs ${event.awayTeam}`,
          marketName: market.name,
          selectionName: s.name,
          oddsMilli: s.oddsMilli,
        })
      }
      className={cx(
        "flex min-w-0 flex-1 items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm ring-1 transition",
        picked ? "bg-brand text-brand-ink ring-brand" : "bg-surface-3 ring-line hover:bg-surface-4 hover:ring-line-strong",
        closed && "cursor-not-allowed opacity-50",
        s.status === "WON" && "ring-win",
      )}
    >
      <span className={cx("truncate text-xs", picked ? "text-brand-ink" : "text-fg-muted")}>{s.name}</span>
      <span className="font-mono font-semibold">{closed && market.suspended ? "–" : formatOdds(s.oddsMilli)}</span>
    </button>
  );
}

export function StatusBadge({ event }: { event: SportEventDto }) {
  if (event.status === "LIVE")
    return (
      <Badge tone="danger" className="animate-pulse">
        ● Live
      </Badge>
    );
  if (event.status === "FINISHED") return <Badge>Full time</Badge>;
  if (event.status === "CANCELLED") return <Badge tone="warning">Cancelled</Badge>;
  return (
    <span className="text-xs text-fg-subtle">
      {fmtDay(event.startsAt)} · {fmtTime(event.startsAt)}
    </span>
  );
}

/** Compact event row with its main market. */
export function EventCard({ event, showAllMarkets = false }: { event: SportEventDto; showAllMarkets?: boolean }) {
  const markets = showAllMarkets ? event.markets : event.markets.slice(0, 1);
  const showScore = event.status === "LIVE" || event.status === "FINISHED";
  return (
    <article className="rounded-xl border border-line bg-surface-2 p-4" data-testid="sport-event">
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="truncate text-xs text-fg-subtle">
          {event.sport.name} · {event.competition.name}
        </p>
        <div className="flex shrink-0 items-center gap-2">
          {event.isMock ? <Badge tone="info">Mock</Badge> : null}
          <StatusBadge event={event} />
        </div>
      </div>
      <div className="mb-3 flex flex-col gap-1">
        {[
          [event.homeTeam, event.homeScore],
          [event.awayTeam, event.awayScore],
        ].map(([team, score]) => (
          <div key={String(team)} className="flex items-center justify-between">
            <span className="truncate font-semibold">{team}</span>
            {showScore ? <span className="font-mono text-lg font-bold tabular-nums">{score ?? 0}</span> : null}
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-3">
        {markets.map((m) => (
          <div key={m.id}>
            {showAllMarkets ? <p className="mb-1.5 text-xs font-medium text-fg-muted">{m.name}</p> : null}
            <div className="flex gap-2">
              {m.selections.map((_, idx) => (
                <OddsButton key={m.selections[idx]!.id} event={event} market={m} selectionIndex={idx} />
              ))}
            </div>
          </div>
        ))}
      </div>
      {event.status === "LIVE" ? <p className="mt-2 text-[11px] text-fg-subtle">Betting closes when an event goes live.</p> : null}
    </article>
  );
}
