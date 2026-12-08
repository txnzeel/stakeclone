import { randomBytes, randomInt } from 'node:crypto';
import { type APIRequestContext, type BrowserContext, test as base } from '@playwright/test';

export const WEB_URL = `http://localhost:${process.env.WEB_PORT ?? 3000}`;
export const API_URL = `http://localhost:${process.env.API_PORT ?? 4000}`;

/**
 * Generated test credentials. Accounts use the `e2e_` prefix and an @example.test address, and
 * global-teardown closes them after the run. Passwords are random and never printed.
 */
export function credentials() {
  const username = `e2e_${randomBytes(5).toString('hex')}`;
  return { username, email: `${username}@example.test`, password: `Pw${randomBytes(9).toString('base64url')}9` };
}

export interface Player {
  username: string;
  email: string;
  password: string;
}

/**
 * Register straight against the API, as the web proxy would. The API trusts one proxy hop, so a
 * per-account X-Forwarded-For keeps repeated runs under the per-IP sign-up limit.
 */
export async function createPlayer(request: APIRequestContext): Promise<Player & { cookie: string }> {
  const c = credentials();
  const res = await request.post(`${API_URL}/v1/auth/register`, {
    headers: { Origin: WEB_URL, 'X-Forwarded-For': `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}` },
    data: { ...c, dateOfBirth: '1990-01-15', acceptTerms: true },
  });
  if (res.status() !== 201) throw new Error(`register failed: ${res.status()} ${await res.text()}`);
  const setCookie = res.headersArray().find((h) => h.name.toLowerCase() === 'set-cookie' && h.value.startsWith('vd_session='));
  if (!setCookie) throw new Error('no session cookie');
  return { ...c, cookie: setCookie.value.split(';')[0]!.slice('vd_session='.length) };
}

export async function signIn(context: BrowserContext, cookie: string) {
  await context.addCookies([{ name: 'vd_session', value: cookie, url: WEB_URL, httpOnly: true, sameSite: 'Lax' }]);
}

/** Parse a formatted credit amount like "1,020.50" into minor units. */
export const minor = (text: string | null) => Math.round(Number((text ?? '').replace(/[^0-9.-]/g, '')) * 100);

/** A test with a fresh, signed-in demo player. */
export const test = base.extend<{ player: Player }>({
  player: async ({ request, context }, use) => {
    const p = await createPlayer(request);
    await signIn(context, p.cookie);
    await use(p);
  },
});

export { expect } from '@playwright/test';
