/**
 * Keeps the live app and the test app (AFOMATest) apart in eas.json, so a test build or test settings
 * can never be sent to the live app. Run before every live build, submit and update (`npm run check:release`),
 * and in `npm test` (src/app/config/releaseTargets.test.ts).
 */
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const LIVE_APP_ID = 'com.afomamarketplace.afomamobile';
export const TEST_APP_ID = `${LIVE_APP_ID}.test`;

/** Everything in eas.json that would mix the two apps up; empty when it is safe. */
export function releaseTargetProblems(eas) {
  const problems = [];
  const builds = eas?.build ?? {};
  const live = builds.production;

  if (!live) {
    problems.push('build.production is missing');
  } else {
    if (live.env?.APP_VARIANT) problems.push('build.production must not set APP_VARIANT (that builds the test app)');
    if (live.environment !== 'production') problems.push('build.production must use the "production" EAS environment');
    if (live.env?.EXPO_PUBLIC_APP_ENV !== 'production') problems.push('build.production must set EXPO_PUBLIC_APP_ENV=production');
    if (live.channel !== 'production') problems.push('build.production must use the "production" update channel');
  }

  for (const [name, profile] of Object.entries(builds)) {
    if (name === 'production') continue;
    if (profile.env?.APP_VARIANT !== 'test') problems.push(`build.${name} must set APP_VARIANT=test (it would build the live app)`);
    if (profile.environment === 'production') problems.push(`build.${name} must not use the "production" EAS environment`);
    if (profile.channel === 'production') problems.push(`build.${name} must not use the "production" update channel`);
  }

  const submitLive = eas?.submit?.production ?? {};
  const submitTest = eas?.submit?.test ?? {};
  if (submitLive.ios?.bundleIdentifier !== LIVE_APP_ID) problems.push(`submit.production.ios.bundleIdentifier must be ${LIVE_APP_ID}`);
  if (submitLive.android?.applicationId !== LIVE_APP_ID) problems.push(`submit.production.android.applicationId must be ${LIVE_APP_ID}`);
  if (submitLive.android?.track !== 'production') problems.push('submit.production.android.track must be "production"');
  if (submitTest.ios?.bundleIdentifier !== TEST_APP_ID) problems.push(`submit.test.ios.bundleIdentifier must be ${TEST_APP_ID}`);
  if (submitTest.android?.applicationId !== TEST_APP_ID) problems.push(`submit.test.android.applicationId must be ${TEST_APP_ID}`);
  if (submitTest.android?.track === 'production') problems.push('submit.test.android.track must not be "production"');
  if (submitLive.ios?.ascAppId && submitLive.ios.ascAppId === submitTest.ios?.ascAppId) {
    problems.push('submit.production and submit.test must point to different App Store Connect apps');
  }

  return problems;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const problems = releaseTargetProblems(JSON.parse(readFileSync('eas.json', 'utf8')));
  if (problems.length) {
    console.error('eas.json could send a test build to the live app:\n- ' + problems.join('\n- '));
    process.exit(1);
  }
  console.log('eas.json: live and test apps are kept apart.');
}
