import type { INestApplication } from '@nestjs/common';
import { PrismaService } from '../src/common/prisma.service.js';
import { createApp, credentials, http, registerUser, sessionCookie, type TestUser } from './helpers.js';

let app: INestApplication;
let api: ReturnType<typeof http>;
const created: string[] = [];

async function newUser(): Promise<TestUser> {
  const u = await registerUser(api);
  created.push(u.username);
  return u;
}

beforeAll(async () => {
  app = await createApp();
  api = http(app);
});

afterAll(async () => {
  // Close the accounts so they drop off public leaderboards; the rows stay for audit history.
  if (created.length) {
    await app.get(PrismaService).db.user.updateMany({ where: { username: { in: created } }, data: { status: 'CLOSED' } });
  }
  await app.close();
});

describe('health', () => {
  it('reports postgres and redis up', async () => {
    const res = await api.get('/health');
    expect(res.status).toBe(200);
    expect(res.body.checks.postgres.status).toBe('up');
    expect(res.body.checks.redis.status).toBe('up');
  });
});

describe('auth', () => {
  it('rejects players under 18', async () => {
    const year = new Date().getUTCFullYear() - 17;
    const res = await api.post('/v1/auth/register', { ...credentials(), dateOfBirth: `${year}-01-01`, acceptTerms: true });
    expect(res.status).toBe(400);
    expect(JSON.stringify(res.body.error)).toContain('at least 18');
  });

  it('requires accepting the terms', async () => {
    const res = await api.post('/v1/auth/register', { ...credentials(), dateOfBirth: '1990-01-01', acceptTerms: false });
    expect(res.status).toBe(400);
  });

  it('blocks state-changing requests from other origins', async () => {
    const res = await api
      .raw()
      .post('/v1/auth/register')
      .set('Origin', 'https://evil.example')
      .send({ ...credentials(), dateOfBirth: '1990-01-01', acceptTerms: true });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('BAD_ORIGIN');
  });

  it('accepts the site origin forwarded by the web proxy, and nothing else', async () => {
    const send = (origin: string, host?: string) => {
      const t = api.raw().post('/v1/auth/logout').set('Origin', origin);
      return host ? t.set('X-Forwarded-Host', host) : t;
    };
    expect((await send('https://verdant.example', 'verdant.example')).status).toBe(204);
    expect((await send('https://evil.example', 'verdant.example')).status).toBe(403);
    expect((await send('https://verdant.example')).status).toBe(403);
  });

  it('registers with a welcome balance, then logs out and back in', async () => {
    const c = credentials();
    const reg = await api.post('/v1/auth/register', { ...c, dateOfBirth: '1990-01-15', acceptTerms: true });
    expect(reg.status).toBe(201);
    created.push(c.username);
    expect(reg.body.user.username).toBe(c.username);
    expect(BigInt(reg.body.balance)).toBeGreaterThan(0n);
    expect(JSON.stringify(reg.body)).not.toContain('passwordHash');

    const cookie = sessionCookie(reg);
    const cookieAttrs = (reg.headers['set-cookie'] as unknown as string[]).join(';').toLowerCase();
    expect(cookieAttrs).toContain('httponly');

    expect((await api.get('/v1/auth/me', cookie)).status).toBe(200);
    expect((await api.post('/v1/auth/logout', {}, cookie)).status).toBe(204);
    expect((await api.get('/v1/auth/me', cookie)).status).toBe(401);
    expect((await api.get('/v1/auth/session', cookie)).body).toEqual({ me: null });

    const bad = await api.post('/v1/auth/login', { identifier: c.username, password: `${c.password}x` });
    expect(bad.status).toBe(401);
    const good = await api.post('/v1/auth/login', { identifier: c.email, password: c.password });
    expect(good.status).toBe(200);
    expect(good.body.user.username).toBe(c.username);
  });

  it('rejects a duplicate username regardless of case', async () => {
    const u = await newUser();
    const res = await api.post('/v1/auth/register', {
      ...credentials(),
      username: u.username.toUpperCase(),
      dateOfBirth: '1990-01-01',
      acceptTerms: true,
    });
    expect(res.status).toBe(409);
  });
});

