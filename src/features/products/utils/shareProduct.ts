import { Alert, Platform, Share } from 'react-native';
import * as Clipboard from 'expo-clipboard';

import { getErrorMessage } from '../../../services/api/errors';
import { fetchShortLink } from '../../affiliate/api/affiliateApi';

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

/** What to share: an affiliate's own short link to the page, for everyone else its address. */
export async function linkToShare(url: string, isAffiliate?: boolean): Promise<string> {
  return (isAffiliate && (await fetchShortLink(url))?.link) || url;
}

function promptStorefrontLinkShare(params: {
  alertTitle: string;
  title: string;
  url: string;
  copiedMessage: string;
  isAffiliate?: boolean;
}): void {
  const { alertTitle, title, url, copiedMessage, isAffiliate } = params;
  // Never the plain address when an affiliate's link failed: they would earn nothing and not know.
  const withLink = (use: (link: string) => Promise<void>) =>
    void linkToShare(url, isAffiliate).then(use, (problem) => Alert.alert('Could not make your link', getErrorMessage(problem)));

  Alert.alert(alertTitle, title, [
    {
      text: 'Copy link',
      onPress: () => {
        withLink(async (link) => {
          await copyProductLink(link);
          Alert.alert('Link copied', link === url ? copiedMessage : `Your affiliate link is copied: ${link}`);
        });
      },
    },
    {
      text: 'Share',
      onPress: () => {
        withLink((link) => shareProductLink({ title, url: link }).catch(() => undefined));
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
