import { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';

import { getPayoutAccount } from '../api/payoutAccountApi';

/** True once we know AFOMA pays this seller by hand: no automatic payouts in their country and no payout account. */
export function usePaidByHand(enabled: boolean): boolean {
  const [byHand, setByHand] = useState(false);

  useFocusEffect(
    useCallback(() => {
      if (!enabled) {
        return;
      }
      getPayoutAccount()
        .then(({ automatic, account }) => setByHand(!automatic && !account))
        .catch(() => undefined); // the payout account card shows the problem
    }, [enabled]),
  );

  return byHand;
}
