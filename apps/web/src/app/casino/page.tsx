import { GAMES } from "@stakeclone/shared";
import { PageHeader } from "@stakeclone/ui";
import { GameCard } from "@/components/casino/game-card";

export const metadata = { title: "Casino" };

export default function CasinoPage() {
  return (
    <>
      <PageHeader title="Casino" description="Eight Verdant originals. Every outcome is computed on the server from a provably fair seed." />
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {GAMES.map((g) => (
          <div key={g.slug} className="flex flex-col gap-2">
            <GameCard game={g} />
            <div className="px-1">
              <p className="text-sm text-fg-muted">{g.tagline}</p>
              <p className="text-xs text-fg-subtle">RTP {g.rtp}%</p>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
