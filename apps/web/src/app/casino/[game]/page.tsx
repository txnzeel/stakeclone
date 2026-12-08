import { gameBySlug, GAMES, type GameSlug } from "@stakeclone/shared";
import { Skeleton } from "@stakeclone/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { GameScreen } from "@/components/games/game-screen";

type Params = { params: Promise<{ game: string }> };

export function generateStaticParams() {
  return GAMES.map((g) => ({ game: g.slug }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { game } = await params;
  const g = gameBySlug(game);
  return g ? { title: g.name, description: g.tagline } : {};
}

/** URL-dependent part of the page, streamed behind Suspense so navigation shows the shell instantly. */
async function Game({ params }: Params) {
  const { game } = await params;
  const g = gameBySlug(game);
  if (!g) notFound();
  return (
    <>
      <nav aria-label="Breadcrumb" className="text-sm text-fg-muted">
        <Link href="/casino" className="hover:text-fg">
          Casino
        </Link>
        <span className="mx-2 text-fg-subtle">/</span>
        <span className="text-fg">{g.name}</span>
      </nav>
      <GameScreen slug={g.slug as GameSlug} />
    </>
  );
}

export default function GamePage({ params }: Params) {
  return (
    <div className="flex flex-col gap-4">
      <Suspense
        fallback={
          <>
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-[460px] w-full" />
          </>
        }
      >
        <Game params={params} />
      </Suspense>
    </div>
  );
}
