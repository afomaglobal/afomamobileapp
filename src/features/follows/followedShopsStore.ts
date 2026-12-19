import { Alert } from 'react-native';

import { getErrorMessage } from '../../services/api/errors';
import { followShop, getFollowedShops, unfollowShop, type FollowedShop } from '../../services/api/followsApi';
import { syncDevicePushRegistration } from '../../services/push/pushNotifications';

/** One list for every Follow button and the Following screen. */
export const store = {
  userId: undefined as string | undefined,
  shops: [] as FollowedShop[],
  ids: new Set<string>(),
  isLoading: false,
  isLoaded: false,
  error: null as string | null,
  /** Shop id -> what it is being changed to. */
  pending: new Map<string, boolean>(),
  /** Finished follows and unfollows. */
  changes: 0,
  listeners: new Set<() => void>(),
};

const emit = () => store.listeners.forEach((listener) => listener());

function show(sellerId: string, following: boolean) {
  if (following) {
    store.ids.add(sellerId);
  } else {
    store.ids.delete(sellerId);
  }
}

export async function load(userId: string | undefined, force = false): Promise<void> {
  if (userId !== store.userId) {
    Object.assign(store, {
      userId,
      shops: [],
      ids: new Set(),
      isLoading: false,
      isLoaded: false,
      error: null,
      pending: new Map(),
    });
    emit();
  }
  if (!userId || store.isLoading || (store.isLoaded && !force)) {
    return;
  }

  store.isLoading = true;
  store.error = null;
  emit();
  const { changes } = store;
  try {
    const shops = await getFollowedShops();
    if (store.userId !== userId) return;
    // Followed or unfollowed while this was loading: the list may be from before that.
    if (store.changes !== changes) {
      store.isLoading = false;
      return load(userId, true);
    }
    store.shops = shops;
    store.ids = new Set(shops.map(({ shop }) => shop._id ?? ''));
    store.pending.forEach((following, id) => show(id, following));
    store.isLoaded = true;
  } catch (caught) {
    if (store.userId !== userId) return;
    store.error = getErrorMessage(caught, 'Failed to load the shops you follow');
  }
  store.isLoading = false;
  emit();
}

export async function toggle(userId: string | undefined, sellerId: string): Promise<void> {
  const { pending } = store;
  if (!userId || pending.has(sellerId)) {
    return;
  }
  const wasFollowing = store.ids.has(sellerId);

  // Shown straight away, put back if it fails.
  pending.set(sellerId, !wasFollowing);
  show(sellerId, !wasFollowing);
  emit();
  try {
    if (wasFollowing) {
      await unfollowShop(sellerId);
    } else {
      await followShop(sellerId);
      // Asks for notifications the first time; without them, alerts still show in the bell.
      void syncDevicePushRegistration(userId).catch(() => undefined);
    }
  } catch (caught) {
    // Unless another account signed in meanwhile: then this isn't its list.
    if (store.pending === pending) show(sellerId, wasFollowing);
    Alert.alert('Something went wrong', getErrorMessage(caught, 'Please try again.'));
  } finally {
    pending.delete(sellerId);
    store.changes += 1;
    emit();
  }
}
