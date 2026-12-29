import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import type { ShoppingStackParamList } from '../../../app/navigation/types';
import { getProductById } from '../../../services/api/productsApi';
import { navigateToCatalogListing } from '../../services/utils/serviceDetailNavigation';
import type { BellNotification } from '../types';

/** Opens the listing it is about, or the shop when there are several. */
export async function openListings(
  navigation: NativeStackNavigationProp<ShoppingStackParamList, 'BellNotifications'>,
  notification: BellNotification,
): Promise<void> {
  const ids = notification.productIds ?? (notification.product?.id ? [notification.product.id] : []);
  if (ids.length === 1) {
    navigateToCatalogListing(navigation, await getProductById(ids[0]));
    return;
  }
  // The link is the website's, e.g. /shop/ada.
  const slug = /^\/shop\/([^/?]+)/.exec(notification.link ?? '')?.[1];
  if (slug) {
    navigation.navigate('SellerShop', { slug });
  }
}
