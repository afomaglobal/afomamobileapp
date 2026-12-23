import { useCallback } from 'react';
import { Alert } from 'react-native';

import { getErrorMessage } from '../../../../services/api/errors';
import { setAdminAffiliateStatus } from '../api/adminUserManagementApi';
import { requestAdminUserListRefresh } from '../state/adminUserListRefresh';
import { setAdminUserSessionPatch } from '../state/adminUserSessionPatch';
import type { AdminUserListItem } from '../types/adminUserManagement';
import { formatAdminUserDisplayName } from '../utils/adminUserRoleOptions';

interface UseAffiliateReviewOptions {
  onDone: () => void;
  onError: (message: string) => void;
}

/** Asks, then approves or disapproves an affiliate. They get an email. */
export function useAffiliateReview({ onDone, onError }: UseAffiliateReviewOptions) {
  return useCallback(
    (user: AdminUserListItem, status: 'Approved' | 'Disapproved') => {
      const approve = status === 'Approved';
      const save = async () => {
        try {
          await setAdminAffiliateStatus(user._id, status);
          setAdminUserSessionPatch(user._id, { affiliateStatus: status });
          requestAdminUserListRefresh();
          onDone();
        } catch (err) {
          onError(getErrorMessage(err, 'Failed to update the affiliate'));
        }
      };

      Alert.alert(
        approve ? 'Approve affiliate?' : 'Disapprove affiliate?',
        `${formatAdminUserDisplayName(user)}: ${
          approve
            ? 'they can create coupons that work in every shop.'
            : "their coupons stop working and they can't create new ones."
        } They get an email.`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: approve ? 'Approve' : 'Disapprove',
            style: approve ? 'default' : 'destructive',
            onPress: () => void save(),
          },
        ],
      );
    },
    [onDone, onError],
  );
}
