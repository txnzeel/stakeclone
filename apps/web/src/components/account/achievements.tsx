"use client";

import type { AchievementDto } from "@stakeclone/shared";
import { Alert, Card, cx, PageHeader, Progress, Skeleton } from "@stakeclone/ui";
import { fmtDay } from "@/lib/format";
import { useApi } from "@/lib/use-api";
import { IconLock, IconTrophy } from "../icons";

export function Achievements() {
  const { data, error } = useApi<AchievementDto[]>("/v1/account/achievements");
  const unlocked = data?.filter((a) => a.unlockedAt).length ?? 0;
  const total = data?.length ?? 0;
  // Unlocked first (newest first), then locked in catalogue order.
  const sorted = data ? [...data].sort((a, b) => (b.unlockedAt ?? "").localeCompare(a.unlockedAt ?? "")) : [];

  return (
    <>
      <PageHeader title="Achievements" description="Milestones from your demo play. They're just for fun and carry no value." />
      {error ? <Alert tone="danger">{error.message}</Alert> : null}
      <Card className="mb-6 p-5">
        <div className="flex items-center justify-between text-sm">
          <span className="font-semibold">
            {unlocked} of {total || "–"} unlocked
          </span>
          <span className="text-fg-subtle">{total ? Math.round((unlocked / total) * 100) : 0}%</span>
        </div>
        <Progress value={total ? (unlocked / total) * 100 : 0} label="Achievements unlocked" className="mt-2" />
      </Card>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {!data
          ? Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-24" />)
          : sorted.map((a) => (
              <li key={a.code}>
                <Card className={cx("flex h-full items-start gap-4 p-4", !a.unlockedAt && "opacity-60")}>
                  <span className={cx("grid size-11 shrink-0 place-items-center rounded-xl", a.unlockedAt ? "bg-gold/15 text-gold" : "bg-surface-4 text-fg-subtle")}>
                    {a.unlockedAt ? <IconTrophy className="size-6" /> : <IconLock className="size-5" />}
                  </span>
                  <div>
                    <p className="font-semibold">{a.name}</p>
                    <p className="text-sm text-fg-muted">{a.description}</p>
                    <p className="mt-1 text-xs text-fg-subtle">{a.unlockedAt ? `Unlocked ${fmtDay(a.unlockedAt)}` : "Locked"}</p>
                  </div>
                </Card>
              </li>
            ))}
      </ul>
    </>
  );
}
