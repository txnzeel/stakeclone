import { join } from 'node:path';
import { createPrismaClient } from '@stakeclone/database';

/**
 * Close the throwaway accounts created by the e2e suites so they drop off public leaderboards.
 * Matches only the generated `e2e_…@example.test` pattern; rows are kept for the audit trail.
 */
export default async function globalTeardown() {
  try {
    process.loadEnvFile(join(import.meta.dirname, '..', '..', '.env'));
  } catch {
    // No .env (e.g. CI): rely on the existing environment.
  }
  if (!process.env.DATABASE_URL) return;
  const db = createPrismaClient();
  try {
    await db.user.updateMany({
      where: { username: { startsWith: 'e2e_' }, email: { endsWith: '@example.test' }, status: 'ACTIVE' },
      data: { status: 'CLOSED' },
    });
  } finally {
    await db.$disconnect();
  }
}
