import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { LIVE_APP_ID, TEST_APP_ID, releaseTargetProblems } from '../../../tools/releaseTargets.mjs';

const eas = JSON.parse(readFileSync('eas.json', 'utf8'));
const copy = () => JSON.parse(JSON.stringify(eas));

test('eas.json keeps the live and test apps apart', () => {
  assert.deepEqual(releaseTargetProblems(eas), []);
});

test('live Android submits go to the Production track', () => {
  assert.equal(eas.submit.production.android.track, 'production');
  assert.equal(eas.submit.production.android.applicationId, LIVE_APP_ID);
  assert.equal(eas.submit.test.android.applicationId, TEST_APP_ID);
});

test('a live build with the test variant is refused', () => {
  const broken = copy();
  broken.build.production.env.APP_VARIANT = 'test';
  assert.ok(releaseTargetProblems(broken).some((p) => p.includes('APP_VARIANT')));
});

test('a test build profile pointed at production is refused', () => {
  const broken = copy();
  broken.build.test.environment = 'production';
  broken.build.test.channel = 'production';
  assert.equal(releaseTargetProblems(broken).filter((p) => p.startsWith('build.test')).length, 2);
});

test('submitting the test app to the live store listing is refused', () => {
  const broken = copy();
  broken.submit.test.ios.ascAppId = broken.submit.production.ios.ascAppId;
  broken.submit.test.android.applicationId = LIVE_APP_ID;
  assert.equal(releaseTargetProblems(broken).length, 2);
});
