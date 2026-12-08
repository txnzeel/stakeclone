import { Injectable } from '@nestjs/common';
import {
  crashPoint,
  HOUSE_EDGE_BP,
  generateClientSeed,
  generateServerSeed,
  hashServerSeed,
  type PlinkoRisk,
  type PlinkoRows,
  playDice,
  playLimbo,
  playPlinko,
  type SeedMaterial,
  spinRoulette,
  spinSlots,
} from '@stakeclone/game-engines';
import type { FairnessDto } from '@stakeclone/shared';
import { AppError } from '../common/errors.js';
import { AuditService } from '../common/audit.service.js';
import { PrismaService } from '../common/prisma.service.js';

export interface VerifyInput {
  game: 'dice' | 'limbo' | 'plinko' | 'roulette' | 'slots' | 'crash';
  serverSeed: string;
  clientSeed: string;
  nonce: number;
  params?: { target?: number; direction?: 'under' | 'over'; targetBp?: number; rows?: PlinkoRows; risk?: PlinkoRisk; edgeBp?: number };
}

/** Provably-fair seed management: commit (hash) before play, reveal after rotation. */
@Injectable()
export class FairnessService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async get(userId: string): Promise<FairnessDto> {
    const [active, previous] = await Promise.all([
      this.prisma.db.fairnessSeed.findFirst({ where: { userId, active: true } }),
      this.prisma.db.fairnessSeed.findFirst({ where: { userId, active: false }, orderBy: { revealedAt: 'desc' } }),
    ]);
    if (!active) throw AppError.notFound('Fairness seed');
    return {
      serverSeedHash: active.serverSeedHash,
      clientSeed: active.clientSeed,
      nonce: active.nonce,
      previous: previous
        ? {
            serverSeed: previous.serverSeed,
            serverSeedHash: previous.serverSeedHash,
            clientSeed: previous.clientSeed,
            finalNonce: previous.nonce,
          }
        : null,
    };
  }

  /** Reveal the current server seed and commit to a fresh one. */
  async rotate(userId: string, clientSeed?: string, ip?: string): Promise<FairnessDto> {
    await this.prisma.db.$transaction(async (tx) => {
      // Revealing a seed while a round is open would leak that round's outcome (e.g. mine positions).
      const open = await tx.gameRound.count({ where: { userId, status: 'ACTIVE' } });
      if (open > 0) throw AppError.conflict('ROUND_IN_PROGRESS', 'Finish your open rounds before rotating seeds');
      await tx.$queryRaw`SELECT id FROM "FairnessSeed" WHERE "userId" = ${userId}::uuid AND active = true FOR UPDATE`;
      await tx.fairnessSeed.updateMany({ where: { userId, active: true }, data: { active: false, revealedAt: new Date() } });
      const serverSeed = generateServerSeed();
      await tx.fairnessSeed.create({
        data: {
          userId,
          serverSeed,
          serverSeedHash: hashServerSeed(serverSeed),
          clientSeed: clientSeed ?? generateClientSeed(),
        },
      });
      await this.audit.log({ actorId: userId, action: 'fairness.rotate', targetType: 'user', targetId: userId, ip }, tx);
    });
    return this.get(userId);
  }

  /** Recompute an instant-game outcome from revealed seed material. Pure; no account data involved. */
  verify(input: VerifyInput) {
    const seed: SeedMaterial = { serverSeed: input.serverSeed, clientSeed: input.clientSeed, nonce: input.nonce };
    const p = input.params ?? {};
    const serverSeedHash = hashServerSeed(input.serverSeed);
    // Rounds record the edge they were played at; the verifier defaults to the current one.
    const edgeBp = p.edgeBp ?? HOUSE_EDGE_BP;
    switch (input.game) {
      case 'dice':
        if (p.target === undefined || !p.direction) throw AppError.badRequest('PARAMS', 'Dice needs target and direction');
        return { serverSeedHash, edgeBp, result: playDice(seed, { target: p.target, direction: p.direction }, edgeBp) };
      case 'limbo':
        if (!p.targetBp) throw AppError.badRequest('PARAMS', 'Limbo needs targetBp');
        return { serverSeedHash, edgeBp, result: playLimbo(seed, p.targetBp, edgeBp) };
      case 'plinko':
        if (!p.rows || !p.risk) throw AppError.badRequest('PARAMS', 'Plinko needs rows and risk');
        return { serverSeedHash, edgeBp, result: playPlinko(seed, p.rows, p.risk, edgeBp) };
      case 'roulette':
        return { serverSeedHash, result: { number: spinRoulette(seed) } };
      case 'slots':
        return { serverSeedHash, result: spinSlots(seed) };
      case 'crash':
        return { serverSeedHash, edgeBp, result: { crashBp: crashPoint(seed, edgeBp) } };
    }
  }
}
