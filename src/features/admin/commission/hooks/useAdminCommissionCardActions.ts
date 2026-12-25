import { useCallback, useState } from 'react';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import type { AdminProductCardActionId } from '../../product-management/components/AdminProductCardActionsMenu';
import type { AdminStackParamList } from '../../navigation/adminTypes';
import type { AdminCommissionDisplayRow } from '../types/adminCommission';
import {
  buildAdminCommissionCardActions,
  getAdminCommissionMenuTitle,
} from '../utils/adminCommissionCardActions';
import { confirmAdminCommissionPayout } from '../utils/confirmAdminCommissionPayout';

type AdminNavigation = NativeStackNavigationProp<AdminStackParamList>;

interface UseAdminCommissionCardActionsOptions {
  onPay: (row: AdminCommissionDisplayRow) => Promise<boolean>;
  onChangeStatus: (row: AdminCommissionDisplayRow) => void;
}

export function useAdminCommissionCardActions(
  navigation: AdminNavigation,
  { onPay, onChangeStatus }: UseAdminCommissionCardActionsOptions,
) {
  const [menuRow, setMenuRow] = useState<AdminCommissionDisplayRow | null>(null);

  const handleView = useCallback(
    (row: AdminCommissionDisplayRow) => {
      navigation.navigate('AdminCommissionDetail', {
        commissionId: row.commissionId,
        displayType: row.type,
        initialRow: row,
      });
    },
    [navigation],
  );

  const handleMenuAction = useCallback(
    (actionId: AdminProductCardActionId) => {
      const row = menuRow;
      setMenuRow(null);

      if (!row) {
        return;
      }

      switch (actionId) {
        case 'view':
          handleView(row);
          break;
        case 'preview':
          void confirmAdminCommissionPayout(row, () => onPay(row));
          break;
        case 'edit':
          onChangeStatus(row);
          break;
        default:
          break;
      }
    },
    [handleView, menuRow, onChangeStatus, onPay],
  );

  return {
    menuRow,
    menuActions: menuRow ? buildAdminCommissionCardActions(menuRow) : [],
    menuTitle: menuRow ? getAdminCommissionMenuTitle(menuRow) : undefined,
    openMenu: setMenuRow,
    closeMenu: () => setMenuRow(null),
    handleView,
    handleMenuAction,
  };
}
