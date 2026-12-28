import type { Ionicons } from '@expo/vector-icons';

import type { SellerStackParamList } from '../../../app/navigation/sellerTypes';
import type { ShoppingStackParamList } from '../../../app/navigation/types';
import type { AdminStackParamList } from '../../admin/navigation/adminTypes';

/**
 * The Account tab's menus: same groups, words and order as the website's sidebars
 * (lib/sidebarMenus.js in the web repo). Change both together.
 */
type OpenScreen<Stack extends string, Params> = {
  [Screen in keyof Params]: { stack: Stack; screen: Screen; params?: Params[Screen] };
}[keyof Params];

export type AccountMenuTarget =
  | OpenScreen<'Shopping', ShoppingStackParamList>
  | OpenScreen<'Seller', SellerStackParamList>
  | OpenScreen<'Admin', AdminStackParamList>
  /** Not just a screen: the Account screen knows what to do. */
  | { action: 'addProduct' | 'addService' | 'support' | 'logout' | 'deleteAccount' };

export interface AccountMenuLink {
  label: string;
  to: AccountMenuTarget;
}

export interface AccountMenuItem {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  to?: AccountMenuTarget;
  /** Opens in the menu instead of going somewhere. */
  children?: AccountMenuLink[];
  destructive?: boolean;
}

export interface AccountMenuGroup {
  title?: string;
  items: AccountMenuItem[];
}

export interface AccountMenuPerson {
  role?: string | null;
  fullAccess?: boolean;
  sellerId?: string;
  /** My Wallet is not in the iOS app (see creatorWalletAvailability). */
  hasWallet?: boolean;
}

const MY_ORDERS: AccountMenuItem = { label: 'My Orders', icon: 'bag-outline', to: { stack: 'Shopping', screen: 'Orders' } };
/** On the website the heart in the header opens it, for everyone. */
const WISHLIST: AccountMenuItem = { label: 'Wishlist', icon: 'heart-outline', to: { stack: 'Shopping', screen: 'Wishlist' } };

const accountDetails = (label: string): AccountMenuItem => ({
  label,
  icon: 'person-outline',
  to: { stack: 'Shopping', screen: 'AccountDetails' },
});

const terms = (audience: 'buyer' | 'seller' | 'affiliate', label = 'Terms & Conditions'): AccountMenuItem => ({
  label,
  icon: 'document-text-outline',
  to: { stack: 'Shopping', screen: 'TermsConditions', params: { audience } },
});

const adminMenu = (fullAccess: boolean): AccountMenuGroup[] => [
  { items: [{ label: 'Dashboard', icon: 'grid-outline', to: { stack: 'Admin', screen: 'AdminDashboard' } }] },
  {
    title: 'Sales',
    items: [
      // The website's Product Orders and Service Orders; the app has one list with both.
      { label: 'Orders', icon: 'cube-outline', to: { stack: 'Admin', screen: 'AdminOrderManagement' } },
      ...(fullAccess
        ? [{ label: 'Commission', icon: 'cash-outline', to: { stack: 'Admin', screen: 'AdminCommission' } } as const]
        : []),
      { label: 'Coupons', icon: 'gift-outline', to: { stack: 'Admin', screen: 'AdminCoupons' } },
    ],
  },
  {
    title: 'Catalog',
    items: [
      {
        label: 'Products',
        icon: 'pricetags-outline',
        children: [
          { label: 'All Products', to: { stack: 'Admin', screen: 'AdminProductManagement', params: { listingKind: 'products' } } },
          { label: 'Add Product', to: { action: 'addProduct' } },
        ],
      },
      {
        label: 'Services',
        icon: 'cut-outline',
        children: [
          { label: 'All Services', to: { stack: 'Admin', screen: 'AdminProductManagement', params: { listingKind: 'services' } } },
          { label: 'Add Service', to: { action: 'addService' } },
          { label: 'Teams & Settings', to: { stack: 'Admin', screen: 'AdminServiceTeamsSettings' } },
        ],
      },
      {
        label: 'Categories',
        icon: 'folder-open-outline',
        children: [
          { label: 'Product Categories', to: { stack: 'Admin', screen: 'AdminCategories', params: { vertical: 'product' } } },
          { label: 'Service Categories', to: { stack: 'Admin', screen: 'AdminCategories', params: { vertical: 'service' } } },
        ],
      },
      { label: 'Attributes', icon: 'options-outline', to: { stack: 'Admin', screen: 'AdminGlobalAttributes' } },
      { label: 'Reviews', icon: 'star-outline', to: { stack: 'Admin', screen: 'AdminReviews' } },
    ],
  },
  {
    title: 'People',
    items: [
      { label: 'Sellers', icon: 'storefront-outline', to: { stack: 'Admin', screen: 'AdminSellerManagement' } },
      ...(fullAccess
        ? [{ label: 'Users', icon: 'people-outline', to: { stack: 'Admin', screen: 'AdminUserManagement' } } as const]
        : []),
    ],
  },
  {
    title: 'Account',
    items: [
      accountDetails('My Account'),
      MY_ORDERS,
      WISHLIST,
      { label: 'Settings', icon: 'settings-outline', to: { stack: 'Admin', screen: 'AdminSettingsHub' } },
    ],
  },
];

