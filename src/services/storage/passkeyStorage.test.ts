import assert from 'node:assert/strict';
import Module from 'node:module';
import { test } from 'node:test';

const memory = new Map<string, string>();
const storage = {
  getItem: async (key: string) => memory.get(key) ?? null,
  setItem: async (key: string, value: string) => void memory.set(key, value),
  removeItem: async (key: string) => void memory.delete(key),
};
const loader = Module as unknown as { _load: (request: string, ...rest: unknown[]) => unknown };
const load = loader._load;
loader._load = function (request: string, ...rest: unknown[]) {
  return request === '@react-native-async-storage/async-storage'
    ? { __esModule: true, default: storage }
    : load.call(this, request, ...rest);
};

const { rememberPasskey, wasPasskeyUsed } = require('./passkeyStorage');

test('The passkey button shows only after one was added or used on this phone', async () => {
  assert.equal(await wasPasskeyUsed(), false);
  await rememberPasskey(true);
  assert.equal(await wasPasskeyUsed(), true);
  await rememberPasskey(false);
  assert.equal(await wasPasskeyUsed(), false);
});

test('Storage trouble never stops a sign-in', async () => {
  storage.getItem = storage.setItem = async () => {
    throw new Error('full');
  };
  await rememberPasskey(true);
  assert.equal(await wasPasskeyUsed(), false);
});
