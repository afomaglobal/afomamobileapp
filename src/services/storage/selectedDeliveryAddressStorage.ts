import AsyncStorage from '@react-native-async-storage/async-storage';

import { STORAGE_KEYS } from '../../constants/storageKeys';
import type { SavedUserAddress } from '../api/usersApi';

/**
 * The chosen delivery address is kept per account. It used to live under a single shared key,
 * so on a shared phone the next account to sign in inherited the previous account's address.
 */
function storageKeyForUser(userId: string): string {
  return `${STORAGE_KEYS.selectedDeliveryAddress}.${userId}`;
}

async function removeLegacySharedKey(): Promise<void> {
  try {
    await AsyncStorage.removeItem(STORAGE_KEYS.selectedDeliveryAddress);
  } catch {
    // Best effort: the shared key is never read, only cleaned up.
  }
}

export async function loadSelectedDeliveryAddress(
  userId?: string | null,
): Promise<SavedUserAddress | null> {
  if (!userId) {
    return null;
  }

  try {
    await removeLegacySharedKey();
    const raw = await AsyncStorage.getItem(storageKeyForUser(userId));
    if (!raw) {
      return null;
    }

    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return null;
    }

    return parsed as SavedUserAddress;
  } catch {
    return null;
  }
}

export async function saveSelectedDeliveryAddress(
  userId: string | null | undefined,
  address: SavedUserAddress,
): Promise<void> {
  if (!userId) {
    return;
  }

  await AsyncStorage.setItem(storageKeyForUser(userId), JSON.stringify(address));
}

export async function clearSelectedDeliveryAddress(userId?: string | null): Promise<void> {
  if (!userId) {
    return;
  }

  await AsyncStorage.removeItem(storageKeyForUser(userId));
}
