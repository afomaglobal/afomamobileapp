import type { NavigationProp, ParamListBase } from '@react-navigation/native';

import { VERIFIED_MS } from '../../../constants/auth';
import type { MainTabParamList, ShoppingStackParamList } from '../../../app/navigation/types';
import type { AdminStackParamList } from '../../admin/navigation/adminTypes';
import type { AdminOrderListItem } from '../../admin/order-management/types/adminOrderManagement';
import type {
  AdminProductListItem,
  AdminProductManagementParams,
} from '../../admin/product-management/types/adminProductManagement';
import type { AdminEditableSellerSectionId, AdminSellerListItem } from '../../admin/seller-management/types/adminSellerManagement';
import type { AdminUserFormMode, AdminUserListItem } from '../../admin/user-management/types/adminUserManagement';
import type {
  AdminCommissionDetailParams,
  AdminCommissionManagementParams,
} from '../../admin/commission/types/adminCommission';
import type { AdminCommissionRateSettingType } from '../../admin/settings/types/adminSettings';
import type { SellerStackParamList } from '../../../app/navigation/sellerTypes';
import type { SellerCoupon } from '../../seller/coupons/types/sellerCoupon';
import type { SellerCommissionRecord } from '../../seller/earnings/types/sellerEarning';
import type { SellerReviewListItem } from '../../seller/reviews/types/sellerReview';
import type { ReferralCommissionRecord } from '../../account/referral-earnings/types/referralEarning';
import type { OrderSummary } from '../../../services/types/order';

type ShoppingScreenName = Exclude<keyof ShoppingStackParamList, 'MainTabs'>;
type SellerScreenName = keyof SellerStackParamList;
type AdminScreenName = keyof AdminStackParamList;
export type NavLike = Pick<NavigationProp<ParamListBase>, 'getParent' | 'navigate'>;

export type AuthReturnTo =
  | {
      kind: 'tab';
      name: keyof MainTabParamList;
      params?: MainTabParamList[keyof MainTabParamList];
    }
  | {
      kind: 'screen';
      name: ShoppingScreenName;
      params?: ShoppingStackParamList[ShoppingScreenName];
    }
  | {
      kind: 'root';
      name: 'Seller';
      screen: SellerScreenName;
      params?: SellerStackParamList[SellerScreenName];
    }
  | {
      kind: 'root';
      name: 'Admin';
      screen: AdminScreenName;
      params?: AdminStackParamList[AdminScreenName];
    };

