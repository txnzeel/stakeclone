"use client";

import type { Paged, SportEventDto } from "@stakeclone/shared";
import { Alert, Badge, Button, Card, cx, EmptyState, Input, PageHeader, Segmented, Skeleton } from "@stakeclone/ui";
import { useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { fmtDateTime } from "@/lib/format";
import { useApi } from "@/lib/use-api";
import { useToast } from "@/providers/toast";
import { ConfirmButton, Pager } from "./common";

type Status = SportEventDto["status"];
const STATUS_OPTIONS = [
  { value: "LIVE", label: "Live" },
  { value: "SCHEDULED", label: "Upcoming" },
  { value: "FINISHED", label: "Finished" },
  { value: "CANCELLED", label: "Cancelled" },
] as const;
const TONE = { LIVE: "danger", SCHEDULED: "info", FINISHED: "neutral", CANCELLED: "warning" } as const;
const SCORE = /^\d{1,3}$/;

function EventRow({ e, onDone }: { e: SportEventDto; onDone: () => void }) {
  const toast = useToast();
  const [home, setHome] = useState("");
  const [away, setAway] = useState("");
  const [busy, setBusy] = useState<"settle" | "cancel" | null>(null);
  const open = e.status === "SCHEDULED" || e.status === "LIVE";
  const scoresValid = SCORE.test(home) && SCORE.test(away) && Number(home) <= 200 && Number(away) <= 200;

  async function act(kind: "settle" | "cancel") {
    setBusy(kind);
    try {
      await api(`/v1/admin/sports/events/${e.id}/${kind}`, { method: "POST", body: kind === "settle" ? { homeScore: Number(home), awayScore: Number(away) } : {} });
      toast({
        tone: "success",
        title: kind === "settle" ? `Settled ${e.homeTeam} ${home}–${away} ${e.awayTeam}` : `Cancelled ${e.homeTeam} v ${e.awayTeam}`,
        body: kind === "settle" ? "Open bets on this event have been resolved." : "Stakes on this event have been refunded or voided.",
      });
      onDone();
    } catch (err) {
      toast({ tone: "error", title: "Action failed", body: errorMessage(err) });
    } finally {
      setBusy(null);
    }
  }

  return (
    <li className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
      <div className="min-w-56">
        <p className="flex items-center gap-2 font-semibold">
          {e.homeTeam} <span className="text-fg-subtle">v</span> {e.awayTeam}
          <Badge tone={TONE[e.status]}>{e.status.toLowerCase()}</Badge>
        </p>
        <p className="text-xs text-fg-subtle">
          {e.sport.name} · {e.competition.name} · {fmtDateTime(e.startsAt)}
          {e.homeScore !== null ? ` · ${e.status === "LIVE" ? "score" : "final"} ${e.homeScore}–${e.awayScore}` : ""}
        </p>
      </div>
      {open ? (
        <div className="flex flex-wrap items-center gap-2">
          <div className="w-16">
            <Input aria-label={`${e.homeTeam} score`} value={home} onChange={(x) => setHome(x.target.value.replace(/\D/g, ""))} placeholder="Home" inputMode="numeric" className="text-center" />
          </div>
          <span className="text-fg-subtle">–</span>
          <div className="w-16">
            <Input aria-label={`${e.awayTeam} score`} value={away} onChange={(x) => setAway(x.target.value.replace(/\D/g, ""))} placeholder="Away" inputMode="numeric" className="text-center" />
          </div>
          <ConfirmButton variant="primary" confirmLabel={`Confirm ${home}–${away}`} onConfirm={() => void act("settle")} loading={busy === "settle"} disabled={!scoresValid || busy !== null}>
            Settle
          </ConfirmButton>
          <ConfirmButton confirmLabel="Confirm cancel" onConfirm={() => void act("cancel")} loading={busy === "cancel"} disabled={busy !== null}>
            Cancel event
          </ConfirmButton>
        </div>
      ) : null}
    </li>
  );
}

export function AdminSports() {
  const [status, setStatus] = useState<Status>("LIVE");
  const [page, setPage] = useState(1);
  const { data, error, loading, reload } = useApi<Paged<SportEventDto>>(`/v1/admin/sports/events?status=${status}&page=${page}`);

  return (
    <>
      <PageHeader
        title="Sportsbook"
        description="Fictional mock events. They settle automatically after 12 minutes live; settle or cancel one by hand here to test bet resolution."
        action={
          <Button size="sm" variant="secondary" onClick={() => void reload()}>
            Refresh
          </Button>
        }
      />
      <Segmented
        label="Event status"
        value={status}
        options={STATUS_OPTIONS}
        onChange={(s) => {
          setStatus(s);
          setPage(1);
        }}
        className="mb-4 max-w-md"
      />
      <Card className="overflow-hidden">
        {error ? (
          <div className="p-4">
            <Alert tone="danger">{error.message}</Alert>
          </div>
        ) : loading && !data ? (
          <div className="flex flex-col gap-2 p-4">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-14" />
            ))}
          </div>
        ) : !data?.items.length ? (
          <div className="p-6">
            <EmptyState title={`No ${STATUS_OPTIONS.find((o) => o.value === status)!.label.toLowerCase()} events`} />
          </div>
        ) : (
          <>
            <ul className={cx("divide-y divide-line", loading && "opacity-60")}>
              {data.items.map((e) => (
                <EventRow key={e.id} e={e} onDone={() => void reload()} />
              ))}
            </ul>
            <Pager page={data.page} pageSize={data.pageSize} total={data.total} onPage={setPage} />
          </>
        )}
      </Card>
    </>
  );
}
