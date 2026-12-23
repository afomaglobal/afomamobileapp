import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';

export type AccountMenuIconName =
  | 'account-details'
  | 'orders'
  | 'wishlist'
  | 'addresses'
  | 'referral-earnings'
  | 'affiliate-links'
  | 'affiliate-sellers'
  | 'messages'
  | 'following'
  | 'shop-profile'
  | 'dashboard'
  | 'products'
  | 'seller-orders'
  | 'shipping'
  | 'shop-settings'
  | 'seller-earnings'
  | 'coupons'
  | 'offers'
  | 'attributes'
  | 'reviews'
  | 'admin-dashboard'
  | 'seller-management'
  | 'order-management'
  | 'product-management'
  | 'global-attributes'
  | 'admin-categories'
  | 'admin-reviews'
  | 'admin-coupons'
  | 'admin-settings'
  | 'user-management'
  | 'commission'
  | 'notifications'
  | 'help'
  | 'terms'
  | 'logout'
  | 'membership'
  | 'my-wallet';

const ICON_MAP: Record<AccountMenuIconName, ComponentProps<typeof Ionicons>['name']> = {
  'account-details': 'person-outline',
  orders: 'bag-outline',
  wishlist: 'heart-outline',
  addresses: 'location-outline',
  'referral-earnings': 'gift-outline',
  'affiliate-links': 'link-outline',
  'affiliate-sellers': 'storefront-outline',
  messages: 'chatbubbles-outline',
  following: 'storefront-outline',
  'shop-profile': 'storefront-outline',
  dashboard: 'grid-outline',
  products: 'cube-outline',
  'seller-orders': 'bag-outline',
  shipping: 'car-outline',
  'shop-settings': 'settings-outline',
  'seller-earnings': 'cash-outline',
  coupons: 'gift-outline',
  offers: 'pricetag-outline',
  attributes: 'options-outline',
  reviews: 'star-outline',
  'admin-dashboard': 'grid-outline',
  'seller-management': 'people-outline',
  'order-management': 'clipboard-outline',
  'product-management': 'layers-outline',
  'global-attributes': 'options-outline',
  'admin-categories': 'folder-open-outline',
  'admin-reviews': 'star-outline',
  'admin-coupons': 'ticket-outline',
  'admin-settings': 'settings-outline',
  'user-management': 'people-circle-outline',
  commission: 'cash-outline',
  notifications: 'notifications-outline',
  help: 'help-circle-outline',
  terms: 'document-text-outline',
  logout: 'log-out-outline',
  membership: 'ribbon-outline',
  'my-wallet': 'wallet-outline',
};

export interface AccountMenuIconProps {
  name: AccountMenuIconName;
  color: string;
  size?: number;
}

export function AccountMenuIcon({ name, color, size = 18 }: AccountMenuIconProps) {
  return <Ionicons name={ICON_MAP[name]} size={size} color={color} />;
}
