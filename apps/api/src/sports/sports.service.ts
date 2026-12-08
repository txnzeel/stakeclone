import { Injectable, Logger } from '@nestjs/common';
import type { Prisma, User } from '@stakeclone/database';
import { formatCredits, parseCredits, type SportDto, type SportEventDto, type SportsBetDto } from '@stakeclone/shared';
import { AppError } from '../common/errors.js';
import { AuditService } from '../common/audit.service.js';
import { PrismaService } from '../common/prisma.service.js';
import { AchievementsService } from '../engagement/achievements.service.js';
import { NotificationsService } from '../engagement/notifications.service.js';
import { RgService } from '../rg/rg.service.js';
import { LedgerService } from '../wallet/ledger.service.js';
import { KIND_BY_SPORT, MOCK_SPORTS, planMarkets, simulateScore, winningKeys } from './mock-data.js';

/** Mock events last this long once "live" before they are settled. */
export const LIVE_DURATION_MS = 12 * 60_000;
/** Keep at least this many upcoming events per competition. */
const UPCOMING_PER_COMPETITION = 6;
/** Upper bound on combined odds for a multi (x1000). */
const MAX_TOTAL_ODDS_MILLI = 1_000_000;
const MAX_POTENTIAL_PAYOUT = parseCredits('500000');

const eventInclude = {
  competition: { include: { sport: true } },
  markets: { orderBy: { sortOrder: 'asc' }, include: { selections: { orderBy: { id: 'asc' } } } },
} satisfies Prisma.SportEventInclude;

type EventWithMarkets = Prisma.SportEventGetPayload<{ include: typeof eventInclude }>;

const legInclude = {
  legs: { include: { selection: { include: { market: { include: { event: true } } } } } },
} satisfies Prisma.SportsBetInclude;
type BetWithLegs = Prisma.SportsBetGetPayload<{ include: typeof legInclude }>;

export const toEventDto = (e: EventWithMarkets): SportEventDto => ({
  id: e.id,
  sport: { slug: e.competition.sport.slug, name: e.competition.sport.name },
  competition: { slug: e.competition.slug, name: e.competition.name, region: e.competition.region },
  homeTeam: e.homeTeam,
  awayTeam: e.awayTeam,
  startsAt: e.startsAt.toISOString(),
  status: e.status,
  homeScore: e.homeScore,
  awayScore: e.awayScore,
  isMock: e.isMock,
  markets: e.markets.map((m) => ({
    id: m.id,
    key: m.key,
    name: m.name,
    suspended: m.suspended || e.status !== 'SCHEDULED',
    selections: m.selections.map((s) => ({ id: s.id, key: s.key, name: s.name, oddsMilli: s.oddsMilli, status: s.status })),
  })),
});

export const toBetDto = (b: BetWithLegs): SportsBetDto => ({
  id: b.id,
  stake: b.stake.toString(),
  totalOddsMilli: b.totalOddsMilli,
  potentialPayout: b.potentialPayout.toString(),
  payout: b.payout.toString(),
  status: b.status,
  createdAt: b.createdAt.toISOString(),
  settledAt: b.settledAt?.toISOString() ?? null,
  legs: b.legs.map((l) => ({
    id: l.id,
    oddsMilli: l.oddsMilli,
    status: l.status,
    selectionName: l.selection.name,
    marketName: l.selection.market.name,
    eventName: `${l.selection.market.event.homeTeam} vs ${l.selection.market.event.awayTeam}`,
    eventStartsAt: l.selection.market.event.startsAt.toISOString(),
  })),
});

const shuffled = <T>(xs: T[]): T[] => {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
};

