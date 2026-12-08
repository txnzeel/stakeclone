/**
 * Response shapes shared by the API and the web app.
 * Amounts are strings of minor units; dates are ISO-8601 strings.
 */
export type Role = 'USER' | 'ADMIN';
export type AccountStatus = 'ACTIVE' | 'SUSPENDED' | 'SELF_EXCLUDED' | 'CLOSED';

export interface ApiErrorBody {
  error: { code: string; message: string; fields?: Record<string, string> };
}

export interface UserDto {
  id: string;
  email: string;
  username: string;
  role: Role;
  status: AccountStatus;
  createdAt: string;
}

export interface MeDto {
  user: UserDto;
  balance: string;
  vip: { key: string; name: string; progressBp: number; nextName: string | null };
  unreadNotifications: number;
}

export type LedgerTypeName =
  | 'WELCOME_CREDIT'
  | 'DEMO_DEPOSIT'
  | 'DEMO_WITHDRAWAL'
  | 'BET'
  | 'PAYOUT'
  | 'REFUND'
  | 'ADMIN_ADJUSTMENT';

export interface LedgerEntryDto {
  id: string;
  type: LedgerTypeName;
  amount: string;
  balanceAfter: string;
  description: string;
  referenceType: string | null;
  referenceId: string | null;
  createdAt: string;
}

export interface Page<T> {
  items: T[];
  nextCursor: string | null;
}

export interface Paged<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
}

export interface WalletSummaryDto {
  balance: string;
  depositedToday: string;
  depositRemainingToday: string;
  depositMaxPerRequest: string;
  depositDailyCap: string;
}

export type RoundStatusName = 'ACTIVE' | 'WON' | 'LOST' | 'PUSH';

export interface RoundDto<TState = unknown> {
  id: string;
  game: string;
  status: RoundStatusName;
  betAmount: string;
  payout: string;
  multiplierBp: number;
  state: TState;
  nonce: number;
  serverSeedHash: string;
  clientSeed: string;
  createdAt: string;
  settledAt: string | null;
  balance: string;
}

export interface RoundSummaryDto {
  id: string;
  game: string;
  username?: string;
  status: RoundStatusName;
  betAmount: string;
  payout: string;
  multiplierBp: number;
  createdAt: string;
}

export interface FairnessDto {
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  previous: { serverSeed: string; serverSeedHash: string; clientSeed: string; finalNonce: number } | null;
}

export interface GameConfigDto {
  game: string;
  slug: string;
  enabled: boolean;
  minBet: string;
  maxBet: string;
}

export interface StatsDto {
  totalWagered: string;
  totalPayout: string;
  netProfit: string;
  betsCount: number;
  winsCount: number;
  biggestWin: string;
  highestMultiplierBp: number;
  byGame: { game: string; rounds: number; wagered: string; payout: string }[];
}

export interface AchievementDto {
  code: string;
  name: string;
  description: string;
  unlockedAt: string | null;
}

export interface NotificationDto {
  id: string;
  kind: string;
  title: string;
  body: string;
  href: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface BannerDto {
  id: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  ctaHref: string;
  accent: string;
  active: boolean;
  sortOrder: number;
}

export interface LeaderboardEntryDto {
  rank: number;
  username: string;
  value: string;
  vipName: string;
}

export interface RgDto {
  dailyDepositLimit: string | null;
  dailyLossLimit: string | null;
  dailyWagerLimit: string | null;
  sessionReminderMinutes: number | null;
  pending: { limits: Record<string, string | number | null>; effectiveAt: string } | null;
  coolOffUntil: string | null;
  selfExcludedUntil: string | null;
  today: { deposited: string; wagered: string; netLoss: string };
}

// ---------------------------------------------------------------- sportsbook

export interface SelectionDto {
  id: string;
  key: string;
  name: string;
  oddsMilli: number;
  status: 'OPEN' | 'WON' | 'LOST' | 'VOID';
}

export interface MarketDto {
  id: string;
  key: string;
  name: string;
  suspended: boolean;
  selections: SelectionDto[];
}

export interface SportEventDto {
  id: string;
  sport: { slug: string; name: string };
  competition: { slug: string; name: string; region: string };
  homeTeam: string;
  awayTeam: string;
  startsAt: string;
  status: 'SCHEDULED' | 'LIVE' | 'FINISHED' | 'CANCELLED';
  homeScore: number | null;
  awayScore: number | null;
  isMock: boolean;
  markets: MarketDto[];
}

export interface SportDto {
  slug: string;
  name: string;
  eventCount: number;
  competitions: { slug: string; name: string; region: string; eventCount: number }[];
}

export interface SportsBetDto {
  id: string;
  stake: string;
  totalOddsMilli: number;
  potentialPayout: string;
  payout: string;
  status: 'OPEN' | 'WON' | 'LOST' | 'VOID';
  createdAt: string;
  settledAt: string | null;
  legs: {
    id: string;
    oddsMilli: number;
    status: 'OPEN' | 'WON' | 'LOST' | 'VOID';
    selectionName: string;
    marketName: string;
    eventName: string;
    eventStartsAt: string;
  }[];
}

export function formatOdds(oddsMilli: number): string {
  return (oddsMilli / 1000).toFixed(2);
}