describe('wallet (demo credits only)', () => {
  it('requires a session', async () => {
    expect((await api.get('/v1/wallet')).status).toBe(401);
  });

  it('tops up and withdraws demo credits and records ledger entries', async () => {
    const u = await newUser();
    const before = BigInt((await api.get('/v1/wallet', u.cookie)).body.balance);

    const dep = await api.post('/v1/wallet/deposit', { amount: '25.50' }, u.cookie);
    expect(dep.status).toBe(200);
    expect(BigInt(dep.body.balance)).toBe(before + 2550n);

    const wd = await api.post('/v1/wallet/withdraw', { amount: '5' }, u.cookie);
    expect(wd.status).toBe(200);
    expect(BigInt(wd.body.balance)).toBe(before + 2050n);

    const tx = await api.get('/v1/wallet/transactions', u.cookie);
    const types = (tx.body.items as { type: string }[]).map((t) => t.type);
    expect(types).toEqual(expect.arrayContaining(['WELCOME_CREDIT', 'DEMO_DEPOSIT', 'DEMO_WITHDRAWAL']));
  });

  it('rejects invalid and oversized amounts', async () => {
    const u = await newUser();
    expect((await api.post('/v1/wallet/deposit', { amount: '-5' }, u.cookie)).status).toBe(400);
    expect((await api.post('/v1/wallet/deposit', { amount: '1.234' }, u.cookie)).status).toBe(400);
    expect((await api.post('/v1/wallet/deposit', { amount: '999999' }, u.cookie)).status).toBe(400);
    expect((await api.post('/v1/wallet/withdraw', { amount: '99999999' }, u.cookie)).status).toBe(400);
  });
});

