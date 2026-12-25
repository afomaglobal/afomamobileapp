import { useCallback, useMemo, useState } from 'react';
import { Alert } from 'react-native';
import { getErrorMessage } from '../../../../services/api/errors';
import type { AdminProductCardActionId } from '../../product-management/components/AdminProductCardActionsMenu';
import type { AdminNavigation } from '../../navigation/adminTypes';
import {
  changeAdminSellerApprovalStatus,
  deleteAdminSeller,
  updateAdminSellerShopVisibility,
} from '../api/adminSellerManagementApi';
import type { AdminSellerListItem } from '../types/adminSellerManagement';
import { buildAdminSellerCardActions } from '../utils/adminSellerCardActions';
import { resolveAdminSellerChangeStatusPayload } from '../utils/adminSellerApproval';
import { shopName } from '../utils/adminSellerList';
import { requestAdminSellerListRefresh } from '../state/adminSellerListRefresh';

export function useAdminSellerCardActions(
  navigation: AdminNavigation,
  onListChanged: () => void,
) {
  const [menuSeller, setMenuSeller] = useState<AdminSellerListItem | null>(null);
  const [busySellerId, setBusySellerId] = useState<string | null>(null);

  const menuActions = useMemo(
    () => (menuSeller ? buildAdminSellerCardActions(menuSeller) : []),
    [menuSeller],
  );

  const openMenu = useCallback((seller: AdminSellerListItem) => {
    setMenuSeller(seller);
  }, []);

  const closeMenu = useCallback(() => {
    setMenuSeller(null);
  }, []);

  const runWithBusy = useCallback(async (sellerId: string, task: () => Promise<void>) => {
    setBusySellerId(sellerId);
    try {
      await task();
    } finally {
      setBusySellerId(null);
    }
  }, []);

  const handleView = useCallback(
    (seller: AdminSellerListItem) => {
      if (!seller._id) {
        return;
      }

      navigation.navigate('AdminSellerDetail', {
        sellerId: seller._id,
        initialSeller: seller,
      });
    },
    [navigation],
  );

  const handleEdit = useCallback(
    (seller: AdminSellerListItem) => {
      if (!seller._id) {
        return;
      }

      navigation.navigate('AdminSellerBasicInformationEdit', {
        sellerId: seller._id,
        initialSeller: seller,
      });
    },
    [navigation],
  );

  const handleVisibilityChange = useCallback(
    (seller: AdminSellerListItem, nextVisible: boolean) => {
      const sellerId = seller._id;
      if (!sellerId) {
        return;
      }

      const sellerName = shopName(seller);

      const applyChange = () => {
        void runWithBusy(sellerId, async () => {
          try {
            await updateAdminSellerShopVisibility(sellerId, nextVisible ? 1 : 0);
            requestAdminSellerListRefresh();
            onListChanged();
          } catch (err) {
            Alert.alert('Update failed', getErrorMessage(err, 'Failed to update shop visibility'));
          }
        });
      };

      if (!nextVisible) {
        Alert.alert(
          'Turn this shop off?',
          `Buyers won't see ${sellerName} until you turn it on again.`,
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Turn Off', style: 'destructive', onPress: applyChange },
          ],
        );
        return;
      }

      applyChange();
    },
    [onListChanged, runWithBusy],
  );

  const handleReview = useCallback(
    (seller: AdminSellerListItem, decision: 'Approved' | 'Disapproved') => {
      const sellerId = seller._id;
      if (!sellerId) {
        return;
      }

      const save = () => {
        void runWithBusy(sellerId, async () => {
          try {
            await changeAdminSellerApprovalStatus(sellerId, resolveAdminSellerChangeStatusPayload(decision));
            requestAdminSellerListRefresh();
            onListChanged();
          } catch (err) {
            Alert.alert('Update failed', getErrorMessage(err, 'Failed to update approval status'));
          }
        });
      };

      if (decision === 'Approved') {
        save();
        return;
      }

      Alert.alert(
        'Disapprove seller?',
        `${shopName(seller)} can't sell on AFOMA, and the account goes back to a shopper account. The seller gets an email.`,
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Disapprove', style: 'destructive', onPress: save },
        ],
      );
    },
    [onListChanged, runWithBusy],
  );

  const handleDelete = useCallback(
    (seller: AdminSellerListItem) => {
      const sellerId = seller._id;
      if (!sellerId) {
        return;
      }

      const sellerName = shopName(seller);

      Alert.alert(
        'Delete seller?',
        `This will permanently remove ${sellerName}. This action cannot be undone.`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Delete',
            style: 'destructive',
            onPress: () => {
              void runWithBusy(sellerId, async () => {
                try {
                  await deleteAdminSeller(sellerId);
                  requestAdminSellerListRefresh();
                  onListChanged();
                } catch (err) {
                  Alert.alert('Delete failed', getErrorMessage(err, 'Failed to delete seller'));
                }
              });
            },
          },
        ],
      );
    },
    [onListChanged, runWithBusy],
  );

  const handleMenuAction = useCallback(
    (actionId: AdminProductCardActionId) => {
      const seller = menuSeller;
      closeMenu();

      if (!seller) {
        return;
      }

      switch (actionId) {
        case 'view':
          handleView(seller);
          break;
        case 'edit':
          handleEdit(seller);
          break;
        case 'approvalApproved':
          handleReview(seller, 'Approved');
          break;
        case 'approvalDisapproved':
          handleReview(seller, 'Disapproved');
          break;
        case 'delete':
          handleDelete(seller);
          break;
        default:
          break;
      }
    },
    [closeMenu, handleDelete, handleEdit, handleReview, handleView, menuSeller],
  );

  return {
    menuSeller,
    menuActions,
    openMenu,
    closeMenu,
    handleMenuAction,
    handleView,
    handleShop: handleVisibilityChange,
    busySellerId,
  };
}
