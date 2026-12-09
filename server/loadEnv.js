import { existsSync } from 'node:fs';
import { join } from 'node:path';

export function loadLocalEnv(projectRoot) {
  const envPath = join(projectRoot, '.env');
  if (!existsSync(envPath)) return;

  const existingEntries = Object.entries(process.env).filter(([, value]) => value != null);
  process.loadEnvFile(envPath);

  for (const [key, value] of existingEntries) {
    process.env[key] = value;
  }
}
