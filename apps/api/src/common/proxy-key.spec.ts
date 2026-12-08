import type { NextFunction, Request, Response } from 'express';
import { proxyKeyMiddleware } from './proxy-key.js';

function run(secret: string | undefined, path: string, key?: string) {
  const req = { path, headers: key === undefined ? {} : { 'x-verdant-proxy-key': key } } as unknown as Request;
  let status = 0;
  const res = { status: (s: number) => ((status = s), res), json: () => res } as unknown as Response;
  let passed = false;
  proxyKeyMiddleware(secret)(req, res, (() => (passed = true)) as NextFunction);
  return { passed, status };
}

describe('proxyKeyMiddleware', () => {
  it('is a no-op without a configured secret', () => {
    expect(run(undefined, '/v1/games').passed).toBe(true);
  });

  it('requires the matching key once a secret is set', () => {
    expect(run('s3cret', '/v1/games', 's3cret').passed).toBe(true);
    expect(run('s3cret', '/v1/games', 'wrong')).toEqual({ passed: false, status: 403 });
    expect(run('s3cret', '/v1/games')).toEqual({ passed: false, status: 403 });
  });

  it('keeps health probes open', () => {
    expect(run('s3cret', '/health').passed).toBe(true);
    expect(run('s3cret', '/health/live').passed).toBe(true);
    expect(run('s3cret', '/healthz').passed).toBe(false);
  });
});
