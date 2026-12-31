import { useEffect } from 'react';
import { Alert, Linking } from 'react-native';

import { fullLink, offerText, rememberAffiliateFromUrl } from '../utils/affiliateLink';

async function openedLink(url: string | null): Promise<void> {
  const offer = await rememberAffiliateFromUrl(await fullLink(url));
  if (offer) Alert.alert(`You get ${offerText(offer)}`, 'We take it off in your cart.');
}

/** Notices affiliates' and sellers' links that open the app, or arrive while it is open. */
export function useAffiliateLinks(): void {
  useEffect(() => {
    void Linking.getInitialURL().then(openedLink);
    const subscription = Linking.addEventListener('url', ({ url }) => void openedLink(url));
    return () => subscription.remove();
  }, []);
}
