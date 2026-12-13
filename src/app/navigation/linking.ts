import type { LinkingOptions } from '@react-navigation/native';

import { getStorefrontBaseUrl } from '../../utils/storefrontUrl';
import { env } from '../config/env';
import type { RootStackParamList } from './types';

const webPrefix = env.webUrl.replace(/\/$/, '');
/** Shared product and shop links use the storefront address; they open here when the app is installed. */
const storefrontPrefix = getStorefrontBaseUrl();

export const rootLinking: LinkingOptions<RootStackParamList> = {
  prefixes: [
    'afoma://',
    ...new Set([webPrefix, storefrontPrefix].filter(Boolean)),
  ],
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
