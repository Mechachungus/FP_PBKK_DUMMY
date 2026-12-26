import { execSync } from 'child_process';
import { existsSync } from 'fs';
import { resolve } from 'path';

export default function globalSetup() {
  if (existsSync(resolve(__dirname, '..', '.env'))) {
    process.loadEnvFile(resolve(__dirname, '..', '.env'));
  }

  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL || 'file:./test.db';
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET =
    process.env.JWT_SECRET || 'test-jwt-access-secret-minimum-32-chars';
  process.env.JWT_REFRESH_SECRET =
    process.env.JWT_REFRESH_SECRET || 'test-jwt-refresh-secret-minimum-32-chars';

  execSync('pnpm prisma migrate deploy', {
    cwd: resolve(__dirname, '..'),
    env: { ...process.env },
    stdio: 'inherit',
  });
}
