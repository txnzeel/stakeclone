import type { GameInfo, GameSlug } from "@stakeclone/shared";
import { cx } from "@stakeclone/ui";
import Link from "next/link";
import { GAME_ICONS } from "../icons";
import { isReady } from "../shell/nav";

/** Per-game gradient art. Original, CSS-only artwork. */
export const GAME_ART: Record<GameSlug, string> = {
  dice: "from-emerald-500 via-teal-600 to-emerald-900",
  mines: "from-lime-400 via-emerald-600 to-teal-900",
  plinko: "from-teal-400 via-cyan-700 to-slate-900",
  limbo: "from-green-400 via-emerald-700 to-zinc-900",
  crash: "from-amber-300 via-emerald-600 to-emerald-950",
  roulette: "from-emerald-400 via-green-800 to-stone-900",
  blackjack: "from-teal-300 via-emerald-800 to-neutral-900",
  slots: "from-yellow-300 via-lime-600 to-emerald-950",
};

export function GameCard({ game, disabled = false, size = "md" }: { game: GameInfo; disabled?: boolean; size?: "md" | "sm" }) {
  const Icon = GAME_ICONS[game.slug];
  const href = `/casino/${game.slug}`;
  const playable = isReady(href);
  const Root = playable ? Link : "div";
  return (
    <Root
      href={href}
      aria-disabled={playable ? undefined : true}
      className={cx(
        "group relative flex aspect-[3/4] flex-col justify-end overflow-hidden rounded-xl bg-gradient-to-br p-3 ring-1 ring-white/10 transition duration-200",
        "hover:-translate-y-1 hover:ring-brand/60 hover:shadow-[0_12px_30px_-10px_rgba(16,185,129,0.6)]",
        GAME_ART[game.slug],
        disabled && "opacity-50 grayscale",
      )}
      data-testid={`game-card-${game.slug}`}
    >
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.25),transparent_45%)]" />
      <Icon className={cx("absolute left-1/2 top-[38%] -translate-x-1/2 -translate-y-1/2 text-white/90 drop-shadow-lg transition-transform duration-300 group-hover:scale-110 group-hover:rotate-[-6deg]", size === "sm" ? "size-12" : "size-16")} strokeWidth={1.5} />
      <div className="relative">
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/70">Verdant original</p>
        <p className={cx("font-extrabold uppercase tracking-tight text-white drop-shadow", size === "sm" ? "text-base" : "text-lg")}>{game.name}</p>
        {disabled ? <p className="text-[11px] font-semibold text-white/80">Temporarily unavailable</p> : !playable ? <p className="text-[11px] font-semibold text-white/80">Table opening soon</p> : null}
      </div>
    </Root>
  );
}
