import { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';

import { getErrorMessage } from '../../../services/api/errors';
import { getUserProfile, type UserProfileResponse } from '../../../services/api/usersApi';
import type { AuthUser } from '../../auth/types';
import { getPayoutAccount } from '../../payout/api/payoutAccountApi';
import type { PayoutAccountOverview } from '../../payout/types/payoutAccount';

/** The signed-in person's own record, and an affiliate's payout account. Fresh each time the screen is opened or come back to. */
export function useOwnAccount(userId: string | undefined, cachedUser: AuthUser | null, withPayout: boolean) {
  const [user, setUser] = useState<UserProfileResponse | null>(cachedUser);
  /** undefined: loading; null: couldn't be loaded. */
  const [payout, setPayout] = useState<PayoutAccountOverview | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!userId) {
      return;
    }
    setError(null);
    await Promise.all([
      getUserProfile(userId).then(setUser, (problem) =>
        setError(getErrorMessage(problem, "Couldn't load your account. Try again.")),
      ),
      withPayout ? getPayoutAccount().then(setPayout, () => setPayout(null)) : undefined,
    ]);
  }, [userId, withPayout]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const refresh = async () => {
    setIsRefreshing(true);
    await load();
    setIsRefreshing(false);
  };

  return { user, payout, error, isRefreshing, refresh };
}
