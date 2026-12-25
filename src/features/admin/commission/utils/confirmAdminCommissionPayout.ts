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
    const what = row.orderId ? `order ${row.orderDisplayId} (all their items in it)` : row.source;
    const text = payoutPlanText(plan, what);
    const description = [text.description, ...(row.warnings ?? [])].join('\n\n');
    if (!text.confirmLabel) {
      Alert.alert(text.title, description);
      return;
    }
    Alert.alert(text.title, description, [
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
