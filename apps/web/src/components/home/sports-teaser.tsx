"use client";

import type { SportEventDto } from "@stakeclone/shared";
import { Skeleton } from "@stakeclone/ui";
import Link from "next/link";
import { useApi } from "@/lib/use-api";
import { EventCard } from "../sports/event-card";

export function SportsTeaser() {
  const { data, loading, error } = useApi<SportEventDto[]>("/v1/sports/events", { pollMs: 30000 });
  const events = (data ?? []).filter((e) => e.status === "SCHEDULED").slice(0, 3);
  return (
    <section aria-labelledby="sports-teaser">
      <div className="mb-4 flex items-end justify-between">
        <div>
          <h2 id="sports-teaser" className="text-xl font-bold">
            Upcoming matches
          </h2>
          <p className="text-xs text-fg-subtle">Fictional leagues with simulated results. Mock data only.</p>
        </div>
        <Link href="/sports" className="text-sm font-semibold text-brand hover:underline">
          Sportsbook
        </Link>
      </div>
      {loading ? (
        <div className="grid gap-3 md:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-40" />
          ))}
        </div>
      ) : error || events.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line p-6 text-center text-sm text-fg-muted">No upcoming matches right now. Check back shortly.</p>
      ) : (
        <div className="grid gap-3 md:grid-cols-3">
          {events.map((e) => (
            <EventCard key={e.id} event={e} />
          ))}
        </div>
      )}
    </section>
  );
}
