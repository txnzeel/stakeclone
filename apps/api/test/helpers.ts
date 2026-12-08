import '../src/env.js';
import { randomBytes, randomInt } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';

/**
 * The e2e suites run the real AppModule against the PostgreSQL and Redis from the root .env.
 * Accounts they create are prefixed `e2e_` and use generated passwords that are never printed.
 */
export const ORIGIN = (process.env.WEB_ORIGIN ?? 'http://localhost:3000').split(',')[0]!.trim();

// main.ts trusts one proxy hop; doing the same here lets the suite pick its client IP. Each registration
// gets a fresh one so the per-IP sign-up limit (10 an hour) does not trip; every other call shares
// one IP per run, which keeps the per-IP login limit meaningful.
const randomIp = () => `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}`;
const RUN_IP = randomIp();

export async function createApp(): Promise<INestApplication> {
  process.env.DISABLE_JOBS = '1';
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>();
  app.set('trust proxy', 1);
  await app.init();
  return app;
}

export interface TestUser {
  username: string;
  password: string;
  cookie: string;
}

export function credentials() {
  const username = `e2e_${randomBytes(5).toString('hex')}`;
  return {
    username,
    email: `${username}@example.test`,
    password: `Pw${randomBytes(9).toString('base64url')}9`,
  };
}

/** A supertest agent-less helper: every call carries the allowed Origin and the run's client IP. */
export function http(app: INestApplication) {
  const server = app.getHttpServer();
  const wrap = (t: request.Test, cookie?: string) => {
    t.set('Origin', ORIGIN).set('X-Forwarded-For', t.url.endsWith('/v1/auth/register') ? randomIp() : RUN_IP);
    if (cookie) t.set('Cookie', cookie);
    return t;
  };
  return {
    get: (path: string, cookie?: string) => wrap(request(server).get(path), cookie),
    post: (path: string, body: object = {}, cookie?: string) => wrap(request(server).post(path), cookie).send(body),
    put: (path: string, body: object = {}, cookie?: string) => wrap(request(server).put(path), cookie).send(body),
    raw: () => request(server),
  };
}

export function sessionCookie(res: request.Response): string {
  const raw = res.headers['set-cookie'] as unknown as string[] | undefined;
  const cookie = raw?.find((c) => c.startsWith('vd_session='));
  if (!cookie) throw new Error('no session cookie in response');
  return cookie.split(';')[0]!;
}

export async function registerUser(api: ReturnType<typeof http>): Promise<TestUser> {
  const c = credentials();
  const res = await api.post('/v1/auth/register', { ...c, dateOfBirth: '1990-01-15', acceptTerms: true });
  if (res.status !== 201) throw new Error(`register failed: ${res.status} ${JSON.stringify(res.body)}`);
  return { username: c.username, password: c.password, cookie: sessionCookie(res) };
}
