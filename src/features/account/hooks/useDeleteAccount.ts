import { useCallback, useState } from 'react';
import { Alert } from 'react-native';

import { deleteMySellerAccount } from '../../../services/api/sellersApi';
import { deleteUserAccount } from '../../../services/api/usersApi';
import { useAuth } from '../../auth/hooks/useAuth';
import { resolveBackendUserDocumentId } from '../../auth/utils/resolveBackendUserDocumentId';
import {
  BUYER_ACCOUNT_DELETE_MESSAGE,
  isSellerAccountDeletion,
  SELLER_ACCOUNT_DELETE_MESSAGE,
} from '../utils/accountDeletion';

export function useDeleteAccount(userId: string | undefined) {
  const { logout, user } = useAuth();
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isSeller = isSellerAccountDeletion(user);

  const confirmAndDelete = useCallback(() => {
    const resolvedUserId = userId ?? resolveBackendUserDocumentId(user);
    if (!resolvedUserId && !isSeller) {
      return;
    }
    if (isDeleting) {
      return;
    }

    Alert.alert(
      isSeller ? 'Delete seller account' : 'Delete account',
      isSeller ? SELLER_ACCOUNT_DELETE_MESSAGE : BUYER_ACCOUNT_DELETE_MESSAGE,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              setIsDeleting(true);
              setError(null);
              try {
                if (isSeller) {
                  await deleteMySellerAccount(user?.accessToken);
                } else {
                  await deleteUserAccount(resolvedUserId!, user?.accessToken);
                }
                await logout();
              } catch (err) {
                setError(err instanceof Error ? err.message : 'Failed to delete account');
              } finally {
                setIsDeleting(false);
              }
            })();
          },
        },
      ],
    );
  }, [isDeleting, isSeller, logout, user, userId]);

  return {
    confirmAndDelete,
    isDeleting,
    error,
    isSellerDeletion: isSeller,
    clearError: () => setError(null),
  };
}
