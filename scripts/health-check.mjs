#!/usr/bin/env node
// Independent health checks for every Stakeclone dependency.
// Usage: npm run health            (all checks)
//        npm run health -- redis   (only the named checks: web, api, postgres, redis)
// Never prints connection strings or passwords.
import { existsSync } from 'node:fs';
import net from 'node:net';
import { resolve } from 'node:path';
import pg from 'pg';

const root = resolve(import.meta.dirname, '..');
if (existsSync(resolve(root, '.env'))) process.loadEnvFile(resolve(root, '.env'));

const TIMEOUT_MS = 3000;
const WEB_URL = `http://localhost:${process.env.WEB_PORT ?? 3000}/api/health`;
const API_URL = `http://localhost:${process.env.API_PORT ?? 4000}/health/live`;

const redact = (msg) => String(msg).replace(/postgres(ql)?:\/\/\S+/gi, '[redacted-url]');

async function http(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  const body = await res.json();
  if (!res.ok || body.status !== 'ok') throw new Error(`HTTP ${res.status} status=${body.status}`);
  return `HTTP ${res.status}`;
}

async function postgres() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL not set');
  const client = new pg.Client({
    connectionString: process.env.DATABASE_URL,
    connectionTimeoutMillis: TIMEOUT_MS,
  });
  try {
    await client.connect();
    const { rows } = await client.query('select current_database() as db, version() as v');
    return `${rows[0].db} / ${rows[0].v.split(',')[0]}`;
  } finally {
    await client.end().catch(() => {});
  }
}

function redis() {
  const url = new URL(process.env.REDIS_URL ?? 'redis://localhost:6379');
  return new Promise((resolvePromise, reject) => {
    const socket = net.connect({ host: url.hostname, port: Number(url.port || 6379) });
    socket.setTimeout(TIMEOUT_MS, () => socket.destroy(new Error('timeout')));
    socket.on('connect', () => socket.write('PING\r\n'));
    socket.on('data', (d) => {
      const reply = d.toString().trim();
      socket.end();
      reply === '+PONG' ? resolvePromise('PONG') : reject(new Error(`unexpected reply ${reply}`));
    });
    socket.on('error', reject);
  });
}

const checks = {
  web: () => http(WEB_URL),
  api: () => http(API_URL),
  postgres,
  redis,
};

const selected = process.argv.slice(2).filter((n) => n in checks);
const names = selected.length ? selected : Object.keys(checks);
let failed = 0;
for (const name of names) {
  const started = performance.now();
  try {
    const detail = await checks[name]();
    console.log(`PASS  ${name.padEnd(9)} ${Math.round(performance.now() - started)}ms  ${detail}`);
  } catch (err) {
    failed++;
    console.log(`FAIL  ${name.padEnd(9)} ${redact(err.message ?? err)}`);
  }
}
process.exit(failed ? 1 : 0);
