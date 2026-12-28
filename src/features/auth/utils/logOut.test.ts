import assert from 'node:assert/strict';
import { test } from 'node:test';

import { logOutToHome, onLogOut } from './logOut';

test('goodbye, then signed out, then Home, and only then the goodbye goes', async () => {
  const steps: string[] = [];
  const stop = onLogOut((name) => steps.push(name === null ? 'goodbye gone' : `goodbye ${name}`));
  const person = {
    firstName: ' Ada ',
    logout: async () => void steps.push('signed out'),
    goHome: () => void steps.push('home'),
  };
  const started = Date.now();
  // A second tap does nothing.
  await Promise.all([logOutToHome(person, 60), logOutToHome(person, 60)]);
  stop();
  assert.deepEqual(steps, ['goodbye Ada', 'signed out', 'home', 'goodbye gone']);
  assert.ok(Date.now() - started >= 50, 'stays long enough to be seen');
});

test('the goodbye also goes when signing out fails, and logging out can be tried again', async () => {
  const seen: Array<string | null> = [];
  const stop = onLogOut((name) => seen.push(name));
  const goHome = () => assert.fail('still signed in');
  const logout = () => Promise.reject(new Error('storage'));
  await assert.rejects(logOutToHome({ logout, goHome }, 0));
  await assert.rejects(logOutToHome({ logout, goHome }, 0));
  stop();
  assert.deepEqual(seen, ['', null, '', null]);
});
