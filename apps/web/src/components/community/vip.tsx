"use client";

import { type StatsDto, VIP_TIERS, vipProgress } from "@stakeclone/shared";
import { Badge, Card, cx, PageHeader, Progress } from "@stakeclone/ui";
import Link from "next/link";
import { credits } from "@/lib/format";
import { useApi } from "@/lib/use-api";
import { useAuth } from "@/providers/auth";
import { IconCheck, IconCrown, IconLock } from "../icons";

/** Tier colours run from soft green to gold as players progress. */
const TIER_ACCENT = ["from-emerald-900/60", "from-emerald-800/60", "from-teal-800/60", "from-cyan-800/50", "from-lime-700/50", "from-amber-600/50"];

export function VipClub() {
  const { me } = useAuth();
  const stats = useApi<StatsDto>(me ? "/v1/account/stats" : null);
  const wagered = stats.data ? BigInt(stats.data.totalWagered) : null;
  const progress = wagered !== null ? vipProgress(wagered) : null;
  const currentIndex = progress ? VIP_TIERS.findIndex((t) => t.key === progress.tier.key) : -1;

  return (
    <>
      <PageHeader title="VIP club" description="Tiers are earned by lifetime demo credits wagered. They are cosmetic, plus a higher daily demo top-up allowance." />
      {me ? (
        <Card className="mb-6 p-5">
          <div className="flex flex-wrap items-center gap-5">
            <span className="grid size-14 place-items-center rounded-2xl bg-gold/15 text-gold">
              <IconCrown className="size-8" />
            </span>
            <div className="min-w-56 flex-1">
              <p className="text-sm text-fg-muted">Your tier</p>
              <p className="text-2xl font-bold">{me.vip.name}</p>
              <div className="mt-2">
                <Progress value={me.vip.progressBp / 100} label="Progress to next tier" />
                <p className="mt-1 text-xs text-fg-subtle">
                  {progress?.next
                    ? `${credits(progress.next.threshold - (wagered ?? 0n))} more wagered to reach ${progress.next.name}`
                    : me.vip.nextName
                      ? `${(me.vip.progressBp / 100).toFixed(1)}% of the way to ${me.vip.nextName}`
                      : "You have reached the top tier."}
                </p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-sm text-fg-muted">Lifetime wagered</p>
              <p className="font-mono text-lg font-semibold">{wagered !== null ? credits(wagered) : "–"}</p>
            </div>
          </div>
        </Card>
      ) : (
        <Card className="mb-6 flex flex-wrap items-center justify-between gap-3 p-5">
          <p className="text-sm text-fg-muted">Create a free demo account to start climbing the tiers.</p>
          <Link href="/register" className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-brand-ink hover:bg-brand-hover">
            Join Verdant
          </Link>
        </Card>
      )}
      <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {VIP_TIERS.map((t, i) => {
          const reached = currentIndex >= i;
          const current = currentIndex === i;
          return (
            <li key={t.key}>
              <Card className={cx("relative h-full overflow-hidden bg-gradient-to-br to-transparent p-5", TIER_ACCENT[i], current && "ring-2 ring-gold/70")}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-fg-subtle">Tier {i + 1}</p>
                    <h2 className="text-xl font-bold">{t.name}</h2>
                  </div>
                  {current ? (
                    <Badge tone="warning">Current</Badge>
                  ) : reached ? (
                    <IconCheck className="size-5 text-win" aria-label="Reached" />
                  ) : me ? (
                    <IconLock className="size-5 text-fg-subtle" aria-label="Locked" />
                  ) : null}
                </div>
                <p className="mt-2 text-sm text-fg-muted">{t.threshold === 0n ? "Every new account" : `${credits(t.threshold, true)} wagered`}</p>
                <ul className="mt-4 flex flex-col gap-1.5 text-sm">
                  {t.perks.map((p) => (
                    <li key={p} className="flex gap-2">
                      <IconCheck className="mt-0.5 size-4 shrink-0 text-brand" />
                      {p}
                    </li>
                  ))}
                </ul>
              </Card>
            </li>
          );
        })}
      </ol>
      <p className="mt-6 text-xs text-fg-subtle">
        VIP tiers carry no cash value and no real-world rewards. Wagering more to reach a tier is never necessary to enjoy the demo. Set limits any time in{" "}
        <Link href="/account/responsible-gaming" className="underline hover:text-fg">
          responsible gaming
        </Link>
        .
      </p>
    </>
  );
}
