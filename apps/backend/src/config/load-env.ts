import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Loads apps/backend/.env for local (non-container) runs. Real environment
 * variables always win, so containers and CI are unaffected.
 */
export function loadEnvFile(): void {
  const envPath = resolve(process.cwd(), '.env');

  if (existsSync(envPath)) {
    process.loadEnvFile(envPath);
  }
}
