import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react';
import { Alert } from 'react-native';
import { useNavigation } from '@react-navigation/native';

import { getErrorMessage } from '../../services/api/errors';
import {
  addToWishlist,
  getWishlist,
  removeFromWishlist,
  type WishlistRow,
} from '../../services/api/wishlistApi';
import { useAuth } from '../auth/hooks/useAuth';
import { openAuthLogin } from '../auth/utils/authNavigation';
import { resolveAuthUserId } from '../auth/utils/resolveAuthUserId';

interface WishlistState {
  userId?: string;
  /** Saved product ids. */
  ids: ReadonlySet<string>;
  rows: WishlistRow[];
  status: 'idle' | 'loading' | 'ready' | 'error';
}

/** Shared by every heart and the wishlist screen: one fetch per signed-in user. */
let state: WishlistState = { ids: new Set(), rows: [], status: 'idle' };
const listeners = new Set<() => void>();
const pending = new Set<string>();
const NO_ROWS: WishlistRow[] = [];

function setState(next: Partial<WishlistState>) {
  state = { ...state, ...next };
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const getState = () => state;

async function load(userId: string) {
  setState(
    state.userId === userId
      ? { status: 'loading' }
      : { userId, ids: new Set(), rows: [], status: 'loading' },
  );
  try {
    const rows = (await getWishlist(userId)).filter((row) => row?.product?._id);
    if (state.userId === userId) {
      setState({ rows, ids: new Set(rows.map((row) => String(row.product._id))), status: 'ready' });
    }
  } catch {
    if (state.userId === userId) {
      setState({ status: 'error' });
    }
  }
}

function setSaved(productId: string, saved: boolean) {
  const ids = new Set(state.ids);
  if (saved) {
    ids.add(productId);
  } else {
    ids.delete(productId);
  }
  setState({ ids });
}

export function useWishlist() {
  const navigation = useNavigation();
  const { user, isAuthenticated } = useAuth();
  const userId = isAuthenticated ? resolveAuthUserId(user) : undefined;
  const current = useSyncExternalStore(subscribe, getState, getState);
  const isMine = Boolean(userId) && current.userId === userId;

  useEffect(() => {
    if (userId && state.userId !== userId) {
      void load(userId);
    }
  }, [userId]);

  const reload = useCallback(() => {
    if (userId && !(state.userId === userId && state.status === 'loading')) {
      void load(userId);
    }
  }, [userId]);

  const toggle = useCallback(
    async (productId: string) => {
      if (!userId) {
        openAuthLogin(navigation);
        return;
      }
      if (pending.has(productId)) {
        return;
      }
      const saved = state.ids.has(productId);
      pending.add(productId);
      setSaved(productId, !saved);
      try {
        await (saved ? removeFromWishlist(userId, productId) : addToWishlist(userId, productId));
      } catch (error) {
        if (state.userId === userId) {
          setSaved(productId, saved);
        }
        Alert.alert('Wishlist', getErrorMessage(error, 'Could not update your wishlist. Please try again.'));
      } finally {
        pending.delete(productId);
      }
    },
    [navigation, userId],
  );

  const rows = useMemo(
    () => (isMine ? current.rows.filter((row) => current.ids.has(String(row.product._id))) : NO_ROWS),
    [current, isMine],
  );

  return {
    isSaved: (productId?: string) => isMine && Boolean(productId) && current.ids.has(String(productId)),
    rows,
    status: isMine ? current.status : 'idle',
    toggle,
    reload,
  };
}
