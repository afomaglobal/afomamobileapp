/**
 * `npm run update:live` runs this on the exported bundle before publishing: the live update must not contain
 * staging or development addresses (those come only from the preview EAS environment's EXPO_PUBLIC_* values).
 * Usage: node tools/scan-export-for-stg-hosts.mjs dist
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const STG_URLS = ['https://development.afomamarketplace.com', 'https://staging.afomamarketplace.com'];

const dir = process.argv[2] || 'dist';
if (!statSync(dir, { throwIfNoEntry: false })?.isDirectory()) {
  console.error(`No export folder "${dir}" to check.`);
  process.exit(1);
}

const hits = [];
for (const file of readdirSync(dir, { recursive: true })) {
  const path = join(dir, String(file));
  if (!statSync(path).isFile() || /\.(png|jpe?g|gif|webp|ttf|otf|wav|mp3|mp4)$/i.test(path)) continue;
  const text = readFileSync(path, 'latin1');
  for (const url of STG_URLS) {
    if (text.includes(url)) hits.push(`${path}: ${url}`);
  }
}

if (hits.length) {
  console.error('The live update contains test addresses, so it was not published:\n- ' + hits.join('\n- '));
  process.exit(1);
}
console.log(`${dir}: no staging or development addresses.`);
