import { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';

import { getErrorMessage } from '../../../services/api/errors';
import { getPayoutAccount } from '../api/payoutAccountApi';

export interface PaidByHand {
  /**
   * True when AFOMA pays this seller by hand: no automatic payouts in their country and no payout account.
   * Undefined while loading, null when it couldn't be loaded.
   */
  byHand: boolean | null | undefined;
  error: string | null;
  retry: () => void;
}

/** Coming back to the screen checks again, without hiding what is already known. */
export function usePaidByHand(enabled: boolean): PaidByHand {
  const [byHand, setByHand] = useState<boolean | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [tries, setTries] = useState(0);

  useFocusEffect(
    useCallback(() => {
      if (!enabled) {
        return undefined;
      }
      let current = true;
      getPayoutAccount()
        .then(({ automatic, account }) => {
          if (current) {
            setByHand(!automatic && !account);
            setError(null);
          }
        })
        .catch((problem) => {
          if (current) {
            setByHand((known) => (known === undefined ? null : known));
            setError(getErrorMessage(problem));
          }
        });
      return () => {
        current = false;
      };
    }, [enabled, tries]),
  );

  const retry = useCallback(() => {
    setByHand(undefined);
    setError(null);
    setTries((count) => count + 1);
  }, []);

  return { byHand, error, retry };
}