export const authReturnTo = {
  homeTab: (): AuthReturnTo => ({ kind: 'tab', name: 'MarketplaceTab', params: { segment: 'home' } }),
  accountTab: (): AuthReturnTo => ({ kind: 'tab', name: 'AccountTab' }),
  cartTab: (): AuthReturnTo => ({ kind: 'tab', name: 'CartTab' }),
  orders: (): AuthReturnTo => ({ kind: 'screen', name: 'Orders' }),
  checkout: (): AuthReturnTo => ({ kind: 'screen', name: 'Checkout' }),
  payment: (): AuthReturnTo => ({ kind: 'screen', name: 'Payment' }),
  accountDetails: (): AuthReturnTo => ({ kind: 'screen', name: 'AccountDetails' }),
  addressBook: (): AuthReturnTo => ({ kind: 'screen', name: 'AddressBook' }),
  referralEarnings: (payoutStatus?: 'Pending' | 'Paid'): AuthReturnTo => ({
    kind: 'screen',
    name: 'ReferralEarnings',
    params: payoutStatus ? { payoutStatus } : undefined,
  }),
  referralEarningDetail: (
    commissionId: string,
    initialRecord?: ReferralCommissionRecord,
  ): AuthReturnTo => ({
    kind: 'screen',
    name: 'ReferralEarningDetail',
    params: { commissionId, initialRecord },
  }),
  messages: (): AuthReturnTo => ({ kind: 'screen', name: 'ChatList' }),
  termsConditions: (): AuthReturnTo => ({ kind: 'screen', name: 'TermsConditions' }),
  notificationPreferences: (): AuthReturnTo => ({ kind: 'screen', name: 'NotificationPreferences' }),
  bellNotifications: (): AuthReturnTo => ({ kind: 'screen', name: 'BellNotifications' }),
  wishlist: (): AuthReturnTo => ({ kind: 'screen', name: 'Wishlist' }),
  following: (): AuthReturnTo => ({ kind: 'screen', name: 'Following' }),
  shop: (slug: string): AuthReturnTo => ({ kind: 'screen', name: 'SellerShop', params: { slug } }),
  adminDashboard: (): AuthReturnTo => ({ kind: 'root', name: 'Admin', screen: 'AdminDashboard' }),
  adminListingManagement: (): AuthReturnTo => ({
    kind: 'root',
    name: 'Admin',
    screen: 'AdminListingManagement',
  }),
  adminProductManagement: (params?: AdminProductManagementParams): AuthReturnTo => ({
    kind: 'root',
    name: 'Admin',
    screen: 'AdminProductManagement',
    params,
  }),
  adminProductDetail: (productId: string, initialProduct?: AdminProductListItem): AuthReturnTo => ({
    kind: 'root',
    name: 'Admin',
    screen: 'AdminProductDetail',
    params: { productId, initialProduct },
  }),
  adminCreateListing: (sellerId?: string): AuthReturnTo => ({
    kind: 'root',
    name: 'Admin',
    screen: 'AdminProductType',
    params: sellerId ? { sellerId } : undefined,
  }),
  adminProductType: (sellerId?: string): AuthReturnTo => ({
    kind: 'root',
    name: 'Admin',
    screen: 'AdminProductType',
    params: sellerId ? { sellerId } : undefined,
  }),
  adminStandardProduct: (params?: { productId?: string; sellerId?: string }): AuthReturnTo => ({
    kind: 'root',
    name: 'Admin',
    screen: 'AdminStandardProduct',
    params,
  }),
  adminDownloadableProduct: (params?: { productId?: string; sellerId?: string }): AuthReturnTo => ({
    kind: 'root',
    name: 'Admin',
    screen: 'AdminDownloadableProduct',
    params,
  }),
  adminCustomizableProduct: (params?: { productId?: string; sellerId?: string }): AuthReturnTo => ({
    kind: 'root',
    name: 'Admin',
    screen: 'AdminCustomizableProduct',
    params,
  }),
  adminProductVariations: (productId: string, sellerId?: string): AuthReturnTo => ({
    kind: 'root',
    name: 'Admin',
    screen: 'AdminProductVariations',
    params: { productId, sellerId },
  }),
  adminProductAiListing: (
    productType: import('../../admin/product-management/types/adminProductAiPrefill').AdminProductAiListingType,
    sellerId?: string,
  ): AuthReturnTo => ({
    kind: 'root',
    name: 'Admin',
    screen: 'AdminProductAiListing',
    params: { productType, sellerId },
  }),
  adminOrderManagement: (): AuthReturnTo => ({
    kind: 'root',
    name: 'Admin',
    screen: 'AdminOrderManagement',
  }),
  adminOrderDetail: (orderId: string, initialOrder?: AdminOrderListItem): AuthReturnTo => ({
    kind: 'root',
    name: 'Admin',
    screen: 'AdminOrderDetail',
    params: { orderId, initialOrder },
  }),
  adminSellerManagement: (): AuthReturnTo => ({
    kind: 'root',
    name: 'Admin',
    screen: 'AdminSellerManagement',
  }),
  adminSellerDetail: (sellerId: string, initialSeller?: AdminSellerListItem): AuthReturnTo => ({
    kind: 'root',
    name: 'Admin',
    screen: 'AdminSellerDetail',
    params: { sellerId, initialSeller },
  }),
  adminSellerBasicInformation: (sellerId: string, initialSeller?: AdminSellerListItem): AuthReturnTo => ({
    kind: 'root',
    name: 'Admin',
    screen: 'AdminSellerBasicInformation',
    params: { sellerId, initialSeller },
  }),
  adminSellerBasicInformationEdit: (
    sellerId: string,
    initialSeller?: AdminSellerListItem,
  ): AuthReturnTo => ({
    kind: 'root',
    name: 'Admin',
    screen: 'AdminSellerBasicInformationEdit',
    params: { sellerId, initialSeller },
  }),
  adminCreateSeller: (): AuthReturnTo => ({
    kind: 'root',
    name: 'Admin',
    screen: 'AdminCreateSeller',
  }),
  adminSellerSection: (
    sellerId: string,
    sectionId: AdminEditableSellerSectionId,
    initialSeller?: AdminSellerListItem,
  ): AuthReturnTo => ({
    kind: 'root',
    name: 'Admin',
    screen: 'AdminSellerSection',
    params: { sellerId, sectionId, initialSeller },
  }),
  adminSellerSectionEdit: (
    sellerId: string,
    sectionId: AdminEditableSellerSectionId,
    initialSeller?: AdminSellerListItem,
  ): AuthReturnTo => ({
    kind: 'root',
    name: 'Admin',
    screen: 'AdminSellerSectionEdit',
    params: { sellerId, sectionId, initialSeller },
  }),
  adminUserManagement: (): AuthReturnTo => ({
    kind: 'root',
    name: 'Admin',
    screen: 'AdminUserManagement',
  }),
  adminUserDetail: (userId: string, initialUser?: AdminUserListItem): AuthReturnTo => ({
    kind: 'root',
    name: 'Admin',
    screen: 'AdminUserDetail',
    params: { userId, initialUser },
  }),
  adminUserForm: (params: {
    userId?: string;
    mode: AdminUserFormMode;
    initialUser?: AdminUserListItem;
  }): AuthReturnTo => ({
    kind: 'root',
    name: 'Admin',
    screen: 'AdminUserForm',
    params,
  }),
  adminCommission: (params?: AdminCommissionManagementParams): AuthReturnTo => ({
    kind: 'root',
    name: 'Admin',
    screen: 'AdminCommission',
    params,
  }),
  adminCommissionDetail: (params: AdminCommissionDetailParams): AuthReturnTo => ({
    kind: 'root',
    name: 'Admin',
    screen: 'AdminCommissionDetail',
    params,
  }),
  adminReleasePayouts: (): AuthReturnTo => ({
    kind: 'root',
    name: 'Admin',
    screen: 'AdminReleasePayouts',
  }),
  adminSettingsHub: (): AuthReturnTo => ({
    kind: 'root',
    name: 'Admin',
    screen: 'AdminSettingsHub',
  }),
  adminSettingsCommissionRates: (): AuthReturnTo => ({
    kind: 'root',
    name: 'Admin',
    screen: 'AdminSettingsCommissionRates',
  }),
  adminSettingsCommissionRate: (rateType: AdminCommissionRateSettingType): AuthReturnTo => ({
    kind: 'root',
    name: 'Admin',
    screen: 'AdminSettingsCommissionRate',
    params: { rateType },
  }),
  adminSettingsFeaturedShops: (): AuthReturnTo => ({
    kind: 'root',
    name: 'Admin',
    screen: 'AdminSettingsFeaturedShops',
  }),
  adminHomeHero: (): AuthReturnTo => ({
    kind: 'root',
    name: 'Admin',
    screen: 'AdminHomeHero',
  }),
  adminHomeBanner: (): AuthReturnTo => ({
    kind: 'root',
    name: 'Admin',
    screen: 'AdminHomeBanner',
  }),
  adminHomeCollection: (type: 'home-trending' | 'home-team-picks' | 'home-banner-picks'): AuthReturnTo => ({
    kind: 'root',
    name: 'Admin',
    screen: 'AdminHomeCollection',
    params: { type },
  }),
  adminSettingsShippingConfig: (): AuthReturnTo => ({
    kind: 'root',
    name: 'Admin',
    screen: 'AdminSettingsShippingConfig',
  }),
  adminSettingsCsvExport: (): AuthReturnTo => ({
    kind: 'root',
    name: 'Admin',
    screen: 'AdminSettingsCsvExport',
  }),
  adminSettingsSellerShippingList: (): AuthReturnTo => ({
    kind: 'root',
    name: 'Admin',
    screen: 'AdminSettingsSellerShippingList',
  }),
  adminSettingsSellerShippingEdit: (
    sellerId: string,
    initialSeller?: AdminSellerListItem,
  ): AuthReturnTo => ({
    kind: 'root',
    name: 'Admin',
    screen: 'AdminSettingsSellerShippingEdit',
    params: { sellerId, initialSeller },
  }),
  adminCategories: (): AuthReturnTo => ({
    kind: 'root',
    name: 'Admin',
    screen: 'AdminCategories',
  }),
  adminGlobalAttributes: (): AuthReturnTo => ({
    kind: 'root',
    name: 'Admin',
    screen: 'AdminGlobalAttributes',
  }),
  adminReviews: (): AuthReturnTo => ({
    kind: 'root',
    name: 'Admin',
    screen: 'AdminReviews',
  }),
  adminReviewDetail: (reviewId: string): AuthReturnTo => ({
    kind: 'root',
    name: 'Admin',
    screen: 'AdminReviewDetail',
    params: { reviewId },
  }),
  adminCoupons: (): AuthReturnTo => ({
    kind: 'root',
    name: 'Admin',
    screen: 'AdminCoupons',
  }),
  adminCouponDetail: (couponId: string): AuthReturnTo => ({
    kind: 'root',
    name: 'Admin',
    screen: 'AdminCouponDetail',
    params: { couponId },
  }),
  adminCouponForm: (couponId?: string): AuthReturnTo => ({
    kind: 'root',
    name: 'Admin',
    screen: 'AdminCouponForm',
    params: couponId ? { couponId } : {},
  }),
  sellerAccount: (): AuthReturnTo => ({ kind: 'root', name: 'Seller', screen: 'SellerDashboard' }),
  sellerDashboard: (): AuthReturnTo => ({ kind: 'root', name: 'Seller', screen: 'SellerDashboard' }),
  sellerProducts: (): AuthReturnTo => ({ kind: 'root', name: 'Seller', screen: 'SellerProducts' }),
  sellerListingManagement: (): AuthReturnTo => ({
    kind: 'root',
    name: 'Seller',
    screen: 'SellerListingManagement',
  }),
  sellerOrders: (): AuthReturnTo => ({ kind: 'root', name: 'Seller', screen: 'SellerOrders' }),
  sellerShippingConfig: (): AuthReturnTo => ({ kind: 'root', name: 'Seller', screen: 'SellerShippingConfig' }),
  sellerOffers: (): AuthReturnTo => ({ kind: 'root', name: 'Seller', screen: 'SellerOffers' }),
  sellerCoupons: (): AuthReturnTo => ({ kind: 'root', name: 'Seller', screen: 'SellerCoupons' }),
  sellerCouponDetail: (couponId: string, initialCoupon?: SellerCoupon): AuthReturnTo => ({
    kind: 'root',
    name: 'Seller',
    screen: 'SellerCouponDetail',
    params: { couponId, initialCoupon },
  }),
  sellerCouponForm: (couponId?: string, initialCoupon?: SellerCoupon): AuthReturnTo => ({
    kind: 'root',
    name: 'Seller',
    screen: 'SellerCouponForm',
    params: couponId || initialCoupon ? { couponId, initialCoupon } : {},
  }),
  sellerAttributes: (): AuthReturnTo => ({ kind: 'root', name: 'Seller', screen: 'SellerAttributes' }),
  sellerEarnings: (): AuthReturnTo => ({ kind: 'root', name: 'Seller', screen: 'SellerEarnings' }),
  sellerEarningDetail: (
    commissionId: string,
    initialRecord?: SellerCommissionRecord,
  ): AuthReturnTo => ({
    kind: 'root',
    name: 'Seller',
    screen: 'SellerEarningDetail',
    params: { commissionId, initialRecord },
  }),
  sellerReviews: (): AuthReturnTo => ({ kind: 'root', name: 'Seller', screen: 'SellerReviews' }),
  sellerReviewDetail: (reviewId: string, initialReview?: SellerReviewListItem): AuthReturnTo => ({
    kind: 'root',
    name: 'Seller',
    screen: 'SellerReviewDetail',
    params: { reviewId, initialReview },
  }),
  sellerProductType: (): AuthReturnTo => ({ kind: 'root', name: 'Seller', screen: 'SellerProductType' }),
  sellerSetup: (): AuthReturnTo => ({ kind: 'root', name: 'Seller', screen: 'SellerSetup' }),
  sellerPersonalInformation: (): AuthReturnTo => ({
    kind: 'root',
    name: 'Seller',
    screen: 'SellerPersonalInformation',
  }),
  sellerShopProfile: (): AuthReturnTo => ({ kind: 'root', name: 'Seller', screen: 'SellerShopProfile' }),
  sellerShopSettings: (): AuthReturnTo => ({ kind: 'root', name: 'Seller', screen: 'SellerShopSettings' }),
  orderDetail: (orderId: string, initialOrder?: OrderSummary): AuthReturnTo => ({
    kind: 'screen',
    name: 'OrderDetail',
    params: { orderId, initialOrder },
  }),
} as const;

