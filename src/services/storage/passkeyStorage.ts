import AsyncStorage from '@react-native-async-storage/async-storage';

import { STORAGE_KEYS } from '../../constants/storageKeys';

/** Whether a passkey was added or used on this phone. Phones never say if there is one, so we remember it. */
export async function wasPasskeyUsed(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(STORAGE_KEYS.passkeyUsed)) === '1';
  } catch {
    return false;
  }
}

/** Never stops a sign-in: at worst the button is missing next time. */
export async function rememberPasskey(used: boolean): Promise<void> {
  try {
    await (used ? AsyncStorage.setItem(STORAGE_KEYS.passkeyUsed, '1') : AsyncStorage.removeItem(STORAGE_KEYS.passkeyUsed));
  } catch {
    // Nothing to do about it.
  }
}
