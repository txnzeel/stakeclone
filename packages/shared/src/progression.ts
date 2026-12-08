/** VIP tiers by lifetime amount wagered (minor units). Names are Verdant's own. */
export interface VipTier {
  key: string;
  name: string;
  /** Lifetime wagered, in minor units, needed to reach this tier. */
  threshold: bigint;
  /** Daily demo top-up cap for this tier, in minor units. */
  dailyTopUpCap: bigint;
  perks: string[];
}

export const VIP_TIERS: readonly VipTier[] = [
  { key: 'seedling', name: 'Seedling', threshold: 0n, dailyTopUpCap: 20_000_00n, perks: ['Seedling badge on your profile and leaderboards', 'Demo top-ups up to 20,000 credits per day'] },
  { key: 'sprout', name: 'Sprout', threshold: 1_000_00n, dailyTopUpCap: 25_000_00n, perks: ['Sprout badge on your profile and leaderboards', 'Demo top-ups up to 25,000 credits per day'] },
  { key: 'fern', name: 'Fern', threshold: 10_000_00n, dailyTopUpCap: 30_000_00n, perks: ['Fern badge on your profile and leaderboards', 'Demo top-ups up to 30,000 credits per day'] },
  { key: 'grove', name: 'Grove', threshold: 50_000_00n, dailyTopUpCap: 40_000_00n, perks: ['Grove badge on your profile and leaderboards', 'Demo top-ups up to 40,000 credits per day'] },
  { key: 'canopy', name: 'Canopy', threshold: 250_000_00n, dailyTopUpCap: 50_000_00n, perks: ['Canopy badge on your profile and leaderboards', 'Demo top-ups up to 50,000 credits per day'] },
  { key: 'evergreen', name: 'Evergreen', threshold: 1_000_000_00n, dailyTopUpCap: 75_000_00n, perks: ['Evergreen badge on your profile and leaderboards', 'Demo top-ups up to 75,000 credits per day'] },
];

export interface VipProgress {
  tier: VipTier;
  next: VipTier | null;
  /** 0-10000 basis points towards the next tier. */
  progressBp: number;
}

export function vipProgress(totalWagered: bigint): VipProgress {
  let index = 0;
  for (let i = 0; i < VIP_TIERS.length; i++) if (totalWagered >= VIP_TIERS[i]!.threshold) index = i;
  const tier = VIP_TIERS[index]!;
  const next = VIP_TIERS[index + 1] ?? null;
  const progressBp = next
    ? Number(((totalWagered - tier.threshold) * 10_000n) / (next.threshold - tier.threshold))
    : 10_000;
  return { tier, next, progressBp };
}

/** Achievement definitions. Unlock rules live in the API (achievements service). */
export interface AchievementDef {
  code: string;
  name: string;
  description: string;
}

export const ACHIEVEMENTS: readonly AchievementDef[] = [
  { code: 'first_bet', name: 'First Steps', description: 'Place your first bet.' },
  { code: 'first_win', name: 'Green Shoots', description: 'Win your first round.' },
  { code: 'bets_100', name: 'Regular', description: 'Place 100 bets.' },
  { code: 'bets_1000', name: 'Devoted', description: 'Place 1,000 bets.' },
  { code: 'multi_10x', name: 'Tenfold', description: 'Win at 10x or higher.' },
  { code: 'multi_100x', name: 'Hundredfold', description: 'Win at 100x or higher.' },
  { code: 'mines_10', name: 'Sure Footed', description: 'Uncover 10 gems in one Mines round.' },
  { code: 'blackjack', name: 'Natural', description: 'Get a blackjack.' },
  { code: 'all_games', name: 'Explorer', description: 'Play every casino game.' },
  { code: 'first_sports_bet', name: 'Kick-off', description: 'Place your first sports bet.' },
  { code: 'multi_bet_win', name: 'Accumulator', description: 'Win a sports multi with 3+ legs.' },
  { code: 'set_limits', name: 'In Control', description: 'Set a responsible gaming limit.' },
];
