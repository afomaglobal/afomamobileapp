import type { NavigationProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import type { SellerReviewListItem } from '../../features/seller/reviews/types/sellerReview';
import type { SellerCoupon } from '../../features/seller/coupons/types/sellerCoupon';
import type { SellerCommissionRecord, SellerEarningsFilter } from '../../features/seller/earnings/types/sellerEarning';
import type { OrderScope } from '../../features/orders/utils/orderScope';
import type { SellerOrderFilter, SellerOrderSummary } from '../../features/seller/orders/types/sellerOrder';
import type { SellerSetupSectionId } from '../../features/seller/types/sellerProfile';

export type SellerStackParamList = {
  SellerAccount: undefined;
  SellerDashboard: undefined;
  SellerListingManagement: undefined;
  SellerProducts:
    | { listingKind?: 'all' | 'products' | 'services'; initialFilter?: 'changes' | 'low' }
    | undefined;
  SellerProductType: { createMode?: 'all' | 'products' | 'services' } | undefined;
  SellerProductSubtype: undefined;
  SellerStandardProduct: { productId?: string } | undefined;
  SellerCustomizableProduct: { productId?: string } | undefined;
  SellerDownloadableProduct: { productId?: string } | undefined;
  SellerServiceProduct: { productId?: string } | undefined;
  SellerProductAiListing: {
    productType: import('../../features/admin/product-management/types/adminProductAiPrefill').AdminProductAiListingType;
    /** Opened from inside a listing form: go back to that form instead of opening a new one. */
    returnToForm?: boolean;
  };
  SellerServiceTeamsSettings: undefined;
  /** clearPrices: the listing's currency just changed, so option prices are typed again. */
  SellerProductVariations: { productId: string; clearPrices?: boolean };
  SellerOrders: ({ initialFilter?: SellerOrderFilter } & Omit<OrderScope, 'seller' | 'sellerName'>) | undefined;
  SellerOrderDetail: {
    orderId: string;
    initialOrder?: SellerOrderSummary;
  };
  SellerShippingConfig: undefined;
  SellerCoupons: { notice?: string } | undefined;
  SellerCouponDetail: {
    couponId: string;
    initialCoupon?: SellerCoupon;
  };
  SellerCouponForm: {
    couponId?: string;
    initialCoupon?: SellerCoupon;
  };
  SellerOffers: undefined;
  SellerAttributes: undefined;
  SellerEarnings: { initialFilter?: SellerEarningsFilter } | undefined;
  SellerEarningDetail: {
    commissionId: string;
    initialRecord?: SellerCommissionRecord;
  };
  SellerReviews: undefined;
  SellerReviewDetail: {
    reviewId: string;
    initialReview?: SellerReviewListItem;
  };
  SellerSetup: undefined;
  SellerPersonalInformation: undefined;
  SellerShopProfile: undefined;
  SellerShopSettings: undefined;
  SellerSetupSection: {
    section: SellerSetupSectionId;
    /** Opened from My Account: saving goes back there instead of to the next setup step. */
    fromAccount?: boolean;
  };
  SellerMembership: {
    sellerId: string;
  };
  SellerCreatorWallet: {
    sellerId: string;
  };
};

/** Seller stack helpers — use for cross-screen navigation utils (accepts per-screen stack props). */
export type SellerNavigation = NavigationProp<SellerStackParamList>;
export type SellerStackNavigation = NativeStackNavigationProp<SellerStackParamList>;
