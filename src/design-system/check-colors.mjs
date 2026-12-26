/**
 * `npm run check:colors`: fails when a colour code is written outside src/design-system/colors.ts.
 * Use `colors.<role>` from the design system instead.
 * Also fails when a screen takes Text or TextInput from 'react-native', which would miss the app's font.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

const SOURCE = 'src/design-system/colors.ts';

/** Files that may keep their own codes. */
const ALLOWED = new Set([
  SOURCE,
  'src/features/products/utils/colorSwatches.ts', // real colours of products
  'src/features/categories/utils/categoryBannerTheme.ts', // shown while a category photo loads
  'src/features/orders/utils/orderReceiptHtml.ts', // printed receipt, black and grey
  'src/features/checkout/components/ApplePayMark.tsx', // Apple's brand
  'src/features/checkout/components/PayPalMark.tsx', // PayPal's brand
  'src/features/auth/components/GoogleMark.tsx', // Google's brand
  'src/features/auth/components/AppleMark.tsx', // Apple's rules: black or white only
  'src/features/shop/components/SellerSocialLinksRow.tsx', // social networks' brands
]);
const ALLOWED_CODES = {
  'src/features/checkout/screens/CheckoutScreen.tsx': ['#003087'], // PayPal
  'src/features/admin/home-content/utils/homeMediaSpecs.ts': ['#0f766e'], // start of the admin's own colour picker
};

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(',');
const approved = new Set([...readFileSync(SOURCE, 'utf8').matchAll(/#[0-9a-f]{6}/gi)].map((m) => rgb(m[0])));
approved.add('0,0,0').add('255,255,255');

const files = execFileSync('git', ['ls-files', '-co', '--exclude-standard', '-z', 'src', 'App.tsx'], { encoding: 'utf8' })
  .split('\0')
  .filter((f) => /\.tsx?$/.test(f) && !ALLOWED.has(f) && existsSync(f));

const problems = [];
const OWN_TEXT = new Set(['src/components/ui/nativeText.tsx', 'src/components/ui/AppText.tsx']);
for (const file of files) {
  const source = readFileSync(file, 'utf8');
  const native = source.match(/import \{([^}]*)\} from 'react-native';/)?.[1] ?? '';
  if (!OWN_TEXT.has(file) && native.split(',').some((name) => /^\s*(Text|TextInput)\s*$/.test(name))) {
    problems.push(`${file}  Text/TextInput from 'react-native': use components/ui/nativeText`);
  }
  source.split(/\r?\n/).forEach((line, i) => {
    for (const [code] of line.matchAll(/(?<![&\w])#(?:[0-9a-f]{8}|[0-9a-f]{6})\b/gi)) {
      if (!(ALLOWED_CODES[file] ?? []).includes(code.toLowerCase())) problems.push(`${file}:${i + 1}  ${code}`);
    }
    for (const m of line.matchAll(/rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/gi)) {
      if (!approved.has(m.slice(1, 4).join(','))) problems.push(`${file}:${i + 1}  ${m[0]}…)`);
    }
  });
}

if (problems.length) {
  console.error(`Outside the design system (${problems.length}):\n  ${problems.join('\n  ')}\nUse colors.<role> instead.`);
  process.exit(1);
}
console.log(`Design OK: ${files.length} files use the shared colours and fonts.`);
