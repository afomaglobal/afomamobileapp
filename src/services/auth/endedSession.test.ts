import '../../testing/nativeStub';

import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import axios from 'axios';

import { checkSessionEnded, onSessionEnded } from './endedSession';

let asked = 0;
let signedOut = 0;
let token: string | null = null;
let answer: () => { status: number; data: unknown };
axios.defaults.adapter = async (config) => {
  asked += 1;
  return { ...answer(), statusText: '', headers: {}, config };
};
onSessionEnded(async () => {
  signedOut += 1;
}, () => token);
beforeEach(() => {
  asked = signedOut = 0;
});

test('A session that ended elsewhere signs out here, and is asked about once', async () => {
  token = 'old';
  answer = () => ({ status: 401, data: { code: 'SIGNED_OUT' } });
  await Promise.all([checkSessionEnded(), checkSessionEnded(), checkSessionEnded()]);
  assert.deepEqual([asked, signedOut], [1, 1]);
});

test('Any other refusal, or no connection, keeps the person signed in', async () => {
  token = 'good';
  const answers = [
    () => ({ status: 200, data: { hasPassword: false } }),
    () => ({ status: 401, data: { message: '?' } }),
    () => ({ status: 500, data: {} }),
    () => {
      throw new Error('offline');
    },
  ];
  for (answer of answers) await checkSessionEnded();
  assert.deepEqual([asked, signedOut], [4, 0]);
});

test('Someone who signed in again meanwhile, or is a guest, is left alone', async () => {
  token = 'ending';
  answer = () => {
    token = 'new';
    return { status: 401, data: { code: 'SIGNED_OUT' } };
  };
  await checkSessionEnded();
  token = null;
  await checkSessionEnded();
  assert.deepEqual([asked, signedOut], [1, 0]);
});
