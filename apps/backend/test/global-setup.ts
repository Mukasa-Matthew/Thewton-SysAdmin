import { execFileSync } from 'node:child_process';
import path from 'node:path';

export default async function globalSetup(): Promise<void> {
  process.env.DATABASE_URL ??= 'postgresql://aina:aina@localhost:5432/aina_test';

  const backendRoot = path.resolve(__dirname, '..');

  execFileSync(path.join(backendRoot, 'node_modules', '.bin', 'prisma'), ['migrate', 'deploy'], {
    cwd: backendRoot,
    env: process.env,
    stdio: 'inherit',
  });
}