describe('games', () => {
  it('settles a dice bet server-side and moves the balance by the result', async () => {
    const u = await newUser();
    const before = BigInt((await api.get('/v1/wallet', u.cookie)).body.balance);
    const res = await api.post('/v1/games/dice', { amount: '1', target: 5000, direction: 'under' }, u.cookie);
    expect(res.status).toBe(200);
    expect(['WON', 'LOST']).toContain(res.body.status);
    expect(BigInt(res.body.balance)).toBe(before - 100n + BigInt(res.body.payout));
  });

  it('refuses a bet larger than the balance', async () => {
    const u = await newUser();
    const balance = BigInt((await api.get('/v1/wallet', u.cookie)).body.balance);
    const tooMuch = ((balance + 100n) / 100n).toString();
    const res = await api.post('/v1/games/limbo', { amount: tooMuch, targetBp: 20000 }, u.cookie);
    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(res.status).toBeLessThan(500);
  });

  it('plays a mines round: start, reveal, and settle', async () => {
    const u = await newUser();
    const start = await api.post('/v1/games/mines/start', { amount: '1', mines: 3 }, u.cookie);
    expect(start.status).toBe(200);
    expect(start.body.status).toBe('ACTIVE');
    expect(start.body.state.minePositions).toBeNull();

    const again = await api.post('/v1/games/mines/start', { amount: '1', mines: 3 }, u.cookie);
    expect(again.status).toBe(409);

    const reveal = await api.post('/v1/games/mines/reveal', { tile: 0 }, u.cookie);
    expect(reveal.status).toBe(200);
    if (reveal.body.status === 'ACTIVE') {
      const cash = await api.post('/v1/games/mines/cashout', {}, u.cookie);
      expect(cash.status).toBe(200);
      expect(cash.body.status).toBe('WON');
      expect(BigInt(cash.body.payout)).toBeGreaterThan(100n);
    } else {
      expect(reveal.body.status).toBe('LOST');
    }
    // Once settled, the round reveals where the mines were.
    const settled = (await api.get(`/v1/games/rounds/${start.body.id}`, u.cookie)).body;
    expect(settled.outcome.minePositions).toHaveLength(3);
    const active = await api.get('/v1/games/mines/active', u.cookie);
    expect(active.status).toBe(200);
    expect(active.body?.id).toBeUndefined();
  });

  it('lets a player verify a dice round after rotating seeds', async () => {
    const u = await newUser();
    const round = (await api.post('/v1/games/dice', { amount: '1', target: 5000, direction: 'over' }, u.cookie)).body;

    const rotated = await api.post('/v1/fairness/rotate', {}, u.cookie);
    expect(rotated.status).toBe(200);
    const previous = rotated.body.previous;
    expect(previous.serverSeedHash).toBe(round.serverSeedHash);

    const verify = await api.post('/v1/fairness/verify', {
      game: 'dice',
      serverSeed: previous.serverSeed,
      clientSeed: round.clientSeed,
      nonce: round.nonce,
      params: { target: 5000, direction: 'over' },
    });
    expect(verify.status).toBe(200);
    expect(verify.body.serverSeedHash).toBe(round.serverSeedHash);
    expect(verify.body.result).toMatchObject({ roll: round.state.roll });
  });

  it('plays at a 3% house edge, records it, and still verifies 1%-edge rounds', async () => {
    const u = await newUser();
    const res = await api.post('/v1/games/dice', { amount: '1', target: 5000, direction: 'under' }, u.cookie);
    expect(res.status).toBe(200);
    // 97 / 50% = 1.94x on a win.
    if (res.body.status === 'WON') expect(res.body.multiplierBp).toBe(19_400);
    const detail = (await api.get(`/v1/games/rounds/${res.body.id}`, u.cookie)).body;
    expect(detail.params.edgeBp).toBe(300);

    const seed = { serverSeed: 'a'.repeat(64), clientSeed: 'edge-check', nonce: 1 };
    const current = await api.post('/v1/fairness/verify', { game: 'limbo', ...seed, params: { targetBp: 20000 } });
    const legacy = await api.post('/v1/fairness/verify', { game: 'limbo', ...seed, params: { targetBp: 20000, edgeBp: 100 } });
    expect(current.body.edgeBp).toBe(300);
    expect(legacy.body.edgeBp).toBe(100);
    expect(legacy.body.result.resultBp).toBeGreaterThanOrEqual(current.body.result.resultBp);
    expect((await api.post('/v1/fairness/verify', { game: 'limbo', ...seed, params: { targetBp: 20000, edgeBp: 5000 } })).status).toBe(400);
  });

  it('never accepts a client-chosen outcome', async () => {
    const u = await newUser();
    const res = await api.post('/v1/games/dice', { amount: '1', target: 5000, direction: 'under', roll: 1, payout: '999' }, u.cookie);
    // Unknown keys are stripped by the schema; the outcome still comes from the server seed.
    expect(res.status).toBe(200);
    expect(BigInt(res.body.payout)).toBeLessThanOrEqual(200n);
  });
});

describe('admin access control', () => {
  it('rejects anonymous callers with 401', async () => {
    expect((await api.get('/v1/admin/overview')).status).toBe(401);
  });

  it('rejects players with 403 ADMIN_ONLY', async () => {
    const u = await newUser();
    const res = await api.get('/v1/admin/users', u.cookie);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('ADMIN_ONLY');
  });

  it('lets an admin adjust a balance and records it in the audit log', async () => {
    const admin = await newUser();
    const player = await newUser();
    const prisma = app.get(PrismaService).db;
    await prisma.user.update({ where: { username: admin.username }, data: { role: 'ADMIN' } });
    const target = await prisma.user.findUniqueOrThrow({ where: { username: player.username } });

    const before = BigInt((await api.get('/v1/wallet', player.cookie)).body.balance);
    const adj = await api.post(`/v1/admin/users/${target.id}/adjust-balance`, { amount: '12.34', reason: 'e2e test' }, admin.cookie);
    expect(adj.status).toBeLessThan(300);
    expect(BigInt((await api.get('/v1/wallet', player.cookie)).body.balance)).toBe(before + 1234n);

    const audit = await api.get('/v1/admin/audit?action=admin.user.adjust_balance', admin.cookie);
    expect(audit.status).toBe(200);
    expect(JSON.stringify(audit.body)).toContain(target.id);
  });
});
