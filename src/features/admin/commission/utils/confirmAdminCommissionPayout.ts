import { Alert } from 'react-native';

import { getErrorMessage } from '../../../../services/api/errors';
import { payoutPlanText } from '../../../payout/utils/payoutAccount';
import { postAdminCommissionPay } from '../api/adminCommissionApi';
import type { AdminCommissionDisplayRow } from '../types/adminCommission';

/** Asks the server what paying does (transfer, link or on hold), shows it, and pays on a yes. */
export async function confirmAdminCommissionPayout(
  row: AdminCommissionDisplayRow,
  pay: () => Promise<boolean>,
): Promise<void> {
  try {
    const plan = await postAdminCommissionPay(row.commissionId, true);
    const text = payoutPlanText(plan, `order ${row.orderDisplayId} (all their items in it)`);
    if (!text.confirmLabel) {
      Alert.alert(text.title, text.description);
      return;
    }
    Alert.alert(text.title, text.description, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: text.confirmLabel,
        onPress: () => {
          void pay().then((sent) => {
            if (sent && text.done) {
              Alert.alert('Done', text.done);
            }
          });
        },
      },
    ]);
  } catch (error) {
    Alert.alert('Payout Not Ready', getErrorMessage(error, 'Could not prepare the payout. Please try again.'));
  }
}
