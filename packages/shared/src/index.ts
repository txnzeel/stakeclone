import { z } from 'zod';

/** Status of a single dependency inside a health report. */
export const healthCheckStatusSchema = z.enum(['up', 'down']);
export type HealthCheckStatus = z.infer<typeof healthCheckStatusSchema>;

export const dependencyHealthSchema = z.object({
  status: healthCheckStatusSchema,
  latencyMs: z.number().nonnegative().optional(),
  error: z.string().optional(),
});
export type DependencyHealth = z.infer<typeof dependencyHealthSchema>;

/** Shape returned by every service's health endpoint. */
export const healthReportSchema = z.object({
  service: z.string(),
  status: z.enum(['ok', 'degraded']),
  timestamp: z.iso.datetime(),
  checks: z.record(z.string(), dependencyHealthSchema).default({}),
});
export type HealthReport = z.infer<typeof healthReportSchema>;

/**
 * Stakeclone is demo-only. Balances are play-money credits and are never
 * convertible to or from real currency.
 */
export const DEMO_CURRENCY = 'DEMO_CREDITS' as const;

/** Public product name. Original brand; the repository keeps its working name. */
export const BRAND_NAME = 'Verdant';

export * from './money.js';
export * from './schemas.js';
export * from './catalog.js';
export * from './progression.js';
export * from './dto.js';
