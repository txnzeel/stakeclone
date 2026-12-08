import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

// The monorepo keeps a single .env at the repository root. Imported first by main.ts so the
// variables exist before any other module is evaluated (ESM evaluates imports before the body).
const rootEnv = resolve(import.meta.dirname, '../../../.env');
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);
