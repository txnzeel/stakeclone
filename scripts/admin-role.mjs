#!/usr/bin/env node
/**
 * Grant or revoke the ADMIN role for an existing account, from the command line only.
 * There is no API or UI path to become an admin, and no credentials live in this script:
 * it uses DATABASE_URL from the root .env and records the change in the audit log.
 *
 *   npm run admin:grant -- <username>
 *   npm run admin:revoke -- <username>
 */
import { join } from 'node:path';
import { createPrismaClient } from '@stakeclone/database';

const [action, username] = process.argv.slice(2);
if (!['grant', 'revoke'].includes(action ?? '') || !username || !/^[a-zA-Z0-9_]{3,20}$/.test(username)) {
  console.error('Usage: node scripts/admin-role.mjs <grant|revoke> <username>');
  process.exit(2);
}

try {
  process.loadEnvFile(join(import.meta.dirname, '..', '.env'));
} catch {
  // Fall back to the existing environment (e.g. CI) when there is no .env file.
}

const db = createPrismaClient();
try {
  const user = await db.user.findFirst({ where: { username: { equals: username, mode: 'insensitive' } } });
  if (!user) {
    console.error(`No account with username "${username}".`);
    process.exitCode = 1;
  } else {
    const role = action === 'grant' ? 'ADMIN' : 'USER';
    if (user.role === role) {
      console.log(`${user.username} already has role ${role}. Nothing to do.`);
    } else {
      await db.$transaction([
        db.user.update({ where: { id: user.id }, data: { role } }),
        db.auditLog.create({
          data: { actorId: null, action: `admin.role.${action}`, targetType: 'user', targetId: user.id, metadata: { from: user.role, to: role, via: 'cli' } },
        }),
      ]);
      console.log(`${user.username}: role ${user.role} -> ${role}.`);
    }
  }
} catch (err) {
  // Prisma errors can include the connection string; print only the message class.
  console.error(`Failed: ${err instanceof Error ? err.name : 'unknown error'}. Check that PostgreSQL is running and DATABASE_URL is set.`);
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
