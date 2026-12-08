import { z } from 'zod';
import { CREDIT_AMOUNT_PATTERN } from './money.js';

export const MIN_AGE_YEARS = 18;

/** Credit amount as entered by a user ("10", "10.50"). Converted to minor units server-side. */
export const creditAmountSchema = z
  .string()
  .trim()
  .regex(CREDIT_AMOUNT_PATTERN, 'Enter an amount with up to 2 decimal places')
  .refine((v) => Number(v) > 0, 'Amount must be greater than zero');

export function ageOn(dateOfBirth: string, today = new Date()): number {
  const [y, m, d] = dateOfBirth.split('-').map(Number) as [number, number, number];
  let age = today.getUTCFullYear() - y;
  const beforeBirthday =
    today.getUTCMonth() + 1 < m || (today.getUTCMonth() + 1 === m && today.getUTCDate() < d);
  if (beforeBirthday) age--;
  return age;
}

// ---------------------------------------------------------------- auth

export const usernameSchema = z
  .string()
  .trim()
  .min(3, 'At least 3 characters')
  .max(20, 'At most 20 characters')
  .regex(/^[a-zA-Z0-9_]+$/, 'Letters, numbers and underscores only');

export const passwordSchema = z
  .string()
  .min(10, 'At least 10 characters')
  .max(128, 'At most 128 characters')
  .regex(/[a-zA-Z]/, 'Include at least one letter')
  .regex(/[0-9]/, 'Include at least one number');

export const registerSchema = z.object({
  email: z.email('Enter a valid email address').trim().toLowerCase().max(254),
  username: usernameSchema,
  password: passwordSchema,
  dateOfBirth: z.iso
    .date('Use the format YYYY-MM-DD')
    .refine((d) => ageOn(d) >= MIN_AGE_YEARS, `You must be at least ${MIN_AGE_YEARS} to register`)
    .refine((d) => ageOn(d) <= 120, 'Enter a valid date of birth'),
  acceptTerms: z.literal(true, 'You must accept the terms'),
});
export type RegisterInput = z.input<typeof registerSchema>;

export const loginSchema = z.object({
  identifier: z.string().trim().min(1, 'Enter your email or username').max(254),
  password: z.string().min(1, 'Enter your password').max(128),
});
export type LoginInput = z.input<typeof loginSchema>;

export const changePasswordSchema = z
  .object({ currentPassword: z.string().min(1).max(128), newPassword: passwordSchema })
  .refine((v) => v.currentPassword !== v.newPassword, {
    message: 'New password must differ from the current one',
    path: ['newPassword'],
  });

export const updateProfileSchema = z.object({ username: usernameSchema });

// ---------------------------------------------------------------- wallet

export const DEMO_DEPOSIT_MAX_PER_REQUEST = '5000';
/** Base daily cap; higher VIP tiers raise it (see VIP_TIERS). */
export const DEMO_DEPOSIT_DAILY_CAP = '20000';

export const demoTransferSchema = z.object({ amount: creditAmountSchema });