const sellerMenu = (sellerId: string, hasWallet: boolean): AccountMenuGroup[] => [
  { items: [{ label: 'Dashboard', icon: 'grid-outline', to: { stack: 'Seller', screen: 'SellerDashboard' } }] },
  {
    title: 'Sales',
    items: [
      { label: 'Product Orders', icon: 'cube-outline', to: { stack: 'Seller', screen: 'SellerOrders', params: { type: 'products' } } },
      {
        label: 'Service Orders',
        icon: 'calendar-outline',
        to: { stack: 'Seller', screen: 'SellerOrders', params: { initialFilter: 'appointments' } },
      },
      { label: 'Offers', icon: 'pricetag-outline', to: { stack: 'Seller', screen: 'SellerOffers' } },
      { label: 'Coupons', icon: 'gift-outline', to: { stack: 'Seller', screen: 'SellerCoupons' } },
    ],
  },
  {
    title: 'Catalog',
    items: [
      {
        label: 'Products',
        icon: 'pricetags-outline',
        children: [
          { label: 'All Products', to: { stack: 'Seller', screen: 'SellerProducts', params: { listingKind: 'products' } } },
          { label: 'Add Product', to: { action: 'addProduct' } },
        ],
      },
      {
        label: 'Services',
        icon: 'cut-outline',
        children: [
          { label: 'All Services', to: { stack: 'Seller', screen: 'SellerProducts', params: { listingKind: 'services' } } },
          { label: 'Add Service', to: { action: 'addService' } },
          { label: 'Teams & Settings', to: { stack: 'Seller', screen: 'SellerServiceTeamsSettings' } },
        ],
      },
      { label: 'Attributes', icon: 'options-outline', to: { stack: 'Seller', screen: 'SellerAttributes' } },
      { label: 'Reviews', icon: 'star-outline', to: { stack: 'Seller', screen: 'SellerReviews' } },
    ],
  },
  {
    title: 'Money',
    items: [
      { label: 'Earnings', icon: 'cash-outline', to: { stack: 'Seller', screen: 'SellerEarnings', params: {} } },
      ...(hasWallet
        ? [{ label: 'My Wallet', icon: 'wallet-outline', to: { stack: 'Seller', screen: 'SellerCreatorWallet', params: { sellerId } } } as const]
        : []),
      // "Subscription & Plan" on the website. The app only shows the plan and sells none (App Store 3.1.1).
      { label: 'My Plan', icon: 'ribbon-outline', to: { stack: 'Seller', screen: 'SellerMembership', params: { sellerId } } },
    ],
  },
  {
    title: 'Shop Setup',
    items: [
      { label: 'Shipping', icon: 'car-outline', to: { stack: 'Seller', screen: 'SellerShippingConfig' } },
      { label: 'Settings', icon: 'settings-outline', to: { stack: 'Seller', screen: 'SellerShopSettings' } },
    ],
  },
  {
    title: 'Account',
    items: [
      { label: 'My Account', icon: 'person-outline', to: { stack: 'Seller', screen: 'SellerShopProfile' } },
      MY_ORDERS,
      WISHLIST,
      terms('seller'),
    ],
  },
];

