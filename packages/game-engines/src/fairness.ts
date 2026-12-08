import { createHash, createHmac, randomBytes } from 'node:crypto';

/**
 * Provably-fair seed material. The server seed is secret while in use; players see its SHA-256 hash
 * up front and can verify every past result once the seed is rotated and revealed.
 */
export interface SeedMaterial {
  serverSeed: string;
  clientSeed: string;
  nonce: number;
}

export function generateServerSeed(): string {
  return randomBytes(32).toString('hex');
}

export function generateClientSeed(): string {
  return randomBytes(8).toString('hex');
}

export function hashServerSeed(serverSeed: string): string {
  return createHash('sha256').update(serverSeed).digest('hex');
}

/** Endless byte stream: HMAC-SHA256(serverSeed, `${clientSeed}:${nonce}:${cursor}`) for cursor = 0, 1, ... */
export function* byteStream(seed: SeedMaterial): Generator<number, never, void> {
  for (let cursor = 0; ; cursor++) {
    const block = createHmac('sha256', seed.serverSeed)
      .update(`${seed.clientSeed}:${seed.nonce}:${cursor}`)
      .digest();
    for (const byte of block) yield byte;
  }
}

/** `count` floats in [0, 1), each built from 4 consecutive bytes of the stream. */
export function floats(seed: SeedMaterial, count: number): number[] {
  const bytes = byteStream(seed);
  const out: number[] = [];
  for (let i = 0; i < count; i++) {
    let f = 0;
    for (let j = 1; j <= 4; j++) f += bytes.next().value / 256 ** j;
    out.push(f);
  }
  return out;
}

/** Deterministic Fisher-Yates shuffle of [0, n) driven by the seed. */
export function shuffle(seed: SeedMaterial, n: number): number[] {
  const items = Array.from({ length: n }, (_, i) => i);
  const fs = floats(seed, n);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(fs[n - 1 - i]! * (i + 1));
    [items[i], items[j]] = [items[j]!, items[i]!];
  }
  return items;
}
