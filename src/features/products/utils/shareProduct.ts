import { Alert, Platform, Share } from 'react-native';
import * as Clipboard from 'expo-clipboard';

import { openAffiliateShare } from '../../affiliate/utils/affiliateShare';

export async function copyProductLink(url: string): Promise<void> {
  await Clipboard.setStringAsync(url);
}

export async function shareProductLink(params: {
  title: string;
  url: string;
}): Promise<void> {
  const { title, url } = params;

  await Share.share(
    Platform.select({
      ios: { message: title, url, title },
      default: { message: `${title}\n${url}`, title },
    })!,
  );
}

function promptStorefrontLinkShare(params: {
  alertTitle: string;
  title: string;
  url: string;
  copiedMessage: string;
  isAffiliate?: boolean;
}): void {
  const { alertTitle, title, url, copiedMessage, isAffiliate } = params;
  // Affiliates share their own short link, with one of their discounts if they like.
  if (isAffiliate) {
    openAffiliateShare({ heading: alertTitle, title, url });
    return;
  }

  Alert.alert(alertTitle, title, [
    {
      text: 'Copy link',
      onPress: () => {
        void copyProductLink(url).then(() => Alert.alert('Link copied', copiedMessage));
      },
    },
    {
      text: 'Share',
      onPress: () => {
        void shareProductLink({ title, url }).catch(() => undefined);
      },
    },
    { text: 'Cancel', style: 'cancel' },
  ]);
}

export function promptProductShare(params: { title: string; url: string; isAffiliate?: boolean }): void {
  promptStorefrontLinkShare({
    alertTitle: 'Share product',
    title: params.title,
    url: params.url,
    isAffiliate: params.isAffiliate,
    copiedMessage: 'Product link copied to clipboard.',
  });
}

export function promptShopShare(params: { title: string; url: string; isAffiliate?: boolean }): void {
  promptStorefrontLinkShare({
    alertTitle: 'Share shop',
    title: params.title,
    url: params.url,
    isAffiliate: params.isAffiliate,
    copiedMessage: 'Shop link copied to clipboard.',
  });
}