const AFFILIATE_MENU: AccountMenuGroup[] = [
  {
    items: [
      { label: 'Dashboard', icon: 'grid-outline', to: { stack: 'Shopping', screen: 'AffiliateDashboard' } },
      { label: 'Earnings', icon: 'cash-outline', to: { stack: 'Shopping', screen: 'ReferralEarnings' } },
    ],
  },
  {
    title: 'Promote',
    items: [
      { label: 'My Links', icon: 'link-outline', to: { stack: 'Shopping', screen: 'AffiliateLinks' } },
      { label: 'My Sellers', icon: 'storefront-outline', to: { stack: 'Shopping', screen: 'AffiliateSellers' } },
    ],
  },
  { title: 'Account', items: [accountDetails('My Account'), MY_ORDERS, WISHLIST, terms('affiliate')] },
];

const MEMBER_MENU: AccountMenuGroup[] = [
  {
    title: 'Shopping',
    items: [
      MY_ORDERS,
      WISHLIST,
      { label: 'Following', icon: 'storefront-outline', to: { stack: 'Shopping', screen: 'Following' } },
    ],
  },
  {
    title: 'Account',
    items: [
      accountDetails('Account Details'),
      { label: 'Earnings', icon: 'cash-outline', to: { stack: 'Shopping', screen: 'ReferralEarnings' } },
      terms('buyer'),
    ],
  },
];

const SUPPORT: AccountMenuItem = { label: 'Help & Support', icon: 'help-circle-outline', to: { action: 'support' } };
const PRIVACY: AccountMenuItem = {
  label: 'Privacy Policy',
  icon: 'shield-checkmark-outline',
  to: { stack: 'Shopping', screen: 'PrivacyPolicy' },
};

/** What the website has in its footer, and this phone's notifications. */
const more = (isSeller: boolean): AccountMenuGroup => ({
  title: 'More',
  items: [
    { label: 'Notifications', icon: 'notifications-outline', to: { stack: 'Shopping', screen: 'NotificationPreferences' } },
    ...(isSeller ? [] : [SUPPORT]),
    PRIVACY,
  ],
});

export const GUEST_MENU: AccountMenuGroup[] = [
  {
    items: [
      SUPPORT,
      PRIVACY,
      terms('buyer', 'Buyer Terms'),
      terms('seller', 'Seller Terms'),
      terms('affiliate', 'Affiliate Terms'),
    ],
  },
];

export function accountMenu({ role, fullAccess = false, sellerId, hasWallet = false }: AccountMenuPerson): AccountMenuGroup[] {
  const isSeller = role === 'seller' && Boolean(sellerId);
  const own =
    role === 'admin'
      ? adminMenu(fullAccess)
      : isSeller && sellerId
        ? sellerMenu(sellerId, hasWallet)
        : role === 'affiliate'
          ? AFFILIATE_MENU
          : MEMBER_MENU;
  const leave: AccountMenuItem[] = [
    { label: 'Log Out', icon: 'log-out-outline', to: { action: 'logout' }, destructive: true },
    // Like the website: an admin's account isn't deleted by themselves.
    ...(role === 'admin'
      ? []
      : [{ label: 'Delete Account', icon: 'trash-outline', to: { action: 'deleteAccount' }, destructive: true } as const]),
  ];
  return [...own, more(isSeller), { items: leave }];
}
