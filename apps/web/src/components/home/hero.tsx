"use client";

import { buttonClasses, Progress, Skeleton } from "@stakeclone/ui";
import Link from "next/link";
import { credits } from "@/lib/format";
import { useAuth } from "@/providers/auth";
import { IconCrown, IconShield } from "../icons";

export function HomeHero() {
  const { status, me } = useAuth();
  if (status === "loading") return <Skeleton className="h-40 w-full rounded-2xl" />;
  if (!me) {
    return (
      <section className="relative overflow-hidden rounded-2xl border border-line bg-surface-2 p-6 sm:p-10">
        <div className="absolute -right-24 -top-24 size-80 rounded-full bg-brand/20 blur-3xl" />
        <div className="relative max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-soft">Play-money demo</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-5xl">
            Grow your stack. <span className="text-brand">Risk nothing.</span>
          </h1>
          <p className="mt-4 text-fg-muted sm:text-lg">
            Eight provably fair originals and a mock sportsbook, played with free demo credits. No deposits, no cash-outs, just the game.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/register" className={buttonClasses({ size: "lg" })}>
              Claim 1,000 demo credits
            </Link>
            <Link href="/casino" className={buttonClasses({ size: "lg", variant: "secondary" })}>
              Browse games
            </Link>
          </div>
          <p className="mt-4 flex items-center gap-2 text-xs text-fg-subtle">
            <IconShield className="size-4" /> 18+ only. Limits, cool-offs and self-exclusion available from day one.
          </p>
        </div>
      </section>
    );
  }
  return (
    <section className="grid gap-4 rounded-2xl border border-line bg-surface-2 p-6 sm:grid-cols-[1fr_auto] sm:items-center">
      <div>
        <p className="text-sm text-fg-muted">Welcome back,</p>
        <h1 className="text-2xl font-bold">{me.user.username}</h1>
        <div className="mt-3 max-w-md">
          <div className="mb-1 flex items-center justify-between text-xs">
            <span className="flex items-center gap-1 font-semibold text-gold">
              <IconCrown className="size-3.5" /> {me.vip.name}
            </span>
            <span className="text-fg-subtle">{me.vip.nextName ? `Next: ${me.vip.nextName}` : "Top tier reached"}</span>
          </div>
          <Progress value={me.vip.progressBp / 100} label="VIP progress" />
        </div>
      </div>
      <div className="flex flex-col items-start gap-2 sm:items-end">
        <p className="text-xs uppercase tracking-wide text-fg-subtle">Demo balance</p>
        <p className="text-3xl font-bold tabular-nums">{credits(me.balance)}</p>
        <Link href="/wallet" className={buttonClasses({ size: "sm", variant: "secondary" })}>
          Manage wallet
        </Link>
      </div>
    </section>
  );
}