export function getRootNavigation(navigation: NavLike) {
  let current: NavLike = navigation;

  while (current.getParent()) {
    current = current.getParent() as NavLike;
  }

  return current as NavigationProp<ParamListBase>;
}

function navigateToReturnTo(navigation: NavLike, returnTo: AuthReturnTo) {
  if (returnTo.kind === 'tab') {
    navigation.navigate('Shopping', {
      screen: 'MainTabs',
      params: {
        screen: returnTo.name,
        params: returnTo.params,
      },
    });
    return;
  }

  if (returnTo.kind === 'root') {
    navigation.navigate(returnTo.name, {
      screen: returnTo.screen,
      params: returnTo.params,
    });
    return;
  }

  navigation.navigate('Shopping', {
    screen: returnTo.name,
    params: returnTo.params,
  });
}

export function openAuthLogin(navigation: NavLike, returnTo?: AuthReturnTo) {
  const root = getRootNavigation(navigation);

  root.navigate('Auth', {
    screen: 'Login',
    params: returnTo ? { returnTo } : undefined,
  });
}

/** Close the auth modal, or fall back to the marketplace home tab. */
export function dismissAuthFlow(navigation: NavLike) {
  const root = getRootNavigation(navigation);

  if (root.canGoBack()) {
    root.goBack();
    return;
  }

  navigateToReturnTo(root, authReturnTo.homeTab());
}

