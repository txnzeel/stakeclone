"use client";

import type { BannerDto } from "@stakeclone/shared";
import { buttonClasses, cx, Skeleton } from "@stakeclone/ui";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useApi } from "@/lib/use-api";

export const ACCENTS: Record<string, string> = {
  emerald: "from-emerald-600/70 via-emerald-900/60 to-surface-2",
  teal: "from-teal-500/60 via-teal-900/60 to-surface-2",
  lime: "from-lime-500/50 via-emerald-900/60 to-surface-2",
  cyan: "from-cyan-500/50 via-teal-900/60 to-surface-2",
};

export function Banners() {
  const { data, loading } = useApi<BannerDto[]>("/v1/banners");
  const [i, setI] = useState(0);
  const count = data?.length ?? 0;

  useEffect(() => {
    if (count < 2) return;
    const t = setInterval(() => setI((x) => (x + 1) % count), 7000);
    return () => clearInterval(t);
  }, [count]);

  if (loading) return <Skeleton className="h-48 w-full rounded-2xl" />;
  if (!data || data.length === 0) return null;
  const b = data[i % data.length]!;
  return (
    <section aria-roledescription="carousel" aria-label="Promotions" className="relative overflow-hidden rounded-2xl border border-line">
      <div key={b.id} className={cx("flex min-h-48 animate-rise flex-col justify-center gap-3 bg-gradient-to-r p-6 sm:p-8", ACCENTS[b.accent] ?? ACCENTS.emerald)}>
        <h2 className="max-w-xl text-2xl font-extrabold tracking-tight sm:text-3xl">{b.title}</h2>
        <p className="max-w-lg text-sm text-fg-muted sm:text-base">{b.subtitle}</p>
        <div>
          <Link href={b.ctaHref} className={buttonClasses()}>
            {b.ctaLabel}
          </Link>
        </div>
      </div>
      {data.length > 1 ? (
        <div className="absolute bottom-4 right-4 flex gap-1.5">
          {data.map((x, idx) => (
            <button
              key={x.id}
              type="button"
              onClick={() => setI(idx)}
              aria-label={`Show promotion ${idx + 1}`}
              aria-current={idx === i % data.length}
              className={cx("h-1.5 rounded-full transition-all", idx === i % data.length ? "w-6 bg-brand" : "w-1.5 bg-white/30")}
            />
          ))}
        </div>
      ) : null}
    </section>
  );
}
