/** `npm test` (also run in every EAS build): every src/**\/*.test.ts, with Node's test runner through tsx. */
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';

const files = readdirSync('src', { recursive: true })
  .filter((file) => /\.test\.tsx?$/.test(file))
  .map((file) => join('src', file));
if (!files.length) {
  throw new Error('No tests found under src/');
}

const result = spawnSync('npx', ['tsx', '--test', ...files], { stdio: 'inherit', shell: process.platform === 'win32' });
process.exit(result.status ?? 1);
