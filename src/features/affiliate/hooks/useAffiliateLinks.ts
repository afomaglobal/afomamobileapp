import { useEffect } from 'react';
import { Linking } from 'react-native';

import { rememberAffiliateFromUrl } from '../utils/affiliateLink';

/** Notices affiliate links that open the app, or arrive while it is open. */
export function useAffiliateLinks(): void {
  useEffect(() => {
    void Linking.getInitialURL().then(rememberAffiliateFromUrl);
    const subscription = Linking.addEventListener('url', ({ url }) => void rememberAffiliateFromUrl(url));
    return () => subscription.remove();
  }, []);
}
