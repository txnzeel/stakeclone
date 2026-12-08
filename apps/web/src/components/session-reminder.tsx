"use client";

import type { RgDto } from "@stakeclone/shared";
import { Button } from "@stakeclone/ui";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/providers/auth";
import { IconShield } from "./icons";

const START_KEY = "verdant.sessionStart";

/** Reality check: reminds the player how long they have been playing, per their RG setting. */
export function SessionReminder() {
  const { me } = useAuth();
  const [minutes, setMinutes] = useState<number | null>(null);
  const [shownAt, setShownAt] = useState<number | null>(null);
  const userId = me?.user.id;

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    api<RgDto>("/v1/account/responsible-gaming")
      .then((rg) => !cancelled && setMinutes(rg.sessionReminderMinutes))
      .catch(() => undefined);
    if (!sessionStorage.getItem(START_KEY)) sessionStorage.setItem(START_KEY, String(Date.now()));
    return () => {
      cancelled = true;
    };
  }, [userId]);

  useEffect(() => {
    if (!minutes || !userId) return;
    const t = setInterval(() => {
      const start = Number(sessionStorage.getItem(START_KEY) ?? Date.now());
      const elapsed = Math.floor((Date.now() - start) / 60000);
      if (elapsed > 0 && elapsed % minutes === 0 && shownAt !== elapsed) setShownAt(elapsed);
    }, 20_000);
    return () => clearInterval(t);
  }, [minutes, shownAt, userId]);

  const [dismissed, setDismissed] = useState<number | null>(null);
  if (!userId || shownAt === null || dismissed === shownAt) return null;
  return (
    <div className="fixed inset-0 z-[70] grid place-items-center bg-black/70 p-4" role="dialog" aria-modal="true" aria-labelledby="reality-title">
      <div className="w-full max-w-md animate-pop rounded-2xl border border-line bg-surface-2 p-6 shadow-2xl">
        <IconShield className="size-8 text-brand" />
        <h2 id="reality-title" className="mt-3 text-lg font-bold">Reality check</h2>
        <p className="mt-2 text-sm text-fg-muted">
          You have been signed in for about {shownAt} minutes. Take a moment to review your play. Remember: these are play-money credits only.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Button onClick={() => setDismissed(shownAt)}>Keep playing</Button>
          <Link href="/account/history" onClick={() => setDismissed(shownAt)}>
            <Button variant="secondary">View history</Button>
          </Link>
          <Link href="/account/responsible-gaming" onClick={() => setDismissed(shownAt)}>
            <Button variant="ghost">Take a break</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
