"use client";

import type { GameSlug } from "@stakeclone/shared";
import type { ComponentType } from "react";
import { BlackjackGame } from "./blackjack";
import { CrashGame } from "./crash";
import { DiceGame } from "./dice";
import { LimboGame } from "./limbo";
import { MinesGame } from "./mines";
import { PlinkoGame } from "./plinko";
import { RouletteGame } from "./roulette";
import { SlotsGame } from "./slots";

const SCREENS: Record<GameSlug, ComponentType> = {
  dice: DiceGame,
  mines: MinesGame,
  plinko: PlinkoGame,
  limbo: LimboGame,
  crash: CrashGame,
  roulette: RouletteGame,
  blackjack: BlackjackGame,
  slots: SlotsGame,
};

export function GameScreen({ slug }: { slug: GameSlug }) {
  const Screen = SCREENS[slug];
  return <Screen />;
}
