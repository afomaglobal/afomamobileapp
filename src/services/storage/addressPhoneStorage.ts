import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * The backend's saved-address records have no phone field, so the phone entered with each
 * address is kept on the device, per account and per address id.
 */
const PHONES_KEY = 'afoma.addressPhones';

function storageKeyForUser(userId: string): string {
  return `${PHONES_KEY}.${userId}`;
}

export type AddressPhones = Record<string, string>;

export async function loadAddressPhones(userId?: string | null): Promise<AddressPhones> {
  if (!userId) {
    return {};
  }

  try {
    const raw = await AsyncStorage.getItem(storageKeyForUser(userId));
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? (parsed as AddressPhones) : {};
  } catch {
    return {};
  }
}

export async function saveAddressPhone(
  userId: string | null | undefined,
  addressId: string | undefined,
  phone: string,
): Promise<void> {
  if (!userId || !addressId) {
    return;
  }

  const phones = await loadAddressPhones(userId);
  await AsyncStorage.setItem(
    storageKeyForUser(userId),
    JSON.stringify({ ...phones, [addressId]: phone.trim() }),
  );
}

export async function removeAddressPhone(
  userId: string | null | undefined,
  addressId: string | undefined,
): Promise<void> {
  if (!userId || !addressId) {
    return;
  }

  const { [addressId]: _removed, ...rest } = await loadAddressPhones(userId);
  await AsyncStorage.setItem(storageKeyForUser(userId), JSON.stringify(rest));
}
