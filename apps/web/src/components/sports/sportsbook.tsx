"use client";

import type { SportDto, SportEventDto } from "@stakeclone/shared";
import { Alert, Badge, cx, EmptyState, PageHeader, Skeleton } from "@stakeclone/ui";
import { useState } from "react";
import { useApi } from "@/lib/use-api";
import { EventCard } from "./event-card";

export function Sportsbook() {
  const sports = useApi<SportDto[]>("/v1/sports");
  const [sport, setSport] = useState<string>("");
  const events = useApi<SportEventDto[]>(`/v1/sports/events${sport ? `?sport=${sport}` : ""}`, { pollMs: 20000 });
  const live = (events.data ?? []).filter((e) => e.status === "LIVE");
  const upcoming = (events.data ?? []).filter((e) => e.status === "SCHEDULED");

  return (
    <>
      <PageHeader
        title="Sportsbook"
        description="Fictional leagues, mock odds and simulated results. Bets use play-money demo credits only."
        action={<Badge tone="info">Mock data</Badge>}
      />
      <div className="scrollbar-thin mb-6 flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Sports">
        {[{ slug: "", name: "All sports", eventCount: sports.data?.reduce((n, s) => n + s.eventCount, 0) ?? 0 }, ...(sports.data ?? [])].map((s) => (
          <button
            key={s.slug}
            type="button"
            role="tab"
            aria-selected={sport === s.slug}
            onClick={() => setSport(s.slug)}
            className={cx(
              "flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold ring-1 transition",
              sport === s.slug ? "bg-brand text-brand-ink ring-brand" : "bg-surface-2 text-fg-muted ring-line hover:text-fg",
            )}
          >
            {s.name}
            <span className="text-xs opacity-70">{s.eventCount}</span>
          </button>
        ))}
      </div>
      {events.error ? (
        <Alert tone="danger">{events.error.message}</Alert>
      ) : events.loading ? (
        <div className="grid gap-3 md:grid-cols-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-52" />)}</div>
      ) : (
        <div className="flex flex-col gap-8">
          {live.length > 0 ? (
            <section>
              <h2 className="mb-3 text-lg font-bold">Live now</h2>
              <div className="grid gap-3 md:grid-cols-2">{live.map((e) => <EventCard key={e.id} event={e} />)}</div>
            </section>
          ) : null}
          <section>
            <h2 className="mb-3 text-lg font-bold">Upcoming</h2>
            {upcoming.length === 0 ? (
              <EmptyState title="No upcoming events">New fixtures are generated automatically. Check back in a minute.</EmptyState>
            ) : (
              <div className="grid gap-3 md:grid-cols-2">{upcoming.map((e) => <EventCard key={e.id} event={e} showAllMarkets />)}</div>
            )}
          </section>
        </div>
      )}
    </>
  );
}
