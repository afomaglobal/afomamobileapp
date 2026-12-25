import { Linking } from 'react-native';
import type { LinkingOptions } from '@react-navigation/native';

import { fullLink, shortCodeInUrl } from '../../features/affiliate/utils/affiliateLink';
import { getStorefrontBaseUrl } from '../../utils/storefrontUrl';
import { env } from '../config/env';
import type { RootStackParamList } from './types';

const webPrefix = env.webUrl.replace(/\/$/, '');
/** Shared product and shop links use the storefront address; they open here when the app is installed. */
const storefrontPrefix = getStorefrontBaseUrl();

type OpenLink = (url: string) => void;
let openLink: OpenLink | null = null;

/** A short affiliate link (/s/…) opens its product or shop once the server said which one it is. */
async function openShortLink(url: string): Promise<void> {
  const full = await fullLink(url);
  if (full) openLink?.(full);
}

export const rootLinking: LinkingOptions<RootStackParamList> = {
  prefixes: [
    'afoma://',
    ...new Set([webPrefix, storefrontPrefix].filter(Boolean)),
  ],
  // The app never waits for a short link: it starts on the home screen and the page opens on top.
  async getInitialURL() {
    const url = await Promise.race([
      Linking.getInitialURL(),
      // As React Navigation does: getInitialURL sometimes never answers.
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 150)),
    ]);
    if (!shortCodeInUrl(url)) return url;
    void openShortLink(url!);
    return null;
  },
  subscribe(listener) {
    openLink = listener;
    const subscription = Linking.addEventListener('url', ({ url }) => {
      if (shortCodeInUrl(url)) void openShortLink(url);
      else listener(url);
    });
    return () => {
      if (openLink === listener) openLink = null;
      subscription.remove();
    };
  },
  config: {
    screens: {
      GetPaid: {
        path: 'get-paid',
        parse: {
          token: String,
          commissionId: String,
        },
      },
      Shopping: {
        // A shared link opens on top of the home screen, so Back goes home.
        initialRouteName: 'MainTabs',
        screens: {
          ProductDetail: {
            path: 'product/:slug',
            parse: {
              slug: (value: string) => decodeURIComponent(value),
            },
          },
          Payment: {
            path: 'checkout/paypal',
            parse: {
              token: String,
              PayerID: String,
              payerID: String,
              cancel: String,
            },
          },
          SellerShop: {
            path: 'shop/:slug',
            parse: {
              slug: String,
            },
          },
          MainTabs: {
            screens: {
              MarketplaceTab: 'marketplace',
              ShopTab: 'browse',
              CartTab: 'cart',
              AccountTab: 'account',
            },
          },
        },
      },
      Seller: {
        screens: {
          SellerDashboard: 'seller/dashboard',
        },
      },
    },
  },
};
