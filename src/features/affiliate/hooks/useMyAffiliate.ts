import { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';

import { getErrorMessage } from '../../../services/api/errors';
import { useRequireAuth } from '../../auth/hooks/useRequireAuth';
import { authReturnTo } from '../../auth/utils/authNavigation';
import { fetchAffiliateLinks, type AffiliateLinks } from '../api/affiliateApi';

/** The signed-in affiliate's code, rates and the shops they brought. `failText`: shown when it can't be loaded. */
export function useMyAffiliate(failText: string) {
  const { isAuthorized } = useRequireAuth(authReturnTo.accountTab());
  const [data, setData] = useState<AffiliateLinks | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await fetchAffiliateLinks());
      setError(null);
    } catch (problem) {
      setError(getErrorMessage(problem, failText));
    }
  }, [failText]);

  useFocusEffect(
    useCallback(() => {
      if (isAuthorized) void load();
    }, [isAuthorized, load]),
  );

  const refresh = async () => {
    setIsRefreshing(true);
    await load();
    setIsRefreshing(false);
  };

  return { data, error, isRefreshing, load, refresh };
}