/** Implied home-strength edge in [-1, 1] recovered from the event's own prices. */
function edgeFromPrices(e: EventWithMarkets): number {
  const main = e.markets.find((m) => m.key === '1x2' || m.key === 'winner');
  const h = main?.selections.find((s) => s.key === 'home')?.oddsMilli;
  const a = main?.selections.find((s) => s.key === 'away')?.oddsMilli;
  if (!h || !a) return 0;
  const pHome = (1 / h) / (1 / h + 1 / a);
  return Math.max(-1, Math.min(1, (pHome - 0.5) / 0.3));
}

/**
 * Simulated sportsbook over fictional fixtures. Bets debit play-money credits; settlement uses
 * randomly simulated results. Nothing here touches real sports data or real money.
 */
@Injectable()
export class SportsService {
  private readonly logger = new Logger('Sports');

  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
    private readonly rg: RgService,
    private readonly notifications: NotificationsService,
    private readonly achievements: AchievementsService,
    private readonly audit: AuditService,
  ) {}

  // ---------------------------------------------------------------- catalogue

  async sports(): Promise<SportDto[]> {
    const sports = await this.prisma.db.sport.findMany({
      orderBy: { sortOrder: 'asc' },
      include: {
        competitions: {
          orderBy: { name: 'asc' },
          include: { _count: { select: { events: { where: { status: { in: ['SCHEDULED', 'LIVE'] } } } } } },
        },
      },
    });
    return sports.map((s) => ({
      slug: s.slug,
      name: s.name,
      eventCount: s.competitions.reduce((n, c) => n + c._count.events, 0),
      competitions: s.competitions.map((c) => ({ slug: c.slug, name: c.name, region: c.region, eventCount: c._count.events })),
    }));
  }

  async events(q: { sport?: string; competition?: string; status?: 'SCHEDULED' | 'LIVE' }): Promise<SportEventDto[]> {
    const rows = await this.prisma.db.sportEvent.findMany({
      where: {
        status: q.status ? q.status : { in: ['SCHEDULED', 'LIVE'] },
        competition: {
          ...(q.competition ? { slug: q.competition } : {}),
          ...(q.sport ? { sport: { slug: q.sport } } : {}),
        },
      },
      orderBy: [{ startsAt: 'asc' }],
      take: 100,
      include: eventInclude,
    });
    return rows.map(toEventDto);
  }

  async event(id: string): Promise<SportEventDto> {
    const e = await this.prisma.db.sportEvent.findUnique({ where: { id }, include: eventInclude });
    if (!e) throw AppError.notFound('Event');
    return toEventDto(e);
  }

  // ---------------------------------------------------------------- betting

  async placeBet(user: User, stakeInput: string, selectionIds: string[], ip?: string): Promise<{ bet: SportsBetDto; balance: string }> {
    const stake = parseCredits(stakeInput);
    if (stake < 10n) throw AppError.badRequest('BET_TOO_SMALL', 'Minimum stake is 0.10', { stake: 'Min 0.10' });

    const result = await this.prisma.db.$transaction(async (tx) => {
      const selections = await tx.selection.findMany({
        where: { id: { in: selectionIds } },
        include: { market: { include: { event: true } } },
      });
      if (selections.length !== selectionIds.length) throw AppError.badRequest('SELECTION_GONE', 'A selection is no longer available');
      const eventIds = new Set<string>();
      let totalOdds = 1000;
      for (const s of selections) {
        const ev = s.market.event;
        if (ev.status !== 'SCHEDULED' || ev.startsAt <= new Date() || s.market.suspended || s.status !== 'OPEN') {
          throw AppError.badRequest('MARKET_CLOSED', `Betting is closed for ${ev.homeTeam} vs ${ev.awayTeam}`);
        }
        if (eventIds.has(ev.id)) throw AppError.badRequest('SAME_EVENT', 'A multi can contain only one selection per event');
        eventIds.add(ev.id);
        totalOdds = Math.floor((totalOdds * s.oddsMilli) / 1000);
      }
      totalOdds = Math.min(totalOdds, MAX_TOTAL_ODDS_MILLI);
      const potential = (stake * BigInt(totalOdds)) / 1000n;
      if (potential > MAX_POTENTIAL_PAYOUT) {
        throw AppError.badRequest('PAYOUT_TOO_HIGH', `Potential return is capped at ${formatCredits(MAX_POTENTIAL_PAYOUT)}`);
      }
      await this.rg.assertCanWager(tx, user.id, stake);
      const bet = await tx.sportsBet.create({
        data: {
          userId: user.id,
          stake,
          totalOddsMilli: totalOdds,
          potentialPayout: potential,
          legs: { create: selections.map((s) => ({ selectionId: s.id, oddsMilli: s.oddsMilli })) },
        },
        include: legInclude,
      });
      const balance = await this.ledger.apply(tx, {
        userId: user.id,
        amount: -stake,
        type: 'BET',
        description: selections.length > 1 ? `Sports multi (${selections.length} legs)` : 'Sports single',
        referenceType: 'sports_bet',
        referenceId: bet.id,
      });
      await this.audit.log({ actorId: user.id, action: 'sports.bet', targetType: 'sports_bet', targetId: bet.id, ip }, tx);
      return { bet, balance };
    });
    await this.achievements.safeUnlock(user.id, ['first_sports_bet']);
    return { bet: toBetDto(result.bet), balance: result.balance.toString() };
  }

  async bets(userId: string, status?: 'OPEN' | 'SETTLED'): Promise<SportsBetDto[]> {
    const rows = await this.prisma.db.sportsBet.findMany({
      where: { userId, ...(status === 'OPEN' ? { status: 'OPEN' } : status === 'SETTLED' ? { status: { not: 'OPEN' } } : {}) },
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: legInclude,
    });
    return rows.map(toBetDto);
  }

  // ---------------------------------------------------------------- mock feed lifecycle

  async seedCatalogue(): Promise<void> {
    for (const [i, s] of MOCK_SPORTS.entries()) {
      const sport = await this.prisma.db.sport.upsert({
        where: { slug: s.slug },
        create: { slug: s.slug, name: s.name, sortOrder: i },
        update: { name: s.name, sortOrder: i },
      });
      for (const c of s.competitions) {
        await this.prisma.db.competition.upsert({
          where: { slug: c.slug },
          create: { slug: c.slug, name: c.name, region: c.region, sportId: sport.id },
          update: { name: c.name, region: c.region },
        });
      }
    }
  }

  /** Top up upcoming fixtures, start due events, and settle events whose live window has ended. */
  async tick(now = new Date()): Promise<void> {
    await this.ensureUpcoming(now);
    await this.prisma.db.sportEvent.updateMany({
      where: { status: 'SCHEDULED', startsAt: { lte: now } },
      data: { status: 'LIVE', homeScore: 0, awayScore: 0 },
    });
    const live = await this.prisma.db.sportEvent.findMany({ where: { status: 'LIVE' }, include: eventInclude });
    for (const e of live) {
      const kind = KIND_BY_SPORT[e.competition.sport.slug] ?? 'football';
      if (now.getTime() - e.startsAt.getTime() >= LIVE_DURATION_MS) {
        const [h, a] = simulateScore(kind, edgeFromPrices(e));
        await this.settleEvent(e.id, h, a).catch((err) => this.logger.error(`settle ${e.id}: ${(err as Error).message}`));
      } else if (kind === 'football' || kind === 'hockey') {
        // Occasional goals while live, so the board feels alive. Final result is simulated at settlement.
        if (Math.random() < 0.08) {
          const home = Math.random() < 0.5 + edgeFromPrices(e) * 0.2;
          await this.prisma.db.sportEvent.update({
            where: { id: e.id },
            data: home ? { homeScore: { increment: 1 } } : { awayScore: { increment: 1 } },
          });
        }
      }
    }
  }

  private async ensureUpcoming(now: Date): Promise<void> {
    const comps = await this.prisma.db.competition.findMany({
      include: { sport: true, _count: { select: { events: { where: { status: 'SCHEDULED' } } } } },
    });
    for (const c of comps) {
      const missing = UPCOMING_PER_COMPETITION - c._count.events;
      if (missing <= 0) continue;
      const def = MOCK_SPORTS.flatMap((s) => s.competitions).find((x) => x.slug === c.slug);
      if (!def) continue;
      const kind = KIND_BY_SPORT[c.sport.slug] ?? 'football';
      const last = await this.prisma.db.sportEvent.findFirst({ where: { competitionId: c.id }, orderBy: { startsAt: 'desc' } });
      let start = Math.max(now.getTime() + 3 * 60_000, (last?.startsAt.getTime() ?? 0) + 20 * 60_000);
      for (let i = 0; i < missing; i++) {
        const [home, away] = shuffled(def.teams);
        const edge = Math.random() * 2 - 1;
        // Stagger kick-offs: the first few soon (so live play is visible), later ones hours apart.
        start += (i < 2 ? 15 + Math.floor(Math.random() * 30) : 60 + Math.floor(Math.random() * 240)) * 60_000;
        const markets = planMarkets(kind, home!, away!, edge);
        await this.prisma.db.sportEvent.create({
          data: {
            competitionId: c.id,
            homeTeam: home!,
            awayTeam: away!,
            startsAt: new Date(Math.ceil(start / 300_000) * 300_000),
            markets: {
              create: markets.map((m, idx) => ({
                key: m.key,
                name: m.name,
                sortOrder: idx,
                selections: { create: m.selections },
              })),
            },
          },
        });
      }
    }
  }

  /** Settle an event with a final score and pay out affected bets. Idempotent per event. */
  async settleEvent(eventId: string, homeScore: number, awayScore: number, actorId?: string): Promise<void> {
    const affected = await this.prisma.db.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM "SportEvent" WHERE id = ${eventId}::uuid AND status IN ('SCHEDULED', 'LIVE') FOR UPDATE`;
      if (!rows[0]) throw AppError.conflict('EVENT_SETTLED', 'Event is already settled or cancelled');
      await tx.sportEvent.update({ where: { id: eventId }, data: { status: 'FINISHED', homeScore, awayScore } });
      const markets = await tx.market.findMany({ where: { eventId }, include: { selections: true } });
      for (const m of markets) {
        const winners = winningKeys(m.key, homeScore, awayScore);
        for (const s of m.selections) {
          const status = winners.includes(s.key) ? 'WON' : 'LOST';
          await tx.selection.update({ where: { id: s.id }, data: { status } });
          await tx.sportsBetLeg.updateMany({ where: { selectionId: s.id, status: 'OPEN' }, data: { status } });
        }
      }
      if (actorId) {
        await this.audit.log({ actorId, action: 'sports.settle', targetType: 'event', targetId: eventId, metadata: { homeScore, awayScore } }, tx);
      }
      return this.betsForEvent(tx, eventId);
    });
    for (const betId of affected) await this.resolveBet(betId);
  }

  /** Cancel an event: every leg on it is void (treated as odds 1.00). */
  async cancelEvent(eventId: string, actorId: string): Promise<void> {
    const affected = await this.prisma.db.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM "SportEvent" WHERE id = ${eventId}::uuid AND status IN ('SCHEDULED', 'LIVE') FOR UPDATE`;
      if (!rows[0]) throw AppError.conflict('EVENT_SETTLED', 'Event is already settled or cancelled');
      await tx.sportEvent.update({ where: { id: eventId }, data: { status: 'CANCELLED' } });
      const sel = await tx.selection.findMany({ where: { market: { eventId } }, select: { id: true } });
      const ids = sel.map((s) => s.id);
      await tx.selection.updateMany({ where: { id: { in: ids } }, data: { status: 'VOID' } });
      await tx.sportsBetLeg.updateMany({ where: { selectionId: { in: ids }, status: 'OPEN' }, data: { status: 'VOID' } });
      await this.audit.log({ actorId, action: 'sports.cancel', targetType: 'event', targetId: eventId }, tx);
      return this.betsForEvent(tx, eventId);
    });
    for (const betId of affected) await this.resolveBet(betId);
  }

  private async betsForEvent(tx: Prisma.TransactionClient, eventId: string): Promise<string[]> {
    const legs = await tx.sportsBetLeg.findMany({
      where: { selection: { market: { eventId } }, bet: { status: 'OPEN' } },
      select: { betId: true },
      distinct: ['betId'],
    });
    return legs.map((l) => l.betId);
  }

  /** Settle a bet once all its legs are decided, or as soon as one leg loses. */
  private async resolveBet(betId: string): Promise<void> {
    const outcome = await this.prisma.db.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM "SportsBet" WHERE id = ${betId}::uuid AND status = 'OPEN' FOR UPDATE`;
      if (!rows[0]) return null;
      const bet = await tx.sportsBet.findUniqueOrThrow({ where: { id: betId }, include: { legs: true } });
      const lost = bet.legs.some((l) => l.status === 'LOST');
      const open = bet.legs.some((l) => l.status === 'OPEN');
      if (!lost && open) return null;
      let status: 'WON' | 'LOST' | 'VOID';
      let payout = 0n;
      if (lost) {
        status = 'LOST';
      } else if (bet.legs.every((l) => l.status === 'VOID')) {
        status = 'VOID';
        payout = bet.stake;
      } else {
        status = 'WON';
        let odds = 1000;
        for (const l of bet.legs) if (l.status === 'WON') odds = Math.floor((odds * l.oddsMilli) / 1000);
        odds = Math.min(odds, MAX_TOTAL_ODDS_MILLI);
        payout = (bet.stake * BigInt(odds)) / 1000n;
      }
      await tx.sportsBet.update({ where: { id: betId }, data: { status, payout, settledAt: new Date() } });
      if (payout > 0n) {
        await this.ledger.apply(tx, {
          userId: bet.userId,
          amount: payout,
          type: status === 'VOID' ? 'REFUND' : 'PAYOUT',
          description: status === 'VOID' ? 'Sports bet void (refund)' : 'Sports bet payout',
          referenceType: 'sports_bet',
          referenceId: bet.id,
        });
      }
      await tx.$executeRaw`
        UPDATE "UserStats" SET
          "totalWagered" = "totalWagered" + ${status === 'VOID' ? 0n : bet.stake},
          "totalPayout" = "totalPayout" + ${status === 'VOID' ? 0n : payout},
          "betsCount" = "betsCount" + ${status === 'VOID' ? 0 : 1},
          "winsCount" = "winsCount" + ${status === 'WON' && payout > bet.stake ? 1 : 0},
          "biggestWin" = GREATEST("biggestWin", ${status === 'WON' ? payout : 0n}),
          "updatedAt" = now()
        WHERE "userId" = ${bet.userId}::uuid`;
      await this.notifications.notify(
        bet.userId,
        {
          kind: 'sports',
          title: status === 'WON' ? 'Sports bet won' : status === 'VOID' ? 'Sports bet voided' : 'Sports bet settled',
          body:
            status === 'WON'
              ? `Your bet returned ${formatCredits(payout)} demo credits.`
              : status === 'VOID'
                ? `Your stake of ${formatCredits(bet.stake)} was refunded.`
                : `Your ${formatCredits(bet.stake)} bet did not win this time.`,
          href: '/sports/bets',
        },
        tx,
      );
      return { userId: bet.userId, status, multi: bet.legs.length > 1 };
    });
    if (outcome?.status === 'WON' && outcome.multi) await this.achievements.safeUnlock(outcome.userId, ['multi_bet_win']);
  }
}