/**
 * Leave a protected screen after the user closed the login modal without signing in:
 * go back if there's somewhere to go, otherwise open the marketplace home tab.
 */
export function leaveProtectedScreen(
  navigation: NavLike & Pick<NavigationProp<ParamListBase>, 'canGoBack' | 'goBack'>,
) {
  if (navigation.canGoBack()) {
    navigation.goBack();
    return;
  }

  navigateToReturnTo(getRootNavigation(navigation), authReturnTo.homeTab());
}

/** Dismiss the auth modal and navigate to a main tab destination. */
export function dismissAuthAndOpenTab(navigation: NavLike, returnTo: AuthReturnTo) {
  const root = getRootNavigation(navigation);

  if (root.canGoBack()) {
    root.goBack();
  }

  requestAnimationFrame(() => {
    navigateToReturnTo(root, returnTo);
  });
}

/** Dismiss auth and always open the marketplace home tab (guest browsing). */
export function continueShoppingAsGuest(navigation: NavLike) {
  dismissAuthAndOpenTab(navigation, authReturnTo.homeTab());
}

/** Signed in with a code: leaves once the tick was seen, unless they already left sign-in themselves. */
export function completeAuthAfterTick(navigation: NavLike, returnTo?: AuthReturnTo) {
  const root = getRootNavigation(navigation);
  setTimeout(() => {
    const { routes, index } = root.getState();
    if (routes[index]?.name === 'Auth') {
      completeAuthNavigation(root, returnTo);
    }
  }, VERIFIED_MS);
}

export function completeAuthNavigation(navigation: NavLike, returnTo?: AuthReturnTo) {
  const root = getRootNavigation(navigation);

  if (returnTo) {
    if (root.canGoBack()) {
      root.goBack();
    }

    requestAnimationFrame(() => {
      navigateToReturnTo(root, returnTo);
    });
    return;
  }

  if (root.canGoBack()) {
    root.goBack();
    return;
  }

  navigateToReturnTo(root, authReturnTo.homeTab());
}
