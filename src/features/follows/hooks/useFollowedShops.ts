import { useCallback, useEffect, useReducer } from 'react';

import { useAuth } from '../../auth/hooks/useAuth';
import { resolveBackendUserDocumentId } from '../../auth/utils/resolveBackendUserDocumentId';
import { load, store, toggle } from '../followedShopsStore';

export function useFollowedShops() {
  const [, rerender] = useReducer((n: number) => n + 1, 0);
  const { isAuthenticated, user } = useAuth();
  const userId = isAuthenticated ? resolveBackendUserDocumentId(user) : undefined;

  useEffect(() => {
    store.listeners.add(rerender);
    void load(userId);
    return () => {
      store.listeners.delete(rerender);
    };
  }, [userId]);

  return {
    shops: store.shops,
    isLoading: store.isLoading,
    isLoaded: store.isLoaded,
    error: store.error,
    isFollowing: (sellerId: string) => store.ids.has(sellerId),
    isPending: (sellerId: string) => store.pending.has(sellerId),
    toggle: (sellerId: string) => toggle(userId, sellerId),
    reload: useCallback(() => load(userId, true), [userId]),
  };
}
