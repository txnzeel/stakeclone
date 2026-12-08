import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/prisma/client.js';

// Models, enums and the Prisma namespace (TransactionClient, error classes, input types).
export * from './generated/prisma/client.js';

/** Create a Prisma client for the given connection string (defaults to DATABASE_URL). */
export function createPrismaClient(connectionString = process.env.DATABASE_URL): PrismaClient {
  if (!connectionString) {
    throw new Error('DATABASE_URL is not set');
  }
  const adapter = new PrismaPg({ connectionString });
  return new PrismaClient({ adapter });
}