export const ledgerQuerySchema = z.object({
  type: z
    .enum(['WELCOME_CREDIT', 'DEMO_DEPOSIT', 'DEMO_WITHDRAWAL', 'BET', 'PAYOUT', 'REFUND', 'ADMIN_ADJUSTMENT'])
    .optional(),
  cursor: z.uuid().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

// ---------------------------------------------------------------- casino

export const gameSlugSchema = z.enum([
  'dice',
  'mines',
  'plinko',
  'limbo',
  'crash',
  'roulette',
  'blackjack',
  'slots',
]);
export type GameSlug = z.infer<typeof gameSlugSchema>;

const bet = { amount: creditAmountSchema };

export const diceBetSchema = z.object({
  ...bet,
  /** Target in hundredths (50.50 -> 5050). */
  target: z.int().min(1).max(9998),
  direction: z.enum(['under', 'over']),
});

export const limboBetSchema = z.object({
  ...bet,
  /** Target multiplier in basis points (2.00x -> 20000). */
  targetBp: z.int().min(10_100).max(10_000_000),
});

export const minesStartSchema = z.object({ ...bet, mines: z.int().min(1).max(24) });
export const minesRevealSchema = z.object({ tile: z.int().min(0).max(24) });

export const plinkoBetSchema = z.object({
  ...bet,
  rows: z.union([z.literal(8), z.literal(12), z.literal(16)]),
  risk: z.enum(['low', 'medium', 'high']),
});

export const crashStartSchema = z.object({
  ...bet,
  /** Optional auto cash-out in basis points. */
  autoCashoutBp: z.int().min(10_100).max(10_000_000).optional(),
});

export const rouletteBetTypeSchema = z.enum([
  'straight',
  'red',
  'black',
  'odd',
  'even',
  'low',
  'high',
  'dozen',
  'column',
]);
export const rouletteSpinSchema = z.object({
  bets: z
    .array(
      z.object({
        type: rouletteBetTypeSchema,
        value: z.int().min(0).max(36).optional(),
        amount: creditAmountSchema,
      }),
    )
    .min(1)
    .max(40),
});

export const blackjackStartSchema = z.object({ ...bet });
export const blackjackActionSchema = z.object({ action: z.enum(['hit', 'stand', 'double']) });

export const slotsSpinSchema = z.object({ ...bet });

export const clientSeedSchema = z.object({
  clientSeed: z.string().trim().min(1).max(64).regex(/^[\w-]+$/, 'Letters, numbers, - and _ only'),
});

export const fairnessVerifySchema = z.object({
  game: z.enum(['dice', 'limbo', 'plinko', 'roulette', 'slots', 'crash']),
  serverSeed: z.string().trim().regex(/^[0-9a-f]{64}$/, '64 hex characters'),
  clientSeed: z.string().trim().min(1).max(64),
  nonce: z.coerce.number().int().min(0).max(1_000_000_000),
  params: z
    .object({
      target: z.int().min(1).max(9998).optional(),
      direction: z.enum(['under', 'over']).optional(),
      targetBp: z.int().min(10_100).max(10_000_000).optional(),
      rows: z.union([z.literal(8), z.literal(12), z.literal(16)]).optional(),
      risk: z.enum(['low', 'medium', 'high']).optional(),
      /** House edge the round was played at, in basis points: 100 (before the change) or 300. */
      edgeBp: z.union([z.literal(100), z.literal(300)]).optional(),
    })
    .optional(),
});

export const roundsQuerySchema = z.object({
  game: gameSlugSchema.optional(),
  cursor: z.uuid().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

export const leaderboardQuerySchema = z.object({
  metric: z.enum(['wagered', 'profit', 'multiplier']).default('wagered'),
  period: z.enum(['week', 'all']).default('week'),
});

// ---------------------------------------------------------------- sportsbook

const slug = z.string().trim().regex(/^[a-z0-9-]{1,60}$/);

export const sportsEventsQuerySchema = z.object({
  sport: slug.optional(),
  competition: slug.optional(),
  status: z.enum(['SCHEDULED', 'LIVE']).optional(),
});

export const sportsBetsQuerySchema = z.object({ status: z.enum(['OPEN', 'SETTLED']).optional() });

export const placeSportsBetSchema = z.object({
  stake: creditAmountSchema,
  selectionIds: z
    .array(z.uuid())
    .min(1)
    .max(12)
    .refine((ids) => new Set(ids).size === ids.length, 'Duplicate selection'),
});

// ---------------------------------------------------------------- responsible gaming

const optionalLimit = z.union([creditAmountSchema, z.null()]);
export const rgLimitsSchema = z.object({
  dailyDepositLimit: optionalLimit,
  dailyLossLimit: optionalLimit,
  dailyWagerLimit: optionalLimit,
  sessionReminderMinutes: z.union([z.int().min(10).max(480), z.null()]),
});
export const rgCoolOffSchema = z.object({ hours: z.union([z.literal(24), z.literal(72), z.literal(168)]) });
export const rgSelfExcludeSchema = z.object({
  months: z.union([z.literal(1), z.literal(3), z.literal(6), z.literal(12)]),
  confirm: z.literal('EXCLUDE ME', 'Type EXCLUDE ME to confirm'),
});

// ---------------------------------------------------------------- admin

export const adminUserQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  status: z.enum(['ACTIVE', 'SUSPENDED', 'SELF_EXCLUDED', 'CLOSED']).optional(),
  page: z.coerce.number().int().min(1).default(1),
});
export const adminSetStatusSchema = z.object({
  status: z.enum(['ACTIVE', 'SUSPENDED', 'CLOSED']),
  reason: z.string().trim().min(3, 'At least 3 characters').max(500, 'At most 500 characters'),
});
export const adminAdjustBalanceSchema = z.object({
  amount: z.string().trim().regex(/^-?(?:0|[1-9]\d{0,8})(?:\.\d{1,2})?$/, 'Signed amount, up to 2 decimals'),
  reason: z.string().trim().min(3, 'At least 3 characters').max(500, 'At most 500 characters'),
});
export const adminGameConfigSchema = z.object({
  enabled: z.boolean(),
  minBet: creditAmountSchema,
  maxBet: creditAmountSchema,
});
export const adminBannerSchema = z.object({
  title: z.string().trim().min(3, 'At least 3 characters').max(80, 'At most 80 characters'),
  subtitle: z.string().trim().min(3, 'At least 3 characters').max(200, 'At most 200 characters'),
  ctaLabel: z.string().trim().min(2, 'At least 2 characters').max(30, 'At most 30 characters'),
  ctaHref: z.string().trim().regex(/^\/[\w\-/?=&]*$/, 'Internal path starting with /'),
  accent: z.enum(['emerald', 'teal', 'lime', 'cyan']),
  active: z.boolean(),
  sortOrder: z.int('Whole number').min(0, '0 or more').max(1000, '1000 or less'),
});
export const adminSettleEventSchema = z.object({
  homeScore: z.int().min(0).max(200),
  awayScore: z.int().min(0).max(200),
});
export const adminTransactionsQuerySchema = z.object({
  type: z
    .enum(['WELCOME_CREDIT', 'DEMO_DEPOSIT', 'DEMO_WITHDRAWAL', 'BET', 'PAYOUT', 'REFUND', 'ADMIN_ADJUSTMENT'])
    .optional(),
  userId: z.uuid().optional(),
  minAbs: creditAmountSchema.optional(),
  page: z.coerce.number().int().min(1).default(1),
});
export const adminAuditQuerySchema = z.object({
  action: z.string().trim().regex(/^[a-z._]{1,60}$/).optional(),
  page: z.coerce.number().int().min(1).default(1),
});
export const adminEventsQuerySchema = z.object({
  status: z.enum(['SCHEDULED', 'LIVE', 'FINISHED', 'CANCELLED']).optional(),
  page: z.coerce.number().int().min(1).default(1),
});
export const paginationSchema = z.object({ page: z.coerce.number().int().min(1).default(1) });
