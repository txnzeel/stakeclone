import { GAMES } from "@stakeclone/shared";
import Link from "next/link";
import { GameCard } from "@/components/casino/game-card";
import { Banners } from "@/components/home/banners";
import { HomeHero } from "@/components/home/hero";
import { HomeLeaderboard } from "@/components/home/leaderboard";
import { RecentRounds } from "@/components/home/recent-rounds";
import { SportsTeaser } from "@/components/home/sports-teaser";

export default function HomePage() {
  return (
    <div className="flex flex-col gap-10">
      <HomeHero />
      <Banners />
      <section aria-labelledby="originals">
        <div className="mb-4 flex items-end justify-between">
          <h2 id="originals" className="text-xl font-bold">
            Verdant originals
          </h2>
          <Link href="/casino" className="text-sm font-semibold text-brand hover:underline">
            View all
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-8">
          {GAMES.map((g) => (
            <GameCard key={g.slug} game={g} size="sm" />
          ))}
        </div>
      </section>
      <SportsTeaser />
      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <RecentRounds />
        <HomeLeaderboard />
      </div>
    </div>
  );
}
