"use client";

import { gameBySlug, type GameSlug } from "@stakeclone/shared";
import { Badge, Button, buttonClasses, Card, cx } from "@stakeclone/ui";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useState } from "react";
import { formatMultiplier } from "@/lib/format";
import { useAuth } from "@/providers/auth";
import { GAME_ICONS } from "../icons";
import type { HistoryItem } from "./use-play";

/** Two-column game layout: controls on the left (bottom on mobile), stage on the right. */
export function GameShell({
  slug,
  controls,
  stage,
  history,
  disabled,
}: {
  slug: GameSlug;
  controls: ReactNode;
  stage: ReactNode;
  history: HistoryItem[];
  disabled?: boolean;
}) {
  const game = gameBySlug(slug)!;
  const Icon = GAME_ICONS[slug];
  const [rules, setRules] = useState(false);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-xl bg-brand/15 text-brand">
            <Icon className="size-6" />
          </span>
          <div>
            <h1 className="text-xl font-bold">{game.name}</h1>
            <p className="text-xs text-fg-muted">
              {game.tagline} · RTP {game.rtp}%
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone="brand">Demo credits</Badge>
          <Button variant="ghost" size="sm" onClick={() => setRules((r) => !r)} aria-expanded={rules}>
            {rules ? "Hide rules" : "How to play"}
          </Button>
        </div>
      </div>
      {rules ? (
        <Card className="animate-rise p-4">
          <ul className="flex list-disc flex-col gap-1 pl-5 text-sm text-fg-muted">
            {game.rules.map((r) => (
              <li key={r}>{r}</li>
            ))}
            <li>Outcomes are computed on the server from your provably fair seed and the round nonce.</li>
          </ul>
        </Card>
      ) : null}
      {disabled ? (
        <div className="rounded-lg border border-amber-400/40 bg-amber-400/10 px-4 py-3 text-sm text-amber-100">This game is temporarily unavailable.</div>
      ) : null}
      <Card className="overflow-hidden">
        <div className="grid lg:grid-cols-[300px_minmax(0,1fr)]">
          <div className="order-2 flex flex-col gap-4 border-t border-line bg-surface-1/60 p-4 lg:order-1 lg:border-r lg:border-t-0">{controls}</div>
          <div className="order-1 flex min-h-[360px] min-w-0 flex-col lg:order-2">
            <div className="flex min-h-9 items-center gap-1.5 overflow-hidden border-b border-line px-4 py-2" aria-label="Your recent results">
              {history.length === 0 ? (
                <span className="text-xs text-fg-subtle">Your results this session will appear here.</span>
              ) : (
                history.map((h, i) => (
                  <span
                    key={h.id}
                    className={cx(
                      "shrink-0 rounded-md px-2 py-0.5 font-mono text-xs font-semibold",
                      h.won ? "bg-win/15 text-win" : "bg-surface-4 text-fg-subtle",
                      i === 0 && "animate-pop",
                    )}
                  >
                    {h.label ?? formatMultiplier(h.multiplierBp)}
                  </span>
                ))
              )}
            </div>
            <div className="relative flex min-w-0 flex-1 items-center justify-center p-4 sm:p-6">{stage}</div>
          </div>
        </div>
      </Card>
    </div>
  );
}

/** Primary action: play when signed in, otherwise a link to log in. */
export function PlayButton({ children, ...props }: React.ComponentProps<typeof Button>) {
  const { me, status } = useAuth();
  const pathname = usePathname();
  if (status !== "loading" && !me) {
    return (
      <Link href={`/login?next=${encodeURIComponent(pathname)}`} className={buttonClasses({ block: true, size: "lg" })}>
        Log in to play
      </Link>
    );
  }
  return (
    <Button block size="lg" {...props}>
      {children}
    </Button>
  );
}

export function ReadOut({ label, value, tone }: { label: string; value: ReactNode; tone?: "win" }) {
  return (
    <div className="rounded-lg bg-surface-1 px-3 py-2 ring-1 ring-line">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-fg-subtle">{label}</p>
      <p className={cx("font-mono text-sm font-semibold tabular-nums", tone === "win" && "text-win")}>{value}</p>
    </div>
  );
}
